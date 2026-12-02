import type { ClientResult } from "../../../packages/director/src/client.ts";
import type { PromptId } from "../../../packages/director/src/prompts.ts";
import type { StoryTransport } from "../../../packages/onboarding/src/onboarding.ts";

export interface TransportClient {
  complete(
    promptId: PromptId,
    vars: Record<string, unknown>,
  ): Promise<ClientResult>;
}

/**
 * Adapts the host-supplied StoryTransport (`window.hollowmereStoryTransport`) to the
 * minimal `complete(promptId, vars)` client shape without bundling prompt texts or keys.
 */
export function transportClient(
  transport?: StoryTransport,
): TransportClient | null {
  if (!transport) return null;
  return {
    async complete(promptId, vars) {
      try {
        const json = await transport.complete(promptId, vars);
        return { ok: true, json, records: [] };
      } catch (e) {
        return {
          ok: false,
          reason: "provider_error",
          detail: e instanceof Error ? e.message : String(e),
          records: [],
        };
      }
    },
  };
}
