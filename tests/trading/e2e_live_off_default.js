#!/usr/bin/env node
/* Public default: live data integrations are OFF until data rights are confirmed. Verifies that no request reaches Coinbase or
 * Twelve Data, that every entry point explains why, and that import-only research still works. Needs a static server on BASE_URL. */
'use strict';
const path = require('path'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
(async () => {
  const b = await pw[process.env.BROWSER || 'chromium'].launch(); // no lib_enable_live: the public configuration
  const p = await b.newPage(), provider = [], errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('request', r => { if (/coinbase|twelvedata/.test(r.url())) provider.push(r.url()); });
  await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
  for (const lang of ['', 'es/', 'da/']) {
    await t((lang || 'en/') + ': no live quick-picks; live watchlist entries marked off', async () => {
      await p.goto(BASE + '/' + lang + 'trading-studio/'); await p.waitForSelector('#tis-watch-list button');
      ok(!(await p.$('.tis-quickpick button')), 'no live quick-pick buttons');
      ok((await p.$$('#tis-watch-list .tis-chip.na')).length >= 2, 'BTC-USD and ETH-USD marked off');
    });
  }
  await t('opening a live instrument explains why and sends no provider request', async () => {
    await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
    ok(/switched off until the data rights are confirmed/.test(await p.textContent('#tis-state')), 'empty state');
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForTimeout(500);
    ok(/Live crypto data \(Coinbase\) is switched off/.test(await p.textContent('#tis-state')), await p.textContent('#tis-state'));
    await p.selectOption('#tis-source', 'twelvedata'); await p.fill('#tis-symbol', 'AAPL'); await p.click('#tis-add button[type=submit]'); await p.waitForTimeout(300);
    ok(/Live stock data \(Twelve Data\) is switched off/.test(await p.textContent('#tis-notice-area')), 'stock add refused');
    await p.click('#tab-data'); await p.waitForTimeout(300);
    ok((await p.$('#td-off')) && !(await p.$('#td-key')), 'no key entry while off');
    ok(/Switched off pending data-rights confirmation/.test(await p.textContent('#tis-tabpanel')), 'capability matrix says off');
    ok(provider.length === 0, 'provider requests: ' + provider.join(', '));
  });
  await t('import-only research mode works (CSV import, analysis, backtest)', async () => {
    await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv'));
    await p.fill('#csv-symbol', 'TESTCSV'); await p.fill('#csv-ccy', 'USD'); await p.click('#csv-form button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
    await p.click('#tab-backtest'); for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100']]) await p.fill('#' + id, v);
    await p.selectOption('#b-mode', 'assumed'); await p.click('#tis-tabpanel button:has-text("Run replay")');
    await p.waitForSelector('#b-out .tis-kv', { timeout: 20000 });
    ok(/Ledger reconciles/.test(await p.textContent('#b-out')), 'backtest ran');
    ok(provider.length === 0 && errs.length === 0, provider.concat(errs).join(' | '));
  });
  await b.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
