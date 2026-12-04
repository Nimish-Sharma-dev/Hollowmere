import { nearbyFieldTask } from "./chapters.ts";
import { missionNpc } from "./missions.ts";
import { nearestShelter, shelterName } from "./interiors.ts";
import { nearbyResident } from "./expansion.ts";
/** What the player could act on right now. One place decides it, so the prompt, the E key and the toolbar agree. */
import type { ContentBundle } from "../../../packages/shared/src/index.ts";
import { npcLocation } from "../../../packages/engine/src/village.ts";
import type { Session } from "./session.ts";
import { nearbyNpcs } from "./session.ts";
import { LOCATIONS, NODES, distance } from "./world.ts";
import type { Point } from "./world.ts";

export type Target =
  | { kind: "field"; location: string; label: string }
  | { kind: "node"; id: string; def: string; label: string; spent: boolean }
  | { kind: "npc"; id: string; label: string }
  | { kind: "resident"; id: string; label: string }
  | { kind: "monument"; label: string }
  | { kind: "door"; id: string; label: string }
  | { kind: "wolf"; label: string };

const VERBS: Record<string, string> = {
  oak_tree: "Chop",
  berry_bush: "Pick",
  stone_outcrop: "Break",
  iron_vein: "Mine",
};
/** The tool the player swings for each resource ("none" = reaching by hand). */
export const NODE_TOOL: Record<string, "axe" | "pick" | "none"> = {
  oak_tree: "axe",
  berry_bush: "none",
  stone_outcrop: "pick",
  iron_vein: "pick",
};
/** Marker icon floated over each collectable. */
export const NODE_ICON: Record<string, string> = {
  oak_tree: "icon_wood",
  berry_bush: "icon_berries",
  stone_outcrop: "icon_stone",
  iron_vein: "icon_ore",
};

/** Where an NPC stands. People sharing a place spread out instead of stacking. */
export function npcPoints(
  s: Session,
  content: ContentBundle,
): Map<string, Point> {
  const byPlace = new Map<string, string[]>();
  for (const id of Object.keys(content.npcs)) {
    const loc = npcLocation(s.state, content, id);
    if (loc && LOCATIONS[loc])
      byPlace.set(loc, [...(byPlace.get(loc) ?? []), id]);
  }
  const out = new Map<string, Point>();
  for (const [loc, ids] of byPlace)
    ids.forEach((id, i) =>
      out.set(id, {
        x: LOCATIONS[loc]!.x * 16 + Math.round((i - (ids.length - 1) / 2) * 11),
        y: LOCATIONS[loc]!.y * 16 - 1 + (i % 2),
      }),
    );
  return out;
}

export function findTarget(
  s: Session,
  content: ContentBundle,
  skipDoor = false,
): Target | null {
  const field = nearbyFieldTask(s);
  if (field) return { kind: "field", ...field };
  if (
    s.journey.monuments.some(
      (m) =>
        LOCATIONS[m.location] &&
        distance(s.position, LOCATIONS[m.location]!) < 1.2,
    )
  )
    return { kind: "monument", label: "Read the traveller’s monument" };
  const [door, at] = nearestShelter(s);
  if (!skipDoor && distance(s.position, at) < 1.5)
    return { kind: "door", id: door, label: "Enter " + shelterName(door) };
  const lead = missionNpc(s);
  if (lead && nearbyNpcs(s, content).includes(lead))
    return {
      kind: "npc",
      id: lead,
      label: "Talk to " + content.npcs[lead]!.name,
    };
  const node = [...NODES]
    .sort((a, b) => distance(s.position, a) - distance(s.position, b))
    .find((n) => distance(s.position, n) < 1.8);
  if (node) {
    const spent = s.state.nodes[node.id]!.usesLeft <= 0;
    const name = content.nodes[node.def]!.name;
    return {
      kind: "node",
      id: node.id,
      def: node.def,
      spent,
      label: spent
        ? `${name} (spent, it will regrow)`
        : `${VERBS[node.def] ?? "Gather"} ${name.toLowerCase()}`,
    };
  }
  const npc = nearbyNpcs(s, content)[0];
  if (npc)
    return {
      kind: "npc",
      id: npc,
      label: `Talk to ${content.npcs[npc]!.name}`,
    };
  const resident = nearbyResident(s);
  if (resident)
    return {
      kind: "resident",
      id: resident.id,
      label: `Talk to ${resident.name}`,
    };
  if (distance(s.position, LOCATIONS.forest_edge!) < 3)
    return { kind: "wolf", label: "Watch the tree line" };
  return null;
}
