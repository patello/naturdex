/**
 * Standalone stylize-pipeline benchmark + persistence.
 *
 * Loads `.env.local` manually (tsx does not auto-load it the way Next.js does),
 * picks a species by scientific name (defaults to Brunört), runs the full
 * white→black→matte→WebP pipeline with per-step timing, persists the result
 * to STYLIZED_DIR, and writes `discoveries.stylized_image_path` so the
 * collection card swaps to the new portrait on next page load.
 *
 *   tsx scripts/stylize-bench.ts                       # Brunört (by scientific name)
 *   tsx scripts/stylize-bench.ts "Vaccinium myrtillus" # Blåbär (by scientific name)
 *   tsx scripts/stylize-bench.ts --id=V-NORMAL         # target a specific species_id
 *                                                     # (needed when several species
 *                                                     #  share a scientific name)
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  WHITE_BG_PROMPT,
  BLACK_BG_PROMPT,
  generateSolidBackground,
  triangulationMatte,
  persistStylized,
} from "../src/lib/ai/stylize";
import { db } from "../src/lib/db";
import { setStylizedPathForSpecies } from "../src/lib/discoveries";

const DEFAULT_SCIENTIFIC_NAME = "Prunella vulgaris";

function parseArgs(argv: string[]): { scientificName: string; speciesId?: string } {
  let scientificName = DEFAULT_SCIENTIFIC_NAME;
  let speciesId: string | undefined;
  for (const a of argv) {
    if (a.startsWith("--id=")) speciesId = a.slice("--id=".length);
    else if (a.startsWith("--name=")) scientificName = a.slice("--name=".length);
    else scientificName = a;
  }
  return { scientificName, speciesId };
}

async function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const text = await fs.readFile(envPath, "utf8");
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

interface TargetRow {
  discovery_id: string;
  species_id: string;
  observed_image_path: string;
  stylized_image_path: string | null;
  scientific_name: string;
  name: string;
}

function lookupTarget(scientificName: string, speciesId?: string): TargetRow {
  const row = (speciesId
    ? db
        .prepare(
          `SELECT d.id AS discovery_id, d.species_id, d.observed_image_path,
                  d.stylized_image_path, s.scientific_name, s.name
             FROM discoveries d
             JOIN species s ON d.species_id = s.id
            WHERE d.species_id = ?`,
        )
        .get(speciesId)
    : db
        .prepare(
          `SELECT d.id AS discovery_id, d.species_id, d.observed_image_path,
                  d.stylized_image_path, s.scientific_name, s.name
             FROM discoveries d
             JOIN species s ON d.species_id = s.id
            WHERE LOWER(s.scientific_name) = LOWER(?)`,
        )
        .get(scientificName)) as TargetRow | undefined;
  if (!row) {
    throw new Error(
      speciesId
        ? `No discovery found for species_id "${speciesId}".`
        : `No discovery found for scientific name "${scientificName}".`,
    );
  }
  return row;
}

function resolveObservationAbsPath(publicUrl: string): string {
  const uploadDir = process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.resolve(process.cwd(), "public", "uploads");
  return path.join(uploadDir, path.basename(publicUrl));
}

function fmtMs(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(0)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

async function main() {
  await loadEnvLocal();

  const { scientificName, speciesId } = parseArgs(process.argv.slice(2));
  const target = lookupTarget(scientificName, speciesId);
  console.log("\n=== Stylize bench ===");
  console.log(`Species:     ${target.name} (${target.scientific_name})`);
  console.log(`species_id:  ${target.species_id}`);
  console.log(`discovery:   ${target.discovery_id}`);
  console.log(`Existing:    ${target.stylized_image_path ?? "(none)"}`);

  const absPath = resolveObservationAbsPath(target.observed_image_path);
  const input = await fs.readFile(absPath);
  console.log(`Input file:  ${absPath}`);
  console.log(`Input size:  ${(input.length / 1024).toFixed(1)} KiB`);
  console.log(`Model:       ${process.env.OPENAI_IMAGE_MODEL ?? process.env.OPENAI_MODEL ?? "(unset)"}`);
  console.log("");

  const tStart = performance.now();

  console.log("→ [1/4] White-background isolation…");
  const tWhiteStart = performance.now();
  const white = await generateSolidBackground(
    input,
    "image/webp",
    WHITE_BG_PROMPT(target.scientific_name),
  );
  const tWhite = performance.now();
  console.log(
    `   done in ${fmtMs(tWhite - tWhiteStart)} — output ${white.mimeType}, ${(white.buffer.length / 1024).toFixed(1)} KiB`,
  );

  console.log("→ [2/4] Black-background isolation…");
  const tBlackStart = performance.now();
  const black = await generateSolidBackground(
    white.buffer,
    white.mimeType,
    BLACK_BG_PROMPT,
  );
  const tBlack = performance.now();
  console.log(
    `   done in ${fmtMs(tBlack - tBlackStart)} — output ${black.mimeType}, ${(black.buffer.length / 1024).toFixed(1)} KiB`,
  );

  console.log("→ [3/4] Triangulation matting + WebP encode…");
  const tMatteStart = performance.now();
  const webp = await triangulationMatte(white.buffer, black.buffer);
  const tMatte = performance.now();
  console.log(
    `   done in ${fmtMs(tMatte - tMatteStart)} — output ${(webp.length / 1024).toFixed(1)} KiB`,
  );

  console.log("→ [4/4] Persist to STYLIZED_DIR + DB…");
  const tPersistStart = performance.now();
  const saved = await persistStylized(webp);
  setStylizedPathForSpecies(target.species_id, saved.publicUrl);
  const tPersist = performance.now();
  console.log(`   done in ${fmtMs(tPersist - tPersistStart)}`);
  console.log(`   absPath:  ${saved.absPath}`);
  console.log(`   publicUrl:${saved.publicUrl}`);

  const tEnd = performance.now();
  console.log("");
  console.log("=== Timing summary ===");
  console.log(`  White-bg LLM call:   ${fmtMs(tWhite - tWhiteStart)}`);
  console.log(`  Black-bg LLM call:   ${fmtMs(tBlack - tBlackStart)}`);
  console.log(`  Matte + WebP encode: ${fmtMs(tMatte - tMatteStart)}`);
  console.log(`  Persist + DB write:  ${fmtMs(tPersist - tPersistStart)}`);
  console.log(`  ─────────────────────────────────`);
  console.log(`  TOTAL:               ${fmtMs(tEnd - tStart)}`);
  console.log("");
  console.log(`DB updated: discoveries.stylized_image_path = '${saved.publicUrl}'`);
  console.log(`Card swap will be visible after a page refresh.`);
}

main().catch((err) => {
  console.error("\n✗ Stylize bench failed:");
  console.error(err instanceof Error ? err.stack ?? err.message : err);
  process.exit(1);
});
