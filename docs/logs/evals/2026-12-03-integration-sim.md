# Phase 5 Mass Simulation Log (2026-12-03)

- **Scope:** 1000 fallback-only full-clock runs + 200 mocked-LLM (`MockProvider` via `LlmClient`) runs = **1200 runs** in 211.00s.
- **Real-LLM Runs (20 target):** **SKIPPED / BLOCKED (BLK-001)** — no server-side API keys (`ANTHROPIC_API_KEY` / `OPENAI_API_KEY`) or Supabase live credentials are present in the environment.

## Aggregate Verification Results

| Metric | Observed | Requirement | Status |
| :--- | :--- | :--- | :--- |
| Total headless runs executed | 1000 fallback + 200 mocked | >= 1,000 fallback, >= 200 mocked | PASS |
| Crashes / unhandled exceptions | 0 / 1,200 | 0 | PASS |
| Engine invariant violations | 0 | 0 | PASS |
| Village stats out of range (`[0, 10]`) | 0 | 0 | PASS |
| Narrative continuity issues (1,200 traces) | 0 | 0 dead/absent NPC speech, consistent flags | PASS |
| Exact replay continuity sample (40 runs) | 0 violations | 0 | PASS |
| `survivalBot` survival rate (hunger/warmth fairness) | 1080 / 1080 (100.0%) | No unwinnable cold/hunger deaths | PASS |
| Mid-run save/load state-hash identity | 94 / 94 | 100% match | PASS |
| Same-seed replay determinism | 25 / 25 | 100% match | PASS |
| Run Bible fingerprint distance rule compliance | 1200 / 1200 | Distance >= 3 similar, >= 2 overall | PASS |
| Stance distribution (`27958` beats) | Mirror 32.6% / Challenge 49.6% / Wildcard 17.8% | 40% / 40% / 20% (+/- 10%) | PASS |
| All 6 ending families reached | 6 / 6 | >= 1 per family | PASS |
| Mocked LLM Director decisions executed | 4758 (evening pregen hits: 2178) | Mocked LLM path active | PASS |

## Ending Family Distribution (1,200 Runs)

| Ending Family | Count | Share |
| :--- | ---: | ---: |
| `shepherd_saved` | 99 | 8.3% |
| `scarred_survival` | 9 | 0.8% |
| `exile` | 199 | 16.6% |
| `tyrants_peace` | 713 | 59.4% |
| `village_falls` | 120 | 10.0% |
| `quiet_redemption` | 60 | 5.0% |

## Three Worst Runs (Lowest Survival / Village Composite Score)

| Rank | Run # / Mode | Seed | Strategy | Crisis / Antagonist | Days | Alive | Ending | Hope / Fear / Hunger / Trust / Unity |
| :--- | :--- | ---: | :--- | :--- | ---: | :---: | :--- | :--- |
| 1 | #159 (fallback) | 10159 | `reckless_neglect` | `chapel_cult` / `voss` | 16 | No | `village_falls` | 5.8 / 10.0 / 5.2 / 2.0 / 7.0 |
| 2 | #479 (fallback) | 10479 | `reckless_neglect` | `hoarded_stores` / `pip` | 14 | No | `village_falls` | 9.6 / 9.7 / 5.2 / 0.0 / 8.5 |
| 3 | #1089 (mocked) | 50089 | `reckless_neglect` | `winter_raiders` / `alder` | 11 | No | `village_falls` | 9.0 / 10.0 / 4.5 / 1.0 / 5.0 |

Note: All three worst runs were intentional `reckless_neglect` policy runs (player idles and ignores hunger/warmth), verifying both the fail-state reachability and zero softlocks/invariant violations even on fatal runs. All 1080 competent `survivalBot` runs survived intact across all seasons and crisis clocks.
