import { writeFileSync, mkdirSync } from "node:fs";
import { MAP, LOCATIONS, NODES, walkable } from "../apps/game/src/world.ts";
for (const [id, p] of [
  ...Object.entries(LOCATIONS),
  ...NODES.map((n) => [n.id, n] as const),
])
  if (!walkable(p)) throw new Error(`Blocked placement ${id}`);
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/village-map.json", JSON.stringify(MAP));
console.log(
  `Map compiled: ${MAP.width} × ${MAP.height}; all locations and resources reachable tiles.`,
);
