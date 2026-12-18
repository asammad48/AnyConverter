#!/usr/bin/env node
/* Phase 00 design handoff: captures the CURRENT Trading Studio screens and application states (public default: live data off), and
 * extracts the design tokens (CSS custom properties) the workspace uses. Output: docs/trading/phase-01/final/design-handoff/.
 * Needs a static server on BASE_URL. Live-state screenshots use simulated provider responses and are labelled so. */
'use strict';
const path = require('path'), fs = require('fs'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'docs', 'trading', 'phase-01', 'final', 'design-handoff');
fs.mkdirSync(path.join(OUT, 'states'), { recursive: true });
const FIX = path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv');
const shots = [];
async function shot(p, name, note) { const f = 'states/' + name + '.jpg'; await p.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 70 }); shots.push({ file: f, state: name, note }); }
function candles(g) { const end = Math.floor(Date.now() / 1000 / g) * g, rows = []; let p = 100; for (let i = 0; i < 300; i++) { const o = p, c = o * (1 + Math.sin(i) * 0.004); rows.push([end - i * g, Math.min(o, c) * 0.998, Math.max(o, c) * 1.002, o, c, 10]); p = c; } return rows; }
(async () => {
  const b = await pw.chromium.launch();
  for (const [lang, theme] of [['en', 'light'], ['en', 'dark'], ['es', 'light'], ['da', 'light']]) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: theme }), p = await ctx.newPage(), pre = lang === 'en' ? '' : lang + '/';
    await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
    await p.goto(BASE + '/' + pre + 'trading-studio/'); await p.waitForSelector('#tis-watch-list button');
    const tag = lang + '-' + theme;
    await shot(p, tag + '-01-empty-live-off', 'Empty workspace; live data switched off by default');
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForTimeout(300); await shot(p, tag + '-02-live-off-unavailable', 'Unavailable: live source switched off');
    await p.click('#tis-open-import'); await p.waitForTimeout(200); await shot(p, tag + '-03-import-dialog', 'CSV import dialog');
    await p.setInputFiles('#csv-file', FIX); await p.fill('#csv-symbol', 'TESTCSV'); await p.fill('#csv-ccy', 'USD'); await p.click('#csv-form button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
    await shot(p, tag + '-04-ready-imported', 'Ready: imported data, partial (one gap kept as missing)');
    for (const tab of ['matrix', 'time', 'events', 'journal', 'risk', 'backtest', 'data']) { await p.click('#tab-' + tab); await p.waitForTimeout(300); await p.evaluate(() => document.getElementById('tis-tabpanel').scrollIntoView()); await shot(p, tag + '-tab-' + tab, 'Tab: ' + tab); }
    if (lang === 'en' && theme === 'light') {
      await p.click('#tab-backtest'); for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100']]) await p.fill('#' + id, v);
      await p.click('#tis-tabpanel button:has-text("Run replay")'); await p.waitForSelector('#b-out .tis-kv', { timeout: 20000 }); await p.evaluate(() => document.getElementById('b-out').scrollIntoView()); await shot(p, 'en-light-05-backtest-strict-no-decision', 'Partial: strict replay has nothing it could have known');
      await p.click('#tis-tabpanel button:has-text("Cancel")').catch(() => {});
      await p.click('#tab-data'); await p.setInputFiles('#tis-import-json', path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv')); await p.waitForTimeout(500); await shot(p, 'en-light-06-restore-failed', 'Failed: restore rejected, nothing changed');
    }
    await ctx.close();
  }
  // States that need a live source: simulated provider (labelled), in the test browser only.
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }); await ctx.addInitScript(() => { window.TIS_ENABLE_LIVE_FOR_TESTS = true; });
  const p = await ctx.newPage(); await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
  let mode = 'ok';
  await p.route(/api\.exchange\.coinbase\.com/, r => mode === 'ok' ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(candles(+new URL(r.request().url()).searchParams.get('granularity'))) })
    : mode === 'quota' ? r.fulfill({ status: 429, body: '{}', headers: { 'access-control-allow-origin': '*' } }) : new Promise(() => {}));
  await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
  mode = 'hang'; await p.click('#tis-watch-list button:has-text("ETH-USD")'); await p.waitForTimeout(600); await shot(p, 'sim-07-loading', 'Loading (simulated provider)');
  mode = 'ok'; await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 }); await shot(p, 'sim-08-ready-live', 'Ready: live polled data (simulated provider)');
  await ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(300); await shot(p, 'sim-09-offline-stale', 'Offline: earlier data shown, marked'); await ctx.setOffline(false);
  mode = 'quota'; await p.click('#tis-refresh'); await p.waitForTimeout(8000); await shot(p, 'sim-10-failed-quota-cached', 'Failed refresh: rate limit, cached data kept');
  await ctx.close(); await b.close();
  // Design tokens: CSS custom properties defined by the site and the workspace stylesheets.
  const tokens = {};
  for (const f of ['assets/css/style.css', 'assets/css/trading-studio.css']) {
    const css = fs.readFileSync(path.join(ROOT, f), 'utf8'); let m; const re = /(--[a-z0-9-]+)\s*:\s*([^;}{]+)[;}]/gi;
    while ((m = re.exec(css))) { const k = m[1]; if (!tokens[k]) tokens[k] = { value: m[2].trim(), file: f }; }
  }
  fs.writeFileSync(path.join(OUT, 'design-tokens.json'), JSON.stringify(tokens, null, 1));
  fs.writeFileSync(path.join(OUT, 'states.json'), JSON.stringify(shots, null, 1));
  console.log(shots.length + ' screenshots, ' + Object.keys(tokens).length + ' tokens');
})();
