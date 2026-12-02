import type { ContentBundle } from "../../shared/src/index.ts";
import {
  buildFallbackBible,
  profileKeyOf,
  validateRunBible,
} from "../../director/src/bible.ts";
import type { OnboardingProfile, RunBible } from "../../director/src/bible.ts";
import type { RecentRun } from "../../director/src/fingerprint.ts";
import type { Lore } from "../../director/src/lore.ts";
import { ARCHETYPES, P1_SCHEMA } from "../../director/src/schemas.ts";
import { validate } from "../../director/src/schema.ts";
import { sanitizeTyped } from "../../director/src/sanitize.ts";
import { drawSeed } from "../../director/src/seed.ts";
import type { SeedDraw } from "../../director/src/seed.ts";
import { Rng, hashSeed } from "../../engine/src/rng.ts";
import { QUESTIONS, validateAnswers } from "./questions.ts";
import type { Answers } from "./questions.ts";

/** A browser-safe boundary: a transport sends variables to M3's authenticated proxy, never provider prompts. */
export interface StoryTransport {
  runId?: string;
  readLegends?(): Promise<
    import("../../director/src/legends.ts").GhostLegend[]
  >;
  finishLegend?(
    legend: import("../../director/src/legends.ts").GhostLegend,
  ): Promise<void>;
  readDaily?(): Promise<{
    day: string;
    modifier: import("../../director/src/daily.ts").DailyModifierOutput;
  }>;
  complete(
    id: import("../../director/src/prompts.ts").PromptId,
    vars: Record<string, unknown>,
  ): Promise<unknown>;
}
export interface RunSetup {
  seed: number;
  profile: OnboardingProfile;
  bible: RunBible;
  seedDraw: SeedDraw;
  source: "fallback" | "proxy";
  profileSource: "fallback" | "proxy";
  fingerprintRelaxed: boolean;
  rawBible: RunBible;
  storySeeds: RunBible["candidates"];
  runBible: Omit<RunBible, "candidates" | "player_read" | "choice_reason">;
}
export function fallbackProfile(answers: Answers): OnboardingProfile {
  validateAnswers(answers);
  const scores = Object.fromEntries(
    ARCHETYPES.map((a) => [a, 1]),
  ) as OnboardingProfile["archetype_scores"];
  for (const q of QUESTIONS) {
    const c = q.choices?.find((c) => c.id === answers[q.id]);
    if (c) scores[c.archetype] += 2;
  }
  const sum = Object.values(scores).reduce((a, b) => a + b, 0);
  for (const key of ARCHETYPES) scores[key] /= sum;
  const top = [...ARCHETYPES].sort((a, b) => scores[b] - scores[a])[0]!;
  const text = sanitizeTyped(answers.past).text || "the road you left behind";
  const spawn =
    {
      chapel: "hurt_at_chapel",
      mill: "mill_lodger",
      forest: "forest_stranger",
      gate: "gate_arrival",
    }[answers.arrival] ?? "gate_arrival";
  return {
    values: [
      top === "shepherd"
        ? "care for others"
        : top === "peacemaker"
          ? "fairness"
          : "self determination",
    ],
    fears: ["another winter without shelter"],
    archetype_scores: scores,
    core_motivation:
      top === "tyrant"
        ? "power"
        : top === "lone_wolf" || top === "trickster"
          ? "freedom"
          : top === "shepherd"
            ? "home"
            : "safety",
    backstory_seed: `You have left behind ${text.replace(/[.!?]+$/, "")}.`,
    contradiction:
      answers.bread === "child" && answers.promise === "price"
        ? "You offer care, but expect a price for risk."
        : null,
    story_hook: `The road has brought you to a village that needs what you may not be ready to give.`,
    spawn_preference: {
      spawn_id: spawn,
      reason: "Your chosen place of arrival",
    },
    starting_kit_id:
      top === "shepherd"
        ? "healer"
        : top === "tyrant"
          ? "scrapper"
          : top === "trickster"
            ? "trader"
            : "forager",
  };
}
export function validProfile(
  raw: unknown,
  lore: Lore,
): raw is OnboardingProfile {
  if (validate(P1_SCHEMA, raw).length) return false;
  const p = raw as OnboardingProfile;
  return (
    Math.abs(Object.values(p.archetype_scores).reduce((a, b) => a + b, 0) - 1) <
      0.0001 &&
    !!lore.spawns[p.spawn_preference.spawn_id] &&
    !!lore.kits[p.starting_kit_id]
  );
}
export function libraryDigest(content: ContentBundle, lore: Lore) {
  return {
    npcs: Object.values(content.npcs).map((n) => ({
      id: n.id,
      allowed_roles: n.allowedRoles,
    })),
    crises: lore.crises,
    secrets: lore.secrets,
    clues: lore.clues,
    twists: lore.twists,
    ending_families: lore.endings,
    tones: lore.tones,
    spawns: lore.spawns,
    kits: lore.kits,
    locations: content.locations,
    weather_seasons: lore.seasons,
    events: Object.values(content.events).map((e) => ({
      id: e.id,
      tags: e.tags,
    })),
  };
}
export async function prepareRun(
  content: ContentBundle,
  lore: Lore,
  answers: Answers,
  seed: number,
  recents: RecentRun[] = [],
  recentLenses: string[] = [],
  transport?: StoryTransport,
): Promise<RunSetup> {
  let profile = fallbackProfile(answers);
  let profileSource: RunSetup["profileSource"] = "fallback";
  const digest = libraryDigest(content, lore);
  if (transport)
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await transport.complete("P1", {
          // M3's P1 registry accepts only qa_pairs. Carry the allowed spawn/kit
          // context inside that value instead of adding an unsupported variable.
          qa_pairs: {
            library_digest: { spawns: lore.spawns, kits: lore.kits },
            answers: QUESTIONS.map((q) => ({
              question_id: q.id,
              question_text: q.text,
              answer_kind: q.choices ? "choice" : "typed",
              answer:
                q.choices?.find((c) => c.id === answers[q.id])?.label ??
                sanitizeTyped(answers[q.id]).wrapped,
            })),
          },
        });
        if (validProfile(raw, lore)) {
          profile = raw;
          profileSource = "proxy";
          break;
        }
      } catch {
        /* M3 may be offline or capped. */
      }
    }
  const fallback = buildFallbackBible(content, lore, {
    seed,
    profile,
    recents,
    recentLenses,
  });
  let bible = fallback.bible,
    seedDraw = fallback.seedDraw,
    source: RunSetup["source"] = "fallback";
  if (transport)
    outer: for (let draw = 0; draw < 3; draw++) {
      const candidateDraw = drawSeed(
        new Rng(hashSeed(seed, "onboarding", draw)),
        Object.keys(content.npcs).sort(),
        lore.seasons,
        recentLenses,
      );
      for (let attempt = 0; attempt < 2; attempt++)
        try {
          const raw = await transport.complete("P2", {
            onboarding_profile: profile,
            library_digest: digest,
            recent_fingerprints: recents.slice(-30),
            seed_draw: candidateDraw,
          });
          if (
            validateRunBible(raw, {
              content,
              lore,
              recents,
              profileKey: profileKeyOf(profile),
              seedDraw: candidateDraw,
            }).ok
          ) {
            bible = raw as RunBible;
            seedDraw = candidateDraw;
            source = "proxy";
            break outer;
          }
        } catch {
          /* bounded retries, then authored fallback */
        }
    }
  if (source === "fallback") {
    const arrivals: Record<string, string> = {
      forest_stranger: "You step out of the trees into the village morning.",
      gate_arrival:
        "You arrive at the village gate with the road still on your boots.",
      hurt_at_chapel:
        "You wake at the chapel door as someone tends the morning candles.",
      mill_lodger:
        "You step down from the mill loft to the sound of the turning wheel.",
    };
    const host = bible.cast_roles.find(
      (c) => c.npc_id === seedDraw.spotlight_npc,
    )!;
    bible.opening_narration = `${profile.backstory_seed} ${arrivals[bible.start.spawn_id]} ${host.first_impression_line}`;
  }
  const {
    candidates,
    player_read: _read,
    choice_reason: _reason,
    ...runBible
  } = bible;
  return {
    seed,
    profile,
    bible,
    seedDraw,
    source,
    profileSource,
    fingerprintRelaxed: source === "fallback" && fallback.relaxed,
    rawBible: structuredClone(bible),
    storySeeds: candidates.filter((c) => c.key !== bible.chosen),
    runBible,
  };
}
