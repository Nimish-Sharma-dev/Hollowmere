# Integration & Hardening Report — Hollowmere (`LEG-13-integration`)

**Date:** 2026-12-03  
**Branch / Tag:** `main` / `baton-leg-13`  
**Release Bar Status:** **NOT MET for `v1.0.0-rc1`** (zero open code S1/S2 bugs; held exclusively by external infrastructure/credential blockers `BLK-001`–`BLK-003` and human checkpoints `HC1`–`HC8`).  

---

## 1. Executive Summary
All milestone branches (`main`, `abhishek`, `Geetanshu`, `fix/m1-m3-gaps`) were audited and unified into a single coherent product spanning title screen, 7-question Campfire Prelude, Run Bible generation, first scene instantiation, full day/night survival loop, Story Director decisions & evening pre-generation, NPC dialogue (`dialogue.json` 8×8×8 mood bank), P5 memories/rumors, dilemmas, village stats, P6 daily modifiers, P7a ghost legends, P7b 6-page Chronicles, save/load, PWA offline bundle, and Capacitor debug Android APK.

Nine real S2 bugs (`BUG-001`–`BUG-009`) were found during cross-branch integration, contract auditing, failure injection, and 1,200-run mass simulation; all nine are fixed with dedicated regression tests. Live-provider, hosted-Supabase, and on-device Android verification steps remain blocked until credentials and hardware/AVDs are provided (`BLK-001`–`BLK-003`).

---

## 2. Test Coverage & Measured Results

| Gate / Suite | Scope & Method | Result |
| --- | --- | --- |
| `pnpm verify` | TypeScript strict check, `packages/**/test/*.test.ts` (230 tests), `tests/unit/*.test.ts` (32 tests), content/lore/asset linters, map compiler, Vite PWA build, `client:lint`, Prettier, stance/rumor/endings sims | **PASS** (0 errors, 0 content warnings) |
| `pnpm m7:baseline` | `pnpm verify` + 500×3-day trace + `continuity:check` + `gaps:harvest` | **PASS** (0 continuity violations, 0 open content gaps) |
| Phase 1–2 Contract Drift (`tests/unit/contract-drift.test.ts`) | ID cross-links, >=2 NPCs per role slot, >=2 clues per secret in distinct places, map reachability, semantic validation on P5/P7a/P7b | **PASS** |
| Phase 3–4 E2E Modes & Failure Injection (`tests/unit/e2e-modes-and-failures.test.ts`) | Mode A (mocked P1–P7b), Mode B (kill-switch fallback), Mode D (mid-run failover); timeout, 429 rate-limit, empty/invalid JSON, unknown IDs, dead NPCs, caps, injection strings, offline, spam/double-tap, bad/legacy saves | **PASS** (Mode C live LLM blocked under `BLK-001`) |
| Phase 5 Mass Simulation (`pnpm eval:sim`, `docs/logs/evals/2026-12-02-integration-sim.md`) | 1,000 fallback + 200 mocked full-clock runs across 6 persona strategies | **PASS** (0 invariant/continuity violations, `1,080/1,080` `survivalBot` survival, `94/94` save/load hashes, `25/25` seed determinism, `1,200/1,200` fingerprint rules, all 6 endings reached, stance mix Mirror `32.6%` / Challenge `49.6%` / Wildcard `17.8%`; 20 real-LLM runs blocked under `BLK-001`) |
| Phase 6 Browser & Soak (`pnpm test:e2e`, `docs/M7_PERF_A11Y.md`) | Desktop (`1280×900`) & phone (`390×844`) Playwright suite: 3-persona prelude-to-Chronicle playthroughs, offline continuity, `dist/sw.js`, bundle secret scan, 30-day session soak, WCAG/a11y checklist | **PASS** (`0.953 ms` desktop / `0.846 ms` mobile avg frame at Day 30, constant `67` DOM nodes, `28,256 B` Day 30 save, 0 console/page errors, 0 external calls) |
| Android APK Build (`pnpm android:apk`) | Capacitor sync + Gradle debug build | **PASS** (`BUILD SUCCESSFUL`; runtime 5-day boot blocked by missing device/emulator `BLK-003`) |
| Phase 7 Security & Cost (`tests/unit/security-rls.test.ts`, `pnpm cost`, `pnpm dialogue:eval`) | Static SQL/RPC RLS audit across all 12 Supabase tables + edge JWT ownership + proxy caps/kill switch; cost & latency modeling | **PASS offline** (`\$0.2316/run`, `113.0 ms` P4 avg latency; live Supabase RLS blocked under `BLK-002`) |
| Phase 8 Quality & Villain Eval (`pnpm eval:quality`, `docs/logs/evals/2026-12-02-quality-eval.md`) | 500 Run Bibles / 1,000 random pairs P8 divergence judge + 8-NPC villain distribution | **PASS** (`meanAverage=8.19` >= 6, min axis `6.78` >= 3, `samePct=1.6%`, all 8 NPCs cast as villain between `7.6%` and `19.4%`) |

---

## 3. Bugs Found & Fixed (All Verified by Regression Tests)

All bugs are logged in [docs/logs/bugs.md](../logs/bugs.md). Open S1/S2 count: **0**.

1. **`BUG-001` (S2):** 5 clue IDs planted by `events.json` were missing from `clues.json` (fixed in `5785f20`).
2. **`BUG-002` (S2):** Spacebar key remapping (`normalizeKeyToken(" ")`) stripped whitespace before checking `" "` (fixed in `5785f20`).
3. **`BUG-003` (S2):** UTF-8 BOM on files cherry-picked from `fix/m1-m3-gaps` broke `loadDialogueBank` JSON parsing (fixed in `ec7a7fe`).
4. **`BUG-004` (S2):** `processEventMemories` (P5) accepted dead NPC IDs and unverified `points_to_secret_id` values (fixed in `95e7474`).
5. **`BUG-005` (S2):** `generateGhostLegend` / `generateChronicle` (P7a/P7b) skipped enum/scene checks against the library and client scene renderer (fixed in `95e7474`).
6. **`BUG-006` (S2):** Client P5/P7a/P7b paths hardcoded `null` instead of adapting `window.hollowmereStoryTransport` (fixed in `apps/game/src/transport.ts`, `95e7474`).
7. **`BUG-007` (S2):** P3 `npc_spawns` validator and P4 `checkDialogue` permitted dead NPC IDs (fixed in `8168b6b`).
8. **`BUG-008` (S2):** Phase 5 mass simulation caught `10.7%` `survivalBot` winter exposure/starvation deaths (`survivalBot` waited endlessly at campfires before eating/building `shelter` and spent wood on `workshop` before `shelter`; `scrapper`/`trader` kits lacked `wool_coat`; `fireInsulation`/`shelterInsulation` tuned `12/6 -> 13/7`) (fixed in `47adff4`).
9. **`BUG-009` (S2):** Dead protagonist on an unresolved high-fear crisis scored `tyrants_peace` instead of `village_falls` in `evaluateEnding` (fixed in `47adff4`).

---

## 4. Known Issues (Non-Blocking / S3)
- **Proxy rate limiting is count/budget-based, not per-minute:** `DEFAULT_PROXY_CONFIG` enforces `perPlayerDayCalls` (150), `perRunCalls` (500), `dailyBudgetUsd` (\$2.00), and `killSwitch`, with no sliding requests-per-minute throttle in the Edge wrapper.
- **Single local save slot (`hollowmere.save.v1`):** Starting a prelude or explore run replaces `hollowmere.save.v1` once stepped into the village.
- **Vite bundle chunk warning:** `apps/game/dist/assets/phaser-*.js` (~1,367 KB raw / 356.8 KB gzip) triggers Vite's 500 KB chunk warning (within M7 gzipped budget of <= 400 KB).
- **Prettier & Deno edge bundle boundary:** Any edits in `packages/director/src/{client,cost,prompts,prompts.generated,proxy,schema,schemas}.ts` require regenerating `supabase/functions/_shared/director/` via `pnpm build:edge`.

---

## 5. Open Blockers (`docs/logs/blockers.md`)
- **`BLK-001`:** Real-LLM provider keys (`ANTHROPIC_API_KEY` / `OPENAI_API_KEY`) and numeric `--max-usd` budget unavailable in environment — blocks Phase 3 Mode C (3 live runs), Phase 5 (20 live runs), and live cost/latency capture.
- **`BLK-002`:** Live hosted Supabase project & Deno Edge runtime absent — blocks live network cross-player RLS probing and `pnpm edge:smoke`.
- **`BLK-003`:** No physical Android device or AVD system image present — blocks live 5-day on-device boot of `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## 6. Cost Per Run & Optimization Recommendations
- **Estimated cost (`pnpm cost`):** **\$0.2316 / 12-day run** (**\$0.0193 / day**, ~215 runs per \$50 budget using placeholder rates).
- **Highest cost drivers:** `P3` Story Director (`\$0.0826`, `35.7%`, 55.2k input tokens across 25 calls) and `P4` NPC Dialogue (`\$0.0835`, `36.1%`, 79.2k input tokens across 72 calls).
- **Proposed fixes before production scaling:**
  1. Pin a smaller/faster model tier (e.g., Haiku / mini class) for `P4` dialogue and `P5` memory/rumors while reserving the flagship/thinking model for `P2` Run Bible and `P3` major decision points.
  2. Raise `cacheReuse.P4` from `2` to `4` for ambient low-trust exchanges and enable prompt prefix caching on `P0` + `LIBRARY_DIGEST` + `RUN_BIBLE`.
  3. Compress `P3` `eligible_events` and `last_beats` context payloads (~30–40% input token reduction).

---

## 7. Human Decisions Needed (`BUILD_PLAN.md` §12)
Agents did NOT decide these checkpoints — human sign-off is required before tagging `v1.0.0-rc1`:
1. **`HC1` — Accounts & Credentials:** Provision production Supabase project, deploy Edge Functions (`llm-proxy`, `daily-modifier`, `ghost-legends`), and configure LLM API keys + numeric spending cap.
2. **`HC4` — Craft Review (10 Run Bibles & 10 Chronicles):** Human must read sample bot outputs (`pnpm bibles`, Playwright Chronicle screenshots) to verify narrative freshness and voice.
3. **`HC5` — 5-Player Blind Villain Playtest:** Five human testers must complete full runs independently and compare notes to prove natural disagreement on the villain.
4. **`HC6` — Model Selection, Caps & Pricing:** Finalize production model tier (e.g., split `P2`/`P3` vs `P4`/`P5`), `daily_cap_usd`, and whether to add an RPM rate limit in `llm-proxy`.
5. **`HC2`, `HC3`, `HC7`, `HC8` — Visual Style Board, Cast/Tone, Store Legal/Signing & Art Polish:** Complete privacy policy contact info, Android release keystore signing, sprite/palette sign-off (`docs/ART_REVIEW.md`), and store submission assets.
