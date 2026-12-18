#!/usr/bin/env node
/* Automated accessibility scan (axe-core, WCAG 2.0/2.1/2.2 A and AA rules) of the PUBLIC release configuration:
 * Trading Studio with live data unavailable (empty state, with imported CSV data, every tab) and the homepage with both studio
 * promo cards, in EN / ES / DA, light and dark. Machine checks only: no substitute for screen-reader testing.
 * Usage: AXE_PATH=/path/to/axe-core/axe.min.js node tests/trading/a11y_public_release.js  (BASE_URL default http://127.0.0.1:8765) */
'use strict';
const fs = require('fs'), path = require('path'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
if (!process.env.AXE_PATH || !fs.existsSync(process.env.AXE_PATH)) { console.log('NOT_TESTED: set AXE_PATH to axe.min.js'); process.exit(2); }
const AXE = fs.readFileSync(process.env.AXE_PATH, 'utf8');
let pass = 0, fail = 0;
function rec(name, v) { if (v.length) { fail++; console.log('  ✗ ' + name + '\n      ' + v.map(x => x.id + ' (' + x.nodes.length + '): ' + x.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ')).join('; ')); } else { pass++; console.log('  ✓ ' + name); } }
async function axe(p, include) {
  await p.addScriptTag({ content: AXE });
  return p.evaluate(async (inc) => (await window.axe.run(inc ? { include: [[inc]] } : document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations, include);
}
(async () => {
  const b = await pw.chromium.launch();
  for (const lang of ['', 'es/', 'da/']) {
    for (const theme of ['light', 'dark']) {
      const tag = (lang || 'en/') + theme;
      const p = await b.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: theme });
      await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
      await p.goto(BASE + '/' + lang); await p.waitForSelector('.studio-promos .ts-promo');
      if (theme === 'dark') await p.evaluate(() => document.documentElement.classList.add('dark'));
      rec(tag + ': homepage studio promo cards', await axe(p, '.studio-promos'));
      await p.goto(BASE + '/' + lang + 'trading-studio/'); await p.waitForSelector('#tis-watch-list li');
      if (theme === 'dark') await p.evaluate(() => document.documentElement.classList.add('dark'));
      rec(tag + ': Trading Studio empty state (live data unavailable)', await axe(p));
      await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv'));
      await p.fill('#csv-symbol', 'TESTCSV'); await p.fill('#csv-ccy', 'USD'); await p.click('#csv-form button[type=submit]');
      await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
      const tabs = await p.$$eval('[role=tab]', a => a.map(x => x.id));
      const all = [];
      for (const id of tabs) { await p.click('#' + id); await p.waitForTimeout(250); (await axe(p)).forEach(v => all.push(Object.assign({}, v, { id: id + ':' + v.id }))); }
      rec(tag + ': Trading Studio with imported CSV, all ' + tabs.length + ' tabs', all);
      await p.close();
    }
  }
  await b.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
