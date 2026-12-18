#!/usr/bin/env node
/* Release evidence screenshots for the limited, import-only release (public configuration: live data unavailable).
 * EN / ES / DA, desktop 1440x900 and mobile 390x844, light and dark where relevant:
 * homepage promo cards, search suggestions and a search result, Trading Studio empty state and with imported CSV data.
 * Output: docs/trading/phase-01/final/release-prep/screenshots/ (or EVIDENCE_DIR). Needs a static server on BASE_URL. */
'use strict';
const fs = require('fs'), path = require('path'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const OUT = process.env.EVIDENCE_DIR || path.join(__dirname, '..', '..', 'docs/trading/phase-01/final/release-prep/screenshots');
const L = { en: { pre: '', q: 'Gold analysis' }, es: { pre: 'es/', q: 'Análisis técnico' }, da: { pre: 'da/', q: 'Teknisk analyse' } };
const SIZES = { desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }, mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await pw.chromium.launch(), list = [];
  async function shot(p, name, opts) { const f = name + '.jpg'; await p.screenshot(Object.assign({ path: path.join(OUT, f), type: 'jpeg', quality: 70 }, opts || {})); list.push(f); }
  for (const [lang, c] of Object.entries(L)) {
    for (const [size, o] of Object.entries(SIZES)) {
      for (const theme of ['light', 'dark']) {
        const ctx = await b.newContext(Object.assign({ colorScheme: theme }, o)), p = await ctx.newPage();
        await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
        await p.addInitScript(t => { try { localStorage.setItem('theme', t); } catch (e) { /* ignore */ } }, theme);
        await p.goto(BASE + '/' + c.pre); await p.waitForSelector('.studio-promos .ts-promo');
        if (theme === 'dark') await p.evaluate(() => document.documentElement.classList.add('dark'));
        await p.waitForTimeout(250);
        await (await p.$('.dash-hero')).screenshot({ path: path.join(OUT, `${lang}-${size}-${theme}-home-promos.jpg`), type: 'jpeg', quality: 70 }); list.push(`${lang}-${size}-${theme}-home-promos.jpg`);
        if (theme === 'light') {
          await p.click('#search-btn'); await p.waitForSelector('#search-results .search-result-item'); await p.waitForTimeout(200);
          await shot(p, `${lang}-${size}-search-suggestions`);
          await p.fill('#search-input', c.q); await p.waitForTimeout(250);
          await shot(p, `${lang}-${size}-search-result`);
          await p.keyboard.press('Escape');
          await p.goto(BASE + '/' + c.pre + 'trading-studio/'); await p.waitForSelector('#tis-watch-list li'); await p.waitForTimeout(300);
          await shot(p, `${lang}-${size}-studio-empty`);
          await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv'));
          await p.fill('#csv-symbol', 'TESTCSV'); await p.fill('#csv-ccy', 'USD'); await p.click('#csv-form button[type=submit]');
          await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 }); await p.waitForTimeout(400);
          await shot(p, `${lang}-${size}-studio-imported`);
        }
        await ctx.close();
      }
    }
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(list, null, 1));
  await b.close(); console.log(list.length + ' screenshots written to ' + OUT);
})();
