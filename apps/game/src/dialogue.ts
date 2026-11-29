import type { ContentBundle } from "../../../packages/shared/src/index.ts";
import { currentPhase } from "../../../packages/engine/src/state.ts";
import { npcLocation } from "../../../packages/engine/src/village.ts";
import type { Session } from "./session.ts";
export const ANGLES = [
  "ask",
  "deflect",
  "confess",
  "tease",
  "warn",
  "bargain",
  "gossip",
  "test",
] as const;
const objects: Record<string, string> = {
  maren: "forge hammer",
  tobin: "mill wheel",
  edda: "chapel candle",
  voss: "gate latch",
  pip: "loose roof tile",
  wren: "rabbit snare",
  alder: "grain ledger",
  bram: "cart axle",
};
const lines: Record<(typeof ANGLES)[number], string[]> = {
  ask: [
    "Have you seen the {object} today?",
    "What brought you past my {object}?",
    "Can you hear that sound beyond the {object}?",
    "Who sent you to look at the {object}?",
    "Would you mend a broken {object}?",
    "Does the {object} remind you of home?",
  ],
  deflect: [
    "The {object} needs tending. Ask another day.",
    "I know my {object}. Other things, less so.",
    "Leave that question beside the {object}.",
    "Nothing stays simple near this {object}.",
    "I have work. The {object} will not wait.",
    "Someone else knows. I only mind the {object}.",
  ],
  confess: [
    "I checked the {object} twice. I could not sleep.",
    "I miss the old sound of the {object}.",
    "I kept the {object} when I should have sold it.",
    "The {object} is all I brought back.",
    "I said the {object} was sound. It was not.",
    "I would trade the {object} for one quiet night.",
  ],
  tease: [
    "You look more tired than my {object}.",
    "Even the {object} has better manners.",
    "Careful. The {object} bites strangers.",
    "The {object} gets more visitors than I do.",
    "I could teach the {object} to bargain faster.",
    "Try smiling. It has worked on the {object}.",
  ],
  warn: [
    "Keep clear of the {object} after dark.",
    "If the {object} goes quiet, come find me.",
    "The cold has cracked the {object}.",
    "Someone moved the {object} last night.",
    "Do not lean on the {object}. Not yet.",
    "Watch the road, not just the {object}.",
  ],
  bargain: [
    "Mend the {object}, and we can talk.",
    "A warm meal is worth more than the {object}.",
    "I need wood before I need another {object}.",
    "Bring honest work. Leave the {object} alone.",
    "I would lend the {object} to someone I knew.",
    "The {object} cost a whole winter of work.",
  ],
  gossip: [
    "Someone left flowers by the {object}.",
    "They say the {object} sounds different at night.",
    "Yesterday a child hid behind the {object}.",
    "There was frost on the {object} before dawn.",
    "A stranger asked the price of the {object}.",
    "Nobody admits to cleaning the {object}.",
  ],
  test: [
    "Would you share your last log beside the {object}?",
    "If I left the {object} here, would it stay?",
    "Tell me what the {object} is worth to you.",
    "Would you wait with me beside the {object}?",
    "Can you keep watch while I fix the {object}?",
    "What would you carry instead of the {object}?",
  ],
};
export function templateDialogue(
  s: Session,
  content: ContentBundle,
  id: string,
  angle: (typeof ANGLES)[number] = "ask",
): string {
  const n = s.talkCounts[`${id}:${angle}`] ?? 0;
  s.talkCounts[`${id}:${angle}`] = n + 1;
  const impression = s.setup?.bible.cast_roles.find(
    (c) => c.npc_id === id,
  )?.first_impression_line;
  if (n === 0 && angle === "ask" && impression) return impression;
  const object =
    objects[id] ?? (content.npcs[id]!.title ?? "workbench").toLowerCase();
  const line = lines[angle][n % 6]!.replaceAll("{object}", object);
  return s.state.npcs[id]!.trust < 0 ? `Keep your distance. ${line}` : line;
}

export type Angle = (typeof ANGLES)[number];
export type Activity = "working" | "home" | "gathering" | "away";

/** What a villager is doing right now, from their schedule (or an event that pulled them away). */
export function npcActivity(
  s: Session,
  content: ContentBundle,
  id: string,
): Activity {
  const card = content.npcs[id]!;
  const npc = s.state.npcs[id]!;
  const loc = npcLocation(s.state, content, id);
  if (npc.override && s.state.tick < npc.override.untilTick) return "away";
  if (loc === card.home && loc !== card.work) return "home";
  if (loc === card.work) return "working";
  return "gathering";
}

const PLACE: Record<string, string> = {
  forge: "at the forge",
  mill: "at the mill",
  chapel: "in the chapel",
  watchtower: "on the watchtower",
  meeting_hall: "in the meeting hall",
  village_gate: "at the village gate",
  forest_edge: "at the forest edge",
  well: "by the well",
};
/** One quiet line under the name: where they are and how they regard you. */
export function npcStatus(
  s: Session,
  content: ContentBundle,
  id: string,
): string {
  const loc = npcLocation(s.state, content, id) ?? "";
  const where = loc.startsWith("home_") ? "at home" : (PLACE[loc] ?? "nearby");
  const trust = s.state.npcs[id]!.trust;
  const mood =
    trust <= -3
      ? "wary of you"
      : trust >= 3
        ? "warm toward you"
        : "taking your measure";
  return `${where} · ${mood}`;
}

/** What each person is like to talk to: how much each angle suits them, and what the button says. */
const PROFILE: Record<
  string,
  { w: Record<Angle, number>; label: Record<Angle, string> }
> = {
  maren: {
    w: {
      ask: 3,
      deflect: 1,
      confess: 0,
      tease: 1,
      warn: 2,
      bargain: 3,
      gossip: 1,
      test: 2,
    },
    label: {
      ask: "Ask about the forge",
      deflect: "Change the subject",
      confess: "Admit you're out of your depth",
      tease: "Tease her about the soot",
      warn: "Warn her about the cold",
      bargain: "Offer to haul iron",
      gossip: "Ask what the village says",
      test: "Hold her stare",
    },
  },
  tobin: {
    w: {
      ask: 3,
      deflect: 1,
      confess: 2,
      tease: 1,
      warn: 1,
      bargain: 1,
      gossip: 3,
      test: 0,
    },
    label: {
      ask: "Ask about the mill",
      deflect: "Let him ramble",
      confess: "Ask what weighs on him",
      tease: "Joke about the flour",
      warn: "Warn him about the frost",
      bargain: "Offer to carry sacks",
      gossip: "Ask about the old days",
      test: "Hum along with him",
    },
  },
  edda: {
    w: {
      ask: 3,
      deflect: 0,
      confess: 3,
      tease: 0,
      warn: 2,
      bargain: 1,
      gossip: 1,
      test: 2,
    },
    label: {
      ask: "Ask for her counsel",
      deflect: "Sit with her in silence",
      confess: "Confide in her",
      tease: "Tease her, gently",
      warn: "Ask if the chapel is safe",
      bargain: "Offer wood for the candles",
      gossip: "Ask who has been troubled",
      test: "Ask her a hard question",
    },
  },
  voss: {
    w: {
      ask: 3,
      deflect: 1,
      confess: 0,
      tease: 0,
      warn: 3,
      bargain: 2,
      gossip: 1,
      test: 3,
    },
    label: {
      ask: "Ask about the watch",
      deflect: "Salute and step back",
      confess: "Admit you broke curfew",
      tease: "Question his orders",
      warn: "Warn him about the tree line",
      bargain: "Offer to stand a watch",
      gossip: "Ask who he distrusts",
      test: "Challenge his authority",
    },
  },
  pip: {
    w: {
      ask: 2,
      deflect: 0,
      confess: 1,
      tease: 3,
      warn: 1,
      bargain: 3,
      gossip: 3,
      test: 2,
    },
    label: {
      ask: "Ask what Pip is counting",
      deflect: "Ignore the staring",
      confess: "Ask Pip to keep a secret",
      tease: "Ruffle Pip's hair",
      warn: "Tell Pip to get off the wall",
      bargain: "Trade bread for a secret",
      gossip: "Ask what Pip has seen",
      test: "Dare Pip to prove it",
    },
  },
  wren: {
    w: {
      ask: 2,
      deflect: 2,
      confess: 1,
      tease: 0,
      warn: 3,
      bargain: 2,
      gossip: 1,
      test: 3,
    },
    label: {
      ask: "Ask about the woods",
      deflect: "Walk on without a word",
      confess: "Say what you fear",
      tease: "Ask what she's whittling",
      warn: "Ask about the wolf",
      bargain: "Offer food for a guide",
      gossip: "Ask whose tracks those are",
      test: "Wait beside her, quiet",
    },
  },
  alder: {
    w: {
      ask: 3,
      deflect: 2,
      confess: 1,
      tease: 0,
      warn: 1,
      bargain: 2,
      gossip: 2,
      test: 3,
    },
    label: {
      ask: "Ask the mayor's view",
      deflect: "Let him hedge",
      confess: "Speak plainly to him",
      tease: "Needle his spectacles",
      warn: "Warn him about winter",
      bargain: "Ask about the grain ledger",
      gossip: "Ask what he has heard",
      test: "Press for a straight answer",
    },
  },
  bram: {
    w: {
      ask: 2,
      deflect: 0,
      confess: 0,
      tease: 3,
      warn: 1,
      bargain: 3,
      gossip: 3,
      test: 1,
    },
    label: {
      ask: "Ask what he's selling",
      deflect: "Wave off the patter",
      confess: "Admit you're nearly broke",
      tease: "Call his bluff",
      warn: "Warn him about thieves",
      bargain: "Haggle",
      gossip: "Ask what the road says",
      test: "Ask for his best price",
    },
  },
};
const GENERIC = {
  w: {
    ask: 3,
    deflect: 1,
    confess: 1,
    tease: 1,
    warn: 1,
    bargain: 1,
    gossip: 1,
    test: 1,
  },
  label: {
    ask: "Ask a question",
    deflect: "Change the subject",
    confess: "Confide in them",
    tease: "Tease them",
    warn: "Give a warning",
    bargain: "Make an offer",
    gossip: "Ask for news",
    test: "Test their word",
  },
};

export interface DialogueOption {
  angle: Angle;
  label: string;
}
/**
 * The things you can say to this person right now. Who they are sets the base,
 * then what they are doing, the hour, and how much they trust you shift it.
 */
export function dialogueOptions(
  s: Session,
  content: ContentBundle,
  id: string,
): DialogueOption[] {
  const profile = PROFILE[id] ?? GENERIC;
  const act = npcActivity(s, content, id);
  const phase = currentPhase(s.state);
  const trust = s.state.npcs[id]!.trust;
  const score = { ...profile.w } as Record<Angle, number>;
  const bump = (angle: Angle, by: number) => (score[angle] += by);
  if (act === "working") {
    bump("ask", 2);
    bump("bargain", 2);
    bump("confess", -1);
  } else if (act === "home") {
    bump("confess", 2);
    bump("gossip", 1);
    bump("bargain", -1);
  } else if (act === "gathering") {
    bump("gossip", 2);
    bump("tease", 1);
    bump("test", 1);
  } else {
    bump("warn", 2);
    bump("ask", 1);
    bump("tease", -2);
  }
  if (phase === "night") {
    bump("tease", -1);
    bump("gossip", -1);
    bump("warn", 1);
    bump("confess", 1);
  }
  if (trust >= 3) {
    bump("confess", 2);
    bump("test", 1);
    bump("gossip", 1);
  }
  // people who do not trust you will not confide or banter
  const closed: Angle[] =
    trust <= -3 ? ["confess", "gossip", "tease", "test"] : [];
  return ANGLES.filter((a) => !closed.includes(a))
    .sort(
      (a, b) => score[b] - score[a] || ANGLES.indexOf(a) - ANGLES.indexOf(b),
    )
    .slice(0, 5)
    .map((angle) => ({ angle, label: profile.label[angle] }));
}

interface Voice {
  open: string[];
  close: (trust: number) => string[];
}
/** Speech habits from docs/CAST.md, applied around the shared line templates. */
const VOICE: Record<string, Voice> = {
  maren: {
    open: ["", "Listen. ", "", "Straight talk: "],
    close: (t) =>
      t >= 2
        ? [" Hold the line.", "", " Hold the line."]
        : ["", " Don't make me say it twice.", ""],
  },
  tobin: {
    open: [
      "Ah, lad... ",
      "Mm. Where was I... ",
      "Now then, lass... ",
      "Oh. Yes. ",
    ],
    close: () => ["...", " Or was that last week?", "", " Hm hm hmm..."],
  },
  edda: {
    open: ["Be easy. ", "", "Peace. ", ""],
    close: () => [" What does your heart say?", "", " Think on it.", ""],
  },
  voss: {
    open: ["Citizen. ", "Noted. ", "Rule seven: ", "At ease. "],
    close: () => [" That is all.", "", " Dismissed.", ""],
  },
  pip: {
    open: ["Hey! ", "Psst. ", "Count 'em: ", "Easy one: "],
    close: () => [" Right?", " Or not.", " Got any bread?", ""],
  },
  wren: {
    open: ["...", "", "Wind's turning. ", ""],
    close: () => ["", " Mind the wind.", "", " Quiet now."],
  },
  alder: {
    open: [
      "Well, now. ",
      "I would not say that, exactly. ",
      "We must consider. ",
      "Ah. ",
    ],
    close: () => [" Or so we hope.", " We shall see.", "", " One does sigh."],
  },
  bram: {
    open: ["Friend! ", "Now, my lucky star. ", "Between us. ", "Hah! "],
    close: () => [" *wink*", " A bargain!", " *jingle*", ""],
  },
};

/** The line the person says: the shared template, spoken in their own voice. */
export function speak(
  s: Session,
  content: ContentBundle,
  id: string,
  angle: Angle = "ask",
): string {
  const n = s.talkCounts[`${id}:${angle}`] ?? 0;
  const line = templateDialogue(s, content, id, angle);
  const voice = VOICE[id];
  if (!voice) return line;
  const impression =
    n === 0 &&
    angle === "ask" &&
    s.setup?.bible.cast_roles.some(
      (c) => c.npc_id === id && c.first_impression_line === line,
    );
  if (impression) return line; // authored for this run: never rewrapped
  const close = voice.close(s.state.npcs[id]!.trust);
  return `${voice.open[n % voice.open.length]}${line}${close[n % close.length]}`;
}

const LEAKY = /'|lie|lying|truth|afraid|close|someone/;
/** A stage direction: the first meeting, then the small habits that make them look alive. */
export function stageDirection(
  s: Session,
  content: ContentBundle,
  id: string,
): string {
  const card = content.npcs[id]!;
  const met = s.talkCounts[`${id}:met`] ?? 0;
  s.talkCounts[`${id}:met`] = met + 1;
  if (met === 0) return card.arrival ?? "";
  const habits = (card.tics ?? []).filter((t) => !LEAKY.test(t));
  if (!habits.length) return "";
  return `${card.name} ${habits[(met - 1) % habits.length]}.`;
}
