import { isId } from '../../shared/src/index.ts';
import type { ContentBundle } from '../../shared/src/index.ts';
import type { Issue } from './lint.ts';
import { LORE_CLUES, LORE_SECRETS, LORE_TARGETS, LORE_TWISTS } from './lore-data.ts';

/**
 * Lint rules for the story-library data (secrets, clues, twists) that do not need the Director's crisis table.
 * Crisis-aware rules (antagonist coverage, twist feasibility) stay in packages/director/src/lorelint.ts.
 */
export function lintLoreData(c: ContentBundle, data = { secrets: LORE_SECRETS, clues: LORE_CLUES, twists: LORE_TWISTS }): Issue[] {
  const out: Issue[] = [];
  const err = (where: string, message: string): void => void out.push({ level: 'error', where, message });
  const warn = (where: string, message: string): void => void out.push({ level: 'warning', where, message });
  const roles = new Set(Object.values(c.npcs).flatMap((n) => n.allowedRoles));

  for (const [name, list] of [['secrets', data.secrets], ['clues', data.clues], ['twists', data.twists]] as const) {
    const seen = new Set<string>();
    for (const x of list) {
      if (!isId(x.id)) err(`${name} ${x.id}`, 'id is not snake_case');
      if (seen.has(x.id)) err(`${name} ${x.id}`, 'duplicate id');
      seen.add(x.id);
    }
    const target = LORE_TARGETS[name];
    if (list.length < target) err(name, `has ${list.length}; the plan needs at least ${target}`);
  }

  const clueIds = new Set(data.clues.map((x) => x.id));
  const referenced = new Set<string>();
  for (const s of data.secrets) {
    if (!s.truth.trim()) err(`secret ${s.id}`, 'empty truth text');
    if (s.clueIds.length < 2) err(`secret ${s.id}`, 'needs at least 2 clues');
    if (s.holderRoles.length === 0) err(`secret ${s.id}`, 'needs at least one holder role');
    for (const r of s.holderRoles) if (!roles.has(r)) err(`secret ${s.id}`, `no NPC can take holder role ${r}`);
    for (const id of s.clueIds) {
      referenced.add(id);
      if (!clueIds.has(id)) err(`secret ${s.id}`, `unknown clue ${id}`);
    }
    const places = new Set(s.clueIds.flatMap((id) => data.clues.find((x) => x.id === id)?.locationIds ?? []));
    if (places.size < 2) err(`secret ${s.id}`, 'its clues cannot be placed in 2 different places');
  }
  for (const k of data.clues) {
    if (!k.text.trim()) err(`clue ${k.id}`, 'empty clue text');
    if (k.locationIds.length < 2) err(`clue ${k.id}`, 'needs at least 2 possible locations');
    for (const l of k.locationIds) if (!c.locations.includes(l)) err(`clue ${k.id}`, `unknown location ${l}`);
    if (!referenced.has(k.id)) warn(`clue ${k.id}`, 'no secret uses this clue');
  }
  for (const t of data.twists) {
    if (t.requires.roles.length === 0) err(`twist ${t.id}`, 'needs at least one required role');
    for (const r of t.requires.roles) if (!roles.has(r)) err(`twist ${t.id}`, `no NPC can take required role ${r}`);
  }
  return out;
}

/** Small report printed by `pnpm content:lint`: library size against the plan, and how many secrets each role can carry. */
export function formatLoreCoverage(data = { secrets: LORE_SECRETS, clues: LORE_CLUES, twists: LORE_TWISTS }): string {
  const lines = ['LORE LIBRARY (plan: vertical slice)'];
  for (const name of ['secrets', 'clues', 'twists'] as const) lines.push(`${name.padEnd(10)}${String(data[name].length).padEnd(4)}of ${LORE_TARGETS[name]}`);
  const perRole: Record<string, number> = {};
  for (const s of data.secrets) for (const r of s.holderRoles) perRole[r] = (perRole[r] ?? 0) + 1;
  lines.push('', 'SECRETS A ROLE CAN HOLD', ...Object.entries(perRole).sort().map(([r, n]) => `${r.padEnd(14)}${n}`));
  return lines.join('\n');
}
