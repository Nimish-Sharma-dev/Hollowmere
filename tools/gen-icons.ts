// Generates nearest-neighbor pixel-art PWA/store icons from assets/sprites.json.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const atlas = JSON.parse(
  readFileSync(resolve(root, "assets/sprites.json"), "utf8"),
) as {
  palette: string[];
  sprites: Record<string, string[]>;
};

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(
  width: number,
  height: number,
  rgba: Uint8Array,
): Uint8Array {
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, width);
  iv.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), rowStart + 1);
  }
  const idat = deflateSync(raw);
  const chunks = [
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", new Uint8Array(0)),
  ];
  const total = chunks.reduce((a, b) => a + b.length, 0);
  const res = new Uint8Array(total);
  let off = 0;
  for (const ch of chunks) {
    res.set(ch, off);
    off += ch.length;
  }
  return res;
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function renderIcon(size: number): Uint8Array {
  const grid = 24;
  const rgba = new Uint8Array(size * size * 4);
  const bg = hexRgb("#142d32");
  const rim = hexRgb("#66825a");
  const gold = hexRgb("#f5d88b");
  const ground = hexRgb("#244644");
  const fire = atlas.sprites.fire!;
  const scale = size / grid;

  for (let py = 0; py < size; py++) {
    const gy = Math.floor(py / scale);
    for (let px = 0; px < size; px++) {
      const gx = Math.floor(px / scale);
      let rgb = bg;
      if (gx === 0 || gx === grid - 1 || gy === 0 || gy === grid - 1) rgb = rim;
      else if (gx === 1 || gx === grid - 2 || gy === 1 || gy === grid - 2) {
        if ((gx === 1 || gx === grid - 2) && (gy === 1 || gy === grid - 2))
          rgb = gold;
      } else if (gy >= 18 && gy <= 20 && gx >= 5 && gx <= 18) {
        rgb = ground;
      }
      const sx = gx - 4;
      const sy = gy - 4;
      if (sx >= 0 && sx < 16 && sy >= 0 && sy < 16) {
        const ch = fire[sy]![sx]!;
        if (ch !== "0") rgb = hexRgb(atlas.palette[parseInt(ch, 16)]!);
      }
      const idx = (py * size + px) * 4;
      rgba[idx] = rgb[0];
      rgba[idx + 1] = rgb[1];
      rgba[idx + 2] = rgb[2];
      rgba[idx + 3] = 255;
    }
  }
  return encodePng(size, size, rgba);
}

const outDir = resolve(root, "apps/game/public/icons");
mkdirSync(outDir, { recursive: true });
for (const size of [180, 192, 512]) {
  writeFileSync(resolve(outDir, `icon-${size}.png`), renderIcon(size));
}
console.log("Generated pixel-art icons in apps/game/public/icons/");
