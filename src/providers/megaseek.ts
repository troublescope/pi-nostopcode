import type { FreeProviderDefinition } from "../types.ts";

/**
 * MegaSeek — OpenAI-compatible Chat Completions, free tier 100M tokens/day.
 * Verified against https://megaseek.dev/docs (base URL, models, limits).
 *
 * Free plan: 10 requests/min, 3 concurrent, 100,000,000 tokens/day, and a
 * limited context (200k tokens). Key starts with `msk-` and is sent as
 * `Authorization: Bearer <key>`.
 */
export const megaseek: FreeProviderDefinition = {
  id: "megaseek",
  name: "MegaSeek",
  baseUrl: "https://api.megaseek.dev/v1",
  api: "openai-completions",
  apiKey: "$MEGASEEK_API_KEY",
  envKey: "MEGASEEK_API_KEY",
  authHeader: true,
  models: [
    {
      id: "deepseek-v4.1-flash",
      name: "DeepSeek V4.1 Flash (MegaSeek)",
      reasoning: true,
      // The docs do not advertise image input; stay text-only until confirmed.
      input: ["text"],
      contextWindow: 200_000,
      maxTokens: 8_192,
    },
  ],
  capabilities: { cacheHints: false, wafRecovery: false },
};
