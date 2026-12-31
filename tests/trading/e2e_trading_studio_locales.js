#!/usr/bin/env node
/* Spanish and Danish Trade Diary pages: translated static content and translated workspace UI (Chromium).
 * Needs a static server on BASE_URL (default http://127.0.0.1:8765). Reports any English UI labels still visible. */
'use strict';
const path = require('path'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const FIX = path.join(__dirname, 'fixtures');
let pass = 0, fail = 0;
function check(n, c, d) { (c ? pass++ : fail++); console.log((c ? '  ✓ ' : '  ✗ ') + n + (d ? ' — ' + d : '')); }
const CASES = {
  es: { h1: 'Trade Diary: Análisis Técnico Cripto, Bitcoin y Backtest', tab: 'Riesgo', insp: 'Rastro de evidencia', journal: 'Posiciones abiertas', ad: 'Publicidad' },
  da: { h1: 'Trade Diary: Teknisk Analyse af Aktier og Krypto', tab: 'Risiko', insp: 'Evidensspor', journal: 'Åbne positioner', ad: 'Annonce' }
};
// English labels that must not remain on a localized page once the workspace is in use.
const ENGLISH = ['Evidence trace', 'Open positions', 'Closed trades', 'Rule checks', 'Indicator matrix', 'Run replay', 'Known at entry', 'Then vs now', 'Watchlist', 'Advertisement'];

(async () => {
  const b = await pw.chromium.launch();
  require('./lib_enable_live.js')(b); // the public site keeps live data off; tests switch it on in their own browser
  for (const lang of Object.keys(CASES)) {
    const c = CASES[lang], errors = [];
    const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
    p.on('pageerror', e => errors.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|clarity\.ms|googlesyndication|coinbase/, r => r.abort());
    await p.goto(BASE + '/' + lang + '/trade-diary/');
    await p.waitForSelector('#tis-watch-list button');
    check(lang + ': h1 translated', (await p.textContent('h1')).trim() === c.h1);
    check(lang + ': html lang and 4 hreflang links', (await p.getAttribute('html', 'lang')) === lang && (await p.$$('link[rel=alternate][hreflang]')).length === 4);
    check(lang + ': tab labels translated', (await p.textContent('#tab-risk')).trim() === c.tab);
    check(lang + ': ad label translated', (await p.textContent('.tis-ad-cap')).trim() === c.ad);
    { const ph1 = await p.getAttribute('#tis-symbol', 'placeholder'); await p.selectOption('#tis-source', 'twelvedata'); await p.waitForTimeout(150);
      const ph2 = await p.getAttribute('#tis-symbol', 'placeholder'); await p.selectOption('#tis-source', 'coinbase');
      check(lang + ': symbol placeholder translated, also after switching market', !/^Add /.test(ph1) && !/^Add /.test(ph2) && ph1 !== ph2, ph1 + ' | ' + ph2); }
    await p.click('#tis-open-import');
    await p.setInputFiles('#csv-file', path.join(FIX, 'synthetic_test_1h.csv'));
    await p.fill('#csv-symbol', 'TESTCSV');
    await p.click('#csv-form button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    await p.waitForTimeout(200);
    check(lang + ': inspector translated', (await p.textContent('#tis-inspector-body')).includes(c.insp));
    await p.click('#tab-journal');
    await p.setInputFiles('#j-file', path.join(FIX, 'fills_testcsv.csv'));
    await p.waitForTimeout(300);
    await p.click('#tis-tabpanel button.tis-btn >> text=/Autops|Obdukt/');
    await p.waitForTimeout(200);
    check(lang + ': journal translated', (await p.textContent('#tis-tabpanel')).includes(c.journal));
    const visible = await p.evaluate(() => document.getElementById('tis-app').innerText);
    const left = ENGLISH.filter(s => visible.includes(s));
    check(lang + ': no listed English labels left in the workspace', left.length === 0, left.join(', '));
    check(lang + ': numbers and UTC times untouched', /\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(visible));
    check(lang + ': no page errors', errors.length === 0, errors.join(' | '));
    await p.screenshot({ path: path.join(__dirname, '..', '..', 'docs', 'trading', 'phase-01', 'evidence', lang + '-journal.png') });
    await p.close();
  }
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
