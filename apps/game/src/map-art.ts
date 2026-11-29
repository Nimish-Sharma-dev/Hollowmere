import atlas from "../../../assets/sprites.json" with { type: "json" };
import { MAP, BUILDINGS, LOCATIONS, NODES, WIDTH, HEIGHT } from "./world.ts";

/** One deterministic pixel painter for the live canvas and the exported map. */
export type PixelRect = (
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) => void;
const p = atlas.palette;
export const COLORS = {
  grass: p[16]!,
  grassLight: p[17]!,
  grassDark: p[3]!,
  earth: p[18]!,
  earthDark: p[8]!,
  brick: p[19]!,
  mortar: p[20]!,
  roof: p[9]!,
  roofLight: p[10]!,
  roofDark: p[15]!,
  water: p[14]!,
  ripple: p[13]!,
  stone: p[21]!,
  stoneLight: p[12]!,
  leaf: p[3]!,
  leafLight: p[4]!,
  leafDark: p[2]!,
  outline: p[1]!,
  wood: p[7]!,
  gold: p[11]!,
};
export function noise(x: number, y: number, salt = 0): number {
  let n = Math.imul(x + salt * 137, 374761393) ^ Math.imul(y + 17, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}
export function paintSprite(rect: PixelRect, id: string, x: number, y: number) {
  const rows = (atlas.sprites as Record<string, string[]>)[id];
  if (!rows) throw new Error(`Unknown sprite ${id}`);
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j]!.length; i++) {
      const key = rows[j]![i]!;
      if (key !== "0") rect(x + i, y + j, 1, 1, p[parseInt(key, 16)]!);
    }
}
function disk(rect: PixelRect, x: number, y: number, r: number, color: string) {
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    rect(x - half, y + dy, half * 2 + 1, 1, color);
  }
}
function tree(rect: PixelRect, x: number, y: number, seed: number) {
  rect(x - 2, y - 7, 4, 10, COLORS.wood);
  rect(x + 1, y - 7, 1, 10, COLORS.earthDark);
  disk(rect, x, y - 16, 8, COLORS.outline);
  disk(rect, x - 1, y - 17, 7, COLORS.leaf);
  disk(rect, x - 3, y - 20, 4, COLORS.leafLight);
  disk(rect, x + 3, y - 13, 4, COLORS.leafDark);
  for (let i = 0; i < 15; i++) {
    const n = noise(seed, i),
      dx = (n % 13) - 6,
      dy = ((n >>> 7) % 12) - 6;
    if (dx * dx + dy * dy < 40)
      rect(
        x + dx,
        y - 17 + dy,
        1 + (i % 2),
        1,
        i % 3 ? COLORS.leafDark : COLORS.grassLight,
      );
  }
}
function groundPatch(
  rect: PixelRect,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  dark: string,
) {
  rect(x, y, w, h, color);
  for (let j = y; j < y + h; j += 5)
    for (let i = x; i < x + w; i += 6) {
      const n = noise(i, j);
      rect(
        i + (n % 4),
        j + ((n >>> 8) % 4),
        1,
        1,
        n % 3 ? dark : color === COLORS.stone ? COLORS.stoneLight : COLORS.wood,
      );
    }
}
function field(
  rect: PixelRect,
  x: number,
  y: number,
  w: number,
  h: number,
  crops: boolean,
) {
  groundPatch(rect, x, y, w, h, COLORS.earth, COLORS.earthDark);
  for (let j = y + 5; j < y + h - 3; j += 8) {
    rect(x + 3, j, w - 6, 1, COLORS.earthDark);
    if (crops)
      for (let i = x + 6; i < x + w - 3; i += 8) {
        rect(i, j - 3, 1, 4, COLORS.leafDark);
        rect(i - 2, j - 3, 2, 1, COLORS.grassLight);
        rect(i + 1, j - 2, 2, 1, COLORS.leafLight);
        rect(i, j - 5, 1, 2, COLORS.gold);
      }
  }
}
function building(rect: PixelRect, id: string, x: number, y: number) {
  const home = id.startsWith("home_"),
    left = x - (home ? 16 : 32),
    top = y - (home ? 32 : 48),
    w = home ? 48 : 80,
    height = home ? 32 : 48;
  rect(left + 2, top + 4, w, height - 3, COLORS.earthDark);
  rect(left, top + 11, w, height - 11, COLORS.mortar);
  // Staggered red brick courses, each with one shaded edge.
  for (let row = 0; row < (home ? 4 : 7); row++)
    for (let col = -1; col < 11; col++) {
      const bx = left + col * 8 + (row % 2 ? 4 : 0),
        by = top + 12 + row * 5;
      const lo = Math.max(left, bx),
        hi = Math.min(left + w, bx + 7);
      if (hi > lo) {
        rect(lo, by, hi - lo, 4, COLORS.brick);
        rect(lo, by + 3, hi - lo, 1, COLORS.roofDark);
      }
    }
  rect(left - 1, top, w + 2, 13, COLORS.roofDark);
  for (let row = 0; row < 3; row++) {
    rect(left - 1, top + row * 4, w + 2, 3, COLORS.roof);
    rect(left, top + row * 4, w, 1, COLORS.roofLight);
    for (let col = 0; col * 9 + (row % 2 ? 4 : 0) < w; col++)
      rect(
        left + col * 9 + (row % 2 ? 4 : 0),
        top + row * 4 + 1,
        1,
        2,
        COLORS.brick,
      );
  }
  rect(x - 6, y - 17, 13, 17, COLORS.mortar);
  rect(x - 5, y - 16, 10, 16, COLORS.wood);
  for (let i = 0; i < 3; i++)
    rect(x - 4 + i * 3, y - 15, 1, 14, COLORS.earthDark);
  rect(x + 3, y - 8, 1, 2, COLORS.gold);
  if (!id.startsWith("home_")) {
    rect(left + 10, top + 21, 10, 10, COLORS.earthDark);
    rect(left + 12, top + 23, 6, 6, COLORS.gold);
    rect(left + 14, top + 23, 1, 6, COLORS.wood);
  }
  if (id === "forge") {
    rect(left + 63, top - 6, 7, 14, COLORS.mortar);
    rect(left + 64, top - 5, 5, 3, COLORS.brick);
  }
  if (id === "chapel") {
    rect(x + 22, top - 8, 2, 11, COLORS.gold);
    rect(x + 19, top - 5, 8, 2, COLORS.gold);
  }
  if (id === "mill") {
    const cx = left + w - 1,
      cy = y - 12;
    disk(rect, cx, cy, 10, COLORS.earthDark);
    disk(rect, cx, cy, 7, COLORS.wood);
    rect(cx - 9, cy - 1, 19, 2, COLORS.earthDark);
    rect(cx - 1, cy - 9, 2, 19, COLORS.earthDark);
    disk(rect, cx, cy, 2, COLORS.gold);
  }
}
export function paintVillage(rect: PixelRect) {
  const w = WIDTH * 16,
    h = HEIGHT * 16;
  rect(0, 0, w, h, COLORS.grass);
  // Fine, restrained grass pixels reproduce the reference's tiled texture.
  for (let y = 1; y < h; y += 4)
    for (let x = 1; x < w; x += 4) {
      const n = noise(x, y);
      rect(
        x + (n % 3),
        y + ((n >>> 5) % 3),
        1,
        1,
        n % 3 === 0 ? COLORS.grassLight : COLORS.grassDark,
      );
      if (n % 17 === 0)
        rect(x + (n % 3), y + ((n >>> 5) % 3) - 1, 1, 1, COLORS.grassLight);
    }
  MAP.tiles.forEach((row, y) =>
    row.forEach((tile, x) => {
      if (tile === 1)
        groundPatch(
          rect,
          x * 16,
          y * 16,
          16,
          16,
          COLORS.earth,
          COLORS.earthDark,
        );
      if (tile === 2) {
        rect(x * 16, y * 16, 16, 16, COLORS.water);
        for (let yy = 2; yy < 16; yy += 4)
          for (let xx = 1; xx < 16; xx += 4)
            rect(
              x * 16 + xx,
              y * 16 + yy,
              noise(x + xx, y + yy) % 3 ? 2 : 1,
              1,
              COLORS.ripple,
            );
      }
    }),
  );
  // Authored surface details are walkable and do not invent gatherable resources.
  groundPatch(
    rect,
    17 * 16,
    1 * 16,
    17 * 16,
    42,
    COLORS.stone,
    COLORS.stoneLight,
  );
  groundPatch(rect, 39 * 16, 3 * 16, 40, 34, COLORS.stone, COLORS.stoneLight);
  for (let i = 0; i < 9; i++) {
    const x = 18 * 16 + i * 27,
      y = 36 + (i % 2) * 14;
    disk(rect, x, y, 4, COLORS.stoneLight);
    rect(x - 3, y + 3, 6, 1, COLORS.earthDark);
  }
  // A broken foundation in the western woods, beneath the tree line.
  for (const [x, y, width, height] of [
    [4 * 16, 4 * 16, 64, 8],
    [4 * 16, 4 * 16, 8, 48],
    [4 * 16, 7 * 16, 16, 8],
    [7 * 16, 6 * 16, 8, 24],
  ])
    groundPatch(rect, x!, y!, width!, height!, COLORS.stone, COLORS.earthDark);
  field(rect, 3 * 16, 26 * 16, 10 * 16, 6 * 16, true);
  field(rect, 37 * 16, 23 * 16, 4 * 16, 8 * 16, false);
  field(rect, 37 * 16, 14 * 16, 4 * 16, 4 * 16, true);
  // Eastern kitchen gardens and southern orchard retain wide, walkable lanes.
  field(rect, 54 * 16, 37 * 16, 14 * 16, 7 * 16, true);
  field(rect, 52 * 16, 49 * 16, 19 * 16, 6 * 16, false);
  for (let y = 38; y <= 54; y += 8)
    for (let x = 6; x <= 10; x += 4) tree(rect, x * 16, y * 16, x + y);
  for (let x = 55; x <= 68; x += 6) {
    const xx = x * 16,
      yy = 23 * 16;
    rect(xx - 12, yy - 10, 24, 4, COLORS.roof);
    rect(xx - 12, yy - 6, 2, 14, COLORS.wood);
    rect(xx + 10, yy - 6, 2, 14, COLORS.wood);
    rect(xx - 12, yy + 4, 24, 5, COLORS.wood);
    for (let i = 0; i < 5; i++)
      disk(rect, xx - 8 + i * 4, yy + 2, 2, COLORS.gold);
  }
  // Small greens, fences and lamps give the new streets landmarks.
  for (const [x, y] of [
    [51, 6],
    [58, 6],
    [66, 6],
    [74, 9],
    [75, 23],
    [75, 38],
    [44, 40],
    [44, 54],
    [19, 49],
    [29, 49],
    [60, 57],
  ])
    tree(rect, x! * 16, y! * 16, x! * 59 + y!);
  for (const [x, y] of [
    [48, 19],
    [48, 35],
    [24, 36],
    [24, 47],
    [72, 20],
  ]) {
    rect(x! * 16, y! * 16 - 15, 2, 15, COLORS.wood);
    rect(x! * 16 - 2, y! * 16 - 18, 6, 5, COLORS.gold);
  }
  for (const [id, point] of BUILDINGS)
    building(rect, id, point.x * 16, point.y * 16);
  const well = LOCATIONS.well!;
  rect(well.x * 16 - 5, well.y * 16 - 4, 11, 7, COLORS.stoneLight);
  rect(well.x * 16 - 3, well.y * 16 - 3, 7, 4, COLORS.water);
  rect(well.x * 16 - 6, well.y * 16 - 13, 2, 13, COLORS.wood);
  rect(well.x * 16 + 5, well.y * 16 - 13, 2, 13, COLORS.wood);
  rect(well.x * 16 - 7, well.y * 16 - 14, 15, 3, COLORS.roof);
  // Forest perimeter roots stay in the existing impassable outer boundary.
  for (let x = 0; x < w + 16; x += 14) {
    tree(rect, x, 12, x);
    tree(rect, x + 7, 24, x + 100);
    tree(rect, x, h - 2, x + 200);
    tree(rect, x + 6, h - 13, x + 300);
  }
  for (let y = 35; y < h - 24; y += 14) {
    tree(rect, 5, y, y);
    tree(rect, w - 5, y, y + 400);
  }
  const trees = [
    [3, 11],
    [4, 14],
    [6, 9],
    [7, 12],
    [3, 19],
    [4, 21],
    [11, 13],
    [16, 13],
    [18, 20],
    [20, 23],
    [15, 28],
    [15, 32],
    [29, 32],
    [32, 32],
    [40, 20],
    [40, 7],
    [29, 13],
    [31, 16],
    [9, 9],
    [2, 30],
    [43, 24],
    [44, 28],
    [45, 20],
  ];
  for (const [x, y] of trees) {
    const point = { x: x!, y: y! };
    if (NODES.some((n) => Math.hypot(n.x - point.x, n.y - point.y) < 1.4))
      continue;
    tree(rect, point.x * 16, point.y * 16, point.x * 53 + point.y);
  }
  paintSprite(rect, "fire", 24 * 16 - 8, 33 * 16 - 8);
}
export function paintResources(rect: PixelRect) {
  for (const n of NODES)
    paintSprite(
      rect,
      n.def === "iron_vein" ? "stone_outcrop" : n.def,
      n.x * 16 - 8,
      n.y * 16 - 13,
    );
}
