/**
 * Deterministic colour grading for the painted picture of one line (the picture and the characters,
 * never the charts, figures or captions drawn on top). The grade is a handful of bounded numbers,
 * so the same frame number gives the same pixels in the preview, the frame check and the export.
 * It works on pixels, not on the canvas "filter" property, which browsers handle differently.
 */
(function (root) {
  'use strict';

  const NEUTRAL = { brightness: 1, contrast: 1, saturation: 1, temperature: 0, vignette: 0 };
  /** Never exceeded, whatever a bundle says. */
  const BOUNDS = {
    brightness: [0.85, 1.15], contrast: [0.85, 1.2], saturation: [0.7, 1.25], temperature: [-12, 12], vignette: [0, 0.3]
  };
  const KEYS = Object.keys(NEUTRAL);

  /** A grade from untrusted data: only numbers inside the bounds are kept. */
  function clean(grade) {
    const out = { ...NEUTRAL };
    if (!grade || typeof grade !== 'object') return out;
    for (const key of KEYS) {
      const value = Number(grade[key]);
      if (Number.isFinite(value)) out[key] = Math.min(BOUNDS[key][1], Math.max(BOUNDS[key][0], value));
    }
    return out;
  }

  const isNeutral = grade => KEYS.every(key => Math.abs(grade[key] - NEUTRAL[key]) < 0.004);

  /** Linear blend of two grades, used so the atmosphere eases across a cut. */
  const mix = (a, b, k) => Object.fromEntries(KEYS.map(key => [key, a[key] + (b[key] - a[key]) * k]));

  /** One lookup table per channel, so every pixel is three array reads. */
  function table(grade, shift) {
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = ((i * grade.brightness + shift) - 128) * grade.contrast + 128;
    return lut;
  }

  /**
   * Grades what is on the canvas now. Returns true if it changed anything.
   * Pixel work is skipped when the grade is neutral, so the original cartoon path is untouched.
   */
  function apply(context, grade, width, height) {
    const g = clean(grade);
    if (isNeutral(g)) return false;
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    const shot = context.getImageData(0, 0, width, height), data = shot.data;
    // Warm light adds red and removes blue; cool light does the reverse.
    const red = table(g, g.temperature * 1.4), green = table(g, g.temperature * 0.2), blue = table(g, -g.temperature * 1.4);
    const s = g.saturation;
    for (let i = 0; i < data.length; i += 4) {
      const r = red[data[i]], gr = green[data[i + 1]], b = blue[data[i + 2]];
      const grey = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
      data[i] = grey + (r - grey) * s;
      data[i + 1] = grey + (gr - grey) * s;
      data[i + 2] = grey + (b - grey) * s;
    }
    context.putImageData(shot, 0, 0);
    if (g.vignette > 0) {
      const edge = context.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.3, width / 2, height / 2, Math.hypot(width, height) / 2);
      edge.addColorStop(0, 'rgba(0,0,0,0)');
      edge.addColorStop(1, `rgba(0,0,0,${g.vignette.toFixed(3)})`);
      context.fillStyle = edge;
      context.fillRect(0, 0, width, height);
    }
    context.restore();
    return true;
  }

  root.StudioToonLook = { NEUTRAL, BOUNDS, KEYS, clean, isNeutral, mix, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudioToonLook;
})(globalThis);
