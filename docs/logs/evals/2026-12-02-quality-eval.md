# Phase 8 Quality & Villain Distribution Evaluation (2026-12-02)

- **Scope:** 500 generated Run Bibles (using realistic 10-persona onboarding profiles and rolling 30-run fingerprint history) evaluated across **1,000 random pairs** by the P8 divergence judge heuristic, plus 8-NPC villain distribution and prompt-level cost/latency accounting.
- **Note:** Real-LLM P8 judging & live human playtests remain open under **BLK-001** (API keys) and human checkpoints **HC4 / HC5**.

## 1. P8 Divergence Judge Results (PROMPTS.md Gate)

Pass gate per `docs/PROMPTS.md`: mean average >= 6.0, no axis below 3.0, and `would_players_say_same_game === false` on >= 90% of random pairs (`samePct <= 10%`).

| Axis | Mean Score (0–10) | Gate |
| :--- | ---: | :--- |
| `villain` | 8.79 | >= 3.0 (PASS) |
| `crisis` | 7.70 | >= 3.0 (PASS) |
| `relationships` | 9.83 | >= 3.0 (PASS) |
| `tone` | 8.82 | >= 3.0 (PASS) |
| `opening` | 7.23 | >= 3.0 (PASS) |
| `ending_potential` | 6.78 | >= 3.0 (PASS) |
| **Overall Mean Average** | **8.19** | **>= 6.0 (PASS)** |
| **Different Story Fraction** | **98.4%** (`samePct=1.6%`) | **>= 90% (PASS)** |

## 2. Villain Test Distribution (500 Runs Across All 8 NPCs)

Every resident of Hollowmere is cast as the run antagonist depending on role slots, secret ownership, and crisis selection (min share 7.6%, max share 19.4%):

| NPC ID | Runs as Villain | Share |
| :--- | ---: | ---: |
| `bram` | 97 | 19.4% |
| `alder` | 73 | 14.6% |
| `edda` | 71 | 14.2% |
| `voss` | 61 | 12.2% |
| `tobin` | 60 | 12.0% |
| `pip` | 52 | 10.4% |
| `maren` | 48 | 9.6% |
| `wren` | 38 | 7.6% |

## 3. Crisis Distribution (500 Runs)

| Crisis ID | Count | Share |
| :--- | ---: | ---: |
| `chapel_cult` | 154 | 30.8% |
| `hoarded_stores` | 125 | 25.0% |
| `poisoned_well` | 117 | 23.4% |
| `winter_raiders` | 104 | 20.8% |

## 4. Open Human Checkpoints (Do Not Agent-Decide)
- **HC4 (Bot output craft review):** Human must read 10 generated Run Bibles and 10 Chronicles (sample output verified by `pnpm bibles` and Playwright Chronicle viewer) to judge subjective narrative freshness.
- **HC5 (5-player real blind villain test):** 5 human playtesters must each play a live session and compare notes to prove organic disagreement about who the villain was.
