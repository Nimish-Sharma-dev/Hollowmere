# Release Checklist — Hollowmere

## 1. Automated Engineering & Quality Gates (Verified)
- [x] `pnpm verify` passes (TypeScript strict check, all package/unit tests, content lint, asset lint, 80x60 map compile, Vite production build, client secret-boundary lint, Prettier format check, stance sim, rumor sim, endings sim).
- [x] `pnpm director:sim` / `pnpm m7:baseline` runs 500 x 3-day seeded runs with 0 invalid Run Bibles, 0 engine invariant violations, 0 `source: "none"` decisions, and passes the divergence gate.
- [x] `pnpm continuity:check` verifies 0 narrative continuity violations across 500 simulated runs (`T034`).
- [x] `pnpm gaps:harvest` demonstrates logged `library_gap` entries consumed into `packages/content/data/events.json` with 0 content-lint errors or warnings (`T035`).
- [x] PWA build emits `apps/game/dist/sw.js`, `manifest.webmanifest`, and pixel-art icons (`T036`).
- [x] Capacitor Android wrapper configured (`capacitor.config.ts`, `android/`) and debug APK built via Gradle (`android/app/build/outputs/apk/debug/app-debug.apk`) (`T036`).
- [x] Desktop & mobile Playwright suite (`pnpm test:e2e`) verifies gameplay, saves, Chronicle PNG export, accessibility settings, key remapping, non-color HUD cues, and performance budgets (`T037`).

## 2. Asset & License Audit (`assets/manifest.json`)
- [x] All 4 entries in `assets/manifest.json` (`sprites.json`, `audio.json`, `characters.json`, `chronicle-scenes.json`) are original code-authored Hollowmere assets under `CC0-1.0`.
- [x] Generated pixel-art app icons (`apps/game/public/icons/icon-{180,192,512}.png`) are derived deterministically from `assets/sprites.json` via `tools/gen-icons.ts` (CC0-1.0).
- [x] `tools/client-lint.ts` confirms zero provider keys, prompt constitutions, or service-role secrets in `apps/game/dist/assets/*.js`.

## 3. External Dependencies & Human Checkpoints (Pending Sign-off)
Record of open approvals from `docs/BUILD_PLAN.md` §12, `docs/ART_REVIEW.md`, and `docs/tasks/BLOCKERS.md`:

| Item | Status | Owner / Next Action |
| --- | --- | --- |
| **Checkpoint 1 — Accounts & Keys** | Pending human setup | Provision production Supabase project, apply `supabase/migrations/*.sql`, deploy `llm-proxy`, `daily-modifier`, `ghost-legends` Edge Functions, and set `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` secrets. |
| **Checkpoint 2 & 8 — Style Board & Final Art Polish** | Pending human review | Review `docs/ART_REVIEW.md` and `docs/release/screenshots/*.png` for palette, villager silhouettes, roof contrast, and HUD legibility. |
| **Checkpoint 3 — Cast & Tone Approval** | Pending human review | Review the 8 NPC cards in `docs/CAST.md` and `packages/content/data/npcs.json`. |
| **Checkpoint 4 — Live Run Bibles & Chronicles** | Pending live key | Run `pnpm eval:m4 --live --max-usd 0.50` and inspect 10 real-model Run Bibles and Chronicles. |
| **Checkpoint 5 — 5-Person Playtest** | Pending playtest | Have 5 playtesters complete runs and compare notes on who they suspect as the villain. |
| **Checkpoint 6 — Budget & Caps** | Pending decision | Confirm production model tier, `budget.daily_cap_usd`, and per-player/per-run caps in `supabase/migrations/`. |
| **Checkpoint 7 — Legal, Privacy & Store** | Draft ready; pending sign-off | Fill publisher identity/contact details in `docs/release/PRIVACY_POLICY.md`, generate Android release keystore, sign AAB/APK, and submit store listing. |
| **Physical/Emulator Android Boot** | Blocked on host | `app-debug.apk` built cleanly; no physical device (`adb devices`) or AVD system image was present on the build host. Install via `adb install android/app/build/outputs/apk/debug/app-debug.apk` on a connected device/emulator to verify on-device boot and save resume. |
| **Live P5/P6/P7a/P7b Model Wiring** | Integrated (`apps/game/src/transport.ts`) | P5, P7a, and P7b now adapt `window.hollowmereStoryTransport` (`transportClient`), and P6 polls `readDaily`/`VITE_DAILY_MODIFIER_URL` with automatic deterministic fallback when offline. |
| **Dialogue Mood Coverage** | Integrated (`packages/content/data/dialogue.json`) | 8 NPCs × 8 angles × 8 moods (64+ lines per NPC, validated by `lintDialogueBank`) imported from `origin/fix/m1-m3-gaps` during integration. |
