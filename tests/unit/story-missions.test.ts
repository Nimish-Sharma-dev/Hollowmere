import {
  investigate,
  siteFor,
  decideReport,
} from "../../apps/game/src/chapters.ts";
import { LOCATIONS } from "../../apps/game/src/world.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { loadContent } from "../../packages/content/src/loader.ts";
import { prepareRun } from "../../packages/onboarding/src/onboarding.ts";
import { makeLore } from "../../packages/director/src/lore.ts";
import { personaAnswers } from "../../packages/evals/src/personas.ts";
import {
  newSession,
  loadSession,
  saveSession,
  act,
} from "../../apps/game/src/session.ts";
import {
  openingContact,
  missionText,
  missionNpc,
  shelterFor,
  witness,
  chooseMission,
  recordDeed,
  storyMission,
  maySkipNight,
} from "../../apps/game/src/missions.ts";
import { CONFIG } from "../../packages/engine/src/config.ts";
import {
  dailyErrands,
  explorationMission,
} from "../../apps/game/src/errands.ts";

test("daily quests count fresh pickups and bedside rest, persist and rotate at dawn", () => {
  const c = loadContent(
    fileURLToPath(new URL("../../packages/content/data/", import.meta.url)),
  );
  let s = newSession(c, null, 0);
  const initial = dailyErrands(s);
  assert.deepEqual(
    initial.map((q) => q.id),
    ["berries", "wood", "bed"],
  );
  s.position = { x: 15, y: 15 };
  assert.equal(act(s, c, { type: "gather", node: "bush_01" }).ok, false);
  assert.deepEqual(dailyErrands(s), initial);
  s.position = { x: 23, y: 30 };
  assert.ok(act(s, c, { type: "gather", node: "bush_01" }).ok);
  const after = dailyErrands(s);
  assert.ok(after[0]!.done >= 2);
  assert.ok(act(s, c, { type: "use", item: "berries" }).ok);
  s = loadSession(saveSession(s), c);
  assert.deepEqual(dailyErrands(s), after);
  s.interior = { id: "inn", position: { x: 5.5, y: 5.5 } };
  act(s, c, { type: "rest", ticks: 12 });
  assert.equal(dailyErrands(s)[2]!.done, 0);
  s.interior.position = { x: 3.5, y: 2.5 };
  act(s, c, { type: "rest", ticks: 12 });
  assert.equal(dailyErrands(s)[2]!.done, 1);
  s.state.tick = CONFIG.ticksPerDay;
  assert.deepEqual(
    dailyErrands(s).map((q) => [q.id, q.done]),
    [
      ["wood", 0],
      ["stone", 0],
      ["bed", 0],
    ],
  );
  assert.equal(maySkipNight(s), false);
  assert.match(explorationMission(s)!.text, /Cut firewood/);
  act(s, c, { type: "rest", ticks: 12 });
  assert.equal(maySkipNight(s), false);
  delete s.interior;
  s.position = { x: 9, y: 19 };
  while (dailyErrands(s)[0]!.done < 3)
    assert.ok(act(s, c, { type: "gather", node: "oak_01" }).ok);
  s = loadSession(saveSession(s), c);
  assert.equal(maySkipNight(s), true);
  s.state.tick = CONFIG.ticksPerDay * 2;
  assert.equal(maySkipNight(s), false);
  assert.match(explorationMission(s)!.text, /Collect stone/);
});

test("story rest requires successful mission actions, survives reload and resets at dawn", async () => {
  const c = loadContent(
    fileURLToPath(new URL("../../packages/content/data/", import.meta.url)),
  );
  const setup = await prepareRun(c, makeLore(), personaAnswers(2), 713, [], []);
  let s = newSession(c, setup);
  const lead = openingContact(setup);
  const wrong = Object.keys(c.npcs).find((id) => id !== lead)!;
  assert.match(missionText(s, c), new RegExp(c.npcs[lead]!.name));
  chooseMission(s, "accounts", wrong);
  assert.equal(storyMission(s)?.chosen, false);
  chooseMission(s, "provisions", lead);
  assert.equal(maySkipNight(s), false);
  s.position = { x: 15, y: 15 };
  assert.equal(act(s, c, { type: "gather", node: "bush_01" }).ok, false);
  assert.equal(storyMission(s)?.step, 0);
  s.position = { x: 23, y: 30 };
  assert.equal(act(s, c, { type: "gather", node: "bush_01" }).ok, true);
  assert.equal(storyMission(s)?.step, 1);
  chooseMission(s, "refuge");
  assert.equal(storyMission(s)?.path, "provisions");
  s = loadSession(saveSession(s), c);
  assert.equal(maySkipNight(s), false);
  assert.equal(act(s, c, { type: "use", item: "berries" }).ok, true);
  assert.equal(maySkipNight(s), false);
  recordDeed(s, "delivery", wrong);
  assert.equal(maySkipNight(s), false);
  recordDeed(s, "delivery", lead);
  assert.equal(maySkipNight(s), true);
  chooseMission(s, "refuge");
  s.state.tick = CONFIG.ticksPerDay;
  assert.equal(storyMission(s)?.path, "refuge");
  assert.equal(maySkipNight(s), false);
  const day2 = storyMission(s)!.chapter!;
  assert.ok(day2.previous.includes("Food reached"));
  assert.notEqual(day2.index, 14);
  s.position = { ...LOCATIONS[siteFor(s, day2.index).location]! };
  investigate(s);
  assert.equal(storyMission(s)!.step, 1);
  s = loadSession(saveSession(s), c);
  s.position = { ...LOCATIONS.meeting_hall! };
  assert.ok(decideReport(s, "entrust"));
  assert.equal(decideReport(s, "publish"), false);
  s.state.tick += CONFIG.ticksPerDay;
  const day3 = storyMission(s)!.chapter!;
  assert.equal(day3.route, "witness");
  assert.notEqual(day3.index, day2.index);
  assert.equal(s.storyHistory!.length, 2);
  const seen = new Set([day2.index]);
  for (let day = 3; day <= setup.bible.crisis.clock_days; day++) {
    s.state.tick = (day - 1) * CONFIG.ticksPerDay;
    const mission = storyMission(s)!;
    const chapter = mission.chapter!;
    assert.ok(!seen.has(chapter.index));
    seen.add(chapter.index);
    s.position = { ...LOCATIONS[siteFor(s, chapter.index).location]! };
    investigate(s);
    s.position = { ...LOCATIONS.meeting_hall! };
    assert.ok(
      decideReport(s, day % 2 ? "publish" : "entrust", mission.contact),
    );
    assert.ok(maySkipNight(s));
  }
  assert.ok(s.state.flags.story_crisis_resolved);
  assert.deepEqual(
    loadSession(saveSession(s), c).storyHistory,
    s.storyHistory?.map((row) => JSON.parse(JSON.stringify(row))),
  );
});
