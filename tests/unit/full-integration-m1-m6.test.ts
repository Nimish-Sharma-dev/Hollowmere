import { resolveDilemma } from "../../packages/director/src/dilemmas.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadContent } from "../../packages/content/src/loader.ts";
import { makeLore, ENDINGS } from "../../packages/director/src/lore.ts";
import { buildFallbackBible } from "../../packages/director/src/bible.ts";
import {
  newSession,
  act,
  saveSession,
  loadSession,
} from "../../apps/game/src/session.ts";
import { evaluateEnding } from "../../packages/director/src/endings.ts";
import {
  fallbackGhostLegend,
  placeGhostMonuments,
} from "../../packages/director/src/legends.ts";
import {
  fallbackChronicle,
  renderChronicleBook,
} from "../../packages/director/src/chronicle.ts";
import {
  applyDailyModifier,
  fallbackDailyModifier,
} from "../../packages/director/src/daily.ts";
import {
  newVillageMemoryStore,
  processEventMemories,
  advanceRumorsDaily,
} from "../../packages/director/src/memory.ts";

test("Full End-to-End Integration: M1 to M6", async () => {
  const content = loadContent(
    fileURLToPath(new URL("../../packages/content/data", import.meta.url)),
  );
  const lore = makeLore();

  // 1. M3 + M4: Create Run Bible & Game Session
  const { bible } = buildFallbackBible(content, lore, { seed: 101 });
  const session = newSession(content, null, 101);

  assert.ok(session.state.player.alive);
  assert.equal(session.state.tick, 0);

  // 2. M1 + M4: Engine action in game session
  const actRes = act(session, content, { type: "rest", ticks: 4 });
  assert.ok(actRes.ok);
  assert.equal(session.state.tick, 4);

  // 3. M6 (T030): Apply Daily World Modifier to Session State
  const modDef = fallbackDailyModifier("2026-11-29", []);
  applyDailyModifier(session.state, modDef);
  assert.equal(session.state.modifiers.id, modDef.modifier_id);

  // 4. M5 (T028): Record witnesses and mutate rumors
  const memStore = newVillageMemoryStore();
  const witnesses = ["pip", "tobin"];
  await processEventMemories(
    "The stranger brought medicine to the sick",
    witnesses,
    session.state,
    content,
    memStore,
    1,
    session.state.tick,
    101,
    null,
  );
  assert.ok(memStore.activeRumors.length > 0);
  advanceRumorsDaily(memStore, 102);

  // 5. M6 (T031): Ghost legend from Run A places monument in Run B
  const legend = fallbackGhostLegend({
    runId: "run_m1_m6_test",
    archetype: "scavenger",
    endingFamily: "scarred_survival",
    deeds: ["A scavenger who kept the lanterns lit"],
    savedNpcIds: ["edda", "tobin"],
    abandonedNpcIds: [],
    daysSurvived: 12,
  });
  assert.ok(legend.legendText.length > 0);
  const monumentsPlaced = placeGhostMonuments(session.state, [legend]);
  assert.ok(monumentsPlaced.length > 0);

  // 6. M6 (T032): Generate Chronicle Storybook
  const chronicle = fallbackChronicle({
    runId: "run_m1_m6_test",
    playerTitle: "The Scavenger",
    archetype: "scavenger",
    endingFamily: "scarred_survival",
    villagerQuotes: [
      {
        npcId: "maren",
        quote:
          "They gave me their bread when everyone else slammed their shutters.",
      },
    ],
    keyBeats: [],
  });
  assert.equal(chronicle.pages.length, 6);
  const asciiBook = renderChronicleBook(chronicle);
  assert.ok(asciiBook.includes("THE SCAVENGER"));

  // 7. M6 (T033): Evaluate Endings & Title Reveal
  const ending = evaluateEnding({
    bible,
    state: {
      village: session.state.village,
      player: { alive: session.state.player.alive },
      npcs: session.state.npcs,
      crisisResolved: true,
    },
    archetypeScores: {
      lone_wolf: 0.1,
      peacemaker: 0.2,
      scavenger: 0.85,
      tyrant: 0.1,
      shepherd: 0.2,
      trickster: 0.3,
    },
  });

  assert.ok(ENDINGS.includes(ending.endingFamily));
  assert.equal(ending.dominantArchetype, "scavenger");
  assert.ok(ending.titleReveal.title.length > 0);
  assert.ok(ending.titleReveal.epithet.length > 0);
});

test("a paid lifeline survives reload and cannot be collected twice", () => {
  const content = loadContent(
    fileURLToPath(new URL("../../packages/content/data", import.meta.url)),
  );
  const session = newSession(content, null, 3);
  session.state.player.stats.hunger = 4;
  session.state.player.stats.energy = 30;
  session.state.pendingDilemmas.push("cold_hearth");
  const accept = (s: typeof session) =>
    resolveDilemma(s.state, "cold_hearth", "take_watch", s.journey.tracker);
  assert.equal(accept(session).ok, true);
  assert.equal(session.state.player.stats.hunger, 28);
  assert.equal(session.state.player.stats.energy, 22);
  assert.equal(session.state.flags.owes_watch, true);
  const resumed = loadSession(saveSession(session), content);
  const before = saveSession(resumed);
  assert.equal(accept(resumed).ok, false);
  assert.equal(saveSession(resumed), before);
});
