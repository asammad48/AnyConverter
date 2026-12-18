#!/usr/bin/env node
/* Every Trading Studio page must load every Trading Studio asset with ?v=<current content version>. Without this, the one-year asset
 * cache (_headers /assets/*) keeps visitors on old JavaScript after a release (found 2026-12-18: new page layout + old app.js).
 * Fix a failure with: node tests/trading/stamp_asset_version.js */
'use strict';
const fs = require('fs'), path = require('path'), L = require('./lib_asset_version.js');
const v = L.version(), bad = [];
let count = 0;
L.PAGES.forEach(p => {
  const s = fs.readFileSync(path.join(L.ROOT, p), 'utf8');
  for (const m of s.matchAll(L.RE)) { count++; if (m[2] !== v) bad.push(p + ': ' + m[1] + m[2]); }
  const refs = (s.match(/\/assets\/(js\/trading-intelligence\/[^"']+|css\/trading-studio\.css[^"']*)/g) || []);
  refs.filter(r => !/\?v=/.test(r)).forEach(r => bad.push(p + ': no version on ' + r));
});
const worker = fs.readFileSync(path.join(L.ROOT, 'assets/js/trading-intelligence/core/compute-worker.js'), 'utf8');
if (!/self\.location\.search/.test(worker)) bad.push('compute-worker.js does not pass the version on to importScripts');
console.log(bad.length ? '  ✗ stale or missing asset versions (run node tests/trading/stamp_asset_version.js):\n      ' + bad.join('\n      ') : '  ✓ ' + count + ' asset URLs in 3 pages use the current content version v=' + v + '; worker inherits it');
console.log('\n' + (bad.length ? 0 : 1) + ' passed, ' + (bad.length ? 1 : 0) + ' failed'); process.exit(bad.length ? 1 : 0);
