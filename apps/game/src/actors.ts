/** Phaser-side glue: character sprite sheets, animated actors and floating collectables. */
import Phaser from "phaser";
import chars from "../../../assets/characters.json";
import { FRAME_H, FRAME_W, frameName, renderSheet } from "./characters.ts";
import type { Look, Pose, View } from "./characters.ts";

export const LOOKS = chars.characters as unknown as Record<string, Look>;
export type Dir = "down" | "up" | "left" | "right";
/** The player swings a different tool per job, so each tool gets its own sheet. */
export const PLAYER_TOOLS = ["axe", "pick", "sword", "none"] as const;
export type PlayerTool = (typeof PLAYER_TOOLS)[number];

const sheetKey = (id: string) => `char_${id}`;
export const playerSheet = (tool: PlayerTool) =>
  tool === "axe" ? sheetKey("player") : sheetKey(`player_${tool}`);

function register(scene: Phaser.Scene, key: string, look: Look) {
  if (scene.textures.exists(key)) return;
  const sheet = renderSheet(look);
  const tex = scene.textures.createCanvas(key, sheet.width, sheet.height)!;
  const pixels = new Uint8ClampedArray(sheet.data);
  tex.context.putImageData(
    new ImageData(pixels, sheet.width, sheet.height),
    0,
    0,
  );
  for (const f of sheet.frames) tex.add(f.name, 0, f.x, f.y, FRAME_W, FRAME_H);
  tex.refresh();
}

/** Draws every sheet once, up front. Nothing is generated inside the frame loop. */
export function registerCharacters(scene: Phaser.Scene) {
  for (const [id, look] of Object.entries(LOOKS))
    register(scene, sheetKey(id), look);
  const player = LOOKS.player!;
  for (const tool of PLAYER_TOOLS)
    if (tool !== "axe")
      register(scene, playerSheet(tool), { ...player, workTool: tool });
  // soft pixel-ellipse contact shadow
  if (!scene.textures.exists("shadow")) {
    const tex = scene.textures.createCanvas("shadow", 16, 6)!;
    const rows: [number, number, number][] = [
      [4, 8, 0.16],
      [2, 12, 0.26],
      [1, 14, 0.32],
      [2, 12, 0.26],
      [4, 8, 0.16],
    ];
    rows.forEach(([x, w, a], y) => {
      tex.context.fillStyle = `rgba(10,24,28,${a})`;
      tex.context.fillRect(x, y, w, 1);
    });
    tex.refresh();
  }
}

export interface ActorState {
  dir: Dir;
  moving?: boolean;
  /** a work swing (chopping, hammering, striking) */
  working?: boolean;
  talking?: boolean;
  /** extra milliseconds of phase so neighbours do not breathe in sync */
  phase?: number;
}

/** A character sprite with its shadow. Frames are chosen from state, never tinted. */
export class Actor {
  readonly sprite: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Image;
  private sheet: string;
  private idleMs: number;
  constructor(
    scene: Phaser.Scene,
    sheet: string,
    look: Look,
    shadows: Phaser.GameObjects.Container,
    parent: Phaser.GameObjects.Container,
  ) {
    this.sheet = sheet;
    this.idleMs = look.idleMs ?? 520;
    this.shadow = scene.add.image(0, 0, "shadow");
    shadows.add(this.shadow);
    this.sprite = scene.add.image(
      0,
      0,
      sheet,
      frameName("down", "idle0", false),
    );
    this.sprite.setOrigin(0.5, 23 / FRAME_H);
    parent.add(this.sprite);
  }
  useSheet(sheet: string) {
    this.sheet = sheet;
  }
  setPosition(x: number, y: number) {
    this.sprite.setPosition(Math.round(x), Math.round(y));
    this.shadow.setPosition(Math.round(x), Math.round(y) - 1);
    return this;
  }
  setVisible(v: boolean) {
    this.sprite.setVisible(v);
    this.shadow.setVisible(v);
  }
  update(time: number, st: ActorState) {
    const t = time + (st.phase ?? 0);
    const view: View =
      st.dir === "down" ? "down" : st.dir === "up" ? "up" : "side";
    let pose: Pose;
    if (st.working) pose = Math.floor(t / 210) % 2 ? "work1" : "work0";
    else if (st.moving) pose = `walk${Math.floor(t / 115) % 4}` as Pose;
    else pose = Math.floor(t / this.idleMs) % 2 ? "idle1" : "idle0";
    const talk = !!st.talking && Math.floor(t / 150) % 2 === 0;
    this.sprite.setTexture(this.sheet, frameName(view, pose, talk));
    this.sprite.setFlipX(st.dir === "right");
    // the shadow tightens a little at the top of each step
    this.shadow.setScale(st.moving && Math.floor(t / 115) % 2 ? 0.88 : 1, 1);
  }
}
