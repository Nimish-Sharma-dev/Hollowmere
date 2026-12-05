import { explorationMission } from "./errands.ts";
import type { ContentBundle } from "../../../packages/shared/src/index.ts";
import { npcPoints } from "./interaction.ts";
import { fieldTask } from "./chapters.ts";
import { floorPlan, shelterDoors, shelterName } from "./interiors.ts";
import { missionNpc, shelterFor, storyMission } from "./missions.ts";
import type { Session } from "./session.ts";
import { distance, LOCATIONS, NODES, type Point } from "./world.ts";

interface Destination {
  point: Point;
  label: string;
  reach: number;
}

function resource(
  s: Session,
  def: string,
  label: string,
): Destination | undefined {
  let best: Point | undefined;
  for (const node of NODES) {
    if (node.def !== def || s.state.nodes[node.id]!.usesLeft <= 0) continue;
    if (!best || distance(s.position, node) < distance(s.position, best))
      best = node;
  }
  if (best) return { point: best, label, reach: 1.8 };
}

export function missionDestination(
  s: Session,
  content: ContentBundle,
): Destination | undefined {
  const mission = storyMission(s);
  const exploration = explorationMission(s);
  const job = exploration?.next;
  if (
    mission?.step === 2 ||
    (!mission && !job && (exploration || s.objective !== "gather"))
  )
    return;
  if (
    mission?.chosen &&
    !mission.chapter &&
    mission.path === "accounts" &&
    mission.step === 1
  )
    return;
  const shelter =
    mission?.chosen && !mission.chapter && mission.path === "refuge"
      ? shelterFor(mission)
      : undefined;
  if (s.interior) {
    const useBed = s.interior.id === shelter && mission?.step === 1;
    const tile = useBed ? "B" : "D";
    let nearest: Point | undefined;
    for (const [y, row] of floorPlan(s.interior.id).entries()) {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== tile) continue;
        const p = { x: x + 0.5, y: y + 0.5 };
        if (
          !nearest ||
          distance(p, s.interior.position) <
            distance(nearest, s.interior.position)
        )
          nearest = p;
      }
    }
    if (nearest)
      return {
        point: nearest,
        label: useBed ? "Bed" : "Exit to village",
        reach: 1.6,
      };
    return;
  }
  if (!mission) {
    if (job?.id === "wood") return resource(s, "oak_tree", "Oak tree");
    if (job?.id === "stone")
      return resource(s, "stone_outcrop", "Stone outcrop");
    return resource(s, "berry_bush", "Berry bush");
  }
  const field = fieldTask(s);
  if (field)
    return {
      point: LOCATIONS[field.location]!,
      label: field.location.replaceAll("_", " "),
      reach: 1.8,
    };
  const npc = missionNpc(s);
  if (npc) {
    const point = npcPoints(s, content).get(npc);
    if (point)
      return {
        point: { x: point.x / 16, y: point.y / 16 },
        label: content.npcs[npc]!.name,
        reach: 2.5,
      };
  }
  if (shelter) {
    const door = shelterDoors(s).find(([id]) => id === shelter);
    if (door)
      return { point: door[1], label: shelterName(shelter), reach: 1.5 };
  }
  if (!mission.chapter && mission.chosen && mission.step === 0) {
    if (mission.path === "provisions")
      return resource(s, "berry_bush", "Berry bush");
    if (mission.path === "firewood") {
      if (
        !s.state.player.inventory.stacks.some(
          (stack) => content.items[stack.item]?.tool?.type === "axe",
        )
      )
        return {
          point: LOCATIONS.forge!,
          label: "Forge · collect an axe",
          reach: 2,
        };
      return resource(s, "oak_tree", "Oak tree");
    }
  }
}
export function missionBearing(origin: Point, target: Destination) {
  const dx = target.point.x - origin.x,
    dy = target.point.y - origin.y;
  const degrees =
    (Math.round((Math.atan2(dx, -dy) * 180) / Math.PI) + 360) % 360;
  const nearby = Math.hypot(dx, dy) < target.reach;
  const direction = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
    Math.round(degrees / 45) % 8
  ];
  return {
    degrees,
    caption: (nearby ? "Nearby" : direction) + " · " + target.label,
    atTarget: Math.hypot(dx, dy) < 0.1,
  };
}
