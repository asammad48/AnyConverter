#!/usr/bin/env node
/* Binance integration in the browser (Chromium), with Binance switched ON inside this test browser only (the public site ships it
 * OFF). Provider responses are RECORDED real Binance responses (tests/trading/fixtures/binance_recorded_20261218.json), replayed by
 * a mock that honours symbol, interval, limit and endTime, shifted by whole weeks so candle alignment is unchanged. The live stream is
 * a mock WebSocket server (Playwright routeWebSocket). This is NOT live verification: see tests/trading/live_binance_check.js.
 * Needs a static server on BASE_URL (default http://127.0.0.1:8765). */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), pw = require('playwright');
const live = require('./lib_enable_live.js');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const REC = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'binance_recorded_20261218.json'), 'utf8'));
const WEEK = 7 * 864e5, IV = { '30m': 18e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 };
// Recorded candles are moved forward in whole steps that keep their alignment: intraday intervals by whole 4 h slots (so the
// newest recorded 4h candle is the one forming NOW, whenever the suite runs), daily candles by whole weeks.
function shiftFor(iv) { const unit = iv === '1d' ? WEEK : IV['4h'], newest = REC.klines.BTCUSDT[iv === '1d' ? '1d' : '4h'].slice(-1)[0][0]; return Math.max(0, Math.floor((Date.now() - newest) / unit)) * unit; }
const SHIFT = shiftFor('4h');
function rows(sym, iv) { const sh = shiftFor(iv); return (REC.klines[sym] || {})[iv] && REC.klines[sym][iv].map(r => [r[0] + sh].concat(r.slice(1, 6), [r[6] + sh], r.slice(7))); }
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
async function setup(b, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 900 } }); await live.routeBinance(ctx);
  const p = await ctx.newPage(), log = { klines: [], other: [], real: [], ws: [] }, errs = [];
  p.on('pageerror', e => errs.push(e.message));
  ctx.on('request', r => { if (/binance/.test(r.url()) && !/^https:\/\/data-api\.binance\.vision\//.test(r.url()) && !/^wss:/.test(r.url())) log.real.push(r.url()); });
  await ctx.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
  await ctx.route(/api\.exchange\.coinbase\.com/, r => { const g = +new URL(r.request().url()).searchParams.get('granularity') || 3600, now = Math.floor(Date.now() / 1000 / g) * g, o = [];
    for (let k = 1; k <= 300; k++) { const c = 100 + Math.sin(k / 9) * 5; o.push([now - k * g, c - 1, c + 1, c - 0.3, c, 10]); }
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) }); });
  await ctx.route(/data-api\.binance\.vision/, r => {
    const u = new URL(r.request().url()), q = u.searchParams, hdr = { 'access-control-allow-origin': '*', 'x-mbx-used-weight-1m': '12', 'access-control-expose-headers': 'x-mbx-used-weight-1m, retry-after' };
    const send = (body, status, extra) => r.fulfill({ status: status || 200, contentType: 'application/json', headers: Object.assign({}, hdr, extra || {}), body: JSON.stringify(body) });
    if (opts.fail && opts.fail(u)) return opts.fail(u) === 'abort' ? r.abort('failed') : send({ code: -1, msg: 'mock' }, opts.fail(u), { 'retry-after': '2' });
    if (u.pathname === '/api/v3/klines') {
      log.klines.push({ symbol: q.get('symbol'), interval: q.get('interval'), limit: +q.get('limit'), endTime: q.get('endTime') ? +q.get('endTime') : null });
      let all = rows(q.get('symbol'), q.get('interval')); if (!all) return send({ code: -1121, msg: 'Invalid symbol.' }, 400);
      if (q.get('endTime')) all = all.filter(x => x[0] <= +q.get('endTime'));
      return send(all.slice(-(+q.get('limit') || 500)));
    }
    log.other.push(u.pathname);
    if (u.pathname === '/api/v3/exchangeInfo') { const s = q.get('symbol'); return send(s ? { symbols: REC.exchangeInfo.symbols.filter(x => x.symbol === s) } : REC.exchangeInfo); }
    if (u.pathname === '/api/v3/ticker/24hr') return send(Object.assign({}, REC.ticker24h[q.get('symbol')] || REC.ticker24h.BTCUSDT, { closeTime: Date.now() }));
    if (u.pathname === '/api/v3/depth') return send(REC.depth);
    if (u.pathname === '/api/v3/trades') return send(REC.trades.map(x => Object.assign({}, x, { time: x.time + SHIFT })));
    return send({ code: -1, msg: 'not mocked' }, 404);
  });
  await p.routeWebSocket(/data-stream\.binance\.vision/, ws => { log.ws.push({ url: ws.url(), ws }); if (opts.onWs) opts.onWs(ws, log.ws.length); });
  return { ctx, p, log, errs };
}
function klineEvent(sym, iv, openMs, close, E, closed) {
  return JSON.stringify({ e: 'kline', E: E, s: sym, k: { t: openMs, T: openMs + IV[iv] - 1, s: sym, i: iv, o: String(close - 5), c: String(close), h: String(close + 10), l: String(close - 10), v: '12.5', n: 321, x: !!closed, q: '550000.5', V: '6.1', Q: '270000.2' } });
}
async function openPair(p, id) { await p.click('#tis-watch-list button:has-text("' + id + '")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 30000 }); }
(async () => {
  const b = await pw.chromium.launch();
  await t('source selector: Binance first (preferred crypto source); default watchlist of 31 Binance USDT pairs before Coinbase; 4h is the default timeframe', async () => {
    const { ctx, p } = await setup(b);
    await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
    const opts = await p.$$eval('#tis-source option', o => o.map(x => x.value));
    ok(opts[0] === 'binance' && opts.includes('coinbase') && opts.includes('twelvedata'), opts.join(','));
    const wl = await p.$$eval('#tis-watch-list li button b', x => x.map(e => e.textContent));
    ok(wl[0] === 'BTCUSDT' && wl[1] === 'ETHUSDT' && wl.filter(x => /USDT$/.test(x)).length >= 30 && wl.includes('BTC-USD') && wl.includes('ETH-USD'), wl.length + ': ' + wl.join(','));
    ok(['SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT'].every(x => wl.includes(x)), 'popular pairs present');
    ok(await p.getAttribute('#tis-tf button[data-tf="4h"]', 'aria-pressed') === 'true', '4h default');
    ok((await p.$$('#tis-tf button')).length === 10, 'ten timeframe buttons');
    await ctx.close();
  });
  await t('pair search: list from exchangeInfo (not hard-coded); asset names searchable; USDT, USDC, USD, EUR kept as different pairs; unknown pair refused', async () => {
    const { ctx, p, log } = await setup(b);
    await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button'); await p.waitForTimeout(500);
    ok(!log.other.includes('/api/v3/exchangeInfo'), 'pair list must not be downloaded on page view');
    await p.focus('#tis-symbol');
    await p.waitForFunction(() => document.querySelectorAll('#tis-symbols option').length > 10);
    ok(log.other.includes('/api/v3/exchangeInfo'), 'exchangeInfo requested once searching starts');
    const labels = await p.$$eval('#tis-symbols option', o => o.map(x => x.value + '|' + x.label));
    ok(labels.some(x => x === 'SOLUSDT|Solana · SOL/USDT') && labels.some(x => /^DOGEUSDT\|Dogecoin/.test(x)) && labels.some(x => /^ADAUSDT\|Cardano/.test(x)), labels.slice(0, 6).join(' '));
    ok(labels.some(x => x === 'BTCUSDC|Bitcoin · BTC/USDC') && labels.some(x => x === 'BTCUSD|Bitcoin · BTC/USD') && labels.some(x => x === 'BTCEUR|Bitcoin · BTC/EUR'), 'quotes distinct');
    await p.fill('#tis-symbol', 'NOTAPAIR'); await p.click('#tis-add button[type=submit]');
    ok(/not a trading Binance spot pair/.test(await p.textContent('#tis-notice-area')), 'refused');
    await p.fill('#tis-symbol', 'BTCUSD'); await p.click('#tis-add button[type=submit]'); await p.waitForTimeout(300);
    const items = await p.$$eval('#tis-watch-list li button', x => x.map(e => e.textContent));
    ok(items.some(x => /^BTCUSDBinance · crypto · USD◐/.test(x)) && items.some(x => /BTC-USD.*Coinbase/.test(x)), 'BTC/USD on Binance and BTC-USD on Coinbase are separate entries: ' + items.join(' | '));
    await ctx.close();
  });
  let shared;
  await t('BTCUSDT loads: quote shows BTC/USDT · Binance · USDT, 24h statistics, and the newest closed 4h bar equals the recorded Binance candle exactly', async () => {
    shared = await setup(b); const { p, log } = shared;
    await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button'); await openPair(p, 'BTCUSDT');
    const q = await p.textContent('#tis-quote');
    ok(/BTC\/USDT/.test(q) && /Binance/.test(q) && /USDT/.test(q) && /24h [+-]\d/.test(await p.textContent('#tis-quote').catch(() => '') + (await p.$('#tis-bn24') ? await p.textContent('#tis-bn24') : '')), q.slice(0, 200));
    const tfs = [...new Set(log.klines.map(k => k.interval))].sort();
    ok(tfs.join(',') === ['1d', '1h', '30m', '4h'].sort().join(','), 'native intervals requested: ' + tfs);
    await p.focus('#tis-canvas'); await p.keyboard.press('End'); await p.keyboard.press('ArrowLeft');
    const ro = await p.textContent('#tis-readout'), all = rows('BTCUSDT', '4h'), rec = all[all.length - 2];
    const m = ro.match(/O ([\d,.]+) H ([\d,.]+) L ([\d,.]+) C ([\d,.]+)/), n = s => Number(s.replace(/,/g, ''));
    ok(m && Math.abs(n(m[1]) - +rec[1]) < 0.006 && Math.abs(n(m[2]) - +rec[2]) < 0.006 && Math.abs(n(m[3]) - +rec[3]) < 0.006 && Math.abs(n(m[4]) - +rec[4]) < 0.006, ro.slice(0, 120) + ' vs ' + rec.slice(1, 5).join(' '));
  });
  await t('position bias card: long/short/no-bias label, trend range, closing level that would end the trend, history marked as not a forecast', async () => {
    const { p } = shared;
    await p.waitForSelector('#tis-bias', { timeout: 15000 });
    const txt = await p.textContent('#tis-bias');
    ok(/Position bias \(indicators, not advice\)/.test(txt) && /(Long bias|Short bias|Leaning long|Leaning short|No clear bias)/.test(txt), txt.slice(0, 120));
    ok(/Trend (up|down) since \d{4}-\d{2}-\d{2}/.test(txt) && /range [\d,.]+ – [\d,.]+/.test(txt), 'trend range');
    ok(/Ends if a closed 4h bar closes (below|above) [\d,.]+/.test(txt), 'end level');
    ok(/No indicator can tell when a trend will end/.test(txt), 'honest limit stated');
    ok(!/buy signal|sell signal|guaranteed|will reach|target price/i.test(txt), 'no instructions or targets');
    // market structure (recorded BTCUSDT 4h): mixed swing structure, last break a BOS down, CHoCH level in the end levels and on the chart
    const ms = await p.textContent('#tis-struct');
    ok(/Structure: (higher highs and higher lows \(up\)|lower highs and lower lows \(down\)|mixed \([a-z ]+, [a-z ]+\)) — highs [\d,.]+ → [\d,.]+ · lows [\d,.]+ → [\d,.]+/.test(ms), ms.slice(0, 200));
    ok(/Last break: (BOS|CHoCH) (up|down) through [\d,.]+ · \d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC · bars ago: \d+/.test(ms), 'last break');
    ok(/Liquidity sweeps \(last 20 bars\): /.test(ms), 'sweeps line');
    ok(!/buy signal|sell signal|guaranteed|will reach|target price/i.test(ms), 'no instructions in structure');
  });
  await t('the inspector and bias card follow the chart timeframe (30m and 2h analysed, not replaced by a decision horizon)', async () => {
    const { p } = shared;
    for (const tf of ['30m', '2h']) {
      await p.click('#tis-tf button[data-tf="' + tf + '"]');
      await p.waitForFunction((x) => new RegExp('^' + x + ' ').test(document.getElementById('tis-insp-tf').textContent.trim()), tf, { timeout: 20000 });
      ok(await p.$('#tis-bias'), tf + ' bias card');
      ok(!/shown for context only/.test(await p.textContent('#tis-inspector-body')), tf + ' no context-only fallback');
    }
    await p.click('#tis-tf button[data-tf="4h"]');
  });
  await t('all ten timeframes available for Binance (2h, 6h, 8h, 12h, 1w, 1M aggregated; 30m, 1h, 4h, 1d native); 1M chart opens on the 1st', async () => {
    const { p } = shared;
    const dis = await p.$$eval('#tis-tf button', x => x.filter(e => e.disabled).map(e => e.getAttribute('data-tf')));
    ok(dis.length === 0, 'disabled: ' + dis.join(','));
    await p.click('#tis-tf button[data-tf="1M"]'); await p.focus('#tis-canvas'); await p.keyboard.press('End');
    ok(/\d{4}-\d{2}-01 00:00/.test(await p.textContent('#tis-readout')), await p.textContent('#tis-readout'));
    await p.click('#tis-tf button[data-tf="8h"]'); await p.focus('#tis-canvas'); await p.keyboard.press('End');
    ok(/ (00|08|16):00/.test(await p.textContent('#tis-readout')), await p.textContent('#tis-readout'));
    await p.click('#tis-tf button[data-tf="4h"]');
  });
  await t('live stream: status shown; forming candle updates the price; duplicate/out-of-order events ignored; closed candle triggers a REST refresh', async () => {
    const { p, log } = shared;
    await p.waitForFunction(() => /Live stream/.test(document.getElementById('tis-fresh').textContent), null, { timeout: 10000 });
    const w = log.ws[log.ws.length - 1]; ok(/btcusdt@kline_4h/.test(w.url), w.url);
    const last = rows('BTCUSDT', '4h').slice(-1)[0], open = last[0], E = Date.now();
    w.ws.send(klineEvent('BTCUSDT', '4h', open, 77777.5, E, false)); await p.waitForTimeout(1300);
    ok(/77,777\.5/.test(await p.textContent('#tis-quote')), 'streamed price shown: ' + (await p.textContent('#tis-quote')).slice(0, 160));
    ok(/● Live stream/.test(await p.textContent('#tis-fresh')), await p.textContent('#tis-fresh'));
    w.ws.send(klineEvent('BTCUSDT', '4h', open, 11111.5, E - 5, false)); await p.waitForTimeout(1300);
    ok(!/11,111\.5/.test(await p.textContent('#tis-quote')), 'older event must be ignored');
    const before = log.klines.length;
    w.ws.send(klineEvent('BTCUSDT', '4h', open, 77800, E + 10, true)); await p.waitForTimeout(3500);
    ok(log.klines.length > before, 'REST refresh after the streamed candle closed (' + before + ' → ' + log.klines.length + ')');
  });
  await t('stream reconnects with backoff after the server closes it; a running backtest is not interrupted by stream updates', async () => {
    const { p, log } = shared, n0 = log.ws.length;
    await p.click('#tab-backtest'); for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100']]) await p.fill('#' + id, v);
    await p.selectOption('#b-mode', 'assumed'); await p.click('#tis-tabpanel button:has-text("Run replay")');
    const w = log.ws[log.ws.length - 1]; const last = rows('BTCUSDT', '4h').slice(-1)[0];
    for (let k = 0; k < 5; k++) w.ws.send(klineEvent('BTCUSDT', '4h', last[0], 70000 + k, Date.now() + 1000 + k, false));
    await p.waitForSelector('#b-out .tis-kv', { timeout: 30000 });
    ok(/Ledger reconciles/.test(await p.textContent('#b-out')), 'backtest completed and reconciles');
    await w.ws.close();
    await p.waitForFunction(() => /reconnecting|connecting/i.test(document.getElementById('tis-fresh').textContent), null, { timeout: 8000 });
    await p.waitForFunction((n) => window.__x === undefined && true, n0);
    for (let k = 0; k < 40 && log.ws.length <= n0; k++) await p.waitForTimeout(250);
    ok(log.ws.length > n0, 'a new connection was opened');
    await p.waitForFunction(() => /● Live stream/.test(document.getElementById('tis-fresh').textContent), null, { timeout: 8000 });
  });
  await t('switching symbols: ETHUSDT replaces BTCUSDT everywhere (quote, stream subscription); no BTC values carried over', async () => {
    const { p, log } = shared;
    await openPair(p, 'ETHUSDT');
    const q = await p.textContent('#tis-quote'); ok(/ETH\/USDT/.test(q) && !/BTC/.test(q), q.slice(0, 120));
    for (let k = 0; k < 40 && !/ethusdt@kline/.test(log.ws[log.ws.length - 1].url); k++) await p.waitForTimeout(250);
    ok(/ethusdt@kline_4h/.test(log.ws[log.ws.length - 1].url), log.ws[log.ws.length - 1].url);
  });
  await t('Data tab: Binance panel (pairs, request weight, stream) and on-demand order book and recent trades', async () => {
    const { p } = shared;
    await p.click('#tab-data'); await p.waitForTimeout(300);
    const txt = await p.textContent('#tis-tabpanel');
    ok(/Binance spot \(public market data, no key\)/.test(txt) && /Request weight used this minute/.test(txt) && /Pairs available/.test(txt), 'panel');
    await p.click('#tis-tabpanel button:has-text("Load order book and recent trades")');
    await p.waitForFunction(() => /Order book \(top 10\)/.test(document.getElementById('bn-book').textContent), null, { timeout: 8000 });
    ok((await p.$$('#bn-book table')).length === 2, 'two tables');
  });
  await t('snapshot of Binance evidence verifies; normalized series export carries quote volume, trade counts and provenance', async () => {
    const { p } = shared;
    await p.click('#tis-snapshot'); await p.waitForTimeout(800);
    await p.click('#tab-data'); await p.waitForFunction(() => /✓ [0-9a-f]{12}/.test(document.getElementById('tis-tabpanel').textContent), null, { timeout: 10000 });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#tis-export-series')]);
    const s = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    ok(s.schema === 'tis-market-series-1.0' && s.market === 'spot' && s.instrument.instrumentId === 'ETHUSDT' && s.instrument.quoteAsset === 'USDT' && s.instrument.venue === 'Binance', JSON.stringify(s.instrument));
    const r = s.rows.filter(x => !x.missing)[0]; ok(r.quoteVolume > 0 && Number.isInteger(r.trades) && r.firstObservedAtUtc && r.sourceId, JSON.stringify(r));
    ok(s.rows.filter(x => x.status === 'provisional').length <= 1, 'at most the forming candle is provisional');
  });
  await t('export, erase and restore: the Binance watchlist (including an added pair) and cached candles come back', async () => {
    const { p } = shared;
    // Add a pair so the watchlist is saved with Binance entries (an untouched default list is not stored and would prove nothing).
    await p.focus('#tis-symbol'); await p.waitForFunction(() => document.querySelectorAll('#tis-symbols option').length > 5);
    await p.fill('#tis-symbol', 'SOLUSDT'); await p.click('#tis-add button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl') && /SOL\/USDT/.test(document.getElementById('tis-quote').textContent), null, { timeout: 30000 }).catch(() => {});
    await p.click('#tab-data'); await p.waitForTimeout(300);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#tis-tabpanel button:has-text("Export (JSON)")')]);
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tis-bn-')), 'e.json'); fs.copyFileSync(await dl.path(), tmp);
    p.once('dialog', d => d.accept()); await p.click('#tis-tabpanel button:has-text("Erase all local data")');
    await p.waitForFunction(() => /erased/.test(document.getElementById('tis-notice-area').textContent));
    await p.setInputFiles('#tis-import-json', tmp);
    await p.waitForFunction(() => /Restored \d+ records/.test(document.getElementById('tis-notice-area').textContent), null, { timeout: 15000 });
    const wl = await p.textContent('#tis-watch-list'); ok(/BTCUSDT/.test(wl) && /ETHUSDT/.test(wl) && /SOLUSDT/.test(wl), 'watchlist restored: ' + wl);
    await openPair(p, 'ETHUSDT'); ok(/ETH\/USDT/.test(await p.textContent('#tis-quote')), 'reopens after restore');
  });
  await t('no request left for any Binance host other than the mocked market-data endpoints; no page errors', async () => {
    ok(shared.log.real.length === 0, shared.log.real.join(', ')); ok(shared.errs.length === 0, shared.errs.join(' | '));
    await shared.ctx.close();
  });
  await t('rate limit: HTTP 429 with Retry-After is reported, nothing is retried before the wait; cached candles stay usable', async () => {
    let block = false;
    const s = await setup(b, { fail: (u) => block && u.pathname === '/api/v3/klines' ? 429 : 0 });
    await s.p.goto(BASE + '/trading-studio/'); await s.p.waitForSelector('#tis-watch-list button'); await openPair(s.p, 'BTCUSDT');
    block = true; const before = s.log.klines.length;
    await s.p.click('#tis-refresh'); await s.p.waitForTimeout(1500);
    ok(/rate limit/i.test(await s.p.textContent('#tis-notice-area')), await s.p.textContent('#tis-notice-area'));
    const after1 = s.log.klines.length; await s.p.click('#tis-refresh'); await s.p.waitForTimeout(500);
    ok(s.log.klines.length === after1, 'no request while Binance asked us to wait (' + before + ' → ' + after1 + ' → ' + s.log.klines.length + ')');
    ok(/BTC\/USDT/.test(await s.p.textContent('#tis-quote')), 'earlier data still shown');
    await s.ctx.close();
  });
  await t('regional block (HTTP 451) and network failure: clear message and an explicit, labelled Coinbase fallback (never silent)', async () => {
    for (const mode of [451, 'abort']) {
      const s = await setup(b, { fail: (u) => u.pathname === '/api/v3/klines' ? mode : 0 });
      await s.p.goto(BASE + '/trading-studio/'); await s.p.waitForSelector('#tis-watch-list button');
      await s.p.click('#tis-watch-list button:has-text("BTCUSDT")'); await s.p.waitForSelector('#tis-fallback', { timeout: 30000 });
      const st = await s.p.textContent('#tis-state');
      ok(mode === 451 ? /not available from your location/.test(st) : /could not be reached|offline/i.test(st), st.slice(0, 160));
      ok(/Open BTC-USD on Coinbase instead \(different exchange, quoted in USD not USDT\)/.test(await s.p.textContent('#tis-fallback')), 'labelled fallback');
      if (mode === 451) { await s.p.click('#tis-fallback'); await s.p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
        ok(/Coinbase/.test(await s.p.textContent('#tis-quote')), 'Coinbase opened only on request'); }
      await s.ctx.close();
    }
  });
  await t('history depth: Extended asks for 3,000 hourly bars as 3 paged requests (limit 1,000, endTime moving back)', async () => {
    const s = await setup(b);
    await s.p.goto(BASE + '/trading-studio/'); await s.p.waitForSelector('#tis-watch-list button');
    await s.p.selectOption('#tis-history', 'extended'); await openPair(s.p, 'BTCUSDT');
    const h1 = s.log.klines.filter(k => k.symbol === 'BTCUSDT' && k.interval === '1h');
    ok(h1.length === 3 && h1.every(k => k.limit === 1000) && h1[0].endTime === null && h1[1].endTime < rows('BTCUSDT', '1h').slice(-1)[0][0] && h1[2].endTime < h1[1].endTime, JSON.stringify(h1));
    await s.ctx.close();
  });
  await t('Spanish and Danish: Binance option, pair placeholder and Binance panel are translated', async () => {
    for (const [lang, opt, ph, panel] of [['es', 'Cripto (Binance)', 'Buscar par', 'Datos de cripto: Binance spot'], ['da', 'Krypto (Binance)', 'Søg par', 'Kryptodata: Binance spot']]) {
      const s = await setup(b);
      await s.p.goto(BASE + '/' + lang + '/trading-studio/'); await s.p.waitForSelector('#tis-watch-list button');
      ok((await s.p.textContent('#tis-source option[value=binance]')).trim() === opt, lang + ' option');
      ok((await s.p.getAttribute('#tis-symbol', 'placeholder')).startsWith(ph), lang + ' placeholder ' + await s.p.getAttribute('#tis-symbol', 'placeholder'));
      await s.p.click('#tab-data'); await s.p.waitForTimeout(300);
      await s.p.click('#tis-watch-list button:has-text("BTCUSDT")'); await s.p.waitForSelector('#tis-bias', { timeout: 30000 });
      const bias = await s.p.textContent('#tis-bias'); ok(lang === 'es' ? /Sesgo de posición/.test(bias) && /Ningún indicador/.test(bias) : /Positionsretning/.test(bias) && /Ingen indikator/.test(bias), lang + ' bias card: ' + bias.slice(0, 80));
      const ms = await s.p.textContent('#tis-struct');
      ok(lang === 'es' ? /Estructura de mercado/.test(ms) && /Última ruptura: /.test(ms) && /Barridos de liquidez/.test(ms) : /Markedsstruktur/.test(ms) && /Seneste brud: /.test(ms) && /Likviditetssweeps/.test(ms), lang + ' structure: ' + ms.slice(0, 120));
      ok(!/Structure|Last break|higher high|lower low|bars ago|Liquidity sweep|through|wick|a close beyond|happened|\d of \d|\d down|Bullish|Bearish/.test(ms + (await s.p.textContent('#tis-bias'))), lang + ' structure has no English left: ' + ms.slice(0, 300));
      await s.p.click('#tab-data'); await s.p.waitForTimeout(300);
      ok((await s.p.textContent('#tis-tabpanel')).includes(panel), lang + ' panel');
      ok(!s.errs.length, s.errs.join(' | '));
      await s.ctx.close();
    }
  });
  await b.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
