import type { Session } from "./session.ts";
import { BUILDINGS, distance } from "./world.ts";
import type { Point } from "./world.ts";

const shelters = BUILDINGS.filter(
  ([id]) => id.startsWith("home_") || ["inn", "chapel", "mill"].includes(id),
);
export function shelterName(id: string) {
  if (id.startsWith("shelter_")) return "Your shelter";
  const name = id.replace("home_", "");
  return (
    name.charAt(0).toUpperCase() +
    name.slice(1) +
    (id.startsWith("home_") ? "'s home" : "")
  );
}
export function shelterDoors(s: Session): [string, Point][] {
  const built = s.state.structures.filter((b) => b.kind === "shelter");
  if (!built.length) return shelters;
  return [
    ...shelters,
    ...built.map((b): [string, Point] => [b.id, s.builtAt[b.id]!]),
  ];
}
export function nearestShelter(s: Session) {
  return shelterDoors(s).reduce((best, door) =>
    distance(s.position, door[1]) < distance(s.position, best[1]) ? door : best,
  );
}
// Tiles drive both collision and rendering. B = bed, H = hearth, T = table, D = threshold.
const cottage = [
  "###########",
  "#BB.....HH#",
  "#BB.......#",
  "#......TT.#",
  "#.........#",
  "#.........#",
  "#####D#####",
];
const lodging = [
  "###########",
  "#BB..HH.BB#",
  "#BB.....BB#",
  "#.........#",
  "#.TT......#",
  "#.........#",
  "#####D#####",
];
export function floorPlan(id: string) {
  return id.startsWith("home_") || id.startsWith("shelter_")
    ? cottage
    : lodging;
}
export function roomWalkable(id: string, p: Point) {
  return [-0.17, 0.17].every((dx) =>
    [-0.14, 0.14].every((dy) => {
      const tile = floorPlan(id)[Math.floor(p.y + dy)]?.[Math.floor(p.x + dx)];
      return tile === "." || tile === "D";
    }),
  );
}
export function roomFeature(id: string, p: Point): string | undefined {
  const plan = floorPlan(id);
  let best = 1.6;
  let feature: string | undefined;
  plan.forEach((row, y) =>
    [...row].forEach((tile, x) => {
      if (!"BHD".includes(tile)) return;
      const d = distance(p, { x: x + 0.5, y: y + 0.5 });
      if (d < best) {
        best = d;
        feature = tile;
      }
    }),
  );
  return feature;
}
