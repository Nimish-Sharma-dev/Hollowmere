import Phaser from "phaser";
import "./style.css";
import { VillageScene } from "./scene.ts";
import type { SceneHost } from "./scene.ts";
import { content } from "./content.ts";
import {
  act,
  loadSession,
  newSession,
  nearbyNpcs,
  saveSession,
} from "./session.ts";
import type { Session } from "./session.ts";
import { QUESTIONS } from "../../../packages/onboarding/src/questions.ts";
import type { Answers } from "../../../packages/onboarding/src/questions.ts";
import { prepareRun } from "../../../packages/onboarding/src/onboarding.ts";
import type { StoryTransport } from "../../../packages/onboarding/src/onboarding.ts";
import { makeLore } from "../../../packages/director/src/lore.ts";
import { profileKeyOf } from "../../../packages/director/src/bible.ts";
import type { RecentRun } from "../../../packages/director/src/fingerprint.ts";
import {
  currentDay,
  currentPhase,
  currentSeason,
} from "../../../packages/engine/src/state.ts";
import { startEncounter } from "../../../packages/engine/src/combat.ts";
import { count } from "../../../packages/engine/src/inventory.ts";
import { NODES, distance, LOCATIONS } from "./world.ts";
import {
  dialogueOptions,
  npcStatus,
  speak,
  stageDirection,
} from "./dialogue.ts";
import { NODE_TOOL } from "./interaction.ts";
import { HearthAudio } from "./audio.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const overlay = $("overlay"),
  notice = $("notice");
const SAVE = "hollowmere.save.v1",
  HISTORY = "hollowmere.history.v1";
const audio = new HearthAudio();
let modal = false;
let pausedByUser = false;
let generation = 0;
const host: SceneHost = {
  session: null,
  paused: true,
  combat: null,
  touch: new Set(),
  talkingTo: null,
  prompt: (label) => {
    const el = document.getElementById("prompt");
    if (el) {
      el.textContent = label ? `E · ${label}` : "";
      el.hidden = !label;
    }
  },
  interact,
  refresh,
  togglePause,
  announce: setNotice,
  inventory: () => inventory(),
  worldTick() {
    if (host.session) {
      act(host.session, content, { type: "wait", ticks: 1 });
      refresh();
    }
  },
};
let game: Phaser.Game;
function setNotice(text: string) {
  notice.textContent = text;
}
function button(label: string, fn: () => void, className = "") {
  const b = document.createElement("button");
  b.textContent = label;
  b.className = className;
  b.onclick = fn;
  return b;
}
function panel(title: string, eyebrow: string) {
  overlay.replaceChildren();
  modal = true;
  $("toolbar").inert = true;
  document.querySelector("header")!.inert = true;
  host.paused = true;
  host.touch.clear();
  const el = document.createElement("section");
  el.className = "panel";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", title);
  const small = document.createElement("div");
  small.className = "eyebrow";
  small.textContent = eyebrow;
  const heading = document.createElement("h2");
  heading.textContent = title;
  el.append(small, heading);
  overlay.append(el);
  return el;
}
function paragraph(el: HTMLElement, text: string, cls = "") {
  const p = document.createElement("p");
  p.textContent = text;
  p.className = cls;
  el.append(p);
  return p;
}
function close() {
  host.talkingTo = null;
  overlay.replaceChildren();
  modal = false;
  $("toolbar").inert = false;
  document.querySelector("header")!.inert = false;
  host.paused = pausedByUser || document.hidden;
  host.touch.clear();
  refresh();
}
function readHistory(): { runs: RecentRun[]; lenses: string[] } {
  try {
    const h = JSON.parse(localStorage.getItem(HISTORY) ?? "null");
    if (h && Array.isArray(h.runs) && Array.isArray(h.lenses))
      return {
        runs: h.runs
          .filter(
            (r: Partial<RecentRun> | null) =>
              r &&
              typeof r.profileKey === "string" &&
              r.fingerprint &&
              [
                "crisis_id",
                "antagonist_npc_id",
                "ending_family",
                "tone",
                "twist_id",
              ].every(
                (k) =>
                  typeof (r.fingerprint as unknown as Record<string, unknown>)[
                    k
                  ] === "string",
              ),
          )
          .slice(-30),
        lenses: h.lenses
          .filter(
            (x: unknown) =>
              typeof x === "string" && makeLore().tones.includes(x),
          )
          .slice(-3),
      };
  } catch {
    /* local-only optional history */
  }
  return { runs: [], lenses: [] };
}
function persist() {
  if (!host.session) return false;
  if (host.combat) {
    setNotice("Finish the encounter before saving.");
    return false;
  }
  try {
    localStorage.setItem(SAVE, saveSession(host.session));
    setNotice("Saved on this device. Your village will be here.");
    return true;
  } catch {
    setNotice("The browser could not save. Free some storage and try again.");
    return false;
  }
}
function title() {
  generation++;
  host.session = null;
  host.combat = null;
  pausedByUser = false;
  $("toolbar").hidden = true;
  $("hud").hidden = true;
  $("day").textContent = "A fire. A stranger. A beginning.";
  const el = panel("Hollowmere", "The road ends here");
  el.classList.add("title-panel");
  paragraph(el, "The winter is coming. The village remembers.");
  const choices = document.createElement("div");
  choices.className = "choices";
  choices.append(
    button("Begin your story", () => rules(() => prelude({}, 0)), "primary"),
    button("Explore without the prelude", () =>
      rules(() => {
        launch(newSession(content, null, 42));
        setNotice(
          "Find berries beside the gate. E gathers; the satchel holds your food.",
        );
      }),
    ),
    button("How to play", () => rules(title)),
  );
  try {
    if (localStorage.getItem(SAVE))
      choices.prepend(
        button(
          "Continue saved journey",
          () => {
            try {
              launch(loadSession(localStorage.getItem(SAVE)!, content));
              setNotice("Welcome back.");
            } catch {
              setNotice(
                "This save could not be loaded. It has been kept intact; you can begin a new journey.",
              );
            }
          },
          "primary",
        ),
      );
  } catch {
    setNotice("Device storage is unavailable. You can still play.");
  }
  el.append(choices);
  paragraph(
    el,
    "A small survival story about what we owe each other.",
    "quiet",
  );
}
/** The rules, shown before a new journey begins (and from the title screen any time). */
function rules(next: () => void, back: () => void = title) {
  const el = panel("How to play", "Before you begin");
  const box = document.createElement("div");
  box.className = "rules";
  const section = (heading: string, items: string[]) => {
    const wrap = document.createElement("div");
    const h = document.createElement("h3");
    h.textContent = heading;
    const list = document.createElement("ul");
    for (const text of items) {
      const li = document.createElement("li");
      // **key** marks a keyboard key
      text.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
        if (part.startsWith("**")) {
          const k = document.createElement("kbd");
          k.textContent = part.slice(2, -2);
          li.append(k);
        } else li.append(document.createTextNode(part));
      });
      list.append(li);
    }
    wrap.append(h, list);
    box.append(wrap);
  };
  section("The goal", [
    "Winter is coming. Stay alive, look after Hollowmere, and see what your choices make of the village.",
    "Every run is different: the villagers, their secrets and the trouble that comes are drawn fresh each time.",
  ]);
  section("Keep yourself going", [
    "Watch the four bars along the bottom: health, hunger, warmth and energy.",
    "Hunger and warmth fall with time. Eat from your satchel, stay near a fire or shelter, and wear a coat.",
    "If health reaches zero, the journey ends.",
  ]);
  section("Move and act", [
    "Walk with **W A S D** or the arrow keys. On a phone, use the arrow buttons.",
    "Press **E** (or Interact) next to a tree, berry bush, stone, iron vein or villager. A prompt tells you what will happen.",
    "Floating icons mark things you can collect. Trees need an axe, rock needs a pickaxe, and spent resources grow back in a few days.",
    "**I** opens your satchel to eat, heal or equip. **Esc** pauses.",
  ]);
  section("Make and build", [
    "Craft opens recipes and shelters. Some need a station, so stand near the forge or a fire first.",
    "Rest passes time and restores energy; it is safest by a fire, indoors.",
  ]);
  section("The people", [
    "Talk to villagers with Interact. What you can say depends on who they are, what they are doing, the hour and how much they trust you.",
    "Listen closely: not everyone says what they mean.",
  ]);
  section("Danger", [
    "At the forest edge a wolf may attack. In a fight, move with the keys, **Space** to strike and **Shift** to dodge. A weapon and warm clothes help.",
  ]);
  section("Saving", [
    "Save stores your journey on this device. Pause or save before you leave.",
  ]);
  el.append(
    box,
    button("Got it, let's go", next, "primary"),
    button("Back", back),
  );
}
function prelude(answers: Answers, index: number) {
  const q = QUESTIONS[index]!;
  const el = panel(q.text, "The campfire prelude");
  const progress = document.createElement("div");
  progress.className = "progress";
  for (let i = 0; i < 7; i++) {
    const dot = document.createElement("i");
    if (i <= index) dot.className = "done";
    progress.append(dot);
  }
  el.append(progress);
  paragraph(el, `${index + 1} of 7 · The stranger turns another log.`, "quiet");
  const next = (answer: string) => {
    answers[q.id] = answer;
    if (index < 6) prelude(answers, index + 1);
    else void beginStory(answers);
  };
  if (q.choices) {
    const list = document.createElement("div");
    list.className = "choices";
    for (const c of q.choices) list.append(button(c.label, () => next(c.id)));
    el.append(list);
  } else {
    const label = document.createElement("label");
    label.textContent = "What you left behind";
    label.htmlFor = "past";
    const input = document.createElement("textarea");
    input.id = "past";
    input.maxLength = 120;
    input.rows = 3;
    input.value = answers.past ?? "";
    input.placeholder = "A promise I could not keep.";
    const submit = button(
      "Let the road find you",
      () => {
        if (input.value.trim()) next(input.value.trim());
      },
      "primary",
    );
    submit.disabled = !input.value.trim();
    input.oninput = () => {
      submit.disabled = !input.value.trim();
    };
    el.append(label, input, submit);
    input.focus();
  }
  if (index > 0) el.append(button("Back", () => prelude(answers, index - 1)));
  else el.append(button("Return to title", title));
}
/** Hosts can supply M3's authenticated transport without storing tokens in the game or shipping provider code. */
declare global {
  interface Window {
    hollowmereStoryTransport?: StoryTransport;
  }
}
async function beginStory(answers: Answers) {
  const token = ++generation;
  const el = panel("The embers settle.", "Your road to Hollowmere");
  paragraph(el, "Beyond the trees, someone has left a light on.");
  el.append(
    button("Return to the fire", () => {
      generation++;
      prelude(answers, 6);
    }),
  );
  try {
    const history = readHistory();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const setup = await prepareRun(
      content,
      makeLore(),
      answers,
      seed,
      history.runs,
      history.lenses,
      window.hollowmereStoryTransport,
    );
    if (token !== generation) return;
    const session = newSession(content, setup);
    launch(session);
    try {
      history.runs.push({
        fingerprint: setup.bible.fingerprint,
        profileKey: profileKeyOf(setup.profile),
      });
      history.lenses.push(setup.seedDraw.lens);
      localStorage.setItem(
        HISTORY,
        JSON.stringify({
          runs: history.runs.slice(-30),
          lenses: history.lenses.slice(-3),
        }),
      );
    } catch {
      /* history cannot prevent play */
    }
    const opening = panel(
      makeLore().spawns[setup.bible.start.spawn_id]!.name,
      "Day one",
    );
    paragraph(opening, setup.bible.opening_narration);
    paragraph(
      opening,
      `In your satchel: ${makeLore().kits[setup.bible.start.kit_id]!.name.toLowerCase()} supplies.`,
      "quiet",
    );
    opening.append(
      button(
        "Step into the village",
        () => {
          close();
          persist();
        },
        "primary",
      ),
    );
  } catch {
    if (token === generation) {
      const failure = panel("The road is not ready.", "Campfire");
      paragraph(failure, "Your answers are still here. Try again.");
      failure.append(
        button("Try again", () => void beginStory(answers)),
        button("Back", () => prelude(answers, 6)),
      );
    }
  }
}
function launch(s: Session) {
  host.session = s;
  host.combat = null;
  pausedByUser = false;
  $("toolbar").hidden = false;
  $("hud").hidden = false;
  close();
}
function refresh() {
  const s = host.session;
  if (!s) return;
  $("day").textContent =
    `Day ${currentDay(s.state)} · ${currentPhase(s.state)} · ${currentSeason(s.state)} · ${s.state.weather}`;
  const hud = $("hud");
  hud.replaceChildren();
  for (const [stat, value] of Object.entries(s.state.player.stats)) {
    const box = document.createElement("div");
    box.className = "stat";
    box.append(document.createTextNode(stat));
    const b = document.createElement("b");
    b.textContent = String(Math.round(value));
    const meter = document.createElement("meter");
    meter.min = 0;
    meter.max = 100;
    meter.value = value;
    meter.setAttribute("aria-label", stat);
    box.append(b, meter);
    hud.append(box);
  }
  $("pause").textContent = pausedByUser ? "Resume" : "Pause";
  if (!s.state.player.alive && !modal) {
    const el = panel("The cold road claims you.", "Journey ended");
    paragraph(
      el,
      `You survived until day ${currentDay(s.state)}. Cause: ${(s.state.player.deathCause ?? "the wilderness").replaceAll("_", " ")}.`,
    );
    el.append(button("Return to title", title));
  }
}
function togglePause() {
  if (!host.session) return;
  if (modal) {
    close();
    return;
  }
  pausedByUser = !pausedByUser;
  host.paused = pausedByUser;
  host.touch.clear();
  setNotice(
    pausedByUser ? "Paused. Take your time." : "The village stirs again.",
  );
  refresh();
}
function interact() {
  const s = host.session;
  if (!s || modal || host.combat) return;
  const node = [...NODES]
    .sort((a, b) => distance(s.position, a) - distance(s.position, b))
    .find((n) => distance(s.position, n) < 1.8);
  if (node) {
    const result = act(s, content, { type: "gather", node: node.id });
    if (result.ok) host.swing?.(NODE_TOOL[node.def] ?? "none");
    setNotice(
      result.ok
        ? `Gathered ${content.nodes[node.def]!.name.toLowerCase()}. Check your satchel.`
        : result.reason.replaceAll("_", " "),
    );
    if (result.ok) audio.cue("gather");
    refresh();
    return;
  }
  const npc = nearbyNpcs(s, content)[0];
  if (npc) {
    dialogue(npc);
    return;
  }
  if (distance(s.position, LOCATIONS.forest_edge!) < 3) {
    const el = panel("A wolf watches the tree line.", "Forest edge");
    paragraph(
      el,
      "You can leave it alone, or face it. A weapon and warm clothing help.",
    );
    el.append(
      button("Face the wolf", () => {
        const r = startEncounter(s.state, content, ["wolf"]);
        if (r.ok) {
          host.combat = r.combat;
          close();
        } else setNotice(r.reason);
      }),
      button("Leave it alone", close),
    );
    return;
  }
  setNotice(
    "Move beside a tree, berry bush, stone outcrop, or villager, then interact.",
  );
}
function dialogue(id: string) {
  const s = host.session!;
  const card = content.npcs[id]!;
  const el = panel(card.name, card.title ?? "Villager");
  host.talkingTo = id;
  paragraph(el, npcStatus(s, content, id), "quiet");
  const beat = stageDirection(s, content, id);
  if (beat) paragraph(el, beat, "beat");
  const line = paragraph(el, speak(s, content, id));
  // what you can say depends on who this is, what they are doing, the hour and their trust
  const choices = document.createElement("div");
  choices.className = "choices";
  for (const option of dialogueOptions(s, content, id))
    choices.append(
      button(option.label, () => {
        line.textContent = speak(s, content, id, option.angle);
      }),
    );
  el.append(choices, button("Leave conversation", close));
}
function inventory() {
  const s = host.session;
  if (!s || host.combat) return;
  const el = panel(
    "Your satchel",
    `${s.state.player.inventory.stacks.length} / ${s.state.player.inventory.slots} spaces`,
  );
  const list = document.createElement("div");
  list.className = "scroll";
  for (const stack of s.state.player.inventory.stacks) {
    const def = content.items[stack.item]!;
    const row = document.createElement("div");
    row.className = "item";
    const name = document.createElement("span");
    name.textContent = `${def.name} × ${stack.qty}`;
    row.append(name);
    if (["food", "remedy", "weapon", "clothing"].includes(def.kind)) {
      const type =
        def.kind === "weapon" || def.kind === "clothing" ? "equip" : "use";
      row.append(
        button(type === "equip" ? "Equip" : "Use", () => {
          const result = act(s, content, { type, item: def.id });
          setNotice(
            result.ok
              ? `${def.name}: ${type === "equip" ? "equipped" : "used"}.`
              : result.reason.replaceAll("_", " "),
          );
          inventory();
          refresh();
        }),
      );
    }
    list.append(row);
  }
  el.append(list, button("Back to village", close));
}
function crafting() {
  const s = host.session;
  if (!s || host.combat) return;
  const el = panel("Make what you need", "Crafting & shelter");
  const list = document.createElement("div");
  list.className = "scroll";
  for (const recipe of Object.values(content.recipes)) {
    const row = document.createElement("div");
    row.className = "item";
    const name = document.createElement("span");
    name.textContent = `${content.items[recipe.output.item]!.name} × ${recipe.output.qty} · ${recipe.inputs.map((i) => `${i.qty} ${i.item.replaceAll("_", " ")}`).join(", ")}${recipe.station ? ` · near ${recipe.station}` : ""}`;
    const b = button("Craft", () => {
      const r = act(s, content, { type: "craft", recipe: recipe.id });
      setNotice(
        r.ok
          ? "Crafted and added to your satchel."
          : r.reason.replaceAll("_", " "),
      );
      if (r.ok) audio.cue("craft");
      crafting();
      refresh();
    });
    b.disabled =
      recipe.inputs.some(
        (i) => count(s.state.player.inventory, i.item) < i.qty,
      ) ||
      (!!recipe.station && !s.state.player.nearby.includes(recipe.station));
    row.append(name, b);
    list.append(row);
  }
  for (const structure of Object.values(content.structures)) {
    const row = document.createElement("div");
    row.className = "item";
    const name = document.createElement("span");
    name.textContent = `${structure.name} · ${structure.cost.map((i) => `${i.qty} ${i.item}`).join(", ")}`;
    const b = button("Build", () => {
      const r = act(s, content, { type: "build", structure: structure.id });
      setNotice(
        r.ok ? `${structure.name} built here.` : r.reason.replaceAll("_", " "),
      );
      crafting();
      refresh();
    });
    b.disabled = structure.cost.some(
      (i) => count(s.state.player.inventory, i.item) < i.qty,
    );
    row.append(name, b);
    list.append(row);
  }
  el.append(list, button("Back to village", close));
}
$("interact").onclick = () => interact();
$("inventory").onclick = () => inventory();
$("craft").onclick = () => crafting();
$("save").onclick = persist;
$("pause").onclick = togglePause;
$("rest").onclick = () => {
  if (host.session && !modal && !host.combat) {
    act(host.session, content, { type: "rest", ticks: 12 });
    refresh();
    setNotice(
      "You rest for half an hour. Shelter and a fire keep the cold away.",
    );
  }
};
$("title").onclick = () => {
  if (!host.session) return;
  const el = panel("Leave the village for now?", "Journey");
  paragraph(el, "Save first if you want to return to this moment.");
  el.append(
    button("Save and return to title", () => {
      if (host.combat) {
        setNotice("Finish the encounter before saving.");
        return;
      }
      if (persist()) title();
    }),
    button("Stay", close),
  );
};
$("sound").onclick = () =>
  void audio
    .toggle()
    .then((enabled) => {
      $("sound").textContent = enabled ? "Sound on" : "Sound off";
      $("sound").setAttribute("aria-pressed", String(enabled));
    })
    .catch(() => setNotice("Audio is unavailable in this browser."));
for (const control of document.querySelectorAll<HTMLButtonElement>(
  "[data-key]",
)) {
  control.onpointerdown = (e) => {
    e.preventDefault();
    control.setPointerCapture(e.pointerId);
    host.touch.add(control.dataset.key!);
  };
  control.onpointerup = control.onpointercancel = () =>
    host.touch.delete(control.dataset.key!);
}
window.addEventListener("blur", () => {
  host.touch.clear();
  host.paused = true;
});
window.addEventListener("focus", () => {
  host.paused = modal || pausedByUser;
});
document.addEventListener("visibilitychange", () => {
  host.touch.clear();
  host.paused = document.hidden || modal || pausedByUser;
});
game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 384,
  height: 256,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: "#142d32",
  scale: { mode: Phaser.Scale.NONE },
  scene: [new VillageScene(host)],
  audio: { noAudio: true },
});
const observer = new ResizeObserver(() => {
  const box = $("game");
  const w = box.clientWidth,
    h = box.clientHeight;
  if (!w || !h) return;
  // Integer pixels, with both camera dimensions sized to cover the viewport.
  const scale = Math.max(1, Math.ceil(Math.max(w / 768, h / 576)));
  const width = Math.ceil(w / scale),
    height = Math.ceil(h / scale);
  game.scale.resize(width, height);
  game.canvas.style.width = `${width * scale}px`;
  game.canvas.style.height = `${height * scale}px`;
});
observer.observe($("game"));
window.addEventListener(
  "pagehide",
  () => {
    observer.disconnect();
    void audio.dispose();
    game.destroy(true);
  },
  { once: true },
);
title();
