import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { walkable, MAP } from "../../apps/game/src/world.ts";

test("restyling does not invalidate a previously walkable saved position", () => {
  const before = JSON.parse(
    readFileSync(
      new URL("../fixtures/village-before-restyle.json", import.meta.url),
      "utf8",
    ),
  ) as { width: number; height: number; tiles: number[][] };
  assert.equal(MAP.width, before.width);
  assert.equal(MAP.height, before.height);
  for (let y = 0; y < before.height; y++)
    for (let x = 0; x < before.width; x++) {
      if (before.tiles[y]![x] === 0 || before.tiles[y]![x] === 1)
        assert.ok(
          walkable({ x, y }),
          `Previously walkable save tile ${x},${y} is now blocked`,
        );
    }
});
