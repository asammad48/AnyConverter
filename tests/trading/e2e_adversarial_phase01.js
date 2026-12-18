#!/usr/bin/env node
/* Phase 01 independent-QA correction cycle: adversarial browser scenarios (Chromium; BROWSER=firefox where installed).
 * Needs a static server on BASE_URL (default http://127.0.0.1:8765). Provider responses here are MOCKED on purpose
 * (failure, delay, stale and empty cases); they prove behaviour, not live access. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const FIX = path.join(__dirname, 'fixtures');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tis-adv-'));
const OUT = process.env.EVIDENCE_DIR || path.join(__dirname, '..', '..', 'docs', 'trading', 'phase-01', 'independent-qa', 'evidence', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const results = [];
async function t(id, name, fn) {
  try { await fn(); pass++; results.push('PASS ' + id + ' ' + name); console.log('  ✓ ' + id + ' ' + name); }
  catch (e) { fail++; const m = String(e && e.message || e).split('\n')[0]; results.push('FAIL ' + id + ' ' + name + ' :: ' + m); console.log('  ✗ ' + id + ' ' + name + '\n      ' + m); }
}
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
function candles(g, endMs, seed) { const end = Math.floor(endMs / (g * 1000)) * g, rows = []; let p = 100, s = seed || g; for (let i = 0; i < 300; i++) { s = (s * 1664525 + 1013904223) >>> 0; const o = p, c = o * (1 + ((s / 4294967296) - 0.49) * 0.02); rows.push([end - i * g, Math.min(o, c) * 0.998, Math.max(o, c) * 1.002, o, c, 10]); p = c; } return rows; }
function csv(n, startMs) { let s = 9, p = 100; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; const L = ['time,open,high,low,close,volume']; for (let i = 0; i < n; i++) { const t = new Date((startMs || Date.UTC(2024, 0, 1)) + i * 36e5).toISOString().replace('.000', ''); const o = p, c = o * (1 + (r() - 0.49) * 0.02); L.push([t, o.toFixed(4), (Math.max(o, c) * 1.003).toFixed(4), (Math.min(o, c) * 0.997).toFixed(4), c.toFixed(4), 1000].join(',')); p = c; } return L.join('\n') + '\n'; }
async function setup(ctxOpts, opts) {
  opts = opts || {};
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true }, ctxOpts || {}));
  if (opts.noWorker) await ctx.addInitScript(() => { try { Object.defineProperty(window, 'Worker', { value: undefined }); } catch (e) {} });
  const p = await ctx.newPage(); const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|clarity\.ms|googlesyndication/, r => r.abort());
  await p.route(/api\.exchange\.coinbase\.com/, async r => {
    const u = new URL(r.request().url()), g = +u.searchParams.get('granularity'), prod = u.pathname.split('/')[2];
    if (opts.delay && opts.delay[prod]) await new Promise(res => setTimeout(res, opts.delay[prod]));
    if (opts.empty && opts.empty[prod]) return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' });
    const end = opts.staleHours ? Date.now() - opts.staleHours * 36e5 : Date.now();
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(candles(g, end, prod === 'ETH-USD' ? 77 : g)) });
  });
  await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
  return { ctx, p, errors };
}
async function importCsv(p, file, symbol, keep) {
  await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', file); await p.fill('#csv-symbol', symbol);
  if (keep !== undefined && await p.$('#csv-keep')) { if (keep) await p.check('#csv-keep'); else await p.uncheck('#csv-keep'); }
  await p.click('#csv-form button[type=submit]');
  await p.waitForFunction(() => /Imported \d+ bars|Nothing was imported/.test(document.getElementById('tis-notice-area').textContent + (document.getElementById('csv-errors') || {}).textContent), null, { timeout: 30000 });
}
let browser;
(async () => {
  browser = await pw[process.env.BROWSER || 'chromium'].launch();
  require('./lib_enable_live.js')(browser); // the public site keeps live data off; tests switch it on in their own browser

  await t('D-01/D-02', 'Time machine defaults to strict mode and excludes imported bars with unknown availability; assumed mode is explicit', async () => {
    const { ctx, p } = await setup();
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-time'); await p.waitForTimeout(300);
    const text = await p.textContent('#tis-tabpanel');
    ok(await p.$('#tm-mode'), 'mode selector #tm-mode');
    ok((await p.inputValue('#tm-mode')) === 'strict', 'strict by default');
    ok(/unknown availability/i.test(text) && !/treated as at close/.test(text), 'strict mode must not treat imported bars as known');
    await p.selectOption('#tm-mode', 'assumed'); await p.waitForTimeout(300);
    ok(/Assumption/i.test(await p.textContent('#tis-tabpanel')), 'assumed mode states its assumption');
    await p.screenshot({ path: path.join(OUT, 'D-01-time-machine-modes.png') }); await ctx.close();
  });
  await t('D-09', 'Journal consolidates currencies only with a sourced FX rate', async () => {
    const { ctx, p } = await setup();
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-journal');
    const f = path.join(TMP, 'fx-fills.csv'); fs.writeFileSync(f, 'time,symbol,side,qty,price,fee,id,currency\n2026-06-20T10:00:00Z,TESTCSV,buy,1,100,0,u1,USD\n2026-06-20T11:00:00Z,SAP,buy,1,50,0,e1,EUR\n');
    await p.setInputFiles('#j-file', f); await p.waitForTimeout(400);
    const txt = await p.textContent('#tis-tabpanel');
    ok(/EUR/.test(txt) && /USD/.test(txt), 'per-currency ledger shown');
    ok(await p.$('#j-base'), 'base currency selector');
    ok(/needs an? (EUR→USD|EUR to USD) rate/i.test(txt) || /missing FX rate/i.test(txt), 'missing rate stated instead of mixing currencies');
    await ctx.close();
  });
  await t('D-12', 'Restoring a backup reloads journal and events without a page reload', async () => {
    const { ctx, p } = await setup();
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-journal'); await p.setInputFiles('#j-file', path.join(FIX, 'fills_testcsv.csv')); await p.waitForTimeout(400);
    await p.click('#tab-events'); await p.setInputFiles('#e-file', path.join(FIX, 'events_testcsv.csv')); await p.waitForTimeout(400);
    await p.click('#tab-data');
    if (await p.$('#tis-export-journal')) await p.check('#tis-export-journal');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#tis-tabpanel button:has-text("Export (JSON)")')]);
    const exp = path.join(TMP, 'backup.json'); fs.copyFileSync(await dl.path(), exp);
    p.once('dialog', d => d.accept()); await p.click('#tis-tabpanel button:has-text("Erase all local data")'); await p.waitForTimeout(400);
    await p.setInputFiles('#tis-import-json', exp); await p.waitForTimeout(800);
    await p.click('#tab-journal'); ok(/x3/.test(await p.textContent('#tis-tabpanel')), 'journal fills restored in memory');
    await p.click('#tab-events'); ok(/Synthetic headline/.test(await p.textContent('#tis-tabpanel')), 'events restored in memory');
    await ctx.close();
  });
  await t('D-12b', 'Restoring a backup into an empty page loads the journal and events into the open page (isolated from D-13)', async () => {
    const a = await setup();
    await importCsv(a.p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await a.p.click('#tab-journal'); await a.p.setInputFiles('#j-file', path.join(FIX, 'fills_testcsv.csv')); await a.p.waitForTimeout(400);
    await a.p.click('#tab-events'); await a.p.setInputFiles('#e-file', path.join(FIX, 'events_testcsv.csv')); await a.p.waitForTimeout(400);
    await a.p.click('#tab-data');
    if (await a.p.$('#tis-export-journal')) await a.p.check('#tis-export-journal');
    const [dl] = await Promise.all([a.p.waitForEvent('download'), a.p.click('#tis-tabpanel button:has-text("Export (JSON)")')]);
    const exp = path.join(TMP, 'backup-b.json'); fs.copyFileSync(await dl.path(), exp);
    await a.ctx.close();
    const { ctx, p } = await setup(); // separate browser profile: nothing in memory or storage
    await p.click('#tab-data'); await p.setInputFiles('#tis-import-json', exp); await p.waitForTimeout(800);
    await p.click('#tab-journal'); ok(/x3/.test(await p.textContent('#tis-tabpanel')), 'journal fills not loaded into the open page after restore');
    await p.click('#tab-events'); ok(/Synthetic headline/.test(await p.textContent('#tis-tabpanel')), 'events not loaded into the open page after restore');
    await ctx.close();
  });
  await t('D-13', 'Erased data does not reappear from memory, pending saves or after reload', async () => {
    const { ctx, p } = await setup();
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-journal'); await p.setInputFiles('#j-file', path.join(FIX, 'fills_testcsv.csv')); await p.waitForTimeout(400);
    await p.click('#tab-events'); await p.setInputFiles('#e-file', path.join(FIX, 'events_testcsv.csv')); await p.waitForTimeout(400);
    await p.click('#tab-data'); p.once('dialog', d => d.accept()); await p.click('#tis-tabpanel button:has-text("Erase all local data")'); await p.waitForTimeout(500);
    await p.click('#tab-journal'); ok(!/x3/.test(await p.textContent('#tis-tabpanel')), 'journal still in memory after erase');
    await p.click('#tab-events'); ok(!/Synthetic headline/.test(await p.textContent('#tis-tabpanel')), 'events still in memory after erase');
    await p.reload(); await p.waitForSelector('#tis-watch-list button');
    ok(!/TESTCSV/.test(await p.textContent('#tis-watch-list')), 'watchlist entry came back after reload');
    await p.click('#tab-journal'); ok(!/x3/.test(await p.textContent('#tis-tabpanel')), 'journal came back after reload');
    await ctx.close();
  });
  await t('D-14', 'Imported datasets are kept on the device (with the user\'s consent) and reopen after reload', async () => {
    const { ctx, p } = await setup();
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV', true);
    await p.reload(); await p.waitForSelector('#tis-watch-list button');
    await p.click('#tis-watch-list button:has-text("TESTCSV")');
    await p.waitForSelector('#tis-chart-wrap:not([hidden])', { timeout: 8000 });
    ok(/Imported file/.test(await p.textContent('#tis-fresh')), 'reopened as an imported dataset');
    await ctx.close();
  });
  await t('D-15', 'A routine market refresh does not cancel an active backtest', async () => {
    const { ctx, p } = await setup();
    // Simulate a slow device: the worker answers backtest jobs 1.5 s late.
    await p.route(/compute-worker\.js/, async r => { const res = await r.fetch(); let body = await res.text(); body = body.replace("self.onmessage = function (ev) {", "self.onmessage = function (ev) { if (ev.data && ev.data.kind === 'backtest') { var t0 = Date.now(); while (Date.now() - t0 < 1500) {} }"); r.fulfill({ response: res, body }); });
    await p.reload(); await p.waitForSelector('#tis-watch-list button');
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    await p.click('#tab-backtest');
    for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100']]) if (await p.$('#' + id)) await p.fill('#' + id, v);
    await p.click('#tis-tabpanel button:has-text("Run replay")'); await p.waitForTimeout(200);
    await p.click('#tis-refresh');
    await p.waitForFunction(() => /Ledger reconciles|Cancelled|Failed/.test(document.getElementById('tis-tabpanel').textContent), null, { timeout: 15000 });
    ok(/Ledger reconciles/.test(await p.textContent('#tis-tabpanel')), 'backtest was cancelled by the refresh');
    await ctx.close();
  });
  await t('D-16', 'Without a Web Worker, computation is bounded: oversized jobs are refused with an explanation, not run on the main thread', async () => {
    const { ctx, p } = await setup({}, { noWorker: true });
    const f = path.join(TMP, 'huge.csv'); fs.writeFileSync(f, csv(60000));
    await importCsv(p, f, 'HUGE');
    await p.waitForTimeout(1500);
    const body = await p.textContent('#tis-app');
    ok(/background computation is unavailable/i.test(body), 'explains the main-thread limit');
    await p.click('#tab-backtest');
    for (const [id, v] of [['b-fee', '0'], ['b-slip', '0'], ['b-cap', '1000'], ['b-pct', '100']]) await p.fill('#' + id, v);
    await p.click('#tis-tabpanel button:has-text("Run replay")'); await p.waitForTimeout(800);
    ok(/too large|limit/i.test(await p.textContent('#b-out')), 'backtest refused with a limit message');
    await ctx.close();
  });
  await t('D-20', 'A slow response for a previous instrument never replaces the instrument the user selected afterwards', async () => {
    const { ctx, p } = await setup({}, { delay: { 'ETH-USD': 2500 } });
    await p.click('#tis-watch-list button:has-text("ETH-USD")'); await p.waitForTimeout(100);
    await p.click('#tis-watch-list button:has-text("BTC-USD")');
    await p.waitForFunction(() => /Bitcoin/.test(document.getElementById('tis-quote').textContent));
    await p.waitForTimeout(3500);
    ok(/Bitcoin/.test(await p.textContent('#tis-quote')), 'ETH data replaced the BTC view');
    // Second path: Time-machine, notes and comparison state must not carry over to another instrument.
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-time'); await p.waitForTimeout(300);
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => /Bitcoin/.test(document.getElementById('tis-quote').textContent));
    await p.click('#tab-time'); await p.waitForTimeout(300);
    const tm = await p.textContent('#tis-tabpanel');
    ok(!/2026-07-1|2026-07-0|2026-06-/.test(tm), 'time machine still shows the previous instrument (TESTCSV, June/July 2026)');
    await ctx.close();
  });
  await t('D-21', 'Freshness states the measured age of the data instead of a fixed "≤1 min" claim', async () => {
    const fresh = await setup();
    await fresh.p.click('#tis-watch-list button:has-text("BTC-USD")'); await fresh.p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    const fchip = await fresh.p.textContent('#tis-fresh');
    ok(!/≤1 min/.test(fchip), 'unmeasured latency claim on fresh data: ' + fchip);
    ok(/candle|polled|updated/i.test(fchip), 'fresh chip should state what was measured: ' + fchip);
    await fresh.ctx.close();
    const { ctx, p } = await setup({}, { staleHours: 5 });
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    // The scenario is 5-hour-old HOURLY data: judged on the 1h chart (the default chart timeframe is now 4h, where 5 h is not stale).
    await p.click('#tis-tf button[data-tf="1h"]');
    const chip = await p.textContent('#tis-fresh');
    ok(!/≤1 min/.test(chip), 'misleading chip: ' + chip);
    ok(/Stale|behind/i.test(chip), 'states the data is stale or how far behind: ' + chip);
    await ctx.close();
  });
  await t('D-22', 'Empty provider responses and a one-bar file are handled without errors on every tab', async () => {
    const { ctx, p, errors } = await setup({}, { empty: { 'ETH-USD': true } });
    await p.click('#tis-watch-list button:has-text("ETH-USD")');
    await p.waitForFunction(() => /no data|No data/i.test(document.getElementById('tis-state').textContent), null, { timeout: 15000 });
    const f = path.join(TMP, 'one.csv'); fs.writeFileSync(f, 'time,open,high,low,close\n2026-01-05T00:00:00Z,1,2,1,2\n');
    await importCsv(p, f, 'ONE');
    for (const tab of ['matrix', 'time', 'events', 'journal', 'risk', 'backtest', 'data']) { await p.click('#tab-' + tab); await p.waitForTimeout(150); }
    ok(errors.length === 0, errors.join(' | '));
    await ctx.close();
  });
  await t('D-23', 'Visual rule builder: add, change and remove entry/exit conditions from the whitelisted indicators', async () => {
    const { ctx, p } = await setup();
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-backtest');
    ok(await p.$('#rb-entry .rb-add'), 'entry "Add condition" button');
    const before = (await p.$$('#rb-entry .rb-cond')).length;
    await p.click('#rb-entry .rb-add'); ok((await p.$$('#rb-entry .rb-cond')).length === before + 1, 'condition added');
    const last = (await p.$$('#rb-entry .rb-cond')).pop();
    const leftSel = await last.$('select.rb-left-kind'); await leftSel.selectOption('ind');
    const indSel = await last.$('select.rb-left-ind'); await indSel.selectOption('rsi');
    await (await last.$('select.rb-op')).selectOption('>');
    await (await last.$('select.rb-right-kind')).selectOption('const'); await (await last.$('input.rb-right-const')).fill('55');
    ok(/"ind":"rsi"/.test(await p.textContent('#rb-preview')), 'rule preview shows the new condition');
    await (await last.$('.rb-remove')).click(); ok((await p.$$('#rb-entry .rb-cond')).length === before, 'condition removed');
    await p.screenshot({ path: path.join(OUT, 'D-23-rule-builder.png') });
    await ctx.close();
  });
  await t('D-26', 'Macro data: an ALFRED vintage download imports with release-day availability; a plain FRED file stays availability-unknown', async () => {
    const { ctx, p, errors } = await setup();
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    const f = path.join(TMP, 'CPIAUCSL.csv'); fs.writeFileSync(f, 'observation_date,CPIAUCSL_20230112,CPIAUCSL_20230214\n2022-12-01,298.8,298.9\n2023-01-01,.,299.2\n');
    await p.click('#tab-events'); await p.setInputFiles('#e-file', f); await p.waitForTimeout(500);
    ok(/Imported 3 event/.test(await p.textContent('#tis-notice-area')), 'ALFRED vintages imported as three economic releases');
    const tx = await p.textContent('#tis-tabpanel');
    ok(/available 2023-02-15 04:59/.test(tx) && /1 older data vintage/.test(tx), 'as of now the latest vintage is used (available at the end of its release day, New York) and the earlier one is counted as replaced');
    const g = path.join(TMP, 'UNRATE.csv'); fs.writeFileSync(g, 'DATE,UNRATE\n2024-01-01,3.7\n');
    await p.setInputFiles('#e-file', g); await p.waitForTimeout(500);
    ok(/Availability unknown[\s\S]*UNRATE/.test(await p.textContent('#tis-tabpanel')), 'plain FRED values listed as availability unknown');
    ok(errors.length === 0, errors.join(' | '));
    await ctx.close();
  });
  await t('D-27', 'Risk: FX conversion needs a sourced rate; contract multiplier validated; exposure shown per currency', async () => {
    const { ctx, p, errors } = await setup();
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-journal'); await p.fill('#j-ccy', 'USD'); await p.setInputFiles('#j-file', path.join(FIX, 'fills_testcsv.csv')); await p.waitForTimeout(400);
    await p.click('#tab-risk');
    ok(await p.$('#r-fx-amt') && await p.$('#r-mult'), 'FX converter and multiplier inputs');
    await p.fill('#r-fx-amt', '100'); await p.fill('#r-fx-pair', 'EUR/USD'); await p.fill('#r-fx-rate', '1.1');
    await p.click('#tis-tabpanel button:has-text("Convert")');
    ok(/source/i.test(await p.textContent('#r-fx-out')), 'conversion without a rate source is refused');
    await p.fill('#r-fx-src', 'ECB reference rate'); await p.fill('#r-fx-at', '2026-06-01T14:00'); await p.click('#tis-tabpanel button:has-text("Convert")');
    ok(/110\.0000 USD[\s\S]*ECB reference rate/.test(await p.textContent('#r-fx-out')), 'converted amount shown with its rate source');
    for (const [id, v] of [['r-acct', '10000'], ['r-risk', '1'], ['r-entry', '100'], ['r-stop', '95'], ['r-mult', '0']]) await p.fill('#' + id, v);
    await p.click('#tis-tabpanel button:has-text("Calculate")');
    ok(/multiplier/i.test(await p.textContent('#r-out')), 'multiplier 0 refused, not silently replaced');
    // Cycle 2 (QA2-24): exposure at acquisition cost and at market are separate rows; the open fixture position is 3 @ 99 = 297.00 at cost.
    ok(/Currency USD[\s\S]*At acquisition cost\s*297\.00/.test(await p.textContent('#tis-tabpanel')), 'exposure per currency at cost');
    ok(errors.length === 0, errors.join(' | '));
    await ctx.close();
  });
  await t('D-24', 'Configurable history depth with a stated resource budget', async () => {
    const { ctx, p } = await setup();
    ok(await p.$('#tis-history'), 'history depth control');
    const opts = await p.$$eval('#tis-history option', o => o.map(x => x.value));
    ok(opts.length >= 3, 'several depths');
    await p.selectOption('#tis-history', opts[opts.length - 1]);
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    await p.click('#tab-data'); ok(/budget|limit/i.test(await p.textContent('#tis-tabpanel')), 'budget shown in Data tab');
    await ctx.close();
  });

  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (process.env.ADV_LOG) fs.writeFileSync(process.env.ADV_LOG, results.join('\n') + '\n' + pass + ' passed, ' + fail + ' failed\n');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
