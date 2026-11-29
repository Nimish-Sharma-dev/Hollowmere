/**
 * Code-authored pixel characters for Hollowmere.
 *
 * Every villager is composed from the same layered parts (head, face, hair or hat,
 * torso, arms, legs, prop) and a per-character `Look` from assets/characters.json.
 * That gives each person their own silhouette and face instead of one tinted
 * sprite. The module is pure (no Phaser, no DOM) so tests and the preview tool can
 * render it headlessly. Frames are 16x24, nearest-neighbour, one-pixel outline.
 */
export const FRAME_W = 16;
export const FRAME_H = 24;
export type View = "down" | "up" | "side"; // "side" faces left; flip for right
export const VIEWS: View[] = ["down", "up", "side"];
export const POSES = [
  "idle0",
  "idle1",
  "walk0",
  "walk1",
  "walk2",
  "walk3",
  "work0",
  "work1",
] as const;
export type Pose = (typeof POSES)[number];
type Pair = [string, string]; // [main, shade]

export interface Look {
  build: "adult" | "child" | "broad" | "round";
  skin: Pair;
  hair: Pair;
  outfit: Pair;
  trim: Pair;
  pants: Pair;
  boots: Pair;
  /** hat / veil / hood colours and the small accent (hat band, buckle, chain) */
  hat?: Pair;
  accent: string;
  hairStyle: "short" | "tied" | "bald" | "spiky" | "neat" | "none";
  headwear: "none" | "cap" | "veil" | "hood" | "flop" | "headband";
  outfitStyle: "tunic" | "apron" | "robe" | "coat" | "vest" | "cloak";
  sleeves: "long" | "short";
  mouth: "small" | "wide" | "flat";
  beard: "none" | "stubble" | "moustache" | "full" | "goatee";
  glasses?: boolean;
  freckles?: boolean;
  brows?: boolean;
  foldedHands?: boolean;
  deco: string[];
  prop: "none" | "hammer" | "spear";
  workTool: "none" | "hammer" | "axe" | "pick" | "sword";
  /** idle breathing period in ms (children fidget, the old are slow) */
  idleMs?: number;
}

class Grid {
  c: string[][] = Array.from({ length: FRAME_H }, () =>
    Array<string>(FRAME_W).fill("."),
  );
  px(x: number, y: number, ch: string) {
    if (x >= 0 && x < FRAME_W && y >= 0 && y < FRAME_H) this.c[y]![x] = ch;
  }
  rect(x: number, y: number, w: number, h: number, ch: string) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) this.px(x + i, y + j, ch);
  }
}

interface PoseParams {
  bob: number; // 0 or -1: head and shoulders rise, waist stays (breathing)
  armL: number; // vertical swing of the screen-left / far arm
  armR: number;
  legL: { dx: number; lift: number };
  legR: { dx: number; lift: number };
  work: 0 | 1 | -1; // -1 none
}
function poseParams(pose: Pose, view: View): PoseParams {
  const side = view === "side";
  const base: PoseParams = {
    bob: 0,
    armL: 0,
    armR: 0,
    legL: { dx: 0, lift: 0 },
    legR: { dx: 0, lift: 0 },
    work: -1,
  };
  switch (pose) {
    case "idle1":
      return { ...base, bob: -1 };
    case "walk0":
      return side
        ? {
            ...base,
            armL: 2,
            armR: -2,
            legL: { dx: -2, lift: 0 },
            legR: { dx: 2, lift: 1 },
          }
        : {
            ...base,
            armL: -1,
            armR: 1,
            legL: { dx: 0, lift: 1 },
            legR: { dx: 0, lift: 0 },
          };
    case "walk1":
      return { ...base, bob: -1 };
    case "walk2":
      return side
        ? {
            ...base,
            armL: -2,
            armR: 2,
            legL: { dx: 2, lift: 1 },
            legR: { dx: -2, lift: 0 },
          }
        : {
            ...base,
            armL: 1,
            armR: -1,
            legL: { dx: 0, lift: 0 },
            legR: { dx: 0, lift: 1 },
          };
    case "walk3":
      return { ...base, bob: -1 };
    case "work0":
      return { ...base, bob: -1, work: 0 };
    case "work1":
      return { ...base, work: 1 };
    default:
      return base;
  }
}

/** Vertical layout: where the head, torso and legs start. Children are shorter. */
function layout(build: Look["build"]) {
  return build === "child"
    ? { hy: 6, ty: 14, ly: 18 }
    : { hy: 2, ty: 10, ly: 17 };
}

function drawHead(g: Grid, look: Look, view: View, hy: number, talk: boolean) {
  const side = view === "side",
    back = view === "up";
  // base skull
  g.rect(4, hy, 8, 8, "S");
  g.rect(4, hy + 7, 8, 1, "s");
  if (!side) {
    g.px(3, hy + 4, "S");
    g.px(3, hy + 5, "S");
    g.px(12, hy + 4, "S");
    g.px(12, hy + 5, "S");
  } else {
    g.px(3, hy + 5, "S"); // nose
    g.px(8, hy + 4, "s");
    g.px(8, hy + 5, "s"); // ear
  }
  if (!back) {
    const veil = look.headwear === "veil" || look.headwear === "hood";
    if (!side) {
      if (look.brows !== false) {
        for (const x of [5, 6, 9, 10]) g.px(x, hy + 3, "h");
      }
      for (const x of [5, 10]) {
        g.px(x, hy + 4, "e");
        g.px(x, hy + 5, "e");
      }
      g.px(5, hy + 6, "c");
      g.px(10, hy + 6, "c");
      g.px(7, hy + 5, "s");
      g.px(8, hy + 5, "s");
      if (look.freckles)
        for (const [x, y] of [
          [6, 5],
          [9, 5],
          [5, 6],
          [10, 6],
        ] as const)
          g.px(x, hy + y, "s");
      drawMouth(g, look, 7, hy + 6, talk);
      if (look.glasses) {
        g.rect(4, hy + 4, 3, 2, "W");
        g.rect(9, hy + 4, 3, 2, "W");
        g.px(5, hy + 4, "e");
        g.px(5, hy + 5, "e");
        g.px(10, hy + 4, "e");
        g.px(10, hy + 5, "e");
        g.rect(7, hy + 4, 2, 1, "k");
        for (const x of [4, 5, 6, 9, 10, 11]) g.px(x, hy + 3, "k");
      }
      drawBeard(g, look, hy);
    } else {
      if (look.brows !== false) {
        g.px(4, hy + 3, "h");
        g.px(5, hy + 3, "h");
      }
      g.px(5, hy + 4, "e");
      g.px(5, hy + 5, "e");
      g.px(5, hy + 6, "c");
      g.px(4, hy + 6, talk ? "M" : "m");
      if (talk) g.px(4, hy + 7, "M");
      if (look.freckles) {
        g.px(6, hy + 5, "s");
        g.px(5, hy + 7, "s");
      }
      if (look.glasses) {
        g.rect(4, hy + 4, 3, 2, "W");
        g.px(5, hy + 4, "e");
        g.px(5, hy + 5, "e");
        g.rect(7, hy + 4, 3, 1, "k");
        g.px(4, hy + 3, "k");
        g.px(5, hy + 3, "k");
        g.px(6, hy + 3, "k");
      }
      if (look.beard !== "none") {
        const col = look.beard === "stubble" ? "b" : "B";
        if (look.beard === "full") g.rect(4, hy + 5, 5, 4, "B");
        if (look.beard === "goatee") g.rect(4, hy + 7, 2, 2, "B");
        if (look.beard === "moustache" || look.beard === "goatee")
          g.rect(3, hy + 5, 3, 1, "B");
        if (look.beard === "stubble")
          for (const [x, y] of [
            [5, 6],
            [6, 7],
            [4, 7],
            [7, 7],
          ] as const)
            g.px(x, hy + y, col);
        g.px(4, hy + 6, talk ? "M" : "m");
      }
    }
  }
  void veil_unused;
}
const veil_unused = 0;

function drawMouth(g: Grid, look: Look, x: number, y: number, talk: boolean) {
  if (talk) {
    g.rect(x, y, 2, 2, "M");
    return;
  }
  if (look.mouth === "wide") g.rect(x - 1, y, 4, 1, "m");
  else g.rect(x, y, 2, 1, "m");
}
function drawBeard(g: Grid, look: Look, hy: number) {
  switch (look.beard) {
    case "stubble":
      for (const [x, y] of [
        [4, 6],
        [5, 7],
        [6, 7],
        [9, 7],
        [10, 7],
        [11, 6],
      ] as const)
        g.px(x, hy + y, "b");
      break;
    case "moustache":
      g.rect(6, hy + 5, 4, 1, "B");
      break;
    case "goatee":
      g.rect(6, hy + 5, 4, 1, "B");
      g.rect(7, hy + 7, 2, 2, "B");
      break;
    case "full":
      g.rect(4, hy + 5, 8, 3, "B");
      g.rect(5, hy + 8, 6, 1, "B");
      g.rect(7, hy + 6, 2, 1, "m");
      break;
    default:
  }
}

function drawHair(g: Grid, look: Look, view: View, hy: number) {
  const s = look.hairStyle;
  if (s === "none") return;
  const side = view === "side",
    back = view === "up";
  if (back) {
    // from behind the hair is the whole silhouette of the head
    g.rect(5, hy - 1, 6, 1, "H");
    g.rect(4, hy, 8, 8, s === "bald" ? "S" : "H");
    if (s === "bald") {
      g.rect(3, hy + 2, 2, 4, "H");
      g.rect(11, hy + 2, 2, 4, "H");
      g.rect(4, hy + 6, 8, 2, "H");
    } else {
      g.rect(4, hy + 6, 8, 1, "h");
      g.rect(5, hy + 7, 6, 1, "S");
    }
    if (s === "tied") g.rect(6, hy + 7, 4, 3, "H");
    return;
  }
  if (s === "short" || s === "neat" || s === "tied" || s === "spiky") {
    if (!side) {
      g.rect(5, hy - 1, 6, 1, "H");
      g.rect(4, hy, 8, 2, "H");
      if (s === "spiky") {
        for (const x of [5, 7, 8, 10]) g.px(x, hy - 1, "H");
        g.px(4, hy - 1, "H");
        g.px(11, hy - 1, "H");
        g.px(3, hy + 1, "H");
        g.px(12, hy + 1, "H");
      }
      if (s === "neat") {
        g.px(4, hy + 2, "H");
        g.px(5, hy + 2, "H");
        g.px(10, hy + 2, "H");
        g.px(11, hy + 2, "H");
        g.px(4, hy + 3, "h");
        g.px(11, hy + 3, "h");
      } else if (s === "tied") {
        g.px(4, hy + 2, "H");
        g.px(5, hy + 2, "H");
        g.px(10, hy + 2, "H");
        g.px(11, hy + 2, "H");
      } else {
        for (const [i, ch] of [
          "H",
          "H",
          "h",
          "H",
          "H",
          "h",
          "H",
          "H",
        ].entries())
          g.px(4 + i, hy + 2, ch);
        g.px(4, hy + 3, "h");
        g.px(11, hy + 3, "h");
      }
    } else {
      g.rect(5, hy - 1, 6, 1, "H");
      g.rect(4, hy, 8, 2, "H");
      g.rect(4, hy + 2, 3, 1, "H"); // fringe
      g.rect(8, hy + 2, 4, 3, "H"); // behind the ear
      g.rect(9, hy + 5, 3, 1, "h");
      if (s === "spiky") {
        for (const x of [5, 7, 9]) g.px(x, hy - 1, "H");
        g.px(11, hy - 1, "H");
      }
      if (s === "tied") g.rect(11, hy + 3, 2, 5, "H"); // ponytail
    }
  } else if (s === "bald") {
    if (!side) {
      g.rect(3, hy + 2, 2, 4, "H");
      g.rect(11, hy + 2, 2, 4, "H");
      g.px(6, hy, "L");
      g.px(7, hy, "L");
    } else {
      g.rect(8, hy + 2, 4, 4, "H");
      g.px(6, hy, "L");
    }
  }
}

function drawHeadwear(g: Grid, look: Look, view: View, hy: number) {
  const h = look.headwear;
  if (h === "none") return;
  const side = view === "side",
    back = view === "up";
  switch (h) {
    case "headband":
      if (back) g.rect(4, hy + 2, 8, 1, "T");
      else if (side) g.rect(4, hy + 2, 8, 1, "T");
      else g.rect(4, hy + 2, 8, 1, "T");
      break;
    case "cap": // steel guard cap with a brow rim
      g.rect(5, hy - 1, 6, 1, "A");
      g.rect(4, hy, 8, 3, "A");
      g.rect(3, hy + 2, 10, 1, "a");
      g.px(6, hy, "L");
      if (!back && !side) {
        g.px(7, hy + 3, "a");
        g.px(8, hy + 3, "a");
      }
      if (side) g.px(3, hy + 2, "a");
      break;
    case "flop": // wide-brim peddler's hat with a feather
      g.rect(5, hy - 1, 6, 2, "A");
      g.rect(5, hy, 6, 1, "Q");
      g.rect(2, hy + 1, 12, 2, "A");
      g.rect(2, hy + 2, 12, 1, "a");
      g.px(11, hy - 1, "Z");
      g.px(12, hy, "Z");
      g.px(13, hy, "Z");
      break;
    case "veil":
      if (back) {
        g.rect(4, hy - 1, 8, 1, "a");
        g.rect(3, hy, 10, 9, "a");
        g.rect(4, hy + 9, 8, 2, "a");
        g.rect(4, hy + 10, 8, 1, "A"); // pale hem
        g.rect(7, hy + 1, 2, 7, "a");
        g.px(8, hy + 2, "A");
        g.px(8, hy + 3, "A"); // stitched cross
        g.px(7, hy + 3, "A");
        g.px(9, hy + 3, "A");
        break;
      }
      g.rect(4, hy - 1, 8, 1, "a");
      g.rect(3, hy, 10, 2, "a");
      g.rect(4, hy + 2, 8, 1, "A");
      if (!side) {
        g.rect(3, hy + 2, 1, 7, "a");
        g.rect(12, hy + 2, 1, 7, "a");
        g.rect(4, hy + 3, 1, 5, "A");
        g.rect(11, hy + 3, 1, 5, "A");
        g.rect(4, hy + 8, 8, 1, "A");
      } else {
        g.rect(7, hy + 2, 6, 7, "a");
        g.rect(4, hy + 3, 1, 1, "A");
        g.rect(6, hy + 3, 1, 5, "A");
        g.rect(4, hy + 8, 4, 1, "A");
      }
      break;
    case "hood":
      if (back) {
        g.rect(4, hy - 1, 8, 1, "A");
        g.rect(3, hy, 10, 9, "A");
        g.rect(11, hy, 2, 9, "a");
        break;
      }
      g.rect(4, hy - 1, 8, 2, "A");
      g.rect(3, hy + 1, 10, 2, "A");
      g.rect(5, hy + 2, 6, 1, "a");
      if (!side) {
        g.rect(3, hy + 3, 2, 6, "A");
        g.rect(11, hy + 3, 2, 6, "A");
        g.rect(3, hy + 3, 1, 6, "a");
        g.rect(12, hy + 3, 1, 6, "a");
      } else {
        g.rect(7, hy + 2, 6, 7, "A");
        g.rect(10, hy + 2, 3, 7, "a");
        g.px(4, hy + 2, "a");
      }
      break;
    default:
  }
}

type Hand = { x: number; y: number };

function drawBody(
  g: Grid,
  look: Look,
  view: View,
  pose: Pose,
  p: PoseParams,
  L: { hy: number; ty: number; ly: number },
): { hand: Hand } {
  const { ty, ly } = L;
  const side = view === "side",
    back = view === "up";
  const b = p.bob;
  const bodyLen = ly - ty;
  const broad = look.build === "broad",
    round = look.build === "round",
    child = look.build === "child";
  const robe = look.outfitStyle === "robe";
  const longCoat = look.outfitStyle === "coat";
  const cloak = look.outfitStyle === "cloak";
  const sleeveRows = look.sleeves === "long" ? 3 : 1;
  const armTop = ty + 1 + b;
  const armBottom = ty + 5;
  let hand: Hand = { x: 13, y: armBottom };

  // ---- legs (drawn first; torso overlaps their tops)
  const leg = (
    x: number,
    lift: number,
    shade: boolean,
    toeLeft = false,
    wide = 3,
  ) => {
    const top = ly;
    const legRows = (child ? 3 : 4) - lift;
    g.rect(x, top, wide, Math.max(legRows, 1), shade ? "p" : "P");
    const by = 21 - lift;
    const bx = toeLeft ? x - 1 : x - (shade ? 0 : 1);
    g.rect(bx, by, 4, 2, shade ? "f" : "F");
    if (!side) g.rect(bx, by + 1, 4, 1, "f");
  };
  if (robe) {
    // skirt hem sways with the walk; boots peek out
    const sway = p.legL.lift ? 1 : p.legR.lift ? -1 : 0;
    g.rect(4 + (side ? 1 : 0), ly - 1, 8, 5, "O");
    g.rect(4 + (side ? 1 : 0), ly - 1, 1, 5, "o");
    g.rect(11 - (side ? 1 : 0), ly - 1, 1, 5, "o");
    g.rect(3 + sway, ly + 3, 10, 1, "o");
    const footL = 5 + (p.legL.lift ? 0 : 0);
    g.rect(footL, 21, 2, 2, "F");
    g.rect(9, 21 - (p.legR.lift ? 1 : 0), 2, 2, "F");
    if (side) g.rect(4 + (p.legL.dx > 0 ? 1 : 0), 21, 3, 2, "F");
  } else if (!side) {
    leg(5, p.legL.lift, false);
    leg(8, p.legR.lift, false);
    g.rect(7, ly, 2, 3, "p");
  } else {
    leg(7 + p.legR.dx, p.legR.lift, true, true); // far leg
    leg(6 + p.legL.dx, p.legL.lift, false, true); // near leg
  }

  // ---- cloak / pack behind the body
  if (cloak && (back || side)) {
    g.rect(3, ty, 10, bodyLen + 4, "A");
    g.rect(3, ty + bodyLen + 3, 10, 1, "a");
  }
  if (look.deco.includes("pack") && (back || side)) {
    const px0 = side ? 8 : 2;
    g.rect(px0, ty - 1 + b, side ? 5 : 12, 9, "Y");
    g.rect(px0, ty + 6, side ? 5 : 12, 2, "y");
    g.rect(px0 + 1, ty + b, side ? 3 : 10, 2, "T");
    g.px(px0 + (side ? 2 : 6), ty + 4, "Q");
  }

  // ---- torso
  const shoulderL = broad ? 3 : child ? 5 : 4;
  const shoulderR = broad ? 12 : child ? 10 : 11;
  if (!side) {
    const top = ty + b;
    g.rect(shoulderL, top, shoulderR - shoulderL + 1, ty + 5 - top, "O");
    g.rect(shoulderR, top, 1, ty + 5 - top, "o");
    const waistL = child ? 5 : round ? 3 : broad ? 4 : 5;
    const waistR = child ? 10 : round ? 12 : broad ? 11 : 10;
    g.rect(waistL, ty + 5, waistR - waistL + 1, bodyLen - 5, "O");
    g.rect(waistR, ty + 5, 1, bodyLen - 5, "o");
    if (round) {
      g.rect(3, ty + 3, 1, 4, "O");
      g.rect(12, ty + 3, 1, 4, "o");
    }
    if (longCoat) {
      g.rect(4, ly, 8, 3, "O");
      g.rect(4, ly, 1, 3, "O");
      g.rect(11, ly, 1, 3, "o");
      g.rect(7, ly, 2, 3, "o");
      g.rect(4, ly + 2, 8, 1, "T");
    }
  } else {
    const top = ty + b;
    const front = round ? 4 : 5;
    g.rect(front, top, 11 - front, ty + 5 - top, "O");
    g.rect(10, top, 1, ty + 5 - top, "o");
    g.rect(front, ty + 5, 11 - front, bodyLen - 5, "O");
    g.rect(10, ty + 5, 1, bodyLen - 5, "o");
    if (longCoat) {
      g.rect(5, ly, 6, 3, "O");
      g.rect(5, ly + 2, 6, 1, "T");
      g.rect(10, ly, 1, 3, "o");
    }
  }

  // a cloak seen from behind covers the whole back: add folds so it reads as cloth
  if (cloak && back) {
    g.rect(4, ty + 1, 8, bodyLen + 3, "A");
    g.rect(7, ty + 1, 1, bodyLen + 3, "a");
    g.rect(10, ty + 1, 2, bodyLen + 3, "a");
    g.rect(4, ty + bodyLen + 3, 8, 1, "a");
    for (const y of [ty + 3, ty + 5]) g.px(5, y, "a");
  }
  // ---- outfit style details
  const cx = side ? 5 : 5;
  const front = !back;
  switch (look.outfitStyle) {
    case "apron":
      if (front && !side) {
        g.rect(5, ty + 1, 6, bodyLen - 1, "T");
        g.rect(10, ty + 1, 1, bodyLen - 1, "t");
        g.px(5, ty, "t");
        g.px(10, ty, "t");
        g.rect(6, ty + 3, 4, 1, "t"); // pocket seam
      } else if (side) {
        g.rect(5, ty + 1, 3, bodyLen - 1, "T");
        g.rect(7, ty + 1, 1, bodyLen - 1, "t");
      } else g.rect(6, ty + 3, 4, 1, "t"); // apron ties
      break;
    case "vest":
      if (front && !side) {
        g.rect(4, ty + 1, 3, bodyLen - 1, "T");
        g.rect(9, ty + 1, 3, bodyLen - 1, "T");
        g.rect(11, ty + 1, 1, bodyLen - 1, "t");
        g.px(5, ty + 4, "Q");
        g.px(10, ty + 4, "Q");
      } else if (side) {
        g.rect(5, ty + 1, 4, bodyLen - 1, "T");
        g.px(5, ty + 4, "Q");
      } else g.rect(4, ty + 1, 8, bodyLen - 1, "T");
      break;
    case "cloak":
      if (front && !side) {
        g.rect(4, ty + b, 1, bodyLen + 2 - b, "A");
        g.rect(11, ty + b, 1, bodyLen + 2 - b, "a");
        g.rect(4, ty + b, 8, 1, "A");
        g.rect(5, ty + 1, 6, 1, "a");
      } else if (side) g.rect(5, ty + b, 2, bodyLen + 2 - b, "A");
      break;
    case "robe":
      if (front && !side) {
        g.rect(7, ty + 1, 2, bodyLen + 3, "o"); // front seam
        g.rect(5, ty + 5, 6, 1, "T"); // cord
        g.px(8, ty + 6, "Q");
      } else if (side) g.rect(5, ty + 5, 6, 1, "T");
      break;
    default:
  }
  // generic decorations
  for (const d of look.deco) {
    switch (d) {
      case "belt":
        if (!side) {
          g.rect(4, ty + 5, 8, 1, "T");
          if (front) g.px(7, ty + 5, "Q");
        } else {
          g.rect(5, ty + 5, 6, 1, "T");
          g.px(5, ty + 5, "Q");
        }
        break;
      case "collar":
        if (!side) g.rect(5, ty, 6, 1, "T");
        else g.rect(5, ty, 5, 1, "T");
        break;
      case "scarf":
        g.rect(5, ty + b, side ? 5 : 6, 2, "Q");
        if (front && !side) g.rect(9, ty + 2, 2, 3, "Q");
        if (side) g.rect(9, ty + 2, 2, 3, "Q");
        break;
      case "chain":
        if (front && !side) {
          g.rect(5, ty + 1, 6, 1, "Q");
          g.px(5, ty + 2, "Q");
          g.px(10, ty + 2, "Q");
          g.px(7, ty + 3, "Q");
          g.px(8, ty + 3, "Q");
          g.rect(7, ty + 4, 2, 1, "Q");
        } else if (side) {
          g.rect(5, ty + 1, 2, 3, "Q");
        }
        break;
      case "strap":
        if (front && !side) {
          for (let i = 0; i < 6; i++) g.px(5 + i, ty + i, "Y");
          g.px(11, ty + 6, "Q");
        } else if (back && !side) {
          for (let i = 0; i < 6; i++) g.px(10 - i, ty + i, "Y");
        } else if (side) g.rect(6, ty, 2, 6, "Y");
        break;
      case "pouch":
        if (!side) {
          g.rect(11, ty + 5, 2, 3, "Y");
          g.px(11, ty + 5, "Q");
        } else g.rect(5, ty + 5, 2, 3, "Y");
        break;
      case "quiver":
        if (back) {
          g.rect(9, ty - 2, 3, 8, "Y");
          g.px(9, ty - 3, "L");
          g.px(11, ty - 3, "L");
          g.px(10, ty - 2, "L");
        } else if (side) {
          g.rect(9, ty - 2, 3, 8, "Y");
          g.px(9, ty - 3, "L");
          g.px(11, ty - 3, "L");
        } else {
          g.px(11, ty - 1, "L");
          g.px(12, ty - 2, "L");
          for (let i = 0; i < 6; i++) g.px(5 + i, ty + i, "Y");
        }
        break;
      case "flour":
        for (const [x, y] of [
          [5, 2],
          [9, 3],
          [7, 5],
          [10, 1],
          [4, 4],
        ] as const)
          g.px(x + (side ? 1 : 0), ty + y, "L");
        break;
      case "patches":
        if (front && !side) {
          g.rect(5, ty + 2, 2, 2, "Q");
          g.px(9, ty + 4, "Q");
          g.px(10, ty + 4, "Q");
        }
        break;
      case "pauldron":
        g.rect(shoulderL - 1, ty + b, 2, 2, "A");
        if (!side) g.rect(shoulderR, ty + b, 2, 2, "A");
        break;
      case "soot":
        g.px(6, 0, "k");
        break;
      case "tabard":
        if (front && !side) {
          g.rect(6, ty + 1, 4, bodyLen - 1, "T");
          g.rect(7, ty + 2, 2, 2, "Q");
        } else if (back && !side) g.rect(6, ty + 1, 4, bodyLen - 1, "T");
        break;
      default:
    }
  }
  void cx;

  // ---- arms
  const sleeve = (x: number, y0: number, y1: number, shade: boolean, w = 2) => {
    const sl = Math.min(sleeveRows, y1 - y0);
    g.rect(x, y0, w, sl, shade ? "o" : "O");
    if (look.sleeves === "short" && y1 - y0 > sl)
      g.rect(x, y0 + sl, w, y1 - y0 - sl, shade ? "s" : "S");
    else if (y1 - y0 > sl)
      g.rect(x, y0 + sl, w, y1 - y0 - sl, shade ? "o" : "O");
    g.rect(x, y1, w, 1, "S"); // hand
  };
  const swordArm = p.work >= 0;
  if (!side) {
    if (look.foldedHands) {
      g.rect(4, ty + 2 + b, 8, 3, "O");
      g.rect(4, ty + 4, 8, 1, "o");
      g.rect(6, ty + 4, 4, 1, "S");
      g.rect(6, ty + 5, 4, 1, "o");
      hand = { x: 8, y: ty + 4 };
    } else {
      const lY = armBottom + p.armL;
      sleeve(shoulderL - 2, armTop, Math.max(lY, armTop + 2), true);
      if (!swordArm) {
        const rY = armBottom + p.armR;
        sleeve(shoulderR + 1, armTop, Math.max(rY, armTop + 2), false);
        hand = { x: shoulderR + 2, y: rY };
      } else if (p.work === 0) {
        // arm raised, tool above the head
        sleeve(shoulderR + 1, ty - 3, ty + 2, false);
        hand = { x: shoulderR + 2, y: ty - 3 };
      } else {
        sleeve(shoulderR, ty + 2, ty + 7, false);
        hand = { x: shoulderR + 1, y: ty + 7 };
      }
    }
  } else {
    // far arm behind the torso, near arm in front
    const swing = p.armL;
    g.rect(7 - swing, armTop, 2, armBottom - armTop, "o");
    g.rect(7 - swing, armBottom, 2, 1, "s");
    if (look.foldedHands) {
      g.rect(4, ty + 3 + b, 4, 2, "O");
      g.rect(4, ty + 4, 2, 1, "S");
      hand = { x: 4, y: ty + 4 };
    } else if (swordArm) {
      if (p.work === 0) {
        sleeve(7, ty - 3, ty + 2, false);
        hand = { x: 8, y: ty - 3 };
      } else {
        sleeve(4, ty + 2, ty + 7, false);
        hand = { x: 4, y: ty + 7 };
      }
    } else {
      const x = 6 + p.armR; // near arm swings opposite to the near leg
      sleeve(x, armTop, armBottom, false);
      hand = { x: x + 1, y: armBottom };
    }
  }
  // neck
  if (!back) g.rect(7, ty + b, 2, 1, "s");
  void pose;
  return { hand };
}

function drawTool(
  g: Grid,
  kind: Look["workTool"],
  hand: Hand,
  raised: boolean,
  side: boolean,
) {
  if (kind === "none") return;
  const { x, y } = hand;
  if (raised) {
    g.rect(x, y - 4, 1, 5, "Y");
    if (kind === "axe") {
      g.rect(x - 2 + (side ? 0 : 1), y - 5, 3, 2, "X");
      g.px(x - 2 + (side ? 0 : 1), y - 4, "x");
    } else if (kind === "pick") {
      g.rect(x - 2, y - 5, 5, 1, "X");
      g.px(x - 2, y - 4, "x");
      g.px(x + 2, y - 4, "x");
    } else if (kind === "sword") {
      g.rect(x, y - 8, 1, 5, "X");
      g.px(x, y - 9, "L");
      g.rect(x - 1, y - 3, 3, 1, "T");
    } else g.rect(x - 1, y - 6, 3, 2, "X");
  } else {
    g.rect(x - (side ? 1 : 0), y - 1, 1, 4, "Y");
    if (kind === "axe") g.rect(x - 3, y + 2, 3, 2, "X");
    else if (kind === "pick") g.rect(x - 3, y + 2, 5, 1, "X");
    else if (kind === "sword") {
      g.rect(x - (side ? 3 : 0), y + 2, side ? 3 : 1, side ? 1 : 4, "X");
      g.rect(x - 1, y + 1, 3, 1, "T");
    } else g.rect(x - 2, y + 2, 3, 2, "X");
  }
}

function drawProp(g: Grid, look: Look, hand: Hand, view: View, ty: number) {
  if (look.prop === "hammer") {
    const { x, y } = hand;
    g.rect(x, y + 1, 1, 3, "Y");
    g.rect(x - 1, y + 4, 3, 2, "X");
    g.px(x - 1, y + 5, "x");
  } else if (look.prop === "spear") {
    const x = view === "side" ? hand.x : 14;
    for (let yy = 3; yy < 22; yy++) g.px(x, yy, "Y");
    g.px(x, 1, "L");
    g.px(x, 2, "X");
    g.px(x, 3, "X");
  }
  void ty;
}

/** All role letters resolve to colours here. */
function roleColors(look: Look): Record<string, string> {
  const dark = (hex: string, f: number) => shade(hex, f);
  return {
    S: look.skin[0],
    s: look.skin[1],
    H: look.hair[0],
    h: look.hair[1],
    B: look.hair[0],
    b: look.hair[1],
    O: look.outfit[0],
    o: look.outfit[1],
    T: look.trim[0],
    t: look.trim[1],
    P: look.pants[0],
    p: look.pants[1],
    F: look.boots[0],
    f: look.boots[1],
    A: (look.hat ?? look.outfit)[0],
    a: (look.hat ?? look.outfit)[1],
    Q: look.accent,
    Z: "#5b924d",
    e: "#2a1b1f",
    m: dark(look.skin[1], 0.62),
    M: "#5a2630",
    c: mix(look.skin[0], "#d26d45", 0.38),
    W: "#eef2f0",
    L: "#fff4d0",
    X: "#b7bdc0",
    x: "#727a7c",
    Y: "#986d45",
    y: "#6e5138",
    k: "#2a1b1f",
  };
}

const hexRGB = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
function shade(hex: string, f: number): string {
  const [r, g, b] = hexRGB(hex);
  const c = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n * f)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}
function mix(a: string, b: string, t: number): string {
  const x = hexRGB(a),
    y = hexRGB(b);
  const c = (i: number) =>
    Math.round(x[i]! * (1 - t) + y[i]! * t)
      .toString(16)
      .padStart(2, "0");
  return `#${c(0)}${c(1)}${c(2)}`;
}

/** Role grid for one frame (before colouring). */
export function drawFrame(
  look: Look,
  view: View,
  pose: Pose,
  talk = false,
): string[] {
  const g = new Grid();
  const L = layout(look.build);
  const p = poseParams(pose, view);
  const b = p.bob;
  const hy = L.hy + b;
  const back = view === "up";
  // props that sit behind the body
  const { hand } = (() => {
    // draw the body first, then head parts so the head always covers the neck
    return drawBody(g, look, view, pose, p, L);
  })();
  drawHead(g, look, view, hy, talk && !back);
  drawHair(g, look, view, hy);
  drawHeadwear(g, look, view, hy);
  if (p.work >= 0)
    drawTool(g, look.workTool, hand, p.work === 0, view === "side");
  else if (look.prop !== "none") drawProp(g, look, hand, view, L.ty);
  return g.c.map((r) => r.join(""));
}

export interface Rendered {
  width: number;
  height: number;
  /** RGBA, row-major */
  data: Uint8ClampedArray;
}

/** Colour + auto outline (outline takes a dark version of the colour it hugs). */
export function colorize(rows: string[], look: Look): Rendered {
  const colors = roleColors(look);
  const w = FRAME_W,
    h = FRAME_H;
  const data = new Uint8ClampedArray(w * h * 4);
  const filled = (x: number, y: number) =>
    x >= 0 && x < w && y >= 0 && y < h && rows[y]![x] !== ".";
  const put = (x: number, y: number, hex: string) => {
    const [r, g, b] = hexRGB(hex);
    const i = (y * w + x) * 4;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = rows[y]![x]!;
      if (ch !== ".") put(x, y, colors[ch] ?? "#ff00ff");
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (filled(x, y)) continue;
      const near = (
        [
          [0, 1],
          [-1, 0],
          [1, 0],
          [0, -1],
        ] as const
      )
        .filter(([dx, dy]) => filled(x + dx, y + dy))
        .map(([dx, dy]) => rows[y + dy]![x + dx]!);
      if (!near.length) continue;
      const ch = near[0]!;
      const base = ch === "k" ? "#2a1b1f" : (colors[ch] ?? "#2a1b1f");
      put(x, y, shade(base, 0.38));
    }
  return { width: w, height: h, data };
}

export interface SheetFrame {
  name: string;
  x: number;
  y: number;
}
export function frameName(view: View, pose: Pose, talk: boolean) {
  return `${view}_${pose}${talk ? "_t" : ""}`;
}
/** One sheet per character: columns = poses, rows = view x mouth (closed, talking). */
export function renderSheet(look: Look): {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  frames: SheetFrame[];
} {
  const cols = POSES.length,
    rows = VIEWS.length * 2;
  const width = cols * FRAME_W,
    height = rows * FRAME_H;
  const data = new Uint8ClampedArray(width * height * 4);
  const frames: SheetFrame[] = [];
  let row = 0;
  for (const view of VIEWS)
    for (const talk of [false, true]) {
      for (const [col, pose] of POSES.entries()) {
        const img = colorize(drawFrame(look, view, pose, talk), look);
        const ox = col * FRAME_W,
          oy = row * FRAME_H;
        for (let y = 0; y < FRAME_H; y++)
          for (let x = 0; x < FRAME_W; x++) {
            const s = (y * FRAME_W + x) * 4,
              d = ((oy + y) * width + ox + x) * 4;
            data.set(img.data.subarray(s, s + 4), d);
          }
        frames.push({ name: frameName(view, pose, talk), x: ox, y: oy });
      }
      row++;
    }
  return { width, height, data, frames };
}
