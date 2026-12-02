import type { Id } from '../../shared/src/index.ts';
import type { Issue } from './lint.ts';

/** The eight conversation angles. packages/director/src/schemas.ts must list the same ones (a director test checks it). */
export const DIALOGUE_ANGLES = ['ask', 'deflect', 'confess', 'tease', 'warn', 'bargain', 'gossip', 'test'] as const;
export type DialogueAngle = (typeof DIALOGUE_ANGLES)[number];

/** BUILD_PLAN: pre-written fallback dialogue, 6 per NPC per angle for the vertical slice (10 for full v1). */
export const MIN_LINES_PER_ANGLE = 6;
export const MAX_LINE_LENGTH = 400;

/** npc id -> angle -> spoken lines. No narrator text: the game adds the NPC's name and tics. */
export type DialogueBank = Record<Id, Partial<Record<DialogueAngle, string[]>>>;

/** Enforces the plan's rule: every NPC has at least 6 distinct, well-formed lines for every angle. */
export function lintDialogueBank(bank: DialogueBank, npcIds: Id[]): Issue[] {
  const out: Issue[] = [];
  const err = (where: string, message: string): void => void out.push({ level: 'error', where, message });
  for (const id of Object.keys(bank)) if (!npcIds.includes(id)) err(`dialogue ${id}`, 'no such NPC');
  for (const npc of npcIds) {
    const entry = bank[npc];
    if (!entry) {
      err(`dialogue ${npc}`, 'no fallback dialogue at all');
      continue;
    }
    for (const angle of Object.keys(entry)) if (!(DIALOGUE_ANGLES as readonly string[]).includes(angle)) err(`dialogue ${npc}`, `unknown angle "${angle}"`);
    for (const angle of DIALOGUE_ANGLES) {
      const lines = entry[angle] ?? [];
      const where = `dialogue ${npc}/${angle}`;
      if (new Set(lines).size < MIN_LINES_PER_ANGLE) err(where, `has ${new Set(lines).size} distinct line(s); needs at least ${MIN_LINES_PER_ANGLE}`);
      if (new Set(lines).size !== lines.length) err(where, 'contains a duplicate line');
      for (const l of lines) {
        if (!l.trim()) err(where, 'contains an empty line');
        if (l.length > MAX_LINE_LENGTH) err(where, `line is ${l.length} characters (max ${MAX_LINE_LENGTH})`);
        if (/[{}]/.test(l)) err(where, `has an unfilled placeholder: ${l.slice(0, 40)}`);
      }
    }
  }
  return out;
}

export function formatDialogueCoverage(bank: DialogueBank, npcIds: Id[]): string {
  const head = 'FALLBACK DIALOGUE (lines per angle, minimum ' + MIN_LINES_PER_ANGLE + ')';
  const rows = npcIds.map((n) => n.padEnd(8) + DIALOGUE_ANGLES.map((a) => String(bank[n]?.[a]?.length ?? 0).padStart(3)).join(' '));
  return [head, 'npc'.padEnd(8) + DIALOGUE_ANGLES.map((a) => a.slice(0, 3).padStart(3)).join(' '), ...rows].join('\n');
}
