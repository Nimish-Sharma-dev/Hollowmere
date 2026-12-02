# Hollowmere — Project State

**Leg:** Integration & Hardening Leg (`LEG-13-integration`)  
**Branch:** `main`  
**Last Updated:** 2026-12-02

## Current Status
All milestones **M0–M7** are integrated on `main`, including the unmerged content/dialogue improvements imported from `origin/fix/m1-m3-gaps`:
- **M1–M4:** Headless simulation engine (`packages/engine`), content library (`packages/content` — 46 events, 60 items, 49 recipes, 8 NPCs, 20 secrets, 45 clues, 12 dilemmas, 4 twists, 4 enemies, 8×8×8 fallback dialogue bank), LLM Director/proxy/fallbacks (`packages/director`), onboarding (`packages/onboarding`), and Phaser 4 client (`apps/game`, 80×60 expanded village with 12 townsfolk).
- **M5–M6:** Live P4 dialogue integration, P5 memory & rumor mutations, P6 daily world modifier, P7a ghost legends & cross-run monuments, P7b 6-page illustrated Chronicle + PNG download, dilemmas, archetype tracker, and 6 ending families + title reveals.
- **M7:** 500-run continuity checker (`continuity.ts`), `library_gap` harvesting (`gaps.ts`), PWA (`manifest.webmanifest`, `sw.js`, pixel icons) + Capacitor Android wrapper (`android/`), accessibility & performance pass (`settings.ts`, `M7_PERF_A11Y.md`), and release kit (`docs/release/`).

## Baseline Commands
- `pnpm verify`: TypeScript, package tests, client unit tests, content lint, asset lint, map compile, Vite build, client bundle boundary lint, Prettier check, stance sim, rumor sim, endings sim.
- `pnpm m7:baseline`: `pnpm verify` + 500×3 Director simulation trace + `pnpm continuity:check` + `pnpm gaps:harvest`.
- `pnpm test:e2e`: Playwright desktop (`1280×900`) and mobile (`390×844`) end-to-end suite (`NO_PROXY=127.0.0.1,localhost`).
- `pnpm android:apk`: `pnpm build && cap sync android && cd android && gradlew.bat assembleDebug`.
