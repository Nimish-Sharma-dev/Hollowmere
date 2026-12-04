import Phaser from "phaser";
import { floorPlan } from "./interiors.ts";
import { Actor, LOOKS, playerSheet } from "./actors.ts";
import type { Dir } from "./actors.ts";
import type { Point } from "./world.ts";

export class RoomView {
  readonly layer: Phaser.GameObjects.Container;
  private floor: Phaser.GameObjects.Graphics;
  private traveller: Actor;
  private current = "";
  constructor(scene: Phaser.Scene) {
    this.layer = scene.add
      .container()
      .setDepth(35)
      .setScrollFactor(0)
      .setVisible(false);
    this.floor = scene.add.graphics();
    this.layer.add(this.floor);
    this.traveller = new Actor(
      scene,
      playerSheet("none"),
      LOOKS.player!,
      this.layer,
      this.layer,
    );
  }
  draw(
    id: string,
    position: Point,
    dir: Dir,
    moving: boolean,
    time: number,
    w: number,
    h: number,
  ) {
    const scale = Math.min(1, (w - 6) / 176, (h - 6) / 112);
    this.layer
      .setScale(scale)
      .setPosition(
        Math.round((w - 176 * scale) / 2),
        Math.round((h - 112 * scale) / 2),
      )
      .setVisible(true);
    if (this.current !== id) {
      this.current = id;
      const g = this.floor;
      g.clear();
      const rect = (
        x: number,
        y: number,
        width: number,
        height: number,
        color: number,
      ) => g.fillStyle(color).fillRect(x, y, width, height);
      const plan = floorPlan(id);
      plan.forEach((row, y) =>
        [...row].forEach((tile, x) => {
          const l = x * 16,
            t = y * 16;
          rect(l, t, 16, 16, (x + y) % 2 ? 0x78553d : 0x805d43);
          for (let k = 0; k < 16; k += 4) rect(l, t + k, 16, 1, 0x644632);
          if (tile === "#") {
            rect(l, t, 16, 16, 0x4c3c38);
            rect(l, t, 16, 2, 0xa78058);
            rect(l + 1, t + 3, 14, 8, 0x695143);
            if (y === 0 && (x === 3 || x === 7)) {
              rect(l + 2, t + 3, 11, 9, 0x9abac0);
              rect(l + 7, t + 3, 1, 9, 0x483b35);
              rect(l + 2, t + 7, 11, 1, 0x483b35);
            }
          } else if (tile === "B") {
            const left = row[x - 1] !== "B",
              top = plan[y - 1]?.[x] !== "B";
            rect(l, t, 16, 16, 0x4b342d);
            rect(l + (left ? 2 : 0), t, 14, 15, 0x55776c);
            if (top) rect(l + (left ? 3 : 0), t + 1, 13, 5, 0xe2d3ac);
            else rect(l, t + 10, 16, 2, 0xb5a472);
          } else if (tile === "H") {
            rect(l, t, 16, 16, 0x615953);
            rect(l + 2, t + 3, 12, 11, 0x302c2a);
            rect(l + 4, t + 8, 8, 5, 0xd77944);
            rect(l + 7, t + 5, 3, 7, 0xffcb70);
          } else if (tile === "T") {
            rect(l + 2, t + 2, 12, 13, 0x4a3428);
            rect(l, t + 1, 16, 10, 0xac8457);
            rect(l + 5, t + 3, 5, 4, 0xdacaa2);
          } else if (tile === "D") {
            rect(l, t + 7, 16, 4, 0xd4ae74);
          }
        }),
      );
      rect(65, 64, 45, 15, 0x794541);
      rect(68, 67, 39, 9, 0xac7560);
    }
    this.traveller.setPosition(position.x * 16, position.y * 16);
    this.traveller.update(time, { dir, moving });
  }
}
