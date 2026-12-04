import {
  currentDay,
  currentPhase,
} from "../../../packages/engine/src/state.ts";
import type { Action } from "../../../packages/engine/src/actions.ts";
import type { ContentBundle } from "../../../packages/shared/src/index.ts";
import {
  newVillageMemoryStore,
  processEventMemories,
  advanceRumorsDaily,
} from "../../../packages/director/src/memory.ts";
import {
  newArchetypeTracker,
  recordArchetypeAction,
} from "../../../packages/director/src/dilemmas.ts";
import {
  newDirectorMemory,
  fallbackDirector,
  listEligible,
  validateDirectorOutput,
} from "../../../packages/director/src/director.ts";
import type { DirectorInput } from "../../../packages/director/src/director.ts";
import { startTickOfDay } from "../../../packages/engine/src/time.ts";
import { CONFIG } from "../../../packages/engine/src/config.ts";
import {
  applyDirectorOutput,
  directorVars,
} from "../../../packages/director/src/runtime.ts";
import { makeLore } from "../../../packages/director/src/lore.ts";
import { evaluateEnding } from "../../../packages/director/src/endings.ts";
import type { Chronicle } from "../../../packages/director/src/chronicle.ts";
import type { PlacedMonument } from "../../../packages/director/src/legends.ts";
import type { Session } from "./session.ts";
import { transportClient } from "./transport.ts";
const prepared = new WeakMap<Session, { key: string; raw: unknown }>();
export function newJourney() {
  return {
    memory: newVillageMemoryStore(),
    tracker: newArchetypeTracker(),
    director: newDirectorMemory(),
    decision: "",
    notice: "",
    quotes: [] as { npcId: string; quote: string }[],
    runId: "",
    sharedLegend: false,
    weatherDate: "",
    crier: "",
    monuments: [] as PlacedMonument[],
    initialized: false,
    ending: null as ReturnType<typeof evaluateEnding> | null,
    book: null as Chronicle | null,
  };
}
export function advanceJourney(
  s: Session,
  c: ContentBundle,
  action: Action,
  dayBefore: number,
  logBefore: number,
  witnesses: string[],
) {
  const j = s.journey,
    day = currentDay(s.state);
  for (let d = dayBefore; d < day; d++)
    advanceRumorsDaily(j.memory, s.state.seed + d);
  const phase = currentPhase(s.state),
    kind = phase === "evening" || phase === "night" ? "evening" : "day_start",
    decision = day + "-" + kind;
  if (s.setup && decision !== j.decision) {
    j.decision = decision;
    const input: DirectorInput = {
      state: s.state,
      content: c,
      lore: makeLore(),
      bible: s.setup.bible,
      memory: j.director,
      decision: { day, kind },
      seed: s.state.seed,
    };
    const cached = prepared.get(s);
    prepared.delete(s);
    const validated =
      cached?.key === decision
        ? validateDirectorOutput(cached.raw, {
            ...input,
            eligible: listEligible(s.state, c),
          })
        : null;
    const client =
      typeof window === "undefined"
        ? null
        : transportClient(window.hollowmereStoryTransport);
    const out = validated?.output ?? fallbackDirector(input);
    if (out && applyDirectorOutput(s.state, c, out, j.director)) {
      j.notice = out.player_facing_cause;
      if (out.rumor_seed)
        void processEventMemories(
          out.rumor_seed,
          Object.values(out.slot_assignments),
          s.state,
          c,
          j.memory,
          day,
          s.state.tick,
          s.state.seed,
          client,
        );
    }
    const transport =
      typeof window === "undefined"
        ? undefined
        : window.hollowmereStoryTransport;
    if (transport) {
      const next: DirectorInput["decision"] =
        kind === "evening"
          ? { day: day + 1, kind: "day_start" }
          : { day, kind: "evening" };
      const tick =
        startTickOfDay(next.day) +
        (next.kind === "evening" ? CONFIG.phaseStarts.evening : 0);
      const preview = { ...input, state: { ...s.state, tick }, decision: next };
      void transport
        .complete("P3", directorVars(preview))
        .then((raw) => {
          if (j.decision === decision && !j.ending)
            prepared.set(s, { key: next.day + "-" + next.kind, raw });
        })
        .catch(() => {});
    }
  }
  const remember = (line: string, ids: string[]) => {
    if (ids.length)
      void processEventMemories(
        line,
        ids,
        s.state,
        c,
        j.memory,
        day,
        s.state.tick,
        s.state.seed,
        typeof window === "undefined"
          ? null
          : transportClient(window.hollowmereStoryTransport),
      );
  };
  for (const event of s.state.eventLog.slice(logBefore))
    remember(event.text.join(" "), Object.values(event.assignment));
  if (
    action.type === "craft" ||
    action.type === "build" ||
    action.type === "gather"
  ) {
    recordArchetypeAction(
      j.tracker,
      action.type === "build" ? "shepherd" : "scavenger",
    );
    remember(
      action.type === "craft"
        ? "The traveller crafted " + action.recipe
        : action.type === "build"
          ? "The traveller built a " + action.structure
          : "The traveller gathered supplies.",
      witnesses,
    );
  }
}
export function checkEnding(s: Session) {
  const day = currentDay(s.state),
    v = s.state.village;
  if (
    !s.journey.ending &&
    (!s.state.player.alive ||
      (s.setup &&
        (day > s.setup.bible.crisis.clock_days ||
          (v.hope <= 0 && v.unity <= 0))))
  ) {
    s.journey.ending = evaluateEnding({
      bible: s.setup?.bible,
      state: {
        ...s.state,
        crisisResolved: !!s.state.flags.story_crisis_resolved,
        daysSurvived: day,
      },
      archetypeScores: s.journey.tracker.scores,
    });
  }
  return s.journey.ending;
}
