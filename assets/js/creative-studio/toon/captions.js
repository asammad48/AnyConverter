/**
 * Word captions timed to spoken audio. The voice model returns no word times,
 * so they are estimated: the audio's own pauses are matched to punctuation, and
 * words share the voiced time between pauses according to their length.
 */
(function (root) {
  'use strict';

  const RATE = 48000;
  const WINDOW = 480;
  // Measured against speech-to-text word times, the estimate runs slightly late.
  const LEAD = 0.1;

  function voiced(samples) {
    const levels = [];
    for (let at = 0; at < samples.length; at += WINDOW) {
      const end = Math.min(samples.length, at + WINDOW);
      let sum = 0;
      for (let i = at; i < end; i++) sum += samples[i] * samples[i];
      levels.push(Math.sqrt(sum / (end - at)));
    }
    const threshold = Math.max(0.006, Math.max(...levels) * 0.07);
    return levels.map(level => level >= threshold);
  }

  const weight = word => {
    const plain = word.toLowerCase().replace(/[^a-z]/g, '');
    const syllables = (plain.replace(/e$/, '').match(/[aeiouy]+/g) || []).length || 1;
    return syllables * 2 + plain.length * 0.5;
  };

  /** Returns [{ text, start, end }] in seconds from the start of the samples. */
  function wordTimes(text, samples) {
    const words = text.trim().split(/\s+/);
    const mask = voiced(samples);
    const first = Math.max(0, mask.indexOf(true));
    const last = mask.lastIndexOf(true) < 0 ? mask.length : mask.lastIndexOf(true) + 1;

    const pauses = [];
    for (let i = first, from = -1; i < last; i++) {
      if (!mask[i] && from < 0) from = i;
      if (mask[i] && from >= 0) {
        if (i - from >= 9) pauses.push({ from, to: i });
        from = -1;
      }
    }
    const breaks = words.map((word, i) => i).filter(i => i < words.length - 1 && /[.,;:?!]$/.test(words[i]));
    // Assign each punctuation mark the long pause nearest to where its words should end.
    const total = words.reduce((sum, word) => sum + weight(word), 0);
    const cuts = [];
    let used = -1;
    for (const index of breaks) {
      const expected = first + (last - first) * words.slice(0, index + 1).reduce((sum, word) => sum + weight(word), 0) / total;
      let best = null;
      pauses.forEach((pause, i) => {
        const distance = Math.abs((pause.from + pause.to) / 2 - expected) - (pause.to - pause.from) * 1.5;
        if (i > used && (best === null || distance < best.distance)) best = { i, distance, pause };
      });
      if (best && best.distance < (last - first) * 0.3) {
        cuts.push({ index, pause: best.pause });
        used = best.i;
      }
    }

    const result = [];
    let wordFrom = 0, bucket = first;
    for (const cut of [...cuts, { index: words.length - 1, pause: { from: last, to: last } }]) {
      const group = words.slice(wordFrom, cut.index + 1);
      const spoken = [];
      for (let i = bucket; i < cut.pause.from; i++) if (mask[i]) spoken.push(i);
      const sum = group.reduce((acc, word) => acc + weight(word), 0);
      let done = 0;
      for (const word of group) {
        const a = spoken[Math.floor(done / sum * spoken.length)] ?? bucket;
        done += weight(word);
        const b = spoken[Math.min(spoken.length - 1, Math.ceil(done / sum * spoken.length) - 1)] ?? a;
        result.push({ text: word, start: a * WINDOW / RATE, end: (b + 1) * WINDOW / RATE });
      }
      wordFrom = cut.index + 1;
      bucket = cut.pause.to;
    }
    return result;
  }

  /** Joins short neighbours so each caption shows one or two words. */
  /** letters, count: the longest a caption may grow, in letters and words. */
  function group(words, letters = 10, count = 2) {
    const out = [];
    for (let i = 0; i < words.length; i++) {
      const caption = { text: words[i].text, start: words[i].start, end: words[i].end };
      let used = 1, size = words[i].text.length;
      // A phrase never runs on past punctuation.
      while (used < count && words[i + 1] && !/[.,;:?!]$/.test(words[i].text) && size + words[i + 1].text.length <= letters) {
        i++;
        used++;
        size += words[i].text.length;
        caption.text += ` ${words[i].text}`;
        caption.end = words[i].end;
      }
      out.push(caption);
    }
    for (const caption of out) caption.start = Math.max(0, caption.start - LEAD);
    // Hold each caption until the next one, unless there is a real pause.
    for (let i = 0; i < out.length; i++) {
      const next = out[i + 1];
      out[i].end = next && next.start - out[i].end < 0.45 ? next.start : out[i].end + 0.18;
    }
    return out;
  }

  /** Bold white words with a dark outline, about 70% down the frame. */
  function draw(ctx, caption, time, width, height, at = 0.705, color = '#ffffff') {
    const age = time - caption.start;
    const pop = 1 + 0.16 * Math.max(0, 1 - age / 0.1);
    const text = caption.text.replace(/[.;:]$/, '');
    ctx.save();
    ctx.translate(width / 2, height * at);
    ctx.scale(pop, pop);
    let size = Math.round(width * 0.087);
    const font = () => { ctx.font = `900 ${size}px "Arial Black", "Arial", sans-serif`; };
    font();
    while (ctx.measureText(text).width > width * 0.8 && size > 32) { size -= 4; font(); }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#120c14';
    ctx.lineWidth = size * 0.24;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowOffsetY = size * 0.1;
    ctx.shadowBlur = size * 0.12;
    ctx.strokeText(text, 0, 0);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  root.StudioToonCaptions = { wordTimes, group, draw };
})(globalThis);
