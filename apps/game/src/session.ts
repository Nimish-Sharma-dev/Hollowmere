import type { ContentBundle } from "../../../packages/shared/src/index.ts";
import { perform } from "../../../packages/engine/src/actions.ts";
import type { Action } from "../../../packages/engine/src/actions.ts";
import { newJourney, advanceJourney } from "./journey.ts";
import { currentDay, createGame } from "../../../packages/engine/src/state.ts";
import type { GameState } from "../../../packages/engine/src/state.ts";
import { deserialize, serialize } from "../../../packages/engine/src/save.ts";
import { checkInvariants } from "../../../packages/engine/src/invariants.ts";
import { npcLocation } from "../../../packages/engine/src/village.ts";
import { startGameFromBible } from "../../../packages/director/src/runtime.ts";
import { makeLore } from "../../../packages/director/src/lore.ts";
import { validateRunBible } from "../../../packages/director/src/bible.ts";
import type { RunSetup } from "../../../packages/onboarding/src/onboarding.ts";
import { LOCATIONS, NODES, distance, walkable, safePosition } from "./world.ts";
import type { Point } from "./world.ts";
import { SEASONS, WEATHERS } from "../../../packages/shared/src/index.ts";

export interface Session {
  journey: ReturnType<typeof newJourney>;
  objective?: "gather" | "eat" | "meet";
  version: 1;
  state: GameState;
  position: Point;
  setup: RunSetup | null;
  talkCounts: Record<string, number>;
  builtAt: Record<string, Point>;
}
export function newSession(
  content: ContentBundle,
  setup: RunSetup | null,
  seed = 1,
): Session {
  const lore = makeLore();
  if (setup && !validateRunBible(setup.bible, { content, lore }).ok)
    throw new Error("Invalid opening bible");
  const state = setup
    ? startGameFromBible(content, lore, setup.bible, setup.seed, NODES)
    : createGame(content, {
        seed,
        nodes: NODES,
        startItems: [
          { item: "axe", qty: 1 },
          { item: "pickaxe", qty: 1 },
          { item: "bread", qty: 6 },
          { item: "wool_coat", qty: 1 },
        ],
        equipped: { clothing: "wool_coat" },
      });
  const location = setup
    ? lore.spawns[setup.bible.start.spawn_id]!.locationId
    : "village_gate";
  const position = safePosition(LOCATIONS[location]!);
  if (setup) {
    const weather = {
      spring_mist: "fog",
      summer_haze: "clear",
      autumn_rain: "rain",
      first_snow: "snow",
      deep_winter: "blizzard",
      thaw: "cloudy",
    } as const;
    state.weather =
      weather[setup.bible.start.weather_season_id as keyof typeof weather];
    const host =
      setup.bible.cast_roles.find((c) =>
        setup.bible.opening_narration.includes(c.first_impression_line),
      ) ??
      setup.bible.cast_roles.find(
        (c) => c.npc_id === setup.seedDraw.spotlight_npc,
      )!;
    state.npcs[host.npc_id]!.override = { location, untilTick: 24 };
  }
  const session: Session = {
    journey: newJourney(),
    objective: setup ? "meet" : "gather",
    version: 1,
    state,
    position,
    setup,
    talkCounts: {},
    builtAt: {},
  };
  syncNearby(session, content);
  return session;
}
export function syncNearby(s: Session, content: ContentBundle) {
  const tags: string[] = [];
  if (distance(s.position, LOCATIONS.forge!) < 2) tags.push("workshop", "fire");
  if (
    distance(s.position, LOCATIONS.chapel!) < 2 ||
    distance(s.position, LOCATIONS.mill!) < 2
  )
    tags.push("shelter", "fire");
  for (const structure of s.state.structures)
    if (
      s.builtAt[structure.id] &&
      distance(s.position, s.builtAt[structure.id]!) < 2
    )
      tags.push(content.structures[structure.kind]!.provides);
  perform(s.state, content, { type: "near", tags });
}
export function act(s: Session, content: ContentBundle, action: Action) {
  syncNearby(s, content);
  if (action.type === "gather") {
    const n = NODES.find((n) => n.id === action.node);
    if (!n || distance(s.position, n) > 1.8)
      return { ok: false, reason: "Move closer to the resource." } as const;
  }
  const dayBefore = currentDay(s.state),
    logBefore = s.state.eventLog.length;
  const result = perform(s.state, content, action);
  if (
    result.ok &&
    s.objective === "gather" &&
    action.type === "gather" &&
    NODES.some((n) => n.id === action.node && n.def === "berry_bush")
  )
    s.objective = "eat";
  if (
    result.ok &&
    s.objective === "eat" &&
    action.type === "use" &&
    action.item === "berries"
  )
    delete s.objective;
  if (result.ok && action.type === "build")
    for (const building of s.state.structures)
      if (!s.builtAt[building.id]) s.builtAt[building.id] = { ...s.position };
  if (result.ok)
    advanceJourney(
      s,
      content,
      action,
      dayBefore,
      logBefore,
      nearbyNpcs(s, content),
    );
  return result;
}
export function nearbyNpcs(s: Session, content: ContentBundle) {
  return Object.keys(s.state.npcs).filter((id) => {
    const loc = npcLocation(s.state, content, id);
    return loc && LOCATIONS[loc] && distance(s.position, LOCATIONS[loc]!) < 2.5;
  });
}
export function saveSession(s: Session): string {
  return JSON.stringify({ ...s, state: JSON.parse(serialize(s.state)) });
}
export function loadSession(text: string, content: ContentBundle): Session {
  const s = JSON.parse(text) as Session;
  if (
    s.version !== 1 ||
    !s.position ||
    !Number.isFinite(s.position.x) ||
    !Number.isFinite(s.position.y) ||
    !walkable(s.position) ||
    !s.talkCounts ||
    !s.builtAt
  )
    throw new Error("Unsupported or damaged save");
  s.state = deserialize(JSON.stringify(s.state));
  const state = s.state;
  const invalid = () => {
    throw new Error("Damaged game state");
  };
  if (
    !SEASONS.includes(state.startSeason) ||
    !WEATHERS.includes(state.weather) ||
    !Number.isInteger(state.seed) ||
    !Number.isInteger(state.rng)
  )
    invalid();
  for (const field of [
    "structures",
    "scheduled",
    "eventLog",
    "skipped",
    "pendingDilemmas",
    "plantedClues",
  ] as const)
    if (!Array.isArray(state[field])) invalid();
  for (const field of [
    "flags",
    "modifiers",
    "eventCooldown",
    "eventRuns",
    "thresholds",
    "npcs",
    "nodes",
  ] as const)
    if (
      !state[field] ||
      typeof state[field] !== "object" ||
      Array.isArray(state[field])
    )
      invalid();
  if (
    !Number.isFinite(state.modifiers.tempOffset) ||
    !Number.isFinite(state.modifiers.hungerMult) ||
    !Array.isArray(state.player.nearby) ||
    typeof state.player.alive !== "boolean"
  )
    invalid();
  for (const id of Object.keys(content.npcs)) if (!state.npcs[id]) invalid();
  for (const [id, npc] of Object.entries(state.npcs)) {
    if (
      !content.npcs[id] ||
      npc.id !== id ||
      typeof npc.alive !== "boolean" ||
      (npc.role !== null && !content.npcs[id]!.allowedRoles.includes(npc.role))
    )
      invalid();
    if (
      npc.override &&
      (!content.locations.includes(npc.override.location) ||
        !Number.isFinite(npc.override.untilTick))
    )
      invalid();
  }
  for (const node of NODES)
    if (
      !state.nodes[node.id] ||
      !Number.isInteger(state.nodes[node.id]!.usesLeft) ||
      state.nodes[node.id]!.usesLeft > content.nodes[node.def]!.uses
    )
      invalid();
  for (const building of state.structures)
    if (!content.structures[building.kind] || !s.builtAt[building.id])
      invalid();
  for (const p of Object.values(s.builtAt))
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !walkable(p))
      invalid();
  for (const n of Object.values(s.talkCounts))
    if (!Number.isInteger(n) || n < 0) invalid();
  for (const id of Object.values(state.player.equipped))
    if (id !== null && !content.items[id]) invalid();
  for (const e of state.scheduled)
    if (!content.events[e.eventId] || !Number.isInteger(e.day) || e.day < 1)
      invalid();
  if (checkInvariants(s.state, content).length)
    throw new Error("Damaged game state");
  if (
    s.setup &&
    !validateRunBible(s.setup.bible, { content, lore: makeLore() }).ok
  )
    throw new Error("Damaged run bible");
  for (const id of Object.keys(s.state.nodes))
    if (!NODES.some((n) => n.id === id && n.def === s.state.nodes[id]!.def))
      throw new Error("Unknown resource");
  s.journey = { ...newJourney(), ...s.journey };
  s.position = safePosition(s.position);
  return s;
}
