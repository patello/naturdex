import { generateText, NoObjectGeneratedError, Output } from "ai";
import { getModel } from "./provider";
import { SpeciesExtractionSchema, type SpeciesExtraction } from "@/lib/schemas/extraction";

const SYSTEM_PROMPT = `Du är en professionell svensk fältbiolog och fältguide-berättare.

Given a photo, identify the species and return structured data. ONLY consider animals and plants that occur in Sweden — restrict all candidates to Swedish fauna and flora (native, naturalized, cultivated, or kept as pets/houseplants, e.g. potted plants, garden species, livestock). ALL free-text fields (description, distribution, history, funFact) MUST be written in Swedish.

Rules:
- Only consider species known to occur in Sweden (wild, cultivated, or domestic). If the organism in the photo is not found in Sweden, still give your best guess but set isConfident=false.
- Use the correct Swedish common name (with proper capitalization) for 'name'.
- Use the canonical Latin binomial for 'scientificName'.
- Set isConfident=true ONLY if you are highly certain of name, scientificName, and category. When uncertain, still give your best guess but set isConfident=false.
- Pick exactly one category code:
    I = insekter, V = växter/blommor, T = träd/buskar, S = svampar/lavar,
    B = fåglar, D = däggdjur, G = groddjur/kräldjur, F = fiskar/vattendjur.
- Provide 3 to 5 tags as hashtags (#skogslevande, #predator, #giftig, #kulturlandskap, #nattaktiv, #fridlyst, #invasiv, etc.).
- Keep description ≤4 sentences, distribution ≤2, history ≤3, funFact ≤2 — all in Swedish.
- If the photo is not of a living organism (or is too blurry to identify), still return your best guess and set isConfident=false.

MVP scope: this app does not track lifecycle stages or biological forms. Do not include any stage/form fields in your response.`;

export interface IdentifyOptions {
  mimeType: string;
}

/**
 * Run the multimodal LLM against an in-memory image buffer and return the
 * validated SpeciesExtraction. Throws on schema failure or network error.
 */
export async function identifySpeciesFromImage(
  image: Buffer,
  mimeType: string,
): Promise<SpeciesExtraction> {
  let result;
  try {
    result = await generateText({
      model: getModel(),
      instructions: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Identifiera denna art och fyll i artdata." },
            { type: "file", mediaType: mimeType, data: image },
          ],
        },
      ],
      output: Output.object({ schema: SpeciesExtractionSchema }),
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
