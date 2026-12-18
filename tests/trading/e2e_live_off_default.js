#!/usr/bin/env node
/* ROLLBACK configuration: live data switched OFF (LIVE_DATA_ENABLED false). The public site ships with live data ON (owner
 * decision 2026-12-18); this suite keeps the off switch verified so it can be used at any time. The off copy of providers.js is
 * served inside this test browser only (lib_enable_live.routeOff). Verifies that, when off:
 *  - no live source is offered (no market picker options, no add-instrument form, empty default watchlist, no quick-picks);
 *  - nothing a visitor can do in the page turns them on: console globals, mutating the exported switch, URL parameters,
 *    stored settings, and restoring a backup that contains live watchlist entries;
 *  - no request ever reaches Coinbase or Twelve Data;
 *  - import-only research (CSV import, analysis, backtest) works.
 * Needs a static server on BASE_URL. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
(async () => {
  const b = await pw[process.env.BROWSER || 'chromium'].launch();
  const ctx = await require('./lib_enable_live.js').routeOff(await b.newContext({ acceptDownloads: true })), p = await ctx.newPage(), provider = [], errs = [];
  p.on('pageerror', e => errs.push(e.message));
  ctx.on('request', r => { if (/^https?:\/\/([^/]*\.)?(coinbase\.com|twelvedata\.com)\//.test(r.url())) provider.push(r.url()); });
  await ctx.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
  for (const lang of ['', 'es/', 'da/']) {
    await t((lang || 'en/') + ': no live source offered (picker, add form, default watchlist, quick-picks)', async () => {
      await p.goto(BASE + '/' + lang + 'trading-studio/'); await p.waitForSelector('#tis-watch-list li');
      ok(!(await p.$('#tis-add')) && !(await p.$('#tis-source')), 'add-instrument form removed');
      ok(!(await p.$('#tis-watch-list button')), 'default watchlist has no live entries');
      ok(!(await p.$('.tis-quickpick button')), 'no live quick-pick buttons');
      ok(await p.$('#tis-open-import'), 'Import CSV still offered');
      ok(!(await p.isVisible('#tis-refresh')) && !(await p.isVisible('#tis-history')), 'live-only Refresh and history controls hidden');
      const st = await p.textContent('#tis-state');
      ok(lang === '' ? /switched off/.test(st) : !/switched off|Live market data/.test(st), 'empty state translated: ' + st);
    });
  }
  await t('empty state and Data tab explain that live data is off; no key entry', async () => {
    await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list li');
    ok(/switched off until the data rights are confirmed/.test(await p.textContent('#tis-state')), 'empty state');
    await p.click('#tab-data'); await p.waitForTimeout(300);
    ok((await p.$('#td-off')) && !(await p.$('#td-key')), 'no key entry while off');
    ok(/Switched off pending data-rights confirmation/.test(await p.textContent('#tis-tabpanel')), 'capability matrix says off');
  });
  await t('console tampering cannot switch live data on (old flag, mutating the switch, calling adapters)', async () => {
    const r = await p.evaluate(async () => {
      window.TIS_ENABLE_LIVE_FOR_TESTS = true;
      const P = window.TIS.providers;
      try { P.LIVE_DATA_ENABLED.coinbase = true; P.LIVE_DATA_ENABLED.twelvedata = true; } catch (e) { /* frozen */ }
      const codes = [];
      for (const call of [() => P.coinbaseCandles('BTC-USD', '1h', 1, {}), () => P.twelveDataCandles('AAPL', '1h', { apiKey: 'x' }), () => P.twelveDataUsage({ apiKey: 'x' })]) {
        try { await call(); codes.push('resolved'); } catch (e) { codes.push(e.code); }
      }
      return { frozen: Object.isFrozen(P.LIVE_DATA_ENABLED), cb: P.liveEnabled('coinbase'), td: P.liveEnabled('twelvedata'), codes };
    });
    ok(r.frozen && !r.cb && !r.td, JSON.stringify(r));
    ok(r.codes.every(c => c === 'disabled'), 'adapters refused: ' + r.codes.join(','));
  });
  await t('URL parameters and stored settings cannot switch live data on', async () => {
    await p.evaluate(() => { try { localStorage.setItem('TIS_ENABLE_LIVE_FOR_TESTS', 'true'); localStorage.setItem('tis-live', 'on'); } catch (e) { /* ignore */ } });
    await p.goto(BASE + '/trading-studio/?live=1&source=coinbase&symbol=BTC-USD#live'); await p.waitForSelector('#tis-watch-list li');
    ok(!(await p.$('#tis-source')) && !(await p.$('#tis-watch-list button')), 'still nothing live offered');
    ok(!(await p.evaluate(() => window.TIS.providers.liveEnabled('coinbase') || window.TIS.providers.liveEnabled('twelvedata'))), 'still off');
  });
  await t('import-only research mode works (CSV import, analysis, backtest)', async () => {
    await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv'));
    await p.fill('#csv-symbol', 'TESTCSV'); await p.fill('#csv-ccy', 'USD'); await p.click('#csv-form button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
    await p.click('#tab-backtest'); for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100']]) await p.fill('#' + id, v);
    await p.selectOption('#b-mode', 'assumed'); await p.click('#tis-tabpanel button:has-text("Run replay")');
    await p.waitForSelector('#b-out .tis-kv', { timeout: 20000 });
    ok(/Ledger reconciles/.test(await p.textContent('#b-out')), 'backtest ran');
  });
  await t('restoring a backup that contains live watchlist entries does not reactivate them', async () => {
    await p.click('#tab-data');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#tis-tabpanel button:has-text("Export (JSON)")')]);
    const exp = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    const wl = exp.watchlists && exp.watchlists[0]; ok(wl && Array.isArray(wl.value), 'export has a watchlist');
    wl.value.push({ id: 'BTC-USD', source: 'coinbase', name: 'Bitcoin / US Dollar' }, { id: 'AAPL', source: 'twelvedata', name: 'AAPL', assetClass: 'equity' });
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tis-off-')), 'backup.json'); fs.writeFileSync(tmp, JSON.stringify(exp));
    await p.setInputFiles('#tis-import-json', tmp);
    await p.waitForFunction(() => /Restored \d+ records/.test(document.getElementById('tis-notice-area').textContent), null, { timeout: 15000 });
    ok((await p.$$('#tis-watch-list .tis-chip.na')).length === 2, 'both restored live entries marked off');
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForTimeout(500);
    ok(/Live crypto data \(Coinbase\) is switched off/.test(await p.textContent('#tis-state')), 'crypto refused');
    await p.click('#tis-watch-list button:has-text("AAPL")'); await p.waitForTimeout(500);
    ok(/Live stock data \(Twelve Data\) is switched off/.test(await p.textContent('#tis-state')), 'stock refused');
  });
  await t('no request ever reached Coinbase or Twelve Data; no page errors', async () => {
    ok(provider.length === 0, 'provider requests: ' + provider.join(', '));
    ok(errs.length === 0, errs.join(' | '));
  });
  await b.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
