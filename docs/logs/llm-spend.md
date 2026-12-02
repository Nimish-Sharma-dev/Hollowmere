# LLM Spend & Cost Audit Log — Hollowmere Integration Leg

## 1. Real-LLM Budget & Actual Spend
- **Authorized real-LLM budget:** `${{REAL_LLM_BUDGET_USD}}` (template placeholder; unconfigured)
- **Live provider keys:** None (`ANTHROPIC_API_KEY` / `OPENAI_API_KEY` absent; see `BLK-001` in [blockers.md](./blockers.md))
- **Actual live spend in LEG-13:** **$0.0000 USD** (`0` live calls)

## 2. Simulated Cost & Latency vs. `BUILD_PLAN.md` §15 Budget
Baseline measured via `pnpm cost` (12-day simulated run, 24 Director decisions, 11 served from evening pre-generation) and `pnpm dialogue:eval` (80 turns):

| Prompt | Calls / 12-day Run | Input Tokens | Output Tokens | Placeholder Cost | Share | Notes / Optimization Proposal |
| --- | ---: | ---: | ---: | ---: | ---: | :--- |
| `P1` Onboarding | 1 | 700 | 350 | \$0.0024 | 1.0% | Keep frontier/mid-tier model; runs once per game |
| `P2` Run Bible | 1 | 4,700 | 2,400 | \$0.0162 | 7.0% | Keep thinking/frontier model; trim unused library descriptions from digest (~25% token drop) |
| `P3` Story Director | 25 | 55,237 | 5,469 | **\$0.0826** | **35.7%** | **Flagged (~36% of run):** Enable ephemeral prompt caching on `P0` + `LIBRARY_DIGEST` + `RUN_BIBLE`, and shorten `last_beats` / `eligible_events` summaries (~30–40% input savings) |
| `P4` NPC Dialogue | 72 | 79,200 | 8,640 | **\$0.0835** | **36.1%** | **Flagged (~36% of run):** Route `P4` to a smaller/cheaper model tier (Haiku/mini), raise `cacheReuse.P4` from `2` to `3–4` for low-trust greetings, and use fallback `dialogue.json` lines for repeated ambient greetings |
| `P5` Memory & Rumors | 18 | 18,900 | 4,500 | \$0.0317 | 13.7% | Route to smaller model tier and batch once per phase/day instead of small exchanges |
| `P6` Daily Modifier | 12 (or 1 shared/day) | 3,600 | 960 | \$0.0084 | 3.6% | Already shared globally via `daily_modifiers` table (`1` call/day total across all players) |
| `P7a` Ghost Legend | 1 | 400 | 120 | \$0.0010 | 0.4% | Negligible |
| `P7b` Chronicle | 1 | 1,800 | 900 | \$0.0058 | 2.5% | Runs once at ending |
| **Total / Run** | **131** | **164,537** | **23,339** | **\$0.2316** | **100%** | **\$0.0193 / game day** → **215 runs per \$50** |

### Latency Measurement (`pnpm dialogue:eval`)
- **Measured `P4` average simulated latency:** `113.0 ms` across 80 turns (8 prefetch hits, `10.0%` cache hit rate) vs. `< 250 ms` interactive target (**PASS**).
- **Proxy guardrails (`packages/director/src/proxy.ts`):** `dailyBudgetUsd = 2.00`, `perPlayerDayCalls = 150`, `perRunCalls = 500`, `KILL_SWITCH` env + DB flag.
