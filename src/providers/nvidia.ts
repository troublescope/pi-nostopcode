import type { FreeProviderDefinition } from "../types.ts";

/**
 * NVIDIA Build / NIM — OpenAI-compatible Chat Completions on the hosted NIM
 * catalog. Verified against https://build.nvidia.com and
 * https://integrate.api.nvidia.com/v1/models.
 *
 * `GET /v1/models` is public, but chat completions need an `nvapi-...` key sent
 * as `Authorization: Bearer <key>`. The catalog mixes chat with embedding,
 * safety and reranker models, so this provider is `curatedOnly`: only the chat
 * ids below are ever registered, and discovery just confirms which still exist.
 *
 * Context/max-token figures are conservative where NVIDIA does not state them
 * per model; the ultra model documents up to a 1M context.
 */
export const nvidia: FreeProviderDefinition = {
  id: "nvidia",
  name: "NVIDIA Build",
  baseUrl: "https://integrate.api.nvidia.com/v1",
  api: "openai-completions",
  apiKey: "$NVIDIA_API_KEY",
  envKey: "NVIDIA_API_KEY",
  authHeader: true,
  curatedOnly: true,
  models: [
    {
      id: "nvidia/nemotron-3-ultra-550b-a55b",
      name: "Nemotron 3 Ultra (NVIDIA)",
      reasoning: true,
      input: ["text"],
      contextWindow: 1_048_576,
      maxTokens: 32_768,
    },
    {
      id: "nvidia/nemotron-3.5-lightning-30b-a3b",
      name: "Nemotron 3.5 Lightning (NVIDIA)",
      reasoning: true,
      input: ["text"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "nvidia/nemotron-3.5-bolt-e4b",
      name: "Nemotron 3.5 Bolt (NVIDIA)",
      reasoning: true,
      input: ["text"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "nvidia/nemotron-3.5-super-vl-120b-a12b",
      name: "Nemotron 3.5 Super VL (NVIDIA)",
      reasoning: true,
      input: ["text", "image"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
      name: "Nemotron 3 Nano Omni (NVIDIA)",
      reasoning: true,
      input: ["text"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "moonshotai/kimi-k3.1-pro",
      name: "Kimi K3.1 Pro (NVIDIA)",
      reasoning: true,
      input: ["text"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "mistralai/mistral-large-4-1t-a52b",
      name: "Mistral Large 4 (NVIDIA)",
      reasoning: true,
      input: ["text"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "minimaxai/minimax-m3.1-flash",
      name: "MiniMax M3.1 Flash (NVIDIA)",
      reasoning: true,
      input: ["text"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "z-ai/glm-5.3-flash",
      name: "GLM 5.3 Flash (NVIDIA)",
      reasoning: true,
      input: ["text"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "google/gemma-3-12b-it",
      name: "Gemma 3 12B (NVIDIA)",
      reasoning: false,
      input: ["text", "image"],
      contextWindow: 131_072,
      maxTokens: 8_192,
    },
    {
      id: "bigcode/starcoder2-15b",
      name: "StarCoder2 15B (NVIDIA)",
      reasoning: false,
      input: ["text"],
      contextWindow: 16_384,
      maxTokens: 4_096,
    },
  ],
  capabilities: { cacheHints: false, wafRecovery: false },
};
