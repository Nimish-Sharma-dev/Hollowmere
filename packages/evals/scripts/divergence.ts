import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadContent } from "../../content/src/loader.ts";
import { makeLore } from "../../director/src/lore.ts";
import { prepareRun } from "../../onboarding/src/onboarding.ts";
import type {
  RunSetup,
  StoryTransport,
} from "../../onboarding/src/onboarding.ts";
import { profileKeyOf, judgeDivergence } from "../../director/src/bible.ts";
import type { JudgeResult } from "../../director/src/bible.ts";
import type { RecentRun } from "../../director/src/fingerprint.ts";
import { LlmClient, providerFromEnv } from "../../director/src/client.ts";
import { pricingFromEnv } from "../../director/src/cost.ts";
import { QUESTIONS } from "../../onboarding/src/questions.ts";
import { newSession } from "../../../apps/game/src/session.ts";
import { PERSONAS, personaAnswers } from "../src/personas.ts";
import { CappedProvider } from "../src/budget.ts";
import { runDirectedGame } from "../../director/src/runtime.ts";

const live = process.argv.includes("--live");
const arg = (key: string) => process.argv[process.argv.indexOf(key) + 1];
const content = loadContent(
    fileURLToPath(new URL("../../content/data/", import.meta.url)),
  ),
  lore = makeLore();
let client: LlmClient | undefined,
  capped: CappedProvider | undefined,
  transport: StoryTransport | undefined;
if (live) {
  const provider = providerFromEnv((k) => process.env[k], {
      ollamaFallback: true,
    }),
    pricing = pricingFromEnv((k) => process.env[k]);
  if ("error" in provider || !pricing || !process.argv.includes("--max-usd"))
    throw new Error(
      "Live evaluation needs server-side provider credentials, explicit token prices, and --max-usd (0..1). No calls made.",
    );
  capped = new CappedProvider(
    provider.provider,
    pricing,
    Number(arg("--max-usd")),
    24,
  );
  client = new LlmClient({
    provider: capped,
    model: provider.model,
    pricing,
    timeoutMs: 12000,
  });
  transport = {
    async complete(id, vars) {
      const result = await client!.complete(id, vars);
      if (!result.ok) throw new Error(result.reason);
      return result.json;
    },
  };
}
const setups: RunSetup[] = [],
  recents: RecentRun[] = [],
  lenses: string[] = [];
let botFallbacks = 0;
const judgeFallbacks: string[] = [];
for (let i = 0; i < (live ? 2 : 10); i++) {
  const answers = personaAnswers(i);
  if (client)
    for (const q of QUESTIONS) {
      const res = await client.complete(
        "P9",
        {
          persona_card: PERSONAS[i],
          situation: q.text,
          options: q.choices?.map((c) => ({ id: c.id, label: c.label })) ?? [
            { id: "typed", label: "Answer in one sentence" },
          ],
        },
        { maxTokens: 250 },
      );
      const value = res.ok
        ? (res.json as {
            choice_id: string;
            typed_text_if_asked: string | null;
          })
        : null;
      if (q.choices && q.choices.some((c) => c.id === value?.choice_id))
        answers[q.id] = value!.choice_id;
      else if (!q.choices && value?.typed_text_if_asked?.trim())
        answers[q.id] = value.typed_text_if_asked;
      else botFallbacks++;
    }
  const setup = await prepareRun(
    content,
    lore,
    answers,
    700 + i,
    recents,
    lenses,
    transport,
  );
  setups.push(setup);
  recents.push({
    fingerprint: setup.bible.fingerprint,
    profileKey: profileKeyOf(setup.profile),
  });
  lenses.push(setup.seedDraw.lens);
}
const judgments: JudgeResult[] = [];
for (let a = 0; a < setups.length; a++)
  for (let b = a + 1; b < setups.length; b++) {
    let judge = judgeDivergence(setups[a]!.bible, setups[b]!.bible);
    if (client) {
      const result = await client.complete("P8", {
        bible_a: setups[a]!.runBible,
        bible_b: setups[b]!.runBible,
      });
      if (result.ok) judge = result.json as JudgeResult;
      else judgeFallbacks.push(`${a}:${b}`);
    }
    judgments.push(judge);
  }
const axes = Object.keys(
  judgments[0]!.scores,
) as (keyof JudgeResult["scores"])[];
const axisMeans = Object.fromEntries(
  axes.map((axis) => [
    axis,
    Number(
      (
        judgments.reduce((n, j) => n + j.scores[axis], 0) / judgments.length
      ).toFixed(2),
    ),
  ]),
);
const average =
  Object.values(axisMeans).reduce((a, b) => a + b, 0) / axes.length;
const differentFraction =
  judgments.filter((j) => !j.would_players_say_same_game).length /
  judgments.length;
const openingSignatures = setups.map((s) => {
  const session = newSession(content, s);
  return {
    seed: s.seed,
    spawn: s.bible.start.spawn_id,
    position: session.position,
    kit: s.bible.start.kit_id,
    season: s.bible.start.weather_season_id,
    host: Object.values(session.state.npcs).find((n) => n.override)?.id,
    narration: s.bible.opening_narration,
  };
});
const simulations = [];
for (const setup of setups) {
  const run = await runDirectedGame(content, lore, {
    seed: setup.seed,
    days: setup.bible.crisis.clock_days,
    bible: setup.bible,
    profile: setup.profile,
  });
  simulations.push({
    seed: setup.seed,
    days: setup.bible.crisis.clock_days,
    decisions: run.decisions.length,
    violations: run.violations,
    hash: run.finalHash,
  });
}
const report = {
  mode: live ? "live" : "offline-heuristic",
  runs: setups.length,
  pairs: judgments.length,
  axisMeans,
  average: Number(average.toFixed(2)),
  differentFraction,
  gate:
    average >= 6 &&
    Object.values(axisMeans).every((x) => x >= 3) &&
    differentFraction >= 0.9,
  allLive:
    live &&
    botFallbacks === 0 &&
    judgeFallbacks.length === 0 &&
    setups.every((s) => s.source === "proxy" && s.profileSource === "proxy"),
  botFallbacks,
  judgeFallbacks,
  generationSources: setups.map((s) => s.source),
  fingerprintRelaxations: setups.filter((s) => s.fingerprintRelaxed).length,
  budget: capped
    ? {
        calls: capped.calls,
        reservedUsd: capped.reservedUsd,
        actualUsd: capped.actualUsd,
      }
    : null,
  openings: openingSignatures,
  simulations,
};
mkdirSync("artifacts", { recursive: true });
writeFileSync(
  `artifacts/m4-${live ? "live" : "offline"}-report.json`,
  JSON.stringify(report, null, 2),
);
writeFileSync(
  `artifacts/m4-${live ? "live" : "offline"}-bibles.json`,
  JSON.stringify(setups, null, 2),
);
console.log(JSON.stringify(report, null, 2));
if (live && !report.allLive) process.exitCode = 1;
