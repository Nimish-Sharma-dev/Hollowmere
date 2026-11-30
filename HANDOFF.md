# Hollowmere M1–M6 handoff

Use Node 22.18 or later and pnpm. From the repository root, run `pnpm install --frozen-lockfile`, then `pnpm dev`. Open the local URL printed by Vite. Begin at the campfire for a story with a crisis clock and Director decisions. Explore starts a sandbox village.

M7 contributors can start with the [M7 integration guide](docs/M7_HANDOFF.md).

## Verification

- `pnpm verify` runs the package and client suites, content and asset validation, map compilation, production build, client boundary check, formatting and the stance, rumor and ending simulations.
- `pnpm test:e2e` runs Playwright on desktop and mobile using Edge. Set PLAYWRIGHT_CHANNEL to an installed Chromium channel if needed.
- `pnpm director:sim 1000 3` checks 6,000 decision points for eligibility and invariant violations.
- `pnpm chronicle:test`, `pnpm legends:test` and `pnpm daily:test` exercise the respective offline fixtures.

## Hosted play

Configure the owned run and user access token using `proxyTransport` as described in [M2/M4 integration](docs/M2_M4.md). Deploy the daily-modifier and ghost-legends functions alongside the existing llm-proxy and apply the database migrations. The authenticated transport reads the shared daily condition, requests P3 decisions and P4 dialogue, loads prior legends, and submits the finished run once. Local play keeps legends and the Chronicle on the device.

See [acceptance items](docs/tasks/BLOCKERS.md) and the [art review board](docs/ART_REVIEW.md).
