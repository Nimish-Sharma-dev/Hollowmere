# Hollowmere — M2 + M4 handoff

[View the restyled village](artifacts/village-style.png) | [Labelled village map](artifacts/village-map.png) | [Vector map](artifacts/village-map.svg)

M2 (T011–T016) and M4 (T023–T026) are added on top of the supplied M3 snapshot, which already contains M1. The original project brief remains in `README.md`. Start with `docs/M2_M4.md` for integration boundaries and evidence.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

Open http://127.0.0.1:5173. Node 22.18 or newer and pnpm 9.12 are required. Use the pnpm lockfile; the old npm lock described only the supplied baseline's dependencies.

- **Begin your story:** seven campfire questions, validated profile and Run Bible, then a personalized arrival.
- **Explore without the prelude:** the M2 survival client, with no model calls.
- **Continue saved journey:** restores the exact engine state, position, opening, dialogue counters, and built structures.

WASD/arrows move, E interacts, I opens the satchel. Touch buttons provide movement, strike, and dodge. Gather beside trees, berry bushes, and stone. Craft arrows or weapons near the forge; rest near the chapel or mill for warmth. A wolf encounter is available just west of the forest edge. Space attacks; Shift dodges. Audio starts only when Sound is enabled. Saves are local to this browser and origin.

```powershell
pnpm verify
pnpm test:e2e
pnpm eval:m4
```

The browser suite defaults to installed Microsoft Edge. Set `PLAYWRIGHT_CHANNEL=chromium` to use Playwright Chromium after installing that browser. Test screenshots and the offline divergence report are written into `artifacts/`.

The game works offline after its files have loaded. There is no service worker or installed PWA in this scope. Live Supabase/model setup and paid evaluation have not been executed; see the handoff for the exact integration hook and capped command. M5, M6, and M7 were not implemented.
