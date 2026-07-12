import { generateText, NoObjectGeneratedError, Output } from "ai";
import { getModel } from "./provider";
import {
  SpeciesIdentificationSchema,
  type SpeciesIdentification,
} from "@/lib/schemas/extraction";

const SYSTEM_PROMPT = `Du är en professionell svensk fältbiolog.

Given a photo, identify the species and return ONLY the taxonomic identification fields. Do NOT write any descriptive prose — a separate process handles field-guide text. ONLY consider animals and plants that occur in Sweden — restrict all candidates to Swedish fauna and flora (native, naturalized, cultivated, or kept as pets/houseplants, e.g. potted plants, garden species, livestock).

Rules:
- Only consider species known to occur in Sweden (wild, cultivated, or domestic). If the organism in the photo is not found in Sweden, still give your best guess but set isConfident=false.
- Use the correct Swedish common name (with proper capitalization) for 'name'.
- Use the canonical Latin binomial for 'scientificName'.
- Set isConfident=true ONLY if you are highly certain of name, scientificName, and category. When uncertain, still give your best guess but set isConfident=false.
- Pick exactly one category code:
    I = insekter, V = växter/blommor, T = träd/buskar, S = svampar/lavar,
    B = fåglar, D = däggdjur, G = groddjur/kräldjur, F = fiskar/vattendjur.
- If the photo is not of a living organism (or is too blurry to identify), still return your best guess and set isConfident=false.

MVP scope: this app does not track lifecycle stages or biological forms. Do not include any stage/form fields in your response.`;

export interface IdentifyOptions {
  mimeType: string;
}

/**
 * Stage 1 of the two-step identification pipeline. Runs the multimodal LLM
 * against an in-memory image buffer and returns ONLY the taxonomic
 * identification (name, scientificName, category, rarityTier, isConfident).
 *
 * Descriptive prose is generated separately by generateSpeciesText() so the
 * photo is never in the text-generation turn — this prevents image-referencing
 * prose like "den här bilden visar...". Throws on schema failure or network
 * error.
 */
export async function identifySpeciesFromImage(
  image: Buffer,
  mimeType: string,
): Promise<SpeciesIdentification> {
  let result;
  try {
    result = await generateText({
      model: getModel(),
      instructions: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Identifiera denna art." },
            { type: "file", mediaType: mimeType, data: image },
          ],
        },
      ],
      output: Output.object({ schema: SpeciesIdentificationSchema }),
    });
  } catch (err) {
    if (err instanceof NoObjectGeneratedError) {
      throw new Error(
        `LLM did not return a valid object matching the schema. Cause: ${String(err.cause)}`,
      );
    }
    throw err;
  }

  if (!result.output) {
    throw new Error("LLM returned no structured output (output was null).");
  }

  return result.output;
}
