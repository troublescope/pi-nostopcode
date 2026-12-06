import type { FreeProviderDefinition } from "../types.ts";

/**
 * Numes — OpenAI-compatible marketplace gateway routing across independent,
 * verified providers. Verified against https://numes.ai/docs/quickstart,
 * https://numes.ai/docs/models, and https://numes.ai/docs/integrations/coding-agents.
 *
 * Base URL is `https://api.numes.ai/api/v1`; keys are inference keys from the
 * dashboard (`sk-...`), sent as `Authorization: Bearer <key>`. Every key is
 * permanently bound to USD or BTC, and each response carries the exact cost.
 *
 * Catalog: `GET /models` requires the key (pricing is per key currency) and
 * returns an OpenRouter-style payload, so live discovery enriches each model
 * with `context_length`, `top_provider.max_completion_tokens`,
 * `architecture.input_modalities`, and reasoning support. Because the catalog
 * is dynamic and currency-dependent, the snapshot below is only the docs'
 * reference entry to guarantee a non-empty picker before the first refresh —
 * discovery is authoritative from then on.
 *
 * Output limits: configured `maxTokens` must stay within
 * `top_provider.max_completion_tokens` and the platform cap of 131,072
 * (enforced in the discovery enrichment).
 *
 * Compat: the docs' manual Pi config sets `supportsStore: false`,
 * `supportsDeveloperRole: false`, and `maxTokensField: "max_tokens"`.
 * `supportsReasoningEffort` stays false — safe for every model — so discovered
 * reasoning models run without effort control. Per-model `compat` in `models`
 * can opt a specific snapshot entry into
 * `{ supportsReasoningEffort: true, thinkingFormat: "openrouter" }`.
 *
 * Qualifiers: ids may carry `:free` (zero-priced endpoints, never falls back
 * to paid supply), `:e2ee` (end-to-end encrypted, rejected on standard
 * `/chat/completions` — excluded below), and `:org-<handle>` (org-shared).
 */
export const numes: FreeProviderDefinition = {
  id: "numes",
  name: "Numes",
  baseUrl: "https://api.numes.ai/api/v1",
  api: "openai-completions",
  apiKey: "$NUMES_API_KEY",
  envKey: "NUMES_API_KEY",
  authHeader: true,
  excludeIds: (id) => id.endsWith(":e2ee"),
  compat: {
    supportsStore: false,
    supportsDeveloperRole: false,
    supportsReasoningEffort: false,
    maxTokensField: "max_tokens",
  },
  models: [
    {
      id: "openai/gpt-6-luna",
      name: "GPT-6 Luna (Numes)",
      reasoning: false,
      input: ["text"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
  ],
  capabilities: { cacheHints: false, wafRecovery: false },
};
