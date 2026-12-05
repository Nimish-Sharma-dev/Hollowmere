import type { Session } from "./session.ts";
import { currentDay } from "../../../packages/engine/src/state.ts";

const errands = {
  berries: { title: "Pick berries from the village bushes", target: 3 },
  wood: { title: "Cut firewood at a marked oak", target: 3 },
  stone: { title: "Collect stone from an outcrop", target: 2 },
  bed: { title: "Take a short rest at a bed", target: 1 },
} as const;
export type Errand = keyof typeof errands;
export type ErrandProgress = {
  day: number;
  counts: Partial<Record<Errand, number>>;
};
const resources = ["berries", "wood", "stone"] as const;

export function dailyErrands(s: Session) {
  const day = currentDay(s.state);
  const first = ((s.state.seed >>> 0) + day - 1) % resources.length;
  const ids: Errand[] = [
    resources[first]!,
    resources[(first + 1) % resources.length]!,
    "bed",
  ];
  return ids.map((id) => ({
    id,
    ...errands[id],
    done: s.errands?.day === day ? (s.errands.counts[id] ?? 0) : 0,
  }));
}

// Exploration has no story chapter. From the second dawn, two village jobs form its daily mission.
export function explorationMission(s: Session) {
  if (s.setup || currentDay(s.state) < 2) return;
  const jobs = dailyErrands(s);
  const done = jobs.filter((job) => job.done === job.target).length;
  const next = done < 2 ? jobs.find((job) => job.done < job.target) : undefined;
  return {
    next,
    text: next
      ? "Finish any 2 village jobs (" +
        done +
        "/2). " +
        next.title +
        " (" +
        next.done +
        "/" +
        next.target +
        "). See Journal for all three."
      : "Daily mission complete. Rest until morning when ready.",
  };
}

export function creditErrand(s: Session, id: Errand, amount: number) {
  const quest = dailyErrands(s).find((q) => q.id === id);
  if (!quest || amount <= 0 || quest.done >= quest.target) return;
  const day = currentDay(s.state);
  if (s.errands?.day !== day) s.errands = { day, counts: {} };
  s.errands.counts[id] = Math.min(quest.target, quest.done + amount);
}

export function validErrands(progress: ErrandProgress, today: number) {
  return (
    Number.isInteger(progress.day) &&
    progress.day >= 1 &&
    progress.day <= today &&
    !!progress.counts &&
    typeof progress.counts === "object" &&
    !Array.isArray(progress.counts) &&
    Object.entries(progress.counts).every(
      ([id, n]) =>
        Object.hasOwn(errands, id) &&
        Number.isInteger(n) &&
        n >= 0 &&
        n <= errands[id as Errand].target,
    )
  );
}
