import { siteFor } from "../../apps/game/src/chapters.ts";
import { loadSession } from "../../apps/game/src/session.ts";
import {
  openingContact,
  storyMission,
  crisisBrief,
} from "../../apps/game/src/missions.ts";
import { npcLocation } from "../../packages/engine/src/village.ts";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import { findTarget } from "../../apps/game/src/interaction.ts";
import { LOCATIONS, NODES } from "../../apps/game/src/world.ts";
import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { loadContent } from "../../packages/content/src/loader.ts";
import { newSession, saveSession, act } from "../../apps/game/src/session.ts";
import { prepareRun } from "../../packages/onboarding/src/onboarding.ts";
import { QUESTIONS } from "../../packages/onboarding/src/questions.ts";
import { makeLore } from "../../packages/director/src/lore.ts";
import { personaAnswers } from "../../packages/evals/src/personas.ts";
import type { RecentRun } from "../../packages/director/src/fingerprint.ts";
import { profileKeyOf } from "../../packages/director/src/bible.ts";
import { addItem } from "../../packages/engine/src/inventory.ts";
import { currentDay } from "../../packages/engine/src/state.ts";
const content = loadContent(
  fileURLToPath(new URL("../../packages/content/data/", import.meta.url)),
);
test("full berry stack and fresh pickups share one usable satchel total", async ({
  page,
}) => {
  const s = newSession(content, null, 12);
  addItem(s.state.player.inventory, content.items.berries!, 20);
  s.position = { x: 23, y: 30 };
  await page.goto("/");
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(s),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.locator("#interact").click();
  await page.locator("#inventory").click();
  const berries = page.locator(".item").filter({ hasText: "Berries" });
  await expect(berries).toHaveCount(1);
  const total = Number(
    (await berries.locator("span").innerText()).match(/\d+$/)?.[0],
  );
  expect(total).toBeGreaterThan(20);
  await berries.getByRole("button", { name: "Use" }).click();
  await expect(berries.locator("span")).toHaveText(`Berries × ${total - 1}`);
});
test("title, movement, gather, satchel and exact saved continuation", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hollowmere", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Explore without the prelude" })
    .click();
  await page.getByRole("button", { name: "Got it, let's go" }).click();
  await expect(page.locator("canvas")).toBeVisible();
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(220);
  await page.keyboard.up("ArrowLeft");
  await page.locator("#interact").click();
  await expect(page.getByRole("status")).toContainText("Gathered");
  await page.locator("#inventory").click();
  await expect(page.getByRole("dialog")).toContainText("Berries");
  await expect(page.locator("#objective")).toContainText("Eat berries");
  await page
    .locator(".item")
    .filter({ hasText: "Berries" })
    .getByRole("button", { name: "Use" })
    .click();
  await expect(page.locator("#objective")).toContainText("Opening complete");
  await page.getByRole("button", { name: "Back to village" }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const before = await page.evaluate(() =>
    localStorage.getItem("hollowmere.save.v1"),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("hollowmere.save.v1")),
  ).toBe(before);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "Rest until morning" }).click();
  await expect(page.locator("#objective")).toContainText("Day 2");
  await expect(page.locator("#mission-title")).toContainText(
    "Finish any 2 village jobs (0/2)",
  );
  await expect(page.locator("#next-morning")).toBeHidden();
  await page.screenshot({
    path: `artifacts/${info.project.name}-village.png`,
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("complete all seven prelude questions and persist the instantiated opening", async ({
  page,
}, info) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1")) requests.push(r.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Begin your story" }).click();
  await page.getByRole("button", { name: "Got it, let's go" }).click();
  for (let i = 0; i < 6; i++)
    await page.locator(".choices button").first().click();
  await page
    .getByLabel("What you left behind")
    .pressSequentially("A home lost to the autumn floods.");
  await page.getByRole("button", { name: "Let the road find you" }).click();
  await expect(
    page.getByRole("button", { name: "Step into the village" }),
  ).toBeVisible();
  await page.screenshot({
    path: `artifacts/${info.project.name}-opening.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Step into the village" }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("hollowmere.save.v1")!),
  );
  expect(saved.setup.profile.backstory_seed).toContain("autumn floods");
  expect(saved.setup.bible.start.spawn_id).toBe("hurt_at_chapel");
  expect(saved.position).toEqual({ x: 34.5, y: 24.5 });
  await page.keyboard.down("ArrowDown");
  await page.waitForTimeout(300);
  await page.keyboard.up("ArrowDown");
  await page.locator("#save").click();
  const moved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("hollowmere.save.v1")!).position,
  );
  expect(moved.y).toBeGreaterThan(saved.position.y + 0.5);
  expect(requests).toEqual([]);
});
test("corrupt save recovers at title without overwriting it", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("hollowmere.save.v1", "broken"),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await expect(page.getByRole("status")).toContainText("could not be loaded");
  expect(
    await page.evaluate(() => localStorage.getItem("hollowmere.save.v1")),
  ).toBe("broken");
  await page.getByRole("button", { name: "Begin your story" }).click();
  await page.getByRole("button", { name: "Got it, let's go" }).click();
  await expect(page.getByRole("dialog")).toContainText("One loaf");
});
test("rest, pause and touch controls remain usable", async ({ page }, info) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Explore without the prelude" })
    .click();
  await page.getByRole("button", { name: "Got it, let's go" }).click();
  await page.getByRole("button", { name: "Rest", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("rest");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Paused");
  if (info.project.name === "mobile") {
    await expect(
      page.getByRole("button", { name: "Move north" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Resume", exact: true }).click();
    const box = await page
      .getByRole("button", { name: "Move west" })
      .boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.up();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const position = await page.evaluate(
      () => JSON.parse(localStorage.getItem("hollowmere.save.v1")!).position,
    );
    expect(position.x).toBeLessThan(23.5);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("craft, speak to an NPC and survive a full day without a model", async ({
  page,
}, info) => {
  const session = newSession(content, null);
  session.position = { x: 9, y: 19 };
  act(session, content, { type: "gather", node: "oak_01" });
  session.position = { x: 17, y: 30 };
  act(session, content, { type: "gather", node: "stone_01" });
  session.position = { x: 13, y: 11 };
  await page.goto("/");
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(session),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.getByRole("button", { name: "Craft", exact: true }).click();
  await page
    .locator(".item")
    .filter({ hasText: "Arrow" })
    .getByRole("button", { name: "Craft", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Crafted");
  await page.getByRole("button", { name: "Back to village" }).click();
  await page.locator("#interact").click();
  await expect(page.getByRole("dialog")).toContainText("Maren");
  const conversation = page.getByRole("dialog");
  await expect(conversation.locator(".choices button:visible")).toHaveCount(2);
  await conversation
    .getByRole("button", { name: "Ask about the forge" })
    .click();
  await expect(conversation.locator(".player-choice")).toHaveText(
    "Ask about the forge",
  );
  await expect(conversation).toContainText("workbench");
  await expect(
    conversation.getByRole("button", { name: "Ask about the forge" }),
  ).toHaveCount(0);
  await conversation.getByText("Take action", { exact: true }).click();
  await conversation.getByRole("button", { name: "Give 1 bread" }).click();
  await expect(conversation).toContainText(
    "Your bread is gratefully accepted.",
  );
  await page.getByRole("button", { name: "Leave conversation" }).click();
  for (let i = 0; i < 20; i++) {
    await page.getByRole("button", { name: "Rest", exact: true }).click();
    if (i === 15) {
      await expect(page.locator("#day")).toContainText("night");
      await page.screenshot({
        path: `artifacts/${info.project.name}-night.png`,
        fullPage: true,
      });
    }
  }
  await expect(page.locator("#day")).toContainText("Day 2");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("hollowmere.save.v1")!),
  );
  expect(saved.state.player.alive).toBe(true);
  expect(
    saved.state.player.inventory.stacks.some(
      (s: { item: string }) => s.item === "arrow",
    ),
  ).toBe(true);
});
test("real-time wolf encounter accepts movement, attack and reward flow", async ({
  page,
}) => {
  const session = newSession(content, null);
  session.position = { x: 4.2, y: 18 };
  addItem(session.state.player.inventory, content.items.sword!, 1);
  act(session, content, { type: "equip", item: "sword" });
  await page.goto("/");
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(session),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.locator("#interact").click();
  await page.getByRole("button", { name: "Face the wolf" }).click();
  await page.keyboard.down("Space");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(1400);
  await page.keyboard.up("ArrowRight");
  await page.waitForTimeout(3500);
  await page.keyboard.up("Space");
  await expect(page.getByRole("status")).toContainText("wolf falls back");
});
test("ten authored openings render with distinct spawn, weather and host combinations", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Opening gallery is captured once at desktop resolution.",
  );
  test.setTimeout(90000);
  const recents: RecentRun[] = [],
    lenses: string[] = [];
  await page.goto("/");
  for (let i = 0; i < 10; i++) {
    const setup = await prepareRun(
      content,
      makeLore(),
      personaAnswers(i),
      700 + i,
      recents,
      lenses,
    );
    const session = newSession(content, setup);
    recents.push({
      fingerprint: setup.bible.fingerprint,
      profileKey: profileKeyOf(setup.profile),
    });
    lenses.push(setup.seedDraw.lens);
    await page.evaluate(
      (save) => localStorage.setItem("hollowmere.save.v1", save),
      saveSession(session),
    );
    await page.reload();
    await page.getByRole("button", { name: "Continue saved journey" }).click();
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.screenshot({
      path: `artifacts/opening-${i + 1}.png`,
      fullPage: true,
    });
  }
});

test("viewport coverage and unobstructed responsive controls", async ({
  page,
}, info) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Explore without the prelude" })
    .click();
  await page.getByRole("button", { name: "Got it, let's go" }).click();
  const sizes =
    info.project.name === "mobile"
      ? [
          [390, 844],
          [844, 390],
        ]
      : [
          [1280, 900],
          [1920, 1080],
        ];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width: width!, height: height! });
    await expect
      .poll(async () =>
        page.locator("canvas").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.width >= innerWidth && r.height >= innerHeight;
        }),
      )
      .toBe(true);
    if (info.project.name === "mobile") {
      await expect(page.locator("#touch")).toBeVisible();
      const overlap = await page.evaluate(() => {
        const a = document.querySelector("#touch")!.getBoundingClientRect();
        const b = document.querySelector("#notice")!.getBoundingClientRect();
        return (
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top
        );
      });
      expect(overlap).toBe(false);
      const east = page.getByRole("button", { name: "Move east" });
      await east.click({ trial: true });
      await page
        .getByRole("button", { name: "Strike", exact: true })
        .click({ trial: true });
    }
    await page.locator("#craft").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.locator("#craft")).toBeHidden();
    await expect(page.locator("#toolbar")).toHaveJSProperty("inert", true);
    await page.getByRole("button", { name: "Back to village" }).click();
    await expect(page.locator("#toolbar")).toHaveJSProperty("inert", false);
    await page.screenshot({
      path: `artifacts/fixed-${info.project.name}-${width}.png`,
    });
  }
});

test("expanded village is traversable and new residents can be spoken to", async ({
  page,
}, info) => {
  const s = newSession(content, null, 42);
  s.position = { x: 46.5, y: 18.5 };
  await page.goto("/");
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(s),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(700);
  await page.keyboard.up("ArrowRight");
  await page.locator("#save").click();
  const crossed = await page.evaluate(
    () => JSON.parse(localStorage.getItem("hollowmere.save.v1")!).position,
  );
  expect(crossed.x).toBeGreaterThan(48);
  s.position = { x: 52.5, y: 29.5 };
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(s),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await expect(page.locator("#prompt")).toContainText("Nella");
  await page.locator("#interact").click();
  await expect(page.getByRole("dialog")).toContainText("Warm ovens");
  await page.getByRole("button", { name: "Where can I find food?" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "berries beside the old gate",
  );
  await page.getByRole("button", { name: "Back to village" }).click();
  await page.keyboard.down("ArrowDown");
  await page.waitForTimeout(250);
  await page.keyboard.up("ArrowDown");
  await page.locator("#save").click();
  const walked = await page.evaluate(
    () => JSON.parse(localStorage.getItem("hollowmere.save.v1")!).position,
  );
  expect(walked.y).toBeGreaterThan(30);
  await page.screenshot({
    path: `artifacts/expanded-${info.project.name}.png`,
  });
});

test("a completed journey leaves a readable Chronicle and a monument in the next village", async ({
  page,
}) => {
  const session = newSession(content, null, 71);
  session.state.player.stats.health = 0;
  session.state.player.alive = false;
  await page.goto("/");
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(session),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.getByRole("button", { name: "Read Chronicle" }).click();
  await expect(
    page.getByRole("heading", { name: "The Arrival" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.getByRole("button", { name: "Read Chronicle" }).click();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("hollowmere.legends.v1")!).length,
    ),
  ).toBe(1);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const image = await download;
  expect(image.suggestedFilename()).toBe("hollowmere-chronicle.png");
  expect([...(await readFile((await image.path())!)).subarray(0, 8)]).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);
  for (let i = 1; i < 6; i++)
    await page.getByRole("button", { name: "Next page" }).click();
  await expect(
    page.getByRole("heading", { name: "The Aftermath" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Return to title" }).click();
  await page
    .getByRole("button", { name: "Explore without the prelude" })
    .click();
  await page.getByRole("button", { name: "Got it, let's go" }).click();
  await page.locator("#journal").click();
  await expect(page.getByRole("dialog")).toContainText("Relationships");
  await page.getByRole("button", { name: "Back to village" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const next = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("hollowmere.save.v1")!),
  );
  expect(next.journey.monuments).toHaveLength(1);
  const monument = next.journey.monuments[0];
  next.position = LOCATIONS[monument.location];
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    JSON.stringify(next),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.locator("#interact").click();
  await expect(page.getByRole("dialog")).toContainText(monument.legendText);
});

test("NPC conversation uses the proxy and rejects an early clue", async ({
  page,
}) => {
  const setup = await prepareRun(
    content,
    makeLore(),
    personaAnswers(2),
    713,
    [],
    [],
  );
  const s = newSession(content, setup);
  for (const p of Object.values(LOCATIONS)) {
    s.position = { ...p };
    if (findTarget(s, content)?.kind === "npc") break;
  }
  expect(findTarget(s, content)?.kind).toBe("npc");
  await page.addInitScript(() => {
    let turns = 0;
    window.hollowmereStoryTransport = {
      async complete(id) {
        if (id !== "P4") throw new Error("offline");
        turns++;
        return {
          lines: [
            turns === 1 ? "I saw the mill wheel stop." : "A forbidden reveal.",
          ],
          mood: "calm",
          memory_candidate: null,
          trust_delta: 0,
          reveals_clue_id: turns === 1 ? null : "oily_flask",
          offers_action_id: null,
        };
      },
    };
  });
  await page.goto("/");
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(s),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.locator("#interact").click();
  await expect(page.getByRole("dialog")).toContainText(
    "I saw the mill wheel stop.",
  );
  await page.getByRole("dialog").locator(".choices button").first().click();
  await page.getByRole("button", { name: "Leave conversation" }).click();
  await page.locator("#save").click();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("hollowmere.save.v1")!),
  );
  expect(saved.journey.memory.journal.discoveredClues).toEqual([]);
  expect(
    saved.journey.quotes.map((q: { quote: string }) => q.quote),
  ).not.toContain("A forbidden reveal.");
});

test("T037: accessibility settings, input remapping, non-color HUD cues and performance budgets", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const bootStart = Date.now();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hollowmere", exact: true }),
  ).toBeVisible();
  const bootMs = Date.now() - bootStart;

  // Verify PWA manifest and icon assets are reachable
  const manifestRes = await page.request.get("/manifest.webmanifest");
  expect(manifestRes.status()).toBe(200);
  const manifestJson = await manifestRes.json();
  expect(manifestJson.name).toBe("Hollowmere");

  // Configure accessibility settings: XL text, High Contrast, Reduce Motion, and remap Interact -> F
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "XL", exact: true }).click();
  expect(
    await page.evaluate(() => document.documentElement.dataset.textSize),
  ).toBe("xlarge");
  await page
    .locator(".setting-row")
    .filter({ hasText: "High contrast" })
    .getByRole("button")
    .click();
  await page
    .locator(".setting-row")
    .filter({ hasText: "Reduce motion" })
    .getByRole("button")
    .click();
  await page.getByRole("button", { name: /Remap Interact/ }).click();
  await page.keyboard.press("KeyF");
  await expect(page.getByRole("status")).toContainText("Interact bound to F");
  await page.getByRole("button", { name: "Back", exact: true }).click();

  // Seed a save with critical health and low hunger to verify non-color HUD cues
  const session = newSession(content, null, 9);
  session.state.player.stats.health = 18;
  session.state.player.stats.hunger = 35;
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(session),
  );
  await page.reload();
  expect(
    await page.evaluate(() => ({
      textSize: document.documentElement.dataset.textSize,
      highContrast: document.documentElement.dataset.highContrast,
      reducedMotion: document.documentElement.dataset.reducedMotion,
    })),
  ).toEqual({
    textSize: "xlarge",
    highContrast: "true",
    reducedMotion: "true",
  });

  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await expect(page.locator("#hud .stat--crit")).toContainText("CRIT");
  await expect(page.locator("#hud .stat--low")).toContainText("LOW");
  await expect(page.locator("#interact kbd")).toHaveText("F");

  // Move left to berry bush, verify prompt shows remapped key F, and gather with F
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(260);
  await page.keyboard.up("ArrowLeft");
  await expect(page.locator("#prompt")).toContainText("F ·");
  await page.keyboard.press("KeyF");
  await expect(page.getByRole("status")).toContainText("Gathered");

  // Verify no horizontal overflow even at XL text size
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  // Measure frame update performance during active movement
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(1000);
  await page.keyboard.up("ArrowRight");
  const perf = await page.evaluate(() => {
    const w = window as unknown as {
      __hollowmerePerf?: {
        frames: number;
        totalMs: number;
        maxMs: number;
        lastMs: number;
      };
    };
    const p = w.__hollowmerePerf ?? {
      frames: 0,
      totalMs: 0,
      maxMs: 0,
      lastMs: 0,
    };
    return {
      ...p,
      avgMs: p.frames > 0 ? Number((p.totalMs / p.frames).toFixed(3)) : 0,
      domNodes: document.querySelectorAll("*").length,
    };
  });
  expect(bootMs).toBeLessThan(5000);
  expect(perf.frames).toBeGreaterThan(10);
  expect(perf.avgMs).toBeLessThan(12);
  expect(perf.domNodes).toBeLessThan(400);
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    `artifacts/perf-${info.project.name}.json`,
    JSON.stringify({ project: info.project.name, bootMs, ...perf }, null, 2),
  );
  expect(errors).toEqual([]);
});

test("Phase 6: 3 persona full playthroughs from title/prelude through Chronicle on desktop and phone", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  const externalRequests: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("request", (req) => {
    if (!req.url().startsWith("http://127.0.0.1")) {
      externalRequests.push(req.url());
    }
  });

  for (let pIdx = 0; pIdx < 3; pIdx++) {
    const answers = personaAnswers(pIdx);
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Hollowmere", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Begin your story" }).click();
    await page.getByRole("button", { name: "Got it, let's go" }).click();

    for (const q of QUESTIONS) {
      if (q.choices) {
        const chosen = q.choices.find((c) => c.id === answers[q.id])!;
        await page
          .locator(".choices button")
          .filter({ hasText: chosen.label })
          .first()
          .click();
      } else {
        await page
          .getByLabel("What you left behind")
          .fill(String(answers[q.id] ?? "A burned ledger."));
        await page
          .getByRole("button", { name: "Let the road find you" })
          .click();
      }
    }

    await expect(
      page.getByRole("button", { name: "Step into the village" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Step into the village" }).click();
    await expect(page.getByRole("status")).toContainText("Saved");

    // Verify Journal and daily modifier render on viewport without overflow
    await page.locator("#journal").click();
    await expect(page.getByRole("dialog")).toContainText("Crisis:");
    await page.getByRole("button", { name: "Back to village" }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    // Advance the live saved session cleanly to the final day trigger and complete ending -> Chronicle
    const rawSave = await page.evaluate(() =>
      localStorage.getItem("hollowmere.save.v1"),
    );
    expect(rawSave).toBeTruthy();
    const parsed = JSON.parse(rawSave!);
    const clockDays = parsed.setup.bible.crisis.clock_days as number;
    parsed.state.tick = (clockDays - 1) * 240 + 235;
    await page.evaluate(
      (s) => localStorage.setItem("hollowmere.save.v1", s),
      JSON.stringify(parsed),
    );
    await page.reload();
    await page.getByRole("button", { name: "Continue saved journey" }).click();
    await page.locator("#rest").click();

    await expect(
      page.getByRole("button", { name: "Read Chronicle" }),
    ).toBeVisible({ timeout: 10000 });
    await page.getByRole("button", { name: "Read Chronicle" }).click();
    await expect(page.getByRole("button", { name: "Next page" })).toBeVisible();
    await page.getByRole("button", { name: "Next page" }).click();
    await page.getByRole("button", { name: "Return to title" }).click();
  }

  expect(externalRequests).toEqual([]);
  expect(errors, `project=${info.project.name}`).toEqual([]);
});

test("Phase 6: offline fallback play, 30-day session soak stability, save size, and dist secret scan", async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  // Verify built PWA artifacts (dist/sw.js, manifest) and scan dist bundle for any key/endpoint leaks
  const distDir = fileURLToPath(
    new URL("../../apps/game/dist", import.meta.url),
  );
  const swText = await readFile(join(distDir, "sw.js"), "utf8");
  expect(swText).toContain("install");
  const assetsFiles = await readdir(join(distDir, "assets"));
  for (const file of assetsFiles) {
    if (!file.endsWith(".js")) continue;
    const bundle = await readFile(join(distDir, "assets", file), "utf8");
    expect(bundle).not.toMatch(
      /sk-ant-|sk-proj-|ANTHROPIC_API_KEY|OPENAI_API_KEY|SUPABASE_SERVICE_ROLE_KEY|api\.anthropic\.com|api\.openai\.com/,
    );
  }

  // Start a provisioned endless run. All subsequent time advances through the mounted UI.
  const session = newSession(content, null, 808);
  session.position = { ...LOCATIONS.chapel! };
  addItem(session.state.player.inventory, content.items.bread!, 60);
  await page.goto("/");
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(session),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();

  const metrics = [];
  let previousFrames = 0;
  let previousMs = 0;
  for (let day = 1; day <= 30; day++) {
    if (day > 1) {
      const hunger = await page
        .locator('meter[aria-label^="hunger"]')
        .getAttribute("value");
      if (Number(hunger) < 75) {
        await page.locator("#inventory").click();
        await page
          .locator(".item")
          .filter({ hasText: "Bread" })
          .first()
          .getByRole("button", { name: "Use" })
          .click();
        await page.getByRole("button", { name: "Back to village" }).click();
      }
      // Batch rest interactions up to one day, stopping immediately at a dilemma.
      for (let batch = 0; batch < 5; batch++) {
        await page.locator("#rest").evaluate((rest, target) => {
          for (let step = 0; step < 20; step++) {
            if (
              document
                .querySelector("#day")
                ?.textContent?.startsWith("Day " + target + " ") ||
              rest.closest("[inert]")
            )
              break;
            (rest as HTMLButtonElement).click();
          }
        }, day);
        const dilemma = page
          .getByRole("dialog")
          .filter({ hasText: "Village dilemma" });
        if (await dilemma.isVisible()) {
          await dilemma.getByRole("button").first().click();
          continue;
        }
        break;
      }
    }
    await expect(page.locator("#day")).toContainText("Day " + day + " ");
    if (![1, 15, 30].includes(day)) continue;
    await page.locator("#journal").click();
    await page.getByRole("button", { name: "Back to village" }).click();
    await page.locator("#save").click();
    await expect(page.getByRole("status")).toContainText("Saved");
    const snap = await page.evaluate(() => {
      const perf = (
        window as Window & {
          __hollowmerePerf?: { frames: number; totalMs: number };
        }
      ).__hollowmerePerf;
      if (!perf) throw new Error("Missing scene update samples");
      const save = localStorage.getItem("hollowmere.save.v1");
      if (!save) throw new Error("Missing checkpoint save");
      return {
        frames: perf.frames,
        totalMs: perf.totalMs,
        domNodes: document.querySelectorAll("*").length,
        save,
      };
    });
    const frames = snap.frames - previousFrames;
    expect(frames).toBeGreaterThan(0);
    const saved = JSON.parse(snap.save) as typeof session;
    expect(currentDay(saved.state)).toBe(day);
    expect(saved.state.player.alive).toBe(true);
    const avgUpdateMs = (snap.totalMs - previousMs) / frames;
    expect(avgUpdateMs).toBeLessThan(12);
    metrics.push({
      day,
      frames,
      avgUpdateMs,
      domNodes: snap.domNodes,
      saveBytes: Buffer.byteLength(snap.save),
    });
    previousFrames = snap.frames;
    previousMs = snap.totalMs;
  }

  // Exercise offline fallback continuity while browser network is disconnected
  await context.setOffline(true);
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await page.locator("#rest").click();
  await page.locator("#save").click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await context.setOffline(false);
  expect(metrics[2]!.domNodes).toBeLessThan(400);
  expect(metrics[2]!.domNodes - metrics[0]!.domNodes).toBeLessThan(30); // no DOM leak over 30 days
  expect(metrics[2]!.saveBytes).toBeLessThan(262144); // < 256 KB
  await mkdir("artifacts", { recursive: true });
  await writeFile(
    `artifacts/soak-30d-${info.project.name}.json`,
    JSON.stringify({ project: info.project.name, metrics }, null, 2),
  );
  expect(errors, `project=${info.project.name}`).toEqual([]);
});

test("a freezing traveller enters a cottage, sleeps, resumes indoors and walks back out", async ({
  page,
}) => {
  const s = newSession(content, null, 42);
  s.position = { x: 12.5, y: 7.5 };
  s.state.player.stats.warmth = 10;
  s.state.player.stats.energy = 0;
  await page.goto("/");
  await page.evaluate(
    (save) => localStorage.setItem("hollowmere.save.v1", save),
    saveSession(s),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await expect(page.locator("#survival-warning")).toContainText("Freezing");
  await expect(page.locator("#survival-warning")).toContainText("Exhausted");
  await page.locator("#interact").click();
  await expect(page.locator("#mission-step")).toContainText("Maren's home");
  await page.locator("#save").click();
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await expect(page.locator("#prompt")).toContainText("Leave through the door");
  async function walk(key: string, ms: number) {
    await page.keyboard.down(key);
    await page.waitForTimeout(ms);
    await page.keyboard.up(key);
  }
  await walk("ArrowLeft", 850);
  await page.keyboard.down("ArrowUp");
  await expect(page.locator("#prompt")).toContainText("Sleep in bed");
  await page.keyboard.up("ArrowUp");
  await page.locator("#interact").click();
  await page.getByRole("button", { name: "Sleep until morning" }).click();
  await expect(page.locator("#day")).toContainText("Day 2");
  await expect(page.locator("#survival-warning")).toBeHidden();
  await page.locator("#save").click();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("hollowmere.save.v1")!),
  );
  expect(saved.state.player.stats.warmth).toBeGreaterThan(40);
  expect(saved.state.player.stats.energy).toBeGreaterThan(90);
  await walk("ArrowDown", 1300);
  await page.keyboard.down("ArrowRight");
  await expect(page.locator("#prompt")).toContainText("Leave through the door");
  await page.keyboard.up("ArrowRight");
  await page.locator("#interact").click();
  await expect(page.locator("#mission-step")).not.toContainText("Maren's home");
});

test("the opening sends the traveller to their named contact and berries must reach that person", async ({
  page,
}) => {
  const setup = await prepareRun(
    content,
    makeLore(),
    personaAnswers(2),
    713,
    [],
    [],
  );
  const s = newSession(content, setup);
  const lead = openingContact(setup);
  const name = content.npcs[lead]!.name;
  const mission = storyMission(s)!;
  mission.path = "provisions";
  await page.addLocatorHandler(
    page.getByRole("dialog").filter({ hasText: "Village dilemma" }),
    async (dialog) => {
      await dialog.getByRole("button").first().click();
    },
  );
  async function resume(save: typeof s) {
    await page.evaluate(
      (v) => localStorage.setItem("hollowmere.save.v1", v),
      saveSession(save),
    );
    await page.reload();
    await page.getByText("Continue saved journey", { exact: true }).click();
  }
  async function speak() {
    await page.locator("#interact").click();
    const talk = page.getByRole("button", {
      name: "Talk to " + name,
      exact: true,
    });
    if (await talk.isVisible()) await talk.click();
  }
  await page.goto("/");
  await resume(s);
  const bearing = page.locator("#mission-bearing");
  await expect(bearing).toBeVisible();
  await expect(bearing).toContainText(name);
  await expect(page.locator("#mission-title")).toContainText(name);
  await speak();
  await page
    .getByRole("button", {
      name: "Ask about " + crisisBrief(s).issue,
      exact: true,
    })
    .click();
  await page.getByText("Leave conversation", { exact: true }).click();
  await expect(page.locator("#mission-title")).toContainText("Gather berries");
  await page.locator("#save").click();
  async function saved() {
    return loadSession(
      await page.evaluate(() => localStorage.getItem("hollowmere.save.v1")!),
      content,
    );
  }
  await expect(bearing).toContainText("Berry bush");
  const gathering = await saved();
  gathering.position = { x: 10, y: 17 };
  await resume(gathering);
  await page.locator("#interact").click();
  await expect(page.locator("#mission-title")).toContainText(
    "Bring 1 portion of berries to " + name,
  );
  await page.locator("#save").click();
  await expect(bearing).toContainText(name);
  const delivering = await saved();
  delivering.position = {
    ...LOCATIONS[npcLocation(delivering.state, content, lead)!]!,
  };
  await resume(delivering);
  await speak();
  await page
    .getByRole("button", { name: "Hand over 1 portion of berries" })
    .click();
  await page.getByText("Leave conversation", { exact: true }).click();
  await expect(page.locator("#next-morning")).toBeVisible();
  await expect(page.locator("#mission-compass")).toBeHidden();
  // Move the fixture close to dawn; both rollovers use the live rest control.
  await page.locator("#save").click();
  const late = await saved();
  late.state.tick = 239;
  await resume(late);
  await page.locator("#next-morning").click();
  await expect(page.locator("#day")).toContainText("Day 2");
  await expect(page.locator("#next-morning")).toBeHidden();
  await page.locator("#save").click();
  const second = await saved();
  const site = siteFor(second, second.dailyMission!.chapter!.index);
  second.position = { ...LOCATIONS[site.location]! };
  await resume(second);
  await page.locator("#interact").click();
  await page.getByRole("button", { name: site.task, exact: true }).click();
  await expect(page.locator("#mission-title")).toContainText("meeting hall");
  await page.locator("#save").click();
  await expect(bearing).toContainText("meeting hall");
  const report = await saved();
  report.position = { ...LOCATIONS.meeting_hall! };
  await resume(report);
  await page.locator("#interact").click();
  await page.getByRole("button", { name: "Entrust it to a witness" }).click();
  await page.locator("#save").click();
  const dusk = await saved();
  dusk.state.tick = 479;
  await resume(dusk);
  await page.locator("#next-morning").click();
  await expect(page.locator("#day")).toContainText("Day 3");
  await expect(page.locator("#next-morning")).toBeHidden();
  await page.locator("#journal").click();
  await expect(page.getByRole("dialog")).toContainText(site.result);
  await expect(page.getByRole("dialog")).toContainText("privately");
});
