import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { SpeciesLookupResult } from "@/lib/species/lookup";
import type {
  SpeciesIdentification,
  SpeciesText,
} from "@/lib/schemas/extraction";

const insertSpecies = db.prepare(`
  INSERT INTO species
    (id, name, scientific_name, category, rarity_tier, description, history, distribution, fun_fact, tags, text_status)
  VALUES
    (@id, @name, @scientific_name, @category, @rarity_tier, @description, @history, @distribution, @fun_fact, @tags, @text_status)
  ON CONFLICT(id) DO NOTHING
`);

const upsertDiscovery = db.prepare(`
  INSERT INTO discoveries
    (id, species_id, stage_name, form_name, observed_image_path, latitude, longitude)
  VALUES
    (@id, @species_id, @stage_name, @form_name, @observed_image_path, @latitude, @longitude)
  ON CONFLICT(species_id, IFNULL(stage_name, ''), form_name) DO UPDATE SET
    observed_image_path = @observed_image_path,
    latitude = @latitude,
    longitude = @longitude
  RETURNING id, observed_at
`);

const selectDiscoveryBySpecies = db.prepare(`
  SELECT id, stylized_image_path FROM discoveries WHERE species_id = ?
`);

const updateStylizedImage = db.prepare(`
  UPDATE discoveries SET stylized_image_path = ? WHERE species_id = ?
`);

const selectSpeciesById = db.prepare(`
  SELECT id, name, scientific_name, category, rarity_tier, description, history,
         distribution, fun_fact, tags, text_status
  FROM species
  WHERE id = ?
`);

export interface CreateDiscoveryInput {
  identification: SpeciesIdentification;
  /** Null when text generation was skipped (existing species) or failed (new species, placeholder). */
  speciesText: SpeciesText | null;
  lookup: SpeciesLookupResult;
  observedImageUrl: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface CreatedDiscovery {
  discoveryId: string;
  speciesId: string;
  isNewSpecies: boolean;
  /** True if an existing discovery row was updated instead of inserted. */
  reObserved: boolean;
  observedAt: string;
}

/**
 * Insert (or update) a discovery row. MVP always uses stage_name = NULL and
 * form_name = 'Normal' — see ROADMAP.md §1 for the deferred stage/form work.
 *
 * For genuinely new species (lookup.isNew), the species row is inserted with
 * either the LLM-generated text (text_status='complete') or placeholder
 * empty strings (text_status='pending') when text generation failed.
 */
export function createDiscovery(input: CreateDiscoveryInput): CreatedDiscovery {
  const { identification, speciesText, lookup, observedImageUrl } = input;
  const latitude = input.latitude ?? null;
  const longitude = input.longitude ?? null;

  return db.transaction((): CreatedDiscovery => {
    let isNewSpecies = false;
    if (lookup.isNew) {
      const hasText = speciesText !== null;
      const result = insertSpecies.run({
        id: lookup.id,
        name: identification.name,
        scientific_name: identification.scientificName,
        category: identification.category,
        rarity_tier: identification.rarityTier,
        description: speciesText?.description ?? "",
        history: speciesText?.history ?? null,
        distribution: speciesText?.distribution ?? null,
        fun_fact: speciesText?.funFact ?? "",
        tags: JSON.stringify(speciesText?.tags ?? []),
        text_status: hasText ? "complete" : "pending",
      });
      isNewSpecies = result.changes > 0;
    }

    const proposedId = randomUUID();
    const row = upsertDiscovery.get({
      id: proposedId,
      species_id: lookup.id,
      stage_name: null,
      form_name: "Normal",
      observed_image_path: observedImageUrl,
      latitude,
      longitude,
    }) as { id: string; observed_at: string };

    return {
      discoveryId: row.id,
      speciesId: lookup.id,
      isNewSpecies,
      reObserved: row.id !== proposedId,
      observedAt: row.observed_at,
    };
  })();
}

/**
 * Fetch the authoritative species row from the DB. The route layer uses this
 * to build the response payload so the source of truth is always the stored
 * row — regardless of whether text came from the seed, the LLM, or a
 * pending placeholder.
 */
export function getSpeciesRecord(speciesId: string): SpeciesRecord | null {
  const row = selectSpeciesById.get(speciesId) as SpeciesDbRow | undefined;
  if (!row) return null;

  let tags: string[] = [];
  try {
    tags = JSON.parse(row.tags) as string[];
  } catch {
    tags = [];
  }

  return {
    id: row.id,
    name: row.name,
    scientificName: row.scientific_name,
    category: row.category,
    rarityTier: row.rarity_tier,
    description: row.description,
    distribution: row.distribution,
    history: row.history,
    funFact: row.fun_fact,
    tags,
    textStatus: row.text_status,
  };
}

interface SpeciesDbRow {
  id: string;
  name: string;
  scientific_name: string;
  category: string;
  rarity_tier: string;
  description: string;
  history: string | null;
  distribution: string | null;
  fun_fact: string;
  tags: string;
  text_status: string;
}

export interface SpeciesRecord {
  id: string;
  name: string;
  scientificName: string;
  category: string;
  rarityTier: string;
  description: string;
  distribution: string | null;
  history: string | null;
  funFact: string;
  tags: string[];
  textStatus: string;
}

/**
 * Cache lookup for the stylized-portrait pipeline (ROADMAP §3 step 2).
 * MVP dedup means one discovery row per species (stage=NULL, form='Normal'),
 * so a species_id lookup is the canonical cache key. Returns the public URL
 * of an existing stylized portrait, or null when one must be generated.
 */
export function getStylizedPathForSpecies(speciesId: string): string | null {
  const row = selectDiscoveryBySpecies.get(speciesId) as
    | { stylized_image_path: string | null }
    | undefined;
  return row?.stylized_image_path ?? null;
}

/**
 * Persist a freshly generated stylized portrait URL against every discovery
 * row for this species (one row in MVP; future-proof for stages/forms).
 */
export function setStylizedPathForSpecies(
  speciesId: string,
  publicUrl: string,
): void {
  updateStylizedImage.run(publicUrl, speciesId);
}
