/**
 * Reusable staging. A beat names a place, a framing and a camera move; the actor
 * position, camera path and train path are derived from those three, so any line
 * can be staged. Units are metres (see worlds.js for the layout).
 */
(function (root) {
  'use strict';

  const TRACK = 0.32;
  // Anything this close to the centre of the line would be hit by the train.
  const CORRIDOR = 1.85;
  const ALL_TRAINS = ['none', 'far', 'approaching', 'passing', 'braking', 'stopped'];

  /** az: compass direction from the actor to the camera; 0 is towards +z. */
  const PLACES = {
    hut: { label: 'Signal hut', at: [-2.1, 0, -0.4], az: 0.28, lookX: -0.3, run: [5, -0.4], closeTurn: -0.7, trains: ALL_TRAINS },
    lineside: { label: 'Lineside meadow', at: [2.2, 0, 0.6], az: 0.38, lookX: -0.15, run: [11, -3], trains: ALL_TRAINS },
    track: { label: 'On the track', at: [0, TRACK, 2], az: 0.22, lookX: 0, run: [15, 1], trains: ALL_TRAINS.filter(t => t !== 'passing') },
    bridge: { label: 'Broken bridge', at: [-0.6, TRACK, 18.4], az: Math.PI + 0.16, lookX: 0, run: [11, 18.4], trains: ['none'] }
  };

  /** dist/height/lookY are relative to the actor's feet. */
  const FRAMINGS = {
    wide: { label: 'Wide', dist: 8, height: 2.1, lookY: 1.5, fov: 48, roll: 0 },
    medium: { label: 'Medium', dist: 5.8, height: 1.6, lookY: 1.35, fov: 44, roll: 0 },
    close: { label: 'Close-up', dist: 4.2, height: 1.55, lookY: 1.35, fov: 38, roll: -0.025 },
    low: { label: 'Low angle', dist: 5.4, height: 0.75, lookY: 1.75, fov: 50, roll: 0.045 },
    high: { label: 'High angle', dist: 7.4, height: 4.4, lookY: 0.7, fov: 50, roll: -0.04 },
    side: { label: 'From the side', dist: 5.6, height: 1.15, lookY: 1.35, fov: 44, roll: -0.05, turn: 1.15 },
    scenery: { label: 'Scenery', dist: 12, height: 3.4, lookY: 1.6, fov: 52, roll: 0 },
    engine: { label: 'Engine', train: true, from: [[4.4, 1.3, 6.6], [0, 2.2, -1.4], 48, 0.03], to: [[3.2, 1.1, 5], [0, 2.3, -1.4], 48, 0.03] },
    wheels: { label: 'Wheels', train: true, from: [[4.3, 0.85, 1.4], [0.5, 1.45, -2.2], 50, -0.12], to: [[3.4, 0.7, 0.4], [0.6, 1.15, -2.4], 50, -0.07] }
  };

  const TRAINS = {
    none: 'No train', far: 'Headlight far off', approaching: 'Coming closer',
    passing: 'Thundering past', braking: 'Braking hard', stopped: 'Stopped'
  };

  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

  /** Roughly how far in front of the actor the engine is, for aiming the camera. */
  const AHEAD = { far: 50, approaching: 27, passing: 12, stopped: 8 };

  /** Camera framing at "step" (0 start, 1 end) of the move, around a standing actor. */
  function around(place, framing, move, step, train) {
    let dist = framing.dist;
    if (move !== 'track') dist *= lerp(1.28, 1, step);
    const sway = move === 'track' ? (step - 0.5) * 0.42 : 0;
    const [x, y, z] = place.at;
    // The fence stands at 6.4 m each side of the line.
    const clampX = v => Math.min(6, Math.max(-6, v));
    // Over the track the camera stays clear of the rails, which would fill the frame.
    const heightAt = cameraX => (Math.abs(cameraX) < 2.6 ? Math.max(y + framing.height, 1.15) : y + framing.height);

    if (AHEAD[train] && Math.abs(x) > CORRIDOR) {
      // Beside the line: put the engine on one side of the frame and the actor on the other.
      const side = Math.sign(x);
      const half = Math.atan(Math.tan(framing.fov * Math.PI / 360) * 9 / 16);
      const view = Math.atan2(-x, -AHEAD[train]) - side * half * 0.5 + sway * 0.25;
      const towardsActor = view - side * half * 0.45;
      const cameraX = clampX(x - Math.sin(towardsActor) * dist), cameraZ = z - Math.cos(towardsActor) * dist;
      return {
        pos: [cameraX, heightAt(cameraX), cameraZ],
        look: [cameraX + Math.sin(view) * dist, y + framing.lookY, cameraZ + Math.cos(view) * dist],
        fov: framing.fov,
        roll: framing.roll
      };
    }

    const az = place.az + (framing.turn || 0) + (framing.dist < 5 ? place.closeTurn || 0 : 0) + sway;
    const cameraX = clampX(x + Math.sin(az) * dist);
    return {
      pos: [cameraX, heightAt(cameraX), z + Math.cos(az) * dist],
      look: [x + place.lookX, y + framing.lookY, z],
      fov: framing.fov,
      roll: framing.roll
    };
  }

  const fixed = ([pos, look, fov, roll]) => ({ pos, look, fov, roll });

  /**
   * Returns { from, to, actor(p, d), train(p, d), follow, heading(camera) }.
   * p is progress through the beat (0 to 1), d its length in seconds.
   * train() gives the z of the engine's front, or null when there is no train.
   */
  function build(beat) {
    const place = PLACES[beat.place], framing = FRAMINGS[beat.framing];
    const cast = beat.actors[0];
    const running = cast?.action === 'run';
    const [x, y, z] = place.at;
    const [runFrom, runTo] = place.run;

    const actor = (p, d) => {
      if (!running) return { x, y, z };
      // 560 character pixels are a metre, so the stride sets the speed.
      const travelled = Math.min(1, p * d * root.StudioToonRig.SPEEDS.run / 560 / Math.abs(runTo - runFrom));
      return { x, y, z: lerp(runFrom, runTo, travelled) };
    };

    let from, to;
    if (framing.train) {
      from = fixed(framing.from);
      to = fixed(framing.to);
    } else {
      const train = framing.turn ? 'none' : beat.train;
      from = around(place, framing, beat.camera, 0, train);
      to = around(place, framing, beat.camera, 1, train);
    }

    // The nearest the engine may come without driving through the actor or camera.
    let limit = Infinity;
    if (cast && Math.abs(x) < CORRIDOR) limit = (running ? Math.min(runFrom, runTo) : z) - 1.25;
    if (!framing.train) {
      for (const camera of [from, to]) {
        if (Math.abs(camera.pos[0]) < CORRIDOR) limit = Math.min(limit, camera.pos[2] - 3);
      }
    }
    const stop = Math.min(limit, z - 1.25);

    const train = (p, d) => {
      switch (beat.train) {
        case 'far': return stop - 56 + p * d * 3;
        case 'approaching': return lerp(stop - 40, stop - 15, p);
        case 'passing': return lerp(-26, Math.min(9, limit), p);
        case 'braking': return lerp(stop - 11, stop - 0.1, ease(p * 1.04));
        case 'stopped': return stop;
        default: return null;
      }
    };

    return { from, to, actor, train, home: z, follow: framing.train ? 'train' : running ? 'actor' : null };
  }

  /** Reasons a beat cannot be staged, in words the user can act on. */
  function problem(beat) {
    const place = PLACES[beat.place], framing = FRAMINGS[beat.framing];
    if (!place.trains.includes(beat.train)) {
      return `"${TRAINS[beat.train]}" cannot be shown at the ${place.label.toLowerCase()}.`;
    }
    if (framing.train && beat.train === 'none') return `The ${framing.label.toLowerCase()} shot needs a train.`;
    return null;
  }

  root.StudioToonShots = { PLACES, FRAMINGS, TRAINS, CORRIDOR, build, problem };
})(globalThis);
