import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { SpeciesLookupResult } from "@/lib/species/lookup";
import type { SpeciesExtraction } from "@/lib/schemas/extraction";

const insertSpecies = db.prepare(`
  INSERT INTO species
    (id, name, scientific_name, category, rarity_tier, description, history, distribution, fun_fact, tags)
  VALUES
    (@id, @name, @scientific_name, @category, @rarity_tier, @description, @history, @distribution, @fun_fact, @tags)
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

export interface CreateDiscoveryInput {
  extraction: SpeciesExtraction;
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
 */
export function createDiscovery(input: CreateDiscoveryInput): CreatedDiscovery {
  const { extraction, lookup, observedImageUrl } = input;
  const latitude = input.latitude ?? null;
  const longitude = input.longitude ?? null;

  return db.transaction((): CreatedDiscovery => {
    let isNewSpecies = false;
    if (lookup.isNew) {
      const result = insertSpecies.run({
        id: lookup.id,
        name: extraction.name,
        scientific_name: extraction.scientificName,
        category: extraction.category,
        rarity_tier: extraction.rarityTier,
        description: extraction.description,
        history: extraction.history,
        distribution: extraction.distribution,
        fun_fact: extraction.funFact,
        tags: JSON.stringify(extraction.tags),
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
