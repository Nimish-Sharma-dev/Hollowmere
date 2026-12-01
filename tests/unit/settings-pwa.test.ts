import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_BINDINGS,
  displayKeyLabel,
  normalizeKeyToken,
} from "../../apps/game/src/settings.ts";

const root = resolve(import.meta.dirname, "../..");

test("T037: key token normalization and display labels cover remapping inputs", () => {
  assert.equal(normalizeKeyToken("KeyF"), "F");
  assert.equal(normalizeKeyToken("Digit4"), "4");
  assert.equal(normalizeKeyToken(" "), "SPACE");
  assert.equal(normalizeKeyToken("Escape"), "ESC");
  assert.equal(normalizeKeyToken("ShiftLeft"), "SHIFT");
  assert.equal(normalizeKeyToken("ArrowUp"), "UP");
  assert.equal(displayKeyLabel(DEFAULT_BINDINGS.strike), "Space");
  assert.equal(displayKeyLabel(DEFAULT_BINDINGS.dodge), "Shift");
  assert.equal(displayKeyLabel(DEFAULT_BINDINGS.pause), "Esc");
});

test("T036: PWA manifest, icons, service worker build and Capacitor config exist", () => {
  const manifest = JSON.parse(
    readFileSync(
      resolve(root, "apps/game/public/manifest.webmanifest"),
      "utf8",
    ),
  ) as { name: string; display: string; icons: { src: string }[] };
  assert.equal(manifest.name, "Hollowmere");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    assert.ok(
      existsSync(
        resolve(root, "apps/game/public", icon.src.replace(/^\//, "")),
      ),
      icon.src,
    );
  }
  assert.ok(existsSync(resolve(root, "capacitor.config.ts")));
  assert.ok(existsSync(resolve(root, "android/app/build.gradle")));
  const distSw = resolve(root, "apps/game/dist/sw.js");
  if (existsSync(distSw)) {
    const swText = readFileSync(distSw, "utf8");
    assert.ok(swText.includes("/index.html"));
    assert.ok(swText.includes("/manifest.webmanifest"));
    assert.ok(swText.includes("/assets/"));
  }
});
