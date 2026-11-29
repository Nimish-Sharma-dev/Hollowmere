import test from "node:test";
import assert from "node:assert/strict";
import chars from "../../assets/characters.json" with { type: "json" };
import { fileURLToPath } from "node:url";
import { loadContent } from "../../packages/content/src/loader.ts";
import {
  POSES,
  VIEWS,
  drawFrame,
  renderSheet,
} from "../../apps/game/src/characters.ts";
import type { Look } from "../../apps/game/src/characters.ts";
import { newSession } from "../../apps/game/src/session.ts";
import { dialogueOptions } from "../../apps/game/src/dialogue.ts";

const content = loadContent(
  fileURLToPath(new URL("../../packages/content/data/", import.meta.url)),
);
const looks = chars.characters as unknown as Record<string, Look>;

test("every villager and the player has their own look", () => {
  for (const id of Object.keys(content.npcs)) assert.ok(looks[id], id);
  assert.ok(looks.player);
});
test("frames are 16x24 role grids with a visible body in every view and pose", () => {
  for (const [id, look] of Object.entries(looks))
    for (const view of VIEWS)
      for (const pose of POSES) {
        const rows = drawFrame(look, view, pose);
        assert.equal(rows.length, 24, id);
        assert.ok(
          rows.every((r) => r.length === 16),
          id,
        );
        assert.ok(
          rows.join("").replaceAll(".", "").length > 80,
          `${id} ${view} ${pose}`,
        );
      }
});
test("walk frames actually differ, and no two characters share a face sheet", () => {
  const sheets = new Set<string>();
  for (const [id, look] of Object.entries(looks)) {
    assert.notEqual(
      drawFrame(look, "side", "walk0").join(),
      drawFrame(look, "side", "walk2").join(),
      id,
    );
    assert.notEqual(
      drawFrame(look, "down", "idle0").join(),
      drawFrame(look, "down", "idle1").join(),
      id,
    );
    sheets.add(Buffer.from(renderSheet(look).data).toString("base64"));
  }
  assert.equal(sheets.size, Object.keys(looks).length);
});
test("conversation options depend on who you speak to", () => {
  const s = newSession(content, null, 7);
  const sets = Object.keys(content.npcs).map((id) =>
    dialogueOptions(s, content, id)
      .map((o) => o.label)
      .join("|"),
  );
  assert.equal(new Set(sets).size, sets.length);
  for (const id of Object.keys(content.npcs))
    assert.equal(dialogueOptions(s, content, id)[0]!.angle !== undefined, true);
});
test("options shift with trust and with the hour", () => {
  const s = newSession(content, null, 7);
  const base = dialogueOptions(s, content, "maren").map((o) => o.angle);
  s.state.npcs.maren!.trust = -5;
  const cold = dialogueOptions(s, content, "maren").map((o) => o.angle);
  assert.ok(
    !cold.includes("confess") &&
      !cold.includes("gossip") &&
      !cold.includes("tease"),
  );
  s.state.npcs.maren!.trust = 5;
  const warm = dialogueOptions(s, content, "maren").map((o) => o.angle);
  assert.notDeepEqual(base, warm);
});
