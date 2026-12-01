import type { ContentBundle, EventDef, Id } from '../../shared/src/index.ts';
import { DILEMMA_TEMPLATES } from './dilemmas.ts';
import type { Lore } from './lore.ts';
import type { LoggedGap } from './proxy.ts';
import type { SimulationTrace } from './continuity.ts';

export interface GapInput {
  gap: string;
  promptId: string;
  count: number;
}

export interface HarvestedGap {
  gap: string;
  promptId: string;
  count: number;
  status: 'open' | 'resolved';
  suggestedKind: 'event' | 'dilemma' | 'clue';
  suggestedTags: string[];
  suggestedRoles: string[];
  satisfiedBy: Id[];
  scaffold: EventDef | null;
}

export interface GapHarvestReport {
  total: number;
  open: number;
  resolved: number;
  traceDeadEnds: number;
  items: HarvestedGap[];
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'at', 'by', 'for', 'from', 'in', 'into', 'near', 'of', 'on', 'or', 'the', 'to', 'with',
  'event', 'scene', 'story', 'about', 'during', 'that', 'when',
]);

const TAG_HINTS: [RegExp, string][] = [
  [/winter|raider|frost|snow/i, 'crisis_winter_raiders'],
  [/hoard|grain|store|cellar/i, 'crisis_hoarded_stores'],
  [/well|poison|water/i, 'crisis_poisoned_well'],
  [/chapel|cult|vigil|prayer/i, 'crisis_chapel_cult'],
  [/night|dark|watch|lantern/i, 'night'],
  [/heist|smuggl|contraband|steal|theft/i, 'tone_heist'],
  [/folk|horror|omen|ritual|ghost/i, 'tone_folk_horror'],
  [/market|trade|bargain|peddler|coin/i, 'trade'],
  [/relief|soup|kind|bread|aid/i, 'relief'],
  [/watchtower|signal|scout|patrol/i, 'escalation'],
  [/crime|stolen|smuggl|contraband/i, 'crime'],
  [/dispute|confront|rival/i, 'confrontation'],
];

const ROLE_HINTS: [RegExp, string[]][] = [
  [/scout|watch|guide|forest|signal/i, ['guide', 'spy', 'leaver', 'truth_seer']],
  [/guard|captain|patrol|watchtower/i, ['hero', 'tyrant', 'coward', 'weary_leader']],
  [/smuggl|contraband|heist|market|ledger|peddler/i, ['smuggler', 'swindler', 'thief', 'ally_trader']],
  [/witness|informant|see|watch/i, ['truth_seer', 'keeper', 'rival', 'friend']],
  [/heal|chapel|candle|prayer/i, ['saint', 'cult_leader', 'griever', 'keeper']],
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_ ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function toSnakeId(text: string): Id {
  const words = tokenize(text).slice(0, 4);
  const raw = words.join('_').replace(/^[^a-z]+/, '');
  return raw || 'harvested_gap_event';
}

function inferTags(gap: string): string[] {
  const tags = new Set<string>();
  for (const [re, tag] of TAG_HINTS) if (re.test(gap)) tags.add(tag);
  if (tags.size === 0) tags.add('mystery');
  return [...tags].sort();
}

function inferRoles(gap: string): string[] {
  const roles = new Set<string>();
  for (const [re, list] of ROLE_HINTS) if (re.test(gap)) for (const r of list) roles.add(r);
  if (roles.size === 0) {
    roles.add('friend');
    roles.add('truth_seer');
  }
  return [...roles];
}

function eventTextCorpus(ev: EventDef): string {
  return [ev.id.replaceAll('_', ' '), ...ev.tags.map((t) => t.replaceAll('_', ' ')), ...ev.beats, ...ev.effects].join(' ').toLowerCase();
}

function findSatisfyingContent(gap: string, kind: HarvestedGap['suggestedKind'], content: ContentBundle, lore: Lore): Id[] {
  const tokens = tokenize(gap);
  if (tokens.length === 0) return [];
  const threshold = Math.max(2, Math.ceil(tokens.length * 0.6));
  const matches: Id[] = [];

  if (kind === 'dilemma') {
    for (const d of Object.values(DILEMMA_TEMPLATES)) {
      const corpus = `${d.id.replaceAll('_', ' ')} ${d.title} ${d.prompt}`.toLowerCase();
      const hits = tokens.filter((t) => corpus.includes(t)).length;
      if (hits >= threshold) matches.push(d.id);
    }
    return matches;
  }

  if (kind === 'clue') {
    for (const c of Object.values(lore.clues)) {
      const corpus = `${c.id.replaceAll('_', ' ')} ${c.text}`.toLowerCase();
      const hits = tokens.filter((t) => corpus.includes(t)).length;
      if (hits >= threshold) matches.push(c.id);
    }
    return matches;
  }

  for (const ev of Object.values(content.events)) {
    const corpus = eventTextCorpus(ev);
    const hits = tokens.filter((t) => corpus.includes(t)).length;
    if (hits >= threshold) matches.push(ev.id);
  }
  return matches.sort();
}

/** Build a valid content-library EventDef scaffold for an unresolved gap so an author can review/tune it. */
export function scaffoldEventForGap(gap: string, content: ContentBundle): EventDef {
  let id = toSnakeId(gap);
  let suffix = 2;
  while (content.events[id]) {
    id = `${toSnakeId(gap)}_${suffix++}`;
  }
  const tags = inferTags(gap);
  const roles = inferRoles(gap);
  const eligible = Object.values(content.npcs).filter((n) => n.allowedRoles.some((r) => roles.includes(r)));
  const slotRoles = eligible.length >= 2 ? roles : ['friend', 'truth_seer', 'keeper'];
  return {
    id,
    tags,
    slots: { actor: { roles: slotRoles } },
    beats: [`{actor} brings word of ${gap.trim().replace(/\.$/, '')}.`],
    effects: [`npc[actor].trust +1`, `flag.set ${id}`],
    cooldownDays: 4,
  };
}

export function harvestGaps(
  logged: (GapInput | LoggedGap)[],
  content: ContentBundle,
  lore: Lore,
  traces: SimulationTrace[] = [],
): GapHarvestReport {
  const merged = new Map<string, GapInput>();
  for (const item of logged) {
    const key = item.gap.trim();
    if (!key) continue;
    const prev = merged.get(key);
    merged.set(key, {
      gap: key,
      promptId: prev?.promptId ?? item.promptId,
      count: (prev?.count ?? 0) + item.count,
    });
  }

  let traceDeadEnds = 0;
  for (const tr of traces) {
    for (const d of tr.decisions) {
      if (d.source === 'none' || !d.eventId) {
        traceDeadEnds++;
        const crisis = tr.bible.crisis.crisis_id;
        const synthetic = `no eligible ${d.kind} event on day ${d.day} for ${crisis}`;
        const prev = merged.get(synthetic);
        merged.set(synthetic, {
          gap: synthetic,
          promptId: 'P3',
          count: (prev?.count ?? 0) + 1,
        });
      }
    }
  }

  const items: HarvestedGap[] = [...merged.values()]
    .sort((a, b) => b.count - a.count || a.gap.localeCompare(b.gap))
    .map((entry) => {
      const suggestedKind: HarvestedGap['suggestedKind'] = /\bdilemma\b/i.test(entry.gap)
        ? 'dilemma'
        : /\bclue\b/i.test(entry.gap)
          ? 'clue'
          : 'event';
      const satisfiedBy = findSatisfyingContent(entry.gap, suggestedKind, content, lore);
      const status: 'open' | 'resolved' = satisfiedBy.length > 0 ? 'resolved' : 'open';
      return {
        gap: entry.gap,
        promptId: entry.promptId,
        count: entry.count,
        status,
        suggestedKind,
        suggestedTags: inferTags(entry.gap),
        suggestedRoles: inferRoles(entry.gap),
        satisfiedBy,
        scaffold: status === 'open' && suggestedKind === 'event' ? scaffoldEventForGap(entry.gap, content) : null,
      };
    });

  return {
    total: items.length,
    open: items.filter((i) => i.status === 'open').length,
    resolved: items.filter((i) => i.status === 'resolved').length,
    traceDeadEnds,
    items,
  };
}
