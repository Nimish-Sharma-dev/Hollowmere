import { writeFileSync } from "node:fs";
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
const lines: Record<string, string[]> = {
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
const bank = Object.fromEntries(
  Object.entries(objects).map(([id, object]) => [
    id,
    Object.fromEntries(
      Object.entries(lines).map(([angle, text]) => [
        angle,
        text.map((t) => t.replaceAll("{object}", object)),
      ]),
    ),
  ]),
);
writeFileSync(
  "packages/content/data/dialogue.json",
  JSON.stringify(bank, null, 2) + "\n",
);
