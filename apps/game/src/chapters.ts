import type { Session } from "./session.ts";
import { LOCATIONS, distance } from "./world.ts";
import { adjustVillage } from "../../../packages/engine/src/village.ts";

// Each site has an investigation and a later intervention. The latter only
// becomes available after the investigation has been recorded.
type Site = [
  location: string,
  investigate: string,
  finding: string,
  intervene: string,
  outcome: string,
];
const sites: Record<string, Site[]> = {
  poisoned_well: [
    [
      "well",
      "Examine the well rope",
      "The lower rope smells sour even after the bucket is rinsed.",
      "Replace the fouled length of rope",
      "The bucket comes up without the sour smell.",
    ],
    [
      "mill",
      "Trace the mill's water supply",
      "The mill draws from a separate channel upstream.",
      "Mark the upstream water barrels",
      "Families can identify the barrels filled upstream.",
    ],
    [
      "chapel",
      "List the sick households",
      "The chapel register shows several households sharing one bucket.",
      "Organize separate buckets for the sick",
      "The chapel has stopped passing one bucket between beds.",
    ],
    [
      "forge",
      "Inspect the cracked kettle",
      "A split seam lets water leak out before it boils.",
      "Help seal the kettle",
      "The kettle holds enough water for a full household.",
    ],
    [
      "village_gate",
      "Check the water deliveries",
      "Unmarked casks have been arriving alongside clean ones.",
      "Mark the clean-water cart",
      "The gate watch can separate the drinking supply.",
    ],
    [
      "farm",
      "Trace the runoff ditch",
      "A shallow ditch drains toward the well stones.",
      "Divert the ditch",
      "The runoff flows away from the well.",
    ],
    [
      "meeting_hall",
      "Count clean vessels",
      "The hall has jars but no list of who needs them.",
      "Assign the spare jars",
      "Every household on the list has a clean vessel.",
    ],
  ],
  chapel_cult: [
    [
      "chapel",
      "Count the candles after vigil",
      "Several candles still burn after the bell dismisses the congregation.",
      "Move the last candles to the doorway",
      "Anyone leaving late can see the way out.",
    ],
    [
      "village_gate",
      "Compare the gate tally",
      "The gatekeeper counted fewer people returning than leaving for vigil.",
      "Arrange an escort home",
      "Late worshippers can come home with a companion.",
    ],
    [
      "meeting_hall",
      "Read the missing-person notices",
      "Two notices describe the same evening bell.",
      "Set up a return register",
      "Families now have one place to check who came home.",
    ],
    [
      "watchtower",
      "Check the bell sequence",
      "A second bell rings after the watch changes.",
      "Set a witness at the second bell",
      "The new watch records the late bell.",
    ],
    [
      "mill",
      "Check the night shelter",
      "A mill hand has been leaving a blanket for someone afraid to go home.",
      "Prepare a quiet sleeping place",
      "There is a safe bed for anyone who leaves the vigil.",
    ],
    [
      "well",
      "Trace the chalk markings",
      "Chalk arrows on the well stones point toward the chapel.",
      "Mark a public route home",
      "Travellers can follow a marked route away from the chapel.",
    ],
    [
      "forest_edge",
      "Search the lantern path",
      "A hooded lantern hangs where the path divides.",
      "Light the return path",
      "The trail back into the village is visible from the fork.",
    ],
  ],
  hoarded_stores: [
    [
      "mill",
      "Recount the flour sacks",
      "The chalk tally includes sacks that never reached the loading floor.",
      "Split the delivery tally",
      "Two hands now sign for every sack that leaves.",
    ],
    [
      "farm",
      "Inspect the threshing ledger",
      "The harvest total exceeds the deliveries recorded at the mill.",
      "Weigh the reserve grain",
      "The farmers have a measured reserve to compare with the ledger.",
    ],
    [
      "meeting_hall",
      "Compare the ration lists",
      "One household appears twice while another appears nowhere.",
      "Correct the ration list",
      "The overlooked household is included in the next distribution.",
    ],
    [
      "village_gate",
      "Check the cart manifests",
      "An evening cart crossed without a recorded load.",
      "Set a weighing point at the gate",
      "Outgoing grain now has to be weighed.",
    ],
    [
      "forge",
      "Test the market weights",
      "One measure weighs less than its stamp claims.",
      "Mark the verified weights",
      "The village can check grain sales against a common measure.",
    ],
    [
      "chapel",
      "Count the relief loaves",
      "The chapel has more names than bread portions.",
      "Arrange a shared baking rota",
      "The relief table can serve another row of households.",
    ],
    [
      "well",
      "Hear the market tally",
      "Buyers report different portions for the same grain token.",
      "Post the standard portion",
      "The market has a public measure for each token.",
    ],
  ],
  winter_raiders: [
    [
      "village_gate",
      "Inspect the gate latch",
      "Fresh gouges show where the latch has slipped.",
      "Brace the gate latch",
      "The gate holds when the watch leans against it.",
    ],
    [
      "forest_edge",
      "Read the tracks at the treeline",
      "Several boot prints turn toward the eastern approach.",
      "Mark the exposed approach",
      "Scouts can follow the approach without losing the trail.",
    ],
    [
      "watchtower",
      "Check the watch roster",
      "Two patrols change over at the same time.",
      "Stagger the patrol changes",
      "One patrol stays on duty through every change.",
    ],
    [
      "forge",
      "Inspect the signal brazier",
      "The brazier has fuel but its iron basket has split.",
      "Repair the signal basket",
      "The warning fire can be seen from the gate again.",
    ],
    [
      "mill",
      "Survey the mill crossing",
      "The crossing offers a way around the gate watch.",
      "Arrange a watch at the crossing",
      "The mill approach now has a lookout.",
    ],
    [
      "chapel",
      "Count beds behind cover",
      "The chapel has room for families if the aisles are cleared.",
      "Prepare the refuge beds",
      "Families have a covered fallback position.",
    ],
    [
      "meeting_hall",
      "Test the alarm relay",
      "The warning reaches the hall but stops there.",
      "Assign alarm runners",
      "The warning now reaches the outlying cottages.",
    ],
  ],
};
export interface Chapter {
  index: number;
  route: "council" | "witness";
  previous: string;
  decision?: "publish" | "entrust";
  final: boolean;
}
export interface StoryRecord {
  day: number;
  index?: number;
  complete: boolean;
  text: string;
  decision?: Chapter["decision"];
}
const finalMeasures: Record<string, [string, string, string, string]> = {
  poisoned_well: [
    "well",
    "Close the contaminated draw point",
    "The well is roped off. Upstream water is available while the village decides who will oversee distribution.",
    "the clean-water distribution",
  ],
  chapel_cult: [
    "chapel",
    "Bring the missing-person register to the chapel",
    "Families can now compare the vigil register with the list of people who returned.",
    "the search for missing villagers",
  ],
  hoarded_stores: [
    "mill",
    "Open the reserve for a witnessed count",
    "The reserve is on the scales. Households can finally compare their ration slips with the grain on hand.",
    "the winter ration plan",
  ],
  winter_raiders: [
    "village_gate",
    "Muster the watch at the gate",
    "The patrols have assembled. The gate and the mill crossing can now be guarded together.",
    "the village defence",
  ],
};
export function siteFor(s: Session, index: number) {
  const table = sites[s.setup!.bible.crisis.crisis_id] ?? sites.winter_raiders!;
  if (index === 14) {
    const [location, task, result] =
      finalMeasures[s.setup!.bible.crisis.crisis_id] ??
      finalMeasures.winter_raiders!;
    return { location, task, result };
  }
  const site = table[index % table.length]!;
  return {
    location: site[0],
    task: index < table.length ? site[1] : site[3],
    result: index < table.length ? site[2] : site[4],
  };
}
const openingResults = {
  provisions: "Food reached the households that needed it.",
  firewood: "The firewood reached the village hearth.",
  accounts: "A witness account was entered in the Journal.",
  refuge: "A safe place to sleep was established.",
};
export function nextChapter(s: Session, day: number): Chapter {
  const old = s.dailyMission,
    history = (s.storyHistory ??= []);
  if (old && old.day < day && !history.some((r) => r.day === old.day)) {
    const text = old.chapter
      ? chapterOutcome(s, old.chapter, old.step)
      : old.step === 2
        ? (old.account ?? openingResults[old.path])
        : "The opening request was left unfinished.";
    history.push({
      day: old.day,
      index: old.chapter?.index,
      complete: old.step === 2,
      text,
      decision: old.chapter?.decision,
    });
  }
  const last = history.at(-1);
  const completed = new Set(
    history.filter((r) => r.complete).map((r) => r.index),
  );
  const route =
    last?.decision === "entrust" ||
    (!last?.decision && old?.next === "accounts")
      ? "witness"
      : "council";
  const offset = old?.chapter
    ? old.chapter.index + (route === "witness" ? 2 : 1)
    : ["provisions", "accounts", "refuge", "firewood"].indexOf(
        old?.path ?? "provisions",
      );
  const candidates = Array.from({ length: 14 }, (_, i) => (offset + i) % 14);
  const index =
    candidates.find(
      (i) =>
        !completed.has(i) &&
        (i < 7 || completed.has(i - 7)) &&
        i !== last?.index,
    ) ??
    candidates.find(
      (i) => !completed.has(i) && (i < 7 || completed.has(i - 7)),
    ) ??
    0;
  return {
    index: day >= s.setup!.bible.crisis.clock_days ? 14 : index,
    route,
    previous: last?.text ?? "The village is looking for a lead.",
    final: day >= s.setup!.bible.crisis.clock_days,
  };
}
export function chapterOutcome(s: Session, ch: Chapter, step: number) {
  const site = siteFor(s, ch.index);
  if (step < 2)
    return step === 1
      ? "Unfinished lead: " + site.result
      : "No report was filed for " + site.task.toLowerCase() + ".";
  if (ch.final) {
    const plan = (finalMeasures[s.setup!.bible.crisis.crisis_id] ??
      finalMeasures.winter_raiders!)[3];
    return ch.decision === "publish"
      ? "The council took public responsibility for " + plan + "."
      : "Local witnesses took responsibility for " + plan + ".";
  }
  return (
    site.result +
    (ch.decision === "publish"
      ? " The finding is on the public record."
      : " A witness agreed to follow it up privately.")
  );
}
export function fieldTask(s: Session) {
  const m = s.dailyMission,
    ch = m?.chapter;
  if (!ch || !m || m.step === 2 || s.interior) return;
  const site = siteFor(s, ch.index);
  if (m.step === 0) return { location: site.location, label: site.task };
  if (ch.route === "council" || !m.contact)
    return {
      location: "meeting_hall",
      label: ch.final ? "Decide the village response" : "File the day's report",
    };
}
export function nearbyFieldTask(s: Session) {
  const field = fieldTask(s);
  return field && distance(s.position, LOCATIONS[field.location]!) < 1.8
    ? field
    : undefined;
}
export function investigate(s: Session) {
  const m = s.dailyMission;
  if (!m?.chapter || m.step !== 0 || !nearbyFieldTask(s)) return;
  const site = siteFor(s, m.chapter.index);
  m.account = site.result;
  const crisis = s.setup!.bible.crisis;
  if (m.day >= Math.ceil(crisis.clock_days / 2)) {
    const clue = crisis.clues.find(
      (c) =>
        c.location_id === site.location &&
        s.state.plantedClues.includes(c.clue_id) &&
        !s.journey.memory.journal.discoveredClues.includes(c.clue_id),
    );
    if (clue) s.journey.memory.journal.discoveredClues.push(clue.clue_id);
  }
  m.step = 1;
}
export function decideReport(
  s: Session,
  decision: NonNullable<Chapter["decision"]>,
  speaker?: string,
) {
  const m = s.dailyMission,
    ch = m?.chapter;
  if (!ch || !m || m.step !== 1) return false;
  if (
    ch.route === "witness" && m.contact
      ? speaker !== m.contact
      : !nearbyFieldTask(s)
  )
    return false;
  ch.decision = decision;
  m.step = 2;
  adjustVillage(s.state, decision === "publish" ? "trust" : "unity", 0.5);
  if (
    ch.final &&
    s.storyHistory?.some((r) => r.index !== undefined && r.complete)
  )
    s.state.flags.story_crisis_resolved = true;
  return true;
}
