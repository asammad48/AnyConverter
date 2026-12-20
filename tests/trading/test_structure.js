#!/usr/bin/env node
/* Market structure (regime.swingStructure / bosChoch / sweeps, structure-1.0.0) and its use in the Position bias card (bias-1.3.0).
 * Expected values come from INDEPENDENT brute-force implementations written here (own swing detection, per-bar re-scans),
 * from synthetic series whose answer is known by construction, and from the recorded real BTCUSDT 4h data.
 * Run: node tests/trading/test_structure.js */
'use strict';
const path = require('path'), base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
const B = require(path.join(base, 'core', 'bars.js')), R = require(path.join(base, 'core', 'regime.js'));
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
function near(a, b, tol, m) { if (!(Math.abs(a - b) <= tol)) throw new Error((m || 'value') + ': ' + a + ' vs ' + b); }
const H = 36e5, meta = { instrumentId: 'SYN', venue: 'Synthetic', timeframe: '1h', currency: 'USD', sourceId: 'synthetic' };
function mk(closes) { return closes.map((c, k) => { const o = k ? closes[k - 1] : c; return B.makeBar(meta, Date.UTC(2026, 0, 1) + k * H, o, Math.max(o, c) + 0.5, Math.min(o, c) - 0.5, c, 10, null); }); }
function mkOHLC(rows) { return rows.map((r, k) => B.makeBar(meta, Date.UTC(2026, 0, 1) + k * H, r[0], r[1], r[2], r[3], 10, null)); }

// ---------- independent reference ----------
// Swing high at s: high[s] strictly above the 3 bars before and >= the 3 bars after; known from bar s + 3 on. Mirror for lows.
function refSwings(bars, k) {
  const out = [];
  for (let s = k; s < bars.length - k; s++) {
    let hi = true, lo = true;
    for (let j = 1; j <= k; j++) {
      if (!(bars[s].high > bars[s - j].high) || !(bars[s].high >= bars[s + j].high)) hi = false;
      if (!(bars[s].low < bars[s - j].low) || !(bars[s].low <= bars[s + j].low)) lo = false;
    }
    if (hi) out.push({ kind: 'H', s, price: bars[s].high, known: s + k });
    if (lo) out.push({ kind: 'L', s, price: bars[s].low, known: s + k });
  }
  return out;
}
// Per-bar re-scan: at bar t the candidate is the latest swing of each kind known by bar t-1; it is 'active' only if no close in
// (known, t-1] went beyond it. A close beyond an active candidate is a break; its label depends on the previous break's direction.
function refEvents(bars, upto) {
  const sw = refSwings(bars, 3), ev = []; let dir = 0;
  for (let t = 0; t <= upto; t++) {
    for (const [kind, d] of [['H', 1], ['L', -1]]) {
      const cand = sw.filter(x => x.kind === kind && x.known <= t - 1).pop(); if (!cand) continue;
      let gone = false; for (let q = cand.known + 1; q <= t - 1; q++) if (d > 0 ? bars[q].close > cand.price : bars[q].close < cand.price) gone = true;
      if (gone) continue;
      if (d > 0 ? bars[t].close > cand.price : bars[t].close < cand.price) { ev.push({ type: dir === -d ? 'CHoCH' : 'BOS', dir: d > 0 ? 'up' : 'down', level: cand.price, t }); dir = d; }
    }
  }
  return { ev, dir };
}
function refSweeps(bars, upto, lookback) {
  const sw = refSwings(bars, 3), out = [];
  for (let t = Math.max(0, upto - lookback + 1); t <= upto; t++) {
    const alive = sw.filter(x => x.known < t && !bars.slice(x.known + 1, t).some(b => x.kind === 'H' ? b.close > x.price : b.close < x.price));
    const bear = alive.filter(x => x.kind === 'H' && bars[t].high > x.price && bars[t].close < x.price).map(x => x.price);
    const bull = alive.filter(x => x.kind === 'L' && bars[t].low < x.price && bars[t].close > x.price).map(x => x.price);
    if (bear.length) out.push({ type: 'bearish', level: Math.max(...bear), t });
    if (bull.length) out.push({ type: 'bullish', level: Math.min(...bull), t });
  }
  return out;
}

// ---------- synthetic series ----------
// Zigzag: legs of 6 bars up and 4 bars down, net drift per cycle = +drift. Peaks and troughs rise steadily when drift > 0.
function zig(n, start, up, down, step) { const c = [start]; for (let k = 1; k < n; k++) { const ph = (k - 1) % (up + down); c.push(c[k - 1] + (ph < up ? step : -step * 1.0)); } return c; }
const upCloses = zig(121, 100, 6, 4, 2);                       // per cycle +12 -8: higher highs and higher lows
const upBars = mk(upCloses);
const topCloses = upCloses.concat(zig(60, upCloses[upCloses.length - 1], 4, 6, 2).slice(1)); // then per cycle +8 -12: lower highs, lower lows
const topBars = mk(topCloses);

t('swing structure on a clear zigzag up-trend: higher highs and higher lows, last two points match the reference swings', () => {
  const i = upBars.length - 1, s = R.swingStructure(upBars, i), ref = refSwings(upBars, 3).filter(x => x.known <= i);
  const hs = ref.filter(x => x.kind === 'H'), ls = ref.filter(x => x.kind === 'L');
  ok(s && s.state === 'up' && s.highLabel === 'HH' && s.lowLabel === 'HL', JSON.stringify(s));
  ok(s.highs[0].price === hs[hs.length - 2].price && s.highs[1].price === hs[hs.length - 1].price, 'highs');
  ok(s.lows[0].price === ls[ls.length - 2].price && s.lows[1].price === ls[ls.length - 1].price, 'lows');
  ok(s.highs[1].price > s.highs[0].price && s.lows[1].price > s.lows[0].price, 'prices rise');
});
t('every break in the up-trend is a BOS up (after the first), and the events equal the independent reference', () => {
  const i = upBars.length - 1, b = R.bosChoch(upBars, i), ref = refEvents(upBars, i);
  ok(b.count === ref.ev.length && b.count > 3, b.count + ' vs ' + ref.ev.length);
  ok(ref.ev.every(e => e.dir === 'up'), 'no break down in a steady up-trend');
  ok(b.direction === 'up' && b.last.type === 'BOS' && b.last.dir === 'up', JSON.stringify(b.last));
  const lr = ref.ev[ref.ev.length - 1]; ok(b.last.level === lr.level && b.last.barsAgo === i - lr.t, 'last event level / bar');
});
t('CHoCH after a top: the first break down after the up-trend is a CHoCH, later breaks down are BOS; structure turns down', () => {
  const i = topBars.length - 1, b = R.bosChoch(topBars, i), ref = refEvents(topBars, i);
  const firstDown = ref.ev.findIndex(e => e.dir === 'down'); ok(firstDown > 0 && ref.ev[firstDown].type === 'CHoCH', 'reference sees a CHoCH');
  ok(ref.ev.slice(firstDown + 1).every(e => e.dir === 'down' && e.type === 'BOS'), 'continuation breaks are BOS');
  ok(b.count === ref.ev.length && b.direction === 'down' && b.last.type === 'BOS' && b.last.dir === 'down', JSON.stringify(b.last));
  const all = R.bosChoch(topBars.slice(0, ref.ev[firstDown].t + 1), ref.ev[firstDown].t);
  ok(all.last.type === 'CHoCH' && all.last.dir === 'down' && all.last.level === ref.ev[firstDown].level && all.last.barsAgo === 0, JSON.stringify(all.last));
  // the break bar really closes below the level and no earlier close since the swing was known did
  const e = ref.ev[firstDown], sw = refSwings(topBars, 3).find(x => x.kind === 'L' && x.price === e.level && x.known < e.t);
  ok(topBars[e.t].close < e.level && topBars.slice(sw.known + 1, e.t).every(x => x.close >= e.level), 'break is the first close beyond');
  const s = R.swingStructure(topBars, i); ok(s.state === 'down' && s.highLabel === 'LH' && s.lowLabel === 'LL', JSON.stringify(s));
});
t('CHoCH level = latest confirmed swing low not yet closed below (up structure); it is a Position bias "Ends if" level', () => {
  const i = upBars.length - 1, b = R.bosChoch(upBars, i), lows = refSwings(upBars, 3).filter(x => x.kind === 'L' && x.known <= i), L = lows[lows.length - 1];
  ok(upBars.slice(L.known + 1).every(x => x.close >= L.price), 'reference low is intact');
  ok(b.chochLevel && b.chochLevel.price === L.price && b.chochLevel.price < upCloses[i], JSON.stringify(b.chochLevel));
  const o = R.outlook(upBars), e = o.endsIf.find(x => x.kind === 'choch');
  ok(e && e.price === L.price && /CHoCH/.test(e.rule), JSON.stringify(o.endsIf));
  const below = o.endsIf.filter(x => x.price < upCloses[i]).map(x => x.price); ok(o.nearest.price === Math.max(...below), 'nearest includes choch');
});
t('liquidity sweep: a bar wicks above an intact swing high and closes back below it → bearish sweep, exact level and wick', () => {
  // up zigzag ending in a down leg, so the last swing high is confirmed and intact; then one bar pierces it and closes below.
  const c = zig(121, 100, 6, 4, 2), bars0 = mk(c), i0 = bars0.length - 1;
  const highs = refSwings(bars0, 3).filter(x => x.kind === 'H' && x.known <= i0), Hs = highs[highs.length - 1];
  ok(bars0.slice(Hs.known + 1).every(x => x.close <= Hs.price), 'swing high intact before the sweep bar');
  const prev = c[c.length - 1], rows = bars0.map(b => [b.open, b.high, b.low, b.close]); rows.push([prev, Hs.price + 3, prev - 0.5, Hs.price - 1]);
  const bars = mkOHLC(rows), i = bars.length - 1, sw = R.sweeps(bars, i, 20), last = sw[sw.length - 1];
  ok(last && last.type === 'bearish' && last.level === Hs.price && last.barsAgo === 0, JSON.stringify(sw));
  const atr = require(path.join(base, 'core', 'indicators.js')).atr(bars.map(b => b.high), bars.map(b => b.low), bars.map(b => b.close), 14)[i];
  near(last.wickAtr, 3 / atr, 1e-4, 'wick in ATR');
  const ref = refSweeps(bars, i, 20); ok(JSON.stringify(ref.map(x => [x.type, x.level, i - x.t])) === JSON.stringify(sw.map(x => [x.type, x.level, x.barsAgo])), 'matches reference');
  // a close ABOVE the level is a break, not a sweep
  rows[rows.length - 1] = [prev, Hs.price + 3, prev - 0.5, Hs.price + 1];
  ok(!R.sweeps(mkOHLC(rows), i, 20).some(x => x.barsAgo === 0), 'a close beyond the level is not a sweep');
  // the sweep sits against a long bias → warning note
  const o = R.outlook(bars); ok(o.bias === 'long' || o.bias === 'leaning-long' ? o.notes.some(n => /bearish liquidity sweep of .* against the bias/.test(n)) : true, o.bias + ' ' + o.notes.join(' | '));
});
t('no repainting: results for bar m use only bars 0..m (every prefix agrees with the full run)', () => {
  const full = R.bosChoch(topBars, topBars.length - 1), refFull = refEvents(topBars, topBars.length - 1).ev;
  for (let m = 30; m < topBars.length; m += 7) {
    const pre = topBars.slice(0, m + 1), b = R.bosChoch(pre, m), refPre = refFull.filter(e => e.t <= m);
    ok(b.count === refPre.length, 'count at ' + m);
    if (b.last) { const e = refPre[refPre.length - 1]; ok(b.last.level === e.level && b.last.type === e.type && b.last.barsAgo === m - e.t, 'last at ' + m); }
    const s1 = R.sweeps(pre, m, 20), s2 = R.sweeps(topBars.slice(0, m + 1).concat(topBars.slice(m + 1)), m, 20);
    ok(JSON.stringify(s1) === JSON.stringify(s2), 'sweeps at ' + m + ' do not depend on later bars');
  }
  ok(full.count === refFull.length, 'full');
});
t('fresh CHoCH against the bias becomes a warning note; a fresh BOS with the bias is marked as confirming', () => {
  const o = R.outlook(upBars); ok(o.bos.last.type === 'BOS' && o.bos.last.dir === 'up', 'up BOS');
  if (o.bias === 'long' || o.bias === 'leaning-long') ok(o.bos.last.barsAgo > 10 || o.structureConfirms === 'BOS', 'confirmation recorded');
  // construct: steady up-trend (long bias), then a sharp drop that closes below the last swing low within the last bars
  const c = upCloses.slice(0, 116), bars0 = mk(c), lows = refSwings(bars0, 3).filter(x => x.kind === 'L' && x.known <= bars0.length - 1), L = lows[lows.length - 1];
  const c2 = c.concat([L.price - 0.6]), bars = mk(c2), o2 = R.outlook(bars), ref = refEvents(bars, bars.length - 1);
  const last = ref.ev[ref.ev.length - 1]; ok(last.type === 'CHoCH' && last.dir === 'down' && last.t === bars.length - 1, JSON.stringify(last));
  ok(o2.bos.last.type === 'CHoCH' && o2.bos.last.barsAgo === 0, JSON.stringify(o2.bos.last));
  if (o2.bias === 'long' || o2.bias === 'leaning-long') ok(o2.notes.some(n => /change of character \(CHoCH\) down happened 0 bar\(s\) ago, against the bias/.test(n)), o2.notes.join(' | '));
  else ok(true);
});
t('real recorded BTCUSDT 4h: engine equals the independent reference; levels sit on the right side of the close', () => {
  const rec = require(path.join(__dirname, 'fixtures', 'binance_recorded_20261218.json')).klines.BTCUSDT['4h'];
  const m4 = { instrumentId: 'BTCUSDT', venue: 'Binance', timeframe: '4h', currency: 'USDT', sourceId: 's' };
  const bb = rec.slice(0, -1).map(k => B.makeBar(m4, k[0], +k[1], +k[2], +k[3], +k[4], +k[5], null)), i = bb.length - 1;
  const b = R.bosChoch(bb, i), ref = refEvents(bb, i);
  ok(b.count === ref.ev.length && b.count > 0, b.count + ' vs ' + ref.ev.length);
  const lr = ref.ev[ref.ev.length - 1]; ok(b.last.type === lr.type && b.last.dir === lr.dir && b.last.level === Math.round(lr.level * 1e4) / 1e4 && b.last.barsAgo === i - lr.t, JSON.stringify(b.last) + ' vs ' + JSON.stringify(lr));
  ok(b.direction === (ref.dir === 1 ? 'up' : 'down'), 'direction');
  if (b.chochLevel) ok(b.direction === 'up' ? b.chochLevel.price <= bb[i].close : b.chochLevel.price >= bb[i].close, 'choch side');
  const sw = R.sweeps(bb, i, 20), rs = refSweeps(bb, i, 20);
  ok(JSON.stringify(sw.map(x => [x.type, x.level, x.barsAgo])) === JSON.stringify(rs.map(x => [x.type, Math.round(x.level * 1e4) / 1e4, i - x.t])), JSON.stringify(sw) + ' vs ' + JSON.stringify(rs));
  const s = R.swingStructure(bb, i); ok(s && ['up', 'down', 'mixed'].includes(s.state), JSON.stringify(s));
  const o = R.outlook(bb); ok(o.version === 'bias-1.3.0' && o.structure && o.bos && Array.isArray(o.sweeps), 'outlook carries structure');
  console.log('      BTCUSDT 4h: structure ' + s.state + ' (' + s.highLabel + '/' + s.lowLabel + '), last ' + b.last.type + ' ' + b.last.dir + ' @ ' + b.last.level + ' ' + b.last.barsAgo + ' bars ago, CHoCH level ' + (b.chochLevel ? b.chochLevel.price : 'none') + ', sweeps ' + sw.length);
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
