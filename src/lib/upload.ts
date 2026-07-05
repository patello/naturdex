import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export interface UploadedImage {
  /** Absolute filesystem path where the file was saved. */
  absPath: string;
  /** Public URL path (e.g. `/uploads/abc.jpg`) for serving over HTTP. */
  publicUrl: string;
  mimeType: string;
  size: number;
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

  const ext = MIME_TO_EXT[mimeType] ?? "bin";
  const filename = `${crypto.randomUUID()}.${ext}`;
  const absPath = path.join(uploadDir, filename);

  await fs.writeFile(absPath, buffer);

  return {
    absPath,
    publicUrl: derivePublicUrl(absPath),
    mimeType,
    size: buffer.byteLength,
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
