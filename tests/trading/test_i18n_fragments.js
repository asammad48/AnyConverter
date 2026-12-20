#!/usr/bin/env node
/* Guards the ES/DA translation layer against self-feeding fragments. Fragments are applied again to already translated text (the
 * page observes its own changes), so a translation that still contains its English source grows forever and hangs the page
 * (found 2026-12-18: ' neutral' -> ' neutrales'). Identical pairs ('Regime ' -> 'Regime ') are harmless no-ops.
 * Run: node tests/trading/test_i18n_fragments.js */
'use strict';
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'i18n', 'i18n.js'), 'utf8');
const i = src.indexOf('var FRAG = ['), j = src.indexOf('];', i), frag = eval(src.slice(i + 'var FRAG = '.length, j + 1));
let bad = [];
frag.forEach(r => { for (const k of [1, 2]) if (r[k] !== r[0] && r[k].includes(r[0])) bad.push(JSON.stringify(r[0]) + ' -> ' + JSON.stringify(r[k])); });
// Applying all fragments twice must give the same text as applying them once (idempotent), for every fragment's own translation.
for (const k of [1, 2]) {
  const sorted = frag.map(r => [r[0], r[k]]).sort((a, b) => b[0].length - a[0].length);
  const apply = (t) => { let out = t; sorted.forEach(([en, tr]) => { if (en !== tr) out = out.split(en).join(tr); }); return out; };
  frag.forEach(r => { const once = apply(r[0]), twice = apply(once); if (once !== twice) bad.push((k === 1 ? 'es' : 'da') + ': ' + JSON.stringify(r[0]) + ' not stable: ' + JSON.stringify(once) + ' -> ' + JSON.stringify(twice)); });
}
// Number patterns (RX): a translation must never match its own pattern again, or the page would rewrite it forever.
const ri = src.indexOf('var RX = ['), rj = src.indexOf('];', ri), rx = eval(src.slice(ri + 'var RX = '.length, rj + 1));
const samples = ['transition; all timeframes and 9 of 11 indicator checks agree', 'Timeframes: 1h ▲ — 0 up · 4 down (all agree)', 'x — 1 up · 3 down'];
rx.forEach(r => [1, 2].forEach(k => samples.forEach(sm => { const once = sm.replace(r[0], r[k]); r[0].lastIndex = 0; if (r[0].test(once) && once !== sm) bad.push('rx ' + r[0] + ' -> ' + JSON.stringify(once) + ' still matches'); r[0].lastIndex = 0; })));
console.log(bad.length ? '  ✗ self-feeding fragments:\n      ' + bad.join('\n      ') : '  ✓ ' + frag.length + ' fragments, none feeds itself; translation is idempotent');
console.log('\n' + (bad.length ? 0 : 1) + ' passed, ' + (bad.length ? 1 : 0) + ' failed'); process.exit(bad.length ? 1 : 0);
