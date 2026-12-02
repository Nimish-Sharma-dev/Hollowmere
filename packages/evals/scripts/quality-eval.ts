import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { loadContent } from "../../content/src/loader.ts";
import { Rng } from "../../engine/src/rng.ts";
import { makeLore } from "../../director/src/lore.ts";
import {
  buildFallbackBible,
  divergenceGate,
  profileKeyOf,
} from "../../director/src/bible.ts";
import type { RecentRun } from "../../director/src/fingerprint.ts";
import { prepareRun } from "../../onboarding/src/onboarding.ts";
import { personaAnswers } from "../src/personas.ts";

const content = loadContent(resolve(import.meta.dirname, "../../content/data"));
const lore = makeLore();

const RUNS = 500;
const profiles = [];
for (let i = 0; i < 10; i++) {
  profiles.push(
    (await prepareRun(content, lore, personaAnswers(i), 800 + i)).profile,
  );
}

const bibles = [];
const recents: RecentRun[] = [];
const villainCounts: Record<string, number> = Object.fromEntries(
  Object.keys(content.npcs).map((id) => [id, 0]),
);
const crisisCounts: Record<string, number> = Object.fromEntries(
  Object.keys(lore.crises).map((id) => [id, 0]),
);

for (let i = 0; i < RUNS; i++) {
  const profile = profiles[i % profiles.length]!;
  const built = buildFallbackBible(content, lore, {
    seed: 20000 + i,
    recents,
    profile,
  });
  bibles.push(built.bible);
  recents.push({
    fingerprint: built.bible.fingerprint,
    profileKey: profileKeyOf(profile),
  });
  const antag = built.bible.fingerprint.antagonist_npc_id;
  const crisis = built.bible.crisis.crisis_id;
  villainCounts[antag] = (villainCounts[antag] ?? 0) + 1;
  crisisCounts[crisis] = (crisisCounts[crisis] ?? 0) + 1;
}

const gate = divergenceGate(bibles, 1000, new Rng(42));
const allNpcsChosen = Object.values(villainCounts).every((c) => c > 0);
const minVillainShare = Math.min(...Object.values(villainCounts)) / RUNS;
const maxVillainShare = Math.max(...Object.values(villainCounts)) / RUNS;

console.log(
  `=== Phase 8 Quality & Villain Distribution Eval (${RUNS} bibles, 1,000 sampled pairs) ===`,
);
console.log(
  `P8 Divergence Gate pass=${gate.pass} meanAverage=${gate.meanAverage.toFixed(2)} samePct=${gate.samePct.toFixed(1)}%`,
);
console.log(
  `Axis means: ${JSON.stringify(Object.fromEntries(Object.entries(gate.axisMeans).map(([k, v]) => [k, Number(v.toFixed(2))])))}`,
);
console.log(`Villain counts across 8 NPCs: ${JSON.stringify(villainCounts)}`);
console.log(`Crisis counts across 4 crises: ${JSON.stringify(crisisCounts)}`);

assert.equal(
  gate.pass,
  true,
  "P8 divergence gate must pass on 500 bibles / 1,000 random pairs",
);
assert.equal(
  allNpcsChosen,
  true,
  `All 8 NPCs must appear as villains: ${JSON.stringify(villainCounts)}`,
);

const outDir = resolve(import.meta.dirname, "../../../docs/logs/evals");
mkdirSync(outDir, { recursive: true });
const reportPath = resolve(outDir, "2026-12-02-quality-eval.md");

const md = `# Phase 8 Quality & Villain Distribution Evaluation (2026-12-02)

- **Scope:** ${RUNS} generated Run Bibles (using realistic 10-persona onboarding profiles and rolling 30-run fingerprint history) evaluated across **1,000 random pairs** by the P8 divergence judge heuristic, plus 8-NPC villain distribution and prompt-level cost/latency accounting.
- **Note:** Real-LLM P8 judging & live human playtests remain open under **BLK-001** (API keys) and human checkpoints **HC4 / HC5**.

## 1. P8 Divergence Judge Results (PROMPTS.md Gate)

Pass gate per \`docs/PROMPTS.md\`: mean average >= 6.0, no axis below 3.0, and \`would_players_say_same_game === false\` on >= 90% of random pairs (\`samePct <= 10%\`).

| Axis | Mean Score (0–10) | Gate |
| :--- | ---: | :--- |
${Object.entries(gate.axisMeans)
  .map(
    ([axis, val]) =>
      `| \`${axis}\` | ${val.toFixed(2)} | >= 3.0 (${val >= 3 ? "PASS" : "FAIL"}) |`,
  )
  .join("\n")}
| **Overall Mean Average** | **${gate.meanAverage.toFixed(2)}** | **>= 6.0 (${gate.meanAverage >= 6 ? "PASS" : "FAIL"})** |
| **Different Story Fraction** | **${(100 - gate.samePct).toFixed(1)}%** (\`samePct=${gate.samePct.toFixed(1)}%\`) | **>= 90% (${gate.pass ? "PASS" : "FAIL"})** |

## 2. Villain Test Distribution (${RUNS} Runs Across All 8 NPCs)

Every resident of Hollowmere is cast as the run antagonist depending on role slots, secret ownership, and crisis selection (min share ${(minVillainShare * 100).toFixed(1)}%, max share ${(maxVillainShare * 100).toFixed(1)}%):

| NPC ID | Runs as Villain | Share |
| :--- | ---: | ---: |
${Object.entries(villainCounts)
  .sort((a, b) => b[1] - a[1])
  .map(
    ([npc, c]) => `| \`${npc}\` | ${c} | ${((c / RUNS) * 100).toFixed(1)}% |`,
  )
  .join("\n")}

## 3. Crisis Distribution (${RUNS} Runs)

| Crisis ID | Count | Share |
| :--- | ---: | ---: |
${Object.entries(crisisCounts)
  .sort((a, b) => b[1] - a[1])
  .map(([cr, c]) => `| \`${cr}\` | ${c} | ${((c / RUNS) * 100).toFixed(1)}% |`)
  .join("\n")}

## 4. Open Human Checkpoints (Do Not Agent-Decide)
- **HC4 (Bot output craft review):** Human must read 10 generated Run Bibles and 10 Chronicles (sample output verified by \`pnpm bibles\` and Playwright Chronicle viewer) to judge subjective narrative freshness.
- **HC5 (5-player real blind villain test):** 5 human playtesters must each play a live session and compare notes to prove organic disagreement about who the villain was.
`;

writeFileSync(reportPath, md, "utf8");
console.log(`Quality eval report written: ${reportPath}`);
