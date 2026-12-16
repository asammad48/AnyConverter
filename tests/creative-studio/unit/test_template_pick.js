'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pick = require('../../../assets/js/creative-studio/toon/template-pick.js');
const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../assets/js/creative-studio/toon/templates.json'), 'utf8'));

for (const key of Object.keys(pick.WORDS)) assert.ok(registry.templates.some(t => t.id.startsWith(key)), key);
for (const t of registry.templates) assert.ok(pick.WORDS[t.id.slice(0, 3)], `${t.id} has no keywords`);

// Topics taken from the specification's examples: the domain must be right; the letter is only a recommendation.
const EXPECT = {
  'How the heart pumps blood': '01', 'How an MRI scan works': '01', 'Compound interest at 10% annually': '02',
  'How mortgage repayments work': '02', 'Proteins, carbohydrates and fats': '03', 'Solving a quadratic equation': '04',
  'Pythagorean theorem': '04', 'How a refrigerator works': '05', 'How a four-stroke engine works': '07',
  'How a centrifugal pump works': '07', 'How binary search works': '08', 'How a neural network learns': '08',
  'How subscription businesses make money': '09', 'How central bank interest rates influence the economy': '10',
  'The history of the printing press': '11', 'How the Himalayas formed': '12', 'Major muscles involved in a squat': '13',
  'Understanding progressive overload': '13', 'How habits form': '14', 'Understanding separation of powers': '15',
  'How bread rises': '16', 'How drip irrigation works': '17', 'Understanding the water cycle': '17',
  'The life and discoveries of Marie Curie': '20'
};
let right = 0;
const wrong = [];
for (const [topic, domain] of Object.entries(EXPECT)) {
  const found = pick.recommend(registry, topic);
  if (found && found.id.startsWith(domain)) right++; else wrong.push(`${topic} -> ${found && found.id}`);
}
process.stdout.write(`domain right: ${right}/${Object.keys(EXPECT).length}\n${wrong.join('\n')}\n`);
assert.equal(pick.recommend(registry, 'my cat likes naps'), null, 'no match must recommend nothing');
assert.equal(pick.recommend(registry, ''), null);
assert.ok(right / Object.keys(EXPECT).length >= 0.75, 'the recommender is too weak');
