import data from "../../../packages/content/data/dialogue.json" with { type: "json" };
const bank: Record<string, Record<string, string[]>> = data;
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
  const options = bank[id]![angle]!;
  const line = options[n % options.length]!;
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
  {
    w: Record<Angle, number>;
    label: Record<Angle, string>;
    greeting: string;
    task: string;
    reply: Record<Angle, string>;
  }
> = {
  maren: {
    task: "Work the bellows",
    greeting: "Mind the sparks. There's room by the fire if you're cold.",
    reply: {
      ask: "The forge pulls double duty. You can warm yourself here or open Craft to see what needs my workbench.",
      deflect: "Fair enough. Stand this side of the anvil, then.",
      confess:
        "First winter here? Keep your coat on. Come back to the fire when your fingers go numb.",
      tease: "Soot washes off. You should see the apron I started with.",
      warn: "Come in by the fire. Cold iron can wait.",
      bargain: "I've got the iron. It's the bellows I could use a hand with.",
      gossip:
        "Listen by the well. People forget how far a voice carries across water.",
      test: "Good. You can keep your nerve when the sparks fly.",
    },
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
      bargain: "Ask what work needs doing",
      gossip: "Ask what the village says",
      test: "Hold her stare",
    },
  },
  tobin: {
    task: "Carry a sack of grain",
    greeting:
      "Listen to that wheel. I'd know the sound of it with my eyes shut.",
    reply: {
      ask: "The water turns the wheel, the wheel turns the stones. It's warm enough inside to rest.",
      deflect:
        "My father used to listen for a knock in that wheel. I still catch myself doing it.",
      confess:
        "I count the sacks twice now. Winter makes every one of them matter.",
      tease: "Flour in my eyebrows again? At least you know I've been working.",
      warn: "When the wheel ices over, there's no flour till it thaws. That's what keeps me watching it.",
      bargain: "Start with the little sack. A full one will fold you in half.",
      gossip:
        "We used to carry our own grain here and wait for it. You knew what every family had for supper.",
      test: "That's the tune. One turn of the wheel to every bar.",
    },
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
      bargain: "Ask about carrying sacks",
      gossip: "Ask about the old days",
      test: "Hum along with him",
    },
  },
  edda: {
    task: "Stack wood for the chapel",
    greeting: "Come in out of the wind. There's a seat here.",
    reply: {
      ask: "Rest at the chapel if the cold gets into your bones. Worry can wait until morning.",
      deflect: "We can sit a while. The candles have hours left.",
      confess:
        "You can tell me the rest when you're ready. I'll keep a place for you.",
      tease: "Careful. Make me laugh and I'll drip wax on both of us.",
      warn: "Yes. The walls hold the wind off and there's a fire inside.",
      bargain: "Set the wood by the hearth. Keep the dry pieces for kindling.",
      gossip:
        "Listen to whoever lingers after the bell. Most came for company.",
      test: "No, I can't promise everyone will see spring. I can make room for one more by the fire.",
    },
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
      bargain: "Ask where to stack firewood",
      gossip: "Ask who has been troubled",
      test: "Ask her a hard question",
    },
  },
  voss: {
    task: "Take a turn on watch",
    greeting: "Stay where I can see you. I have the tree line to watch.",
    reply: {
      ask: "I watch the forest edge. Give the wolf room unless you've brought a weapon.",
      deflect: "Carry on. Keep to the road.",
      confess: "Then come in before dark tonight. That's all I ask.",
      tease: "You can question the watch from this side of the gate.",
      warn: "I'll keep my eyes there. If it moves again, come back to me.",
      bargain:
        "Watch the gap between the last two trees. Movement shows against the snow.",
      gossip: "I'm wary of anyone who asks when the tower stands empty.",
      test: "Stand here one night and tell me which order you'd change.",
    },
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
      bargain: "Ask how to keep watch",
      gossip: "Ask who he distrusts",
      test: "Challenge his authority",
    },
  },
  pip: {
    task: "Count tracks with Pip",
    greeting: "Look down here! Grown-ups always miss the good stuff.",
    reply: {
      ask: "Footsteps. Heavy ones go straight through mud. Mine barely leave a dent.",
      deflect: "Suit yourself. I'll keep counting.",
      confess: "I can keep it. Just don't ask me to lie for you.",
      tease: "Hey! Took me all morning to make it stick up like that.",
      warn: "All right, all right. The ground has a worse view, though.",
      bargain: "Keep your bread until you've heard what I'm selling.",
      gossip:
        "I saw people crossing by the well. From up here you can see which road they take.",
      test: "See those prints? Two heels going out, one set coming back.",
    },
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
      bargain: "Ask what a secret costs",
      gossip: "Ask what Pip has seen",
      test: "Dare Pip to prove it",
    },
  },
  wren: {
    task: "Check the trail with Wren",
    greeting: "Step where I've stepped. Dry twigs carry sound.",
    reply: {
      ask: "There's a wolf at the forest edge. You can walk away. Carry a weapon if you mean to stay.",
      deflect: "I hear your boots getting softer. Good.",
      confess:
        "Fear tells you when to stop. Listen before taking the next step.",
      tease:
        "A peg for my bowstring. A straight one is harder to cut than it looks.",
      warn: "Give it room. If you do fight, keep moving between strikes.",
      bargain:
        "Keep your food. Follow the road until you can see the gate again.",
      gossip:
        "See the claw marks ahead of the pads? Wolf. Leave those tracks alone.",
      test: "There. Hear the leaves moving before you feel the wind?",
    },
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
      bargain: "Ask the way back",
      gossip: "Ask whose tracks those are",
      test: "Wait beside her, quiet",
    },
  },
  alder: {
    task: "Help count the grain stores",
    greeting: "Come in. Let me move the ledger so you can sit.",
    reply: {
      ask: "My worry is getting the village through winter. Grain in the storehouse does little good if nobody shares it.",
      deflect:
        "Yes, well. It is easier to count sacks than to decide who eats.",
      confess:
        "Plain dealing, then. What we promise today has to come out of tomorrow's stores.",
      tease: "They do slip. More often when someone asks to see the figures.",
      warn: "I'm counting mouths as well as sacks. Winter seldom leaves us the margin we want.",
      bargain:
        "One column for grain received, one for grain owed. It's the difference that costs me sleep.",
      gossip:
        "I've heard plenty at the well. I prefer to put my name to something I've seen.",
      test: "Very well. I worry we have promised more than we can spare.",
    },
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
    task: "Help sort the wares",
    greeting: "Come closer, friend. Even looking is free today.",
    reply: {
      ask: "Today? Mostly stories from the road. Those I can afford to give away.",
      deflect: "Ah, a customer immune to a fine speech. I'll save my breath.",
      confess: "Then keep your coins for a hungry day. We can still talk.",
      tease: "Caught me. The buckle's brass. Polishes up like gold, though.",
      warn: "My purse is under my coat. Yours should be too.",
      bargain: "For a story? Give me a better one and we'll call it even.",
      gossip:
        "Carters listen for the mill wheel. If they hear it turning, they know where to stop.",
      test: "A fair price leaves enough in your pocket for supper. Ask me again when I've goods to sell.",
    },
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

export function greeting(s: Session, id: string): string {
  const first = !s.talkCounts[id + ":met"];
  const impression =
    first &&
    s.setup?.bible.cast_roles.find((c) => c.npc_id === id)
      ?.first_impression_line;
  return impression || PROFILE[id]!.greeting;
}
export function workLabel(id: string): string {
  return PROFILE[id]!.task;
}
export function topicReply(id: string, angle: Angle): string {
  return PROFILE[id]!.reply[angle];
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
