/**
 * pi-nostopcode — one Pi extension, many free OpenAI-compatible providers.
 *
 * Each provider in the registry is registered independently, so a `/model`
 * picker gets every provider's catalog under its own id. Providers are plain
 * chat endpoints by default; provider-specific behavior (cache hints, WAF
 * framing) is opt-in through `capabilities` so it never touches the others.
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

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** Extracts the bearer token from whatever `/login` stored for this provider. */
export function credentialKey(credential: unknown): string | undefined {
  if (typeof credential !== "object" || credential === null) return undefined;
  const record = credential as Record<string, unknown>;
  if (!isCredentialType(record.type)) return undefined;
  return nonEmptyString(record[CREDENTIAL_KEY_FIELD[record.type]]);
}

/** Everything about a Pi provider config except the live-catalog refresh. */
function providerConfig(def: FreeProviderDefinition): ProviderConfig {
  return {
    name: def.name,
    baseUrl: def.baseUrl,
    api: def.api ?? "openai-completions",
    authHeader: def.authHeader ?? true,
    // Served until the first refreshModels phase replaces it with the live catalog.
    models: staticModels(def),
    ...(def.apiKey ? { apiKey: def.apiKey } : {}),
    ...(def.headers ? { headers: { ...def.headers } } : {}),
    ...(def.oauth ? { oauth: def.oauth } : {}),
  };
}

function registerProvider(pi: ExtensionAPI, def: FreeProviderDefinition): void {
  const fallback = () => staticModels(def);
  pi.registerProvider(def.id, {
    ...providerConfig(def),
    refreshModels: async (context) => {
      if (!context.allowNetwork) return fallback();
      const key = credentialKey(context.credential) ?? resolveEnvKey(def);
      return probeModels(def, key, context.signal);
    },
  });
}

export default function (pi: ExtensionAPI): void {
  PROVIDERS.forEach((def) => registerProvider(pi, def));
}

export { PROVIDERS };
