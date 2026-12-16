'use strict';

// Maps, schematic anatomy, machines, poses: library-only data, deterministic drawing, nothing a bundle can invent.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = '../../../assets/js/creative-studio/toon/';
for (const f of ['visual-kit', 'overlays', 'charts', 'geo', 'diagrams']) require(base + f + '.js');
const O = globalThis.StudioToonOverlays, D = globalThis.StudioToonDiagrams, geo = globalThis.StudioToonGeo;
const registry = JSON.parse(fs.readFileSync(path.join(__dirname, base, 'templates.json'), 'utf8'));

// The registry's libraries (what the relay lets a model name) are exactly what the browser can draw.
assert.deepEqual(registry.libraries.organs, D.LIBRARY.organs);
assert.deepEqual(registry.libraries.flows, D.LIBRARY.flows);
assert.deepEqual(registry.libraries.assemblies, D.LIBRARY.assemblies);
assert.deepEqual(registry.libraries.poses, D.LIBRARY.poses);
assert.deepEqual(registry.libraries.joints, D.LIBRARY.joints);
assert.deepEqual(registry.gazetteer.countries, geo.countries.map(c => c.name));
assert.deepEqual(registry.gazetteer.places, geo.places.map(p => p.name));

// Every type a template requires can be drawn.
for (const t of registry.templates) for (const need of t.requires) assert.ok(O.TYPES.includes(need), `${t.id} requires ${need}`);
assert.equal(registry.templates.filter(t => t.status === 'blocked').length, 0);

function recorder() {
  const log = [], state = {};
  const ctx = new Proxy({}, {
    get(_, name) {
      if (name === 'measureText') return v => ({ width: String(v).length * 14 });
      if (name === 'createLinearGradient' || name === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (name in state) return state[name];
      return (...a) => { log.push([name, ...a.map(x => (typeof x === 'number' ? Math.round(x * 100) / 100 : typeof x === 'object' ? 'o' : x))]); };
    },
    set(_, name, v) { state[name] = v; log.push(['set', name, String(v)]); return true; }
  });
  return { ctx, log };
}
const design = registry.templates[0].design;
const draw = (d, p) => { const { ctx, log } = recorder(); O.draw(ctx, { ...d, design }, [], p, 1.5, 1080, 1920); return JSON.stringify(log); };

const GOOD = [
  { type: 'map', title: 'Route', route: ['Beijing', 'Tashkent', 'Rome'], highlight: ['China'] },
  { type: 'map', view: 'world', highlight: ['Brazil'] },
  { type: 'anatomy', title: 'Heart', highlight: ['heart'], magnify: 'heart', flow: 'circulation' },
  { type: 'anatomy', highlight: ['stomach'], flow: 'digestion', lang: 'es' },
  { type: 'exploded', assembly: 'piston', highlight: ['piston'] },
  { type: 'cutaway', assembly: 'gears' },
  { type: 'pose', sequence: ['stand', 'squat'], highlight: ['knee'], lang: 'da' },
  { type: 'flow', items: [{ label: 'One' }, { label: 'Two' }] }, { type: 'cycle', items: [{ label: 'a' }, { label: 'b' }, { label: 'c' }] }, { type: 'compare', items: [{ label: 'A' }, { label: 'B' }] }
];
for (const d of GOOD) {
  assert.ok(O.usable({ ...d, design }), `usable: ${JSON.stringify(d)}`);
  assert.equal(draw(d, 0.7), draw(d, 0.7), `repeatable ${d.type}`);
  assert.notEqual(draw(d, 0.1), draw(d, 1), `${d.type} develops`);
}

// Anything outside the libraries is refused: unknown ids, places, countries, coordinates, extra assemblies.
for (const bad of [
  { type: 'map', highlight: ['Atlantis'] }, { type: 'map', route: ['Nowhere City', 'Rome'] }, { type: 'map', title: 'x' },
  { type: 'anatomy', highlight: ['spleen-of-doom'] }, { type: 'anatomy', flow: 'teleport', highlight: ['heart'] }, { type: 'anatomy', system: 'skeleton', highlight: ['heart'] },
  { type: 'exploded', assembly: 'rocket' }, { type: 'exploded', assembly: 'piston', highlight: ['warp-core'] },
  { type: 'pose', sequence: [] }, { type: 'pose', sequence: ['backflip'] }, { type: 'pose', sequence: ['stand'], highlight: ['soul'] }
]) assert.equal(O.usable({ ...bad, design }), false, JSON.stringify(bad));
// A map ignores coordinates a bundle might add: only library places are drawn.
const withCoords = { type: 'map', route: ['Rome', 'Cairo'], lat: 0, lon: 0, places: [{ name: 'Rome', lon: 99, lat: 99 }] };
assert.equal(draw(withCoords, 1), draw({ type: 'map', route: ['Rome', 'Cairo'] }, 1));

// The map data keeps its licence note and every place sits inside the world.
assert.match(geo.licence, /public domain/);
assert.ok(geo.places.every(p => Math.abs(p.lon) <= 180 && Math.abs(p.lat) <= 90));
console.log(`diagram libraries ok: ${GOOD.length} scenes drawn, ${geo.countries.length} countries, ${geo.places.length} places`);
