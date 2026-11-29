// Usage: node packages/director/scripts/gen-dialogue-bank.ts [--check]
// Builds packages/content/data/dialogue.json: 8 spoken fallback lines per NPC per angle, offline and deterministic.
// Frames are shared per angle; each NPC fills them with their own voice kit (what they work with, how they address people)
// and takes a different slice of the frames, so no NPC repeats a line. Hand-edit dialogue.json freely afterwards, but then
// stop running this script (it would overwrite the edits). `--check` fails if the file differs from what the script builds.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent, DIALOGUE_ANGLES } from '../../content/src/index.ts';
import type { DialogueAngle, DialogueBank } from '../../content/src/index.ts';

const LINES_PER_ANGLE = 8;
const DATA = join(import.meta.dirname, '..', '..', 'content', 'data');

/** {o} and {o2} are things the NPC works with; {v} is how they address the listener (", lad") or nothing. */
const FRAMES: Record<DialogueAngle, string[]> = {
  ask: [
    'Ask it plainly{v}, and I will answer plainly.',
    'That is a fair question{v}. Give me a moment with the {o}.',
    'What do you want to know? Nobody asks about the {o} for nothing.',
    'I will tell you what I can{v}. The {o} has heard most of it already.',
    'Ask, then. I have time until the {o} needs me.',
    'Fair enough. One question{v}, and I will keep the {o2} out of it.',
    'You came to the right place. Ask while the {o} is quiet.',
    'Go on. If I know it, you will have it.',
    'Careful with that question{v}. Not everyone answers it near the {o}.',
    'Ask me again, slower. I want to be sure what you mean.',
    'I have answers{v}, though not all of them are comfortable.',
    'Questions are cheap. Answers cost something. Ask anyway.',
  ],
  deflect: [
    'Not now{v}. The {o} needs tending.',
    'Does it matter? There is work at the {o}.',
    'You would be better off asking someone else.',
    'I know my {o}. Other things, less so.',
    'Leave that question beside the {o} and come back another day.',
    'Another day{v}. Today is for the {o}.',
    'I would rather talk about the {o2}.',
    'That is not mine to answer.',
    'Let that matter sleep{v}. Look to the {o} instead.',
    'Ask me anything else. I will even talk about the {o}.',
    'I have said what I will say.',
    'Some questions are best left where they lie.',
  ],
  confess: [
    'There is something I have not said{v}. It concerns the {o}.',
    'I should have told you sooner.',
    'I lied about the {o}. I would like it to stop mattering.',
    'I kept it back because I was afraid. Now I am less sure that was all it was.',
    'Do not think too badly of me{v}. The {o} will tell you I tried.',
    'I have not slept properly since the {o2}. That is all I will say for now.',
    'You deserve to hear it, so I will say it once.',
    'It was me, in a small way. I never meant it to grow.',
    'I said the {o} was sound. It was not.',
    'I have carried this longer than the {o} has stood.',
    'If I tell you, you must tell no one{v}. Not yet.',
    'I was wrong, and I knew it at the time.',
  ],
  tease: [
    'You are persistent{v}, I will give you that.',
    'Careful. You might learn something.',
    'Even the {o} has better manners than that.',
    'Is that how you start a conversation? The {o} is shaking.',
    'You look more tired than my {o}.',
    'Try smiling{v}. It works on the {o}.',
    'Another question? The {o} gets fewer visitors than you.',
    'Bold of you. I will remember it.',
    'You are lucky I like you{v}. The {o} would have thrown you out.',
    'Keep that up and I will put you to work at the {o2}.',
    'That was almost clever.',
    'I have heard worse. The {o2} would say so too.',
  ],
  warn: [
    'Watch yourself{v}. Keep clear of the {o} after dark.',
    'Not everyone here means well.',
    'Be careful who you trust{v}.',
    'If the {o} goes quiet, come and find me.',
    'Something is wrong near the {o}. I would not go alone.',
    'I would not say that aloud{v}. Walls here listen.',
    'Mind the {o2}. Someone has been there who should not have.',
    'Stay out of it{v}. For once, stay out.',
    'The village is not what it was a week ago. Remember that.',
    'Bar your door tonight. I am not joking.',
    'Do not take anyone\'s word about the {o}, mine included.',
    'If anyone asks where you heard it, you did not hear it from me.',
  ],
  bargain: [
    'Everything has a price{v}. Name yours.',
    'What are you offering? The {o} does not run on promises.',
    'We can talk terms{v}. I want something for the {o2}.',
    'A favour for a favour. That is how the {o} works.',
    'I will help if you will help me first.',
    'Bring me something useful and we will see.',
    'I do not give things away{v}. Not even news about the {o}.',
    'Fair trade, nothing hidden. Agreed?',
    'Bread for a secret, perhaps. Or a hand at the {o}.',
    'Half now, half when it is done{v}. That is how I do business.',
    'Make it worth my while and I will forget I saw you at the {o2}.',
    'Name what you need. Then we will argue about the cost.',
  ],
  gossip: [
    'You did not hear it from me, but people are talking.',
    'Have you heard what they are saying about the {o}?',
    'Someone was seen near the {o} after dark{v}. I will say no more.',
    'They say the {o2} was moved in the night.',
    'Come closer. This is not for the whole street.',
    'I hear things at the {o}. Quiet things.',
    'Two people argued by the {o} this morning. Guess who.',
    'I only repeat what I am told{v}. Make of it what you will.',
    'Rumour has it somebody is not who they claim to be.',
    'The talk is all about the {o}. Odd, is it not?',
    'I will trade you a rumour for a rumour.',
    'Do not quote me, but the story changes every time it is told.',
  ],
  test: [
    'Tell me why I should trust you.',
    'Prove it{v}.',
    'Where were you when the {o} was left unattended?',
    'Say that again. Slowly.',
    'You say you are a friend. Friends do not ask about the {o} like that.',
    'I am watching how you answer, not what you answer.',
    'Show me with your hands, not your words. Start with the {o2}.',
    'One honest answer{v}. Then we will see.',
    'Who sent you to ask about the {o}?',
    'Everyone has a reason. What is yours?',
    'That is a pretty story. Now tell me the true one.',
    'I will believe you when the {o} believes you.',
  ],
};

interface Voice {
  /** two things this NPC works with or watches (singular noun phrases that follow "the") */
  things: [string, string];
  /** vocative, e.g. ", lad"; empty when they never address people */
  v: string;
  /** optional last pass over a finished line (index = position in this NPC's list for this angle) */
  tune?: (line: string, i: number) => string;
}

const VOICES: Record<string, Voice> = {
  maren: { things: ['forge', 'anvil'], v: '', tune: (l, i) => (i % 4 === 0 ? `${l} Hold the line.` : l) },
  tobin: { things: ['mill wheel', 'millstone'], v: ', lad', tune: (l, i) => (i % 2 === 0 ? l.replace(/\.$/, '...') : l) },
  edda: { things: ['chapel candle', 'chapel bell'], v: ', friend', tune: (l, i) => (i % 4 === 1 ? `${l} Be easy.` : l) },
  voss: { things: ['watchtower', 'gate'], v: ', citizen', tune: (l, i) => (i % 4 === 2 ? `${l} Noted.` : l) },
  pip: { things: ['roof tile', 'well rope'], v: '' },
  wren: { things: ['forest edge', 'rabbit snare'], v: '' },
  alder: { things: ['grain ledger', 'meeting hall bell'], v: ', friend', tune: (l, i) => (i % 3 === 0 ? `${l} I would not say otherwise, exactly.` : l) },
  bram: { things: ['cart axle', 'coin pouch'], v: ', my friend', tune: (l, i) => (i % 4 === 3 ? `${l} Special price, just for you.` : l) },
};

export function buildBank(npcIds: string[]): DialogueBank {
  const bank: DialogueBank = {};
  npcIds.forEach((npc, k) => {
    const voice = VOICES[npc];
    if (!voice) throw new Error(`gen-dialogue-bank: no voice kit for NPC "${npc}"; add one to VOICES`);
    const entry: DialogueBank[string] = {};
    for (const angle of DIALOGUE_ANGLES) {
      const frames = FRAMES[angle];
      const lines: string[] = [];
      for (let j = 0; j < LINES_PER_ANGLE; j++) {
        const frame = frames[(k * 3 + j) % frames.length]!;
        let line = frame.replaceAll('{o2}', voice.things[1]).replaceAll('{o}', voice.things[0]).replaceAll('{v}', voice.v);
        if (voice.tune) line = voice.tune(line, j);
        lines.push(line);
      }
      entry[angle] = lines;
    }
    bank[npc] = entry;
  });
  return bank;
}

if (import.meta.main) {
  const ids = Object.keys(loadContent(DATA).npcs).sort();
  const text = JSON.stringify(buildBank(ids), null, 2) + '\n';
  const out = join(DATA, 'dialogue.json');
  if (process.argv.includes('--check')) {
    if (!existsSync(out) || readFileSync(out, 'utf8') !== text) {
      console.error('dialogue.json differs from the generator output. Run: node packages/director/scripts/gen-dialogue-bank.ts (this overwrites hand edits).');
      process.exit(1);
    }
    console.log('dialogue.json matches the generator');
  } else {
    writeFileSync(out, text);
    console.log(`wrote ${out}: ${ids.length} NPCs x ${DIALOGUE_ANGLES.length} angles x ${LINES_PER_ANGLE} lines`);
  }
}
