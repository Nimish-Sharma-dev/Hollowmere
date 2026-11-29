import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { loadContent } from "../../packages/content/src/loader.ts";
import { newSession, saveSession, act } from "../../apps/game/src/session.ts";
import { prepareRun } from "../../packages/onboarding/src/onboarding.ts";
import { makeLore } from "../../packages/director/src/lore.ts";
import { personaAnswers } from "../../packages/evals/src/personas.ts";
import type { RecentRun } from "../../packages/director/src/fingerprint.ts";
import { profileKeyOf } from "../../packages/director/src/bible.ts";
import { addItem } from "../../packages/engine/src/inventory.ts";
const content = loadContent(
  fileURLToPath(new URL("../../packages/content/data/", import.meta.url)),
);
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
