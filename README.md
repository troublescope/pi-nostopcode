<div align="center">

# ▲ pi-nostopcode

**One Pi extension. Every free provider.**

Register a whole list of free, OpenAI-compatible endpoints into a single Pi
`/model` picker, with live catalog discovery, offline fallback, and zero config.

<br/>

[![pi-package](https://img.shields.io/badge/pi-package-black)](https://pi.dev)
[![providers](https://img.shields.io/badge/providers-4-blue)](#providers)
[![license](https://img.shields.io/badge/license-MIT-000000)](#license)
[![status](https://img.shields.io/badge/status-beta-orange)](#)

<br/>

**[Quickstart](#quickstart)&nbsp;&nbsp;·&nbsp;&nbsp;[Providers](#providers)&nbsp;&nbsp;·&nbsp;&nbsp;[Add a provider](#add-a-provider)&nbsp;&nbsp;·&nbsp;&nbsp;[Design](#design)**

</div>

---

## Quickstart

Install the extension into [Pi](https://pi.dev):

```bash
pi install git:github.com/troublescope/pi-nostopcode
```

Set the key(s) for the provider(s) you want:

```bash
export FORTYTWO_API_KEY="sk-ft-v1-..."
export MEGASEEK_API_KEY="msk-..."
export NVIDIA_API_KEY="nvapi-..."
export NUMES_API_KEY="sk-..."
```

Start Pi, run `/login` → **Sign in with an API key** → pick a provider, then
`/model` to choose a model. Each provider discovers its catalog from
`/v1/models` on refresh; if that fails, a verified snapshot is served so the
list is never empty.

---

## Providers

Everything below is OpenAI-compatible and registers under its own id in
`/login` and `/model`.

| Provider | Base URL | Env key | Free tier |
| :--- | :--- | :--- | :--- |
| **Fortytwo** | `https://api.fortytwo.network/v1` | `FORTYTWO_API_KEY` | model id ending in `:free` |
| **MegaSeek** | `https://api.megaseek.dev/v1` | `MEGASEEK_API_KEY` | 100M tokens/day · 200k context |
| **NVIDIA Build** | `https://integrate.api.nvidia.com/v1` | `NVIDIA_API_KEY` | NIM catalog, chat models curated |
| **Numes** | `https://api.numes.ai/api/v1` | `NUMES_API_KEY` | pay-per-request gateway; append `:free` for zero-priced endpoints |

<br/>

> **Data handling.** Fortytwo's `:free` model and free-tier endpoints collect
> prompts to improve their models. Don't send secrets or personal data to a free
> model. Paid Fortytwo models are zero-data-retention by default. Numes bills
> per request from a USD or BTC balance, and every response carries the exact
> cost. Free (`:free`) endpoints never fall back to paid supply.

---

## Add a provider

Adding a provider is **one object**. Anything OpenAI-compatible needs no code
beyond this definition:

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

Then register it:

```ts
// src/registry.ts
import { example } from "./providers/example.ts";
export const PROVIDERS = [fortytwo, megaseek, nvidia, example];
```

<details>
<summary><b>Definition fields</b></summary>

<br/>

| Field | Purpose |
| :--- | :--- |
| `id` · `name` | Pi provider id and display name. |
| `baseUrl` · `api` | OpenAI-compatible endpoint (`api` defaults to `openai-completions`). |
| `apiKey` · `envKey` | Key for requests and for the discovery probe. |
| `models` | Verified snapshot (`id`, `name`, `input`, `contextWindow`, `maxTokens`, `reasoning`). |
| `modelsUrl` | Override discovery URL (default `${baseUrl}/models`). |
| `curatedOnly` | Live discovery keeps only ids in `models`, for mixed chat/embedding catalogs. |
| `excludeIds` | Predicate dropping discovery ids that must not register (e.g. Numes `:e2ee`). |
| `compat` | OpenAI-compat overrides applied to every model of the provider. |
| `oauth` | Optional native `/login` flow (device code, OAuth). |
| `capabilities` | Opt-in behavior flags (`cacheHints`, `wafRecovery`). Unset = plain chat. |

</details>

---

## Design

- **One registry, N registrations.** `index.ts` loops the registry and calls
  `pi.registerProvider` per entry; the SDK supports many providers from a single
  extension.
- **Capability flags, not shared code paths.** Provider-specific behavior (cache
  hints, WAF framing) is opt-in, so a plain free endpoint is never forced through
  another provider's quirks.
- **Never empty.** Any discovery failure falls back to the verified snapshot.
- **Enriched discovery.** OpenRouter-style `/models` payloads (Numes) contribute
  context, output limits, input modalities, and reasoning support for unknown
  ids; verified snapshot hints always win.
- **Curated when it counts.** `curatedOnly` keeps a mixed catalog (e.g. NVIDIA
  NIM's chat + embedding models) from registering non-chat entries as chat.

---

## Develop

```bash
npm run dev     # run the extension in place
npm test        # unit tests (node --test)
```

---

## License

[MIT](./LICENSE)
