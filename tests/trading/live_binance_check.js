#!/usr/bin/env node
/* LIVE verification of the Binance adapter against the official public market-data API (real network, no key).
 * Every expected value comes from Binance's own raw responses fetched here with plain fetch(), not from the adapter.
 * Development verification only: the public site keeps Binance switched off (release switch). The adapter is enabled for this
 * Node process only (TIS_ENABLE_LIVE_FOR_TESTS=1). Run: node tests/trading/live_binance_check.js  (prints LIVE results with UTC times) */
'use strict';
process.env.TIS_ENABLE_LIVE_FOR_TESTS = '1';
const path = require('path');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
const B = require(path.join(base, 'core', 'bars.js')), P = require(path.join(base, 'providers', 'providers.js'));
const API = 'https://data-api.binance.vision';
let pass = 0, fail = 0;
async function t(name, fn) { try { const info = await fn(); pass++; console.log('  ✓ ' + name + (info ? ' — ' + info : '')); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + (e && e.message || e)); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
async function raw(p) { const r = await fetch(API + p); if (!r.ok) throw new Error('raw ' + p + ' HTTP ' + r.status); return r.json(); }
const TFMS = { '30m': 18e5, '1h': 36e5, '2h': 72e5, '4h': 144e5, '6h': 216e5, '8h': 288e5, '12h': 432e5, '1d': 864e5 };
(async () => {
  console.log('Binance live check started ' + new Date().toISOString() + ' (UTC)');
  let symbols;
  await t('exchangeInfo: trading spot pairs retrieved dynamically; Bitcoin, Ethereum, Solana, BNB, XRP, Cardano, Dogecoin present; quote assets kept distinct', async () => {
    const r = await P.binanceSymbols(); symbols = r.symbols;
    ok(symbols.length > 500, 'only ' + symbols.length);
    for (const s of ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 'DOGEUSDT']) ok(symbols.some(x => x.symbol === s), s + ' missing');
    const btc = symbols.filter(x => x.base === 'BTC').map(x => x.quote);
    ok(btc.includes('USDT') && btc.includes('USDC'), 'BTC quotes ' + btc.join(','));
    // Quote assets come from Binance, never from the symbol text: BTCUSD (USD), BTCUSD1 (USD1), BTCU (U) are different pairs.
    for (const [s, q] of [['BTCUSDT', 'USDT'], ['BTCUSDC', 'USDC']]) ok(symbols.find(x => x.symbol === s).quote === q, s + ' quote');
    ok(new Set(symbols.map(x => x.symbol)).size === symbols.length, 'unique symbols');
    return symbols.length + ' pairs; BTC quoted in ' + btc.length + ' assets (' + btc.slice(0, 8).join(', ') + ')';
  });
  await t('4h OHLCV, quote volume and trade count equal the official raw /api/v3/klines response exactly (last 500 bars)', async () => {
    const [mine, off] = await Promise.all([P.binanceCandles('BTCUSDT', '4h', { bars: 500, quoteAsset: 'USDT' }), raw('/api/v3/klines?symbol=BTCUSDT&interval=4h&limit=500')]);
    const byOpen = new Map(mine.bars.map(b => [Date.parse(b.openTimeUtc), b])); let n = 0;
    for (const r of off) { const b = byOpen.get(+r[0]); if (!b || b.status !== 'closed' || +r[6] >= Date.now()) continue; n++; // the forming candle changes between two requests
      ok(b.open === +r[1] && b.high === +r[2] && b.low === +r[3] && b.close === +r[4] && b.volume === +r[5], 'OHLCV ' + r[0]);
      ok(b.ext.quoteVolume === +r[7] && b.ext.trades === +r[8] && b.ext.takerBuyBaseVolume === +r[9] && b.ext.takerBuyQuoteVolume === +r[10], 'ext ' + r[0]);
      ok(Date.parse(b.closeTimeUtc) - 1 === +r[6], 'close time ' + r[0]); }
    ok(n >= 498, 'matched ' + n);
    ok(mine.bars.every(b => b.currency === 'USDT' && b.venue === 'Binance' && b.instrumentId === 'BTCUSDT'), 'identity');
    return n + ' bars identical; newest ' + mine.source.newestCandleOpenUtc + ' (' + mine.source.newestCandleStatus + ')';
  });
  await t('pagination: 2,500 hourly bars = 3 requests of <= 1,000, strictly ascending, no duplicates, equal to independent startTime pages', async () => {
    const mine = await P.binanceCandles('ETHUSDT', '1h', { bars: 2500, quoteAsset: 'USDT' });
    ok(mine.source.pagesFetched === 3, 'pages ' + mine.source.pagesFetched);
    const opens = mine.bars.map(b => Date.parse(b.openTimeUtc));
    ok(opens.every((o, i) => i === 0 || o - opens[i - 1] === 36e5), 'contiguous hourly opens');
    ok(new Set(opens).size === opens.length && mine.duplicatesDropped === 0, 'duplicates');
    let start = opens[0], indep = [];
    while (indep.length < opens.length) { const page = await raw('/api/v3/klines?symbol=ETHUSDT&interval=1h&limit=1000&startTime=' + start); if (!page.length) break; indep = indep.concat(page); start = +page[page.length - 1][0] + 1; }
    const im = new Map(indep.map(r => [+r[0], r])); let diff = 0;
    mine.bars.forEach(b => { const r = im.get(Date.parse(b.openTimeUtc)); if (!r) return; if (b.status === 'closed' && (b.close !== +r[4] || b.open !== +r[1])) diff++; });
    ok(diff === 0, diff + ' closed bars differ');
    return mine.bars.length + ' bars ' + mine.bars[0].openTimeUtc + ' → ' + mine.bars[mine.bars.length - 1].openTimeUtc;
  });
  await t('timeframe alignment: 30m..12h opens are UTC multiples, 1d at 00:00, 1w on Monday 00:00, 1M on the 1st; Binance close = our close − 1 ms', async () => {
    const out = [];
    for (const tf of ['30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d', '1w', '1M']) {
      const r = await P.binanceCandles('BTCUSDT', tf, { bars: 60, quoteAsset: 'USDT' });
      ok(r.invalid.length === 0, tf + ' invalid ' + JSON.stringify(r.invalid));
      r.bars.forEach(b => { const o = Date.parse(b.openTimeUtc), d = new Date(o);
        if (TFMS[tf]) ok(o % TFMS[tf] === 0, tf + ' misaligned ' + b.openTimeUtc);
        if (tf === '1w') ok(d.getUTCDay() === 1 && o % 864e5 === 0, '1w ' + b.openTimeUtc);
        if (tf === '1M') ok(d.getUTCDate() === 1 && o % 864e5 === 0, '1M ' + b.openTimeUtc); });
      out.push(tf + ':' + r.bars.length);
    }
    return out.join(' ');
  });
  await t('forming candle is provisional and never enters confirmed history (closedAsOf excludes it)', async () => {
    const r = await P.binanceCandles('BTCUSDT', '1h', { bars: 10, quoteAsset: 'USDT' }), last = r.bars[r.bars.length - 1], now = Date.now();
    ok(last.status === 'provisional' && Date.parse(last.closeTimeUtc) > now, 'newest bar ' + last.status);
    const closed = B.closedAsOf(r.bars, now, { mode: 'assumed' });
    ok(closed.every(b => b.status === 'closed' && Date.parse(b.closeTimeUtc) <= now) && closed.length === r.bars.length - 1, 'closed set');
    return 'forming ' + last.openTimeUtc;
  });
  await t('aggregates from native 1h equal Binance native 2h, 4h, 6h, 8h, 12h; from native 1d equal native 1w and 1M (closed buckets)', async () => {
    const now = Date.now(), h1 = await P.binanceCandles('BTCUSDT', '1h', { bars: 1000, quoteAsset: 'USDT' }), d1 = await P.binanceCandles('BTCUSDT', '1d', { bars: 1000, quoteAsset: 'USDT' }), msgs = [];
    for (const [tf, src] of [['2h', h1], ['4h', h1], ['6h', h1], ['8h', h1], ['12h', h1], ['1w', d1], ['1M', d1]]) {
      const agg = B.aggregate(src.bars, tf, now, { calendar: '24x7' }).filter(b => b.status === 'closed' && b.complete);
      const nat = await raw('/api/v3/klines?symbol=BTCUSDT&interval=' + tf + '&limit=1000'), nm = new Map(nat.map(r => [+r[0], r]));
      let n = 0, bad = 0;
      agg.forEach(a => { const r = nm.get(Date.parse(a.openTimeUtc)); if (!r) return; n++;
        const volOk = Math.abs(a.volume - +r[5]) <= 1e-6 * Math.max(1, +r[5]), qOk = Math.abs(a.ext.quoteVolume - +r[7]) <= 1e-6 * Math.max(1, +r[7]);
        if (!(a.open === +r[1] && a.high === +r[2] && a.low === +r[3] && a.close === +r[4] && volOk && qOk && a.ext.trades === +r[8])) bad++; });
      ok(n > 0 && bad === 0, tf + ': ' + bad + ' of ' + n + ' differ');
      msgs.push(tf + ' ' + n);
    }
    return 'compared ' + msgs.join(', ') + ' (OHLC and trade counts exact; volumes within float tolerance)';
  });
  await t('24h statistics, latest price, order book and recent trades respond with the documented shapes', async () => {
    const [t24, px, depth, trades] = await Promise.all([P.binanceTicker24h('BTCUSDT'), P.binancePrice('BTCUSDT'), P.binanceDepth('BTCUSDT', 5), P.binanceTrades('BTCUSDT', 5)]);
    ok(t24.symbol === 'BTCUSDT' && isFinite(+t24.lastPrice) && isFinite(+t24.quoteVolume) && Number.isInteger(t24.count), '24h');
    ok(px.symbol === 'BTCUSDT' && +px.price > 0, 'price');
    ok(depth.bids.length === 5 && depth.asks.length === 5 && +depth.bids[0][0] < +depth.asks[0][0], 'book not crossed');
    ok(trades.length === 5 && trades.every(x => x.time > 0 && +x.price > 0), 'trades');
    return 'last ' + px.price + ' USDT; spread ' + (+depth.asks[0][0] - +depth.bids[0][0]).toFixed(2);
  });
  await t('every default watchlist pair (read from ui/app.js) is TRADING on Binance and returns real 4h candles', async () => {
    const src = require('fs').readFileSync(path.join(base, 'ui', 'app.js'), 'utf8'), m = /var DEFAULT_BINANCE = \[([^\]]+)\]/.exec(src);
    ok(m, 'DEFAULT_BINANCE not found');
    const pairs = m[1].match(/'([A-Z0-9]+)'/g).map(x => x.replace(/'/g, '') + 'USDT');
    ok(pairs.length >= 30, 'only ' + pairs.length + ' default pairs');
    const info = await raw('/api/v3/exchangeInfo?symbols=' + encodeURIComponent(JSON.stringify(pairs)) + '&showPermissionSets=false');
    const trading = new Set(info.symbols.filter(x => x.status === 'TRADING' && x.quoteAsset === 'USDT').map(x => x.symbol));
    const notTrading = pairs.filter(x => !trading.has(x)); ok(!notTrading.length, 'not trading: ' + notTrading.join(','));
    const empty = [];
    for (const sym of pairs) { const r = await P.binanceCandles(sym, '4h', { bars: 5, quoteAsset: 'USDT' }); if (!r.bars.length || r.bars[0].currency !== 'USDT') empty.push(sym); }
    ok(!empty.length, 'no candles: ' + empty.join(','));
    return pairs.length + ' pairs trading with candles (' + pairs.slice(0, 6).join(', ') + ', …)';
  });
  await t('unknown symbol is reported as not found (no invented data)', async () => {
    let e = null; try { await P.binanceCandles('NOTAREALPAIRXYZ', '1h', { bars: 5 }); } catch (x) { e = x; }
    ok(e && e.code === 'notfound', 'code ' + (e && e.code));
    return e.message;
  });
  await t('request weight is read from Binance headers and stays far below the limit', async () => {
    const s = P.binanceStatus(); ok(s.usedWeight1m > 0 && s.usedWeight1m < 6000 * 0.8, JSON.stringify(s));
    return 'used weight this minute: ' + s.usedWeight1m + ' / ' + s.weightLimit;
  });
  await t('live kline stream (wss://data-stream.binance.vision): opens, delivers events for the right symbol and interval, stops cleanly', async () => {
    if (typeof WebSocket !== 'function') throw new Error('this Node has no WebSocket (NOT TESTED here; covered in the browser suite)');
    const seen = [], states = [];
    await new Promise((resolve) => {
      const h = P.binanceStream('BTCUSDT', '1m' in P.BINANCE.intervals ? '1m' : '30m', { onStatus: (s) => states.push(s), onCandle: (b) => seen.push(b) }, {});
      setTimeout(() => { h.stop(); resolve(); }, 9000);
    });
    ok(states.includes('open'), 'states ' + states.join(','));
    ok(seen.length >= 1 && seen.every(b => b.openMs % 18e5 === 0 && b.close > 0), 'events ' + seen.length);
    return seen.length + ' events in 9 s; states ' + [...new Set(states)].join(' → ');
  });
  console.log('\nRun finished ' + new Date().toISOString() + ' (UTC): ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
