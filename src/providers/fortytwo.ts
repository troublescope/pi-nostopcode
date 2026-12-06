import type { FreeProviderDefinition } from "../types.ts";

/**
 * Fortytwo — OpenAI-compatible Chat Completions on open-weight models.
 * Verified against https://docs.fortytwo.network (models, pricing, compatibility).
 *
 * Only the model whose id ends in `:free` costs nothing. The paid models are
 * included so an account with credits can use them, but a free-only setup
 * should stick to `deepseek/deepseek-v4.1-flash-1017:free`.
 *
 * Privacy: requests to `:free` models are collected and used to improve
 * Fortytwo's models. Do not send secrets or personal data to them.
 */
export const fortytwo: FreeProviderDefinition = {
  id: "fortytwo",
  name: "Fortytwo",
  baseUrl: "https://api.fortytwo.network/v1",
  api: "openai-completions",
  apiKey: "$FORTYTWO_API_KEY",
  envKey: "FORTYTWO_API_KEY",
  authHeader: true,
  models: [
    {
      id: "qwen/qwen3.8-27b",
      name: "Qwen3.8 27B (Fortytwo)",
      reasoning: true,
      input: ["text", "image"],
      contextWindow: 262_144,
      maxTokens: 235_929,
    },
    {
      id: "deepseek/deepseek-v4.1-flash-1017",
      name: "DeepSeek V4.1 Flash 1017 (Fortytwo)",
      reasoning: true,
      input: ["text", "image"],
      contextWindow: 1_048_576,
      maxTokens: 262_144,
    },
    {
      id: "deepseek/deepseek-v4.1-flash-1017:free",
      name: "DeepSeek V4.1 Flash 1017 Free (Fortytwo)",
      reasoning: true,
      input: ["text", "image"],
      contextWindow: 1_048_576,
      maxTokens: 262_144,
    },
    {
      id: "nvidia/nemotron-3.5-super-vl",
      name: "Nemotron 3.5 Super VL (Fortytwo)",
      reasoning: true,
      input: ["text", "image"],
      contextWindow: 262_144,
      maxTokens: 235_929,
    },
  ],
  // Fortytwo ignores prompt_cache_key (caching is automatic) and has no WAF
  // framing, so it stays a plain chat provider.
  capabilities: { cacheHints: false, wafRecovery: false },
};
