// Usage: node packages/director/scripts/continuity-check.ts [tracePath=artifacts/director-runs.ndjson] [--no-replay]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent } from '../../content/src/loader.ts';
import { checkTraceContinuity, formatContinuityViolation, makeLore } from '../src/index.ts';
import type { SimulationTrace } from '../src/index.ts';

const args = process.argv.slice(2);
const noReplay = args.includes('--no-replay');
const fileArg = args.find((a) => !a.startsWith('--'));
const tracePath = fileArg ?? join(import.meta.dirname, '../../../artifacts/director-runs.ndjson');

const lines = readFileSync(tracePath, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter(Boolean);

const traces = lines.map((line) => JSON.parse(line) as SimulationTrace);
const content = loadContent(join(import.meta.dirname, '..', '..', 'content', 'data'));
const lore = makeLore();

const started = Date.now();
const summary = await checkTraceContinuity(traces, content, lore, { replay: !noReplay });
const elapsed = ((Date.now() - started) / 1000).toFixed(1);

console.log(`Continuity check (${noReplay ? 'trace-only' : 'with deterministic seed replay'}):`);
console.log(`  runs checked      ${summary.runsChecked}`);
console.log(`  decisions checked ${summary.decisionsChecked}`);
console.log(`  events checked    ${summary.eventsChecked}`);
console.log(`  violations        ${summary.violations.length}`);
console.log(`  elapsed           ${elapsed}s`);

for (const v of summary.violations.slice(0, 20)) {
  console.log(`  FAIL ${formatContinuityViolation(v)}`);
}

process.exitCode = summary.violations.length === 0 ? 0 : 1;
