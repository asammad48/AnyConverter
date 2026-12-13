/**
 * Poses for the flat cartoon rig. A pose is a pure function of action and time,
 * so any frame can be drawn on its own.
 * Units are character-canvas pixels; the origin is between the feet, y points down.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const ACTIONS = ['idle', 'run', 'point', 'swing', 'wave', 'think', 'cheer', 'shrug', 'walk', 'pickup'];
  /** reach: how far a foot goes in front of and behind its middle; rate: strides a second. */
  const GAITS = { walk: { reach: 85, rate: 1.5, lift: 55 }, run: { reach: 170, rate: 2.1, lift: 130 } };
  // Ground covered, in character pixels a second. Moving at exactly this speed, feet do not slide.
  const SPEEDS = Object.fromEntries(Object.entries(GAITS).map(([name, g]) => [name, 4 * g.reach * g.rate]));

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = v => { const x = clamp(v); return x * x * (3 - 2 * x); };
  /** Overshoots a little before settling, for snappy cartoon gestures. */
  const spring = v => { const x = clamp(v); return 1 + Math.pow(x - 1, 3) * 2.7 + Math.pow(x - 1, 2) * 1.7; };

  function base() {
    return {
      hip: { x: 0, y: -285 }, lean: 0, squash: 1, headTilt: 0, headDrop: 0,
      handL: { x: -205, y: -300 }, handR: { x: 205, y: -300 },
      elbowL: -1, elbowR: 1,
      footL: { x: -82, y: 0 }, footR: { x: 82, y: 0 },
      lantern: { hand: 'R', angle: 0 }, flip: false
    };
  }

  /** One foot through a stride: planted and moving back, then lifted and brought forward. */
  function step(gait, phase) {
    const u = ((phase % 1) + 1) % 1;
    if (u < 0.5) return { x: gait.reach * (1 - 4 * u), y: 0 };
    const k = (u - 0.5) * 2;
    return { x: gait.reach * (2 * smooth(k) - 1), y: -Math.sin(Math.PI * k) * gait.lift };
  }

  /** time: seconds since the action started. */
  function pose(action, time) {
    if (!ACTIONS.includes(action)) throw new Error(`Unknown action "${action}". Available: ${ACTIONS.join(', ')}`);
    const p = base();
    const breathe = Math.sin(time * TAU * 0.55);

    if (action === 'idle') {
      p.squash = 1 + breathe * 0.012;
      p.hip.y += breathe * 4;
      p.headTilt = Math.sin(time * TAU * 0.23) * 0.045;
      p.handL.y += breathe * 6;
      p.handR = { x: 200, y: -330 + breathe * 6 };
      p.lantern.angle = Math.sin(time * TAU * 0.5) * 0.09;
    } else if (action === 'pickup') {
      // Bend and reach to the ground, take hold, then stand up with it.
      const reach = smooth(time / 0.55), lift = smooth((time - 0.65) / 0.55);
      const bent = reach * (1 - lift);
      p.hip.y = -285 + 90 * bent;
      p.lean = 0.28 * bent;
      p.headTilt = 0.12 * bent;
      p.handR = { x: 205 + 35 * reach - 65 * lift, y: -300 + 200 * reach - 280 * lift };
      p.handL = { x: -185 - 25 * bent, y: -300 + 40 * bent };
    } else if (action === 'walk' || action === 'run') {
      const gait = GAITS[action];
      const running = action === 'run';
      const phase = time * gait.rate;
      const left = step(gait, phase), right = step(gait, phase + 0.5);
      const swing = Math.cos(phase * TAU);
      const bob = Math.abs(Math.sin(phase * TAU));
      p.hip.y = running ? -270 - bob * 42 : -285 - bob * 14;
      p.lean = running ? 0.2 : 0.05;
      p.headTilt = Math.sin(phase * TAU * 2) * 0.025;
      p.footL = { x: -35 + left.x, y: left.y };
      p.footR = { x: 35 + right.x, y: right.y };
      // Arms swing against the legs.
      const arm = running ? 90 : 55;
      p.handL = { x: -185 + swing * arm, y: running ? -380 : -310 };
      p.handR = { x: 195 - swing * arm, y: running ? -420 : -310 };
      p.elbowL = running ? 1 : -1;
      p.lantern.angle = Math.sin(phase * TAU) * (running ? 0.5 : 0.2);
    } else if (action === 'point') {
      const k = spring(time / 0.34);
      p.lean = 0.07 * k;
      p.headTilt = -0.08 * k + Math.sin(time * TAU * 0.4) * 0.02;
      p.handL = { x: -205 - 170 * k, y: -300 - 330 * k };
      p.elbowL = 1;
      p.handR = { x: 205, y: -315 + breathe * 5 };
      p.footL.x = -105;
      p.footR.x = 100;
      p.lantern.angle = Math.sin(time * TAU * 0.8) * 0.12 * Math.exp(-time);
    } else if (action === 'wave') {
      const k = spring(time / 0.3);
      p.headTilt = 0.07 * k;
      p.handR = { x: 205 + (120 + Math.sin(time * TAU * 2) * 55) * k, y: -300 - 330 * k };
      p.handL.y += breathe * 6;
    } else if (action === 'think') {
      const k = smooth(time / 0.35);
      p.headTilt = 0.13 * k + Math.sin(time * TAU * 0.3) * 0.02;
      p.handR = { x: 205 - 140 * k, y: -300 - 235 * k + Math.sin(time * TAU * 1.5) * 8 };
      p.handL = { x: -150, y: -300 };
      p.elbowL = 1;
    } else if (action === 'cheer') {
      const k = spring(time / 0.28);
      const hop = Math.abs(Math.sin(time * TAU * 1.5));
      p.hip.y = -285 - hop * 55;
      p.footL = { x: -105, y: -hop * 48 };
      p.footR = { x: 105, y: -hop * 48 };
      p.handL = { x: -205 - 135 * k, y: -300 - (440 + hop * 40) * k };
      p.handR = { x: 205 + 135 * k, y: -300 - (440 + hop * 40) * k };
      p.elbowL = 1;
    } else if (action === 'shrug') {
      const k = spring(time / 0.3);
      p.headTilt = -0.12 * k;
      p.hip.y += breathe * 3;
      p.handL = { x: -205 - 140 * k, y: -300 - 150 * k };
      p.handR = { x: 205 + 140 * k, y: -300 - 150 * k };
      p.elbowL = 1;
      p.elbowR = -1;
    } else {
      const c = time * TAU * 1.35;
      const s = Math.sin(c);
      const ready = smooth(time / 0.3);
      p.hip.y = -262 + Math.abs(s) * 14;
      p.lean = s * 0.075 * ready;
      p.headTilt = -s * 0.07;
      p.footL.x = -135;
      p.footR.x = 135;
      // The arm sweeps beside the head so the lantern never covers the face.
      p.handR = { x: 205 + (230 - Math.abs(s) * 30) * ready, y: -330 - (370 + s * 250) * ready };
      p.handL = { x: -230 - s * 25, y: -390 };
      p.elbowL = 1;
      p.lantern.angle = -Math.cos(c) * 0.75;
    }
    return p;
  }

  root.StudioToonRig = { ACTIONS, SPEEDS, pose, clamp, smooth, spring };
})(globalThis);
