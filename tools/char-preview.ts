// Renders every character's frames to a PNG so the art can be inspected without a browser.
// usage: node tools/char-preview.ts [out.png] [scale]
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import chars from "../assets/characters.json" with { type: "json" };
import {
  renderSheet,
  FRAME_W,
  FRAME_H,
  POSES,
  VIEWS,
} from "../apps/game/src/characters.ts";
import type { Look } from "../apps/game/src/characters.ts";

const out = process.argv[2] ?? "artifacts/characters.png";
const S = Number(process.argv[3] ?? 4);
const ids = Object.keys(chars.characters);
const closeup = process.argv[4] === "closeup";
// layout: one block per character; inside, rows = view x mouth, cols = poses
const cols = closeup ? 7 : POSES.length,
  rows = closeup ? 1 : VIEWS.length * 2;
const bw = cols * FRAME_W + 4,
  bh = rows * FRAME_H + 4;
const perRow = closeup ? 1 : 3;
const W = perRow * bw * S,
  H = Math.ceil(ids.length / perRow) * bh * S;
const buf = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  buf[i * 4] = 0x4a;
  buf[i * 4 + 1] = 0x7a;
  buf[i * 4 + 2] = 0x44;
  buf[i * 4 + 3] = 255; // grass-green backdrop like the village
}
ids.forEach((id, n) => {
  const sheet = renderSheet(
    (chars.characters as Record<string, unknown>)[id] as Look,
  );
  const ox = (n % perRow) * bw + 2,
    oy = Math.floor(n / perRow) * bh + 2;
  // closeup: down idle0, down talking, up idle0, side idle0, side walk0, side walk2, down work0
  const pick = [
    "down_idle0",
    "down_idle0_t",
    "up_idle0",
    "side_idle0",
    "side_walk0",
    "side_walk2",
    "down_work0",
  ];
  const target = (x: number, y: number): [number, number] | null => {
    if (!closeup) return [x, y];
    const fx = Math.floor(x / FRAME_W);
    const f = sheet.frames.find((fr) => fr.name === pick[fx]);
    return f ? null : null;
  };
  void target;
  for (let y = 0; y < (closeup ? FRAME_H : sheet.height); y++)
    for (let x = 0; x < (closeup ? cols * FRAME_W : sheet.width); x++) {
      let sx = x,
        sy = y;
      if (closeup) {
        const fr = sheet.frames.find(
          (f) => f.name === pick[Math.floor(x / FRAME_W)],
        )!;
        sx = fr.x + (x % FRAME_W);
        sy = fr.y + y;
      }
      const s = (sy * sheet.width + sx) * 4;
      if (sheet.data[s + 3] === 0) continue;
      for (let dy = 0; dy < S; dy++)
        for (let dx = 0; dx < S; dx++) {
          const d = (((oy + y) * S + dy) * W + (ox + x) * S + dx) * 4;
          buf[d] = sheet.data[s]!;
          buf[d + 1] = sheet.data[s + 1]!;
          buf[d + 2] = sheet.data[s + 2]!;
        }
    }
});
function crc32(b: Buffer) {
  let c,
    crc = ~0;
  for (const byte of b) {
    c = (crc ^ byte) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return ~crc >>> 0;
}
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 4 + 1)] = 0;
  buf.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
}
writeFileSync(
  out,
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]),
);
console.log(`wrote ${out} (${W}x${H}) for ${ids.join(", ")}`);
