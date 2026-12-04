import { missionDestination, missionBearing } from "./navigation.ts";
import { RoomView } from "./room-view.ts";
import { roomWalkable, roomFeature, nearestShelter } from "./interiors.ts";
import { CONFIG } from "../../../packages/engine/src/config.ts";
import { RESIDENTS, residentPosition } from "./expansion.ts";
import Phaser from "phaser";
import { paintVillage } from "./map-art.ts";
import atlas from "../../../assets/sprites.json";
import {
  currentPhase,
  currentSeason,
} from "../../../packages/engine/src/state.ts";
import { npcLocation } from "../../../packages/engine/src/village.ts";
import {
  stepCombat,
  finishEncounter,
} from "../../../packages/engine/src/combat.ts";
import type { CombatState } from "../../../packages/engine/src/combat.ts";
import { content } from "./content.ts";
import type { Session } from "./session.ts";
import { syncNearby } from "./session.ts";
import { MAP, LOCATIONS, NODES, move, distance } from "./world.ts";
import { Actor, LOOKS, playerSheet, registerCharacters } from "./actors.ts";
import type { Dir, PlayerTool } from "./actors.ts";
import { NODE_ICON, findTarget, npcPoints } from "./interaction.ts";
import type { Target } from "./interaction.ts";
import { npcActivity } from "./dialogue.ts";
import { displayKeyLabel, normalizeKeyToken } from "./settings.ts";
import type { UserSettings } from "./settings.ts";

export interface SceneHost {
  session: Session | null;
  paused: boolean;
  capturingKey: boolean;
  settings: UserSettings;
  combat: CombatState | null;
  touch: Set<string>;
  interact(): void;
  refresh(): void;
  togglePause(): void;
  inventory(): void;
  journal(): void;
  worldTick(): void;
  announce(message: string): void;
  /** villager whose conversation panel is open (they face you and move their mouth) */
  talkingTo: string | null;
  /** the scene registers this so the UI can trigger a chop / dig / reach */
  swing?: (tool: PlayerTool, ms?: number) => void;
  /** what E would do right now ("" when nothing) */
  prompt?: (label: string) => void;
}
export class VillageScene extends Phaser.Scene {
  private host: SceneHost;
  private ground!: Phaser.GameObjects.Container;
  private actors!: Phaser.GameObjects.Container;
  private shade!: Phaser.GameObjects.Rectangle;
  private weather!: Phaser.GameObjects.Graphics;
  private shadows!: Phaser.GameObjects.Container;
  private player!: Actor;
  private facing: Dir = "down";
  private swingUntil = 0;
  private swingTool: PlayerTool = "axe";
  private npcs = new Map<string, Actor>();
  private residents = new Map<string, Actor>();
  private compass!: HTMLElement;
  private needle!: HTMLElement;
  private bearing!: HTMLElement;
  private lastBearingUpdate = -Infinity;
  private updateCompass(s: Session, time: number) {
    if (time - this.lastBearingUpdate < 100) return;
    this.lastBearingUpdate = time;
    const target = missionDestination(s, content);
    this.compass.hidden = !target;
    if (!target) return;
    const { degrees, caption, atTarget } = missionBearing(
      s.interior?.position ?? s.position,
      target,
    );
    const rotation = "rotate(" + degrees + "deg)";
    if (this.needle.style.transform !== rotation)
      this.needle.style.transform = rotation;
    if (this.bearing.textContent !== caption)
      this.bearing.textContent = caption;
    if (this.compass.dataset.atTarget !== String(atTarget))
      this.compass.dataset.atTarget = String(atTarget);
  }
  private room!: RoomView;
  private nameLayer!: Phaser.GameObjects.Container;
  private nameLabels = new Map<string, Phaser.GameObjects.Text>();
  private nodes = new Map<string, Phaser.GameObjects.Image>();
  private icons = new Map<string, Phaser.GameObjects.Image>();
  private fx!: Phaser.GameObjects.Graphics;
  private floaters!: Phaser.GameObjects.Container;
  private marker!: Phaser.GameObjects.Container;
  private markerText!: Phaser.GameObjects.Text;
  private lastPrompt = "";
  private campActors: Actor[] = [];
  private campFire!: Phaser.GameObjects.Image;
  private fighter!: Actor;
  private fightLayer!: Phaser.GameObjects.Container;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private pressedTokens = new Set<string>();
  private lastPlayerSheet = "";
  private tickElapsed = 0;
  private combatElapsed = 0;
  private lastSession: Session | null = null;
  private camp!: Phaser.GameObjects.Container;
  private combatLayer!: Phaser.GameObjects.Container;
  private structuresLayer!: Phaser.GameObjects.Container;
  private structuresKey = "";
  constructor(host: SceneHost) {
    super("village");
    this.host = host;
  }
  create() {
    this.compass = document.getElementById("mission-compass")!;
    this.needle = document.getElementById("mission-needle")!;
    this.bearing = document.getElementById("mission-bearing")!;
    for (const [id, rows] of Object.entries(atlas.sprites)) {
      const texture = this.textures.createCanvas(id, 16, 16)!;
      const ctx = texture.context;
      rows.forEach((row, y) =>
        [...row].forEach((pixel, x) => {
          if (pixel !== "0") {
            ctx.fillStyle = atlas.palette[parseInt(pixel, 16)]!;
            ctx.fillRect(x, y, 1, 1);
          }
        }),
      );
      texture.refresh();
    }
    this.ground = this.add.container();
    const mapTexture = this.textures.createCanvas(
      "village_ground",
      MAP.width * 16,
      MAP.height * 16,
    )!;
    paintVillage((x, y, w, h, color) => {
      mapTexture.context.fillStyle = color;
      mapTexture.context.fillRect(x, y, w, h);
    });
    mapTexture.refresh();
    this.ground.add(this.add.image(0, 0, "village_ground").setOrigin(0));
    registerCharacters(this);
    this.room = new RoomView(this);
    this.shadows = this.add.container();
    this.actors = this.add.container();
    for (const n of NODES) {
      const image = this.add
        .image(
          n.x * 16,
          n.y * 16,
          n.def === "iron_vein" ? "stone_outcrop" : n.def,
        )
        .setOrigin(0.5, 0.8)
        .setDepth(n.y * 16 + 3);
      if (n.def === "iron_vein") image.setTint(0xb67343);
      this.nodes.set(n.id, image);
      this.actors.add(image);
      this.shadows.add(
        this.add.image(n.x * 16, n.y * 16 + 3, "shadow").setScale(1.25, 1),
      );
    }
    // villagers: their own sheet, never a tinted copy of someone else
    for (const id of Object.keys(content.npcs)) {
      const look = LOOKS[id] ?? LOOKS.player!;
      this.npcs.set(
        id,
        new Actor(
          this,
          `char_${LOOKS[id] ? id : "player"}`,
          look,
          this.shadows,
          this.actors,
        ),
      );
    }
    for (const r of RESIDENTS)
      this.residents.set(
        r.id,
        new Actor(
          this,
          `char_${r.id}`,
          LOOKS[r.id]!,
          this.shadows,
          this.actors,
        ),
      );
    this.player = new Actor(
      this,
      playerSheet("axe"),
      LOOKS.player!,
      this.shadows,
      this.actors,
    );
    this.nameLayer = this.add.container().setDepth(32);
    for (const person of [
      ...Object.values(content.npcs),
      ...RESIDENTS,
      { id: "player", name: "You" },
    ]) {
      const label = this.add
        .text(0, 0, person.name, {
          fontFamily: "monospace",
          fontSize: "8px",
          color: person.id === "player" ? "#ffdc89" : "#fff4d8",
          backgroundColor: "#162929",
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5, 1);
      this.nameLayer.add(label);
      this.nameLabels.set(person.id, label);
    }
    // collectables hover above their node with a soft halo so they read at a glance
    this.floaters = this.add.container().setDepth(5);
    this.fx = this.add.graphics().setDepth(4);
    for (const n of NODES)
      this.icons.set(
        n.id,
        this.add.image(n.x * 16, n.y * 16 - 21, NODE_ICON[n.def]!),
      );
    for (const icon of this.icons.values()) this.floaters.add(icon);
    this.marker = this.add.container().setDepth(6).setVisible(false);
    this.markerText = this.add
      .text(0, 0, displayKeyLabel(this.host.settings.bindings.interact), {
        fontFamily: "monospace",
        fontSize: "8px",
        color: "#f5d88b",
      })
      .setOrigin(0.5);
    this.marker.add([
      this.add.rectangle(0, 0, 15, 11, 0x142d32).setStrokeStyle(1, 0xf5d88b),
      this.markerText,
    ]);
    this.host.swing = (tool, ms = 460) => {
      this.swingTool = tool;
      this.swingUntil = this.time.now + ms;
    };
    this.camp = this.add.container();
    const night = this.add.rectangle(192, 128, 1600, 1600, 0x142d32);
    this.camp.add(night);
    for (let i = 0; i < 40; i++) {
      this.camp.add(
        this.add
          .image(((i * 73) % 700) - 160, 55 + ((i * 47) % 150), "oak_tree")
          .setScale(2)
          .setTint(0x66825a),
      );
    }
    this.camp.add(this.add.ellipse(192, 180, 110, 30, 0x947858, 0.25));
    this.campFire = this.add.image(192, 166, "fire").setScale(3);
    this.camp.add(this.campFire);
    // the traveller and the stranger who feeds the fire, at 2x like the old camp art
    const traveller = new Actor(
      this,
      playerSheet("axe"),
      LOOKS.player!,
      this.camp,
      this.camp,
    );
    const stranger = new Actor(
      this,
      "char_wren",
      LOOKS.wren!,
      this.camp,
      this.camp,
    );
    for (const [a, x] of [
      [traveller, 156],
      [stranger, 230],
    ] as const) {
      a.setPosition(x, 184);
      a.sprite.setScale(2);
      a.shadow.setScale(2);
    }
    this.campActors = [traveller, stranger];
    this.fightLayer = this.add
      .container()
      .setScrollFactor(0)
      .setDepth(21)
      .setVisible(false);
    this.fighter = new Actor(
      this,
      playerSheet("sword"),
      LOOKS.player!,
      this.fightLayer,
      this.fightLayer,
    );
    this.combatLayer = this.add.container().setScrollFactor(0).setDepth(20);
    this.structuresLayer = this.add.container();
    this.shade = this.add
      .rectangle(0, 0, 384, 256, 0x142d32, 0)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(30);
    this.weather = this.add.graphics().setScrollFactor(0).setDepth(31);
    if (this.input.keyboard) {
      this.keys = this.input.keyboard.addKeys(
        "W,A,S,D,UP,DOWN,LEFT,RIGHT,E,I,J,ESC,SPACE,SHIFT",
        true,
      ) as typeof this.keys;
      this.input.keyboard.on("keydown", (event: KeyboardEvent) => {
        if (this.host.capturingKey) return;
        const token =
          normalizeKeyToken(event.code) ?? normalizeKeyToken(event.key);
        if (!token) return;
        this.pressedTokens.add(token);
        const typing = ["INPUT", "TEXTAREA"].includes(
          document.activeElement?.tagName ?? "",
        );
        if (typing) return;
        const b = this.host.settings.bindings;
        if (token === b.interact && !this.host.paused) this.host.interact();
        else if (token === b.inventory) this.host.inventory();
        else if (token === b.journal) this.host.journal();
        else if (token === b.pause) this.host.togglePause();
      });
      this.input.keyboard.on("keyup", (event: KeyboardEvent) => {
        const token =
          normalizeKeyToken(event.code) ?? normalizeKeyToken(event.key);
        if (token) this.pressedTokens.delete(token);
      });
      window.addEventListener("blur", () => {
        this.pressedTokens.clear();
      });
    }
    this.cameras.main.setRoundPixels(true);
    this.game.canvas.setAttribute(
      "aria-label",
      "Hollowmere village. Move with WASD or arrow keys; E interacts.",
    );
    this.game.canvas.setAttribute("role", "img");
  }
  /** Floating markers: each collectable hovers, glows and twinkles; it leaps when you are in reach. */
  private animateCollectables(time: number, s: Session) {
    const reduce = this.host.settings.reducedMotion;
    NODES.forEach((n, i) => {
      const icon = this.icons.get(n.id)!;
      const live = s.state.nodes[n.id]!.usesLeft > 0;
      icon.setVisible(live);
      if (!live) return;
      const near = distance(s.position, n) < 1.8;
      const bob = reduce
        ? 0
        : Math.round(
            Math.sin(time / (near ? 220 : 380) + i * 1.7) * (near ? 3 : 2),
          );
      const x = n.x * 16,
        y = n.y * 16 - 21 + bob;
      icon.setPosition(x, y);
      const pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(time / 500 + i);
      this.fx.fillStyle(0xf5d88b, (near ? 0.38 : 0.16) + pulse * 0.1);
      this.fx.fillEllipse(x, y + 1, near ? 20 : 16, near ? 15 : 12);
      // non-color shape cue for iron veins so ore is distinct from stone without colour
      if (n.def === "iron_vein") {
        this.fx.fillStyle(0xf5d88b, 1);
        this.fx.fillRect(n.x * 16 - 3, n.y * 16 - 6, 2, 2);
        this.fx.fillRect(n.x * 16 + 2, n.y * 16 - 4, 2, 2);
      }
      // a small twinkle every few seconds
      if (!reduce && (time / 1000 + i * 0.37) % 2.6 < 0.3) {
        const k = i % 2 ? 7 : -7;
        this.fx.fillStyle(0xfff4d0, 1);
        this.fx.fillRect(x + k - 1, y - 5, 3, 1);
        this.fx.fillRect(x + k, y - 6, 1, 3);
      }
    });
  }
  /** The "E" bubble over whatever interact would act on, plus the text for the UI prompt. */
  private updateMarker(
    time: number,
    s: Session,
    points: Map<string, { x: number; y: number }>,
  ) {
    const t: Target | null =
      this.host.combat || this.host.paused ? null : findTarget(s, content);
    const label = t?.label ?? "";
    if (label !== this.lastPrompt) {
      this.lastPrompt = label;
      this.host.prompt?.(label);
    }
    if (!t) return void this.marker.setVisible(false);
    let x = 0,
      y = 0;
    if (t.kind === "field") {
      const p = LOCATIONS[t.location]!;
      x = p.x * 16;
      y = p.y * 16 - 24;
    } else if (t.kind === "door") {
      const at = nearestShelter(s)[1];
      x = at.x * 16;
      y = at.y * 16 - 23;
    } else if (t.kind === "npc" || t.kind === "resident") {
      const p = points.get(t.id);
      if (!p) return void this.marker.setVisible(false);
      x = p.x + 13;
      y = p.y - 14;
    } else if (t.kind === "node") {
      const n = NODES.find((q) => q.id === t.id)!;
      x = n.x * 16;
      y = n.y * 16 - 34;
    } else {
      x = LOCATIONS.forest_edge!.x * 16;
      y = LOCATIONS.forest_edge!.y * 16 - 20;
    }
    const keyBadge = displayKeyLabel(this.host.settings.bindings.interact);
    if (this.markerText.text !== keyBadge) this.markerText.setText(keyBadge);
    const bob = this.host.settings.reducedMotion
      ? 0
      : Math.sin(time / 260) * 1.5;
    this.marker.setPosition(Math.round(x), Math.round(y + bob));
    this.marker.setVisible(true);
  }
  override update(time: number, delta: number) {
    const perfStart = performance.now();
    const h = this.host,
      s = h.session;
    // Let Phaser prevent scrolling after it has received the event. A separate
    // window preventDefault handler makes its keyboard manager drop the input.
    if (s && !h.paused) this.input.keyboard?.enableGlobalCapture();
    else this.input.keyboard?.disableGlobalCapture();
    if (s && !h.paused && !h.combat && s.state.player.alive)
      this.updateCompass(s, time);
    else {
      this.compass.hidden = true;
      this.lastBearingUpdate = -Infinity;
    }
    this.room.layer.setVisible(false);
    this.camp.setVisible(!s);
    this.ground.setVisible(!!s);
    this.shadows.setVisible(!!s);
    this.actors.setVisible(!!s);
    this.nameLayer.setVisible(!!s && !h.combat);
    this.floaters.setVisible(!!s);
    this.fx.setVisible(!!s);
    this.structuresLayer.setVisible(!!s);
    if (this.combatLayer.length > 0) this.combatLayer.removeAll(true);
    this.fightLayer.setVisible(false);
    this.weather.clear();
    this.fx.clear();
    // the view can be wider than 384 now; keep fixed-size layers centred on it
    const W = this.scale.width,
      H = this.scale.height,
      off = (W - 384) / 2,
      top = (H - 256) / 2;
    this.camp.setPosition(off, top);
    this.combatLayer.setPosition(off, top);
    this.fightLayer.setPosition(off, top);
    this.shade.setSize(W, H);
    if (!s) {
      this.cameras.main.setScroll(0, 0);
      this.shade.setAlpha(0);
      this.marker.setVisible(false);
      // the title screen's camp is alive too: breathing, a flickering fire, the stranger talking
      this.campActors[0]?.update(time, { dir: "right", phase: 0 });
      this.campActors[1]?.update(time, {
        dir: "left",
        phase: 260,
        talking: Math.floor(time / 2600) % 3 === 0,
      });
      this.campFire.setAlpha(Math.floor(time / 90) % 3 ? 1 : 0.86);
      this.campFire.setScale(3, Math.floor(time / 140) % 2 ? 3 : 3.2);
      return;
    }
    if (s !== this.lastSession) {
      this.tickElapsed = 0;
      this.combatElapsed = 0;
      this.lastSession = s;
      this.structuresKey = "";
    }
    const structuresKey = JSON.stringify([s.builtAt, s.journey.monuments]);
    if (structuresKey !== this.structuresKey) {
      this.structuresKey = structuresKey;
      this.structuresLayer.removeAll(true);
      for (const m of s.journey.monuments) {
        const p = LOCATIONS[m.location];
        if (p) {
          this.structuresLayer.add(
            this.add
              .image(p.x * 16 + 5, p.y * 16 + 5, "stone_outcrop")
              .setTint(0xc5aa79),
          );
          this.structuresLayer.add(
            this.add
              .text(p.x * 16 + 5, p.y * 16 - 4, "✦", {
                fontFamily: "monospace",
                fontSize: "8px",
                color: "#f5d88b",
              })
              .setOrigin(0.5),
          );
        }
      }
      for (const building of s.state.structures) {
        const p = s.builtAt[building.id];
        if (!p) continue;
        this.structuresLayer.add(
          this.add.image(
            p.x * 16,
            p.y * 16,
            building.kind === "campfire" ? "fire" : building.kind,
          ),
        );
      }
    }
    const b = h.settings.bindings;
    const down = (...keys: string[]) =>
      keys.some(
        (k) =>
          this.keys[k]?.isDown || this.pressedTokens.has(k) || h.touch.has(k),
      );
    let dx = Number(down(b.right, "RIGHT")) - Number(down(b.left, "LEFT")),
      dy = Number(down(b.down, "DOWN")) - Number(down(b.up, "UP"));
    if (s.interior) {
      const room = s.interior,
        p = room.position;
      const moving = !h.paused && !!(dx || dy);
      if (!h.paused && s.state.player.alive) {
        const step = (Math.min(delta, 50) * 0.004) / (Math.hypot(dx, dy) || 1);
        if (roomWalkable(room.id, { x: p.x + dx * step, y: p.y }))
          p.x += dx * step;
        if (roomWalkable(room.id, { x: p.x, y: p.y + dy * step }))
          p.y += dy * step;
        if (moving)
          this.facing = dx
            ? dx < 0
              ? "left"
              : "right"
            : dy < 0
              ? "up"
              : "down";
        this.tickElapsed += Math.min(delta, 100);
        if (this.tickElapsed >= CONFIG.tickSeconds * 1000) {
          this.tickElapsed -= CONFIG.tickSeconds * 1000;
          h.worldTick();
        }
      }
      this.ground.setVisible(false);
      this.shadows.setVisible(false);
      this.actors.setVisible(false);
      this.nameLayer.setVisible(false);
      this.structuresLayer.setVisible(false);
      this.floaters.setVisible(false);
      this.marker.setVisible(false);
      this.shade.setAlpha(0);
      this.cameras.main.setScroll(0, 0);
      this.room.draw(room.id, p, this.facing, moving, time, W, H);
      const feature = roomFeature(room.id, p);
      const hint = h.paused
        ? ""
        : feature === "B"
          ? "Sleep in bed"
          : feature === "H"
            ? "Visit the hearth"
            : feature === "D"
              ? "Leave through the door"
              : "Walk to the bed, hearth or door";
      if (hint !== this.lastPrompt) {
        this.lastPrompt = hint;
        h.prompt?.(hint);
      }
      this.game.canvas.dataset.nearby = "";
      return;
    }
    if (!h.paused && s.state.player.alive) {
      if (h.combat) {
        this.combatElapsed += Math.min(delta, 100);
        while (this.combatElapsed >= 50 && h.combat) {
          this.combatElapsed -= 50;
          const healthBefore = h.combat.player.hp;
          stepCombat(h.combat, content, {
            move: { x: dx, y: dy },
            attack: down(b.strike, "SPACE"),
            dodge: down(b.dodge, "SHIFT"),
          });
          if (h.combat.over === "ongoing" && h.combat.player.hp < healthBefore)
            h.refresh();
          if (h.combat.over !== "ongoing") {
            const outcome = h.combat.over;
            finishEncounter(s.state, content, h.combat);
            h.combat = null;
            h.announce(
              outcome === "won"
                ? "The wolf falls back. Any spoils are in your satchel."
                : "The wolf has overcome you.",
            );
            h.refresh();
          }
        }
      } else {
        const length = Math.hypot(dx, dy) || 1;
        const speed = Math.min(delta, 50) * 0.004;
        s.position = move(
          s.position,
          (dx / length) * speed,
          (dy / length) * speed,
        );
        syncNearby(s, content);
        this.tickElapsed += Math.min(delta, 100);
        if (this.tickElapsed >= CONFIG.tickSeconds * 1000) {
          this.tickElapsed -= CONFIG.tickSeconds * 1000;
          h.worldTick();
        }
      }
    }
    // face the way you walk; hold the last direction when you stop
    if (dx || dy)
      this.facing =
        Math.abs(dx) >= Math.abs(dy)
          ? dx < 0
            ? "left"
            : "right"
          : dy < 0
            ? "up"
            : "down";
    const swinging = time < this.swingUntil;
    const nextSheet = playerSheet(swinging ? this.swingTool : "axe");
    if (nextSheet !== this.lastPlayerSheet) {
      this.player.useSheet(nextSheet);
      this.lastPlayerSheet = nextSheet;
    }
    const feetX = s.position.x * 16,
      feetY = s.position.y * 16 + 7;
    this.player.setPosition(feetX, feetY);
    this.player.sprite.setDepth(Math.round(feetY));
    this.player.update(time, {
      dir: this.facing,
      moving: !!(dx || dy) && !h.paused && !h.combat && !swinging,
      working: swinging,
    });
    this.player.setVisible(!h.combat);
    this.cameras.main.setScroll(
      Phaser.Math.Clamp(
        this.player.sprite.x - this.scale.width / 2,
        0,
        MAP.width * 16 - this.scale.width,
      ),
      Phaser.Math.Clamp(
        this.player.sprite.y - H / 2 - 7,
        0,
        MAP.height * 16 - H,
      ),
    );
    const points = npcPoints(s, content);
    let phaseSeed = 0;
    for (const [id, actor] of this.npcs) {
      phaseSeed += 370;
      const p = points.get(id);
      actor.setVisible(!!p);
      if (!p) continue;
      actor.setPosition(p.x, p.y);
      actor.sprite.setDepth(Math.round(p.y));
      // turn to the player when close or in conversation; otherwise glance about
      const vx = feetX - p.x,
        vy = feetY - p.y;
      const talking = h.talkingTo === id;
      const near = talking || Math.hypot(vx, vy) < 64;
      const glance: Dir[] = ["down", "down", "left", "down", "right", "down"];
      const dir: Dir = near
        ? Math.abs(vx) > Math.abs(vy)
          ? vx < 0
            ? "left"
            : "right"
          : vy < 0
            ? "up"
            : "down"
        : (glance[Math.floor((time + phaseSeed * 7) / 2400) % glance.length] ??
          "down");
      const hasTool = (LOOKS[id]?.workTool ?? "none") !== "none";
      actor.update(time, {
        dir,
        talking,
        phase: phaseSeed,
        working: !near && hasTool && npcActivity(s, content, id) === "working",
      });
    }
    for (const r of RESIDENTS) {
      const actor = this.residents.get(r.id)!;
      const p = residentPosition(r, s);
      const x = p.x * 16,
        y = p.y * 16;
      points.set(r.id, { x, y });
      actor.setPosition(x, y);
      actor.sprite.setDepth(y);
      actor.update(time, {
        dir: feetX < x ? "left" : "right",
        talking: h.talkingTo === r.id,
        phase: r.home.x * 73,
      });
    }
    if (this.nameLayer.visible) {
      points.set("player", { x: feetX, y: feetY });
      const placed: Phaser.GameObjects.Text[] = [];
      for (const [id, label] of this.nameLabels) {
        const point = points.get(id);
        label.setVisible(!!point);
        if (!point) continue;
        const x = Math.round(point.x);
        let y = Math.round(point.y - 24);
        // Stack nameplates when the evening schedule brings several villagers together.
        while (
          placed.some(
            (other) =>
              Math.abs(x - other.x) < (label.width + other.width) / 2 + 1 &&
              y > other.y - other.height - 1 &&
              y - label.height < other.y + 1,
          )
        )
          y -= label.height + 1;
        label.setPosition(x, y);
        placed.push(label);
      }
    }
    this.actors.sort("depth");
    this.animateCollectables(time, s);
    this.updateMarker(time, s, points);
    for (const [id, image] of this.nodes)
      image.setAlpha(s.state.nodes[id]!.usesLeft > 0 ? 1 : 0.25);
    const phase = currentPhase(s.state);
    this.shade.setAlpha(
      phase === "night"
        ? 0.57
        : phase === "evening"
          ? 0.28
          : phase === "morning"
            ? 0.08
            : 0,
    );
    const weather = s.state.weather;
    if (weather === "rain" || weather === "snow" || weather === "blizzard") {
      this.weather.fillStyle(weather === "rain" ? 0x6a929b : 0xb2c7c2, 0.65);
      for (let i = 0; i < 45; i++) {
        const x = (i * 73 + time * 0.012) % W,
          y = (i * 47 + time * (weather === "rain" ? 0.14 : 0.025)) % H;
        this.weather.fillRect(
          Math.floor(x),
          Math.floor(y),
          1,
          weather === "rain" ? 5 : 2,
        );
      }
    } else if (weather === "fog")
      this.weather.fillStyle(0xb2c7c2, 0.15).fillRect(0, 0, W, H);
    if (currentSeason(s.state) === "winter")
      for (const image of this.nodes.values()) image.setTint(0xb2c7c2);
    else for (const image of this.nodes.values()) image.clearTint();
    if (h.combat) {
      this.shade.setAlpha(0);
      const c = h.combat;
      this.combatLayer.add(this.add.rectangle(192, 128, 1600, 1600, 0x244644));
      this.combatLayer.add(
        this.add.text(
          12,
          15,
          `WOLF ENCOUNTER  •  HEALTH ${Math.ceil(c.player.hp)}`,
          { fontFamily: "monospace", fontSize: "10px", color: "#f5d88b" },
        ),
      );
      const foes = c.enemies.filter((e) => e.hp > 0);
      const foe = foes[0];
      const fdx = foe ? foe.pos.x - c.player.pos.x : 0,
        fdy = foe ? foe.pos.y - c.player.pos.y : 1;
      const fdir: Dir =
        Math.abs(fdx) >= Math.abs(fdy)
          ? fdx < 0
            ? "left"
            : "right"
          : fdy < 0
            ? "up"
            : "down";
      this.fightLayer.setVisible(true);
      this.fighter.setPosition(
        192 + c.player.pos.x * 12,
        136 + c.player.pos.y * 12,
      );
      this.fighter.update(time, {
        dir: fdir,
        moving: !!(dx || dy),
        working: down(b.strike, "SPACE"),
      });
      for (const w of foes) {
        const wolf = this.add.image(
          192 + w.pos.x * 12,
          128 + w.pos.y * 12 + (Math.floor(time / 180) % 2 ? -1 : 0),
          "wolf",
        );
        wolf.setFlipX(w.pos.x > c.player.pos.x);
        this.combatLayer.add(wolf);
      }
      this.combatLayer.add(
        this.add.text(
          12,
          225,
          `Move • ${displayKeyLabel(b.strike)} strike • ${displayKeyLabel(b.dodge)} dodge`,
          {
            fontFamily: "monospace",
            fontSize: "10px",
            color: "#d8c79a",
          },
        ),
      );
    }
    // This attribute contains only a public interaction hint, never private bible fields.
    const nearest = NODES.find(
      (n) => distance(s.position, n) < 1.8 && s.state.nodes[n.id]!.usesLeft > 0,
    );
    if (this.game.canvas.dataset.nearby !== (nearest?.id ?? ""))
      this.game.canvas.dataset.nearby = nearest?.id ?? "";
    const perfMs = performance.now() - perfStart;
    const perfWin = window as unknown as {
      __hollowmerePerf?: {
        frames: number;
        totalMs: number;
        maxMs: number;
        lastMs: number;
      };
    };
    const rec = (perfWin.__hollowmerePerf ??= {
      frames: 0,
      totalMs: 0,
      maxMs: 0,
      lastMs: 0,
    });
    rec.frames++;
    rec.totalMs += perfMs;
    rec.lastMs = perfMs;
    if (perfMs > rec.maxMs) rec.maxMs = perfMs;
  }
}
