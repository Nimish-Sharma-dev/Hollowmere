// Captures the 5 release store screenshots from the running Vite build using Playwright.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { loadContent } from "../packages/content/src/loader.ts";
import { newSession, saveSession } from "../apps/game/src/session.ts";
import { LOCATIONS } from "../apps/game/src/world.ts";

const outDir = resolve("docs/release/screenshots");
mkdirSync(outDir, { recursive: true });
const content = loadContent(resolve("packages/content/data"));

const vite = spawn(
  process.platform === "win32" ? "cmd.exe" : "pnpm",
  process.platform === "win32" ? ["/c", "pnpm dev"] : ["dev"],
  {
    stdio: "ignore",
    env: { ...process.env, NO_PROXY: "127.0.0.1,localhost" },
  },
);

async function waitForServer(url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* waiting */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Timed out waiting for Vite dev server");
}

try {
  await waitForServer("http://127.0.0.1:5173/");
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "msedge",
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();

  // 1. Campfire title
  await page.goto("http://127.0.0.1:5173/");
  await page.waitForSelector("canvas");
  await page.waitForTimeout(400);
  await page.screenshot({ path: resolve(outDir, "01-campfire-title.png") });

  // 2. Daylight village
  const daySession = newSession(content, null, 42);
  await page.evaluate(
    (s) => localStorage.setItem("hollowmere.save.v1", s),
    saveSession(daySession),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: resolve(outDir, "02-daylight-village.png") });

  // 3. Villager dialogue
  const talkSession = newSession(content, null, 42);
  talkSession.position = { x: 13, y: 11 };
  await page.evaluate(
    (s) => localStorage.setItem("hollowmere.save.v1", s),
    saveSession(talkSession),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.locator("#interact").click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: resolve(outDir, "03-villager-dialogue.png") });

  // 4. Night & wolf encounter at forest edge
  const nightSession = newSession(content, null, 42);
  nightSession.state.tick = 200; // night
  nightSession.position = { ...LOCATIONS.forest_edge! };
  await page.evaluate(
    (s) => localStorage.setItem("hollowmere.save.v1", s),
    saveSession(nightSession),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: resolve(outDir, "04-night-wolf-encounter.png"),
  });

  // 5. Chronicle ending storybook
  const endSession = newSession(content, null, 71);
  endSession.state.player.stats.health = 0;
  endSession.state.player.alive = false;
  await page.evaluate(
    (s) => localStorage.setItem("hollowmere.save.v1", s),
    saveSession(endSession),
  );
  await page.reload();
  await page.getByRole("button", { name: "Continue saved journey" }).click();
  await page.getByRole("button", { name: "Read Chronicle" }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(outDir, "05-chronicle-ending.png") });

  await browser.close();
  console.log("Captured 5 store screenshots in docs/release/screenshots/");
} finally {
  vite.kill();
}
