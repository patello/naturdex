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

export function getModel() {
  const baseURL = requireEnv("OPENAI_BASE_URL");
  const apiKey = requireEnv("OPENAI_API_KEY");
  const modelId = process.env.OPENAI_MODEL ?? "google/gemini-2.0-flash-exp:free";

  // OpenRouter attribution headers (ignored by other providers).
  const headers: Record<string, string> = {};
  if (process.env.APP_URL) headers["HTTP-Referer"] = process.env.APP_URL;
  if (process.env.APP_NAME) headers["X-Title"] = process.env.APP_NAME;

  const provider = createOpenAI({ baseURL, apiKey, headers });
  return provider(modelId);
}
