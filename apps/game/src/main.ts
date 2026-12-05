import { dailyErrands, explorationMission } from "./errands.ts";
import {
  nearbyFieldTask,
  investigate,
  decideReport,
  siteFor,
  chapterOutcome,
} from "./chapters.ts";
import {
  chooseMission,
  crisisBrief,
  briefingReply,
  missionNpc,
  recordDeed,
  storyMission,
  missionText,
  maySkipNight,
  pathFromScores,
  type Path,
} from "./missions.ts";
import { nearestShelter, roomFeature, shelterName } from "./interiors.ts";
import { survivalDamage } from "../../../packages/engine/src/stats.ts";
import { CONFIG } from "../../../packages/engine/src/config.ts";
import bookScenes from "../../../assets/chronicle-scenes.json" with { type: "json" };
import { processEventMemories } from "../../../packages/director/src/memory.ts";
import { paintSprite } from "./map-art.ts";
import { checkEnding } from "./journey.ts";
import {
  DILEMMA_TEMPLATES,
  resolveDilemma,
} from "../../../packages/director/src/dilemmas.ts";
import { generateChronicle } from "../../../packages/director/src/chronicle.ts";
import {
  generateGhostLegend,
  placeGhostMonuments,
} from "../../../packages/director/src/legends.ts";
import type { GhostLegend } from "../../../packages/director/src/legends.ts";
import {
  applyDailyModifier,
  MODIFIER_LIBRARY,
  fallbackDailyModifier,
} from "../../../packages/director/src/daily.ts";
import {
  buildVars,
  applyDialogue,
  checkDialogue,
} from "../../../packages/director/src/dialogue.ts";
import type {
  DialogueOutput,
  DialogueContext,
} from "../../../packages/director/src/dialogue.ts";
import { P4_SCHEMA } from "../../../packages/director/src/schemas.ts";
import { validate } from "../../../packages/director/src/schema.ts";
import { nearbyResident } from "./expansion.ts";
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
  syncNearby,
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
import { adjustTrust } from "../../../packages/engine/src/village.ts";
import { recordArchetypeAction } from "../../../packages/director/src/dilemmas.ts";
import {
  count,
  removeItem,
  addItem,
} from "../../../packages/engine/src/inventory.ts";
import { NODES, distance, LOCATIONS } from "./world.ts";
import {
  dialogueOptions,
  npcStatus,
  greeting,
  topicReply,
  workLabel,
  stageDirection,
} from "./dialogue.ts";
import { NODE_TOOL, findTarget } from "./interaction.ts";
import { HearthAudio } from "./audio.ts";
import { transportClient } from "./transport.ts";
import {
  ACTION_LABELS,
  applySettingsToDocument,
  defaultSettings,
  displayKeyLabel,
  loadSettings,
  normalizeKeyToken,
  saveSettings,
} from "./settings.ts";
import type { BindableAction, TextSize } from "./settings.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const overlay = $("overlay"),
  notice = $("notice");
const SAVE = "hollowmere.save.v1",
  HISTORY = "hollowmere.history.v1";
const audio = new HearthAudio();
let settings = loadSettings();
applySettingsToDocument(settings);
let modal = false;
let pausedByUser = false;
let generation = 0;
const host: SceneHost = {
  session: null,
  paused: true,
  capturingKey: false,
  settings,
  combat: null,
  touch: new Set(),
  talkingTo: null,
  prompt: (label) => {
    const el = document.getElementById("prompt");
    if (el) {
      const key = displayKeyLabel(settings.bindings.interact);
      el.textContent = label ? `${key} · ${label}` : "";
      el.hidden = !label;
    }
  },
  interact,
  refresh,
  togglePause,
  announce: setNotice,
  inventory: () => inventory(),
  journal: () => openJournal(),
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
  host.capturingKey = false;
  host.talkingTo = null;
  overlay.replaceChildren();
  modal = false;
  $("toolbar").inert = false;
  document.querySelector("header")!.inert = false;
  host.paused = pausedByUser || document.hidden;
  host.touch.clear();
  refresh();
}
function syncControlLabels() {
  const interactKbd = $("interact").querySelector("kbd");
  if (interactKbd)
    interactKbd.textContent = displayKeyLabel(settings.bindings.interact);
  const invKbd = $("inventory").querySelector("kbd");
  if (invKbd) invKbd.textContent = displayKeyLabel(settings.bindings.inventory);
  $("touch")
    .querySelector('[data-key="SPACE"]')
    ?.setAttribute(
      "title",
      `Strike (${displayKeyLabel(settings.bindings.strike)})`,
    );
  $("touch")
    .querySelector('[data-key="SHIFT"]')
    ?.setAttribute(
      "title",
      `Dodge (${displayKeyLabel(settings.bindings.dodge)})`,
    );
}
function openSettings(back: () => void = host.session ? close : title) {
  const el = panel("Settings & controls", "Accessibility & input");
  const grid = document.createElement("div");
  grid.className = "settings-grid";

  const sizeRow = document.createElement("div");
  sizeRow.className = "setting-row";
  const sizeLabel = document.createElement("span");
  sizeLabel.textContent = "Text size";
  const sizeButtons = document.createElement("div");
  sizeButtons.className = "row";
  for (const [id, label] of [
    ["normal", "Normal"],
    ["large", "Large"],
    ["xlarge", "XL"],
  ] as [TextSize, string][]) {
    sizeButtons.append(
      button(
        label,
        () => {
          settings.textSize = id;
          applySettingsToDocument(settings);
          saveSettings(settings);
          openSettings(back);
        },
        settings.textSize === id ? "primary" : "",
      ),
    );
  }
  sizeRow.append(sizeLabel, sizeButtons);
  grid.append(sizeRow);

  const contrastRow = document.createElement("div");
  contrastRow.className = "setting-row";
  const contrastLabel = document.createElement("span");
  contrastLabel.textContent = "High contrast & clear borders";
  contrastRow.append(
    contrastLabel,
    button(
      settings.highContrast ? "On" : "Off",
      () => {
        settings.highContrast = !settings.highContrast;
        applySettingsToDocument(settings);
        saveSettings(settings);
        openSettings(back);
      },
      settings.highContrast ? "primary" : "",
    ),
  );
  grid.append(contrastRow);

  const motionRow = document.createElement("div");
  motionRow.className = "setting-row";
  const motionLabel = document.createElement("span");
  motionLabel.textContent = "Reduce motion";
  motionRow.append(
    motionLabel,
    button(
      settings.reducedMotion ? "On" : "Off",
      () => {
        settings.reducedMotion = !settings.reducedMotion;
        applySettingsToDocument(settings);
        saveSettings(settings);
        openSettings(back);
      },
      settings.reducedMotion ? "primary" : "",
    ),
  );
  grid.append(motionRow);

  for (const action of Object.keys(ACTION_LABELS) as BindableAction[]) {
    const row = document.createElement("div");
    row.className = "setting-row";
    const name = document.createElement("span");
    name.textContent = ACTION_LABELS[action];
    const bindBtn = button(displayKeyLabel(settings.bindings[action]), () => {
      host.capturingKey = true;
      bindBtn.textContent = "Press key...";
      const onKey = (ev: KeyboardEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
        const token = normalizeKeyToken(ev.code) ?? normalizeKeyToken(ev.key);
        window.removeEventListener("keydown", onKey, true);
        host.capturingKey = false;
        if (!token) {
          setNotice("Key not supported for binding.");
          openSettings(back);
          return;
        }
        const conflict = (
          Object.keys(settings.bindings) as BindableAction[]
        ).find(
          (other) => other !== action && settings.bindings[other] === token,
        );
        if (conflict) {
          settings.bindings[conflict] = settings.bindings[action];
        }
        settings.bindings[action] = token;
        saveSettings(settings);
        syncControlLabels();
        setNotice(
          `${ACTION_LABELS[action]} bound to ${displayKeyLabel(token)}.`,
        );
        openSettings(back);
      };
      window.addEventListener("keydown", onKey, true);
    });
    bindBtn.setAttribute(
      "aria-label",
      `Remap ${ACTION_LABELS[action]} (${displayKeyLabel(settings.bindings[action])})`,
    );
    row.append(name, bindBtn);
    grid.append(row);
  }

  el.append(
    grid,
    button("Reset defaults", () => {
      settings = defaultSettings();
      host.settings = settings;
      applySettingsToDocument(settings);
      saveSettings(settings);
      syncControlLabels();
      setNotice("Settings reset to defaults.");
      openSettings(back);
    }),
    button("Back", back, "primary"),
  );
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
  $("objective").hidden = true;
  $("survival-warning").hidden = true;
  $("day").textContent = "A fire. A stranger. A beginning.";
  const el = panel("Hollowmere", "The road ends here");
  el.classList.add("title-panel");
  paragraph(el, "The winter is coming. The village remembers.");
  const choices = document.createElement("div");
  choices.className = "choices";
  choices.append(
    button(
      "Begin your story",
      () => firstStep(true, () => prelude({}, 0)),
      "primary",
    ),
    button("Explore without the prelude", () =>
      firstStep(false, () => {
        launch(newSession(content, null, 42));
        setNotice(
          "Find berries beside the gate. E gathers; the satchel holds your food.",
        );
      }),
    ),
    button("How to play", () => rules(title)),
    button("Settings", () => openSettings(title)),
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
function firstStep(story: boolean, next: () => void) {
  const el = panel(
    story ? "Meet the stranger" : "Find your first meal",
    "Getting started",
  );
  paragraph(
    el,
    story
      ? "Answer the stranger at the campfire. When you arrive, your mission names the person to find and what to ask."
      : "Walk left from the village gate to the berry bush. Choose Interact to gather berries, then eat them from your satchel.",
  );
  paragraph(
    el,
    "Move with the arrows or WASD. Press E or tap Interact when you are close.",
    "quiet",
  );
  el.append(button("Got it, let's go", next, "primary"), button("Back", title));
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
    "Use Interact at a cottage, inn, chapel, mill or built shelter to go inside. Walk beside a bed to sleep or beside the hearth for warmth and daily bread.",
  ]);
  section("The people", [
    "Talk to villagers with Interact. What you can say depends on who they are, what they are doing, the hour and how much they trust you.",
    "Listen closely: not everyone says what they mean.",
  ]);
  section("Your journey", [
    "In a campfire story, keep yourself alive and the village together until the crisis clock runs out. Check the Journal for clues, rumors and relationships.",
    "Helping, threatening, stealing, gifting and crafting influence the title you earn. Village dilemmas let you choose who gains and who pays.",
  ]);
  section("Danger", [
    "At the forest edge a wolf may attack. In a fight, move with the keys, **Space** to strike and **Shift** to dodge. Equip a weapon before approaching.",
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
    paragraph(opening, missionText(session, content));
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
const LEGENDS = "hollowmere.legends.v1";
function previousLegends(): GhostLegend[] {
  try {
    const rows = JSON.parse(localStorage.getItem(LEGENDS) ?? "[]");
    return Array.isArray(rows)
      ? rows.filter(
          (l) => typeof l?.legendText === "string" && typeof l?.id === "string",
        )
      : [];
  } catch {
    return [];
  }
}
async function showEnding(s: Session) {
  const ending = s.journey.ending!,
    el = panel(ending.titleReveal.title, "Journey ended");
  const cause = s.state.player.deathCause;
  if (!s.state.player.alive && cause)
    paragraph(
      el,
      "Cause of death: " + cause + ". " + (dangerAdvice[cause] ?? ""),
    );
  paragraph(el, ending.narrativeHeadline);
  paragraph(el, ending.titleReveal.epithet);
  const runId = s.journey.runId,
    archetype = ending.dominantArchetype,
    endingFamily = ending.endingFamily;
  if (!s.journey.book) {
    const summary = {
      runId,
      archetype,
      endingFamily,
      deeds: [
        ...s.state.eventLog.flatMap((e) => e.text).slice(-3),
        ...(s.storyHistory ?? [])
          .filter((r) => r.complete)
          .slice(-2)
          .map((r) => r.text),
        ...(s.dailyMission?.chapter && s.dailyMission.step === 2
          ? [chapterOutcome(s, s.dailyMission.chapter, 2)]
          : []),
      ],
      daysSurvived: currentDay(s.state),
      savedNpcIds: [],
      abandonedNpcIds: [],
    };
    const transport = window.hollowmereStoryTransport;
    const client = transportClient(transport);
    const { legend } = await generateGhostLegend(summary, client);
    try {
      localStorage.setItem(
        LEGENDS,
        JSON.stringify(
          [...previousLegends().filter((l) => l.runId !== runId), legend].slice(
            -20,
          ),
        ),
      );
    } catch {}
    s.journey.book = (
      await generateChronicle(
        {
          ...summary,
          playerTitle: ending.titleReveal.title,
          finalVillageState: s.state.village,
          villagerQuotes: s.journey.quotes,
          keyBeats: s.state.eventLog.map((e) => ({
            day: e.day,
            eventId: e.eventId,
            npcs: Object.values(e.assignment),
            location: "village",
            summary: e.text.join(" "),
          })),
        },
        client,
      )
    ).chronicle;
    persist();
  }
  const transport = window.hollowmereStoryTransport;
  if (
    !s.journey.sharedLegend &&
    transport?.finishLegend &&
    transport.runId === runId
  ) {
    const legend = previousLegends().find((entry) => entry.runId === runId);
    if (legend)
      void transport
        .finishLegend(legend)
        .then(() => {
          s.journey.sharedLegend = true;
          if (host.session === s) persist();
        })
        .catch(() => {});
  }
  const book = s.journey.book;
  const show = (index: number) => {
    const page = book.pages[index]!,
      view = panel(page.heading, book.title);
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 220;
    canvas.style.width = "100%";
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#142d32";
    ctx.fillRect(0, 0, 480, 220);
    ctx.fillStyle = "#f5d88b";
    ctx.font = "20px Georgia";
    ctx.fillText(book.title, 16, 32);
    ctx.font = "14px monospace";
    ctx.fillText(page.heading, 16, 60);
    ctx.fillStyle = "#466144";
    ctx.fillRect(0, 144, 480, 76);
    const SCENE_ALIAS: Record<string, keyof typeof bookScenes> = {
      gate: "gate_arrival",
      square: "village_square",
      mill: "forge_interior",
      hall: "meeting_hall",
      chapel: "chapel_interior",
      monument: "cemetery_monument",
    };
    const sceneKey =
      SCENE_ALIAS[page.scene_id] ?? (page.scene_id as keyof typeof bookScenes);
    const props = bookScenes[sceneKey] ?? bookScenes.village_square;
    for (const prop of props) {
      paintSprite(
        (x, y, w, h, color) => {
          ctx.fillStyle = color;
          ctx.fillRect(x * 4, y * 4, w * 4, h * 4);
        },
        prop.sprite,
        prop.x,
        prop.y,
      );
    }
    view.append(canvas);
    paragraph(view, page.text);
    if (index > 0) view.append(button("Previous page", () => show(index - 1)));
    if (index + 1 < book.pages.length)
      view.append(button("Next page", () => show(index + 1)));
    view.append(
      button("Download PNG", () => {
        const link = document.createElement("a");
        link.download = "hollowmere-chronicle.png";
        link.href = canvas.toDataURL("image/png");
        link.click();
      }),
      button("Return to title", title),
    );
  };
  if (el.isConnected)
    el.append(
      button("Read Chronicle", () => show(0)),
      button("Return to title", title),
    );
}
function openJournal() {
  const s = host.session;
  if (!s) return;
  recordDeed(s, "journal");
  const el = panel("Journal", "Village record");
  const mission = storyMission(s);
  if (mission) {
    paragraph(el, missionText(s, content));
    if (mission.chapter && mission.step === 2)
      paragraph(el, chapterOutcome(s, mission.chapter, 2));
    if (mission.account) paragraph(el, mission.account);
    for (const entry of [...(s.storyHistory ?? [])].reverse())
      paragraph(el, "Day " + entry.day + " · " + entry.text, "quiet");
  }
  const exploration = explorationMission(s);
  if (exploration) paragraph(el, exploration.text);
  paragraph(
    el,
    (exploration ? "Village jobs" : "Side quests") +
      " · Day " +
      currentDay(s.state),
  );
  for (const q of dailyErrands(s))
    paragraph(
      el,
      q.title +
        " · " +
        (q.done === q.target ? "Complete" : q.done + "/" + q.target),
    );
  const j = s.journey.memory.journal;
  for (const [label, rows] of [
    [
      "Clues",
      j.discoveredClues.map((key) => makeLore().clues[key]?.text ?? key),
    ],
    ["Rumors", j.rumorsHeard],
    [
      "Relationships",
      Object.entries(s.state.npcs).map(
        ([id, n]) => content.npcs[id]!.name + " · trust " + n.trust,
      ),
    ],
  ] as const) {
    const h = document.createElement("h3");
    h.textContent = label;
    el.append(h);
    paragraph(el, rows.join(" • ") || "Nothing recorded yet.");
  }
  if (s.setup)
    paragraph(
      el,
      `Crisis: ${makeLore().crises[s.setup.bible.crisis.crisis_id]?.name ?? s.setup.bible.crisis.crisis_id} · Day ${currentDay(s.state)} of ${s.setup.bible.crisis.clock_days}`,
    );
  paragraph(el, s.journey.crier);
  el.append(button("Back to village", close));
}
$("journal").onclick = openJournal;
function updateDaily(s: Session) {
  const today = new Date().toISOString().slice(0, 10);
  if (s.journey.weatherDate === today) return;
  const mod = fallbackDailyModifier(today, []);
  applyDailyModifier(s.state, mod);
  s.journey.weatherDate = today;
  s.journey.crier = mod.town_crier_line;
  setNotice(s.journey.crier);
  const endpoint = (import.meta as ImportMeta & { env: Record<string, string> })
    .env.VITE_DAILY_MODIFIER_URL;
  const shared = window.hollowmereStoryTransport?.readDaily;
  const request = shared
    ? shared()
    : endpoint
      ? fetch(endpoint).then((r) => r.json())
      : null;
  if (request)
    void request
      .then(({ day, modifier }) => {
        if (
          host.session === s &&
          day === today &&
          MODIFIER_LIBRARY[modifier?.modifier_id] &&
          typeof modifier.town_crier_line === "string"
        ) {
          applyDailyModifier(s.state, modifier);
          s.journey.crier = modifier.town_crier_line;
          setNotice(s.journey.crier);
        }
      })
      .catch(() => {});
}
function launch(s: Session) {
  host.session = s;
  const transport = window.hollowmereStoryTransport;
  s.journey.runId ||= (s.setup && transport?.runId) || crypto.randomUUID();
  if (!s.journey.initialized) {
    s.journey.monuments = placeGhostMonuments(s.state, previousLegends());
    s.journey.initialized = true;
    if (transport?.readLegends)
      void transport
        .readLegends()
        .then((rows) => {
          if (host.session !== s || s.journey.ending || !rows.length) return;
          const pool = new Map(
            [...previousLegends(), ...rows]
              .filter((l) => l.runId !== s.journey.runId)
              .map((l) => [l.runId, l]),
          );
          s.journey.monuments = placeGhostMonuments(s.state, [
            ...pool.values(),
          ]);
        })
        .catch(() => {});
  }
  host.combat = null;
  pausedByUser = false;
  $("toolbar").hidden = false;
  $("hud").hidden = false;
  close();
}
const STAT_GLYPH: Record<string, string> = {
  health: "+",
  hunger: "~",
  warmth: "*",
  energy: "^",
};
const dangerAdvice: Record<string, string> = {
  starvation:
    "Starving. Eat bread or berries from your satchel. Berry bushes grow near the gate.",
  exposure: "Freezing. Enter a home and warm up by its hearth.",
  exhaustion: "Exhausted. Use Rest to recover energy.",
  combat:
    "Wolf attack. Move out of reach and use Dodge when the wolf winds up.",
};
function updateSurvivalWarning(s: Session) {
  const { stats } = s.state.player;
  const messages: string[] = [];
  if (host.combat) {
    if (
      host.combat.player.hp < s.state.player.stats.health ||
      host.combat.player.hp <= 25
    )
      messages.push(dangerAdvice.combat!);
  } else {
    const { starve, cold, tired } = survivalDamage(stats);
    if (starve) {
      const food = s.state.player.inventory.stacks.find(
        (stack) => content.items[stack.item]?.food,
      );
      if (food)
        messages.push(
          "Starving. Open Satchel and use " +
            content.items[food.item]!.name +
            ".",
        );
      else
        messages.push(
          s.lastHearthMeal !== currentDay(s.state)
            ? "Starving. Eat the daily bread at an indoor hearth."
            : "Starving. Gather berries at a bush and use them from your satchel.",
        );
    }
    if (cold)
      messages.push(
        s.interior
          ? "Freezing. The hearth is restoring warmth. Stay inside."
          : dangerAdvice.exposure!,
      );
    if (
      !s.interior &&
      (cold ||
        (starve &&
          !s.state.player.inventory.stacks.some(
            (item) => content.items[item.item]?.food,
          ) &&
          s.lastHearthMeal !== currentDay(s.state)))
    ) {
      const [id, p] = nearestShelter(s);
      const dx = p.x - s.position.x,
        dy = p.y - s.position.y;
      const direction =
        (Math.abs(dy) > 1 ? (dy < 0 ? "north" : "south") : "") +
        (Math.abs(dx) > 1 ? (dx < 0 ? "west" : "east") : "");
      messages.push(
        direction
          ? shelterName(id) + " is " + direction + ". Interact at the door."
          : "Interact at the door to enter " + shelterName(id) + ".",
      );
    }
    if (tired) messages.push(dangerAdvice.exhaustion!);
    if (!messages.length && stats.health <= 25) {
      const remedy = s.state.player.inventory.stacks.find(
        (item) => content.items[item.item]?.remedy,
      );
      messages.push(
        remedy
          ? "Low health. Use " +
              content.items[remedy.item]!.name +
              " from your satchel."
          : "Low health. Eat until hunger is above 50, then rest indoors with warmth above 40 and energy above 20 to heal.",
      );
    }
  }
  const warning = $("survival-warning");
  const text = messages.join(" ");
  if (warning.textContent !== text) warning.textContent = text;
  warning.hidden = !text;
}
function refresh() {
  const s = host.session;
  if (!s) return;
  updateSurvivalWarning(s);
  const objective = $("objective");
  objective.hidden = !!host.combat;
  const day = currentDay(s.state);
  const daily = storyMission(s);
  const exploration = explorationMission(s);
  const step = daily
    ? daily.step === 2
      ? "Mission complete"
      : "Mission " + (daily.step + 1) + " of 2"
    : exploration
      ? exploration.next
        ? "Village jobs"
        : "Mission complete"
      : s.objective === "gather"
        ? "Mission 1 of 2"
        : s.objective === "eat"
          ? "Mission 2 of 2"
          : s.objective === "meet"
            ? "Arrival mission"
            : day === 1
              ? "Opening complete"
              : "Village life";
  const errands = dailyErrands(s);
  const sideProgress = errands.filter((q) => q.done === q.target).length;
  $("mission-step").textContent =
    "Day " +
    day +
    " · " +
    (s.interior ? shelterName(s.interior.id) : step) +
    " · Journal quests " +
    sideProgress +
    "/" +
    errands.length;
  const mission = daily
    ? missionText(s, content)
    : exploration
      ? exploration.text
      : s.interior
        ? "Bed by the back wall · hearth for food · door to leave"
        : s.objective === "meet"
          ? "Find the contact named in your Journal"
          : s.objective === "eat"
            ? "Eat berries from your satchel"
            : s.objective === "gather"
              ? "Gather berries near the village gate"
              : day === 1
                ? "Keep exploring or start day 2"
                : "Explore or rest until morning";
  if ($("mission-title").textContent !== mission)
    $("mission-title").textContent = mission;
  $("next-morning").hidden = !maySkipNight(s) || !!s.interior;
  ($("next-morning") as HTMLButtonElement).disabled = pausedByUser;
  updateDaily(s);
  $("day").textContent =
    `Day ${currentDay(s.state)} · ${currentPhase(s.state)} · ${currentSeason(s.state)} · ${s.state.weather}`;
  const hud = $("hud");
  hud.replaceChildren();
  for (const [stat, value] of Object.entries(s.state.player.stats)) {
    const rounded = Math.round(value);
    const tier = rounded < 25 ? "crit" : rounded < 45 ? "low" : "ok";
    const box = document.createElement("div");
    box.className = `stat${tier !== "ok" ? ` stat--${tier}` : ""}`;
    const head = document.createElement("div");
    head.className = "stat-head";
    head.append(document.createTextNode(`${STAT_GLYPH[stat] ?? "•"} ${stat}`));
    const badge = document.createElement("span");
    badge.className = "stat-badge";
    badge.textContent =
      tier === "crit" ? "CRIT" : tier === "low" ? "LOW" : "OK";
    head.append(badge);
    const b = document.createElement("b");
    b.textContent = String(rounded);
    const meter = document.createElement("meter");
    meter.min = 0;
    meter.max = 100;
    meter.low = 25;
    meter.high = 55;
    meter.optimum = 85;
    meter.value = value;
    meter.setAttribute("aria-label", `${stat} ${rounded} (${tier})`);
    box.append(head, b, meter);
    hud.append(box);
  }
  $("pause").textContent = pausedByUser ? "Resume" : "Pause";
  if (!modal && checkEnding(s)) {
    void showEnding(s);
    return;
  }
  if (!modal && s.journey.notice) {
    setNotice(s.journey.notice);
    s.journey.notice = "";
  }
  const pending = s.state.pendingDilemmas.find((id) => DILEMMA_TEMPLATES[id]);
  if (!modal && pending) {
    const d = DILEMMA_TEMPLATES[pending]!,
      el = panel(d.title, "Village dilemma");
    paragraph(el, d.prompt);
    for (const opt of d.choices)
      el.append(
        button(opt.label, () => {
          resolveDilemma(s.state, pending, opt.id, s.journey.tracker);
          chooseMission(s, pathFromScores(opt.archetypeWeights));
          close();
          persist();
        }),
      );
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
function reportPanel(s: Session, speaker?: string) {
  const m = s.dailyMission!,
    ch = m.chapter!;
  const el = panel(
    ch.final ? "The village decides" : "What happens to the finding?",
    siteFor(s, ch.index).task,
  );
  paragraph(el, m.account ?? siteFor(s, ch.index).result);
  paragraph(
    el,
    ch.final
      ? "Who should take responsibility for carrying out the response?"
      : "A public report goes to the council. A private report sends a witness to follow a different lead tomorrow.",
    "quiet",
  );
  for (const option of ["publish", "entrust"] as const) {
    if (option === "entrust" && !m.contact) continue;
    el.append(
      button(
        ch.final
          ? option === "publish"
            ? "Put the council in charge"
            : "Give the witnesses responsibility"
          : option === "publish"
            ? "Put it on the public record"
            : "Entrust it to a witness",
        () => {
          if (decideReport(s, option, speaker)) {
            close();
            persist();
            setNotice(chapterOutcome(s, ch, 2));
          }
        },
      ),
    );
  }
  el.append(button("Decide later", close));
}
function interact(skipDoor = false) {
  const s = host.session;
  if (!s || modal || host.combat) return;
  if (s.interior) {
    const feature = roomFeature(s.interior.id, s.interior.position);
    if (feature === "D") {
      delete s.interior;
      syncNearby(s, content);
      setNotice("You step back outside.");
      refresh();
    } else if (feature === "B") {
      const el = panel("A bed by the hearth", shelterName(s.interior.id));
      paragraph(
        el,
        "Sleep here to recover energy and warmth. You will wake if hunger or danger needs your attention.",
      );
      el.append(
        button("Take a short rest", () => {
          act(s, content, { type: "rest", ticks: 12 });
          close();
        }),
      );
      if ((s.setup || explorationMission(s)) && !maySkipNight(s)) {
        paragraph(el, explorationMission(s)?.text ?? missionText(s, content));
        el.append(button("Get up", close));
        return;
      }
      el.append(
        button(
          "Sleep until morning",
          () => {
            close();
            restUntilMorning(s);
          },
          "primary",
        ),
        button("Get up", close),
      );
    } else if (feature === "H") {
      const el = panel("The hearth", shelterName(s.interior.id));
      const today = currentDay(s.state);
      paragraph(
        el,
        s.lastHearthMeal === today
          ? "You have eaten your share today. Fresh bread will be ready tomorrow."
          : "A loaf has been set aside for travellers. Eat your daily portion here.",
      );
      if (s.lastHearthMeal !== today)
        el.append(
          button("Eat the daily bread", () => {
            s.lastHearthMeal = today;
            s.state.player.stats.hunger = Math.min(
              100,
              s.state.player.stats.hunger + content.items.bread!.food!.hunger,
            );
            act(s, content, { type: "wait", ticks: 1 });
            close();
            setNotice("You eat the bread beside the hearth.");
          }),
        );
      el.append(button("Stand up", close));
    } else
      setNotice(
        "Walk beside the bed, the hearth, or the doorway and choose Interact.",
      );
    return;
  }
  const field = nearbyFieldTask(s);
  if (field) {
    const m = s.dailyMission!;
    if (m.step === 1) {
      reportPanel(s);
      return;
    }
    const el = panel(field.label, "Day " + m.day);
    paragraph(el, m.chapter!.previous);
    el.append(
      button(field.label, () => {
        investigate(s);
        close();
        setNotice(m.account ?? "Finding recorded.");
      }),
      button("Leave it for now", close),
    );
    return;
  }
  const [door, at] = nearestShelter(s);
  const enter = () => {
    s.interior = { id: door, position: { x: 5.5, y: 5.6 } };
    recordDeed(s, "enter");
    syncNearby(s, content);
    close();
    setNotice(
      "Inside " +
        shelterName(door) +
        ". Walk to the bed or hearth and choose Interact.",
    );
  };
  const monument = s.journey.monuments.find(
    (m) =>
      LOCATIONS[m.location] &&
      distance(s.position, LOCATIONS[m.location]!) < 1.2,
  );
  if (monument) {
    const el = panel("A traveller remembered", monument.monumentType);
    paragraph(el, monument.legendText);
    if (distance(s.position, at) < 1.5)
      el.append(button("Enter " + shelterName(door), enter));
    const lead = missionNpc(s);
    if (lead && nearbyNpcs(s, content).includes(lead))
      el.append(
        button("Talk to " + content.npcs[lead]!.name, () => dialogue(lead)),
      );
    el.append(button("Back to village", close));
    return;
  }
  if (!skipDoor && distance(s.position, at) < 1.5) {
    const npc = nearbyNpcs(s, content)[0];
    const resident = nearbyResident(s);
    const other = findTarget(s, content, true);
    if (npc || resident || other) {
      const el = panel(shelterName(door), "Doorway");
      el.append(button("Enter " + shelterName(door), enter, "primary"));
      if (npc)
        el.append(
          button("Talk to " + content.npcs[npc]!.name, () => dialogue(npc)),
        );
      if (resident)
        el.append(
          button("Talk to " + resident.name, () =>
            residentDialogue(s, resident),
          ),
        );
      if (other && other.kind !== "npc" && other.kind !== "resident")
        el.append(
          button(other.label, () => {
            close();
            interact(true);
          }),
        );
      el.append(button("Stay outside", close));
    } else enter();
    return;
  }
  const lead = missionNpc(s);
  if (lead && nearbyNpcs(s, content).includes(lead)) {
    dialogue(lead);
    return;
  }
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
    else if (result.reason === "missing_tool")
      setNotice(
        "You need a " +
          content.nodes[node.def]!.tool +
          ". Open Craft beside the forge, northwest of the well, to collect one.",
      );
    else if (result.reason === "inventory_full")
      setNotice(
        "Your satchel is full. Open Satchel to use an item or clear a stack.",
      );
    else if (result.reason === "depleted")
      setNotice(
        "This resource regrows on day " +
          s.state.nodes[node.id]!.respawnDay +
          ". Try another marked spot.",
      );
    refresh();
    return;
  }
  const npc = nearbyNpcs(s, content)[0];
  if (npc) {
    dialogue(npc);
    return;
  }
  const resident = nearbyResident(s);
  if (resident) {
    residentDialogue(s, resident);
    return;
  }
  if (distance(s.position, LOCATIONS.forest_edge!) < 3) {
    const el = panel("A wolf watches the tree line.", "Forest edge");
    paragraph(
      el,
      "You can leave it alone, or face it. Equip a weapon before approaching.",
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
function residentDialogue(
  s: Session,
  resident: NonNullable<ReturnType<typeof nearbyResident>>,
) {
  const el = panel(resident.name, resident.job);
  host.talkingTo = resident.id;

  const question = paragraph(el, "", "player-choice");
  question.hidden = true;
  const reply = paragraph(el, resident.line);
  reply.setAttribute("aria-live", "polite");
  el.append(
    button(resident.topic, () => {
      takeTopic(s, resident.id, "accounts", el);
      question.textContent = resident.topic;
      question.hidden = false;
      reply.textContent = resident.reply;
    }),
  );
  el.append(button("Back to village", close));
}
function takeTopic(s: Session, id: string, path: Path, el: HTMLElement) {
  if (!s.setup) return;
  chooseMission(s, path, id);

  let note = el.querySelector<HTMLElement>(".mission-note");
  if (!note) note = paragraph(el, "", "mission-note");
  note.textContent = "Today: " + missionText(s, content);
}
function dialogue(id: string) {
  const s = host.session!;
  const card = content.npcs[id]!;
  const el = panel(card.name, card.title ?? "Villager");
  host.talkingTo = id;

  const status = paragraph(el, npcStatus(s, content, id), "quiet");
  const hello = greeting(s, id);
  const beat = stageDirection(s, content, id);
  if (beat) paragraph(el, beat, "beat");
  const selected = paragraph(el, "", "player-choice");
  selected.hidden = true;
  const line = paragraph(el, hello);
  line.setAttribute("aria-live", "polite");
  function select(label: string) {
    selected.textContent = label;
    selected.hidden = false;
  }
  function recordQuote() {
    s.journey.quotes = [
      ...s.journey.quotes.filter((q) => q.npcId !== id),
      { npcId: id, quote: line.textContent ?? "" },
    ];
  }
  recordQuote();
  function requestReply(angle: DialogueContext["angle"], topic = "") {
    const transport = window.hollowmereStoryTransport;
    if (s.setup && transport) {
      const ctx: DialogueContext = {
        state: s.state,
        content,
        bible: s.setup.bible,
        npcId: id,
        angle,
        intent: !topic
          ? "greet"
          : angle === "bargain" || angle === "gossip"
            ? angle
            : "ask",
        seed: s.state.seed,
        clueGateOpen:
          currentDay(s.state) >= Math.ceil(s.setup.bible.crisis.clock_days / 2),
      };
      const turn = String(Number(line.dataset.turn ?? 0) + 1);
      line.dataset.turn = turn;
      void transport
        .complete("P4", {
          ...buildVars(ctx, topic),
          memory_facts: s.journey.memory.memories[id]?.map((m) => m.fact) ?? [],
          rumors_known: s.journey.memory.activeRumors
            .filter((r) => r.originNpcId === id || r.spreadsTo.includes(id))
            .map((r) => r.text),
        })
        .then((raw) => {
          if (
            !line.isConnected ||
            line.dataset.turn !== turn ||
            validate(P4_SCHEMA, raw).length
          )
            return;
          const out = raw as DialogueOutput;
          if (checkDialogue(out, ctx).length) return;
          applyDialogue(ctx, out);
          status.textContent = npcStatus(s, content, id);
          line.textContent = out.lines.join(" ");
          recordQuote();
          if (
            out.reveals_clue_id &&
            !s.journey.memory.journal.discoveredClues.includes(
              out.reveals_clue_id,
            )
          )
            s.journey.memory.journal.discoveredClues.push(out.reveals_clue_id);
        })
        .catch(() => {});
    }
  }
  requestReply("ask");
  // what you can say depends on who this is, what they are doing, the hour and their trust
  const choices = document.createElement("div");
  choices.className = "choices";
  const heard = new Set<string>();
  function showTopics() {
    choices.replaceChildren();
    const remaining = dialogueOptions(s, content, id).filter(
      (option) => !heard.has(option.angle),
    );
    for (const option of remaining.slice(0, 2))
      choices.append(
        button(option.label, () => {
          select(option.label);
          const path: Path =
            option.angle === "bargain"
              ? "firewood"
              : option.angle === "warn"
                ? "refuge"
                : option.angle === "deflect"
                  ? "provisions"
                  : "accounts";

          heard.add(option.angle);
          line.textContent = topicReply(id, option.angle);
          takeTopic(s, id, path, el);
          recordQuote();
          const journal = s.journey.memory.journal;
          if (
            s.setup &&
            (option.angle === "ask" || option.angle === "confess") &&
            currentDay(s.state) >=
              Math.ceil(s.setup.bible.crisis.clock_days / 2)
          ) {
            const clue = s.setup.bible.secrets
              .filter((secret) => secret.holder_npc_id === id)
              .flatMap((secret) => secret.clue_ids)
              .find(
                (key) =>
                  s.state.plantedClues.includes(key) &&
                  !journal.discoveredClues.includes(key),
              );
            if (clue) {
              journal.discoveredClues.push(clue);
              paragraph(el, makeLore().clues[clue]!.text, "quiet");
            }
          }
          requestReply(option.angle, option.label);
          showTopics();
          if (
            option.angle === "bargain" &&
            ["maren", "tobin", "edda", "voss"].includes(id)
          ) {
            actions.open = true;
            actionButtons.querySelector("button")?.focus();
          } else (choices.querySelector("button") ?? actionsToggle).focus();
        }),
      );
  }
  showTopics();
  const actions = document.createElement("details");
  actions.className = "conversation-actions";
  const actionsToggle = document.createElement("summary");
  actionsToggle.textContent = "Take action";
  actions.append(actionsToggle);
  const actionButtons = document.createElement("div");
  actionButtons.className = "choices";
  actions.append(actionButtons);
  for (const verb of [
    "Help",
    "Gift bread",
    "Threaten",
    "Steal food",
  ] as const) {
    const label =
      verb === "Help"
        ? workLabel(id) + " (4 ticks)"
        : verb === "Gift bread"
          ? "Give 1 bread"
          : verb;
    actionButtons.append(
      button(label, () => {
        select(label);
        actions.open = false;
        actionsToggle.focus();
        line.dataset.turn = String(Number(line.dataset.turn ?? 0) + 1);
        if (
          verb === "Gift bread" &&
          !removeItem(s.state.player.inventory, "bread", 1)
        ) {
          line.textContent = "You have no bread to give.";
          return;
        }
        if (verb === "Steal food") {
          if (
            s.state.flags["stole_" + id] ||
            !addItem(s.state.player.inventory, content.items.bread!, 1)
          ) {
            line.textContent = "There is no bread you can take.";
            return;
          }
          s.state.flags["stole_" + id] = true;
        }
        const path: Path =
          verb === "Help"
            ? "firewood"
            : verb === "Gift bread"
              ? "provisions"
              : verb === "Threaten"
                ? "refuge"
                : "accounts";
        chooseMission(s, path, id);

        const friendly = verb === "Help" || verb === "Gift bread";
        adjustTrust(s.state, id, friendly ? 1 : -1);
        recordArchetypeAction(
          s.journey.tracker,
          verb === "Help"
            ? "shepherd"
            : verb === "Gift bread"
              ? "peacemaker"
              : verb === "Threaten"
                ? "tyrant"
                : "trickster",
        );
        act(s, content, { type: "wait", ticks: verb === "Help" ? 4 : 1 });
        line.textContent =
          verb === "Help"
            ? "You spend a little time helping with the work."
            : verb === "Gift bread"
              ? "Your bread is gratefully accepted."
              : verb === "Threaten"
                ? "They take a step back."
                : "You slip a loaf into your satchel.";
        status.textContent = npcStatus(s, content, id);
        showTopics();
        void processEventMemories(
          line.textContent,
          [id],
          s.state,
          content,
          s.journey.memory,
          currentDay(s.state),
          s.state.tick,
          s.state.seed,
          transportClient(window.hollowmereStoryTransport),
        );
      }),
    );
  }
  const m = storyMission(s);
  if (m?.chapter && missionNpc(s) === id) {
    el.append(
      button("Discuss today's finding", () => reportPanel(s, id), "primary"),
    );
  } else if (m && missionNpc(s) === id) {
    const briefing = !m.chosen;
    const interview = m.chosen && m.path === "accounts";
    const item = m.path === "firewood" ? "wood" : "berries";
    const topic = briefing
      ? "Ask about " + crisisBrief(s).issue
      : interview
        ? "Ask what happened with " + crisisBrief(s).issue
        : "Hand over " + (item === "wood" ? "1 wood" : "1 portion of berries");
    const missionButton = button(
      topic,
      () => {
        line.dataset.turn = String(Number(line.dataset.turn ?? 0) + 1);
        select(topic);
        if (briefing) {
          chooseMission(s, m.path, id);
          line.textContent = briefingReply(s, content);
        } else if (interview) {
          line.textContent = crisisBrief(s).account;
          recordDeed(s, "interview", id, card.name + " — " + line.textContent);
        } else {
          if (!removeItem(s.state.player.inventory, item, 1)) {
            line.textContent =
              "Bring " + item + " back and we can finish this.";
            return;
          }
          recordDeed(s, "delivery", id);
          line.textContent =
            item === "wood"
              ? "That's enough to keep a fire going. Thank you."
              : "I'll take these to the households that need them. Thank you.";
        }
        recordQuote();
        missionButton.remove();
        paragraph(el, missionText(s, content), "mission-note");
      },
      "primary",
    );
    el.append(missionButton);
  }
  el.append(choices, actions, button("Leave conversation", close));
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
  const inv = s.state.player.inventory;
  for (const item of new Set(inv.stacks.map((stack) => stack.item))) {
    const def = content.items[item]!;
    const row = document.createElement("div");
    row.className = "item";
    const name = document.createElement("span");
    name.textContent = `${def.name} × ${count(inv, item)}`;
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
    if (
      s.state.player.inventory.stacks.length >=
        s.state.player.inventory.slots &&
      !Object.values(s.state.player.equipped).includes(item)
    ) {
      row.append(
        button("Clear stack", () => {
          const stack = inv.stacks.findLast((s) => s.item === item)!;
          const confirm = panel(
            "Discard " + stack.qty + " " + def.name + "?",
            "Full satchel",
          );
          confirm.append(
            button("Keep it", inventory),
            button("Discard stack", () => {
              const i = s.state.player.inventory.stacks.indexOf(stack);
              if (i >= 0) s.state.player.inventory.stacks.splice(i, 1);
              inventory();
              refresh();
            }),
          );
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
  if (!s.interior && distance(s.position, LOCATIONS.forge!) < 2) {
    for (const id of ["axe", "pickaxe"]) {
      if (count(s.state.player.inventory, id)) continue;
      const def = content.items[id]!;
      list.append(
        button("Collect a spare " + def.name.toLowerCase(), () => {
          if (!addItem(s.state.player.inventory, def, 1))
            setNotice("Your satchel is full. Clear a stack first.");
          else setNotice(def.name + " added to your satchel.");
          crafting();
        }),
      );
    }
  }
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
  if (s.interior) paragraph(el, "Step outside to build a structure.", "quiet");
  for (const structure of s.interior ? [] : Object.values(content.structures)) {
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
$("settings").onclick = () => openSettings(close);
$("pause").onclick = togglePause;
$("next-morning").onclick = () => {
  const s = host.session;
  if (!s || modal || host.combat || pausedByUser || !maySkipNight(s)) return;
  restUntilMorning(s);
};
function restUntilMorning(s: Session) {
  const morning = currentDay(s.state) * CONFIG.ticksPerDay;
  const health = s.state.player.stats.health;
  while (
    s.state.tick < morning &&
    s.state.player.alive &&
    !checkEnding(s) &&
    !s.state.pendingDilemmas.some((id) => DILEMMA_TEMPLATES[id])
  ) {
    const result = act(s, content, { type: "rest", ticks: 1 });
    const { stats } = s.state.player;
    if (
      !result.ok ||
      (stats.health < health &&
        (!s.interior || stats.hunger <= 0 || stats.health <= 25))
    )
      break;
  }
  setNotice(
    s.state.tick >= morning
      ? "Morning has come to Hollowmere."
      : s.state.player.stats.health < health
        ? "Rest interrupted because you are losing health."
        : "Something in the village needs your attention.",
  );
  refresh();
}
$("rest").onclick = () => {
  if (host.session && !modal && !host.combat) {
    act(host.session, content, { type: "rest", ticks: 12 });
    refresh();
    setNotice("You take a short rest. Shelter and a fire keep the cold away.");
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
      if (persist()) syncControlLabels();
      title();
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
  const scale = Math.max(1, Math.max(3, Math.ceil(Math.max(w / 480, h / 320))));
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
if (
  (import.meta as ImportMeta & { env?: { PROD?: boolean } }).env?.PROD &&
  "serviceWorker" in navigator &&
  !(
    window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }
  ).Capacitor?.isNativePlatform?.()
) {
  window.addEventListener(
    "load",
    () => {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    },
    { once: true },
  );
}
syncControlLabels();
title();
