# pi-nostopcode

**One [Pi](https://pi.dev) extension, many free OpenAI-compatible providers.**

Instead of one extension per provider, `pi-nostopcode` registers a whole list of
free / free-tier endpoints at once. Every provider shows up under its own id in
`/login` and `/model`, discovers its catalog live from `/v1/models`, and falls
back to a verified snapshot when offline.

Ships with [Fortytwo](https://docs.fortytwo.network) as the first provider.

---

## Install

```bash
pi install git:github.com/troublescope/pi-nostopcode
```

Or from a local clone:

```bash
pi install ./pi-nostopcode
```

## Configure a provider

Providers authenticate with an API key from the environment. For Fortytwo:

```bash
export FORTYTWO_API_KEY="sk-ft-v1-..."
export MEGASEEK_API_KEY="msk-..."
export NVIDIA_API_KEY="nvapi-..."
```

Then start Pi, run `/login` → **Sign in with an API key** → **Fortytwo**, or just
`/model` and pick a Fortytwo model. Discovery hits `GET /v1/models` on refresh;
if it fails, the bundled snapshot is used so the list is never empty.

## Provider matrix

| Provider | Base URL | Env key | Free option |
| :--- | :--- | :--- | :--- |
| Fortytwo | `https://api.fortytwo.network/v1` | `FORTYTWO_API_KEY` | model id ending in `:free` |
| MegaSeek | `https://api.megaseek.dev/v1` | `MEGASEEK_API_KEY` | free tier: 100M tokens/day, 200k context |
| NVIDIA Build | `https://integrate.api.nvidia.com/v1` | `NVIDIA_API_KEY` | NIM catalog; chat models curated (embeddings excluded) |

> **Privacy / data handling.** Fortytwo's `:free` model collects prompts and
> completions to improve their models. Do not send secrets or personal data to a
> free model. Paid Fortytwo models are zero-data-retention by default.

## Add a provider

Adding a provider is one object. Anything OpenAI-compatible needs no code
beyond a definition:

```ts
// src/providers/example.ts
import type { FreeProviderDefinition } from "../types.ts";

export const example: FreeProviderDefinition = {
  id: "example",
  name: "Example",
  baseUrl: "https://api.example.com/v1",
  api: "openai-completions",
  apiKey: "$EXAMPLE_API_KEY",
  envKey: "EXAMPLE_API_KEY",
  models: [
    { id: "example-free", name: "Example Free", input: ["text"], contextWindow: 131072, maxTokens: 8192 },
  ],
};
```

Then add it to `src/registry.ts`:

```ts
import { example } from "./providers/example.ts";
export const PROVIDERS = [fortytwo, example];
```

Fields:

| Field | Purpose |
| :--- | :--- |
| `id` / `name` | Pi provider id and display name. |
| `baseUrl` / `api` | OpenAI-compatible endpoint (`api` defaults to `openai-completions`). |
| `apiKey` / `envKey` | Key for requests and for the discovery probe. |
| `models` | Verified snapshot (`id`, `name`, `input`, `contextWindow`, `maxTokens`, `reasoning`). |
| `modelsUrl` | Override discovery URL (default `${baseUrl}/models`). |
| `curatedOnly` | Live discovery keeps only ids listed in `models` (for mixed chat/embedding catalogs). |
| `oauth` | Optional native `/login` flow (device code, OAuth). |
| `capabilities` | Opt-in behavior flags (`cacheHints`, `wafRecovery`). Unset = plain chat. |

## Design

- **One registry, N registrations.** `index.ts` loops the registry and calls
  `pi.registerProvider` per entry — the SDK supports registering many providers
  from one extension.
- **Capability flags, not shared code paths.** Provider-specific behavior
  (cache hints, WAF framing) is opt-in per provider, so a plain free endpoint is
  never forced through another provider's quirks.
- **Never empty.** Discovery failure returns the verified snapshot.

## Develop

```bash
npm run dev     # run the extension in place
npm test        # unit tests (node --test)
```

## License

MIT
