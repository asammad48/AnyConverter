'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

require('../../../assets/js/creative-studio/audio-pcm');
require('../../../assets/js/creative-studio/kokoro-voice');

// Stand-in for the speech model: one second of tone at the model's 24 kHz rate.
const spoken = [];
globalThis.StudioKokoroLoader = async () => ({ KokoroTTS: { from_pretrained: async () => ({
  generate: async text => {
    spoken.push(text);
    return { audio: Float32Array.from({ length: 24000 }, (_, i) => .5 * Math.sin(i * .1)), sampling_rate: 24000 };
  }
}) } });

const rms = (bytes, from, to) => {
  const view = new DataView(bytes.buffer, 44);
  let sum = 0;
  for (let i = from * 48000; i < to * 48000; i++) sum += (view.getInt16(i * 2, true) / 32768) ** 2;
  return Math.sqrt(sum / ((to - from) * 48000));
};

test('speaks long text in pieces and returns 48 kHz audio', async () => {
  const samples = await globalThis.StudioKokoroTTS.speak('First sentence. Second sentence.');
  assert.deepEqual(spoken.splice(0), ['First sentence.', 'Second sentence.']);
  assert.equal(samples.length, 2 * (48000 + 5760));
});

test('lays the voice over quieter music', () => {
  const voice = new Float32Array(48000 * 2).fill(.3);
  const plain = globalThis.StudioPcmAudio.synthesizeMusicBedWav(10).bytes;
  const mixed = globalThis.StudioPcmAudio.synthesizeMusicBedWav(10, [], [{ at: 4, samples: voice }]).bytes;
  assert.equal(mixed.length, plain.length);
  assert.ok(rms(mixed, 4, 6) > rms(plain, 4, 6) * 2, 'voice is clearly louder than the bed');
  assert.equal(rms(mixed, 8, 9), rms(plain, 8, 9), 'music returns to full level afterwards');
});

test('cancelling stops narration', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(globalThis.StudioKokoroTTS.speak('Hello.', { signal: controller.signal }), { name: 'AbortError' });
});

test('is offered for English only', () => {
  assert.equal(globalThis.StudioKokoroTTS.supports('en'), true);
  assert.equal(globalThis.StudioKokoroTTS.supports('es'), false);
  assert.equal(globalThis.StudioKokoroTTS.supports('da'), false);
});
