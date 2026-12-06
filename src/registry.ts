import { fortytwo } from "./providers/fortytwo.ts";
import { megaseek } from "./providers/megaseek.ts";
import { nvidia } from "./providers/nvidia.ts";
import { numes } from "./providers/numes.ts";
import type { FreeProviderDefinition } from "./types.ts";

/**
 * Every provider this extension registers. Adding a free provider is one entry:
 * supply its base URL, env key, and a verified model snapshot (see `providers/`
 * for worked examples). Anything OpenAI-compatible works without extra code.
 */
export const PROVIDERS = [fortytwo, megaseek, nvidia, numes] as const satisfies readonly FreeProviderDefinition[];
