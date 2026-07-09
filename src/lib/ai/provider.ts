import { createOpenAI } from "@ai-sdk/openai";

/**
 * OpenAI-compatible provider. Configured via env to work with:
 *  - OpenRouter (default): https://openrouter.ai/api/v1
 *  - Google Gemini's OpenAI-compatible proxy
 *  - Z.AI, OpenAI itself, local LLMs, etc.
 *
 * When targeting OpenRouter, set:
 *   OPENAI_BASE_URL=https://openrouter.ai/api/v1
 *   OPENAI_API_KEY=sk-or-v1-...
 *   OPENAI_MODEL=google/gemini-2.0-flash-exp:free   (or any other OR model)
 *   APP_URL=https://naturdex.patello.se               (optional — for OR rankings)
 *   APP_NAME=NaturDex                                  (optional — for OR rankings)
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required env var ${name}. Copy .env.example to .env.local and fill in the values.`,
    );
  }
  return value;
}

export interface ProviderConfig {
  baseURL: string;
  apiKey: string;
  /** Primary multimodal text/vision model — used for structured identify. */
  modelId: string;
  /**
   * Image-editing model — used for the stylized-portrait pipeline. Defaults to
   * `modelId` so a single-model config (e.g. the non-lite image model that can
   * do both identify and image edit) still works without a second variable.
   */
  imageModelId: string;
  headers: Record<string, string>;
}

/**
 * Resolved provider configuration. Used by `getModel` (AI SDK path) and by
 * callers that need raw HTTP access (e.g. image-editing chat completions on
 * OpenRouter, which the AI SDK does not model directly).
 */
export function getProviderConfig(): ProviderConfig {
  const baseURL = requireEnv("OPENAI_BASE_URL");
  const apiKey = requireEnv("OPENAI_API_KEY");
  const modelId = process.env.OPENAI_MODEL ?? "google/gemini-2.0-flash-exp:free";
  const imageModelId = process.env.OPENAI_IMAGE_MODEL ?? modelId;

  // OpenRouter attribution headers (ignored by other providers).
  const headers: Record<string, string> = {};
  if (process.env.APP_URL) headers["HTTP-Referer"] = process.env.APP_URL;
  if (process.env.APP_NAME) headers["X-Title"] = process.env.APP_NAME;

  return { baseURL, apiKey, modelId, imageModelId, headers };
}

export function getModel() {
  const { baseURL, apiKey, modelId, headers } = getProviderConfig();
  const provider = createOpenAI({ baseURL, apiKey, headers });
  return provider(modelId);
}
