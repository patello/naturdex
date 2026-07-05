import { db } from "@/lib/db";
import seedData from "@/lib/data/seed-species.json";

export type SpeciesCategory = "I" | "V" | "T" | "S" | "B" | "D" | "G" | "F";

export interface SpeciesLookupResult {
  id: string;
  isNew: boolean;
  matchedSeed: boolean;
}

const seedByScientificName = new Map<string, string>();
for (const entry of seedData) {
  seedByScientificName.set(entry.scientificName.toLowerCase(), entry.id);
}

/**
 * Resolve a species ID deterministically. The LLM does NOT assign IDs.
 *
 *  1. If isConfident, try an exact (case-insensitive) scientific-name match
 *     against the curated seed list → return the stable seed ID (e.g. 'I-001').
 *  2. Otherwise (or if seed lookup missed), check whether the species already
 *     exists in the DB (LLM may have re-identified something previously auto-ID'd).
 *  3. If still no match, mint a new AUTO id: [CAT]-AUTO-[NNN] using the
 *     per-category high-water mark.
 */
export function resolveSpeciesId(
  scientificName: string,
  category: SpeciesCategory,
  isConfident: boolean,
): SpeciesLookupResult {
  if (isConfident) {
    const seedId = seedByScientificName.get(scientificName.toLowerCase());
    if (seedId) {
      return { id: seedId, isNew: false, matchedSeed: true };
    }
  }

  const existing = db
    .prepare("SELECT id FROM species WHERE LOWER(scientific_name) = LOWER(?)")
    .get(scientificName) as { id: string } | undefined;

  if (existing) {
    return { id: existing.id, isNew: false, matchedSeed: false };
  }

  return { id: generateAutoId(category), isNew: true, matchedSeed: false };
}

function generateAutoId(category: SpeciesCategory): string {
  const row = db
    .prepare(
      `SELECT id FROM species
       WHERE id LIKE ?
       ORDER BY length(id) DESC, id DESC
       LIMIT 1`,
    )
    .get(`${category}-AUTO-%`) as { id: string } | undefined;

  let nextNum = 1;
  if (row) {
    const match = row.id.match(/(\d+)$/);
    if (match) {
      nextNum = parseInt(match[1], 10) + 1;
    }
  }

  return `${category}-AUTO-${String(nextNum).padStart(3, "0")}`;
}
