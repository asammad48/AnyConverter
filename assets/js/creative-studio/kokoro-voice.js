/**
 * Spoken narration with the Kokoro 82M model, run entirely in the browser.
 * Nothing is downloaded until a caller asks for it. English only.
 */
(function (root) {
  'use strict';

  const LIBRARY = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
  const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
  const MODEL_URL = `https://huggingface.co/${MODEL}/resolve/main/onnx/model_quantized.onnx`;
  const CACHES = ['transformers-cache', 'kokoro-voices'];
  const RATE = 48000;

  let engine = null;
  let onGraphicsCard = false;

  const aborted = () => new DOMException('Voice generation cancelled', 'AbortError');
  const check = signal => { if (signal?.aborted) throw aborted(); };

  /** Rejects as soon as the signal fires; the library itself cannot be interrupted. */
  const cancellable = (promise, signal) => signal ? Promise.race([promise, new Promise((resolve, reject) => {
    if (signal.aborted) reject(aborted());
    signal.addEventListener('abort', () => reject(aborted()), { once: true });
  })]) : promise;

  async function isCached() {
    if (!root.caches) return false;
    return Boolean(await (await root.caches.open('transformers-cache')).match(MODEL_URL));
  }

  async function clear() {
    engine = null;
    if (root.caches) await Promise.all(CACHES.map(name => root.caches.delete(name)));
  }

  const fromLibrary = options => (root.StudioKokoroLoader ? root.StudioKokoroLoader() : import(LIBRARY))
    .then(library => library.KokoroTTS.from_pretrained(MODEL, options));

  /**
   * device 'webgpu' speaks several times faster on a computer with a graphics
   * card, but downloads a much larger model, so a caller has to ask for it.
   */
  async function load({ signal, device } = {}) {
    check(signal);
    if (!engine && device === 'webgpu' && root.navigator?.gpu) {
      engine = fromLibrary({ dtype: 'fp32', device: 'webgpu' });
      onGraphicsCard = true;
      try { return await cancellable(engine, signal); }
      catch (error) {
        onGraphicsCard = false;
        engine = null;
        check(signal);
      }
    }
    // The model weights are the large file; fetching them here keeps the download cancellable.
    if (!engine && root.caches && !await isCached()) {
      const response = await fetch(MODEL_URL, { signal, mode: 'cors', credentials: 'omit' });
      if (!response.ok) throw new Error('Voice model download failed');
      await (await root.caches.open('transformers-cache')).put(MODEL_URL, response);
    }
    if (!engine) {
      engine = fromLibrary({ dtype: 'q8', device: 'wasm' });
      engine.catch(() => { engine = null; });
    }
    return cancellable(engine, signal);
  }

  /** Short pieces stay inside the model's input limit. */
  function chunks(text) {
    const parts = [];
    for (const sentence of String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?;:])\s+/)) {
      let rest = sentence;
      while (rest.length > 280) {
        const at = rest.lastIndexOf(' ', 280) > 0 ? rest.lastIndexOf(' ', 280) : 280;
        parts.push(rest.slice(0, at));
        rest = rest.slice(at).trim();
      }
      if (rest) parts.push(rest);
    }
    return parts;
  }

  /** Returns 48 kHz mono samples of the spoken text. */
  async function speak(text, { voice = 'af_heart', signal } = {}) {
    const parts = chunks(text);
    if (!parts.length) throw new Error('Narration text is empty');
    let tts = await load({ signal });
    const pieces = [];
    for (const part of parts) {
      let raw;
      try {
        raw = await cancellable(tts.generate(part, { voice }), signal);
      } catch (error) {
        check(signal);
        if (!onGraphicsCard) throw error;
        // Some cards load the model and then fail on it; the processor takes over.
        engine = null;
        onGraphicsCard = false;
        tts = await load({ signal });
        raw = await cancellable(tts.generate(part, { voice }), signal);
      }
      const ratio = raw.sampling_rate / RATE;
      const out = new Float32Array(Math.floor(raw.audio.length / ratio));
      for (let i = 0; i < out.length; i++) {
        const at = i * ratio, low = Math.floor(at), high = Math.min(low + 1, raw.audio.length - 1);
        out[i] = raw.audio[low] + (raw.audio[high] - raw.audio[low]) * (at - low);
      }
      pieces.push(out, new Float32Array(RATE * .12));
      check(signal);
    }
    const samples = new Float32Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
    let offset = 0;
    for (const piece of pieces) { samples.set(piece, offset); offset += piece.length; }
    return samples;
  }

  async function synthesize(text, options = {}) {
    const samples = await speak(text, options);
    const total = Math.min(samples.length, RATE * 60);
    return {
      bytes: root.StudioPcmAudio.encodeMonoWav(total, i => samples[i]),
      voiceModel: `kokoro-82m-q8:${options.voice || 'af_heart'}`,
      seconds: total / RATE
    };
  }

  root.StudioKokoroTTS = { supports: locale => String(locale || 'en').startsWith('en'), isCached, clear, load, speak, synthesize };
})(globalThis);
