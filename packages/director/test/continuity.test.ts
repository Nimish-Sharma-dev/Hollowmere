import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackBible,
  checkRunContinuity,
  checkTraceContinuity,
  formatContinuityViolation,
  runDirectedGame,
} from '../src/index.ts';
import type { SimulationTrace } from '../src/index.ts';
import { content, lore } from './fixtures.ts';

async function makeTrace(seed: number, days = 3): Promise<SimulationTrace> {
  const { bible } = buildFallbackBible(content, lore, { seed });
  const r = await runDirectedGame(content, lore, { seed, days, bible });
  return {
    seed,
    days,
    bible: r.bible,
    decisions: r.decisions,
    events: r.state.eventLog,
    finalNpcs: r.state.npcs,
    violations: r.violations,
    finalHash: r.finalHash,
  };
}

test('T034: continuity checker passes with deterministic replay on valid runs', async () => {
  const traces = await Promise.all([1, 2, 3, 4, 5].map((seed) => makeTrace(seed, 3)));
  const summary = await checkTraceContinuity(traces, content, lore, { replay: true });
  assert.equal(summary.runsChecked, 5);
  assert.equal(summary.violations.length, 0);
  assert.ok(summary.eventsChecked >= 30);
});

test('T034: failing cases report seed, tick, eventId and conflicting fact', async () => {
  const base = await makeTrace(42, 3);
  const slottedIdx = base.events.findIndex((e) => Object.keys(e.assignment).length > 0);
  assert.ok(slottedIdx >= 0);

  // 1. Dead NPC participation
  const deadTrace = structuredClone(base);
  const targetEvent = deadTrace.events[slottedIdx]!;
  const [slot, npcId] = Object.entries(targetEvent.assignment)[0]!;
  deadTrace.finalNpcs[npcId]!.alive = false;
  const deadHits = await checkRunContinuity(deadTrace, content, lore, { replay: false });
  assert.ok(deadHits.some((v) => v.seed === 42 && v.tick === targetEvent.tick && v.eventId === targetEvent.eventId && v.conflict.includes('Dead NPC')));
  assert.match(formatContinuityViolation(deadHits[0]!), /seed=42 tick=\d+ event=/);

  // 2. Unresolved placeholder & wrong NPC name
  const placeholderTrace = structuredClone(base);
  placeholderTrace.events[slottedIdx]!.text[0] = `Something happened to {${slot}}`;
  const placeholderHits = await checkRunContinuity(placeholderTrace, content, lore, { replay: false });
  assert.ok(placeholderHits.some((v) => v.seed === 42 && v.eventId === targetEvent.eventId && v.conflict.includes('Unresolved placeholder')));

  // 3. Cooldown violation and maxRuns=1 violation
  const dupTrace = structuredClone(base);
  const coolEvent = Object.values(content.events).find((e) => (e.cooldownDays ?? 0) >= 2 && Object.keys(e.slots).length > 0)!;
  const fakeAssignment: Record<string, string> = {};
  for (const [s, def] of Object.entries(coolEvent.slots)) {
    const pick = dupTrace.bible.cast_roles.find((c) => def.roles.includes(c.role_id) && !Object.values(fakeAssignment).includes(c.npc_id));
    if (pick) fakeAssignment[s] = pick.npc_id;
  }
  const fakeText = coolEvent.beats.map((b) =>
    b.replace(/\{([^}]*)\}/g, (_m, s: string) => content.npcs[fakeAssignment[s] ?? '']?.name ?? s),
  );
  dupTrace.events.push(
    { tick: 700, day: 3, eventId: coolEvent.id, assignment: fakeAssignment, effects: [...coolEvent.effects], text: fakeText },
    { tick: 710, day: 3, eventId: coolEvent.id, assignment: fakeAssignment, effects: [...coolEvent.effects], text: fakeText },
  );
  const dupHits = await checkRunContinuity(dupTrace, content, lore, { replay: false });
  assert.ok(dupHits.some((v) => v.seed === 42 && v.tick === 710 && v.eventId === coolEvent.id && v.conflict.includes('before cooldown')));

  const maxRunsContent = structuredClone(content);
  maxRunsContent.events[coolEvent.id]!.maxRuns = 1;
  const maxHits = await checkRunContinuity(dupTrace, maxRunsContent, lore, { replay: false });
  assert.ok(maxHits.some((v) => v.seed === 42 && v.tick === 710 && v.eventId === coolEvent.id && v.conflict.includes('maxRuns=1')));

  // 4. Role mismatch in slot assignment
  const badRoleTrace = structuredClone(base);
  const mismatchedNpc = Object.keys(content.npcs).find((id) => id !== npcId && !content.events[targetEvent.eventId]!.slots[slot]!.roles.includes(badRoleTrace.finalNpcs[id]!.role ?? ''));
  if (mismatchedNpc) {
    badRoleTrace.events[slottedIdx]!.assignment[slot] = mismatchedNpc;
    const roleHits = await checkRunContinuity(badRoleTrace, content, lore, { replay: false });
    assert.ok(roleHits.some((v) => v.seed === 42 && v.eventId === targetEvent.eventId && v.conflict.includes('cannot fill slot')));
  }
});
