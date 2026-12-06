import type { ProviderModelConfig } from "@earendil-works/pi-coding-agent";
import type { FreeProviderDefinition, ModelCompat, ModelHint } from "./types.ts";

const ZERO_COST: ProviderModelConfig["cost"] = Object.freeze({
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
});

// Unverified catalog entries stay conservative: a wrong image/reasoning claim
// fails the first request, a missing one only narrows what is offered.
const DEFAULT_CONTEXT = 131_072;
const DEFAULT_MAX_TOKENS = 8_192;

/** Turns a verified snapshot hint (plus provider compat) into a Pi chat model config. */
export function modelConfigFromHint(
  hint: ModelHint,
  providerCompat?: ModelCompat,
): ProviderModelConfig {
  return {
    id: hint.id,
    // Free-model ids sometimes carry a `:free` suffix; keep the raw id in the name.
    name: hint.name ?? hint.id,
    reasoning: hint.reasoning ?? true,
    input: hint.input ?? ["text"],
    cost: { ...ZERO_COST },
    contextWindow: hint.contextWindow ?? DEFAULT_CONTEXT,
    maxTokens: hint.maxTokens ?? DEFAULT_MAX_TOKENS,
    compat: { supportsDeveloperRole: false, ...providerCompat, ...hint.compat },
  };
}

export function staticModels(def: FreeProviderDefinition): ProviderModelConfig[] {
  return def.models.map((hint) => modelConfigFromHint(hint, def.compat));
}

function hintsById(def: FreeProviderDefinition): Map<string, ModelHint> {
  return new Map(def.models.map((hint) => [hint.id, hint]));
}

function discoveryUrl(def: FreeProviderDefinition): string {
  return def.modelsUrl ?? `${def.baseUrl.replace(/\/+$/, "")}/models`;
}

/**
 * OpenRouter-style `/models` entry: beyond the id it declares context, output
 * limits, input modalities, and reasoning support. Every field is optional;
 * gateways that only send `id` still work through the conservative defaults.
 */
type CatalogEntry = {
  id?: unknown;
  name?: unknown;
  context_length?: unknown;
  architecture?: { input_modalities?: unknown };
  top_provider?: { max_completion_tokens?: unknown };
  reasoning?: unknown;
  supported_parameters?: unknown;
};

/** Platform output ceilings are a sane conservative bound for discovered ids. */
const DISCOVERED_MAX_TOKENS_CAP = 131_072;

const asPositiveInt = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;

/** Maps an optional `architecture.input_modalities` onto Pi's `input` union. */
function inputModalities(value: unknown): ("text" | "image")[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const modalities = value.filter(
    (m): m is "text" | "image" => m === "text" || m === "image",
  );
  return modalities.length > 0 ? [...new Set(modalities)] : undefined;
}

/** True only when reasoning support is *declared*; undetectable stays undefined. */
function declaredReasoning(entry: CatalogEntry): boolean | undefined {
  if (typeof entry.reasoning === "object" && entry.reasoning !== null) return true;
  return Array.isArray(entry.supported_parameters)
    ? entry.supported_parameters.includes("reasoning")
    : undefined;
}

/** Fills the fields a discovery entry declares beyond its id. */
function hintFromEntry(entry: CatalogEntry): ModelHint {
  const maxCompletionTokens = asPositiveInt(entry.top_provider?.max_completion_tokens);
  return {
    id: String(entry.id),
    ...(typeof entry.name === "string" && entry.name !== "" ? { name: entry.name } : {}),
    ...(asPositiveInt(entry.context_length) ? { contextWindow: entry.context_length as number } : {}),
    ...(maxCompletionTokens
      ? { maxTokens: Math.min(maxCompletionTokens, DISCOVERED_MAX_TOKENS_CAP) }
      : {}),
    ...(inputModalities(entry.architecture?.input_modalities)
      ? { input: inputModalities(entry.architecture?.input_modalities) }
      : {}),
    ...(declaredReasoning(entry) !== undefined ? { reasoning: declaredReasoning(entry) } : {}),
  };
}

/**
 * Verified model hints from the snapshot, plus any richer entries discovery
 * returned. Hints win over discovery: they were vetted, the catalog is live.
 */
function hintSources(
  def: FreeProviderDefinition,
  entries: Map<string, CatalogEntry>,
): ModelHint[] {
  const hints = hintsById(def);
  return [...entries.keys()].map((id) => ({ ...hintFromEntry(entries.get(id)!), ...hints.get(id), id }));
}

/**
 * Verified, non-empty model entries from an OpenAI-compatible `/models`
 * payload. One pass (`flatMap`) plus a `Set`, so duplicate ids cannot register
 * the same model twice.
 */
function catalogEntries(json: { data?: CatalogEntry[] }): Map<string, CatalogEntry> {
  const entries = (json.data ?? []).flatMap((entry) => {
    const id = entry?.id;
    return typeof id === "string" && id !== "" ? [[id, entry] as const] : [];
  });
  return new Map(entries);
}

/**
 * Fetches `${baseUrl}/models` (OpenAI-compatible) and maps ids onto verified
 * hints. Ids without a hint still appear, with conservative defaults. Any
 * failure returns the static snapshot, so the provider is never empty.
 */
export async function probeModels(
  def: FreeProviderDefinition,
  apiKey: string | undefined,
  signal: AbortSignal,
): Promise<ProviderModelConfig[]> {
  const fallback = staticModels(def);
  try {
    const res = await fetch(discoveryUrl(def), {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      signal,
    });
    if (!res.ok) return fallback;
    const entries = catalogEntries((await res.json()) as { data?: CatalogEntry[] });
    if (entries.size === 0) return fallback;
    for (const exclude of def.excludeIds ? [def.excludeIds] : []) {
      for (const id of entries.keys()) if (exclude(id)) entries.delete(id);
    }
    // A curated catalog only exposes ids we vetted; live discovery just confirms
    // which of them still exist, so embedding/safety models never leak in.
    if (def.curatedOnly) {
      const hints = hintsById(def);
      for (const id of entries.keys()) if (!hints.has(id)) entries.delete(id);
    }
    if (entries.size === 0) return fallback;
    return hintSources(def, entries).map((hint) => modelConfigFromHint(hint, def.compat));
  } catch {
    return fallback;
  }
}

/** Resolves the API key the discovery probe should use for this provider. */
export function resolveEnvKey(def: FreeProviderDefinition): string | undefined {
  if (def.envKey) return process.env[def.envKey];
  if (def.apiKey?.startsWith("$")) return process.env[def.apiKey.slice(1)];
  return undefined;
}
