/**
 * Poses for the flat cartoon rig. A pose is a pure function of action and time,
 * so any frame can be drawn on its own.
 * Units are character-canvas pixels; the origin is between the feet, y points down.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const ACTIONS = ['idle', 'run', 'point', 'swing'];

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
    } else if (action === 'run') {
      const c = time * TAU * 2.1;
      const bob = Math.abs(Math.sin(c));
      p.hip.y = -270 - bob * 42;
      p.lean = 0.2;
      p.headTilt = 0.05 + Math.sin(c * 2) * 0.03;
      p.footL = { x: -40 + Math.sin(c) * 150, y: -Math.max(0, Math.cos(c)) * 130 };
      p.footR = { x: 40 - Math.sin(c) * 150, y: -Math.max(0, -Math.cos(c)) * 130 };
      p.handL = { x: -175 - Math.sin(c) * 70, y: -360 + Math.cos(c) * 70 };
      p.handR = { x: 235 + Math.sin(c) * 40, y: -430 - bob * 30 };
      p.elbowL = 1;
      p.lantern.angle = Math.sin(c) * 0.5;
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

  root.StudioToonRig = { ACTIONS, pose, clamp, smooth, spring };
})(globalThis);
