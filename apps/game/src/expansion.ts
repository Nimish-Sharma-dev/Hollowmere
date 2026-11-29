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
    name: "Nella",
    job: "Baker",
    home: { x: 52.5, y: 9.5 },
    work: { x: 52.5, y: 29.5 },
    line: "Warm ovens make early mornings bearable. Follow the south road to the new cottages.",
  },
  {
    id: "osric",
    name: "Osric",
    job: "Carpenter",
    home: { x: 60.5, y: 9.5 },
    work: { x: 61.5, y: 25.5 },
    line: "The old village ends where these newer roofs begin. Every beam here was carried by hand.",
  },
  {
    id: "lina",
    name: "Lina",
    job: "Weaver",
    home: { x: 68.5, y: 9.5 },
    work: { x: 69.5, y: 25.5 },
    line: "I mend winter coats. Keep yours on when the weather turns.",
  },
  {
    id: "fen",
    name: "Fen",
    job: "Gardener",
    home: { x: 52.5, y: 17.5 },
    work: { x: 55.5, y: 38.5 },
    line: "The eastern gardens are quiet. The old berry bushes are back near the gate.",
  },
  {
    id: "sable",
    name: "Sable",
    job: "Potter",
    home: { x: 60.5, y: 17.5 },
    work: { x: 63.5, y: 25.5 },
    line: "Wet clay and cold fingers: that is my morning. The market road leads back to the well.",
  },
  {
    id: "orin",
    name: "Orin",
    job: "Innkeeper",
    home: { x: 68.5, y: 17.5 },
    work: { x: 62.5, y: 29.5 },
    line: "There are more roofs now, but the old chapel is still the place to warm yourself.",
  },
  {
    id: "mira",
    name: "Mira",
    job: "Orchard keeper",
    home: { x: 14.5, y: 42.5 },
    work: { x: 12.5, y: 46.5 },
    line: "These young trees need another season. Gather timber from the marked oaks in the old village.",
  },
  {
    id: "hugh",
    name: "Hugh",
    job: "Miller",
    home: { x: 24.5, y: 42.5 },
    work: { x: 38.5, y: 44.5 },
    line: "The granary is full of empty sacks. Tobin still runs the working mill to the north.",
  },
  {
    id: "tess",
    name: "Tess",
    job: "Herbalist",
    home: { x: 34.5, y: 42.5 },
    work: { x: 35.5, y: 46.5 },
    line: "Eat before you are desperate. Your satchel keeps the useful things close.",
  },
  {
    id: "rowan",
    name: "Rowan",
    job: "Beekeeper",
    home: { x: 14.5, y: 51.5 },
    work: { x: 17.5, y: 47.5 },
    line: "A quiet village is not an empty one. Listen past the wind and you will hear us.",
  },
  {
    id: "elva",
    name: "Elva",
    job: "Seamstress",
    home: { x: 24.5, y: 51.5 },
    work: { x: 24.5, y: 47.5 },
    line: "I can tell who has travelled by the hems of their coat. Yours has a story.",
  },
  {
    id: "jory",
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
