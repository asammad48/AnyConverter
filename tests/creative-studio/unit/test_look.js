'use strict';

// The colour grade of a picture: bounded, deterministic, and absent when neutral.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Look = require('../../../assets/js/creative-studio/toon/look.js');
const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../assets/js/creative-studio/toon/templates.json'), 'utf8'));

// The browser's hard bounds are the relay registry's bounds.
assert.deepEqual(Look.BOUNDS, registry.gradeBounds);

// Untrusted values are clamped or ignored.
assert.deepEqual(Look.clean(null), Look.NEUTRAL);
assert.equal(Look.clean({ brightness: 9 }).brightness, 1.15);
assert.equal(Look.clean({ saturation: -3 }).saturation, 0.7);
assert.equal(Look.clean({ temperature: 'hot' }).temperature, 0);
assert.equal(Look.clean({ vignette: 5 }).vignette, 0.3);
assert.equal(Look.isNeutral(Look.clean({ brightness: 1.001 })), true);

/** A canvas context that holds pixels in an array, enough for the grade. */
function fake(pixels) {
  const log = [];
  const data = Uint8ClampedArray.from(pixels);
  return {
    log, data,
    save() {}, restore() {}, setTransform() {},
    getImageData: () => ({ data }), putImageData: () => log.push('put'),
    createRadialGradient: () => ({ addColorStop() {} }), fillRect: () => log.push('fill'), set fillStyle(v) {}
  };
}
const flat = [120, 120, 120, 255, 200, 40, 40, 255];

const neutral = fake(flat);
assert.equal(Look.apply(neutral, Look.NEUTRAL, 2, 1), false);
assert.deepEqual([...neutral.data], flat, 'a neutral grade leaves every pixel alone');

const bright = fake(flat);
assert.equal(Look.apply(bright, { brightness: 1.1 }, 2, 1), true);
assert.ok(bright.data[0] > 120, 'brighter');

const dark = fake(flat);
Look.apply(dark, { brightness: 0.9 }, 2, 1);
assert.ok(dark.data[0] < 120, 'darker');

const grey = fake(flat);
Look.apply(grey, { saturation: 0.7 }, 2, 1);
assert.ok(grey.data[4] < 200 && grey.data[5] > 40, 'less colour pulls channels together');
assert.equal(grey.data[0], 120, 'a grey pixel stays grey');

const warm = fake(flat), cool = fake(flat);
Look.apply(warm, { temperature: 10 }, 2, 1);
Look.apply(cool, { temperature: -10 }, 2, 1);
assert.ok(warm.data[0] > warm.data[2] && cool.data[2] > cool.data[0], 'warm adds red, cool adds blue');

// The same grade on the same pixels gives the same result, as the preview and the export need.
const a = fake(flat), b = fake(flat);
const grade = { brightness: 0.95, contrast: 1.05, saturation: 0.9, temperature: 4, vignette: 0.1 };
Look.apply(a, grade, 2, 1);
Look.apply(b, grade, 2, 1);
assert.deepEqual([...a.data], [...b.data]);
assert.ok(a.log.includes('fill'), 'vignette drawn');

// Easing between two lines moves each channel monotonically and never overshoots.
const from = Look.clean({ brightness: 1.1, temperature: 8 }), to = Look.clean({ brightness: 0.9, temperature: -8 });
let last = from.brightness;
for (let k = 0; k <= 1; k += 0.1) {
  const m = Look.mix(from, to, k);
  assert.ok(m.brightness <= last + 1e-9 && m.brightness >= to.brightness - 1e-9);
  last = m.brightness;
}
console.log('look grade tests passed');

// Figures follow the language: decimal comma and symbol after the number in Spanish and Danish.
{
  const K = require('../../../assets/js/creative-studio/toon/visual-kit.js');
  K.setLanguage('en'); assert.equal(K.number(1610.51, 2, { currency: 'USD' }), '$1,610.51');
  K.setLanguage('es'); assert.match(K.number(1610.51, 2, { currency: 'EUR' }), /^1\.610,51 €$/);
  K.setLanguage('da'); assert.match(K.number(2593.74, 2, { currency: 'DKK' }), /^2\.593,74 kr$/);
  assert.equal(K.compact(25000), '25k'); assert.equal(K.compact(2500000), '2,5M');
  K.setLanguage('xx'); assert.equal(K.number(1000, 0), '1,000');
  console.log('localised figures ok');
}
