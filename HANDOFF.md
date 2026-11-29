# Human verification checklist (engine lane)

1. `node -v` must be 22.18 or newer. Then: `pnpm install` and `pnpm verify` (pnpm is the package manager; there is no package-lock.json).
   Expect: typecheck clean, 207 engine/content/director tests and 18 client tests passing. Send me any error text verbatim.
2. `pnpm sim 1 30 autumn` prints a 30-day summary (seed, days, start season are arguments). Try a few seeds.
3. Read `docs/ENGINE.md` "Decisions worth knowing" and confirm you agree with each one.
4. Skim `packages/engine/src/config.ts`: day length, temperatures, decay rates and combat numbers are the
   knobs you will tune after a real playtest.
5. Nothing else needs a human until a client exists (T011+).
6. `pnpm content:lint` prints lint results and the coverage tables (events, lore library, fallback dialogue). 0 errors, 0 warnings expected. It now enforces 20 secrets, 40 clues, 4 twists and 6+ dialogue lines per NPC per angle.
7. Read `docs/CAST.md` (the 8 starter NPCs). This is the only human approval M1 needs. Tell me what to change.

8. `pnpm director:sim` should report `0 with no eligible event` (30 events). If you add events, tag them with care: the fallback Director favours `setup` early and `confrontation` late, and `plan-section9.test.ts` checks that.
9. `pnpm dialogue:gen` rebuilds `packages/content/data/dialogue.json` from the NPC cards. It overwrites hand edits, so stop using it once you start polishing lines by hand.
