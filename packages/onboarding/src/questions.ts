import type { Archetype } from "../../director/src/bible.ts";

export interface Choice {
  id: string;
  label: string;
  archetype: Archetype;
}
export interface Question {
  id: string;
  text: string;
  choices?: Choice[];
}
const choices = (rows: [string, string, Archetype][]): Choice[] =>
  rows.map(([id, label, archetype]) => ({ id, label, archetype }));
export const QUESTIONS: Question[] = [
  {
    id: "bread",
    text: "One loaf. A hungry child and a hungry soldier. Who eats?",
    choices: choices([
      ["child", "Give it to the child.", "shepherd"],
      ["share", "Split it between them.", "peacemaker"],
      ["keep", "Keep it. Tomorrow is uncertain.", "scavenger"],
    ]),
  },
  {
    id: "chest",
    text: "A locked chest in an empty house. What do you do?",
    choices: choices([
      ["leave", "Leave it where it lies.", "lone_wolf"],
      ["open", "Find a way to open it.", "trickster"],
      ["owner", "Find its owner.", "peacemaker"],
    ]),
  },
  {
    id: "gate",
    text: "A guard bars the road as the snow begins. Your next move?",
    choices: choices([
      ["plead", "Ask for shelter for everyone.", "shepherd"],
      ["force", "Make the guard step aside.", "tyrant"],
      ["woods", "Take the path through the trees.", "lone_wolf"],
    ]),
  },
  {
    id: "promise",
    text: "A friend asks you to hide a stolen sack of grain.",
    choices: choices([
      ["hide", "Hide it, but ask who is hungry.", "trickster"],
      ["return", "Help them return it quietly.", "peacemaker"],
      ["price", "Keep a share for the risk.", "scavenger"],
    ]),
  },
  {
    id: "winter",
    text: "Winter is coming. What do you build first?",
    choices: choices([
      ["hearth", "A hearth with room for others.", "shepherd"],
      ["wall", "A wall and a locked gate.", "tyrant"],
      ["pack", "A pack for the road.", "lone_wolf"],
    ]),
  },
  {
    id: "arrival",
    text: "Beyond the fire, a village waits. Where would you go?",
    choices: choices([
      ["chapel", "A chapel. I need rest.", "shepherd"],
      ["mill", "A mill. I can offer work.", "peacemaker"],
      ["forest", "The forest. I prefer my own company.", "lone_wolf"],
      ["gate", "The gate. Let them see me coming.", "tyrant"],
    ]),
  },
  { id: "past", text: "In one sentence, what are you running from?" },
];
export type Answers = Record<string, string>;
export function validateAnswers(answers: Answers): void {
  for (const q of QUESTIONS) {
    const value = answers[q.id];
    if (
      typeof value !== "string" ||
      !value.trim() ||
      (q.choices && !q.choices.some((c) => c.id === value))
    )
      throw new Error(`Answer required: ${q.id}`);
  }
}
