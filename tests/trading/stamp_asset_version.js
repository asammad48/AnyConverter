#!/usr/bin/env node
/* Writes the current content version (lib_asset_version.js) into the ?v= of every Trading Studio asset URL in the three pages.
 * Run after changing any file in assets/js/trading-intelligence/ or assets/css/trading-studio.css: node tests/trading/stamp_asset_version.js */
'use strict';
const fs = require('fs'), path = require('path'), L = require('./lib_asset_version.js');
const v = L.version();
L.PAGES.forEach(p => { const f = path.join(L.ROOT, p), s = fs.readFileSync(f, 'utf8'), n = s.replace(L.RE, (m, pre) => pre + v); fs.writeFileSync(f, n); console.log(p + ': ' + (s.match(L.RE) || []).length + ' asset URLs → v=' + v); });
