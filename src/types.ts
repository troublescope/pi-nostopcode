import type { ProviderConfig, ProviderModelConfig } from "@earendil-works/pi-coding-agent";
import type { OpenAICompletionsCompat } from "@earendil-works/pi-ai";

/**
 * What a provider lets this extension (and future hooks) do beyond plain chat.
 * Kept explicit so provider-specific behavior never leaks into the generic path:
 * a provider opts in, the generic pipeline stays untouched otherwise.
 */
export type ProviderCapabilities = {
  /** Inject prompt-cache hints (delegated to pi-cachedx through its event bridge). */
  cacheHints?: boolean;
  /** Some free gateways score language/content and need payload framing. */
  wafRecovery?: boolean;
};

/**
 * A verified snapshot model. Discovery from `/v1/models` only returns an `id`;
 * this carries the metadata a provider documents (limits, input modalities).
 */
export type ModelHint = {
  id: string;
  name?: string;
  reasoning?: boolean;
  input?: ("text" | "image")[];
  contextWindow?: number;
  maxTokens?: number;
  /** Per-model compat overrides; merged over the provider-level `compat`. */
  compat?: ModelCompat;
};

/**
 * The chat member of Pi's model-config union; only it carries token limits
 * and OpenAI-compat overrides.
 */
type ChatModelConfig = Extract<ProviderModelConfig, { type?: "chat" }>;

/** OpenAI-compatibility overrides for a model (e.g. `maxTokensField`, `thinkingFormat`). */
export type ModelCompat = OpenAICompletionsCompat;

/**
 * One free (or free-tier) provider. Everything needed to register a Pi provider
 * lives here; adding a provider means adding one object to the registry.
 */
export type FreeProviderDefinition = {
  /** Pi provider id shown in `/login` and `/model`. */
  id: string;
  /** Display name. */
  name: string;
  /** OpenAI-compatible base URL, e.g. `https://host/v1`. */
  baseUrl: string;
  /** Legacy `api` type; defaults to `openai-completions`. */
  api?: string;
  /** API key literal / env interpolation, e.g. `$FORTYTWO_API_KEY`. */
  apiKey?: string;
  /** Env var the discovery probe reads the key from. */
  envKey?: string;
  /** Send `Authorization: Bearer <key>` (default true when `apiKey` is set). */
  authHeader?: boolean;
  /** Extra static headers sent on every request. */
  headers?: Record<string, string>;
  /** Full discovery URL; defaults to `${baseUrl}/models`. */
  modelsUrl?: string;
  /** Verified snapshot served until the first successful discovery. */
  models: ModelHint[];
  /**
   * Ids discovery returns but this provider must not register — e.g. encrypted
   * variants that reject standard `/chat/completions`. Applied before
   * `curatedOnly` filtering.
   */
  excludeIds?: (id: string) => boolean;
  /**
   * OpenAI-compat overrides applied to every model of this provider
   * (snapshot and discovered alike). Per-model `compat` in `models` wins.
   */
  compat?: ModelCompat;
  /**
   * When true, live discovery only keeps ids already present in `models`.
   * Use for catalogs that mix chat with embedding/safety/reranker models, so
   * non-chat entries never get registered as chat models.
   */
  curatedOnly?: boolean;
  /** Optional native `/login` flow (device code, OAuth, ...). */
  oauth?: ProviderConfig["oauth"];
  /** Behavior flags consumed by hooks; absent means "plain chat provider". */
  capabilities?: ProviderCapabilities;
};
