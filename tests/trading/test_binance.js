#!/usr/bin/env node
/* Binance adapter unit tests with a SIMULATED fetch and a fake WebSocket (deterministic; no network).
 * Live verification against the real API: tests/trading/live_binance_check.js. Run: node tests/trading/test_binance.js */
'use strict';
process.env.TIS_ENABLE_LIVE_FOR_TESTS = '1'; // the adapter is off on the site; Node-only opt-in for these simulated tests
const path = require('path');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
const B = require(path.join(base, 'core', 'bars.js'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + (e && e.message || e)); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'mismatch') + ': ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b)); }
const H = 36e5;
function fresh() { delete require.cache[require.resolve(path.join(base, 'providers', 'providers.js'))]; return require(path.join(base, 'providers', 'providers.js')); }
function resp(status, body, headers) { const hd = Object.assign({ 'x-mbx-used-weight-1m': '10' }, headers || {}); return Promise.resolve({ status, ok: status >= 200 && status < 300, headers: { get: k => hd[k.toLowerCase()] !== undefined ? hd[k.toLowerCase()] : (hd[k] !== undefined ? hd[k] : null) }, json: () => Promise.resolve(body) }); }
function kl(openMs, tfMs, c) { return [openMs, String(c), String(c + 2), String(c - 2), String(c + 1), '3.5', openMs + tfMs - 1, '350.25', 42, '1.5', '150.1', '0']; }
function series(n, tfMs, endMs) { const out = []; for (let k = n; k >= 1; k--) out.push(kl(endMs - k * tfMs, tfMs, 100 + k)); return out; }
const NOW = Date.UTC(2026, 11, 18, 13, 30);
(async () => {
  await t('pagination: 2,500 bars = 3 requests of limit 1000/1000/500, endTime = oldest open − 1 ms, merged ascending with no duplicates', async () => {
    const P = fresh(), calls = [], all = series(2600, H, Date.UTC(2026, 11, 18, 14));
    global.fetch = (u) => { const q = new URL(u).searchParams; calls.push({ limit: +q.get('limit'), endTime: q.get('endTime') ? +q.get('endTime') : null });
      let rows = all; if (q.get('endTime')) rows = rows.filter(r => r[0] <= +q.get('endTime')); return resp(200, rows.slice(-+q.get('limit'))); };
    const r = await P.binanceCandles('BTCUSDT', '1h', { bars: 2500, quoteAsset: 'USDT', nowMs: NOW });
    eq(calls.map(c => c.limit), [1000, 1000, 500]); ok(calls[0].endTime === null && calls[1].endTime === all[all.length - 1000][0] - 1 && calls[2].endTime === all[all.length - 2000][0] - 1, JSON.stringify(calls));
    eq(r.bars.length, 2500); ok(r.bars.every((b, i) => i === 0 || Date.parse(b.openTimeUtc) - Date.parse(r.bars[i - 1].openTimeUtc) === H), 'contiguous');
    eq(r.duplicatesDropped, 0); eq(r.source.pagesFetched, 3);
    eq(r.bars[0].ext, { quoteVolume: 350.25, trades: 42, takerBuyBaseVolume: 1.5, takerBuyQuoteVolume: 150.1 });
  });
  await t('overlapping pages: duplicate candles are dropped once and counted; the forming candle is provisional', async () => {
    const P = fresh(), all = series(1500, H, Date.UTC(2026, 11, 18, 14)); let n = 0;
    global.fetch = (u) => { const q = new URL(u).searchParams; n++; let rows = all; if (q.get('endTime')) rows = rows.filter(r => r[0] <= +q.get('endTime') + 5 * H); return resp(200, rows.slice(-+q.get('limit'))); };
    const r = await P.binanceCandles('BTCUSDT', '1h', { bars: 1500, quoteAsset: 'USDT', nowMs: NOW });
    ok(r.duplicatesDropped === 5, 'duplicates ' + r.duplicatesDropped);
    eq(r.bars[r.bars.length - 1].status, 'provisional'); eq(r.bars[r.bars.length - 2].status, 'closed');
  });
  await t('a candle whose Binance close time does not match the calendar is rejected (never stored)', async () => {
    const P = fresh(), rows = series(5, H, Date.UTC(2026, 11, 18, 12)); rows[2][6] = rows[2][6] + 60000;
    global.fetch = () => resp(200, rows);
    const r = await P.binanceCandles('BTCUSDT', '1h', { bars: 5, quoteAsset: 'USDT', nowMs: NOW });
    eq(r.bars.length, 4); ok(/unexpected close time/.test(JSON.stringify(r.invalid)), JSON.stringify(r.invalid));
  });
  await t('quote asset comes from Binance exchangeInfo for that symbol (BTCUSD → USD, BTCUSD1 → USD1): never guessed from the name', async () => {
    const P = fresh(), seen = [];
    global.fetch = (u) => { const url = new URL(u); seen.push(url.pathname);
      if (url.pathname === '/api/v3/exchangeInfo') { const s = url.searchParams.get('symbol'); return resp(200, { symbols: [{ symbol: s, baseAsset: 'BTC', quoteAsset: s === 'BTCUSD1' ? 'USD1' : 'USD', status: 'TRADING' }] }); }
      return resp(200, series(3, H, Date.UTC(2026, 11, 18, 12))); };
    const a = await P.binanceCandles('BTCUSD', '1h', { bars: 3, nowMs: NOW }), b = await P.binanceCandles('BTCUSD1', '1h', { bars: 3, nowMs: NOW });
    eq([a.bars[0].currency, b.bars[0].currency, a.bars[0].instrumentId, b.bars[0].instrumentId], ['USD', 'USD1', 'BTCUSD', 'BTCUSD1']);
  });
  await t('HTTP 429: no retry; Retry-After respected; further calls refused locally until the wait ends (no request sent)', async () => {
    const P = fresh(); let n = 0;
    global.fetch = () => { n++; return resp(429, { code: -1003, msg: 'Too many requests' }, { 'retry-after': '30' }); };
    let e = null; try { await P.binanceCandles('BTCUSDT', '1h', { bars: 10, quoteAsset: 'USDT' }); } catch (x) { e = x; }
    ok(e && e.code === 'quota' && e.retryAfterMs === 30000 && n === 1, 'first ' + (e && e.code) + ' n=' + n);
    let e2 = null; try { await P.binanceCandles('BTCUSDT', '1h', { bars: 10, quoteAsset: 'USDT' }); } catch (x) { e2 = x; }
    ok(e2 && e2.code === 'quota' && n === 1, 'blocked locally, n=' + n);
    ok(P.binanceStatus().blockedCode === 'quota' && P.binanceStatus().blockedUntilUtc, JSON.stringify(P.binanceStatus()));
  });
  await t('HTTP 418 (IP ban): reported as banned, nothing sent until it ends', async () => {
    const P = fresh(); let n = 0;
    global.fetch = () => { n++; return resp(418, {}, { 'retry-after': '120' }); };
    let e = null; try { await P.binanceTicker24h('BTCUSDT'); } catch (x) { e = x; }
    ok(e.code === 'banned' && e.retryAfterMs === 120000, e.code);
    try { await P.binancePrice('BTCUSDT'); } catch (x) { e = x; }
    ok(n === 1 && e.code === 'banned', 'n=' + n);
  });
  await t('HTTP 451 / 403: regional restriction reported, never retried or worked around', async () => {
    for (const st of [451, 403]) { const P = fresh(); let n = 0; global.fetch = () => { n++; return resp(st, { code: 0, msg: 'Service unavailable from a restricted location' }); };
      let e = null; try { await P.binanceCandles('BTCUSDT', '4h', { bars: 10, quoteAsset: 'USDT' }); } catch (x) { e = x; }
      ok(e.code === 'region' && n === 1, st + ' ' + e.code + ' n=' + n); }
  });
  await t('network errors and 5xx: bounded retries (3 attempts) then a clear error; unknown symbol (-1121) = notfound without retry', async () => {
    let P = fresh(), n = 0; global.fetch = () => { n++; return Promise.reject(new TypeError('Failed to fetch')); };
    let e = null; try { await P.binancePrice('BTCUSDT', { retries: 2 }); } catch (x) { e = x; } ok(e.code === 'network' && n === 3, e.code + ' n=' + n);
    P = fresh(); n = 0; global.fetch = () => { n++; return resp(503, {}); }; try { await P.binancePrice('BTCUSDT', { retries: 1 }); } catch (x) { e = x; } ok(e.code === 'server' && n === 2, e.code + ' n=' + n);
    P = fresh(); n = 0; global.fetch = () => { n++; return resp(400, { code: -1121, msg: 'Invalid symbol.' }); }; try { await P.binancePrice('ZZZZZZ'); } catch (x) { e = x; } ok(e.code === 'notfound' && n === 1, e.code + ' n=' + n);
  });
  await t('request weight near 80% of the 6,000/min limit: the adapter waits instead of sending', async () => {
    const P = fresh(); let n = 0; global.fetch = () => { n++; return resp(200, { symbol: 'BTCUSDT', price: '1' }, { 'x-mbx-used-weight-1m': '4900' }); };
    await P.binancePrice('BTCUSDT'); let e = null; try { await P.binancePrice('BTCUSDT'); } catch (x) { e = x; }
    ok(e && e.code === 'quota' && n === 1, 'n=' + n);
  });
  await t('release switch: with Binance switched off (the rollback setting) every Binance call refuses before any request', async () => {
    // The site ships Binance ON (owner decision 2026-12-18); the OFF setting is verified on a copy with only that constant changed.
    delete process.env.TIS_ENABLE_LIVE_FOR_TESTS; let n = 0; global.fetch = () => { n++; return resp(200, []); };
    const fs = require('fs'), file = path.join(base, 'providers', 'providers.js'), src = fs.readFileSync(file, 'utf8');
    ok(/Object\.freeze\(\{ binance: true,/.test(src), 'shipped switch is ON');
    const off = src.replace(/Object\.freeze\(\{ binance: true,/, 'Object.freeze({ binance: false,'), m = { exports: {} };
    new Function('module', 'require', off)(m, (x) => require(x.startsWith('.') ? path.join(base, 'providers', x) : x));
    const P = m.exports;
    const codes = []; for (const f of [() => P.binanceSymbols(), () => P.binanceCandles('BTCUSDT', '1h', {}), () => P.binanceDepth('BTCUSDT', 5)]) { try { await f(); codes.push('resolved'); } catch (x) { codes.push(x.code); } }
    eq(codes, ['disabled', 'disabled', 'disabled']); eq(n, 0); ok(!P.liveEnabled('binance') && P.MATRIX[0].status === 'disabled');
    const h = P.binanceStream('BTCUSDT', '1h', {}, { WebSocket: function () { throw new Error('must not connect'); } }); eq(h.state.status, 'unavailable');
    process.env.TIS_ENABLE_LIVE_FOR_TESTS = '1';
  });
  // ---- live stream with a fake WebSocket and fake timers ----
  function fakeWs() {
    const made = [];
    function WS(url) { this.url = url; made.push(this); }
    WS.prototype.close = function () { if (this.onclose) setImmediate(() => this.onclose({})); };
    WS.prototype.emit = function (obj) { this.onmessage && this.onmessage({ data: JSON.stringify(obj) }); };
    return { WS, made };
  }
  function ev(E, t0, closed, c) { return { e: 'kline', E, s: 'BTCUSDT', k: { t: t0, T: t0 + H - 1, i: '1h', o: '1', h: '2', l: '0.5', c: String(c || 1.5), v: '3', n: 7, x: !!closed, q: '4', V: '1', Q: '2' } }; }
  await t('stream: right URL; duplicate and out-of-order events ignored; closed candle reported separately; other symbols ignored', async () => {
    const P = fresh(), f = fakeWs(), got = [], closed = [], states = [];
    const h = P.binanceStream('btcusdt', '1h', { onStatus: s => states.push(s), onCandle: k => got.push(k.close), onClosed: k => closed.push(k.openMs) }, { WebSocket: f.WS });
    eq(f.made[0].url, 'wss://data-stream.binance.vision/ws/btcusdt@kline_1h');
    f.made[0].onopen();
    f.made[0].emit(ev(100, 0, false, 10)); f.made[0].emit(ev(100, 0, false, 11)); f.made[0].emit(ev(90, 0, false, 12)); f.made[0].emit(ev(110, 0, true, 13));
    f.made[0].emit(Object.assign(ev(120, 0, false, 14), { s: 'ETHUSDT' }));
    eq(got, [10, 13]); eq(closed, [0]); eq(h.state.ignored, 2); ok(states.includes('open'));
    h.stop(); eq(h.state.status, 'closed');
  });
  await t('stream: reconnects with exponential backoff (1 s, 2 s, 4 s … capped 60 s) and falls back to REST polling after 8 failures', async () => {
    const P = fresh(), f = fakeWs(), states = [], delays = [];
    const realST = global.setTimeout; global.setTimeout = (fn, ms) => { if (ms >= 1000 && ms <= 60000 && ms !== 30000) delays.push(ms); return realST(fn, 0); };
    try {
      P.binanceStream('BTCUSDT', '1h', { onStatus: s => states.push(s) }, { WebSocket: f.WS, maxAttempts: 8 });
      for (let k = 0; k < 9; k++) { await new Promise(r => setImmediate(r)); const w = f.made[f.made.length - 1]; if (w && w.onclose) w.onclose({}); await new Promise(r => realST(r, 5)); }
    } finally { global.setTimeout = realST; }
    eq(delays.slice(0, 8), [1000, 2000, 4000, 8000, 16000, 32000, 60000, 60000]);
    ok(states[states.length - 1] === 'fallback', states.join(','));
  });
  await t('stream: no message within the stale window → status stale and the socket is recycled', async () => {
    const P = fresh(), f = fakeWs(), states = [];
    P.binanceStream('BTCUSDT', '1h', { onStatus: s => states.push(s) }, { WebSocket: f.WS, staleMs: 30 });
    f.made[0].onopen(); await new Promise(r => setTimeout(r, 80));
    ok(states.includes('stale') && states.includes('reconnecting'), states.join(','));
  });
  await t('normalized series for research engines keeps quote volume, trades, provenance; missing slots are explicit null rows', async () => {
    const P = fresh(), rows = series(6, H, Date.UTC(2026, 11, 18, 12)); rows.splice(3, 1);
    global.fetch = () => resp(200, rows);
    const r = await P.binanceCandles('BTCUSDT', '1h', { bars: 6, quoteAsset: 'USDT', nowMs: NOW }), s = B.normalizedSeries(r.bars);
    eq([s.schema, s.market, s.instrument.quoteAsset, s.counts.bars, s.counts.missing], ['tis-market-series-1.0', 'spot', 'USDT', 5, 1]);
    const miss = s.rows.find(x => x.missing); ok(miss.close === null && miss.trades === null && miss.status === 'missing');
    ok(s.rows.filter(x => !x.missing).every(x => x.quoteVolume === 350.25 && x.trades === 42 && x.firstObservedAtUtc && x.sourceId === 'binance-spot-rest'));
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
