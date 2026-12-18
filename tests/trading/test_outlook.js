#!/usr/bin/env node
/* Position bias and trend status (regime.outlook, bias-1.0.0). Expected values are computed HERE with an independent EMA
 * (SMA-seeded, as documented in the formula registry), independent ATR-free arithmetic and brute-force checks.
 * Run: node tests/trading/test_outlook.js */
'use strict';
const path = require('path'), base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
const B = require(path.join(base, 'core', 'bars.js')), R = require(path.join(base, 'core', 'regime.js'));
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
function near(a, b, tol, m) { if (!(Math.abs(a - b) <= tol)) throw new Error((m || 'value') + ': ' + a + ' vs ' + b); }
const H = 36e5, meta = { instrumentId: 'SYN', venue: 'Synthetic', timeframe: '1h', currency: 'USD', sourceId: 'synthetic' };
function mk(closes) { return closes.map((c, k) => { const o = k ? closes[k - 1] : c; return B.makeBar(meta, Date.UTC(2026, 0, 1) + k * H, o, Math.max(o, c) + 0.5, Math.min(o, c) - 0.5, c, 10, null); }); }
function ema(v, n) { const a = 2 / (n + 1), out = Array(v.length).fill(null); let s = 0; for (let k = 0; k < v.length; k++) { if (k < n - 1) { s += v[k]; continue; } if (k === n - 1) { s += v[k]; out[k] = s / n; continue; } out[k] = out[k - 1] + a * (v[k] - out[k - 1]); } return out; }
// A down-leg, then a steady up-leg with mild noise: clear up-trend at the end.
const closes = []; for (let k = 0; k < 60; k++) closes.push(200 - k * 1.5 + (k % 3) * 0.2); for (let k = 0; k < 80; k++) closes.push(110 + k * 1.2 + (k % 4) * 0.3);
const bars = mk(closes), out = R.outlook(bars);
t('direction and long bias in a clear up-trend; bias agrees with the regime label', () => {
  const r = R.evaluate(bars); ok(out.direction === 'up', out.direction); ok(r.regime === 'trend-up' && out.bias === 'long', r.regime + '/' + out.bias);
});
t('trend start = first bar of the current EMA9 > EMA21 run (independent EMA); length, range and move from raw data', () => {
  const f = ema(closes, 9), s = ema(closes, 21); let st = closes.length - 1; while (st - 1 >= 0 && f[st - 1] !== null && s[st - 1] !== null && f[st - 1] > s[st - 1]) st--;
  ok(out.trend.startUtc === bars[st].openTimeUtc, out.trend.startUtc + ' vs ' + bars[st].openTimeUtc);
  ok(out.trend.bars === closes.length - st, 'bars');
  const hs = bars.slice(st).map(b => b.high), ls = bars.slice(st).map(b => b.low);
  near(out.trend.high, Math.max(...hs), 1e-12, 'high'); near(out.trend.low, Math.min(...ls), 1e-12, 'low');
  near(out.trend.movePct, (closes[closes.length - 1] - closes[st - 1]) / closes[st - 1] * 100, 1e-3, 'move %');
});
t('EMA-flip price is exact: a next close just below it crosses EMA9 under EMA21, just above it does not', () => {
  const flip = out.endsIf.find(e => e.kind === 'emaFlip').price;
  for (const [d, crosses] of [[-0.01, true], [0.01, false]]) {
    const c2 = closes.concat([flip + d]), f = ema(c2, 9), s = ema(c2, 21), j = c2.length - 1;
    ok((f[j] < s[j]) === crosses, 'close ' + (flip + d) + ': EMA9 ' + f[j] + ' EMA21 ' + s[j]);
  }
});
t('nearest end level is the highest of the levels below the close (first that price would reach) and below the close', () => {
  const below = out.endsIf.filter(e => e.price < closes[closes.length - 1]).map(e => e.price);
  ok(out.nearest && out.nearest.price === Math.max(...below) && out.nearest.distancePct < 0, JSON.stringify(out.nearest));
});
t('mirror image: a clear down-trend gives a short bias and end levels above the close', () => {
  const mirrored = closes.map(c => 400 - c), o = R.outlook(mk(mirrored));
  ok(o.direction === 'down' && o.bias === 'short', o.direction + '/' + o.bias);
  ok(o.endsIf.length && o.endsIf.every(e => e.price > mirrored[mirrored.length - 1]) && o.nearest.price === Math.min(...o.endsIf.map(e => e.price)), JSON.stringify(o.endsIf));
});
t('flat, noisy market: no clear bias (never forced to long or short)', () => {
  const flat = []; for (let k = 0; k < 140; k++) flat.push(100 + ((k * 7) % 5) - 2);
  const o = R.outlook(mk(flat)); ok(o.bias === 'none', o.bias);
});
t('duration history counts only completed runs that began with a real crossover; too few runs → no history', () => {
  const wave = []; for (let k = 0; k < 400; k++) wave.push(100 + 10 * Math.sin(k / 12));
  const o = R.outlook(mk(wave)), f = ema(wave, 9), s = ema(wave, 21), runs = []; let prev = 0, len = 0;
  for (let k = 0; k < wave.length; k++) { const g = f[k] === null || s[k] === null || f[k] === s[k] ? 0 : (f[k] > s[k] ? 1 : -1);
    if (g === 0) { prev = 0; len = 0; continue; } if (g === prev) len++; else { if (prev !== 0 && len > 0 && k - len - 1 >= 0) { const pg = f[k - len - 1] === null || s[k - len - 1] === null ? 0 : 1; if (pg) runs.push(len); } prev = g; len = 1; } }
  ok(o.history && o.history.completedRuns === runs.length, (o.history && o.history.completedRuns) + ' vs ' + runs.length);
  const sorted = runs.slice().sort((a, b) => a - b), m = sorted.length >> 1, med = sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
  ok(o.history.medianBars === med, o.history.medianBars + ' vs ' + med);
  ok(R.outlook(mk(closes)).history === null, 'one reversal only: no history claimed');
});
t('provisional bars are refused (closed bars only) and short series report what is missing', () => {
  const b2 = mk(closes); b2[b2.length - 1] = Object.assign({}, b2[b2.length - 1], { status: 'provisional' });
  let e = null; try { R.outlook(b2); } catch (x) { e = x; } ok(e, 'must refuse provisional bars');
  ok(/needs at least/.test(R.outlook(mk(closes.slice(0, 10))).notes.join(' ')));
});
t('next confirmed resistance / support = nearest swing high above / low below the close, confirmed 3 bars each side (brute force)', () => {
  const wave = []; for (let k = 0; k < 300; k++) wave.push(100 + 12 * Math.sin(k / 9) + (k % 5) * 0.1);
  const bs = mk(wave), o = R.outlook(bs), i = bs.length - 1, last = wave[i], hs = bs.map(b => b.high), ls = bs.map(b => b.low), res = [], sup = [];
  for (let j = 3; j <= i - 3; j++) { let isH = true, isL = true;
    for (let d = 1; d <= 3; d++) { if (!(hs[j] > hs[j - d] && hs[j] >= hs[j + d])) isH = false; if (!(ls[j] < ls[j - d] && ls[j] <= ls[j + d])) isL = false; }
    if (isH && hs[j] > last) res.push(hs[j]); if (isL && ls[j] < last) sup.push(ls[j]); }
  ok(o.resistance && Math.abs(o.resistance.price - Math.min(...res)) < 1e-4, 'resistance ' + (o.resistance && o.resistance.price) + ' vs ' + Math.min(...res));
  ok(o.support && Math.abs(o.support.price - Math.max(...sup)) < 1e-4, 'support ' + (o.support && o.support.price) + ' vs ' + Math.max(...sup));
  ok(o.resistance.touches >= 1 && o.support.distancePct < 0 && o.resistance.distancePct > 0, 'distances and touches');
  const sw = o.endsIf.find(e => e.kind === 'swing'); ok(sw && sw.price === (o.direction === 'up' ? o.support.price : o.resistance.price), 'the structural end level is the next confirmed level against the trend');
  ok(o.room && Math.abs(o.room.ratio - o.room.aheadPct / o.room.againstPct) < 1e-3, 'room ratio');
});
t('indicator checklist: nine readings; clear up-trend votes mostly up; SMA 200 unavailable below 200 bars; no volume → OBV n/a', () => {
  ok(out.checks.length === 9, 'nine checks');
  ok(out.checkSummary.up > out.checkSummary.down, JSON.stringify(out.checkSummary));
  ok(out.checks.find(x => x.id === 'price_sma200').vote === null, 'SMA 200 needs 200 bars (140 here)');
  const nv = bars.map(b => Object.assign({}, b, { volume: null }));
  ok(R.outlook(nv).checks.find(x => x.id === 'obv').vote === null, 'OBV unavailable without volume');
  const e50 = ema(closes, 50), last = closes.length - 1; ok(out.checks.find(x => x.id === 'price_ema50').vote === (closes[last] > e50[last] ? 1 : -1), 'price vs EMA 50 from independent EMA');
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
