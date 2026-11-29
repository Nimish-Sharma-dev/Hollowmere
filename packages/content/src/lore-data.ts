/**
 * Story-library DATA: secrets, clues and twists (lane B, packages/content).
 *
 * This used to live in packages/director/src/lore.ts. It lives here so the content linter and coverage report
 * (`pnpm content:lint`) check it next to the events and NPC cards. The Director reads it through `makeLore()`.
 *
 * Pure data, no node: imports, so the Edge Function bundle can include it.
 * Plan targets (vertical slice): 20 secrets, 40 clues, 4 midpoint twists. See LORE_TARGETS.
 */
export type LoreId = string;

export interface Secret {
  id: LoreId;
  /** crises this secret fits as the villain's main secret; empty means a side secret that fits any crisis */
  crisisIds: LoreId[];
  /** roles whose holder can carry this secret */
  holderRoles: string[];
  truth: string;
  clueIds: LoreId[];
}
export interface Clue {
  id: LoreId;
  /** places this clue can be found (a run picks one per clue) */
  locationIds: LoreId[];
  text: string;
}
export interface TwistRequirement {
  /** at least one NPC must hold one of these roles in the run, or the twist has no one to land on */
  roles: string[];
  /** that NPC must start at least this friendly (initial_attitude >= n): a twist about a "friend" needs a friend */
  minAttitude?: number;
}
export interface Twist {
  id: LoreId;
  name: string;
  requires: TwistRequirement;
}

/** Minimum library sizes from BUILD_PLAN.md (vertical-slice column). `pnpm content:lint` errors below these. */
export const LORE_TARGETS = { secrets: 20, clues: 40, twists: 4 } as const;

const clue = (id: LoreId, locationIds: LoreId[], text: string): Clue => ({ id, locationIds, text });

export const LORE_SECRETS: Secret[] = [
  { id: 'poisoned_cistern', crisisIds: ['poisoned_well'], holderRoles: ['traitor', 'swindler', 'impostor', 'cult_leader'], truth: 'They tainted the well, believing it would force the village to change.', clueIds: ['oily_flask', 'missing_herbs'] },
  { id: 'grain_cellar', crisisIds: ['hoarded_stores'], holderRoles: ['hoarder', 'swindler', 'smuggler'], truth: 'They have been moving grain into a hidden cellar for weeks.', clueIds: ['grain_sacks', 'ledger_gap'] },
  { id: 'night_rites', crisisIds: ['chapel_cult'], holderRoles: ['cult_leader', 'impostor', 'tyrant'], truth: 'The night vigils are a way to bind the village to one voice.', clueIds: ['candle_wax', 'chalk_marks'] },
  { id: 'gate_bribe', crisisIds: ['winter_raiders', 'hoarded_stores'], holderRoles: ['traitor', 'smuggler', 'spy'], truth: 'They were paid to leave the gate unwatched.', clueIds: ['coin_purse', 'open_latch'] },
  { id: 'false_name', crisisIds: ['chapel_cult', 'poisoned_well', 'hoarded_stores'], holderRoles: ['impostor', 'swindler', 'liar'], truth: 'They arrived under a name that is not theirs.', clueIds: ['wrong_letter', 'old_wanted_bill'] },
  { id: 'old_debt', crisisIds: ['hoarded_stores', 'winter_raiders'], holderRoles: ['tyrant', 'hoarder', 'liar'], truth: 'They are repaying a debt older than the village by any means.', clueIds: ['burned_note', 'widows_word'] },
  { id: 'stolen_cure', crisisIds: ['poisoned_well', 'chapel_cult'], holderRoles: ['thief', 'swindler', 'smuggler'], truth: 'They took the healer\'s last cure and sold it.', clueIds: ['empty_vial', 'small_footprints'] },
  { id: 'midnight_meetings', crisisIds: ['winter_raiders', 'poisoned_well'], holderRoles: ['spy', 'traitor', 'leaver'], truth: 'They meet someone outside the walls every few nights.', clueIds: ['boot_prints', 'signal_lantern'] },
  { id: 'skimmed_stores', crisisIds: ['hoarded_stores'], holderRoles: ['thief', 'hoarder', 'smuggler'], truth: 'They have been skimming a little grain from the common store every night.', clueIds: ['short_measures', 'crumb_trail'] },
  { id: 'guarded_vow', crisisIds: ['chapel_cult'], holderRoles: ['keeper', 'coward', 'leaver'], truth: 'They swore never to say what happened at the chapel years ago, and someone is now using that silence.', clueIds: ['old_vestments', 'scratched_register'] },
  { id: 'sworn_silence', crisisIds: [], holderRoles: ['liar', 'keeper', 'coward'], truth: 'They swore to keep a death quiet and have regretted it since.', clueIds: ['shared_oath', 'torn_page'] },
  { id: 'hidden_grief', crisisIds: [], holderRoles: ['griever', 'victim', 'hope'], truth: 'They are still writing to someone who is gone.', clueIds: ['unsent_letters', 'small_grave'] },
  { id: 'forged_ledger', crisisIds: ['hoarded_stores'], holderRoles: ['swindler', 'liar', 'impostor'], truth: 'They forged the store ledger to hide how much was taken.', clueIds: ['inked_fingers', 'second_ledger'] },
  { id: 'sold_antidote', crisisIds: ['poisoned_well'], holderRoles: ['swindler', 'smuggler', 'ally_trader'], truth: 'They are selling the village its own cure, and keeping the sickness going to do it.', clueIds: ['marked_flasks', 'price_tally'] },
  { id: 'chapel_keys', crisisIds: ['chapel_cult'], holderRoles: ['keeper', 'tyrant', 'impostor'], truth: 'They copied the chapel keys and use the building after dark.', clueIds: ['spare_key_mold', 'locked_side_door'] },
  { id: 'raider_map', crisisIds: ['winter_raiders'], holderRoles: ['spy', 'leaver', 'traitor'], truth: 'They drew the village\'s weak points on a map for outsiders.', clueIds: ['charcoal_map', 'torn_sketch'] },
  { id: 'false_miracle', crisisIds: ['chapel_cult', 'poisoned_well'], holderRoles: ['cult_leader', 'impostor', 'swindler'], truth: 'The miracle everyone praises was staged.', clueIds: ['stage_props', 'paid_witness'] },
  { id: 'burned_barn', crisisIds: ['hoarded_stores', 'winter_raiders'], holderRoles: ['coward', 'tyrant', 'hoarder'], truth: 'They burned the old barn to hide what had been taken out of it.', clueIds: ['scorched_beams', 'empty_hooks'] },
  { id: 'secret_love', crisisIds: [], holderRoles: ['friend', 'protector', 'hope'], truth: 'They love someone they have sworn never to speak to again.', clueIds: ['pressed_flower', 'worn_path'] },
  { id: 'borrowed_courage', crisisIds: [], holderRoles: ['hero', 'coward', 'rival'], truth: 'The deed that made them a hero was someone else\'s.', clueIds: ['faded_commendation', 'old_witness'] },
];

export const LORE_CLUES: Clue[] = [
  clue('oily_flask', ['well', 'mill'], 'A flask with an oily film, left near the water.'),
  clue('missing_herbs', ['chapel', 'forest_edge'], 'Bitter herbs are missing from the healer\'s shelf.'),
  clue('grain_sacks', ['home_alder', 'mill', 'farm'], 'Sacks stamped with this year\'s mark, stacked where they should not be.'),
  clue('ledger_gap', ['meeting_hall', 'village_gate'], 'A ledger page torn out at the exact day the stores were counted.'),
  clue('candle_wax', ['chapel', 'forest_edge'], 'Fresh wax in a place no service is held.'),
  clue('chalk_marks', ['well', 'watchtower'], 'Chalk marks repeated on stones around the village.'),
  clue('coin_purse', ['village_gate', 'forge'], 'A purse of foreign coins, hastily hidden.'),
  clue('open_latch', ['watchtower', 'village_gate'], 'The gate latch has been oiled so it will not creak.'),
  clue('wrong_letter', ['meeting_hall', 'home_tobin'], 'A letter addressed to a name nobody here answers to.'),
  clue('old_wanted_bill', ['village_gate', 'forge'], 'A faded wanted bill with a familiar face half scraped away.'),
  clue('burned_note', ['forge', 'meeting_hall'], 'Ashes of a note that mentions a sum and a date.'),
  clue('widows_word', ['chapel', 'farm'], 'A widow remembers who came asking about an old promise.'),
  clue('empty_vial', ['chapel', 'home_edda'], 'An empty vial with a healer\'s seal, cleaned too well.'),
  clue('small_footprints', ['well', 'village_gate'], 'Small footprints that go in but do not come out the same way.'),
  clue('boot_prints', ['forest_edge', 'watchtower'], 'Boot prints heading out and back at the same hour.'),
  clue('signal_lantern', ['watchtower', 'forest_edge'], 'A lantern with a shutter, hung where only the woods can see it.'),
  clue('short_measures', ['mill', 'farm'], 'Sacks that weigh a little less every morning, though the seals are unbroken.'),
  clue('crumb_trail', ['home_pip', 'meeting_hall'], 'A thin trail of grain leading away from the store.'),
  clue('old_vestments', ['chapel', 'home_edda'], 'Folded vestments that no one admits belong to the old keeper.'),
  clue('scratched_register', ['chapel', 'meeting_hall'], 'A register with one year scratched out.'),
  clue('shared_oath', ['mill', 'chapel'], 'Two names scratched beneath a promise.'),
  clue('torn_page', ['home_tobin', 'mill'], 'A torn page that should have a second half.'),
  clue('unsent_letters', ['chapel', 'home_edda'], 'A bundle of letters never sent, tied with thread.'),
  clue('small_grave', ['forest_edge', 'chapel'], 'A small cairn kept clear of weeds.'),
  clue('inked_fingers', ['meeting_hall', 'home_alder'], 'Ink-stained fingerprints on a page that should be clean.'),
  clue('second_ledger', ['home_alder', 'mill'], 'A second ledger with the same dates and different sums.'),
  clue('marked_flasks', ['well', 'chapel'], 'Flasks with a tiny maker\'s mark that matches nothing the village makes.'),
  clue('price_tally', ['forge', 'village_gate'], 'A tally of coin paid for cures that were never handed out.'),
  clue('spare_key_mold', ['forge', 'chapel'], 'A wax mold of a key, pressed twice and thrown away.'),
  clue('locked_side_door', ['chapel', 'watchtower'], 'A side door with a fresh groove worn into its lock.'),
  clue('charcoal_map', ['watchtower', 'forest_edge'], 'A charcoal map with the gate and the watchtower circled.'),
  clue('torn_sketch', ['home_wren', 'forest_edge'], 'The corner of a sketch of the village wall, torn off in a hurry.'),
  clue('stage_props', ['chapel', 'home_edda'], 'A bundle of rags and red dye hidden behind the altar.'),
  clue('paid_witness', ['village_gate', 'farm'], 'A farmhand who was paid to say what he saw, and has not slept since.'),
  clue('scorched_beams', ['farm', 'mill'], 'Scorched beams that burned from the inside out.'),
  clue('empty_hooks', ['farm', 'home_alder'], 'Rows of empty hooks where the winter stores used to hang.'),
  clue('pressed_flower', ['chapel', 'home_maren'], 'A flower pressed flat between the pages of a prayer book.'),
  clue('worn_path', ['forest_edge', 'home_voss'], 'A worn path through the weeds that ends at a single window.'),
  clue('faded_commendation', ['meeting_hall', 'home_voss'], 'A commendation with the second name scratched out.'),
  clue('old_witness', ['farm', 'village_gate'], 'An old traveller who remembers who was really there that night.'),
];

export const LORE_TWISTS: Twist[] = [
  { id: 'friend_is_informant', name: 'The friend was the informant', requires: { roles: ['spy', 'traitor'], minAttitude: 1 } },
  { id: 'victim_is_guilty', name: 'The victim was guilty', requires: { roles: ['victim'] } },
  { id: 'leader_was_right', name: 'The leader was right all along', requires: { roles: ['weary_leader'] } },
  { id: 'outsider_is_kin', name: 'The outsider is kin', requires: { roles: ['ally_trader', 'swindler', 'impostor'] } },
];
