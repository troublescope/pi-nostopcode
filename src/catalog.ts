import type { ProviderModelConfig } from "@earendil-works/pi-coding-agent";
import type { FreeProviderDefinition, ModelHint } from "./types.ts";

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

/** Turns a verified snapshot hint into a Pi chat model config. */
export function modelConfigFromHint(hint: ModelHint): ProviderModelConfig {
  return {
    id: hint.id,
    // Free-model ids sometimes carry a `:free` suffix; keep the raw id in the name.
    name: hint.name ?? hint.id,
    reasoning: hint.reasoning ?? true,
    input: hint.input ?? ["text"],
    cost: { ...ZERO_COST },
    contextWindow: hint.contextWindow ?? DEFAULT_CONTEXT,
    maxTokens: hint.maxTokens ?? DEFAULT_MAX_TOKENS,
    compat: { supportsDeveloperRole: false },
  };
}

export function staticModels(def: FreeProviderDefinition): ProviderModelConfig[] {
  return def.models.map(modelConfigFromHint);
}

function hintsById(def: FreeProviderDefinition): Map<string, ModelHint> {
  return new Map(def.models.map((hint) => [hint.id, hint]));
}

function discoveryUrl(def: FreeProviderDefinition): string {
  return def.modelsUrl ?? `${def.baseUrl.replace(/\/+$/, "")}/models`;
}

/**
 * Unique, non-empty model ids from an OpenAI-compatible `/models` payload.
 * One pass (`flatMap`) plus a `Set`, so duplicate ids cannot register the same
 * model twice.
 */
function catalogIds(json: { data?: { id?: unknown }[] }): string[] {
  const ids = (json.data ?? []).flatMap((entry) => {
    const id = entry?.id;
    return typeof id === "string" && id !== "" ? [id] : [];
  });
  return [...new Set(ids)];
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
    const ids = catalogIds((await res.json()) as { data?: { id?: unknown }[] });
    if (ids.length === 0) return fallback;
    const hints = hintsById(def);
    // A curated catalog only exposes ids we vetted; live discovery just confirms
    // which of them still exist, so embedding/safety models never leak in.
    const visible = def.curatedOnly ? ids.filter((id) => hints.has(id)) : ids;
    if (visible.length === 0) return fallback;
    return visible.map((id) => modelConfigFromHint(hints.get(id) ?? { id }));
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
