import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { WIDTH, HEIGHT, LOCATIONS, BUILDINGS } from "../apps/game/src/world.ts";
import { RESIDENTS } from "../apps/game/src/expansion.ts";
import {
  paintVillage,
  paintResources,
  paintSprite,
} from "../apps/game/src/map-art.ts";
const parts: string[] = [];
const rect = (x: number, y: number, w: number, h: number, color: string) =>
  parts.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`,
  );
paintVillage(rect);
paintResources(rect);
const storyCast = JSON.parse(
  readFileSync("packages/content/data/npcs.json", "utf8"),
) as Record<string, { work: string }>;
Object.values(storyCast).forEach((r, i) => {
  const p = LOCATIONS[r.work];
  if (p) paintSprite(rect, "npc", p.x * 16 - 8 + (i % 3) * 5, p.y * 16 - 16);
});
for (const r of RESIDENTS)
  paintSprite(rect, "npc", r.work.x * 16 - 8, r.work.y * 16 - 16);
paintSprite(
  rect,
  "player",
  LOCATIONS.village_gate!.x * 16 - 8,
  LOCATIONS.village_gate!.y * 16 - 8,
);
const w = WIDTH * 16,
  h = HEIGHT * 16;
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`;
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/village-style.svg", svg(parts.join("")));
for (const [id, p] of BUILDINGS) {
  const name = id.replaceAll("_", " ");
  parts.push(
    `<text x="${p.x * 16}" y="${p.y * 16 + 13}" text-anchor="middle" font-family="monospace" font-size="8" fill="#fff4d0" stroke="#142d32" stroke-width="2" paint-order="stroke">${name}</text>`,
  );
}
parts.push(
  `<text x="550" y="650" font-family="monospace" font-size="12" fill="#fff4d0">SOUTH COTTAGES</text>`,
);
writeFileSync("artifacts/village-map.svg", svg(parts.join("")));
console.log(
  `Map previews: ${WIDTH} x ${HEIGHT} tiles, ${BUILDINGS.length} buildings, ${RESIDENTS.length} new residents.`,
);
