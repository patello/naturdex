import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { saveUploadedImage, validateImage } from "@/lib/upload";
import { identifySpeciesFromImage } from "@/lib/ai/identify";
import { generateSpeciesText } from "@/lib/ai/species-text";
import { stylizePortrait } from "@/lib/ai/stylize";
import { resolveSpeciesId } from "@/lib/species/lookup";
import {
  createDiscovery,
  getSpeciesRecord,
  getStylizedPathForSpecies,
  setStylizedPathForSpecies,
} from "@/lib/discoveries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const deleteAllDiscoveries = db.prepare(`DELETE FROM discoveries`);

/**
 * "Nollställ samling" — remove every discovery row. Species rows are kept so
 * the catalog (and locked slots) remain intact; only the user's observations are
 * cleared. Image files become orphans (sweeper tracked in ROADMAP).
 */
export async function DELETE() {
  const result = deleteAllDiscoveries.run();
  return NextResponse.json({
    ok: true,
    deleted: result.changes,
  });
}

function parseCoord(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Observation pipeline orchestrator (two-step identification):
 *   upload → LLM identify → species ID lookup → [text gen if new] → DB insert → stylization
 *
 * Stage 1 (identify): vision LLM sees the photo, returns taxonomic ID only.
 * Stage 2 (resolve): deterministic backend ID lookup.
 * Stage 3 (text): separate LLM turn WITHOUT the photo — generates canonical
 *   field-guide prose. Skipped when the species already exists in the DB
 *   (seed match or prior auto-ID), since stored text is authoritative.
 *
 * Idempotent on (species_id, stage_name, form_name); re-photographing the
 * same species in MVP just refreshes the observed image and coords.
 */
export async function POST(req: Request) {
  const formData = await req.formData();
  const file = formData.get("image");

  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: 'No image file provided. Field name must be "image".' },
      { status: 400 },
    );
  }

  try {
    validateImage(file.type, file.size);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid image." },
      { status: 400 },
    );
  }

  const latitude = parseCoord(formData.get("latitude"));
  const longitude = parseCoord(formData.get("longitude"));

  const buffer = Buffer.from(await file.arrayBuffer());

  let uploaded;
  try {
    uploaded = await saveUploadedImage(buffer, file.type);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500 },
    );
  }

  try {
    const identification = await identifySpeciesFromImage(
      uploaded.optimizedBuffer,
      uploaded.mimeType,
    );
    const lookup = resolveSpeciesId(
      identification.scientificName,
      identification.category,
      identification.isConfident,
    );

    let speciesText = null;
    let textError: string | null = null;
    if (lookup.isNew) {
      try {
        speciesText = await generateSpeciesText({
          name: identification.name,
          scientificName: identification.scientificName,
          category: identification.category,
          rarityTier: identification.rarityTier,
        });
      } catch (err) {
        textError =
          err instanceof Error ? err.message : "Text generation failed.";
      }
    }

    const discovery = createDiscovery({
      identification,
      speciesText,
      lookup,
      observedImageUrl: uploaded.publicUrl,
      latitude,
      longitude,
    });

    const stylized = await runStylization(
      lookup.id,
      identification.scientificName,
      uploaded.optimizedBuffer,
      uploaded.mimeType,
    );

    const speciesRecord = getSpeciesRecord(lookup.id);

    return NextResponse.json({
      discovery,
      species: speciesRecord,
      image: {
        url: uploaded.publicUrl,
        mimeType: uploaded.mimeType,
        size: uploaded.size,
      },
      stylized,
      idResolution: lookup,
      textGeneration: {
        ran: lookup.isNew,
        status: speciesRecord?.textStatus ?? "unknown",
        error: textError,
      },
      model: process.env.OPENAI_MODEL ?? "(unset)",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Identification failed." },
      { status: 500 },
    );
  }
}

/**
 * Best-effort stylized-portrait generation (ROADMAP §3). Hits the species-level
 * cache first; on a miss, runs the white→black→matte pipeline and persists the
 * result. Any failure is swallowed and reported as `{ ok: false }` so the
 * discovery itself still succeeds — stylization can be retried later.
 */
async function runStylization(
  speciesId: string,
  scientificName: string,
  imageBuffer: Buffer,
  mimeType: string,
): Promise<{ ok: boolean; url: string | null; error?: string }> {
  const cached = getStylizedPathForSpecies(speciesId);
  if (cached) {
    return { ok: true, url: cached };
  }

  try {
    const result = await stylizePortrait(imageBuffer, mimeType, scientificName);
    setStylizedPathForSpecies(speciesId, result.publicUrl);
    return { ok: true, url: result.publicUrl };
  } catch (err) {
    return {
      ok: false,
      url: null,
      error: err instanceof Error ? err.message : "Stylization failed.",
    };
  }
}
