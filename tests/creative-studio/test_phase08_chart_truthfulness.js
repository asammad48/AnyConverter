const assert = require('node:assert/strict');
const charts = require('../../assets/js/creative-studio/visual/chart-components');

function recordingCanvas() {
  const labels = [];
  const markers = [];
  const mask = () => {};
  const methods = {
    textAlign: 'left',
    measureText: value => ({ width: String(value).length * 8 }),
    fillText(text, x, y) { labels.push({ text, x, y, align: this.textAlign }); },
    arc(x, y, radius) { markers.push({ x, y, radius }); }
  };
  const context = new Proxy(methods, { get: (target, key) => target[key] ?? mask });
  return { context, labels, markers };
}

const palette = { ink: '#f8fafc', muted: '#aabbcc', accent: '#3a85aa', background: '#111827' };
const bar = {
  version: 1, type: 'bar', title: 'Net quantities', categories: ['A', 'B', 'C'],
  series: [
    { id: 'first', label: 'First', values: [0, -1, 20], pattern: 'solid' },
    { id: 'second', label: 'Second', values: [null, null, null], pattern: 'horizontal' }
  ],
  units: 'Units', range: { min: -10, max: 20 },
  source: { label: 'Illustrative dataset', classification: 'illustrative' }
};
const barCanvas = recordingCanvas();
const barGeometry = charts.paint(barCanvas.context, bar, { x: 0, y: 0, width: 800, height: 400 }, 0, palette, true);
const zero = barGeometry.series[0].points[0];
assert.ok(barCanvas.markers.some(marker => marker.x === zero.x && marker.y === zero.y && marker.radius > 0), 'Zero remains visible at the baseline in reduced-motion rendering');
const missingMarkers = barCanvas.labels.filter(label => label.text === '×');
assert.equal(missingMarkers.length, 3);
assert.deepEqual(missingMarkers.map(label => label.x), barGeometry.series[1].points.map(point => point.x), 'An entirely missing series retains its own category lanes');
assert.ok(missingMarkers.every((label, index) => label.x > barGeometry.series[0].points[index].x));

for (const [min, max] of [[1e12, 1e12 + .1], [-1e12 - .1, -1e12], [1e-310, 3e-310], [-2e307, 2e307], [1, 1 + Number.EPSILON]]) {
  const ticks = charts.ticks(min, max);
  assert.ok(ticks.length >= 2, 'A valid range has at least two ticks');
  assert.ok(ticks.every((value, index) => Number.isFinite(value) && value >= min && value <= max && (index === 0 || value > ticks[index - 1])));
}
assert.deepEqual(charts.ticks(-.3, .3), [-.2, 0, .2]);
const line = {
  ...bar, type: 'line', axisType: 'numeric', categories: [1, 2, 10],
  series: [{ id: 'large', label: 'Large values', values: [1e12, 1e12 + .04, 1e12 + .1] }],
  range: { min: 1e12, max: 1e12 + .1 }
};
const narrow = recordingCanvas();
const lineGeometry = charts.paint(narrow.context, line, { x: 0, y: 0, width: 420, height: 720 }, 1, palette, false, 'da');
const axisLabels = narrow.labels.filter(label => label.align === 'right' && label.x < lineGeometry.plot.x);
assert.equal(new Set(axisLabels.map(label => label.text)).size, lineGeometry.ticks.length);
assert.ok(narrow.labels.some(label => label.text === 'Akseforskydning 1000000000000'));

const long = { ...bar, categories: ['First category '.repeat(3), 'Second category', 'Last category '.repeat(3)] };
const portrait = recordingCanvas();
const portraitGeometry = charts.paint(portrait.context, long, { x: 0, y: 0, width: 320, height: 568 }, 1, palette);
const categoryLabels = portrait.labels.filter(label => label.align === 'center' && label.y > portraitGeometry.plot.y + portraitGeometry.plot.height);
assert.ok(categoryLabels.some(label => label.text.startsWith('First category')));
assert.ok(categoryLabels.some(label => label.text.startsWith('Last category')));
assert.ok(categoryLabels.every(({ text, x }, index) => {
  const half = portrait.context.measureText(text).width/2;
  const previous = categoryLabels[index - 1];
  return x - half >= 0 && x + half <= 320 &&
    (!previous || x - half > previous.x + portrait.context.measureText(previous.text).width/2);
}));
console.log('Phase 08 chart truthfulness: bounded distinct ticks, disclosed offsets, zero/missing markers and portrait category labels passed');
