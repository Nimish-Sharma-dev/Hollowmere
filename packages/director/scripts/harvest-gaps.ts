// Usage: node packages/director/scripts/harvest-gaps.ts [gapsFixture=packages/director/test/fixtures/content-gaps.json] [tracePath=artifacts/director-runs.ndjson]
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent, lintContent } from '../../content/src/index.ts';
import { harvestGaps, makeLore } from '../src/index.ts';
import type { GapInput, SimulationTrace } from '../src/index.ts';

const gapsPath = process.argv[2] ?? join(import.meta.dirname, '../test/fixtures/content-gaps.json');
const tracePath = process.argv[3] ?? join(import.meta.dirname, '../../../artifacts/director-runs.ndjson');

const logged = JSON.parse(readFileSync(gapsPath, 'utf8')) as GapInput[];
const traces: SimulationTrace[] = existsSync(tracePath)
  ? readFileSync(tracePath, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => JSON.parse(l) as SimulationTrace)
  : [];

const content = loadContent(join(import.meta.dirname, '../../content/data'));
const lore = makeLore();
const report = harvestGaps(logged, content, lore, traces);
const lintIssues = lintContent(content).filter((i) => i.level === 'error');

console.log(`Content gap harvest (${report.total} gaps: ${report.resolved} resolved, ${report.open} open, ${report.traceDeadEnds} trace dead-ends):`);
for (const item of report.items) {
  console.log(`  [${item.status.toUpperCase()}] (${item.promptId} x${item.count}) "${item.gap}" -> ${item.satisfiedBy.length ? item.satisfiedBy.join(', ') : `scaffold ${item.scaffold?.id ?? 'none'}`}`);
}
console.log(`Content linter errors: ${lintIssues.length}`);
process.exitCode = lintIssues.length === 0 ? 0 : 1;
