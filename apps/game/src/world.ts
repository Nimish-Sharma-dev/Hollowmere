import { NEW_BUILDINGS } from "./expansion.ts";
export interface Point {
  x: number;
  y: number;
}
export const TILE = 16,
  WIDTH = 80,
  HEIGHT = 60;
export const LOCATIONS: Record<string, Point> = {
  forge: { x: 13, y: 11 },
  mill: { x: 36, y: 10 },
  chapel: { x: 34, y: 24 },
  watchtower: { x: 24, y: 29 },
  meeting_hall: { x: 23, y: 10 },
  farm: { x: 37, y: 17 },
  forest_edge: { x: 7, y: 18 },
  village_gate: { x: 24, y: 31 },
  well: { x: 24, y: 18 },
  home_maren: { x: 12, y: 7 },
  home_tobin: { x: 36, y: 6 },
  home_edda: { x: 34, y: 28 },
  home_voss: { x: 28, y: 28 },
  home_pip: { x: 17, y: 25 },
  home_wren: { x: 8, y: 23 },
  home_alder: { x: 23, y: 6 },
};
export const NODES = [
  { id: "oak_01", def: "oak_tree", x: 9, y: 19 },
  { id: "oak_02", def: "oak_tree", x: 8, y: 14 },
  { id: "oak_03", def: "oak_tree", x: 5, y: 23 },
  { id: "bush_01", def: "berry_bush", x: 23, y: 30 },
  { id: "bush_02", def: "berry_bush", x: 10, y: 17 },
  { id: "bush_03", def: "berry_bush", x: 31, y: 25 },
  { id: "stone_01", def: "stone_outcrop", x: 17, y: 30 },
  { id: "stone_02", def: "stone_outcrop", x: 14, y: 21 },
  { id: "iron_01", def: "iron_vein", x: 10, y: 10 },
];
export const BUILDINGS = Object.entries({
  ...LOCATIONS,
  ...NEW_BUILDINGS,
}).filter(
  ([id]) => !["well", "village_gate", "forest_edge", "farm"].includes(id),
);
export function villageSource(): string[] {
  const grid: string[][] = Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) =>
      x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1
        ? "#"
        : x > 41 && x < 47 && y >= 8 && y <= 16
          ? "~"
          : ".",
    ),
  );
  for (let y = 1; y < HEIGHT - 1; y++)
    for (let x = 1; x < 42; x++)
      if (
        (x === 24 && y >= 10 && y <= 33) ||
        (y === 18 && x >= 6 && x <= 40) ||
        (y === 30 && x >= 17 && x <= 26)
      )
        grid[y]![x] = "=";
  // Narrow footpaths connect each authored door to the village's east-west lane.
  for (const [id, p] of BUILDINGS) {
    if (id.startsWith("home_")) continue;
    const end = p.y < 18 ? 18 : 30;
    for (let y = Math.min(p.y, end); y <= Math.max(p.y, end); y++)
      grid[y]![p.x] = "=";
  }
  // New roads open the former east/south boundary without moving the old town.
  const road = (x1: number, y1: number, x2: number, y2: number) => {
    for (let y = y1; y <= y2; y++)
      for (let x = x1; x <= x2; x++) grid[y]![x] = "=";
  };
  road(24, 18, 73, 18);
  road(48, 18, 49, 54);
  road(24, 31, 24, 55);
  road(10, 34, 72, 35);
  road(50, 12, 73, 12);
  road(50, 20, 73, 20);
  road(72, 12, 72, 35);
  road(50, 25, 72, 25);
  road(10, 44, 32, 44);
  road(10, 46, 70, 47);
  road(10, 53, 45, 53);
  for (const [id, p] of Object.entries(NEW_BUILDINGS)) {
    const lane =
      p.x >= 50
        ? p.y < 12
          ? 12
          : p.y < 20
            ? 20
            : 34
        : p.y < 40
          ? 40
          : p.y < 46
            ? 46
            : 53;
    road(p.x, p.y, p.x, lane);
    if (id === "storehouse") road(20, 40, 24, 40);
  }
  for (const [id, p] of BUILDINGS) {
    const home = id.startsWith("home_");
    for (let y = p.y - (home ? 2 : 3); y < p.y; y++)
      for (let x = p.x - (home ? 1 : 2); x <= p.x + (home ? 1 : 2); x++)
        grid[y]![x] = "#";
  }
  return grid.map((r) => r.join(""));
}
export function compileMap(rows: string[]) {
  if (
    !rows.length ||
    rows.some((r) => r.length !== rows[0]!.length || /[^.#~=]/.test(r))
  )
    throw new Error("Invalid map grid");
  return {
    width: rows[0]!.length,
    height: rows.length,
    tiles: rows.map((r) => [...r].map((c) => ".=~#".indexOf(c))),
  };
}
export const MAP = compileMap(villageSource());
export function walkable(p: Point): boolean {
  const t = MAP.tiles[Math.floor(p.y)]?.[Math.floor(p.x)];
  return t === 0 || t === 1;
}
/** Collision checks include the player's whole footprint, not only its tile. */
export function canStand(p: Point): boolean {
  return [-0.2, 0.2].every((a) =>
    [-0.2, 0.2].every((b) => walkable({ x: p.x + a, y: p.y + b })),
  );
}
/** Older saves and door coordinates can straddle a wall. Stay on the same tile. */
export function safePosition(p: Point): Point {
  if (canStand(p) || !walkable(p)) return { ...p };
  return { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 };
}
export function move(p: Point, dx: number, dy: number): Point {
  const next = { ...p };
  if (canStand({ x: p.x + dx, y: p.y })) next.x += dx;
  if (canStand({ x: next.x, y: p.y + dy })) next.y += dy;
  return next;
}
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
