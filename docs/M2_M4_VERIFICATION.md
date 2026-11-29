# M2/M4 verification

- `pnpm verify`: passed (200 supplied tests + 11 integration tests, TypeScript, content/assets, collision-map compilation, build, client boundary and formatting).
- Final `pnpm test:e2e`: 13 passed; one duplicate mobile opening-gallery test intentionally skipped.
- Actual pointer movement, typed campfire text, gathering, crafting, NPC conversation, full-day survival, night screenshots, combat, exact save/reload and corrupt-save recovery checked.
- Ten opening screenshots cover the four spawn families.
- Offline evaluation: 10 runs, 45 pairs, 8.86 mean divergence, zero fingerprint relaxations, zero full-simulation invariant violations.
- Live model evaluation, Supabase auth/deployment/database checks: not executed.
- All 93 protected M1/M3 implementation files remain byte-identical to the supplied M3 archive.

Evidence: `artifacts/verify.log`, `artifacts/browser-tests.log`, `artifacts/m4-offline-report.json`, `artifacts/m4-offline-bibles.json`, and the PNG screenshots. The village overview is `artifacts/village-map.png` with a vector companion.

Map-style update: build, typecheck, asset checks and 13 desktop/mobile browser cases pass. The added compatibility test confirms that no previously walkable saved position is blocked.
