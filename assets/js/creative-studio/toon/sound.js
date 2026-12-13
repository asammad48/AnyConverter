/**
 * Background music and sound effects, synthesised here so there is nothing to
 * license or download. The same input always gives the same samples.
 */
(function (root) {
  'use strict';

  const RATE = 48000;
  const TAU = Math.PI * 2;
  const BEAT = 60 / 96;
  // C, G, A minor, F: one bar each.
  const CHORDS = [[261.63, 329.63, 392], [196, 246.94, 293.66], [220, 261.63, 329.63], [174.61, 220, 261.63]];
  const ARPEGGIO = [0, 1, 2, 1, 0, 2, 1, 2];

  function noise(seed) {
    return function () {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return (seed >>> 0) / 2147483648 - 1;
    };
  }

  function add(out, at, seconds, sample) {
    const from = Math.max(0, Math.round(at * RATE));
    const length = Math.round(seconds * RATE);
    for (let i = 0; i < length && from + i < out.length; i++) out[from + i] += sample(i / RATE, i / length);
  }

  /** Returns [left, right]; the plucked notes move from side to side. */
  function music(length) {
    const left = new Float32Array(length), right = new Float32Array(length);
    const seconds = length / RATE, bar = BEAT * 4;
    for (let n = 0; n * bar < seconds; n++) {
      const chord = CHORDS[n % CHORDS.length];
      // A soft held chord with a low note under it.
      for (const [out, detune] of [[left, 0.999], [right, 1.001]]) {
        add(out, n * bar, bar, (t, p) => {
          const swell = Math.min(1, p * 8, (1 - p) * 8);
          return swell * (chord.reduce((sum, f) => sum + Math.sin(TAU * f * detune * t), 0) * 0.014
            + Math.sin(TAU * chord[0] / 2 * t) * 0.03);
        });
      }
      // Plucked notes on the half beats.
      ARPEGGIO.forEach((step, i) => {
        const f = chord[step] * 2;
        const pluck = t => Math.exp(-t * 11) * (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 2 * t)) * 0.035;
        add(left, n * bar + i * BEAT / 2, BEAT / 2, t => pluck(t) * (i % 2 ? 0.45 : 1));
        add(right, n * bar + i * BEAT / 2, BEAT / 2, t => pluck(t) * (i % 2 ? 1 : 0.45));
      });
    }
    return [left, right];
  }

  /** A short rush of air on a change of picture. */
  function whoosh(out, at, seed) {
    const random = noise(seed);
    let low = 0;
    add(out, at - 0.16, 0.32, (t, p) => {
      low += (random() - low) * (0.03 + p * 0.22);
      return low * Math.pow(Math.sin(Math.PI * p), 2) * 0.28;
    });
  }

  /** A rising blip for a surprise. */
  function pop(out, at) {
    add(out, at, 0.2, (t, p) => Math.sin(TAU * (330 * t + 1500 * t * t)) * Math.pow(1 - p, 2) * 0.16);
  }

  /** Two bell notes to close. */
  function chime(out, at) {
    for (const [delay, f] of [[0, 783.99], [0.13, 1046.5]]) {
      add(out, at + delay, 0.7, t => Math.exp(-t * 5) * Math.sin(TAU * f * t) * 0.1);
    }
  }

  const AMBIENCES = ['meadow', 'water', 'wind', 'city', 'indoor', 'night', 'space'];

  /** The quiet sound of a place between two moments, faded at both ends. */
  function ambient(out, from, to, kind, seed) {
    const random = noise(seed);
    // [how fast the noise changes, how loud, how fast it swells]
    const [smoothing, amount, swell] = {
      meadow: [0.02, 0.07, 0.11], water: [0.15, 0.05, 0.7], wind: [0.01, 0.14, 0.13], city: [0.006, 0.16, 0.05],
      indoor: [0.004, 0.07, 0.03], night: [0.01, 0.05, 0.09], space: [0.002, 0.05, 0.04]
    }[kind];
    let low = 0;
    add(out, from, to - from, (t, p) => {
      low += (random() - low) * smoothing;
      const edge = Math.min(1, t / 0.4, (to - from) * (1 - p) / 0.4);
      let value = low * amount * (1 + 0.5 * Math.sin(TAU * swell * (from + t)));
      const clock = from + t;
      if (kind === 'meadow') {
        // Two short bird calls every few seconds.
        const call = clock % 3.4;
        if (call < 0.09 || (call > 0.16 && call < 0.24)) {
          value += Math.sin(TAU * (3200 * call + 4000 * call * call)) * Math.sin(Math.PI * ((call % 0.16) / 0.09)) * 0.018;
        }
      } else if (kind === 'night') {
        if (clock % 0.9 < 0.4) value += Math.sin(TAU * 4400 * clock) * Math.max(0, Math.sin(TAU * 24 * clock)) * 0.008;
      } else if (kind === 'city') {
        value += Math.sin(TAU * 58 * clock) * 0.006;
      } else if (kind === 'space') {
        value += (Math.sin(TAU * 62 * clock) + Math.sin(TAU * 93 * clock)) * 0.006;
      }
      return value * edge;
    });
  }

  // The two filters of the broadcast loudness standard (ITU-R BS.1770) at 48 kHz.
  const WEIGHTING = [
    [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
    [1, -2, 1, -1.99004745483398, 0.99007225036621]
  ];

  /** Integrated loudness in LUFS of the channels played together. */
  function loudness(channels) {
    const block = RATE * 0.4, hop = RATE * 0.1;
    const powers = channels.map(data => {
      let signal = Float64Array.from(data);
      for (const [b0, b1, b2, a1, a2] of WEIGHTING) {
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        signal = signal.map(x => {
          const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
          x2 = x1; x1 = x; y2 = y1; y1 = y;
          return y;
        });
      }
      return signal;
    });
    const blocks = [];
    for (let at = 0; at + block <= channels[0].length; at += hop) {
      let sum = 0;
      for (const data of powers) for (let i = at; i < at + block; i++) sum += data[i] * data[i];
      blocks.push(sum / block);
    }
    const level = power => -0.691 + 10 * Math.log10(power || 1e-12);
    const mean = list => list.reduce((sum, v) => sum + v, 0) / (list.length || 1);
    const audible = blocks.filter(power => level(power) > -70);
    const gate = level(mean(audible)) - 10;
    return level(mean(audible.filter(power => level(power) > gate)));
  }

  /** Lowers the volume just around peaks above the ceiling, so nothing clips. */
  function limit(channels, ceiling) {
    const length = channels[0].length;
    const gain = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const peak = Math.max(...channels.map(data => Math.abs(data[i])));
      gain[i] = peak > ceiling ? ceiling / peak : 1;
    }
    for (let i = length - 2; i >= 0; i--) gain[i] = Math.min(gain[i], gain[i + 1] + 1 / 240);
    for (let i = 1; i < length; i++) gain[i] = Math.min(gain[i], gain[i - 1] + 1 / 4800);
    for (const data of channels) for (let i = 0; i < length; i++) data[i] *= gain[i];
  }

  /** Web delivery level, and the highest sample peak allowed (-2 dB). */
  const TARGET = -15;
  const CEILING = 0.794;

  /**
   * voice: the narration. beats: [{ from (frame), speech: {from, to}, expression }].
   * Returns { left, right } and the separate stems they were made from.
   */
  function produce(voice, beats, fps = 30, { music: withMusic = true, ambience } = {}) {
    const length = voice.length, seconds = length / RATE;
    const bed = withMusic ? music(length) : [new Float32Array(length), new Float32Array(length)];
    const effects = new Float32Array(length);
    beats.forEach((beat, i) => {
      if (i) whoosh(effects, beat.from / fps, i * 7919 + 13);
      if (beat.expression === 'shocked') pop(effects, beat.from / fps + 0.08);
    });
    if (beats.length) chime(effects, beats[beats.length - 1].speech.to + 0.05);

    // Neighbouring lines in the same place share one unbroken stretch of sound.
    const place = new Float32Array(length);
    for (let i = 0; i < beats.length;) {
      const kind = beats[i].ambience || ambience;
      let j = i + 1;
      while (j < beats.length && (beats[j].ambience || ambience) === kind) j++;
      if (AMBIENCES.includes(kind)) {
        ambient(place, i ? beats[i].from / fps : 0, j < beats.length ? beats[j].from / fps : seconds, kind, i * 104729 + 7);
      }
      i = j;
    }

    let level = 1, next = 0;
    for (let i = 0; i < length; i++) {
      const t = i / RATE;
      while (next < beats.length && t > beats[next].speech.to + 0.15) next++;
      // The music drops while someone is speaking.
      const speaking = next < beats.length && t >= beats[next].speech.from - 0.15;
      level += ((speaking ? 0.3 : 0.75) - level) * 0.0004;
      const edge = Math.max(0, Math.min(1, t / 0.4, (seconds - t) / 0.5));
      bed[0][i] *= level * edge;
      bed[1][i] *= level * edge;
    }
    const mixed = bed.map(side => Float32Array.from(side, (value, i) => value + voice[i] + effects[i] + place[i]));
    const gain = Math.pow(10, (TARGET - loudness(mixed)) / 20);
    for (const side of mixed) for (let i = 0; i < length; i++) side[i] *= gain;
    limit(mixed, CEILING);
    return {
      left: mixed[0], right: mixed[1],
      stems: { dialogue: [voice, voice], music: bed, effects: [effects, effects], ambience: [place, place] }
    };
  }

  const mix = (...args) => produce(...args).left;

  root.StudioToonSound = { AMBIENCES, mix, produce, loudness };
})(globalThis);
