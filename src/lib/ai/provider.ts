import { createOpenAI } from "@ai-sdk/openai";

/**
 * OpenAI-compatible provider. The same package works for:
 *  - Google Gemini (via https://generativelanguage.googleapis.com/v1beta/openai/)
 *  - Z.AI
 *  - OpenAI itself
 *  - any other OpenAI-compatible host
 *
 * Configure via env (see .env.example). The model is selected at call time so
 * it can be swapped without code changes.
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
  const modelId = process.env.OPENAI_MODEL ?? "gemini-2.0-flash-exp";

  const provider = createOpenAI({ baseURL, apiKey });
  return provider(modelId);
}
