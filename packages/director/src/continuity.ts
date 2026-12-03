import type { ContentBundle, Id } from '../../shared/src/index.ts';
import { parseEffect } from '../../engine/src/events.ts';
import type { EventLogEntry, GameState, NpcState } from '../../engine/src/state.ts';
import { dayOf, phaseOfTick } from '../../engine/src/time.ts';
import { validateRunBible } from './bible.ts';
import type { RunBible } from './bible.ts';
import { DILEMMA_TEMPLATES } from './dilemmas.ts';
import type { Lore } from './lore.ts';
import { runDirectedGame } from './runtime.ts';
import type { DecisionLog, DirectedOptions } from './runtime.ts';

export interface SimulationTrace {
  seed: number;
  days: number;
  bible: RunBible;
  decisions: DecisionLog[];
  events: EventLogEntry[];
  finalNpcs: Record<Id, NpcState>;
  violations: string[];
  finalHash: string;
}

export interface ContinuityViolation {
  seed: number;
  tick: number;
  eventId: string;
  conflict: string;
}

export interface ContinuityOptions {
  /** Replay the seed to verify NPC liveness and flags at exact event ticks (default: true). */
  replay?: boolean;
  policy?: DirectedOptions['policy'];
  behaviourTags?: DirectedOptions['behaviourTags'];
}

export interface ContinuitySummary {
  runsChecked: number;
  eventsChecked: number;
  decisionsChecked: number;
  violations: ContinuityViolation[];
}

interface TickSnapshot {
  alive: Record<Id, boolean>;
  flags: Record<string, true>;
}

/**
 * Audit a single simulated run trace for narrative continuity violations:
 * dead-NPC participation, role/slot mismatches, unresolved placeholders,
 * contradictory flags/cooldowns/maxRuns, Run Bible inconsistencies, and replay drift.
 */
export async function checkRunContinuity(
  trace: SimulationTrace,
  content: ContentBundle,
  lore: Lore,
  opts: ContinuityOptions = {},
): Promise<ContinuityViolation[]> {
  const out: ContinuityViolation[] = [];
  const add = (tick: number, eventId: string, conflict: string): void => {
    out.push({ seed: trace.seed, tick, eventId, conflict });
  };

  for (const inv of trace.violations) {
    add(0, 'engine_invariant', `Engine invariant violation recorded in trace: ${inv}`);
  }

  const bibleCheck = validateRunBible(trace.bible, { content, lore });
  if (!bibleCheck.ok) {
    add(0, 'run_bible', `Invalid Run Bible: ${bibleCheck.errors.join('; ')}`);
  }

  const roleByNpc = new Map<Id, string>();
  for (const c of trace.bible.cast_roles) roleByNpc.set(c.npc_id, c.role_id);

  const crisis = lore.crises[trace.bible.crisis.crisis_id];
  const antagId = trace.bible.fingerprint.antagonist_npc_id;
  const antagRole = roleByNpc.get(antagId);
  if (!crisis || !antagRole || !crisis.antagonistRoles.includes(antagRole)) {
    add(0, 'run_bible', `Antagonist ${antagId} (${antagRole ?? 'unassigned'}) does not hold an antagonist role for crisis ${trace.bible.crisis.crisis_id}`);
  }

  for (const clueRef of trace.bible.crisis.clues) {
    if (!lore.clues[clueRef.clue_id]) {
      add(0, 'run_bible', `Crisis clue ${clueRef.clue_id} does not exist in lore`);
    }
    const secret = trace.bible.secrets.find((s) => s.secret_id === clueRef.reveals_secret_id);
    if (!secret) {
      add(0, 'run_bible', `Crisis clue ${clueRef.clue_id} references unknown bible secret ${clueRef.reveals_secret_id}`);
    } else if (secret.holder_npc_id !== antagId) {
      add(0, 'run_bible', `Crisis clue ${clueRef.clue_id} reveals secret held by ${secret.holder_npc_id} instead of antagonist ${antagId}`);
    }
  }

  const snapshots = new Map<number, TickSnapshot>();
  const shouldReplay = opts.replay ?? true;
  if (shouldReplay && trace.days > 0) {
    const neededTicks = new Set(trace.events.map((e) => e.tick));
    const capture = (state: GameState): void => {
      if (snapshots.has(state.tick) || (!neededTicks.has(state.tick) && state.tick !== 0)) return;
      const alive: Record<Id, boolean> = {};
      for (const [id, npc] of Object.entries(state.npcs)) alive[id] = npc.alive;
      snapshots.set(state.tick, { alive, flags: { ...state.flags } });
    };
    const replayed = await runDirectedGame(content, lore, {
      seed: trace.seed,
      days: trace.days,
      bible: trace.bible,
      policy: opts.policy,
      behaviourTags: opts.behaviourTags,
      onTick: capture,
    });
    if (replayed.finalHash !== trace.finalHash) {
      add(trace.days * 240, 'replay', `Replay hash mismatch: expected ${trace.finalHash}, got ${replayed.finalHash}`);
    }
    if (replayed.decisions.length !== trace.decisions.length) {
      add(0, 'replay', `Replay decision count mismatch: expected ${trace.decisions.length}, got ${replayed.decisions.length}`);
    }
  }

  let prevDecisionTick = -1;
  for (const d of trace.decisions) {
    if (d.tick < prevDecisionTick) {
      add(d.tick, d.eventId ?? 'decision', `Non-monotonic decision tick ${d.tick} < ${prevDecisionTick}`);
    }
    prevDecisionTick = d.tick;
    if (d.source === 'none' || !d.eventId) {
      add(d.tick, d.eventId ?? 'none', `Director decision failed (${d.reason ?? 'no_event'}) on day ${d.day}`);
      continue;
    }
    const matched = trace.events.some((e) => e.tick === d.tick && e.eventId === d.eventId);
    if (!matched) {
      add(d.tick, d.eventId, `Decision for ${d.eventId} at tick ${d.tick} has no matching entry in event log`);
    }
  }

  let prevEventTick = -1;
  const runCounts = new Map<Id, number>();
  const lastRunDay = new Map<Id, number>();
  const observedFlags = new Set<string>();

  for (const evLog of trace.events) {
    if (evLog.tick < prevEventTick) {
      add(evLog.tick, evLog.eventId, `Event log out of chronological order (${evLog.tick} < ${prevEventTick})`);
    }
    prevEventTick = evLog.tick;

    const evDef = content.events[evLog.eventId];
    if (!evDef) {
      add(evLog.tick, evLog.eventId, `Unknown event id ${evLog.eventId} in event log`);
      continue;
    }

    const expectedDay = dayOf(evLog.tick);
    if (evLog.day !== expectedDay) {
      add(evLog.tick, evLog.eventId, `Event day ${evLog.day} disagrees with tick ${evLog.tick} (expected day ${expectedDay})`);
    }

    const prevCount = runCounts.get(evLog.eventId) ?? 0;
    if (evDef.maxRuns !== undefined && prevCount >= evDef.maxRuns) {
      add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} ran ${prevCount + 1} times, exceeding maxRuns=${evDef.maxRuns}`);
    }
    runCounts.set(evLog.eventId, prevCount + 1);

    const prevDay = lastRunDay.get(evLog.eventId);
    if (evDef.cooldownDays !== undefined && prevDay !== undefined && evLog.day < prevDay + evDef.cooldownDays) {
      add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} ran on day ${evLog.day} before cooldown (${prevDay} + ${evDef.cooldownDays})`);
    }
    lastRunDay.set(evLog.eventId, evLog.day);

    const snap = snapshots.get(evLog.tick);
    const rq = evDef.requirements;
    if (rq) {
      if (rq.minDay !== undefined && evLog.day < rq.minDay) {
        add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} ran on day ${evLog.day} before minDay=${rq.minDay}`);
      }
      if (rq.maxDay !== undefined && evLog.day > rq.maxDay) {
        add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} ran on day ${evLog.day} after maxDay=${rq.maxDay}`);
      }
      if (rq.phase && !rq.phase.includes(phaseOfTick(evLog.tick))) {
        add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} ran in phase ${phaseOfTick(evLog.tick)}, allowed=${rq.phase.join(',')}`);
      }
      for (const reqFlag of rq.flagsAll ?? []) {
        const has = snap ? Boolean(snap.flags[reqFlag]) : observedFlags.has(reqFlag);
        if (!has) {
          add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} requires flag "${reqFlag}" which was not set at tick ${evLog.tick}`);
        }
      }
      for (const forbidFlag of rq.flagsNone ?? []) {
        const has = snap ? Boolean(snap.flags[forbidFlag]) : observedFlags.has(forbidFlag);
        if (has) {
          add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} forbids flag "${forbidFlag}" which was already set before tick ${evLog.tick}`);
        }
      }
    }

    const slots = Object.keys(evDef.slots);
    const assignedSlots = Object.keys(evLog.assignment);
    if (slots.length !== assignedSlots.length || !slots.every((s) => s in evLog.assignment)) {
      add(evLog.tick, evLog.eventId, `Slot assignment mismatch for ${evLog.eventId}: expected [${slots.join(',')}], got [${assignedSlots.join(',')}]`);
    }

    const seenNpcs = new Set<Id>();
    for (const [slot, npcId] of Object.entries(evLog.assignment)) {
      if (seenNpcs.has(npcId)) {
        add(evLog.tick, evLog.eventId, `NPC ${npcId} assigned to multiple slots in ${evLog.eventId}`);
      }
      seenNpcs.add(npcId);

      const npcDef = content.npcs[npcId];
      if (!npcDef) {
        add(evLog.tick, evLog.eventId, `Assigned unknown NPC ${npcId} to slot "${slot}"`);
        continue;
      }

      const slotDef = evDef.slots[slot];
      const runRole = roleByNpc.get(npcId) ?? trace.finalNpcs[npcId]?.role ?? null;
      if (!slotDef) {
        add(evLog.tick, evLog.eventId, `Assignment contains unknown slot "${slot}" for ${evLog.eventId}`);
      } else if (!runRole || !slotDef.roles.includes(runRole)) {
        add(evLog.tick, evLog.eventId, `NPC ${npcId} (role=${runRole ?? 'none'}) cannot fill slot "${slot}" (allows ${slotDef.roles.join(',')})`);
      }

      const aliveAtTick = snap ? snap.alive[npcId] : trace.finalNpcs[npcId]?.alive;
      if (aliveAtTick === false) {
        add(evLog.tick, evLog.eventId, `Dead NPC ${npcId} participated in event ${evLog.eventId} (slot "${slot}") at tick ${evLog.tick}`);
      }
    }

    for (const line of evLog.text) {
      const unresolved = /\{([a-z0-9_]+)\}/.exec(line);
      if (unresolved) {
        add(evLog.tick, evLog.eventId, `Unresolved placeholder {${unresolved[1]}} in event text: "${line}"`);
      }
    }
    for (let i = 0; i < evDef.beats.length; i++) {
      const template = evDef.beats[i]!;
      const rendered = evLog.text[i];
      if (rendered === undefined) {
        add(evLog.tick, evLog.eventId, `Missing rendered beat #${i + 1} for ${evLog.eventId}`);
        continue;
      }
      for (const m of template.matchAll(/\{([^}]*)\}/g)) {
        const npcId = evLog.assignment[m[1]!];
        const expectedName = npcId ? content.npcs[npcId]?.name : undefined;
        if (expectedName && !rendered.includes(expectedName)) {
          add(evLog.tick, evLog.eventId, `Rendered beat #${i + 1} omits assigned NPC ${expectedName} (${npcId}) for slot {${m[1]}}`);
        }
      }
    }

    for (const effectText of evLog.effects) {
      const parsed = parseEffect(effectText);
      if (!parsed.ok) {
        add(evLog.tick, evLog.eventId, `Invalid effect "${effectText}" in ${evLog.eventId}: ${parsed.reason}`);
        continue;
      }
      const eff = parsed.effect;
      if (eff.kind === 'flag') observedFlags.add(eff.id);
      if (eff.kind === 'clue' && !lore.clues[eff.id]) {
        add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} plants unknown clue "${eff.id}"`);
      }
      if (eff.kind === 'dilemma' && !DILEMMA_TEMPLATES[eff.id]) {
        add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} starts unknown dilemma "${eff.id}"`);
      }
      if (eff.kind === 'schedule' && !content.events[eff.event]) {
        add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} schedules unknown event "${eff.event}"`);
      }
      if (eff.kind === 'give' && !content.items[eff.item]) {
        add(evLog.tick, evLog.eventId, `Event ${evLog.eventId} gives unknown item "${eff.item}"`);
      }
      if ((eff.kind === 'trust' || eff.kind === 'spawn') && !evLog.assignment[eff.slot]) {
        add(evLog.tick, evLog.eventId, `Effect "${effectText}" references unassigned slot "${eff.slot}"`);
      }
    }
  }

  return out;
}

export async function checkTraceContinuity(
  traces: SimulationTrace[],
  content: ContentBundle,
  lore: Lore,
  opts: ContinuityOptions = {},
): Promise<ContinuitySummary> {
  const violations: ContinuityViolation[] = [];
  let eventsChecked = 0;
  let decisionsChecked = 0;
  for (const trace of traces) {
    eventsChecked += trace.events.length;
    decisionsChecked += trace.decisions.length;
    const found = await checkRunContinuity(trace, content, lore, opts);
    violations.push(...found);
  }
  return {
    runsChecked: traces.length,
    eventsChecked,
    decisionsChecked,
    violations,
  };
}

export function formatContinuityViolation(v: ContinuityViolation): string {
  return `seed=${v.seed} tick=${v.tick} event=${v.eventId} conflict=${v.conflict}`;
}
