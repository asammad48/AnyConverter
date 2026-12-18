#!/usr/bin/env node
/* Browser journeys for /trading-studio/ (Playwright, Chromium by default; BROWSER=firefox for Firefox).
 * Needs a static server on BASE_URL (default http://127.0.0.1:8765), e.g. python3 -m http.server 8765.
 * The Coinbase journey uses a MOCKED provider response (route interception); it proves the adapter path,
 * not live access. Live provider verification is a separate manual step (see docs). */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tis-e2e-'));
const pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const OUT = process.env.EVIDENCE_DIR || path.join(__dirname, '..', '..', 'docs', 'trading', 'phase-01', 'evidence');
const FIX = path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const log = [];
function check(name, cond, detail) { (cond ? pass++ : fail++); const l = (cond ? '  ✓ ' : '  ✗ ') + name + (detail ? ' — ' + detail : ''); log.push(l); console.log(l); }

function mockCandles(granularity, nowMs) {
  const rows = []; let p = 60000; let s = granularity;
  const end = Math.floor(nowMs / (granularity * 1000)) * granularity;
  for (let i = 0; i < 300; i++) { s = (s * 1664525 + 1013904223) >>> 0; const o = p, c = o * (1 + ((s / 4294967296) - 0.49) * 0.02); rows.push([end - i * granularity, Math.min(o, c) * 0.998, Math.max(o, c) * 1.002, o, c, 10 + (s % 100)]); p = c; }
  return rows; // newest first, like the provider
}

(async () => {
  const browserType = pw[process.env.BROWSER || 'chromium'];
  const browser = await browserType.launch();
  require('./lib_enable_live.js')(browser); // the public site keeps live data off; tests switch it on in their own browser
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|fonts\.g/.test(m.text())) errors.push(m.text()); });
  await page.route(/api\.exchange\.coinbase\.com/, route => {
    const g = +new URL(route.request().url()).searchParams.get('granularity');
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(mockCandles(g, Date.now())) });
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|clarity\.ms|googlesyndication/, r => r.abort());

  // Journey 0: empty state, nothing fetched before a choice
  await page.goto(BASE + '/trading-studio/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#tis-state .tis-empty');
  check('empty state shown before any choice', await page.isVisible('text=No instrument selected'));
  check('three ad slots present', (await page.$$('.adsbygoogle')).length === 3);
  check('single h1', (await page.$$('h1')).length === 1);

  // Journey 1: live-path analysis (mocked provider)
  await page.click('#tis-watch-list button:has-text("BTC-USD")');
  await page.waitForSelector('#tis-chart-wrap:not([hidden])', { timeout: 15000 });
  await page.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 15000 });
  check('chart renders from provider adapter', await page.isVisible('#tis-canvas'));
  // Correction cycle D-21: the chip states what was measured (polled, candle age) instead of an unmeasured delay claim.
  check('freshness chip shows measured polling state', /Polled · last candle closed .* ago/.test(await page.textContent('#tis-fresh')));
  const readout = await page.textContent('#tis-readout');
  check('readout shows UTC time and exact OHLC', /UTC · O .* H .* L .* C /.test(readout), readout.slice(0, 90));
  // The forming bar is checked on the native 1h chart: the default 4h chart is aggregated from closed 1h bars, so in the first
  // hour of each 4-hour slot there is no forming 4h bar yet (by design, forming inputs never feed an aggregate).
  await page.click('#tis-tf button[data-tf="1h"]'); await page.focus('#tis-canvas'); await page.keyboard.press('End');
  check('forming bar is labelled provisional', /PROVISIONAL/.test(await page.textContent('#tis-readout')));
  await page.click('#tis-tf button[data-tf="4h"]');
  await page.focus('#tis-canvas'); await page.keyboard.press('ArrowLeft');
  check('keyboard moves chart cursor to a closed bar', /closed$/.test(await page.textContent('#tis-readout')));
  check('inspector shows regime and evidence trace', await page.isVisible('#tis-inspector-body table.tis-t'));
  await page.screenshot({ path: path.join(OUT, 'desktop-live-mocked.png') });
  for (const tf of ['4h', '1d', '1w']) { await page.click('#tis-tf button[data-tf="' + tf + '"]'); }
  check('weekly horizon available from daily aggregation', /1w/.test(await page.textContent('#tis-insp-tf')));
  const thirty = await page.getAttribute('#tis-tf button[data-tf="30m"]', 'disabled');
  check('30m disabled for provider without 30m bars', thirty !== null);
  await page.click('#tis-tf button[data-tf="1h"]');
  await page.click('#tab-matrix'); await page.waitForSelector('#tis-tabpanel table');
  check('indicator matrix has 4 decision horizons', (await page.$$eval('#tis-tabpanel thead th', ths => ths.map(t => t.textContent))).filter(t => ['1h', '4h', '1d', '1w'].includes(t)).length === 4);

  await page.click('#tis-watch-list button:has-text("ETH-USD")'); await page.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl') && /Ether/.test(document.getElementById("tis-quote").textContent));
  await page.click('#tis-watch-list button:has-text("BTC-USD")'); await page.waitForFunction(() => /BTC-USD|Bitcoin/.test(document.getElementById('tis-quote').textContent));
  await page.waitForSelector('#tis-chart-wrap:not([hidden])');
  await page.selectOption('#tis-compare', 'ETH-USD');
  await page.waitForFunction(() => /ETH-USD rebased/.test(document.getElementById('tis-compare-legend').textContent));
  check('compare overlay from cached instrument, labelled with cache time', /ETH-USD rebased \(cached/.test(await page.textContent('#tis-compare-legend')));

  // Journey 2: CSV import (synthetic test fixture), backtest, risk, snapshot
  await page.click('#tis-open-import');
  await page.setInputFiles('#csv-file', FIX);
  await page.fill('#csv-symbol', 'TESTCSV'); await page.fill('#csv-venue', 'Synthetic fixture'); await page.fill('#csv-ccy', 'USD');
  await page.click('#csv-form button[type=submit]');
  await page.waitForFunction(() => /Imported \d+ bars/.test(document.getElementById('tis-notice-area').textContent), null, { timeout: 10000 });
  const note = await page.textContent('#tis-notice-area');
  check('CSV import reports bars and the kept gap', /Imported 1199 bars/.test(note) && /gap/.test(note), note.trim().slice(0, 120));
  check('imported status chip', /Imported file/.test(await page.textContent('#tis-fresh')));
  await page.click('#tab-backtest');
  for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100'], ['b-stop', '2']]) await page.fill('#' + id, v);
  await page.click('#tis-tabpanel button:has-text("Run replay")');
  await page.waitForSelector('#b-out .tis-kv', { timeout: 20000 });
  const bt = await page.textContent('#b-out');
  check('backtest runs and ledger reconciles', /Ledger reconciles/.test(bt));
  check('backtest reports benchmark and drawdown', /Benchmark/.test(bt) && /Max drawdown/.test(bt));
  await page.screenshot({ path: path.join(OUT, 'desktop-backtest-csv.png'), fullPage: false });
  await page.click('#tab-risk');
  await page.click('#tis-tabpanel button:has-text("Calculate")');
  check('risk refuses empty inputs (no advice defaults)', /required/.test(await page.textContent('#r-out')));
  for (const [id, v] of [['r-acct', '10000'], ['r-risk', '1'], ['r-entry', '100'], ['r-stop', '95'], ['r-fee', '10'], ['r-slip', '5']]) await page.fill('#' + id, v);
  await page.click('#tis-tabpanel button:has-text("Calculate")');
  check('risk sizing matches hand calculation (18 units)', /Units\s*18\.0000/.test(await page.textContent('#r-out')));
  await page.click('#tis-snapshot');
  await page.waitForFunction(() => /Snapshot saved/.test(document.getElementById('tis-notice-area').textContent));
  await page.click('#tab-data');
  await page.waitForFunction(() => /as-of/.test(document.getElementById('tis-tabpanel').textContent));
  check('snapshot listed with verified hash', /✓ [0-9a-f]{12}/.test(await page.textContent('#tis-tabpanel')));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#tis-tabpanel button:has-text("Export (JSON)")')]);
  const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  check('export contains snapshot and watchlist', exported.schema === 'tis-export-2.0' && exported.snapshots.length === 1 && exported.watchlists.length === 1);

  // Persistence: reload keeps watchlist and snapshot; restore from export after erase
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#tis-watch-list button');
  check('watchlist persists after reload', /TESTCSV/.test(await page.textContent('#tis-watch-list')));
  page.once('dialog', d => d.accept());
  await page.click('#tab-data'); await page.click('#tis-tabpanel button:has-text("Erase all local data")');
  await page.waitForFunction(() => /erased/.test(document.getElementById('tis-notice-area').textContent));
  const tmp = path.join(TMP, 'export.json'); fs.writeFileSync(tmp, JSON.stringify(exported));
  await page.setInputFiles('#tis-import-json', tmp);
  await page.waitForFunction(() => /Restored \d+ records/.test(document.getElementById('tis-notice-area').textContent));
  check('restore from export brings back the watchlist', /TESTCSV/.test(await page.textContent('#tis-watch-list')));

  // Journey 3: time machine, matrix drill-down, notes, events, journal and autopsy, walk-forward and trial log, risk extras
  await page.click('#tis-watch-list button:has-text("TESTCSV")').catch(() => {});
  if (!(await page.isVisible('#tis-chart-wrap'))) {
    await page.click('#tis-open-import'); await page.setInputFiles('#csv-file', FIX); await page.fill('#csv-symbol', 'TESTCSV'); await page.fill('#csv-ccy', 'USD'); await page.selectOption('#csv-ac', 'equity');
    await page.click('#csv-form button[type=submit]'); await page.waitForFunction(() => /Imported \d+ bars/.test(document.getElementById('tis-notice-area').textContent));
  }
  await page.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
  await page.click('#tab-matrix'); await page.click('#tis-tabpanel .tis-cellbtn >> nth=0');
  check('matrix cell drill-down shows formula and source bar', /Formula[\s\S]*Source bar closed/.test(await page.textContent('#tis-drill')));
  await page.focus('#tis-canvas'); await page.keyboard.press('ArrowLeft');
  await page.fill('#tis-note-text', 'Fixture note'); await page.click('#tis-note-form button');
  await page.waitForFunction(() => /Fixture note/.test(document.getElementById('tis-notes').textContent));
  check('note attached to the selected bar and shown in the readout', /Note: Fixture note/.test(await page.textContent('#tis-readout')));
  await page.click('#tab-events'); await page.setInputFiles('#e-file', path.join(__dirname, 'fixtures', 'events_testcsv.csv'));
  await page.waitForFunction(() => /Imported 5 event/.test(document.getElementById('tis-notice-area').textContent));
  const evText = await page.textContent('#tis-tabpanel');
  check('events: unknown availability listed separately', /Availability unknown[\s\S]*Undated synthetic rumour/.test(evText));
  check('events: latest vintage only (revision replaces initial)', /value 0\.30 % \(revision 1\)/.test(evText) && /1 older data vintage/.test(evText));
  check('events: fundamentals applied to equity instrument', /Synthetic revenue|revenue/i.test(evText));
  check('events: feed HTML shown as text', await page.$('#tis-tabpanel b:has-text("not html")') === null);
  await page.click('#tab-time');
  await page.fill('#tm-at', '2026-06-22T12:00'); await page.dispatchEvent('#tm-at', 'change');
  await page.waitForFunction(() => /re-checked|Nothing to verify/.test(document.getElementById('tm-out').textContent));
  // Correction cycle D-01/D-02: imported bars have no stated availability, so strict mode (default) uses none of them.
  check('time machine (strict): imported bars with unknown availability are excluded', /No bar had a known availability time/.test(await page.textContent('#tm-out')));
  // Correction cycle 2 QA2-05: with nothing usable, no "verified" claim is made.
  check('time machine (strict): no verification claim when nothing could be checked', /Nothing to verify/.test(await page.textContent('#tm-out')) && !/✓ Independently re-checked/.test(await page.textContent('#tm-out')));
  await page.selectOption('#tm-mode', 'assumed');
  await page.waitForFunction(() => /Assumption mode/.test(document.getElementById('tm-out').textContent));
  const tmText = await page.textContent('#tm-out');
  check('time machine (assumption): no item dated after the as-of moment, assumption stated', /✓ Independently re-checked: every bar used had closed/.test(tmText) && /Assumption mode: \d+ bar/.test(tmText));
  check('time machine: CPI shows initial value, revision excluded', /Events published later \(excluded\)\s*1/.test(tmText) || /value 0\.20 %/.test(tmText));
  await page.click('#tm-out button:has-text("Show this moment on the chart")');
  check('time machine: chart rewinds to the as-of moment', /2026-06-22 1[01]:00 UTC/.test(await page.textContent('#tis-readout')));
  await page.click('#tis-tm-back');
  await page.click('#tab-journal'); await page.fill('#j-cash-USD', '5000'); await page.dispatchEvent('#j-cash-USD', 'change'); await page.waitForTimeout(100);
  await page.setInputFiles('#j-file', path.join(__dirname, 'fixtures', 'fills_testcsv.csv'));
  await page.waitForFunction(() => /Imported 4 fill/.test(document.getElementById('tis-notice-area').textContent));
  const jText = await page.textContent('#tis-tabpanel');
  check('journal: realized P&L from FIFO fills (USD +25.00 before fees, 2.30 fees)', /USD\s*\+25\.00\s*2\.30/.test(jText), (jText.match(/Ledger by currency[\s\S]{0,200}/) || [''])[0]);
  check('journal: open position marked to the last closed bar', /TESTCSV\s*USD\s*3\.000000\s*99\.0000\s*[0-9.]+ \(/.test(jText));
  await page.fill('#j-stmt-USD', String(5000 - 500 - 505 + 1030 - 297 - 2.3)); await page.click('#tis-tabpanel button:has-text("Reconcile")');
  check('journal: reconciles with statement cash', /Ledger matches the statement/.test(await page.textContent('#tis-tabpanel')));
  await page.setInputFiles('#j-file', path.join(__dirname, 'fixtures', 'fills_testcsv.csv'));
  await page.waitForFunction(() => /Imported 0 fill/.test(document.getElementById('tis-notice-area').textContent));
  check('journal: re-importing the same file adds nothing', /4 duplicate/.test(await page.textContent('#tis-notice-area')));
  await page.click('#tis-tabpanel button:has-text("Autopsy")');
  const au = await page.textContent('#j-autopsy');
  check('autopsy: entry evidence, hindsight labels and missing plan', /Known at entry/.test(au) && /hindsight/.test(au) && /Trade plan recorded/.test(au));
  check('autopsy: event after entry labelled hindsight', /hindsight\s*Synthetic headline/.test(au) || /hindsight Synthetic headline/.test(au));
  await page.click('#tab-backtest');
  for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100']]) await page.fill('#' + id, v);
  await page.click('#tis-tabpanel button:has-text("Run walk-forward")');
  await page.waitForSelector('#wf-out table', { timeout: 20000 });
  check('walk-forward folds with embargo reported', /test windows beat buy-and-hold/.test(await page.textContent('#wf-out')));
  check('trial log counts runs', /[1-9]\d* trial\(s\) recorded/.test(await page.textContent('#tis-tabpanel')));
  await page.click('#tab-risk');
  check('risk: drawdown and concentration shown', /Max drawdown/.test(await page.textContent('#tis-tabpanel')) && /Herfindahl/.test(await page.textContent('#tis-tabpanel')));
  await page.screenshot({ path: path.join(OUT, 'desktop-journal-risk.png') });

  // Negative: invalid CSV imports nothing
  await page.click('#tis-open-import');
  const bad = path.join(TMP, 'bad.csv'); fs.writeFileSync(bad, 'time,open,high,low,close\n2026-01-01T00:00:00Z,1,2,1,2\n13/14/2026,1,2,1,2\n');
  await page.setInputFiles('#csv-file', bad); await page.click('#csv-form button[type=submit]');
  await page.waitForSelector('#csv-errors .tis-note.err');
  check('invalid CSV imports nothing and names the row', /Nothing was imported.*row 3/.test(await page.textContent('#csv-errors')));
  await page.click('#csv-cancel');

  // Negative: provider failure (HTTP 429) shows a quota message, not a crash
  await page.unroute(/api\.exchange\.coinbase\.com/);
  await page.route(/api\.exchange\.coinbase\.com/, r => r.fulfill({ status: 429, body: '{}', headers: { 'access-control-allow-origin': '*' } }));
  await page.click('#tis-watch-list button:has-text("ETH-USD")');
  await page.waitForSelector('#tis-state .tis-empty[role=alert]', { timeout: 20000 });
  check('quota error state with retry', /rate limit/.test(await page.textContent('#tis-state')));
  check('no uncaught page errors', errors.length === 0, errors.join(' | '));

  // Mobile viewport
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: browserType === pw.chromium, hasTouch: true });
  const mp = await m.newPage();
  await mp.route(/api\.exchange\.coinbase\.com/, route => { const g = +new URL(route.request().url()).searchParams.get('granularity'); route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(mockCandles(g, Date.now())) }); });
  await mp.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|clarity\.ms|googlesyndication/, r => r.abort());
  await mp.goto(BASE + '/trading-studio/');
  await mp.click('#tis-watch-list button:has-text("BTC-USD")');
  await mp.waitForSelector('#tis-chart-wrap:not([hidden])');
  await mp.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('mobile: no horizontal page overflow', overflow <= 1, 'overflow ' + overflow + 'px');
  await mp.screenshot({ path: path.join(OUT, 'mobile-live-mocked.png'), fullPage: false });
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'e2e-' + (process.env.BROWSER || 'chromium') + '.log'), log.join('\n') + '\n' + pass + ' passed, ' + fail + ' failed\n');
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
