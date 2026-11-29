import { QUESTIONS } from "../../onboarding/src/questions.ts";
import type { Answers } from "../../onboarding/src/questions.ts";
export const PERSONAS = [
  "ruthless pragmatist",
  "guilt-ridden healer",
  "curious tinkerer",
  "paranoid loner",
  "charming liar",
  "protective parent",
  "reluctant leader",
  "thrill-seeker",
  "rule follower",
  "grieving veteran",
];
export function personaAnswers(index: number): Answers {
  const answers: Answers = {};
  for (const [qIndex, q] of QUESTIONS.entries())
    answers[q.id] = q.choices
      ? q.choices[(index + qIndex * 3) % q.choices.length]!.id
      : `The ${["debt", "fire", "promise", "winter", "lie", "house", "battle", "storm", "sentence", "loss"][index % 10]} I left behind`;
  return answers;
}
