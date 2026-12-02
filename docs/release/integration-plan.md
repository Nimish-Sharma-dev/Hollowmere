# Hollowmere Integration & Hardening Plan (Phase 0)

**Holder:** Integration Agent (`{{DEV_NAME}}` unspecified in prompt)  
**Real-LLM Budget:** `${{REAL_LLM_BUDGET_USD}}` (no API keys or budget provided; logged in `docs/logs/blockers.md`)  
**Date:** 2026-12-02

---

## 1. Branch Inventory & Reconciliation

| Branch | Status | Action Taken |
| --- | --- | --- |
| `origin/main` | Base integration (`5785f20`) | Contains M1–M7 baseline. |
| `origin/abhishek` | Merged (`f44984c`) | Already included in `main`. |
| `origin/Geetanshu` | Integrated (`6c9790e`) | Already integrated into `main` (M1–M6 + village expansion). |
| `origin/fix/m1-m3-gaps` | Unmerged (`7f59912`, `789ccf1`) | Imported `dialogue-bank.ts`, `loadDialogueBank`, `lintDialogueBank`, tic-authentic 8×8×8 `dialogue.json`, 14 role-slotted events into `events.json` (total 46 events), and voice test in `sanitize-dialogue.test.ts`. |

---

## 2. Phase 0 Baseline Results (Before Integration Leg Edits)

- `pnpm m7:baseline`: **PASS** (229 package tests, 23 client unit tests, 0 content-lint errors/warnings, 500×3 simulation 0 violations, `continuity:check` 0 violations, `gaps:harvest` 2/2 resolved).
- `pnpm android:apk`: **PASS** (`BUILD SUCCESSFUL`).
- `pnpm test:e2e`: **PASS** (23 passed, 1 mobile skip on desktop-only gallery).

---

## 3. Known Issues, Stubs & Open Paths Discovered in Orient Audit

1. **Missing `docs/STATE.md`, `docs/handoff/`, `docs/logs/` structure:** Previous legs tracked status in `HANDOFF.md`, `START_HERE.md`, `docs/M2_M4.md`, `docs/M3*.md`, `docs/M7_HANDOFF.md`, and `docs/tasks/`. Created canonical `docs/STATE.md` and `docs/logs/` for this leg.
2. **Client P5/P6/P7a/P7b transport wiring:** `apps/game/src/main.ts` and `apps/game/src/journey.ts` currently pass `null` to `processEventMemories`, `generateGhostLegend`, and `generateChronicle`, and `updateDaily` uses `readDaily` instead of P6 through `LlmClient` when `window.hollowmereStoryTransport` is attached. Will inspect and wire cleanly in Phase 1–2 if transport supports them, while keeping offline deterministic fallbacks intact.
3. **`packages/shared` vs `packages/director/src/schemas.ts`:** `packages/shared` holds plain TS types (`ContentBundle`, `EventDef`, `NpcCard`, etc.) rather than Zod schemas (`M3` and `M2_M4` intentionally avoided adding Zod). Will document this explicitly in Phase 2 contract drift audit.
4. **Placeholder LLM pricing (`PRICING_PLACEHOLDER`):** `packages/director/src/cost.ts` uses placeholder token pricing unless `--pricing` or `LLM_PRICE_*` env vars are supplied.
5. **External environment blockers:** No `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`, no live Supabase URL/anon/service-role credentials, and no physical Android device or AVD system image on this host.

---

## 4. Test Plan (Phases 1–8)

1. **Phase 1–2:** Build `docs/release/integration-matrix.md`; run contract drift checks across `packages/shared`, `packages/director/src/schemas.ts`, `supabase/migrations/*.sql`, `packages/content/data/*.json`, and `docs/PROMPTS.md` (`gen-prompts.ts --check`); wire production P5/P7a/P7b transport adapter cleanly.
2. **Phase 3–4:** Add and run regression tests for E2E modes (A: mocked LLM, B: fallback/kill-switch, D: mid-run LLM failure fallback) and all Phase 4 failure injections (timeouts, 429/503, empty/bad JSON, unknown IDs, dead NPCs, caps/budget exhaustion, injection strings, offline/unreachable backend, rapid double-tap, corrupt/old save files).
3. **Phase 5:** Run 1,000 fallback + 200 mocked-LLM runs with full invariants, ending reachability, stance mix, fingerprint distance, save/load determinism, and survival fairness; record worst 3 runs in `docs/logs/evals/2026-12-02-integration-sim.md`.
4. **Phase 6:** Playwright desktop & mobile playthroughs for 3 personas, zero console/network leaks, offline PWA verification, and a 30-in-game-day browser soak checking FPS, DOM count, and save size.
5. **Phase 7–8:** RLS policy audit test, rate-limit/cap/kill-switch verification, cost & p95 latency comparison vs `BUILD_PLAN.md`, P8 divergence judge + villain distribution test, and HC4/HC5 gate listing.
