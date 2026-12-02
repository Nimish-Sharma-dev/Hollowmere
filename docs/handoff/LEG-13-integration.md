# Handoff: LEG-13 Integration & Hardening (`baton-leg-13`)

## What Was Delivered
1. **Unified Codebase on `main`:** Audited `main`, `abhishek`, `Geetanshu`, and `fix/m1-m3-gaps`; merged `dialogue-bank.ts`, `8×8×8` `dialogue.json` mood lines, and 14 role-slotted events (total 46 events).
2. **Contract Drift & Validator Hardening:** Enforced live-NPC and known-ID/enum checks across P3 `npc_spawns`, P4 `checkDialogue`, P5 `processEventMemories`, P7a `generateGhostLegend`, and P7b `generateChronicle`; wired `transportClient` in `apps/game/src/transport.ts` (`BUG-003`–`BUG-007`).
3. **Simulation, Balance & Endings:** Added `pnpm eval:sim` (`1,000` fallback + `200` mocked full-clock runs), fixed winter `survivalBot` starvation/build-order traps & kit cold protection (`BUG-008`), and fixed dead-protagonist unresolved ending classification (`BUG-009`).
4. **Browser Soak, Security Audit & Quality Evals:** Added desktop/mobile 3-persona playthroughs + 30-day offline soak (`tests/browser/game.spec.ts`), static SQL/RPC RLS + edge cap/kill-switch verification (`tests/unit/security-rls.test.ts`), and `pnpm eval:quality` (`500` Bibles / `1,000` pairs P8 divergence & 8-NPC villain distribution).

## Exact Commands to Finish Human/Live Gates (`v1.0.0-rc1`)
1. Provision Supabase (`BLK-002`) & set API keys (`BLK-001`):
   - `supabase db push`
   - `supabase functions deploy llm-proxy daily-modifier ghost-legends`
   - Set `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY`), `LLM_MODEL`, and pricing env vars.
2. Run Live LLM Verification (`--max-usd` guarded):
   - `pnpm eval:m4 --live --max-usd 0.50`
   - Run Phase 3 Mode C (3 live personas) and 20 live eval runs, then complete `HC4` and `HC5`.
3. Run On-Device Android Verification (`BLK-003`):
   - `pnpm android:apk`
   - `adb install android/app/build/outputs/apk/debug/app-debug.apk` and play 5 in-game days on device/AVD.
4. Once above gates + `HC1`–`HC8` pass, tag `v1.0.0-rc1`.
