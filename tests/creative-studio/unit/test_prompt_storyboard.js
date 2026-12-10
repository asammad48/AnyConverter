'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PromptCompiler } = require('../../../assets/js/creative-studio/prompt-compiler');

const compiler = new PromptCompiler();
const solar = 'Explain how solar batteries store midday clean energy, cut peak grid electricity bills, protect homes during blackouts, and scale cleanly across neighborhoods.';

test('uses only the words the user wrote, one line per scene', () => {
  assert.deepEqual(compiler.sceneLines(solar), [
    'How solar batteries store midday clean energy',
    'Cut peak grid electricity bills',
    'Protect homes during blackouts',
    'Scale cleanly across neighborhoods'
  ]);
});

test('keeps comma lists together', () => {
  assert.deepEqual(compiler.sceneLines('Together they celebrate faith, sisterhood, and mutual respect.'),
    ['Together they celebrate faith, sisterhood, and mutual respect']);
});

test('never cuts inside a word and loses nothing from long sentences', () => {
  const long = 'The remarkably detailed process that our small neighbourhood workshop follows when repairing old radios for families who still love them and want to hear them play again';
  const lines = compiler.sceneLines(long);
  assert.ok(lines.every(line => line.length <= 144));
  assert.equal(lines.join(' ').toLowerCase(), long.toLowerCase());
});

test('adds no filler and shortens the video when the prompt is short', () => {
  const recipe = compiler.buildPromptRecipe(compiler.buildBriefFromPrompt('Open the studio on Saturday.', { seconds: 30 }));
  assert.equal(recipe.shots.length, 1);
  assert.equal(recipe.durationFrames, 240);
  assert.equal(recipe.shots[0].payload.content.title, 'Open the studio on Saturday');
  assert.equal(recipe.shots[0].payload.content.caption, '');
});

test('scene durations and fades add up to the requested length', () => {
  const recipe = compiler.buildPromptRecipe(compiler.buildBriefFromPrompt(solar, { seconds: 30 }));
  const total = recipe.shots.reduce((sum, shot) => sum + shot.durationFrames - shot.transitionOut.overlap, 0);
  assert.equal(total, 900);
  assert.equal(recipe.resolution, 'full-hd');
});

test('gives every imported clip its own scene', () => {
  const brief = compiler.buildBriefFromPrompt('Panels charge a battery at midday.', { seconds: 30 });
  const recipe = compiler.buildPromptRecipe(brief, { keepDuration: true, minScenes: 3 });
  assert.equal(recipe.shots.length, 3);
  assert.deepEqual([...new Set(recipe.shots.map(shot => shot.payload.content.eyebrow))], ['']);
});

test('does not pick icons from partial words', () => {
  assert.notEqual(compiler.iconFor('Sitting at a sunlit table', new Set()), 'sunlight');
  assert.notEqual(compiler.iconFor('Riega las plantas por la tarde', new Set()), 'calendar');
});
