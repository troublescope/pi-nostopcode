/**
 * pi-nostopcode — one Pi extension, many free OpenAI-compatible providers.
 *
 * Each provider in the registry is registered independently, so a `/model`
 * picker gets every provider's catalog under its own id. Providers are plain
 * chat endpoints by default; provider-specific behavior (cache hints, WAF
 * framing) is opt-in through `capabilities` so it never touches the others.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { probeModels, resolveEnvKey, staticModels } from "./catalog.ts";
import { PROVIDERS } from "./registry.ts";
import type { FreeProviderDefinition } from "./types.ts";

function credentialKey(credential: unknown): string | undefined {
  if (!credential || typeof credential !== "object") return undefined;
  const record = credential as Record<string, unknown>;
  if (record.type === "api_key" && typeof record.key === "string" && record.key) return record.key;
  if (record.type === "oauth" && typeof record.access === "string" && record.access) return record.access;
  return undefined;
}

function registerProvider(pi: ExtensionAPI, def: FreeProviderDefinition): void {
  const fallback = () => staticModels(def);
  pi.registerProvider(def.id, {
    name: def.name,
    baseUrl: def.baseUrl,
    api: def.api ?? "openai-completions",
    ...(def.apiKey ? { apiKey: def.apiKey } : {}),
    ...(def.headers ? { headers: { ...def.headers } } : {}),
    ...(def.oauth ? { oauth: def.oauth } : {}),
    authHeader: def.authHeader ?? true,
    // Served until the first refreshModels phase replaces it with the live catalog.
    models: fallback(),
    refreshModels: async (context) => {
      if (!context.allowNetwork) return fallback();
      const key = credentialKey(context.credential) ?? resolveEnvKey(def);
      return probeModels(def, key, context.signal);
    },
  });
}

export default function (pi: ExtensionAPI): void {
  for (const def of PROVIDERS) registerProvider(pi, def);
}

export { PROVIDERS };
