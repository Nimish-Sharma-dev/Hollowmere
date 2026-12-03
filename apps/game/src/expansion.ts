import type { Point } from "./world.ts";
import { currentPhase } from "../../../packages/engine/src/state.ts";
import type { Session } from "./session.ts";

/** Local village residents do not enter the director's eight-person story cast. */
export const NEW_BUILDINGS: Record<string, Point> = {
  home_nella: { x: 52, y: 9 },
  home_osric: { x: 60, y: 9 },
  home_lina: { x: 68, y: 9 },
  home_fen: { x: 52, y: 17 },
  home_sable: { x: 60, y: 17 },
  home_orin: { x: 68, y: 17 },
  home_mira: { x: 14, y: 42 },
  home_hugh: { x: 24, y: 42 },
  home_tess: { x: 34, y: 42 },
  home_rowan: { x: 14, y: 51 },
  home_elva: { x: 24, y: 51 },
  home_jory: { x: 34, y: 51 },
  bakery: { x: 52, y: 29 },
  inn: { x: 62, y: 29 },
  storehouse: { x: 20, y: 38 },
  granary: { x: 38, y: 44 },
};
export const RESIDENTS = [
  {
    id: "nella",
    topic: "Where can I find food?",
    reply:
      "Look for berries beside the old gate. Pick them, then open your satchel to eat.",
    name: "Nella",
    job: "Baker",
    home: { x: 52.5, y: 9.5 },
    work: { x: 52.5, y: 29.5 },
    line: "Warm ovens make early mornings bearable. Follow the south road to the new cottages.",
  },
  {
    id: "osric",
    topic: "Where do you get timber?",
    reply:
      "Take an axe to the marked trees in the old village. These roof beams started out there.",
    name: "Osric",
    job: "Carpenter",
    home: { x: 60.5, y: 9.5 },
    work: { x: 61.5, y: 25.5 },
    line: "The old village ends where these newer roofs begin. Every beam here was carried by hand.",
  },
  {
    id: "lina",
    topic: "How do I wear a coat?",
    reply: "Open your satchel and equip it. Folded wool keeps nobody warm.",
    name: "Lina",
    job: "Weaver",
    home: { x: 68.5, y: 9.5 },
    work: { x: 69.5, y: 25.5 },
    line: "I mend winter coats. Keep yours on when the weather turns.",
  },
  {
    id: "fen",
    topic: "Where are the berry bushes?",
    reply: "Head back to the old gate. Look for the berries just west of it.",
    name: "Fen",
    job: "Gardener",
    home: { x: 52.5, y: 17.5 },
    work: { x: 55.5, y: 38.5 },
    line: "The eastern gardens are quiet. The old berry bushes are back near the gate.",
  },
  {
    id: "sable",
    topic: "How do I reach the well?",
    reply: "Follow the market road west. The well is where the old paths meet.",
    name: "Sable",
    job: "Potter",
    home: { x: 60.5, y: 17.5 },
    work: { x: 63.5, y: 25.5 },
    line: "Wet clay and cold fingers: that is my morning. The market road leads back to the well.",
  },
  {
    id: "orin",
    topic: "Where can I rest?",
    reply:
      "Try the old chapel or the mill. Get close before you settle down to rest.",
    name: "Orin",
    job: "Innkeeper",
    home: { x: 68.5, y: 17.5 },
    work: { x: 62.5, y: 29.5 },
    line: "There are more roofs now, but the old chapel is still the place to warm yourself.",
  },
  {
    id: "mira",
    topic: "Can I cut the orchard trees?",
    reply:
      "Leave these saplings another year. Take your axe to a marked oak in the old village.",
    name: "Mira",
    job: "Orchard keeper",
    home: { x: 14.5, y: 42.5 },
    work: { x: 12.5, y: 46.5 },
    line: "These young trees need another season. Gather timber from the marked oaks in the old village.",
  },
  {
    id: "hugh",
    topic: "Is this the working mill?",
    reply:
      "This is the granary. Go north to the old mill if you want to find Tobin at work.",
    name: "Hugh",
    job: "Miller",
    home: { x: 24.5, y: 42.5 },
    work: { x: 38.5, y: 44.5 },
    line: "The granary is full of empty sacks. Tobin still runs the working mill to the north.",
  },
  {
    id: "tess",
    topic: "What should I carry for hunger?",
    reply:
      "Bread travels well. Berries will do in a pinch. Use either from your satchel.",
    name: "Tess",
    job: "Herbalist",
    home: { x: 34.5, y: 42.5 },
    work: { x: 35.5, y: 46.5 },
    line: "Eat before you are desperate. Your satchel keeps the useful things close.",
  },
  {
    id: "rowan",
    topic: "What do you hear?",
    reply:
      "A low hum by the hives. I can tell which box is busiest without lifting the lid.",
    name: "Rowan",
    job: "Beekeeper",
    home: { x: 14.5, y: 51.5 },
    work: { x: 17.5, y: 47.5 },
    line: "A quiet village is not an empty one. Listen past the wind and you will hear us.",
  },
  {
    id: "elva",
    topic: "What do my hems tell you?",
    reply:
      "Mud on the inside of the seam. You walked a wet road before you came here.",
    name: "Elva",
    job: "Seamstress",
    home: { x: 24.5, y: 51.5 },
    work: { x: 24.5, y: 47.5 },
    line: "I can tell who has travelled by the hems of their coat. Yours has a story.",
  },
  {
    id: "jory",
    topic: "Which way to the old village?",
    reply:
      "Follow the lane north from the cottages. It takes you back through the old gate.",
    name: "Jory",
    job: "Farmhand",
    home: { x: 34.5, y: 51.5 },
    work: { x: 43.5, y: 50.5 },
    line: "The south lane goes all the way back to the old gate. Stay on it and you will find your way.",
  },
];
export function residentPosition(
  resident: (typeof RESIDENTS)[number],
  s: Session,
): Point {
  const phase = currentPhase(s.state);
  return phase === "night" || phase === "evening"
    ? resident.home
    : resident.work;
}
export function nearbyResident(s: Session) {
  return RESIDENTS.find((r) => {
    const p = residentPosition(r, s);
    return Math.hypot(p.x - s.position.x, p.y - s.position.y) < 1.8;
  });
}
