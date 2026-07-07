import { NextResponse } from "next/server";
import { saveUploadedImage, validateImage } from "@/lib/upload";
import { identifySpeciesFromImage } from "@/lib/ai/identify";
import { resolveSpeciesId } from "@/lib/species/lookup";
import { createDiscovery } from "@/lib/discoveries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseCoord(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Observation pipeline orchestrator:
 *   upload → LLM identify → species ID lookup → DB insert.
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
    const extraction = await identifySpeciesFromImage(uploaded.optimizedBuffer, uploaded.mimeType);
    const lookup = resolveSpeciesId(
      extraction.scientificName,
      extraction.category,
      extraction.isConfident,
    );
    const discovery = createDiscovery({
      extraction,
      lookup,
      observedImageUrl: uploaded.publicUrl,
      latitude,
      longitude,
    });

    return NextResponse.json({
      discovery,
      species: {
        id: lookup.id,
        name: extraction.name,
        scientificName: extraction.scientificName,
        category: extraction.category,
        rarityTier: extraction.rarityTier,
        description: extraction.description,
        distribution: extraction.distribution,
        history: extraction.history,
        funFact: extraction.funFact,
        tags: extraction.tags,
      },
      image: {
        url: uploaded.publicUrl,
        mimeType: uploaded.mimeType,
        size: uploaded.size,
      },
      idResolution: lookup,
      model: process.env.OPENAI_MODEL ?? "(unset)",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Identification failed." },
      { status: 500 },
    );
  }
}
