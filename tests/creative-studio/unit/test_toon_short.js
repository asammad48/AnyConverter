'use strict';

const assert = require('node:assert/strict');

for (const name of ['rig', 'characters', 'worlds', 'camera', 'captions', 'effects', 'story-proof', 'director']) {
  require(`../../../assets/js/creative-studio/toon/${name}.js`);
}
const { StudioToonRig: rig, StudioToonCaptions: captions, StudioToonDirector: director, StudioToonProofStory: story,
  StudioToonCamera: camera } = globalThis;

const RATE = 48000;
/** Stand-in speech: tone bursts separated by a pause. */
const speech = (...parts) => {
  const samples = [];
  for (const [seconds, loud] of parts) {
    for (let i = 0; i < seconds * RATE; i++) samples.push(loud ? 0.3 * Math.sin(i / 20) : 0);
  }
  return Float32Array.from(samples);
};

director.validate(story);
for (const [field, value] of [['world', 'moon'], ['camera', 'crane'], ['shot', 'orbit']]) {
  const broken = { ...story, beats: [{ ...story.beats[0], [field]: value }] };
  assert.throws(() => director.validate(broken), new RegExp(`"${value}", which does not exist. Available:`));
}
assert.throws(() => rig.pose('fly', 0), /Unknown action/);
for (const action of rig.ACTIONS) assert.deepEqual(rig.pose(action, 1.23), rig.pose(action, 1.23));
assert.equal(rig.ACTIONS.length, 4);
assert.equal(globalThis.StudioToonCharacter.EXPRESSIONS.length, 3);
assert.equal(camera.MOVES.length, 2);

// A pause in the audio lands on the punctuation mark.
const words = captions.wordTimes('No phone. No radio.', speech([0.8, true], [0.5, false], [0.8, true]));
assert.equal(words.length, 4);
assert.ok(words[1].end <= 0.81 && words[2].start >= 1.29);
const grouped = captions.group(words);
assert.ok(grouped.every(caption => caption.text.split(' ').length <= 2 && caption.end > caption.start));

const voices = story.beats.map(() => speech([2.5, true]));
const line = director.timeline(story, voices);
assert.equal(line.frames, 900);
assert.equal(line.audio.length, 30 * RATE);
assert.equal(line.beats[0].from, 0);
assert.equal(line.beats.at(-1).to, 900);
line.beats.slice(1).forEach((beat, i) => assert.equal(beat.from, line.beats[i].to));
for (const beat of line.beats) {
  for (const caption of beat.captions) {
    assert.ok(caption.start * 30 >= beat.from - 1 && caption.start * 30 < beat.to, 'caption starts inside its beat');
  }
}
assert.throws(() => director.timeline(story, story.beats.map(() => speech([4, true]))), /does not fit/);

console.log('Animated short unit tests passed');
