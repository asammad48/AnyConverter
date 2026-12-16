'use strict';
// Level A (registry + primitive level only): validates all 60 templates and draws each template's
// primitives on a recording canvas. This is NOT a video export; see the evidence reports.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('../../../assets/js/creative-studio/toon/overlays.js');
const overlays = globalThis.StudioToonOverlays;
const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../assets/js/creative-studio/toon/templates.json'), 'utf8'));

const REQUIRED = ['id', 'version', 'domain', 'name', 'description', 'narrative', 'reasoning', 'writing', 'editing', 'visualDirection',
  'sdxl', 'sceneTypes', 'rendering', 'characters', 'narrationMode', 'animation', 'typography', 'palette', 'background', 'captions',
  'audio', 'validation', 'aspectRatios', 'durations', 'resources', 'status'];

assert.equal(registry.domains.length, 20);
assert.equal(registry.templates.length, 60);
assert.equal(new Set(registry.templates.map(t => t.id)).size, 60);
const signatures = new Set();
for (const domain of registry.domains) {
  const own = registry.templates.filter(t => t.domain === domain.id);
  assert.equal(own.length, 3, domain.id);
  for (const lang of ['en', 'es', 'da']) assert.ok(domain.name[lang], `${domain.id} ${lang}`);
}
for (const t of registry.templates) {
  for (const key of REQUIRED) assert.ok(t[key] !== undefined && t[key] !== '', `${t.id} lacks ${key}`);
  for (const lang of ['en', 'es', 'da']) {
    assert.ok(t.name[lang] && t.description[lang], `${t.id} ${lang}`);
  }
  assert.notEqual(t.name.es, t.name.en, `${t.id} Spanish name equals English`);
  assert.ok(t.narrative.arc.length >= 5, t.id);
  for (const type of t.sceneTypes.allowed) assert.ok(registry.scenes.includes(type), `${t.id} ${type}`);
  for (const type of t.sceneTypes.preferred) assert.ok(t.sceneTypes.allowed.includes(type), `${t.id} ${type}`);
  assert.ok(['none', 'optional', 'required'].includes(t.characters), t.id);
  assert.ok(!(t.characters === 'none' && t.sceneTypes.allowed.includes('character')), `${t.id} allows characters it forbids`);
  assert.ok(['implemented', 'blocked'].includes(t.status), `${t.id} must not claim to be verified without real runs`);
  assert.equal(t.status === 'blocked', t.blockedBy.length > 0, `${t.id} status disagrees with its missing primitives`);
  for (const need of t.requires) assert.ok(t.sceneTypes.preferred.includes(need) || t.blockedBy.includes(need), `${t.id} requires ${need} but never plans it`);
  assert.ok(t.design && /^#[0-9a-f]{6}$/i.test(t.design.bgTop) && t.look.allowedMoods.includes(t.look.defaultMood), `${t.id} visual identity`);
  for (const mood of t.look.allowedMoods) assert.ok(registry.moods[mood], `${t.id} mood ${mood}`);
  signatures.add(JSON.stringify([t.narrative.arc, t.sceneTypes.preferred, t.animation.camera]));
}
assert.equal(signatures.size, 60, 'two templates share the same arc, scenes and camera');

/** A canvas that records what is drawn, so frames can be compared without a browser. */
function recorder() {
  const log = [];
  const state = {};
  const ctx = new Proxy({}, {
    get(_, name) {
      if (name === 'measureText') return value => ({ width: String(value).length * 14 });
      if (name === 'canvas') return { width: 1080, height: 1920 };
      if (name in state) return state[name];
      return (...args) => { log.push([name, ...args.map(a => (typeof a === 'number' ? Math.round(a * 1000) / 1000 : typeof a === 'object' ? 'obj' : a))]); };
    },
    set(_, name, value) { state[name] = value; log.push(['set', name, typeof value === 'number' ? Math.round(value * 1000) / 1000 : String(value)]); return true; }
  });
  return { ctx, log };
}
const draw = (diagram, progress) => {
  const { ctx, log } = recorder();
  overlays.draw(ctx, diagram, [], progress, 1.5, 1080, 1920);
  return JSON.stringify(log);
};

const FIXTURES = {
  growth: { title: 'Balance', items: [{ label: 'Y0', value: 1000, plain: 1000 }, { label: 'Y5', value: 1610.51, plain: 1500 }] },
  counter: { title: 'Totals', items: [{ label: 'Start', value: 1000 }, { label: 'After', value: 2594 }] },
  line: { title: 'Trend', items: [{ label: '2019', value: 3 }, { label: '2020', value: 5 }, { label: '2021', value: 4 }] },
  donut: { title: 'Mix', items: [{ label: 'A', value: 50 }, { label: 'B', value: 30 }, { label: 'C', value: 20 }] },
  timeline: { title: 'Events', items: [{ label: '1440 press' }, { label: '1500 spread' }] },
  equation: { title: 'Solve', items: [{ label: '2 x 3 = 6' }, { label: '6 + 4 = 10' }] },
  flow: { title: 'Steps', items: [{ label: 'One' }, { label: 'Two' }, { label: 'Three' }] },
  cycle: { title: 'Loop', items: [{ label: 'One' }, { label: 'Two' }, { label: 'Three' }] },
  compare: { title: 'Versus', items: [{ label: 'One' }, { label: 'Two' }] }
};

let primitives = 0;
for (const t of registry.templates) {
  const kinds = t.sceneTypes.preferred.filter(kind => FIXTURES[kind]);
  for (const kind of kinds) {
    const diagram = { type: kind, ...FIXTURES[kind] };
    assert.ok(overlays.usable(diagram), `${t.id} ${kind} not usable`);
    for (const progress of [0, 0.3, 0.6, 1]) {
      assert.equal(draw(diagram, progress), draw(diagram, progress), `${t.id} ${kind} @${progress} is not repeatable`);
    }
    assert.notEqual(draw(diagram, 0.2), draw(diagram, 1), `${t.id} ${kind} does not develop over the line`);
    primitives++;
  }
}

// Untrusted input: bad shapes are refused, and legacy diagrams still pass exactly as before.
for (const bad of [
  { type: 'counter', items: [{ label: 'a', value: 'x' }, { label: 'b', value: 2 }] },
  { type: 'counter', items: [{ label: 'a', value: NaN }, { label: 'b', value: 2 }] },
  { type: 'donut', items: [{ label: 'a', value: 0 }, { label: 'b', value: 2 }] },
  { type: 'line', items: [{ label: 'a', value: 0 }, { label: 'b', value: 0 }] },
  { type: 'timeline', items: [{ label: 'a' }] },
  { type: 'equation', items: [{ label: '<script>'.repeat(20) }, { label: 'b' }] },
  { type: 'script', items: [{ label: 'a' }, { label: 'b' }] },
  { type: 'counter', items: Array.from({ length: 7 }, (_, i) => ({ label: String(i), value: i })) }
]) assert.equal(overlays.usable(bad), false, JSON.stringify(bad));
assert.ok(overlays.usable({ type: 'flow', items: [1, 2, 3, 4, 5].map(i => ({ label: `s${i}` })) }), 'legacy flow with 5 items must still be accepted');
assert.ok(overlays.usable({ type: 'growth', items: [{ label: 'a', value: 1 }, { label: 'b', value: 2 }] }));

process.stdout.write(`ok: 60 templates, 20 domains, ${primitives} template/primitive combinations drawn deterministically\n`);

// The asset library lists only reviewed assets, and every blocked template is explained by a missing asset kind.
{
  const fs = require('node:fs'), path = require('node:path');
  const library = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../assets/js/creative-studio/toon/asset-library.json'), 'utf8'));
  for (const asset of library.assets) {
    for (const key of ['id', 'kind', 'source', 'licence', 'validation', 'version', 'domains']) assert.ok(asset[key] !== undefined && asset[key] !== '', `${asset.id} lacks ${key}`);
    assert.equal(asset.commercialUse, true, `${asset.id} is not cleared for commercial use`);
    assert.ok(['validated', 'pending', 'rejected'].includes(asset.validation), asset.id);
  }
  assert.equal(new Set(library.assets.map(a => a.id)).size, library.assets.length, 'duplicate asset id');
  const explained = new Set(library.missing.flatMap(m => m.neededBy));
  for (const template of registry.templates.filter(t => t.status === 'blocked' || t.unreviewed || t.requires.includes('map'))) assert.ok(explained.has(template.id.slice(0, 3)), `${template.id} needs reviewed or licensed assets but the asset library does not say what is missing`);
  console.log(`asset library: ${library.assets.length} assets, ${library.missing.length} missing kinds explained`);
}

// WCAG 2.2 SC 1.4.3: text needs 4.5:1 (3:1 for large text). Checked for every domain's design tokens.
{
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const low = [];
  for (const t of registry.templates) {
    const d = t.design;
    for (const bg of [d.bgTop, d.bgBottom, d.surface]) {
      if (ratio(d.ink, bg) < 4.5) low.push(`${t.id} ink on ${bg}: ${ratio(d.ink, bg).toFixed(2)}`);
      if (ratio(d.muted, bg) < 3) low.push(`${t.id} muted on ${bg}: ${ratio(d.muted, bg).toFixed(2)}`);
    }
  }
  const unique = [...new Set(low.map(x => x.split(' ')[0].slice(0, 2)))];
  console.log(`contrast: ${low.length} findings in domains ${unique.join(',') || 'none'}`);
  for (const l of [...new Set(low)].slice(0, 12)) console.log('  ' + l);
  assert.equal(low.length, 0, 'text contrast below WCAG 2.2 AA');
}
