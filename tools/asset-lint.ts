import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../assets");
const manifest = JSON.parse(
  readFileSync(resolve(root, "manifest.json"), "utf8"),
);
for (const file of readdirSync(root))
  if (
    file !== "manifest.json" &&
    !manifest.assets.some((a: { file: string }) => a.file === file)
  )
    throw new Error(`Unlisted asset: ${file}`);
for (const asset of manifest.assets) {
  if (!asset.source || !asset.license) throw new Error("Missing provenance");
  const data = JSON.parse(readFileSync(resolve(root, asset.file), "utf8"));
  if (asset.kind === "pixel_atlas") {
    if (data.width !== 16 || data.height !== 16) throw new Error("Tile size");
    for (const rows of Object.values(data.sprites) as string[][])
      if (
        rows.length !== 16 ||
        rows.some(
          (r) =>
            r.length !== 16 ||
            [...r].some((p) => !data.palette[parseInt(p, 16)]),
        )
      )
        throw new Error("Invalid sprite or palette");
  } else if (asset.kind === "character_looks") {
    const hex = /^#[0-9a-f]{6}$/i;
    if (data.frame.width !== 16 || data.frame.height !== 24)
      throw new Error("Character frame size");
    for (const [id, look] of Object.entries(data.characters) as [
      string,
      Record<string, unknown>,
    ][])
      for (const key of [
        "skin",
        "hair",
        "outfit",
        "trim",
        "pants",
        "boots",
        "hat",
      ])
        if (
          look[key] !== undefined &&
          !(look[key] as string[]).every((c) => hex.test(c))
        )
          throw new Error(`Bad colour in ${id}.${key}`);
  } else if (asset.kind === "scene_layouts") {
    const atlas = JSON.parse(
      readFileSync(resolve(root, "sprites.json"), "utf8"),
    );
    for (const scene of Object.values(data) as {
      sprite: string;
      x: number;
      y: number;
    }[][])
      if (
        !scene.length ||
        scene.some(
          (prop) =>
            !atlas.sprites[prop.sprite] ||
            !Number.isInteger(prop.x) ||
            !Number.isInteger(prop.y),
        )
      )
        throw new Error("Invalid Chronicle scene");
  } else
    for (const notes of Object.values(data) as number[][])
      if (
        !notes.length ||
        notes.some((n) => !Number.isFinite(n) || n < 20 || n > 20000)
      )
        throw new Error("Invalid audio score");
}
console.log(
  `Asset lint: ${manifest.assets.length} original, licensed assets; 16px palette and audio checked.`,
);
