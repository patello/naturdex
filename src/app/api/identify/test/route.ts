import { NextResponse } from "next/server";
import { identifySpeciesFromImage } from "@/lib/ai/identify";
import { resolveSpeciesId } from "@/lib/species/lookup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

/**
 * Phase 2 validation endpoint.
 *
 * Runs ONLY stage 1 of the two-step identification pipeline (the vision LLM
 * ID turn) against the configured provider and resolves the species ID. No
 * text generation, no DB writes. Use this to confirm env config, schema
 * validation, and provider connectivity.
 *
 * Usage:
 *   curl -F 'image=@/path/to/photo.jpg' http://localhost:3000/api/identify/test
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

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported MIME type: ${file.type}. Allowed: ${[...ALLOWED_MIME].join(", ")}` },
      { status: 400 },
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: `File too large: ${file.size} bytes. Max: ${MAX_BYTES} bytes (10 MB).` },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const identification = await identifySpeciesFromImage(buffer, file.type);
    const lookup = resolveSpeciesId(
      identification.scientificName,
      identification.category,
      identification.isConfident,
    );

    return NextResponse.json({
      note: "Phase 2 validation endpoint — stage 1 (ID) only, no text gen, no DB writes.",
      model: process.env.OPENAI_MODEL ?? "(unset)",
      identification,
      idResolution: lookup,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
