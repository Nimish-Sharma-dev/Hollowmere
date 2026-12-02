# Bug Log — Hollowmere Integration Leg

Severity key: **S1** = crash, softlock, data loss, key leak. **S2** = broken feature. **S3** = cosmetic or minor.

| ID | Severity | Reproduction | Root Cause | Fix Commit | Regression Test |
| --- | --- | --- | --- | --- | --- |
| `BUG-001` | S2 | Run `pnpm continuity:check` on 500-run trace | `events.json` planted 5 clue IDs (`stolen_coin`, `sermon_words`, `odd_prices`, `two_stories`, `gate_stranger`) absent from `clues.json` | `5785f20` | `packages/director/test/continuity.test.ts`, `lorelint.ts` |
| `BUG-002` | S2 | Remap control to Spacebar via `normalizeKeyToken(" ")` | `raw.trim()` stripped `" "` before checking `s === " "` | `5785f20` | `tests/unit/settings-pwa.test.ts` |
| `BUG-003` | S2 | Merge `origin/fix/m1-m3-gaps` without stripping UTF-8 BOM | `loadDialogueBank` failed JSON parse on BOM-prefixed file; fixed with clean UTF-8 write | Phase 0 commit | `packages/content/test/content.test.ts`, `pnpm content:lint` |
