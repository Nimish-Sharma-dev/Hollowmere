# Prompt Changelog — Hollowmere

- **v1 (`docs/PROMPTS.md` -> `packages/director/src/prompts.generated.ts`):** Baseline P0–P9 prompt constitution and templates synced via `pnpm gen:prompts` and verified in sync by `packages/director/test/scripts-bundle.test.ts`.
- **2026-12-02 (Integration Leg):** Verified P0–P9 prompt texts against `docs/PROMPTS.md` with zero drift (`gen-prompts.ts --check`). No prompt text modifications were made during integration hardening.
