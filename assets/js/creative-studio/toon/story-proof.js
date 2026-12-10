/**
 * The 30-second proof story. Plain data in the plan's story-script shape; the
 * director refuses any world, action, expression or camera move it does not have.
 */
(function (root) {
  'use strict';

  const beat = (line, action, expression, camera, shot, mood = 'dusk', effects = []) =>
    ({ line, world: 'railway', mood, camera, shot, actors: [{ id: 'mabel', action, expression }], effects });

  root.StudioToonProofStory = {
    title: 'Somebody has to look',
    voice: 'af_heart',
    seconds: 30,
    beats: [
      beat('Mabel had one job. Keep the signal lamp lit.', 'idle', 'calm', 'push-in', 'meet', 'golden'),
      beat('Every night, the late train thundered past, right on time.', 'point', 'calm', 'track', 'line', 'golden'),
      beat('But tonight, the old bridge was gone.', 'point', 'shocked', 'push-in', 'gorge'),
      beat('No phone. No radio. And the train was coming.', 'idle', 'shocked', 'push-in', 'face'),
      beat('So she grabbed her lantern and ran.', 'run', 'determined', 'track', 'run'),
      beat('She swung it high, as hard as she could.', 'swing', 'determined', 'push-in', 'swing'),
      beat('Brakes screamed. Sparks flew.', 'swing', 'determined', 'track', 'brake', 'dusk', ['sparks', 'shake']),
      beat('The engine stopped just one step from her boots.', 'idle', 'shocked', 'track', 'stopped'),
      beat('How did you know? Somebody has to look, she said.', 'idle', 'calm', 'push-in', 'end')
    ]
  };
})(globalThis);
