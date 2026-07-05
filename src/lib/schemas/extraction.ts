import { z } from "zod";

/**
 * MVP field guide extraction schema.
 *
 * NOTE: stage/form fields are intentionally absent in MVP — see ROADMAP.md §1.
 * When stages/forms are re-enabled, add the following nullable fields back:
 *   detectedStage, detectedForm, allPossibleStages, allPossibleForms
 * (see designspec.md §3 for the canonical future schema).
 *
 * The `id` field is NEVER returned by the LLM — the backend resolves it
 * deterministically via src/lib/species/lookup.ts.
 */
export const SpeciesExtractionSchema = z.object({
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
  tags: z
    .array(z.string())
    .describe(
      "3 to 5 classification tags starting with '#', e.g. #skogslevande, #predator, #giftig, #kulturlandskap, #nattaktiv, #fridlyst, #invasiv.",
    ),
  description: z
    .string()
    .describe(
      "Professional yet engaging summary of the species' physical traits, behaviors, and lifecycle. Swedish, max 4 sentences.",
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
});

export type SpeciesExtraction = z.infer<typeof SpeciesExtractionSchema>;
