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
t('indicator checklist: eleven readings; clear up-trend votes mostly up; SMA 200 unavailable below 200 bars; no volume → OBV n/a', () => {
  ok(out.checks.length === 11, 'eleven checks: ' + out.checks.map(x => x.id).join(','));
  ok(out.checkSummary.up > out.checkSummary.down, JSON.stringify(out.checkSummary));
  ok(out.checks.find(x => x.id === 'price_sma200').vote === null, 'SMA 200 needs 200 bars (140 here)');
  const nv = bars.map(b => Object.assign({}, b, { volume: null }));
  ok(R.outlook(nv).checks.find(x => x.id === 'obv').vote === null, 'OBV unavailable without volume');
  const e50 = ema(closes, 50), last = closes.length - 1; ok(out.checks.find(x => x.id === 'price_ema50').vote === (closes[last] > e50[last] ? 1 : -1), 'price vs EMA 50 from independent EMA');
});
const I = require(path.join(base, 'core', 'indicators.js'));
t('Supertrend (10, 3) equals an independent step-by-step implementation (Wilder ATR, ratcheting bands, flips on close)', () => {
  const wave = []; for (let k = 0; k < 300; k++) wave.push(100 + 15 * Math.sin(k / 15) + (k % 7) * 0.3);
  const bs = mk(wave), hi = bs.map(b => b.high), lo = bs.map(b => b.low), cl = bs.map(b => b.close);
  // independent ATR (Wilder): first = mean of first n TRs (TR from bar 1), then (prev*(n-1)+tr)/n
  const tr = cl.map((c, k) => k === 0 ? null : Math.max(hi[k] - lo[k], Math.abs(hi[k] - cl[k - 1]), Math.abs(lo[k] - cl[k - 1]))), at = Array(cl.length).fill(null);
  let acc = 0; for (let k = 1; k < cl.length; k++) { if (k <= 10) { acc += tr[k]; if (k === 10) at[k] = acc / 10; } else at[k] = (at[k - 1] * 9 + tr[k]) / 10; }
  let fu = null, fl = null, d = null; const line = [], dirs = [];
  for (let k = 0; k < cl.length; k++) { if (at[k] === null) { line.push(null); dirs.push(null); continue; }
    const m = (hi[k] + lo[k]) / 2, bu = m + 3 * at[k], bl = m - 3 * at[k];
    if (d === null) { fu = bu; fl = bl; d = cl[k] >= m ? 1 : -1; } else { fu = (bu < fu || cl[k - 1] > fu) ? bu : fu; fl = (bl > fl || cl[k - 1] < fl) ? bl : fl; if (d === -1 && cl[k] > fu) d = 1; else if (d === 1 && cl[k] < fl) d = -1; }
    dirs.push(d); line.push(d === 1 ? fl : fu); }
  const st = I.supertrend(hi, lo, cl, 10, 3);
  for (let k = 0; k < cl.length; k++) { ok(st.dir[k] === dirs[k], 'dir at ' + k); if (line[k] !== null) near(st.line[k], line[k], 1e-9, 'line at ' + k); }
  ok(new Set(dirs.filter(x => x !== null)).size === 2, 'the wave flips direction');
});
t('anchored VWAP = sum(typical x volume) / sum(volume) from the anchor; null without volume', () => {
  const hi = [11, 12, 13, 14], lo = [9, 10, 11, 12], cl = [10, 11, 12, 13], v = [1, 2, 3, 4];
  near(I.anchoredVwap(hi, lo, cl, v, 1), (11 * 2 + 12 * 3 + 13 * 4) / 9, 1e-12, 'vwap');
  ok(I.anchoredVwap(hi, lo, cl, [1, null, 3, 4], 0) === null, 'missing volume');
});
t('volume profile: volume spread by range overlap; POC is the heaviest bin; value area holds >= 70 % of volume', () => {
  const hi = [], lo = [], v = []; for (let k = 0; k < 100; k++) { const c = k < 70 ? 50 : 80; hi.push(c + 1); lo.push(c - 1); v.push(10); }
  hi.push(100); lo.push(0); v.push(1);
  const p = I.volumeProfile(hi, lo, v, 200, 20);
  ok(p.poc > 45 && p.poc < 55, 'POC near 50: ' + p.poc);
  const inVA = p.volume.reduce((s, x, b) => s + (p.low + b * p.binWidth >= p.val - 1e-9 && p.low + (b + 1) * p.binWidth <= p.vah + 1e-9 ? x : 0), 0), tot = p.volume.reduce((a, b) => a + b, 0);
  ok(inVA / tot >= 0.7 && Math.abs(tot - 1001) < 1e-6, 'value area share ' + (inVA / tot) + ', total ' + tot);
});
t('divergence: higher high with lower RSI = bearish; lower low with higher RSI = bullish; none when momentum confirms', () => {
  // up-leg to a peak, pull-back, slower climb to a marginally higher peak (weaker momentum), then a drop
  const p = []; let x = 100; for (let k = 0; k < 40; k++) p.push(x += 2); for (let k = 0; k < 12; k++) p.push(x -= 1.5); for (let k = 0; k < 40; k++) p.push(x += 0.5); for (let k = 0; k < 10; k++) p.push(x -= 2);
  const bs = mk(p), c = { close: bs.map(b => b.close), high: bs.map(b => b.high), low: bs.map(b => b.low) }, d = R.divergences(bs, c, bs.length - 1, 80);
  ok(d.some(e => e.type === 'bearish' && e.indicator === 'RSI 14' && e.price2 > e.price1 && e.value2 < e.value1), JSON.stringify(d));
  const q = p.map(v => 400 - v), bq = mk(q), cq = { close: bq.map(b => b.close), high: bq.map(b => b.high), low: bq.map(b => b.low) }, dq = R.divergences(bq, cq, bq.length - 1, 80);
  ok(dq.some(e => e.type === 'bullish' && e.price2 < e.price1 && e.value2 > e.value1), JSON.stringify(dq));
  ok(!R.divergences(bars, { close: closes, high: bars.map(b => b.high), low: bars.map(b => b.low) }, bars.length - 1, 40).some(e => e.type === 'bearish' && e.indicator === 'RSI 14' && e.value2 >= e.value1), 'never reports a confirming reading as divergence');
});
t('multi-timeframe agreement counts trend directions per horizon and labels the agreement', () => {
  const g = (t2) => ({ regime: 'x', groups: { trend: t2 } });
  const a1 = R.mtfAgreement({ '1h': g(-0.4), '4h': g(-0.2), '1d': g(-0.6), '1w': g(0.3) }, ['1h', '4h', '1d', '1w']);
  ok(a1.down === 3 && a1.up === 1 && a1.agree === 'mostly-down' && a1.rows.map(r => r.dir).join() === '-1,-1,-1,1', JSON.stringify(a1));
  const a2 = R.mtfAgreement({ '1h': g(0.4), '4h': g(0.2), '1d': null, '1w': g(0.01) }, ['1h', '4h', '1d', '1w']);
  ok(a2.up === 2 && a2.flat === 1 && a2.unavailable === 1 && a2.agree === 'mostly-up', JSON.stringify(a2));
  ok(R.mtfAgreement({ '1h': g(0.5), '4h': g(0.5) }).agree === 'all-up', 'all up');
});
t('agreement lifts a transition to a leaning bias only when ALL timeframes and >= 2/3 of the checks agree; reason stated', () => {
  // real recorded BTCUSDT 4h data: a transition (ADX 21) in a down-move
  const rec = require(path.join(__dirname, 'fixtures', 'binance_recorded_20261218.json')).klines.BTCUSDT['4h'];
  const m4 = { instrumentId: 'BTCUSDT', venue: 'Binance', timeframe: '4h', currency: 'USDT', sourceId: 's' };
  const bb = rec.slice(0, -1).map(k => B.makeBar(m4, k[0], +k[1], +k[2], +k[3], +k[4], +k[5], null)), r = R.evaluate(bb);
  const g = (x) => ({ groups: { trend: x } }), allDown = R.mtfAgreement({ a: g(-0.5), b: g(-0.3), c: g(-0.4) }), mixed = R.mtfAgreement({ a: g(-0.5), b: g(0.3), c: g(-0.4) });
  const base = R.outlook(bb, null, r), lifted = R.outlook(bb, null, r, { mtf: allDown }), notLifted = R.outlook(bb, null, r, { mtf: mixed });
  ok(r.regime === 'transition' && base.bias === 'none' && /without enough agreement/.test(base.biasReason), base.bias + ' / ' + base.biasReason);
  const ready = lifted.checks.filter(x => x.vote !== null).length, dn = lifted.checks.filter(x => x.vote === -1).length;
  ok(dn >= 2 / 3 * ready && lifted.bias === 'leaning-short' && /all timeframes and \d+ of \d+ indicator checks agree/.test(lifted.biasReason), lifted.bias + ' / ' + lifted.biasReason);
  ok(notLifted.bias === 'none', 'one timeframe disagreeing keeps no clear bias');
  const flat = []; for (let k = 0; k < 140; k++) flat.push(100 + ((k * 7) % 5) - 2);
  const fb = mk(flat), fr = R.evaluate(fb), fo = R.outlook(fb, null, fr, { mtf: R.mtfAgreement({ a: g(0.5), b: g(0.5) }) });
  ok(fo.bias === 'none', 'a range is never lifted (' + fr.regime + ')');
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
