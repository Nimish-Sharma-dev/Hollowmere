# Bug Log — Hollowmere Integration Leg

Severity key: **S1** = crash, softlock, data loss, key leak. **S2** = broken feature. **S3** = cosmetic or minor.

| ID | Severity | Reproduction | Root Cause | Fix Commit | Regression Test |
| --- | --- | --- | --- | --- | --- |
| `BUG-001` | S2 | Run `pnpm continuity:check` on 500-run trace | `events.json` planted 5 clue IDs (`stolen_coin`, `sermon_words`, `odd_prices`, `two_stories`, `gate_stranger`) absent from `clues.json` | `5785f20` | `packages/director/test/continuity.test.ts`, `lorelint.ts` |
| `BUG-002` | S2 | Remap control to Spacebar via `normalizeKeyToken(" ")` | `raw.trim()` stripped `" "` before checking `s === " "` | `5785f20` | `tests/unit/settings-pwa.test.ts` |
| `BUG-003` | S2 | Merge `origin/fix/m1-m3-gaps` without stripping UTF-8 BOM | `loadDialogueBank` failed JSON parse on BOM-prefixed file; fixed with clean UTF-8 write | `ec7a7fe` | `packages/content/test/content.test.ts`, `pnpm content:lint` |
| `BUG-004` | S2 | P5 LLM response names a dead NPC or invented `points_to_secret_id` | `processEventMemories` checked only `P5_SCHEMA` (`idStr`), not live NPCs or known secrets | `95e7474` | `tests/unit/contract-drift.test.ts` |
| `BUG-005` | S2 | P7a/P7b LLM response returns invented `ending_family`, `archetype`, or `scene_id` | `generateGhostLegend` and `generateChronicle` checked only structural schemas, not library enums | `95e7474` | `tests/unit/contract-drift.test.ts` |
| `BUG-006` | S2 | Hosted client with `window.hollowmereStoryTransport` still used local `null` client for P5/P7a/P7b | `apps/game/src/main.ts` and `journey.ts` hardcoded `null` instead of adapting `hollowmereStoryTransport` | `95e7474` | `apps/game/src/transport.ts`, `tests/unit/contract-drift.test.ts` |
| `BUG-007` | S2 | P3 `npc_spawns` and P4 `checkDialogue` did not reject dead NPCs | `validateDirectorOutput` checked only `content.npcs[n]` and `checkDialogue` did not verify `state.npcs[npcId].alive` | `8168b6b` | `tests/unit/e2e-modes-and-failures.test.ts` |
| `BUG-008` | S2 | Mass sim (1,080 `survivalBot` winter/deep-winter runs) suffered 10.7% exposure/starvation deaths despite optimal survival play | `survivalBot` stalled in an infinite `wait` loop at campfire before eating/building `shelter` and spent wood on `workshop` before `shelter`; `scrapper`/`trader` lacked `wool_coat`; `fireInsulation`/`shelterInsulation` were 12/6 | Phase 5-6 commit | `tests/unit/e2e-modes-and-failures.test.ts` |
| `BUG-009` | S2 | Dead protagonist with unresolved crisis in high-fear world scored `tyrants_peace` instead of `village_falls` | `evaluateEnding` in `endings.ts` gave `+35` to `village_falls` only when `hope < 4` without penalizing `tyrants_peace` when `!player.alive` | Phase 5-6 commit | `tests/unit/e2e-modes-and-failures.test.ts` |

**BUG-009 follow-up, 2026-12-03.** The original penalty still let a dead tyrant win with fear 9 and unity 8. Death during an unresolved crisis now selects `village_falls` regardless of affinity. A living protagonist can earn `scarred_survival` when the village retains hope but its unity falls to 2 or lower. Both cases have regression coverage.
