import assert from "node:assert/strict";
import { test } from "node:test";
import type { ExtensionAPI, ProviderConfig, ProviderModelConfig } from "@earendil-works/pi-coding-agent";
import type { OpenAICompletionsCompat } from "@earendil-works/pi-ai";
import register, { credentialKey } from "../src/index.ts";
import { PROVIDERS } from "../src/registry.ts";
import { probeModels, staticModels } from "../src/catalog.ts";
import type { FreeProviderDefinition } from "../src/types.ts";

type Refresh = Parameters<NonNullable<ProviderConfig["refreshModels"]>>[0];

/** The chat member of the model-config union; only it carries token limits. */
type ChatModel = Extract<ProviderModelConfig, { type?: "chat" }>;

const chatModels = (models: ProviderModelConfig[] | undefined): ChatModel[] =>
  (models ?? []) as ChatModel[];

/** Pi types `compat` as the union over all APIs; this extension is openai-completions. */
const openaiCompat = (model: ChatModel | undefined): OpenAICompletionsCompat | undefined =>
  model?.compat as OpenAICompletionsCompat | undefined;

function capture(): { pi: ExtensionAPI; providers: Map<string, ProviderConfig> } {
  const providers = new Map<string, ProviderConfig>();
  const pi = {
    registerProvider: (name: string, config: ProviderConfig) => providers.set(name, config),
  } as unknown as ExtensionAPI;
  return { pi, providers };
}

test("registers every provider in the registry under its own id", () => {
  const { pi, providers } = capture();
  register(pi);
  assert.deepEqual([...providers.keys()], PROVIDERS.map((p) => p.id));
  const ft = providers.get("fortytwo");
  assert.equal(ft?.baseUrl, "https://api.fortytwo.network/v1");
  assert.equal(ft?.api, "openai-completions");
  assert.equal(ft?.apiKey, "$FORTYTWO_API_KEY");
});

test("MegaSeek registers with its documented base URL, env key, and free model", () => {
  const { pi, providers } = capture();
  register(pi);
  const ms = providers.get("megaseek");
  assert.equal(ms?.baseUrl, "https://api.megaseek.dev/v1");
  assert.equal(ms?.apiKey, "$MEGASEEK_API_KEY");
  const model = chatModels(ms?.models).find((m) => m.id === "deepseek-v4.1-flash");
  assert.equal(model?.contextWindow, 200_000);
});

test("NVIDIA registers as a curated catalog so embedding models never leak in", async (t) => {
  const { pi, providers } = capture();
  register(pi);
  const nv = providers.get("nvidia");
  assert.equal(nv?.baseUrl, "https://integrate.api.nvidia.com/v1");
  assert.equal(nv?.apiKey, "$NVIDIA_API_KEY");
  t.mock.method(globalThis, "fetch", async () => Response.json({
    data: [
      { id: "nvidia/nemotron-3-ultra-550b-a55b" },
      { id: "nvidia/nemotron-3.5-embed-8b" },
      { id: "nvidia/nv-embedqa-mistral-7b-v2" },
      { id: "snowflake/arctic-embed-l" },
    ],
  }));
  const models = await nv?.refreshModels?.({ allowNetwork: true, signal: new AbortController().signal, publish: async () => true } as Refresh);
  assert.deepEqual(models?.map((m) => m.id), ["nvidia/nemotron-3-ultra-550b-a55b"]);
});

test("offline refresh serves the verified snapshot with documented limits", async () => {
  const { pi, providers } = capture();
  register(pi);
  const signal = new AbortController().signal;
  const models = await providers.get("fortytwo")?.refreshModels?.({ allowNetwork: false, signal, publish: async () => true } as Refresh);
  const free = chatModels(models).find((m) => m.id === "deepseek/deepseek-v4.1-flash-1017:free");
  assert.ok(free);
  assert.equal(free.contextWindow, 1_048_576);
  assert.equal(free.maxTokens, 262_144);
});

test("discovery maps live ids onto verified hints and defaults unknown ids", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({
    data: [
      { id: "qwen/qwen3.8-27b" },
      { id: "brand/new-model" },
      { id: 42 },
    ],
  }));
  const def: FreeProviderDefinition = PROVIDERS[0]!;
  const models = chatModels(await probeModels(def, "sk-test", new AbortController().signal));
  const qwen = models.find((m) => m.id === "qwen/qwen3.8-27b");
  assert.equal(qwen?.contextWindow, 262_144);
  assert.deepEqual(qwen?.input, ["text", "image"]);
  const unknown = models.find((m) => m.id === "brand/new-model");
  assert.equal(unknown?.input[0], "text");
  assert.equal(models.some((m) => m.id === "42"), false);
});

test("discovery failure falls back to the static snapshot", async (t) => {
  t.mock.method(globalThis, "fetch", async () => { throw new Error("offline"); });
  const def: FreeProviderDefinition = PROVIDERS[0]!;
  const models = await probeModels(def, undefined, new AbortController().signal);
  assert.deepEqual(models.map((m) => m.id), staticModels(def).map((m) => m.id));
});

test("duplicate ids in a live catalog are registered once", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({
    data: [{ id: "qwen/qwen3.8-27b" }, { id: "qwen/qwen3.8-27b" }, { id: null }, {}],
  }));
  const models = await probeModels(PROVIDERS[0], undefined, new AbortController().signal);
  assert.deepEqual(models.map((m) => m.id), ["qwen/qwen3.8-27b"]);
});

test("a curated catalog with no matching live ids falls back instead of going empty", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({
    data: [{ id: "nvidia/nemotron-3.5-embed-8b" }],
  }));
  const def = PROVIDERS.find((p) => p.id === "nvidia")!;
  const models = await probeModels(def, undefined, new AbortController().signal);
  assert.deepEqual(models.map((m) => m.id), staticModels(def).map((m) => m.id));
});

test("Numes registers with its documented base URL and docs compat baseline", () => {
  const { pi, providers } = capture();
  register(pi);
  const nm = providers.get("numes");
  assert.equal(nm?.baseUrl, "https://api.numes.ai/api/v1");
  assert.equal(nm?.apiKey, "$NUMES_API_KEY");
  const model = chatModels(nm?.models).find((m) => m.id === "openai/gpt-6-luna");
  assert.equal(model?.contextWindow, 131_072);
  assert.equal(model?.maxTokens, 8_192);
  assert.equal(openaiCompat(model)?.supportsStore, false);
  assert.equal(openaiCompat(model)?.maxTokensField, "max_tokens");
});

test("discovery enrichment maps the OpenRouter-style payload and hints win", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({
    data: [
      {
        id: "new/vendor-model",
        name: "Vendor Model",
        context_length: 200_000,
        architecture: { input_modalities: ["text", "image", "file"] },
        top_provider: { max_completion_tokens: 65_536 },
        supported_parameters: ["tools", "reasoning"],
      },
      {
        id: "known/vetted-model",
        context_length: 4096,
        top_provider: { max_completion_tokens: 262_144 },
      },
      { id: "secret/encrypted-model:e2ee" },
    ],
  }));
  const def: FreeProviderDefinition = {
    ...PROVIDERS[0],
    models: [{ id: "known/vetted-model", contextWindow: 262_144, maxTokens: 32_768 }],
    excludeIds: (id) => id.endsWith(":e2ee"),
  };
  const models = chatModels(await probeModels(def, "sk-test", new AbortController().signal));
  const discovered = models.find((m) => m.id === "new/vendor-model");
  assert.equal(discovered?.name, "Vendor Model");
  assert.equal(discovered?.contextWindow, 200_000);
  assert.equal(discovered?.maxTokens, 65_536);
  assert.deepEqual(discovered?.input, ["text", "image"]);
  assert.equal(discovered?.reasoning, true);
  const vetted = models.find((m) => m.id === "known/vetted-model");
  assert.equal(vetted?.contextWindow, 262_144);
  assert.equal(vetted?.maxTokens, 32_768);
  assert.equal(models.some((m) => m.id.endsWith(":e2ee")), false);
});

test("credentialKey reads the bearer token from api_key and oauth logins only", () => {
  assert.equal(credentialKey({ type: "api_key", key: "sk-test" }), "sk-test");
  assert.equal(credentialKey({ type: "oauth", access: "at-123" }), "at-123");
  assert.equal(credentialKey({ type: "api_key", key: "" }), undefined);
  assert.equal(credentialKey({ type: "oauth", key: "sk-wrong-field" }), undefined);
  assert.equal(credentialKey({ type: "unknown", key: "sk-test" }), undefined);
  assert.equal(credentialKey(null), undefined);
  assert.equal(credentialKey("sk-test"), undefined);
});
