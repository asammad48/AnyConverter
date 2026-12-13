// Every phrase of the Topic Video windows has Spanish and Danish wording,
// and the three studio pages load the same Topic Video scripts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..', '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

require('../../../assets/js/creative-studio/toon/strings.js');
const { dictionaries } = globalThis.StudioToonText;

const used = new Set();
for (const file of ['topic-panel.js', 'topic-create.js']) {
  const source = read(`assets/js/creative-studio/toon/${file}`);
  for (const match of source.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) used.add(match[1]);
}
assert.ok(used.size > 140, `only ${used.size} phrases found; the search is broken`);

const places = text => (text.match(/\{\d\}/g) || []).sort().join();
for (const [language, words] of Object.entries(dictionaries)) {
  assert.deepEqual([...used].filter(key => !words[key]), [], `${language} is missing phrases`);
  for (const [english, other] of Object.entries(words)) {
    assert.ok(other.trim(), `${language}: empty wording for ${english}`);
    assert.equal(places(other), places(english), `${language}: placeholders differ for ${english}`);
  }
}

const scripts = page => [...read(page).matchAll(/toon\/([a-z-]+)\.js/g)].map(match => match[1]);
const needed = ['strings', 'captions', 'director', 'sound', 'overlays', 'picture-film', 'topic-panel', 'topic-create'];
for (const page of ['creative-studio/index.html', 'es/creative-studio/index.html', 'da/creative-studio/index.html']) {
  const loaded = scripts(page);
  for (const name of needed) assert.ok(loaded.includes(name), `${page} does not load toon/${name}.js`);
  assert.ok(loaded.indexOf('strings') < loaded.indexOf('topic-panel'), `${page}: strings.js must come first`);
}

console.log(`Topic Video wording: ${used.size} phrases complete in Spanish and Danish`);
