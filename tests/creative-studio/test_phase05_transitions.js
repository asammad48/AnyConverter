const assert = require('node:assert/strict');
require('../../assets/js/creative-studio/visual/easings');
require('../../assets/js/creative-studio/visual/choreography');
const engine = require('../../assets/js/creative-studio/visual/transition-engine');

const shots = ['a', 'b', 'c', 'd'].map(id => ({ id, durationFrames: 30, customData: {} }));
const [a, b, c, d] = shots;
const clip = { shotId: 'c', offsetFrames: 5, startSample: 0 };
const fixed = { startSample: 22 };
const project = { shots, fps: 30, audioClips: [clip, fixed] };
assert.equal(engine.schedule(project), 120);
assert.equal(engine.at(project, 29).incoming, a);
assert.equal(engine.at(project, 30).incoming, b);
project.transitions = [{ from: 'a', to: 'b', type: 'shape', overlap: 12, pre: 2, post: 2, duration: 8 }];
assert.equal(engine.schedule(project), 108);
assert.equal(clip.startSample, 53 * 1600);
assert.equal(fixed.startSample, 22);
for (const [frame, incoming, outgoing, progress] of [
  [17, a], [18, b, a, 0], [19, b, a, 0], [20, b, a, 0],
  [23, b, a, 3 / 7], [27, b, a, 1], [29, b, a, 1], [30, b]
]) {
  const state = engine.at(project, frame);
  assert.equal(state.frame, frame);
  assert.equal(state.incoming, incoming);
  assert.equal(state.outgoing, outgoing);
  assert.equal(state.progress, progress);
}
project.transitions.push({ from: 'b', to: 'c', type: 'fade', overlap: 29 });
assert.equal(engine.schedule(project), 91);
assert.equal(c.startFrame, 31);
assert.equal(engine.at(project, 31).outgoing, b);
assert.equal(engine.at(project, 59).outgoing, undefined);
project.shots = [a, d, b, c];
assert.equal(engine.schedule(project), 91);
assert.equal(b.startFrame, 60);
assert.equal(c.startFrame, 61);

const prop = globalThis.StudioChoreography;
a.customData.sharedProp = { sharedId: 'letter', x: .3, angle: 170 };
b.customData.sharedProp = { sharedId: 'letter', x: .7, angle: -170, scale: .25 };
c.customData.sharedProp = { sharedId: 'different-letter' };
assert.equal(prop.link(b, c, 100), null);
const match = prop.link(a, b, 100);
assert.equal(prop.interpolate(match, .5, {}).x, .5);
assert.equal(prop.interpolate(match, .5, {}).angle, 180);
assert.equal(prop.interpolate(match, 1, {}).scale, .25);
console.log('Transition timing, hard-cut boundaries, roll, audio anchors, reorder and shared ownership passed.');

const { opusPacketDurationUs } = require('../../assets/js/creative-studio/render-adapter');
for (const [config, code, count, expected] of [
  [0, 0, 0, 10000], [3, 0, 0, 60000], [12, 2, 0, 20000], [16, 3, 3, 7500], [31, 1, 0, 40000], [31, 3, 6, 120000]
]) {
  assert.equal(opusPacketDurationUs(Uint8Array.of((config << 3) | code, count)), expected);
}
assert.throws(() => opusPacketDurationUs(Uint8Array.of((31 << 3) | 3, 7)), /Invalid/);
assert.throws(() => opusPacketDurationUs(Uint8Array.of(3)), /Invalid/);

const element = (sharedId, primitive, transform, entrance) => ({ sharedId, appearance: { primitive }, transform, entrance });
const plateA = { startFrame: 0, customData: { sharedElements: [
  element('a', 'tile', { opacity: .4, x: .3 }), element('b', 'key', { x: .6 })
] } };
const plateB = { startFrame: 0, customData: { sharedElements: [
  element('a', 'disc', { opacity: .8, x: .7 }), element('b', 'key', { x: .5 }, { start: 12, end: 24 }),
  element('c', 'envelope', {})
] } };
const left = prop.elements(plateA, 9);
const right = prop.elements(plateB, 9);
const pairs = prop.handoff(left, right, { progress: .25, clock: .25, join: { type: 'shared', owner: 'incoming' } });
assert.equal(pairs.length, 2);
assert.equal(pairs[0].primitive, 'disc');
assert.equal(pairs[0].opacity, .5);
assert.ok(Math.abs(pairs[0].x - .4) < 1e-9);
assert.equal(pairs[1].opacity, .75);
assert.equal(left.size, 0);
assert.deepEqual([...right.keys()], ['c']);
assert.equal(prop.interpolate([pairs[0], { ...pairs[0], primitive: 'key' }], 1, { owner: 'outgoing' }).primitive, 'key');
console.log('Opus packet durations, multiple descriptors, missing counterparts, delayed entrance and endpoint ownership passed.');

const replacing = { ...element('valid', 'envelope', {}), replaces: 'prop' };
for (const descriptor of [
  null, { ...replacing, sharedId: '' }, { ...replacing, sharedId: ' ' },
  { ...replacing, appearance: {} }, { ...replacing, transform: undefined },
  { ...replacing, transform: { x: 'bad' } }, { ...replacing, entrance: { start: 5 } }
]) {
  assert.equal(prop.replacesProp({ customData: { sharedElements: [descriptor] } }), false);
}
assert.equal(prop.replacesProp({ customData: { sharedElements: [replacing] } }), true);
assert.equal(prop.replacesProp({ customData: { sharedElements: [{ ...replacing, replaces: undefined }, replacing] } }), false);
assert.equal(engine.supports({ type: 'shape' }, 'clearText'), true);
for (const type of ['cut', 'match', 'silhouette', 'shared']) assert.equal(engine.supports({ type }, 'clearText'), false);
console.log('Incomplete and duplicate descriptors and renderer compatibility regression passed.');
