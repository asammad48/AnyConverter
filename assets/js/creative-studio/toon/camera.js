/**
 * Two scripted camera moves. Each is described by a start and an end framing and
 * evaluated from shot progress, so there is no accumulated state.
 *   push-in: dolly from a wider view towards the subject.
 *   track:   sideways travel with the subject, giving parallax.
 */
(function (root) {
  'use strict';

  const MOVES = ['push-in', 'track'];
  const mix = (a, b, k) => a + (b - a) * k;
  const mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));

  /** from/to: { pos: [x,y,z], look: [x,y,z], fov, roll } */
  function frame(move, from, to, progress, anchor = [0, 0, 0]) {
    if (!MOVES.includes(move)) throw new Error(`Unknown camera move "${move}". Available: ${MOVES.join(', ')}`);
    const p = Math.min(1, Math.max(0, progress));
    // Push-ins ease out so the move lands; tracking keeps an even pace.
    const k = move === 'push-in' ? 1 - Math.pow(1 - p, 2.2) : p;
    const add = point => point.map((v, i) => v + anchor[i]);
    return {
      pos: add(mix3(from.pos, to.pos, k)),
      look: add(mix3(from.look, to.look, k)),
      fov: mix(from.fov, to.fov, k),
      roll: mix(from.roll || 0, to.roll || 0, k)
    };
  }

  root.StudioToonCamera = { MOVES, frame };
})(globalThis);
