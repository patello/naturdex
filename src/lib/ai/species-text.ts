import { generateText, NoObjectGeneratedError, Output } from "ai";
import { getModel } from "./provider";
import { SpeciesTextSchema, type SpeciesText } from "@/lib/schemas/extraction";
import type { SpeciesIdentification } from "@/lib/schemas/extraction";
import { CATEGORY_META } from "@/lib/species/categories";

const SYSTEM_PROMPT = `Du är en svensk fältguide-berättare och fältbiolog. Du skriver kanoniska katalogtexter för en digital fälthandbok över svensk flora och fauna.

DU FÅR ALDRIG referera till en specifik bild, ett foto, en observation, eller en plats där arten "just sågs". Texten ska beskriva arten i allmänhet — som en uppslagsbok, inte en fotobeskrivning. Skriv INTE "den här bilden visar", "på fotot syns", "i bilden" eller liknande.

Regler:
- All text ska vara på svenska.
- description: artens fysiska drag, beteende och livscykel. Max 4 meningar.
- distribution: geografisk utbredning i Sverige — nämn om den finns i Götaland, Svealand, Norrland eller hela landet. Max 2 meningar.
- history: etymologi, svensk folktro, mytologi eller evolutionär historia. Max 3 meningar.
- funFact: ett ultra-specifikt, intressant biologiskt faktum eller mekanism. Max 2 meningar.
- tags: 3 till 5 klassifikationstaggar som börjar med '#', t.ex. #skogslevande, #predator, #giftig, #kulturlandskap, #nattaktiv, #fridlyst, #invasiv.`;

/**
 * Stage 2 of the two-step identification pipeline. Generates canonical
 * field-guide prose for a species WITHOUT including the photo in the turn —
 * this is the core fix for image-referencing prose like "den här bilden
 * visar...". Run only for species that are genuinely new to the DB.
 *
 * Uses maxRetries for transient provider errors. On total failure the caller
 * inserts placeholder empty strings with text_status='pending' instead of
 * failing the discovery. Throws on schema failure or network error after
 * retries are exhausted.
 */
export async function generateSpeciesText(
  identification: Pick<
    SpeciesIdentification,
    "name" | "scientificName" | "category" | "rarityTier"
  >,
): Promise<SpeciesText> {
  const categoryLabel = CATEGORY_META[identification.category]?.label ?? identification.category;
  const rarityLabel = identification.rarityTier;

  const userPrompt = `Skriv katalogtext för följande art:

- Svenskt namn: ${identification.name}
- Vetenskapligt namn: ${identification.scientificName}
- Kategori: ${identification.category} (${categoryLabel})
- Sällsynthet: ${rarityLabel}

Fyll i alla textfält och tags enligt schemat. Kom ihåg: kanonisk fältguide-prosa, referera ALDRIG till en specifik bild eller observation.`;

  let result;
  try {
    result = await generateText({
      model: getModel(),
      maxRetries: 2,
      instructions: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: userPrompt }],
        },
      ],
      output: Output.object({ schema: SpeciesTextSchema }),
    });
  } catch (err) {
    if (err instanceof NoObjectGeneratedError) {
      throw new Error(
        `Text-generation LLM did not return a valid object matching the schema. Cause: ${String(err.cause)}`,
      );
    }
    throw err;
  }

  if (!result.output) {
    throw new Error("Text-generation LLM returned no structured output (output was null).");
  }

  return result.output;
}
