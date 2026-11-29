import type { StoryTransport } from "./onboarding.ts";
/** Tokens come from the authenticated host; no provider credentials or service role belong here. */
export function proxyTransport(
  url: string,
  runId: string,
  token: () => Promise<string>,
  timeoutMs = 12000,
): StoryTransport {
  return {
    async complete(prompt_id, vars) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${await token()}`,
          },
          body: JSON.stringify({ run_id: runId, prompt_id, vars }),
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Story service ${response.status}`);
        const body = (await response.json()) as {
          status: string;
          json?: unknown;
        };
        if (body.status !== "ok") throw new Error("Story fallback");
        return body.json;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
