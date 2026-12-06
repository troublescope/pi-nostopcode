/**
 * pi-nostopcode registers every provider in the registry under its own Pi
 * provider id. Providers are plain chat endpoints by default; provider-specific
 * behavior (cache hints, WAF framing) is opt-in through `capabilities`.
 */
import type { ExtensionAPI, ProviderConfig } from "@earendil-works/pi-coding-agent";
import { probeModels, resolveEnvKey, staticModels } from "./catalog.ts";
import { PROVIDERS } from "./registry.ts";
import type { FreeProviderDefinition } from "./types.ts";

/** Credential shapes Pi can hand back, and the field holding the bearer token. */
const CREDENTIAL_KEY_FIELD = { api_key: "key", oauth: "access" } as const;

type CredentialType = keyof typeof CREDENTIAL_KEY_FIELD;

const isCredentialType = (value: unknown): value is CredentialType =>
  typeof value === "string" && value in CREDENTIAL_KEY_FIELD;

/** Extracts the bearer token from whatever `/login` stored for this provider. */
export function credentialKey(credential: unknown): string | undefined {
  if (typeof credential !== "object" || credential === null) return undefined;
  const record = credential as Record<string, unknown>;
  if (!isCredentialType(record.type)) return undefined;
  const key = record[CREDENTIAL_KEY_FIELD[record.type]];
  return typeof key === "string" && key !== "" ? key : undefined;
}

function providerConfig(def: FreeProviderDefinition): ProviderConfig {
  return {
    name: def.name,
    baseUrl: def.baseUrl,
    api: def.api ?? "openai-completions",
    authHeader: def.authHeader ?? true,
    ...(def.apiKey ? { apiKey: def.apiKey } : {}),
    ...(def.headers ? { headers: { ...def.headers } } : {}),
    ...(def.oauth ? { oauth: def.oauth } : {}),
  };
}

function registerProvider(pi: ExtensionAPI, def: FreeProviderDefinition): void {
  const models = staticModels(def);
  pi.registerProvider(def.id, {
    ...providerConfig(def),
    models,
    refreshModels: async (context) => {
      if (!context.allowNetwork) return models;
      const key = credentialKey(context.credential) ?? resolveEnvKey(def);
      return probeModels(def, key, context.signal);
    },
  });
}

export default function (pi: ExtensionAPI): void {
  PROVIDERS.forEach((def) => registerProvider(pi, def));
}

export { PROVIDERS };
