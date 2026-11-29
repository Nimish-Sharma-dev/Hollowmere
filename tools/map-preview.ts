import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LOCATIONS } from "../apps/game/src/world.ts";
import {
  paintVillage,
  paintResources,
  paintSprite,
} from "../apps/game/src/map-art.ts";
const atlas = JSON.parse(readFileSync("assets/sprites.json", "utf8")) as {
  palette: string[];
  sprites: Record<string, string[]>;
};
const parts: string[] = [];
const rect = (x: number, y: number, w: number, h: number, color: string) =>
  parts.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`,
  );
const text = (
  x: number,
  y: number,
  value: string,
  size = 12,
  color = "#d8c79a",
) =>
  parts.push(
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}">${value}</text>`,
  );
const sprite = (id: string, x: number, y: number) => {
  atlas.sprites[id]!.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c !== "0") rect(x + i, y + j, 1, 1, atlas.palette[parseInt(c, 16)]!);
    }),
  );
};
parts.push(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1136" height="784" viewBox="0 0 1136 784"><g font-family="Consolas, monospace">',
);
rect(0, 0, 1136, 784, "#101f23");
text(28, 40, "HOLLOWMERE", 25, "#f5d88b");
text(28, 65, "CURRENT PLAYABLE VILLAGE MAP / M2 + M4", 12, "#a4ae75");
text(28, 87, "48 × 36 tiles · 16 px grid · North is up", 11, "#a4ae75");
parts.push('<g transform="translate(28 110)" shape-rendering="crispEdges">');
paintVillage(rect);
paintResources(rect);
const arrivals = ["forest_edge", "village_gate", "chapel", "mill"];
for (const id of arrivals) {
  const p = LOCATIONS[id]!;
  parts.push(
    `<circle cx="${p.x * 16}" cy="${p.y * 16}" r="14" fill="none" stroke="#f5d88b" stroke-width="2"/>`,
  );
}
Object.entries(LOCATIONS).forEach(([, p], i) => {
  const x = p.x * 16 + 11,
    y = p.y * 16 + 10;
  rect(x - 2, y - 11, 19, 14, "#142d32");
  text(x, y, String(i + 1).padStart(2, "0"), 10, "#f5d88b");
});
text(690, 201, "WATER", 11, "#b2c7c2");
text(34, 72, "N ↑", 14, "#f5d88b");
text(290, 551, "ROAD INTO HOLLOWMERE", 10, "#d8c79a");
parts.push("</g>");
text(824, 131, "PLACES & HOMES", 14, "#f5d88b");
const names = [
  "Forge / workshop",
  "Mill / shelter",
  "Chapel / shelter",
  "Watchtower",
  "Meeting hall",
  "Farm location",
  "Forest edge",
  "Village gate",
  "Well",
  "Maren’s home",
  "Tobin’s home",
  "Edda’s home",
  "Voss’s home",
  "Pip’s home",
  "Wren’s home",
  "Alder’s home",
];
names.forEach((name, i) =>
  text(824, 160 + i * 24, `${String(i + 1).padStart(2, "0")}  ${name}`, 12),
);
text(824, 568, "ARRIVAL POINTS", 14, "#f5d88b");
text(824, 593, "Gold rings: forest, gate,", 12);
text(824, 612, "chapel and mill.", 12);
text(824, 650, "WOLF ENCOUNTER", 14, "#f5d88b");
text(824, 675, "Just west of forest edge.", 12);
text(28, 717, "RESOURCES", 12, "#f5d88b");
sprite("oak_tree", 135, 700);
text(158, 714, "3 oaks");
sprite("berry_bush", 265, 700);
text(287, 714, "3 berry bushes");
sprite("stone_outcrop", 450, 700);
text(473, 714, "2 stone outcrops + 1 iron vein");
text(
  28,
  754,
  "Generated from the current map data; a layout overview, not a final-art concept.",
  11,
  "#a4ae75",
);
parts.push("</g></svg>");
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/village-map.svg", parts.join("\n"));
console.log("Map preview: artifacts/village-map.svg");

const raw: string[] = [];
const rawRect = (x: number, y: number, w: number, h: number, color: string) =>
  raw.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`,
  );
paintVillage(rawRect);
paintResources(rawRect);
const cast = JSON.parse(
  readFileSync("packages/content/data/npcs.json", "utf8"),
) as Record<string, { work: string }>;
Object.values(cast).forEach((npc, i) => {
  const at = LOCATIONS[npc.work];
  if (at)
    paintSprite(rawRect, "npc", at.x * 16 + (i % 3) * 7 - 15, at.y * 16 - 17);
});
paintSprite(
  rawRect,
  "player",
  LOCATIONS.village_gate!.x * 16 - 8,
  LOCATIONS.village_gate!.y * 16 - 8,
);
writeFileSync(
  "artifacts/village-style.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1152" viewBox="0 0 768 576" shape-rendering="crispEdges">${raw.join("")}</svg>`,
);
