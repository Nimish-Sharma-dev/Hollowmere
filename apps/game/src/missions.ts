import { explorationMission } from "./errands.ts";
import {
  nextChapter,
  siteFor,
  chapterOutcome,
  type Chapter,
} from "./chapters.ts";
import { currentDay } from "../../../packages/engine/src/state.ts";
import { npcLocation } from "../../../packages/engine/src/village.ts";
import type { ContentBundle } from "../../../packages/shared/src/index.ts";
import type { RunSetup } from "../../../packages/onboarding/src/onboarding.ts";
import type { Session } from "./session.ts";

export type Path = "provisions" | "firewood" | "refuge" | "accounts";
export type DailyMission = {
  day: number;
  path: Path;
  step: number;
  chosen: boolean;
  contact?: string;
  next: Path;
  account?: string;
  chapter?: Chapter;
};
const crisisNeeds: Record<
  string,
  { issue: string; reason: string; account: string }
> = {
  poisoned_well: {
    issue: "the well water",
    reason: "while villagers are falling sick",
    account:
      "People who drew water from the well have fallen ill. I would bring food to those households first.",
  },
  chapel_cult: {
    issue: "the night vigil",
    reason: "as the night vigils grow",
    account:
      "More people go to the chapel each evening. Count who comes home before you listen to stories about who stayed.",
  },
  hoarded_stores: {
    issue: "the missing grain",
    reason: "while the grain stores are short",
    account:
      "The second count came up short too. I'd ask who saw the sacks arrive before accusing anyone.",
  },
  winter_raiders: {
    issue: "the open gate",
    reason: "while strangers are near the gate",
    account:
      "People have seen strangers near the tree line. Check who was on watch before assuming the gate was forced.",
  },
};
export function crisisBrief(s: Session) {
  return (
    crisisNeeds[s.setup!.bible.crisis.crisis_id] ?? {
      issue: "the trouble in the village",
      reason: "while the village is under strain",
      account:
        "We should compare what people have seen before drawing conclusions.",
    }
  );
}
export function openingContact(setup: RunSetup) {
  return (
    setup.bible.cast_roles.find(
      (c) =>
        c.first_impression_line &&
        setup.bible.opening_narration.includes(c.first_impression_line),
    )?.npc_id ?? setup.seedDraw.spotlight_npc
  );
}
export function pathFromScores(scores: Record<string, number>): Path {
  const dominant = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (dominant === "shepherd") return "firewood";
  if (dominant === "peacemaker" || dominant === "trickster") return "accounts";
  return dominant === "lone_wolf" ? "refuge" : "provisions";
}
function participants(s: Session) {
  const setup = s.setup!,
    bible = setup.bible;
  const clue = bible.crisis.clues
    .filter(
      (c) => !s.journey.memory.journal.discoveredClues.includes(c.clue_id),
    )
    .map((c) => c.npc_id);
  const opening = openingContact(setup);
  const circle = bible.relationship_graph
    .filter((edge) => edge.a === opening || edge.b === opening)
    .sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength))
    .map((edge) => (edge.a === opening ? edge.b : edge.a));
  const candidates =
    currentDay(s.state) === 1 ? [opening, ...clue] : [...clue, opening];
  return [
    ...new Set([
      ...candidates,
      setup.seedDraw.spotlight_npc,
      ...circle,
      ...bible.cast_roles.map((c) => c.npc_id),
    ]),
  ].filter((id): id is string => !!id && !!s.state.npcs[id]?.alive);
}
export function storyMission(s: Session) {
  if (!s.setup) return;
  const day = Math.min(currentDay(s.state), s.setup.bible.crisis.clock_days);
  if (s.dailyMission?.day !== day) {
    const path =
      s.dailyMission?.next ?? pathFromScores(s.setup.profile.archetype_scores);
    const chapter = day > 1 ? nextChapter(s, day) : undefined;
    s.dailyMission = chapter
      ? { day, path, next: path, step: 0, chosen: true, chapter }
      : { day, path, next: path, step: 0, chosen: false };
  }
  const m = s.dailyMission;
  if (m.step < 2 && (!m.contact || !s.state.npcs[m.contact]?.alive)) {
    const people = participants(s);
    if (!people.length) {
      m.path = "refuge";
      m.chosen = true;
      delete m.contact;
    } else {
      const site = m.chapter ? siteFor(s, m.chapter.index) : undefined;
      const eyewitness =
        site &&
        s.setup.bible.crisis.clues.find(
          (c) =>
            c.location_id === site.location &&
            c.npc_id &&
            people.includes(c.npc_id),
        )?.npc_id;
      m.contact =
        eyewitness ??
        (m.chapter ? people[m.chapter.index % people.length] : people[0]);
    }
  }
  return m;
}
export function witness(s: Session, m: DailyMission) {
  return participants(s).find((id) => id !== m.contact) ?? m.contact;
}
export function missionNpc(s: Session) {
  const m = storyMission(s);
  if (!m || m.step === 2) return;
  if (m.chapter)
    return m.step === 1 && m.chapter.route === "witness"
      ? m.contact
      : undefined;
  if (!m.chosen) return m.contact;
  if (m.path === "accounts" && m.step === 0) return witness(s, m);
  if ((m.path === "firewood" || m.path === "provisions") && m.step === 1)
    return m.contact;
}
function place(id: string) {
  return id.startsWith("home_")
    ? id.slice(5).replace(/^./, (c) => c.toUpperCase()) + "'s home"
    : id.replaceAll("_", " ");
}
export function shelterFor(m: DailyMission) {
  return m.contact && m.contact !== "bram" ? "home_" + m.contact : "inn";
}
export function missionText(s: Session, content: ContentBundle) {
  const m = storyMission(s)!;
  if (m.chapter) {
    const site = siteFor(s, m.chapter.index);
    if (m.step === 2)
      return (
        chapterOutcome(s, m.chapter, 2) + " Rest until morning when ready."
      );
    if (m.step === 0)
      return site.task + " at the " + place(site.location) + ".";
    if (m.chapter.route === "witness" && m.contact) {
      const loc = npcLocation(s.state, content, m.contact);
      return (
        "Bring your finding to " +
        content.npcs[m.contact]!.name +
        (loc ? " at " + place(loc) : "") +
        "."
      );
    }
    return m.chapter.final
      ? "Take the evidence to the meeting hall and decide how the village responds."
      : "Bring the finding to the meeting hall and choose who should act on it.";
  }
  if (m.step >= 2)
    return "Today's work is done. Keep exploring or rest until morning.";
  const target = missionNpc(s);
  const person = target ? content.npcs[target]!.name : "";
  const location = target ? npcLocation(s.state, content, target) : null;
  const where = location
    ? (location.startsWith("home_") ? " at " : " at the ") + place(location)
    : "";
  const brief = crisisBrief(s);
  if (!m.chosen)
    return "Find " + person + where + " and ask about " + brief.issue + ".";
  if (m.path === "accounts")
    return m.step === 0
      ? "Ask " +
          person +
          where +
          " what they saw concerning " +
          brief.issue +
          "."
      : "Read the account in your Journal.";
  if (m.path === "refuge")
    return m.step === 0
      ? "Go inside " +
          place(shelterFor(m)) +
          " for shelter " +
          brief.reason +
          "."
      : "Take a short rest inside " + place(shelterFor(m)) + ".";
  const item = m.path === "firewood" ? "wood" : "berries";
  return m.step === 0
    ? (item === "wood"
        ? "Chop wood at a marked oak"
        : "Gather berries at a marked bush") +
        " for " +
        content.npcs[m.contact!]!.name +
        " " +
        brief.reason +
        "."
    : "Bring 1 " +
        (item === "wood" ? "wood" : "portion of berries") +
        " to " +
        person +
        where +
        ".";
}
export function briefingReply(s: Session, content: ContentBundle) {
  const m = storyMission(s)!,
    issue = crisisBrief(s).issue;
  if (m.path === "accounts") {
    const id = witness(s, m)!;
    return id === m.contact
      ? "Ask me what I saw. Then put it in your journal."
      : "I only know part of it. Ask " +
          content.npcs[id]!.name +
          " what they saw, then put their account in your journal.";
  }
  if (m.path === "refuge")
    return (
      "Until we know more about " +
      issue +
      ", you can sleep at " +
      place(shelterFor(m)) +
      ". There's a bed by the hearth."
    );
  if (m.path === "firewood")
    return (
      "People are staying up worrying about " +
      issue +
      ". Bring me some wood for the fire."
    );
  return (
    "With everyone worried about " +
    issue +
    ", someone still has to feed them. Bring me berries from the bushes."
  );
}
export function chooseMission(s: Session, path: Path, contact?: string) {
  const m = storyMission(s);
  if (!m) return;
  if (!m.chosen && contact && contact !== m.contact) return;
  m.next = path;
  if (!m.chosen && contact === m.contact && contact) {
    m.path = path;
    m.chosen = true;
  }
}
type Deed =
  "berries" | "wood" | "delivery" | "enter" | "rest" | "interview" | "journal";
const steps: Record<Path, readonly Deed[]> = {
  provisions: ["berries", "delivery"],
  firewood: ["wood", "delivery"],
  refuge: ["enter", "rest"],
  accounts: ["interview", "journal"],
};
export function recordDeed(
  s: Session,
  deed: Deed,
  subject?: string,
  account?: string,
) {
  const m = storyMission(s);
  if (m?.chapter || !m?.chosen || steps[m.path][m.step] !== deed) return;
  if ((deed === "enter" || deed === "rest") && s.interior?.id !== shelterFor(m))
    return;
  if (deed === "delivery" && subject !== m.contact) return;
  if (deed === "interview") {
    if (subject !== witness(s, m) || !account) return;
    m.account = account;
  }
  m.step++;
}
export function maySkipNight(s: Session) {
  if (s.setup) return storyMission(s)!.step === 2;
  const mission = explorationMission(s);
  return mission ? !mission.next : !s.objective;
}
