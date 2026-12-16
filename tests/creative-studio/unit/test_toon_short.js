'use strict';

const assert = require('node:assert/strict');

for (const name of ['rig', 'characters', 'worlds', 'camera', 'captions', 'effects', 'shots', 'planner', 'story-proof', 'director']) {
  require(`../../../assets/js/creative-studio/toon/${name}.js`);
}
const { StudioToonRig: rig, StudioToonCaptions: captions, StudioToonDirector: director, StudioToonProofStory: example,
  StudioToonCamera: camera, StudioToonPlanner: planner, StudioToonShots: shots } = globalThis;

const RATE = 48000;
/** Stand-in speech: tone bursts separated by a pause. */
const speech = (...parts) => {
  const samples = [];
  for (const [seconds, loud] of parts) {
    for (let i = 0; i < seconds * RATE; i++) samples.push(loud ? 0.3 * Math.sin(i / 20) : 0);
  }
  return Float32Array.from(samples);
};

const story = { beats: planner.plan(example.script).beats };
director.validate(story);
for (const [field, value] of [['world', 'moon'], ['camera', 'crane'], ['framing', 'orbit'], ['place', 'kitchen']]) {
  const broken = { beats: [{ ...story.beats[0], [field]: value }] };
  assert.throws(() => director.validate(broken), new RegExp(`"${value}", which does not exist. Available:`));
}
assert.throws(() => director.validate({ beats: [{ ...story.beats[0], place: 'bridge', train: 'passing' }] }), /cannot be shown/);
assert.throws(() => rig.pose('fly', 0), /Unknown action/);
for (const action of rig.ACTIONS) assert.deepEqual(rig.pose(action, 1.23), rig.pose(action, 1.23));
assert.equal(rig.ACTIONS.length, 10);
assert.equal(globalThis.StudioToonCharacter.EXPRESSIONS.length, 5);
assert.equal(camera.MOVES.length, 2);

// A pause in the audio lands on the punctuation mark.
const timed = captions.wordTimes('No phone. No radio.', speech([0.8, true], [0.5, false], [0.8, true]));
assert.equal(timed.length, 4);
assert.ok(timed[1].end <= 0.81 && timed[2].start >= 1.29);
const grouped = captions.group(timed);
assert.ok(grouped.every(caption => caption.text.split(' ').length <= 2 && caption.end > caption.start));

const voices = story.beats.map(() => speech([2.5, true]));
const line = director.timeline(story, voices);
assert.equal(line.audio.length, line.frames * 1600);
assert.ok(line.seconds > 20 && line.seconds <= 60);
assert.equal(line.beats[0].from, 0);
assert.equal(line.beats.at(-1).to, line.frames);
line.beats.slice(1).forEach((beat, i) => assert.equal(beat.from, line.beats[i].to));
for (const beat of line.beats) {
  for (const caption of beat.captions) {
    assert.ok(caption.start * 30 >= beat.from - 1 && caption.start * 30 < beat.to, 'caption starts inside its beat');
  }
}
// A short script is held for a minimum length; pauses close up before a long one is refused.
assert.equal(director.timeline({ beats: story.beats.slice(0, 1) }, [speech([1, true])]).seconds, 4);
const tight = director.timeline(story, story.beats.map(() => speech([57.5 / story.beats.length, true])));
assert.ok(tight.seconds <= 60 && tight.gap < 0.3);
assert.throws(() => director.timeline(story, story.beats.map(() => speech([8, true]))), /does not fit in 60 s. Remove about \d+ words/);

/* Planning. */
assert.deepEqual(planner.plan(example.script), planner.plan(example.script));
assert.equal(planner.plan(example.script).missing.length, 0);
assert.deepEqual(planner.split('No phone. No radio. And the train was coming.'), ['No phone. No radio.', 'And the train was coming.']);
const long = 'The keeper walked all the way down to the old signal box near the river, and then she waited there until the sun came up again.';
assert.ok(planner.split(long).length > 1 && planner.split(long).every(part => part.split(' ').length <= 13));
assert.equal(planner.split(long).join(' '), long);
assert.match(planner.check(''), /script first/);
assert.match(planner.check('Run now.'), /too short/);
assert.match(planner.check('Это история о поезде и девочке.'), /English only/);
assert.match(planner.check('word '.repeat(220)), /Remove about \d+ words/);

const odd = planner.plan('Omar walked into the kitchen with his dog. A rocket landed on the roof.');
const words = odd.missing.flatMap(item => item.words);
for (const word of ['omar', 'walked', 'kitchen', 'his', 'dog', 'rocket']) assert.ok(words.includes(word), `${word} is reported`);
for (const item of odd.missing) assert.ok(item.choices.some(choice => choice.closest) && item.choices.some(choice => choice.id === 'keep'));
// Nothing is replaced until the user answers.
assert.deepEqual(planner.apply(odd.beats, odd.missing, {}), odd.beats);
const answers = Object.fromEntries(odd.missing.map(item => [item.key, item.choices.find(choice => choice.closest).id]));
director.validate({ beats: planner.apply(odd.beats, odd.missing, answers) });

// Every place and framing the planner or the user can pick stages without a collision.
for (const [place, spot] of Object.entries(shots.PLACES)) {
  for (const [framing, look] of Object.entries(shots.FRAMINGS)) {
    for (const train of spot.trains) {
      for (const action of rig.ACTIONS) {
        for (const move of camera.MOVES) {
          const beat = { place, framing, train, camera: move, actors: [{ action }] };
          if (shots.problem(beat)) continue;
          const shot = shots.build(beat);
          for (const p of [0, 0.5, 1]) {
            const front = shot.train(p, 4);
            if (front === null || look.train) continue;
            const actor = shot.actor(p, 4);
            if (Math.abs(actor.x) < shots.CORRIDOR) assert.ok(front < actor.z, `train hits the actor: ${place} ${framing} ${train} ${action}`);
          }
        }
      }
    }
  }
}

// A train named by the script is inside the picture, beside the actor.
for (const place of ['hut', 'lineside']) {
  for (const framing of ['wide', 'medium', 'close', 'low', 'high']) {
    for (const [train, ahead] of [['far', 50], ['approaching', 27], ['stopped', 8]]) {
      for (const move of camera.MOVES) {
        const shot = shots.build({ place, framing, train, camera: move, actors: [{ action: 'idle' }] });
        for (const view of [shot.from, shot.to]) {
          const bearing = (x, z) => Math.atan2(x - view.pos[0], z - view.pos[2]);
          const axis = bearing(view.look[0], view.look[2]);
          const off = (x, z) => Math.abs(Math.atan2(Math.sin(bearing(x, z) - axis), Math.cos(bearing(x, z) - axis)));
          const half = Math.atan(Math.tan(view.fov * Math.PI / 360) * 9 / 16);
          const actor = shot.actor(0, 4);
          assert.ok(off(0, actor.z - ahead) < half, `train out of frame: ${place} ${framing} ${train} ${move}`);
          assert.ok(off(actor.x, actor.z) < half, `actor out of frame: ${place} ${framing} ${train} ${move}`);
        }
      }
    }
  }
}

// Music and effects: repeatable, never clipping, and quieter than the voice while it speaks.
for (const name of ['sound', 'picture-film']) require(`../../../assets/js/creative-studio/toon/${name}.js`);
const voice = new Float32Array(4 * RATE);
voice.set(speech([1, true]), RATE);
const spoken = [{ from: 0, expression: 'calm', speech: { from: 1, to: 2 } }, { from: 75, expression: 'shocked', speech: { from: 3, to: 3.5 } }];
const track = globalThis.StudioToonSound.mix(voice, spoken);
assert.equal(track.length, voice.length);
assert.deepEqual(track, globalThis.StudioToonSound.mix(voice, spoken));
const peak = (data, from, to) => data.slice(from * RATE, to * RATE).reduce((most, v) => Math.max(most, Math.abs(v)), 0);
assert.ok(peak(track, 0, 4) <= 0.795 && peak(track, 0.5, 0.8) > 0.02, 'music is audible and nothing is near clipping');

// The mix is set to a web delivery level, in stereo, with separate stems.
const made = globalThis.StudioToonSound.produce(voice, spoken);
assert.ok(Math.abs(globalThis.StudioToonSound.loudness([made.left, made.right]) + 15) < 1.5);
assert.notDeepEqual(made.left, made.right);
assert.deepEqual(Object.keys(made.stems), ['dialogue', 'music', 'effects', 'ambience']);
assert.ok(peak(made.stems.music[0], 1.2, 1.8) < 0.1, 'music stays below the voice');

// Captions come as short phrases that stop at punctuation.
const said = 'Bees fan their wings, and the water goes away.'.split(' ').map((text, i) => ({ text, start: i, end: i + 0.5 }));
assert.deepEqual(captions.group(said, 18, 4).map(c => c.text), ['Bees fan their wings,', 'and the water goes', 'away.']);

// Voices follow the script's casting, and two women still sound different.
const mixedCast = { cast: [{ name: 'Mia', voice: 'female' }, { name: 'Sam', voice: 'male' }, { name: 'Zoe', voice: 'female' }] };
assert.deepEqual(globalThis.StudioToonPictureFilm.castOf(mixedCast).map(m => m.voice), ['af_heart', 'am_michael', 'bf_emma']);

// A face and gesture follow from the words, and a speaker does not repeat one straight away.
const act = lines => globalThis.StudioToonPictureFilm.direct(lines.map(line => ({ line, speaker: 'A', action: 'cheer', expression: 'shocked' })));
assert.deepEqual(act(['Was it slaves who did all the work?', 'Skilled workers earned wages to build it.']), [
  { expression: 'curious', action: 'idle' }, { expression: 'happy', action: 'point' }]);
assert.deepEqual(act(['I would still love to try it!', 'How did they do it?', 'Why so big?']).map(m => m.action), ['cheer', 'think', 'idle']);

// One, two and three characters take turns, and the speaker is always on screen.
const shown = globalThis.StudioToonPictureFilm.presence(
  Array.from({ length: 24 }, (_, i) => ({ image: `p${i >> 1}.jpg` })), Array.from({ length: 24 }, (_, i) => i % 3), 3);
shown.forEach((line, i) => assert.ok(line.who.includes(i % 3), 'the speaker is on screen'));
assert.deepEqual([...new Set(shown.map(line => line.who.length))].sort(), [1, 2, 3]);

// The place has its own sound, and it can be told apart from the rest.
const outside = globalThis.StudioToonSound.produce(voice, spoken, 30, { ambience: 'meadow' }).stems.ambience[0];
assert.ok(peak(outside, 0, 4) > 0.005 && peak(outside, 0, 4) < 0.1);
assert.equal(peak(made.stems.ambience[0], 0, 4), 0);

// Inserts and diagrams show nobody, and the next line does not leave the screen empty.
require('../../../assets/js/creative-studio/toon/overlays.js');
const cutaway = globalThis.StudioToonPictureFilm.presence(
  [{}, { kind: 'insert' }, { kind: 'diagram', diagram: { type: 'flow', items: [{ label: 'a' }, { label: 'b' }] } }, { kind: 'diagram' }],
  [0, 1, 0, 1], 2);
assert.deepEqual(cutaway.map(line => line.who.length > 0), [true, false, false, true]);

// A picked-up object leaves the ground: the hand goes down, then comes back up.
const hand = t => rig.pose('pickup', t).handR.y;
assert.ok(hand(0.6) > -120 && hand(1.4) < -350 && hand(0) < -290);
assert.equal(globalThis.StudioToonPictureFilm.srt([{ captions: [{ text: 'Hi', start: 1, end: 2.5 }] }]),
  '1\n00:00:01,000 --> 00:00:02,500\nHi\n');

assert.deepEqual(act(['Bees could not make the honey we love.', 'I would love to taste it.', 'I can’t wait!'])
  .map(m => m.action === 'cheer'), [false, true, true]);

// A writer's own choice is kept, unless it is missing, unknown or cheerful about something grave.
assert.deepEqual(globalThis.StudioToonPictureFilm.direct([
  { line: 'How did they do it?', speaker: 'A', expression: 'determined', action: 'shrug' },
  { line: 'Hello there, friends.', speaker: 'B' },
  { line: 'Many workers died in that disaster.', speaker: 'A', expression: 'happy', action: 'cheer' },
  { line: 'Look at that!', speaker: 'B', expression: 'furious', action: 'run' }
], true), [
  { expression: 'determined', action: 'shrug' }, { expression: 'happy', action: 'wave' },
  { expression: 'calm', action: 'idle' }, { expression: 'shocked', action: 'point' }]);

// A brief can name a child, a voice and a face; a voice that no longer suits is dropped.
const family = globalThis.StudioToonPictureFilm.castOf({ cast: [
  { name: 'Dad', voice: 'male', hat: 'none', moustache: true },
  { name: 'Adam', voice: 'male', voiceName: 'am_puck', child: true },
  { name: 'Teacher', voice: 'female', voiceName: 'am_puck', glasses: true }] });
assert.deepEqual(family.map(m => [m.voice, m.scale, m.hat]), [['am_michael', 1, 'none'], ['am_puck', 0.78, 'cap'], ['af_heart', 1, 'cap']]);

// Planted feet stay put: body travel at the stride speed cancels the foot's movement.
for (const gait of ['walk', 'run']) {
  const speed = rig.SPEEDS[gait];
  const rate = gait === 'walk' ? 1.5 : 2.1;
  const ground = t => speed * t + rig.pose(gait, t).footL.x;
  const stance = 0.5 / rate;
  for (const t of [0.1, 0.5, 0.9]) {
    assert.ok(Math.abs(ground(t * stance) - ground(0.02 * stance)) < 0.5, `${gait} foot slides`);
    assert.equal(rig.pose(gait, t * stance).footL.y, 0);
  }
}
const film = globalThis.StudioToonPictureFilm;
const two = { cast: [{ name: 'Ana', hat: 'cap', coat: 'blue' }, { name: 'Ben', hat: 'chef', coat: 'red' }] };
assert.notEqual(film.voiceFor(two, { speaker: 'Ana' }), film.voiceFor(two, { speaker: 'Ben' }));
assert.equal(film.castOf(two).length, 2);
assert.equal(film.castOf({ hat: 'cap', coat: 'blue' }).length, 1);
assert.deepEqual(film.travel(0, 100, 50, 1), { x: 50, moving: true });
assert.deepEqual(film.travel(0, 100, 50, 3), { x: 100, moving: false });

console.log('Animated short unit tests passed');
