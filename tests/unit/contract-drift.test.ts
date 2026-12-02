import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isId } from "../../packages/shared/src/ids.ts";
import {
  loadContent,
  lintContent,
  loadDialogueBank,
  lintDialogueBank,
  DIALOGUE_ANGLES,
} from "../../packages/content/src/index.ts";
import {
  ANGLES,
  LlmClient,
  MockProvider,
  generateChronicle,
  generateGhostLegend,
  lintLore,
  makeLore,
  processEventMemories,
  newVillageMemoryStore,
} from "../../packages/director/src/index.ts";
import { createGame } from "../../packages/engine/src/state.ts";
import { LOCATIONS, walkable } from "../../apps/game/src/world.ts";
import { transportClient } from "../../apps/game/src/transport.ts";

const root = resolve(import.meta.dirname, "../..");
const dataDir = resolve(root, "packages/content/data");

test("Phase 2: all content IDs, role slots (>=2 NPCs), secrets/clues, and compiled map reachability agree", () => {
  const content = loadContent(dataDir);
  const lore = makeLore();
  const bank = loadDialogueBank(dataDir);

  assert.deepEqual(lintContent(content), []);
  assert.deepEqual(lintDialogueBank(bank, Object.keys(content.npcs)), []);
  assert.deepEqual(lintLore(lore, content), []);
  assert.deepEqual([...DIALOGUE_ANGLES], [...ANGLES]);

  // Every ID across lore & dilemmas is lowercase snake_case
  const dilemmas = JSON.parse(
    readFileSync(resolve(dataDir, "dilemmas.json"), "utf8"),
  ) as Record<
    string,
    {
      id: string;
      involvedNpcIds: string[];
      choices: { id: string; effects: { npcTrust?: Record<string, number> } }[];
    }
  >;
  for (const [k, d] of Object.entries(dilemmas)) {
    assert.ok(isId(k) && d.id === k, `dilemma id ${k}`);
    for (const npc of d.involvedNpcIds)
      assert.ok(content.npcs[npc], `dilemma ${k} unknown NPC ${npc}`);
    for (const c of d.choices) {
      assert.ok(isId(c.id), `dilemma ${k} choice ${c.id}`);
      for (const npc of Object.keys(c.effects.npcTrust ?? {})) {
        assert.ok(
          content.npcs[npc],
          `dilemma ${k} choice ${c.id} unknown NPC ${npc}`,
        );
      }
    }
  }

  // Flood-fill walkable locations from village_gate to confirm every clue location is reachable
  const visited = new Set<string>();
  const queue = [LOCATIONS.village_gate!];
  while (queue.length) {
    const p = queue.shift()!;
    const key = `${p.x}:${p.y}`;
    if (visited.has(key) || !walkable(p)) continue;
    visited.add(key);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      queue.push({ x: p.x + dx, y: p.y + dy });
    }
  }
  for (const clue of Object.values(lore.clues)) {
    for (const loc of clue.locationIds) {
      const pt = LOCATIONS[loc];
      assert.ok(
        pt && visited.has(`${pt.x}:${pt.y}`),
        `clue ${clue.id} location ${loc} unreachable`,
      );
    }
  }

  // Prompts generated file stays synced with docs/PROMPTS.md
  execFileSync(process.execPath, [
    resolve(root, "packages/director/scripts/gen-prompts.ts"),
    "--check",
  ]);
});

test("Phase 2: production P5/P7a/P7b semantic validators reject invented IDs and dead NPCs", async () => {
  const content = loadContent(dataDir);
  const state = createGame(content, { seed: 7 });
  state.npcs.bram!.alive = false;
  const memStore = newVillageMemoryStore();

  // P5: reject dead NPC in memory or unknown secret
  const badP5Client = new LlmClient({
    provider: new MockProvider(() =>
      JSON.stringify({
        memories: [
          { npc_id: "bram", fact: "Bram spoke from beyond", valence: 0 },
        ],
        rumors: [
          {
            text: "A rumor",
            mutation: "exaggerate",
            origin_npc_id: "maren",
            spreads_to: ["tobin"],
            accuracy: 0.5,
            points_to_secret_id: "invented_secret",
          },
        ],
      }),
    ),
    model: "mock",
  });
  const p5Res = await processEventMemories(
    "test event",
    ["maren"],
    state,
    content,
    memStore,
    1,
    1,
    7,
    badP5Client,
  );
  assert.equal(p5Res.source, "fallback");

  // P7a: reject invented ending_family
  const badP7aClient = new LlmClient({
    provider: new MockProvider(() =>
      JSON.stringify({
        legend_text: "A tale",
        tags: {
          archetype: "shepherd",
          deed_type: "kindness",
          ending_family: "invented_ending",
        },
        monument_type: "statue",
      }),
    ),
    model: "mock",
  });
  const p7aRes = await generateGhostLegend(
    {
      runId: "r1",
      archetype: "shepherd",
      endingFamily: "shepherd_saved",
      deeds: [],
      savedNpcIds: [],
      abandonedNpcIds: [],
      daysSurvived: 3,
    },
    badP7aClient,
  );
  assert.equal(p7aRes.source, "fallback");

  // P7b: reject invented scene_id
  const badP7bClient = new LlmClient({
    provider: new MockProvider(() =>
      JSON.stringify({
        title: "Book",
        pages: Array.from({ length: 6 }, (_, i) => ({
          page: i + 1,
          heading: `Page ${i + 1}`,
          text: "Text",
          scene_id: "invented_scene",
        })),
        epitaph: "Gone",
        share_card: {
          headline: "H",
          archetype: "shepherd",
          ending_family: "shepherd_saved",
        },
      }),
    ),
    model: "mock",
  });
  const p7bRes = await generateChronicle(
    {
      runId: "r1",
      playerTitle: "The Shepherd",
      archetype: "shepherd",
      endingFamily: "shepherd_saved",
      keyBeats: [],
      villagerQuotes: [],
    },
    badP7bClient,
  );
  assert.equal(p7bRes.source, "fallback");

  // Client StoryTransport adapter handles rejections cleanly
  const tc = transportClient({
    async complete() {
      throw new Error("network down");
    },
  });
  assert.ok(tc);
  const res = await tc.complete("P7a", {});
  assert.equal(res.ok, false);
});
