// Turns the recipes in specs/ into the taste of each judge: node scripts/buildJuryRecipes.js
// Each file answers the same prompt (design/gemini-recipes/prompt.txt), so the judges really disagree.
import fs from 'node:fs';

const SOURCES = { granny: 'chatgpt.json', count: 'grok.json', jeanClaude: 'claude.json', jimmy: 'gemini-code-1798670141800.json' };
// Answers that miss the story, replaced with the ones from claude.json.
const REPLACED = { count: [16] };

const read = file => JSON.parse(fs.readFileSync(new URL(`../specs/${file}`, import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const spare = read('claude.json');

const tastes = Object.entries(SOURCES).map(([judge, file]) => [judge, read(file)
  .map(recipe => REPLACED[judge]?.includes(recipe.id) ? spare.find(item => item.id === recipe.id) : recipe)
  .map(({ want, alternatives = [], avoid = {} }) => ({
    faces: [want, ...alternatives],
    avoid: Object.fromEntries(Object.entries(avoid).map(([move, { points }]) => [move, points]))
  }))]);

const rows = spare.map((_, index) => `  ${JSON.stringify(Object.fromEntries(tastes.map(([judge, recipes]) => [judge, recipes[index]])))}`);
fs.mkdirSync(new URL('../server/data/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../server/data/juryRecipes.json', import.meta.url), `[\n${rows.join(',\n')}\n]\n`);
console.log(`✔ ${rows.length} provocări, ${tastes.length} jurați`);
