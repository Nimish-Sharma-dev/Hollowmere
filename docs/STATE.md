# Hollowmere — Project State

**Leg:** Integration & Hardening Leg (`LEG-13-integration`)  
**Branch:** `main`  
**Tag:** `baton-leg-13` (release bar `v1.0.0-rc1` withheld pending external credentials/human gates)  
**Last Updated:** 2026-12-03

## Current Status
All milestones **M0–M7** are integrated into one verified codebase on `main`, with all 9 identified bugs (`BUG-001`–`BUG-009`) fixed and guarded by regression tests:
- **Software & Offline Gates (PASS):** `pnpm verify` (lint, typecheck, 230 package tests, 32 client unit tests, content lint, asset lint, 80×60 map compile, Vite PWA build, bundle secret lint, Prettier, stance/rumor/endings sims), `pnpm m7:baseline` (500-run continuity + gap harvest), `pnpm eval:sim` (1,000 fallback + 200 mocked runs, 1,080/1,080 `survivalBot` survival, 0 invariant/continuity violations), `pnpm eval:quality` (500 bibles / 1,000 pairs P8 gate + 8-NPC villain distribution), `pnpm test:e2e` (28 desktop + mobile Playwright tests including 3-persona playthroughs & 30-day soak), and `pnpm android:apk` (debug APK built).
- **External / Human Gates (OPEN):** `BLK-001` (no real LLM API keys/budget), `BLK-002` (no hosted Supabase live DB/Edge runtime), `BLK-003` (no Android device/AVD system image), plus human checkpoints `HC1`–`HC8` (`HC4` & `HC5` required before `v1.0.0-rc1`).

## Key Artifacts Updated in `LEG-13-integration`
- Integration Matrix & Plan: `docs/release/integration-plan.md`, `docs/release/integration-matrix.md`
- Final Integration Report & Handoff: `docs/release/integration-report.md`, `docs/handoff/LEG-13-integration.md`
- Evals & Logs: `docs/logs/bugs.md`, `docs/logs/blockers.md`, `docs/logs/llm-spend.md`, `docs/logs/relay-log.md`, `docs/logs/evals/2026-12-02-integration-sim.md`, `docs/logs/evals/2026-12-02-quality-eval.md`
