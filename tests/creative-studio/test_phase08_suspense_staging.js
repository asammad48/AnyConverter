'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const scenes = require('../../assets/js/creative-studio/visual/shot-components/scene-actions');
const { suspense } = require('./phase08-creative-examples');

test('the switch contact precedes the light and the hand releases before the scene ends', () => {
  for (const [width, height] of [[1280, 720], [720, 1280], [960, 960]]) {
    const stage = scenes.stageBox(width, height, suspense.actions);
    const aspect = stage.width / stage.height;
    const pose = frame => scenes.resolve(suspense.actions, frame, aspect);
    const distance = objects => {
      const hand = objects.get('hand');
      const target = objects.get('switch');
      return Math.hypot((hand.x - target.x) * aspect, hand.y - target.y);
    };
    assert.deepEqual(pose(83).get('hand'), pose(99).get('hand'));
    assert.ok(distance(pose(111)) > 0);
    assert.ok(distance(pose(112)) < 1e-8);
    assert.ok(distance(pose(119)) < 1e-8);
    assert.equal(pose(112).get('halo').opacity, 0);
    assert.ok(pose(127).get('halo').opacity > 0);
    assert.ok(distance(pose(152)) > 0.1);
    assert.deepEqual(suspense.actions.cues, [{ frame: 112, kind: 'tap' }]);
  }
});

test('callouts use an authored free position and diagnose fully blocked positions', () => {
  const card = (id, x, y) => ({ id, kind: 'card', x, y, w: .2, h: .2 });
  const objects = [
    card('target', .5, .5), card('above', .5, .3), card('right', .7, .5),
    card('below', .5, .7), card('left', .3, .5),
    { id: 'callout', kind: 'callout', x: .12, y: .12, w: .16, h: .10,
      label: 'Target label', geometry: { target: 'target' } }
  ];
  const scene = { version: 1, intent: 'Label target', objective: 'Callout placement', objects, links: [] };
  const box = scenes.stageBox(1280, 720, scene);
  assert.equal(scenes.resolve(scene, 0, box.width / box.height).get('callout').x, .12);
  assert.ok(!scenes.diagnostics(scene, box, 0).some(warning => warning.type === 'calloutOverflow'));

  objects.push(card('authored-position', .12, .12));
  assert.ok(scenes.diagnostics(scene, box, 0).some(warning =>
    warning.type === 'calloutOverflow' && warning.roles.join(',') === 'callout,target'));
});
