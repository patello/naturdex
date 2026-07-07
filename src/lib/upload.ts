import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);


export interface UploadedImage {
  /** Absolute filesystem path where the file was saved. */
  absPath: string;
  /** Public URL path (e.g. `/uploads/abc.jpg`) for serving over HTTP. */
  publicUrl: string;
  mimeType: string;
  size: number;
  optimizedBuffer: Buffer;
}

export function validateImage(mimeType: string, size: number): void {
  if (!ALLOWED_MIME.has(mimeType)) {
    throw new Error(
      `Unsupported MIME type: ${mimeType}. Allowed: ${[...ALLOWED_MIME].join(", ")}`,
    );
  }
  if (size > MAX_BYTES) {
    throw new Error(`File too large: ${size} bytes. Max: ${MAX_BYTES} bytes (10 MB).`);
  }
}

export async function saveUploadedImage(
  buffer: Buffer,
  mimeType: string,
): Promise<UploadedImage> {
  validateImage(mimeType, buffer.byteLength);

  const uploadDir = process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.resolve(process.cwd(), "public", "uploads");

  await fs.mkdir(uploadDir, { recursive: true });

  // Optimize and scale the image to max 800px on the longest edge, WebP format
  const optimizedBuffer = await sharp(buffer)
    .rotate()
    .resize({
      width: 800,
      height: 800,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer();

  const filename = `${crypto.randomUUID()}.webp`;
  const absPath = path.join(uploadDir, filename);

  await fs.writeFile(absPath, optimizedBuffer);

  return {
    absPath,
    publicUrl: derivePublicUrl(absPath),
    mimeType: "image/webp",
    size: optimizedBuffer.byteLength,
    optimizedBuffer,
  };
}

function derivePublicUrl(absPath: string): string {
  const publicDir = path.resolve(process.cwd(), "public");
  if (absPath.startsWith(publicDir + path.sep)) {
    const rel = path.relative(publicDir, absPath);
    return "/" + rel.split(path.sep).join("/");
  }
  return "/uploads/" + path.basename(absPath);
}
