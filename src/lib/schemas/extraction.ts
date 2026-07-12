import { z } from "zod";

/**
 * Two-stage extraction schemas (split from the original combined schema).
 *
 * Stage 1 — Identification: vision LLM sees the photo and returns only the
 * taxonomic identifiers. No prose, no tags. Keeping the photo out of the
 * text-generation turn is what prevents image-referencing prose like
 * "den här bilden visar...".
 *
 * Stage 2 — Text: a separate LLM turn (no image) writes canonical field-guide
 * prose for the species. Run only when the species is genuinely new to the DB
 * (see discoveries route orchestration).
 *
 * NOTE: stage/form fields are intentionally absent in MVP — see ROADMAP.md §1.
 * The `id` field is NEVER returned by the LLM — the backend resolves it
 * deterministically via src/lib/species/lookup.ts.
 */
export const SpeciesIdentificationSchema = z.object({
  name: z
    .string()
    .describe(
      "Common Swedish name of the species. Correct capitalization (e.g. 'Sjuprickig nyckelpiga').",
    ),
  scientificName: z
    .string()
    .describe(
      "Scientific Latin name (e.g. 'Coccinella septempunctata'). Used by the backend to match against the seed list.",
    ),
  isConfident: z
    .boolean()
    .describe(
      "Set to true ONLY if you are highly confident in name + scientificName + category. The backend uses this to decide whether to attempt seed lookup vs. assign an auto ID.",
    ),
  category: z
    .enum(["I", "V", "T", "S", "B", "D", "G", "F"])
    .describe(
      "Taxonomic grouping code: I=insekter, V=växter/blommor, T=träd/buskar, S=svampar/lavar, B=fåglar, D=däggdjur, G=groddjur/kräldjur, F=fiskar/vattendjur.",
    ),
  rarityTier: z
    .enum(["Common", "Uncommon", "Rare", "Elusive"])
    .describe(
      "Rarity classification in Sweden based on natural abundance. 'Elusive' is a cosmetic tier for novelty.",
    ),
});

export const SpeciesTextSchema = z.object({
  description: z
    .string()
    .describe(
      "Professional yet engaging summary of the species' physical traits, behaviors, and lifecycle. Swedish, max 4 sentences. Canonical field-guide prose — never reference a specific photo or observation.",
    ),
  distribution: z
    .string()
    .describe(
      "Geographic distribution in Sweden — note if southern, northern, or country-wide. Swedish, max 2 sentences.",
    ),
  history: z
    .string()
    .describe(
      "Etymology of names, Swedish folklore, mythological associations, or evolutionary history. Swedish, max 3 sentences.",
    ),
  funFact: z
    .string()
    .describe(
      "An ultra-specific, interesting evolutionary mechanism, behavior, or pop-culture fact. Swedish, max 2 sentences.",
    ),
  tags: z
    .array(z.string())
    .describe(
      "3 to 5 classification tags starting with '#', e.g. #skogslevande, #predator, #giftig, #kulturlandskap, #nattaktiv, #fridlyst, #invasiv.",
    ),
});

export type SpeciesIdentification = z.infer<typeof SpeciesIdentificationSchema>;
export type SpeciesText = z.infer<typeof SpeciesTextSchema>;
