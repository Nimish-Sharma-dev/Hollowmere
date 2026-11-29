# M2/M4 external acceptance items

T026's live-model acceptance has not been run. No authenticated Supabase session/owned run, provider configuration with current pricing, or chosen live-evaluation spending limit was supplied for this task. The offline path, mock proxy integration and capped opt-in CLI are implemented and tested. Run `pnpm eval:m4 --live --max-usd <chosen limit up to 1>` with server-side provider variables and explicit token prices to produce a separate live report.

The supplied M3 Supabase deployment and database/RLS acceptance are also still external, as its original handoff states. This does not block the complete local M2 client or offline M4 onboarding.

# Content and process gaps (M1/M3 lane, found in a review against the plan)

Fixed in this change: events 16 to 30; secrets, clues and twists moved from `packages/director/src/lore.ts` to `packages/content/src/lore-data.ts` and grown to 20/40/4 (with lint); per-NPC fallback dialogue bank with a 6+ lines per NPC per angle lint rule; task files T017 to T022; `package-lock.json` removed (pnpm is the package manager).

Still open:
- The fallback dialogue bank is generated from templates plus a per-NPC voice kit. It meets the lint rule but needs a human polish pass.
- Dilemma templates: 2 of the 12 the plan wants, and they belong to T029 (M5). That M5/M6 code was not in the snapshot this change was made against, so none of the following was checked here: engine wiring (`processEventMemories`, `advanceRumorsDaily`, `recordArchetypeAction`, `evaluateEnding`), client work (journal, toasts, ending screen, Chronicle viewer, ghost monuments), the full `verify` script with the M5/M6 sims, and `pnpm test:e2e`.
- Asset manifest has 3 entries and human checkpoints 2 (style board) and 8 (art polish) are outstanding (lane D).
- The M5/M6 branch has a Chronicle module, but its renderer is ASCII; the in-game Chronicle viewer and PNG share-image export remain outstanding.
