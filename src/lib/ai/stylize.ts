import path from "node:path";
import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import sharp from "sharp";
import { getProviderConfig } from "./provider";

/**
 * Stylized-portrait pipeline (ROADMAP §3):
 *   1. White-bg isolation  — LLM edit: original photo → solid white background.
 *   2. Black-bg isolation  — LLM edit: white-bg output → solid black background.
 *   3. Triangulation matting — α = 1 − (W − B)/255, F = B/α.
 *   4. Encode as alpha-transparent WebP, persist to STYLIZED_DIR.
 *
 * Output format is WebP (not PNG) per project preference: smaller payload,
 * alpha-capable, and already used by the observation pipeline.
 *
 * Image-editing chat models on OpenRouter (e.g. google/gemini-3.1-flash-image)
 * expose image output through the standard /chat/completions endpoint; the AI
 * SDK does not model that path, so we issue raw fetches here.
 */

export const WHITE_BG_PROMPT = (scientificName: string) =>
  `Identify the organism (${scientificName}) in the uploaded image. Select the sharpest input, or seamlessly blend the best details from multiple images, ensuring the final subject is crisp, high-resolution, and in sharp focus. Completely remove the original background and natural environment, as well as fingers or other objects obstructing the view. Isolate the subject and place it on a solid, pure white background. Retain subtle, realistic contact shadows beneath the subject to preserve depth, while leaving the subject's original colors, textures, and physical features entirely unaltered.`;

export const BLACK_BG_PROMPT =
  "Change the solid white background to solid pure black (RGB 0,0,0). The subject MUST stay in exactly the same position and at the same size, with unchanged colors and shadows — only the background color changes.";

const STYLIZE_TIMEOUT_MS = 90_000;
const BLACK_BG_MAX_ATTEMPTS = 4;
const MAX_EDGE_PX = 800;

/**
 * Matte parameters tuned for LLM-produced white/black background pairs where
 * the model may drift the subject's pixel values slightly between calls.
 *
 * Background detection: a pixel is treated as pure background when the white
 * pass shows it near-white AND the black pass shows it near-black. Such
 * pixels skip the formula entirely (they would otherwise round to α≈0 anyway
 * but we avoid edge-case noise).
 *
 * α floor/ceiling: pixels whose computed α falls below the floor snap to
 * fully transparent; pixels above the ceiling snap to fully opaque. The
 * ceiling is the critical fix for "swiss-cheese" subjects — when the LLM
 * slightly perturbs foreground colors between passes, an opaque subject
 * pixel can compute to α≈0.92 instead of 1.0; snapping 0.85+ to 1.0 fills
 * the holes while leaving genuine semi-transparent edges (hair, fur, glass)
 * intact below that band.
 *
 * Foreground recovery: a 70/30 blend of the black-derived and white-derived
 * un-premultiplied colors, per the triangulation-matting packaging by
 * Julien De Luca (https://jidefr.medium.com/nano-banana-2-with-transparency-4673640bb9e6).
 * The white-derived term stabilizes edges where the black-derived term is
 * unstable (small B divided by small α).
 */
const BG_TOLERANCE = 6;
const ALPHA_FLOOR = 0.05;
const ALPHA_CEIL = 0.85;
const WHITE_WEIGHT = 0.3;

export interface StylizeResult {
  buffer: Buffer;
  mimeType: string;
  /** Absolute path where the WebP was saved. */
  absPath: string;
  /** Public URL path (e.g. `/stylized/abc.webp`). */
  publicUrl: string;
}

interface ORContentPart {
  type: string;
  text?: string;
  image_url?: { url: string };
}

interface ORChatResponse {
  choices?: Array<{
    message?: {
      content?: string | ORContentPart[];
      images?: Array<{ type?: string; url?: string; image_url?: { url: string } }>;
    };
  }>;
  error?: { message?: string } | { code?: number; message?: string };
}

/**
 * Black-background pass with no-op detection + retry. Returns a black pass
 * whose pixels actually differ from the white pass (i.e. the model performed
 * the edit, not echoed the input). Throws if the model no-ops every attempt.
 */
async function generateBlackPass(
  whiteBuffer: Buffer,
  whiteMimeType: string,
): Promise<{ buffer: Buffer; mimeType: string }> {
  for (let attempt = 1; attempt <= BLACK_BG_MAX_ATTEMPTS; attempt++) {
    const res = await generateSolidBackground(whiteBuffer, whiteMimeType, BLACK_BG_PROMPT);
    const noop = await imagesAlmostEqual(whiteBuffer, res.buffer);
    if (!noop) return res;
    const retrying = attempt < BLACK_BG_MAX_ATTEMPTS;
    console.warn(
      `[stylize] black-bg pass returned input unchanged (attempt ${attempt}/${BLACK_BG_MAX_ATTEMPTS})${retrying ? "; retrying…" : ""}`,
    );
  }
  throw new Error(
    `Black-background pass failed: model returned input unchanged after ${BLACK_BG_MAX_ATTEMPTS} attempts.`,
  );
}

/**
 * Cheap near-identity check: downscale both images to 64×64 grayscale and
 * compute mean absolute difference. A genuine white→black edit differs by
 * ~50–130 (background flips 255→0); a no-op echo differs by ~0–3. Threshold 6
 * cleanly separates the two cases.
 */
async function imagesAlmostEqual(a: Buffer, b: Buffer, threshold = 6): Promise<boolean> {
  const SIZE = 64;
  const [ra, rb] = await Promise.all([
    sharp(a, { failOn: "none" }).removeAlpha().resize(SIZE, SIZE, { fit: "fill" }).raw().toBuffer(),
    sharp(b, { failOn: "none" }).removeAlpha().resize(SIZE, SIZE, { fit: "fill" }).raw().toBuffer(),
  ]);
  const n = Math.min(ra.length, rb.length);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(ra[i] - rb[i]);
  return sum / n < threshold;
}

/**
 * Orchestrate the full pipeline. Caller is expected to have already consulted
 * the species-level cache (src/lib/discoveries.ts#getStylizedPathForSpecies)
 * and only invoke this on a miss.
 *
 * The black-background pass is retried because some image models (notably the
 * "lite" Nano Banana) intermittently no-op the edit — they echo the white-bg
 * input unchanged. That yields zero alpha separation and a fully-opaque
 * (white-square) matte. We detect a no-op by comparing the black pass to the
 * white pass (a real black pass differs massively in the background) and
 * retry up to BLACK_BG_MAX_ATTEMPTS times.
 */
export async function stylizePortrait(
  originalImage: Buffer,
  mimeType: string,
  scientificName: string,
): Promise<StylizeResult> {
  const whiteBuf = await generateSolidBackground(
    originalImage,
    mimeType,
    WHITE_BG_PROMPT(scientificName),
  );
  const blackBuf = await generateBlackPass(whiteBuf.buffer, whiteBuf.mimeType);
  const webpBuf = await triangulationMatte(
    whiteBuf.buffer,
    blackBuf.buffer,
  );
  return persistStylized(webpBuf);
}

/**
 * Single image-editing call against the OpenRouter chat endpoint.
 * Exported so callers that need finer control (bench scripts, retries,
 * background workers) can orchestrate the two passes themselves.
 */
export async function generateSolidBackground(
  inputImage: Buffer,
  mimeType: string,
  prompt: string,
): Promise<{ buffer: Buffer; mimeType: string }> {
  const { baseURL, apiKey, imageModelId, headers } = getProviderConfig();
  const dataUrl = `data:${mimeType};base64,${inputImage.toString("base64")}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STYLIZE_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${baseURL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...headers,
      },
      body: JSON.stringify({
        model: imageModelId,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      `Stylize LLM HTTP ${res.status}: ${body.slice(0, 400)}`,
    );
  }

  const json = (await res.json()) as ORChatResponse;
  if (json.error) {
    const msg =
      "message" in json.error ? json.error.message : `(code ${("code" in json.error ? json.error.code : "?")})`;
    throw new Error(`Stylize LLM error: ${msg ?? "unknown"}`);
  }

  const extracted = extractImageFromChatResponse(json);
  if (!extracted) {
    throw new Error("Stylize LLM returned no image content in the response.");
  }
  return extracted;
}

/**
 * OpenRouter's response shape for image-output chat models varies by upstream
 * provider. We try (in order): `message.content[]` parts of type `image_url`,
 * `message.images[]` (legacy OpenRouter normalization), and finally a base64
 * data URL embedded in a string content body.
 */
function extractImageFromChatResponse(
  payload: ORChatResponse,
): { buffer: Buffer; mimeType: string } | null {
  const message = payload.choices?.[0]?.message;
  if (!message) return null;

  const candidates: string[] = [];

  if (Array.isArray(message.content)) {
    for (const part of message.content) {
      if (part.type === "image_url" && part.image_url?.url) {
        candidates.push(part.image_url.url);
      }
    }
  }

  if (message.images && Array.isArray(message.images)) {
    for (const img of message.images) {
      const url = img.image_url?.url ?? img.url;
      if (url) candidates.push(url);
    }
  }

  if (typeof message.content === "string") {
    const match = message.content.match(/data:image\/[a-zA-Z+.-]+;base64,[A-Za-z0-9+/=]+/);
    if (match) candidates.push(match[0]);
  }

  for (const url of candidates) {
    const parsed = parseDataUrl(url);
    if (parsed) return parsed;
  }
  return null;
}

function parseDataUrl(
  url: string,
): { buffer: Buffer; mimeType: string } | null {
  const match = url.match(/^data:([a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return {
    buffer: Buffer.from(match[2], "base64"),
    mimeType: match[1],
  };
}

/**
 * Per-pixel triangulation matting tuned for LLM-produced white/black
 * background pairs. Both inputs are normalized to the same RGB dimensions
 * before the math runs.
 *
 *   α      = 1 − (W − B) / 255        (per channel; take max so we keep edges)
 *   F      = 0.7·(B/α) + 0.3·((W − 255·(1−α))/α)
 *
 * Subject to background detection (W≈255 AND B≈0 → α=0) and α floor/ceiling
 * snaps — see BG_TOLERANCE / ALPHA_FLOOR / ALPHA_CEIL above.
 *
 * Exported so callers can drive the matte step directly (e.g. when the two
 * background passes were produced through some other route).
 */
export async function triangulationMatte(
  whiteInput: Buffer,
  blackInput: Buffer,
): Promise<Buffer> {
  const whitePipe = sharp(whiteInput, { failOn: "none" }).removeAlpha();
  const blackPipe = sharp(blackInput, { failOn: "none" }).removeAlpha();

  const whiteMeta = await whitePipe.metadata();
  const blackMeta = await blackPipe.metadata();

  const width = Math.min(whiteMeta.width ?? 0, blackMeta.width ?? 0) || 1;
  const height = Math.min(whiteMeta.height ?? 0, blackMeta.height ?? 0) || 1;

  const [whiteRaw, blackRaw] = await Promise.all([
    whitePipe.resize(width, height, { fit: "fill" }).raw().toBuffer(),
    blackPipe.resize(width, height, { fit: "fill" }).raw().toBuffer(),
  ]);

  const pixelCount = width * height;
  const out = Buffer.alloc(pixelCount * 4);

  const WHITE_MAX = 255 - BG_TOLERANCE;
  const BLACK_MIN = BG_TOLERANCE;

  for (let i = 0; i < pixelCount; i++) {
    const i3 = i * 3;
    const i4 = i * 4;

    const wr = whiteRaw[i3];
    const wg = whiteRaw[i3 + 1];
    const wb = whiteRaw[i3 + 2];
    const br = blackRaw[i3];
    const bg = blackRaw[i3 + 1];
    const bb = blackRaw[i3 + 2];

    // Pure-background short-circuit: white pass is near-white AND black pass
    // is near-black. Avoids feeding genuine background through the formula.
    if (wr >= WHITE_MAX && wg >= WHITE_MAX && wb >= WHITE_MAX &&
        br <= BLACK_MIN && bg <= BLACK_MIN && bb <= BLACK_MIN) {
      out[i4] = 0;
      out[i4 + 1] = 0;
      out[i4 + 2] = 0;
      out[i4 + 3] = 0;
      continue;
    }

    const aR = 1 - (wr - br) / 255;
    const aG = 1 - (wg - bg) / 255;
    const aB = 1 - (wb - bb) / 255;
    let alpha = Math.max(aR, aG, aB);

    // Snap to opaque/transparent to suppress LLM-drift noise.
    if (alpha >= ALPHA_CEIL) alpha = 1;
    else if (alpha < ALPHA_FLOOR) {
      out[i4] = 0;
      out[i4 + 1] = 0;
      out[i4 + 2] = 0;
      out[i4 + 3] = 0;
      continue;
    }

    // Weighted foreground recovery: 70% black-derived, 30% white-derived.
    // F_black = B / α (good when α large)
    // F_white = (W - 255·(1-α)) / α (stabilizes the small-α edge band)
    const fR = WHITE_WEIGHT * ((wr - 255 * (1 - alpha)) / alpha)
             + (1 - WHITE_WEIGHT) * (br / alpha);
    const fG = WHITE_WEIGHT * ((wg - 255 * (1 - alpha)) / alpha)
             + (1 - WHITE_WEIGHT) * (bg / alpha);
    const fB = WHITE_WEIGHT * ((wb - 255 * (1 - alpha)) / alpha)
             + (1 - WHITE_WEIGHT) * (bb / alpha);

    out[i4] = clampByte(fR);
    out[i4 + 1] = clampByte(fG);
    out[i4 + 2] = clampByte(fB);
    out[i4 + 3] = Math.round(alpha * 255);
  }

  // 3×3 median on the composited result kills isolated salt-and-pepper
  // pixels (single-pixel holes, stray specks) without blurring real edges.
  return sharp(out, {
    raw: { width, height, channels: 4 },
  })
    .median(3)
    .resize({
      width: MAX_EDGE_PX,
      height: MAX_EDGE_PX,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 90, alphaQuality: 90, effort: 4 })
    .toBuffer();
}

function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 255) return 255;
  return Math.round(value);
}

export async function persistStylized(webpBuffer: Buffer): Promise<StylizeResult> {
  const stylizedDir = process.env.STYLIZED_DIR
    ? path.resolve(process.env.STYLIZED_DIR)
    : path.resolve(process.cwd(), "public", "stylized");

  await fs.mkdir(stylizedDir, { recursive: true });

  const filename = `${crypto.randomUUID()}.webp`;
  const absPath = path.join(stylizedDir, filename);
  await fs.writeFile(absPath, webpBuffer);

  return {
    buffer: webpBuffer,
    mimeType: "image/webp",
    absPath,
    publicUrl: derivePublicUrl(absPath),
  };
}

function derivePublicUrl(absPath: string): string {
  const publicDir = path.resolve(process.cwd(), "public");
  if (absPath.startsWith(publicDir + path.sep)) {
    const rel = path.relative(publicDir, absPath);
    return "/" + rel.split(path.sep).join("/");
  }
  return "/stylized/" + path.basename(absPath);
}
