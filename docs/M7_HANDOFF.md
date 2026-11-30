# M7 integration handoff

Start from `main`. Commit `6c9790e` contains the M1-M6 playable checkpoint. Use Node 22.18+ and the repository's pinned pnpm version.

## Reproduce the baseline

1. Run `pnpm install --frozen-lockfile`, then `pnpm m7:baseline`. This runs the existing verification suite and 500 seeded, three-day Director scenarios offline. A missing decision, invalid Bible, engine invariant violation or failed divergence gate fails the baseline.
2. Run `pnpm test:e2e` for the playable desktop and mobile paths. The default browser is Edge. In CI the suite uses Chromium. The opening gallery runs once at desktop size.
3. Run `pnpm dev` and choose the campfire for a directed story. Explore is the sandbox mode. The Journal, daily condition, dilemma, ending, downloadable Chronicle and next-run monument are regression surfaces.

## Starting points

| Task | Existing integration point | M7 acceptance |
| --- | --- | --- |
| [T034](tasks/T034.md) continuity | `artifacts/director-runs.ndjson` has one JSON object per completed simulation. Each has its seed, duration, chosen Bible, chronological decisions and event assignments, final NPC state, engine violations and final hash. Replay with `runDirectedGame(content, lore, {seed, days, bible})` in `packages/director/src/runtime.ts`. NPC state in the trace is a final snapshot. Use event timing or replay to determine whether an NPC was alive at a particular beat. | A continuity checker finds zero narrative violations across 500 runs. Engine invariants cover a separate set of failures. |
| [T035](tasks/T035.md) content gaps | `packages/director/src/proxy.ts` passes successful model responses' `library_gap` entries to `addGaps`. The hosted store is in `supabase/functions/llm-proxy/index.ts`. Offline tests exercise the in-memory store in `packages/director/test/proxy.test.ts`. Trace decisions with `source: "none"` also identify failed event selection. | Demonstrate a logged gap being consumed by a content task. |
| [T036](tasks/T036.md) PWA and Android | `pnpm build` emits the web client to `apps/game/dist`. Start the wrapper there. The save/load entry points are in `apps/game/src/session.ts`. | Install and boot the debug APK and verify saved play resumes. |
| [T037](tasks/T037.md) performance and accessibility | `apps/game/src/scene.ts` handles Phaser input and camera updates. `apps/game/src/main.ts`, `index.html` and `src/style.css` own menus and HUD. The desktop/mobile checks live in `tests/browser/game.spec.ts`. | Measure the plan's budgets and check text, non-color cues, pause and input remapping. |
| [T038](tasks/T038.md) release materials | `assets/manifest.json` records asset provenance. `docs/ART_REVIEW.md` contains the review board. Review the local save, authenticated proxy, shared daily condition and ghost legend data flows for the privacy draft. | Complete store assets, privacy draft and release checklist. |

## Dependencies for release sign-off

M7 offline hardening can proceed now. Carry these earlier acceptance items into release planning:

- P1-P4 have a host-provided authenticated transport. The live persona divergence evaluation (T026), hosted integration and actual provider latency/cache measurements require a configured project and model budget.
- P5 memories, P6 daily generation and P7a/P7b legends and Chronicles currently use their deterministic generators at the production call sites. Live model wiring for those paths remains open. Shared legend storage has separate local database coverage.
- The fallback dialogue bank enforces six lines per NPC and angle. The build plan also specifies coverage per mood. Checkpoints 2 and 8 still require human art review.

See [the build plan](BUILD_PLAN.md) and [external acceptance items](tasks/BLOCKERS.md).
