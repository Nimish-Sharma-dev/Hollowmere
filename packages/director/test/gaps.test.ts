import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lintContent } from '../../content/src/index.ts';
import {
  DEFAULT_PROXY_CONFIG,
  InMemoryProxyStore,
  LlmClient,
  MockProvider,
  handleLlmRequest,
  harvestGaps,
  lintLore,
} from '../src/index.ts';
import type { GapInput } from '../src/index.ts';
import { content, lore, sampleVars } from './fixtures.ts';

test('T035: logged proxy library_gap is open before authoring, scaffoldable, and resolved by authored content', async () => {
  const fixturePath = join(import.meta.dirname, 'fixtures', 'content-gaps.json');
  const fixture = JSON.parse(readFileSync(fixturePath, 'utf8')) as GapInput[];

  // 1. Capture gaps through the actual proxy store
  const provider = new MockProvider(() => JSON.stringify({
    diagnosis: 'need winter scout tension',
    options_considered: [1, 2, 3].map((n) => ({ event_id: `e${n}`, stance: 'challenge', pitch: 'p', risk: 'r' })),
    chosen_event_id: 'e1',
    stance: 'challenge',
    slot_assignments: {},
    npc_spawns: [],
    tone: 'folk_horror',
    difficulty_adjust: 0,
    dilemma_template_id: null,
    rumor_seed: null,
    foreshadow_clue_id: null,
    player_facing_cause: 'c',
    plan_ahead: ['a', 'b'],
    library_gap: fixture.map((f) => f.gap),
  }));
  const client = new LlmClient({ provider, model: 'mock' });
  const store = new InMemoryProxyStore();
  const res = await handleLlmRequest(
    { store, client, config: DEFAULT_PROXY_CONFIG },
    { playerId: 'player_1', runId: 'run_1', promptId: 'P3', vars: sampleVars('P3') },
  );
  assert.equal(res.status, 'ok');

  // 2. Against baseline content (before consuming the two M7 gap events), both gaps are open with valid scaffolds
  const baselineContent = structuredClone(content);
  delete baselineContent.events['watchtower_signal'];
  delete baselineContent.events['market_contraband'];
  const before = harvestGaps(store.exportGaps(), baselineContent, lore);
  assert.equal(before.open, 2);
  assert.equal(before.resolved, 0);
  for (const item of before.items) {
    assert.ok(item.scaffold);
    baselineContent.events[item.scaffold.id] = item.scaffold;
  }
  assert.deepEqual(lintContent(baselineContent).filter((i) => i.level === 'error'), []);

  // 3. Against shipped content (which consumes those gaps in events.json), both gaps are resolved and lint passes cleanly
  const after = harvestGaps(store.exportGaps(), content, lore);
  assert.equal(after.open, 0);
  assert.equal(after.resolved, 2);
  for (const item of after.items) {
    assert.ok(item.satisfiedBy.length >= 1);
    store.markGapResolved(item.gap, item.satisfiedBy[0]!);
  }
  assert.ok(store.exportGaps().every((g) => g.status === 'resolved'));
  assert.deepEqual(lintContent(content), []);
  assert.deepEqual(lintLore(lore, content), []);
});
