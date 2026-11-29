import { readFileSync } from 'node:fs';
// Usage: node packages/content/scripts/lint.ts [dir]   (default: packages/content/data)
import { join } from 'node:path';
import { loadContent, lintContent, coverage, formatCoverage } from '../src/index.ts';

const dir = process.argv[2] ?? join(import.meta.dirname, '..', 'data');
const bundle = loadContent(dir);
const issues = lintContent(bundle);
const bank = JSON.parse(readFileSync(join(dir,'dialogue.json'),'utf8'));
for(const id of Object.keys(bundle.npcs)) for(const angle of ['ask','deflect','confess','tease','warn','bargain','gossip','test']) {
  if(new Set(bank[id]?.[angle] ?? []).size < 6) issues.push({level:'error',where:id,message:'Missing six distinct dialogue lines for '+angle});
}
const storyCards = (file:string, minimum:number) => {
  const cards = JSON.parse(readFileSync(join(dir,file+'.json'),'utf8')) as {id:string}[];
  if (new Set(cards.map(c=>c.id)).size !== cards.length || cards.length < minimum) issues.push({level:'error',where:file,message:'Duplicate ids or insufficient content'});
  return cards;
};
for (const [file, minimum] of [['items',60],['recipes',40],['events',30],['dilemmas',12]] as const) {
  const library = JSON.parse(readFileSync(join(dir,file+'.json'),'utf8'));
  if(Object.keys(library).length < minimum) issues.push({level:'error',where:file,message:'Below vertical slice minimum of '+minimum});
}
const clues = storyCards('clues',40) as {id:string;locationIds:string[];text:string}[];
const clueIds = new Set(clues.map(c=>c.id));
for(const clue of clues) if(!clue.text || !clue.locationIds.length || clue.locationIds.some(id=>!bundle.locations.includes(id))) issues.push({level:'error',where:clue.id,message:'Invalid clue location or text'});
const secrets = storyCards('secrets',20) as {id:string;clueIds:string[];truth:string}[];
for(const secret of secrets) if(!secret.truth || secret.clueIds.length < 2 || secret.clueIds.some(id=>!clueIds.has(id))) issues.push({level:'error',where:secret.id,message:'Invalid truth or clue reference'});
const twists = storyCards('twists',4);
console.log('Story coverage: '+secrets.length+' secrets, '+clues.length+' clues, '+twists.length+' twists.');
for (const i of issues) console.log(`${i.level.toUpperCase().padEnd(7)} ${i.where}: ${i.message}`);
console.log(`\n${issues.filter((i) => i.level === 'error').length} error(s), ${issues.filter((i) => i.level === 'warning').length} warning(s)\n`);
console.log(formatCoverage(coverage(bundle)));
process.exit(issues.some((i) => i.level === 'error') ? 1 : 0);
