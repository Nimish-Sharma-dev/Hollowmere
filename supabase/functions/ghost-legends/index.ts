// Supabase Edge Function (Deno): Serves and stores asynchronous Ghost Legends (P7a) across player runs.
// Deploy: supabase functions deploy ghost-legends
// deno-lint-ignore-file no-explicit-any
// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers":
    "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "content-type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const db = createClient(url, serviceKey);

  const bearer = req.headers.get("Authorization")?.replace(/^Bearer /i, "");
  if (!bearer) return json({ status: "rejected" }, 401);
  const { data: identity } = await db.auth.getUser(bearer);
  if (!identity.user) return json({ status: "rejected" }, 401);
  if (req.method === "GET") {
    // Fetch recent ghost legends to populate monuments in a new run
    const { data: rows, error } = await db
      .from("ghost_legends")
      .select("id, run_id, legend_text, tags, monument_type, created_at")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) return json({ status: "error", detail: error.message }, 500);
    return json({ status: "ok", legends: rows ?? [] });
  }

  if (req.method === "POST") {
    // Record a new legend at the end of a run
    const body = await req.json().catch(() => null);
    if (!body || typeof body.runId !== "string")
      return json({ status: "invalid run" }, 400);
    const { runId, legendText, tags, monumentType } = body;
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        runId,
      ) ||
      !tags ||
      ![
        "lone_wolf",
        "peacemaker",
        "scavenger",
        "tyrant",
        "shepherd",
        "trickster",
      ].includes(tags.archetype) ||
      !["kindness", "cruelty", "sacrifice", "folly"].includes(tags.deedType) ||
      ![
        "shepherd_saved",
        "scarred_survival",
        "quiet_redemption",
        "tyrants_peace",
        "exile",
        "village_falls",
      ].includes(tags.endingFamily)
    )
      return json({ status: "invalid legend" }, 400);

    if (
      typeof legendText !== "string" ||
      !legendText.trim() ||
      legendText.length > 2000 ||
      !["grave", "statue", "song", "carving", "story"].includes(monumentType)
    ) {
      return json({ status: "error", detail: "missing required fields" }, 400);
    }

    const { data: legendId, error } = await db.rpc("finish_run_legend", {
      owned_run: runId,
      owner_id: identity.user.id,
      story: legendText,
      properties: {
        archetype: tags.archetype,
        deedType: tags.deedType,
        endingFamily: tags.endingFamily,
      },
      monument: monumentType,
    });
    if (error) return json({ status: "unavailable" }, 503);
    if (!legendId) return json({ status: "unknown run" }, 403);
    return json({ status: "ok", id: legendId });
  }

  return json({ status: "error", detail: "method not allowed" }, 405);
});
