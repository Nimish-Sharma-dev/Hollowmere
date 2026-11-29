import type { StoryTransport } from "./onboarding.ts";
/** Tokens come from the authenticated host; no provider credentials or service role belong here. */
export function proxyTransport(
  url: string,
  runId: string,
  token: () => Promise<string>,
  timeoutMs = 12000,
): StoryTransport {
  async function service(name: string, body?: unknown) {
    const res = await fetch(new URL(name, url), {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + (await token()),
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error("Village service " + res.status);
    return res.json();
  }
  return {
    runId,
    readDaily: () => service("daily-modifier"),
    async readLegends() {
      const { legends } = await service("ghost-legends");
      return legends.map(
        (row: {
          id: string;
          run_id: string;
          legend_text: string;
          monument_type: string;
          tags: object;
          created_at: string;
        }) => ({
          id: row.id,
          runId: row.run_id,
          legendText: row.legend_text,
          monumentType: row.monument_type,
          tags: row.tags,
          createdAt: row.created_at,
        }),
      );
    },
    async finishLegend(legend) {
      if (legend.runId !== runId)
        throw new Error("Legend belongs to another journey");
      await service("ghost-legends", legend);
    },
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
