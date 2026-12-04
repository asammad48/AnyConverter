'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NativeCanvasRenderAdapter } = require('../../assets/js/creative-studio/render-adapter');

test('WebCodecs bounds both queues and closes frames and encoders after failure or cancellation', async t => {
  const encoders = [];
  const frames = [];
  let failAudio = false;

  class Encoder {
    state = 'unconfigured';
    encodeQueueSize = 0;
    peak = 0;

    constructor() {
      encoders.push(this);
    }

    configure() {
      this.state = 'configured';
      this.worker = setInterval(() => {
        this.encodeQueueSize = Math.max(0, this.encodeQueueSize - 1);
      }, 10);
    }

    encode() {
      this.encodeQueueSize++;
      this.peak = Math.max(this.peak, this.encodeQueueSize);
    }

    async flush() {
      while (this.encodeQueueSize) await new Promise(resolve => setTimeout(resolve, 5));
    }

    close() {
      clearInterval(this.worker);
      this.state = 'closed';
    }
  }

  class AudioEncoder extends Encoder {
    encode() {
      if (failAudio) throw new Error('simulated encode failure');
      super.encode();
    }
  }

  class Frame {
    constructor() {
      frames.push(this);
    }

    close() {
      this.closed = true;
    }
  }

  const globals = {
    document: { createElement: () => ({ getContext: () => ({}) }) },
    VideoEncoder: Encoder,
    AudioEncoder,
    VideoFrame: Frame,
    AudioData: Frame
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  t.after(() => encoders.forEach(encoder => encoder.close()));

  const adapter = new NativeCanvasRenderAdapter({
    mockCapabilities: { supportedVideoCodecs: ['vp8'], supportedAudioCodecs: ['opus'], audioEncoderSupported: true }
  });
  adapter._resolveMuxers = () => ({
    WebMMuxerLib: {
      ArrayBufferTarget: class { buffer = new ArrayBuffer(8); },
      Muxer: class {
        constructor({ target }) { this.target = target; }
        finalize() {}
      }
    }
  });
  const options = { onRenderFrame() {}, durationSeconds: 1 };

  failAudio = true;
  await assert.rejects(adapter.render({}, options), /simulated encode failure/);
  assert.equal(adapter.isRendering, false);
  assert.ok(encoders.every(encoder => encoder.state === 'closed'));
  assert.ok(frames.every(frame => frame.closed));

  failAudio = false;
  const aborted = await adapter.render({}, options, ({ frame }) => {
    if (frame === 1) adapter.cancel();
  });
  assert.equal(aborted.aborted, true);

  const output = await adapter.render({}, options);
  assert.equal(output.totalFrames, 30);
  assert.equal(output.frameAccurate, true);
  URL.revokeObjectURL(output.videoUrl);
  assert.ok(encoders.every((encoder, index) => encoder.peak <= (index % 2 ? 16 : 8)));
  assert.ok(encoders.every(encoder => encoder.state === 'closed'));
  assert.ok(frames.every(frame => frame.closed));
  assert.equal(adapter.isRendering, false);
});
