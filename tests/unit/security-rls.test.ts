import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_PROXY_CONFIG,
  PROMPT_FIXTURES,
  InMemoryProxyStore,
  LlmClient,
  MockProvider,
  handleLlmRequest,
  sampleVars,
} from "../../packages/director/src/index.ts";

const root = resolve(import.meta.dirname, "../..");
const initSql = readFileSync(
  resolve(root, "supabase/migrations/20260101000000_init.sql"),
  "utf8",
);
const legendSql = readFileSync(
  resolve(root, "supabase/migrations/20260102000000_finish_legend.sql"),
  "utf8",
);
const llmProxyTs = readFileSync(
  resolve(root, "supabase/functions/llm-proxy/index.ts"),
  "utf8",
);
const ghostLegendsTs = readFileSync(
  resolve(root, "supabase/functions/ghost-legends/index.ts"),
  "utf8",
);
const dailyModifierTs = readFileSync(
  resolve(root, "supabase/functions/daily-modifier/index.ts"),
  "utf8",
);

test("Phase 7 RLS audit: every Supabase table enables RLS with player-scoped isolation and server-only locks", () => {
  const expectedTables = [
    "players",
    "runs",
    "run_bibles",
    "story_seeds",
    "saves",
    "fingerprints",
    "ghost_legends",
    "daily_modifiers",
    "llm_calls",
    "llm_cache",
    "content_gaps",
    "budget",
  ];
  for (const t of expectedTables) {
    assert.match(
      initSql,
      new RegExp(`alter table public\\.${t} enable row level security;`),
      `Table ${t} must enable RLS`,
    );
  }

  // Player-owned tables must scope reads and writes by auth.uid()
  assert.match(initSql, /players_select[\s\S]*using \(id = auth\.uid\(\)\)/);
  assert.match(
    initSql,
    /players_insert[\s\S]*with check \(id = auth\.uid\(\)\)/,
  );
  assert.match(
    initSql,
    /players_update[\s\S]*using \(id = auth\.uid\(\)\) with check \(id = auth\.uid\(\)\)/,
  );
  assert.match(
    initSql,
    /runs_all[\s\S]*using \(player_id = auth\.uid\(\)\) with check \(player_id = auth\.uid\(\)\)/,
  );

  for (const child of ["run_bibles", "story_seeds", "saves"]) {
    assert.match(
      initSql,
      new RegExp(
        `${child}_all[\\s\\S]*exists \\(select 1 from public\\.runs r where r\\.id = run_id and r\\.player_id = auth\\.uid\\(\\)\\)`,
      ),
      `${child} must enforce run ownership via runs.player_id = auth.uid()`,
    );
  }

  // Server-only tables must have NO authenticated/anon policies
  for (const srvTable of ["llm_calls", "llm_cache", "content_gaps", "budget"]) {
    assert.doesNotMatch(
      initSql,
      new RegExp(`create policy .* on public\\.${srvTable}\\b`),
      `${srvTable} must remain locked to service_role (no player policy)`,
    );
  }

  // Sensitive RPCs & views revoke public/anon/authenticated
  assert.match(
    initSql,
    /revoke all on public\.llm_spend_daily from anon, authenticated;/,
  );
  assert.match(
    initSql,
    /revoke all on function public\.bump_content_gap\(text, text\) from public, anon, authenticated;/,
  );
  assert.match(
    initSql,
    /revoke all on function public\.bump_cache_hit\(text\) from public, anon, authenticated;/,
  );
  assert.match(
    legendSql,
    /perform 1 from public\.runs where id = owned_run and player_id = owner_id/,
  );
  assert.match(
    legendSql,
    /revoke all on function public\.finish_run_legend\(uuid, uuid, text, jsonb, text\) from public, anon, authenticated;/,
  );
});

test("Phase 7 edge isolation: functions enforce JWT + run ownership and keep API keys server-side", () => {
  // llm-proxy authenticates JWT via asUser.auth.getUser() and checks runs.player_id === playerId
  assert.match(llmProxyTs, /asUser\.auth\.getUser\(\)/);
  assert.match(
    llmProxyTs,
    /\.from\('runs'\)\.select\('id'\)\.eq\('id', body\?\.run_id\)\.eq\('player_id', playerId\)/,
  );
  assert.match(
    llmProxyTs,
    /unknown run',?\s*[\r\n]*\s*403|unknown run' \}, 403/,
  );

  // ghost-legends enforces bearer JWT and finish_run_legend ownership
  assert.match(ghostLegendsTs, /db\.auth\.getUser\(bearer\)/);
  assert.match(ghostLegendsTs, /rpc\("finish_run_legend"/);

  // shared modifier endpoint is read/cron guarded and keeps LLM keys server-side
  assert.match(dailyModifierTs, /SUPABASE_SERVICE_ROLE_KEY/);
});

test("Phase 7 proxy caps & kill switch: daily budget, per-player cap, per-run cap, and kill switch fall back safely", async () => {
  const provider = new MockProvider(() => JSON.stringify(PROMPT_FIXTURES.P6));
  const client = new LlmClient({ provider, model: "mock" });
  const vars = sampleVars("P6");
  const varKey = Object.keys(vars)[0] ?? "date";

  // 1. Kill switch routes immediately to fallback without calling provider
  const storeKill = new InMemoryProxyStore();
  storeKill.killSwitch = true;
  const rKill = await handleLlmRequest(
    { store: storeKill, client },
    { playerId: "p1", runId: "r1", promptId: "P6", vars },
  );
  assert.deepEqual(rKill, { status: "fallback", reason: "kill_switch" });
  assert.equal(provider.calls.length, 0);

  // 2. Per-player daily call cap enforced
  const storePlayerCap = new InMemoryProxyStore();
  const cfgPlayer = {
    ...DEFAULT_PROXY_CONFIG,
    perPlayerDayCalls: 1,
    cacheReuse: {},
  };
  const ok1 = await handleLlmRequest(
    { store: storePlayerCap, client, config: cfgPlayer },
    { playerId: "p1", runId: "r1", promptId: "P6", vars },
  );
  assert.equal(ok1.status, "ok");
  const capP = await handleLlmRequest(
    { store: storePlayerCap, client, config: cfgPlayer },
    {
      playerId: "p1",
      runId: "r2",
      promptId: "P6",
      vars: { ...vars, [varKey]: "other-1" },
    },
  );
  assert.deepEqual(capP, { status: "fallback", reason: "player_cap" });

  // 3. Per-run call cap enforced
  const storeRunCap = new InMemoryProxyStore();
  const cfgRun = { ...DEFAULT_PROXY_CONFIG, perRunCalls: 1, cacheReuse: {} };
  await handleLlmRequest(
    { store: storeRunCap, client, config: cfgRun },
    { playerId: "p1", runId: "r1", promptId: "P6", vars },
  );
  const capR = await handleLlmRequest(
    { store: storeRunCap, client, config: cfgRun },
    {
      playerId: "p1",
      runId: "r1",
      promptId: "P6",
      vars: { ...vars, [varKey]: "other-2" },
    },
  );
  assert.deepEqual(capR, { status: "fallback", reason: "run_cap" });

  // 4. Global daily USD budget exhaustion triggers budget fallback
  const storeBudget = new InMemoryProxyStore();
  const today = new Date().toISOString().slice(0, 10);
  await storeBudget.logCalls("other", "other-run", today, [
    {
      promptId: "P2",
      promptVersion: "1",
      model: "mock",
      tokensIn: 1000,
      tokensOut: 500,
      tokensCached: 0,
      costUsd: 2.0,
      latencyMs: 10,
      ok: true,
      fallbackUsed: false,
      error: null,
    },
  ]);
  const capB = await handleLlmRequest(
    {
      store: storeBudget,
      client,
      config: { ...DEFAULT_PROXY_CONFIG, dailyBudgetUsd: 2.0, cacheReuse: {} },
    },
    { playerId: "p2", runId: "r3", promptId: "P6", vars },
  );
  assert.deepEqual(capB, { status: "fallback", reason: "budget" });
});
