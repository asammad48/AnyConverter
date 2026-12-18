#!/usr/bin/env node
/* Parity of the indicator engine against an independent reference implementation (technicalindicators 3.1.0).
 * The reference is NOT a repo dependency. Point TIS_REF_MODULE at an installed copy, e.g.
 *   npm install --prefix /tmp/ref technicalindicators@3.1.0
 *   TIS_REF_MODULE=/tmp/ref/node_modules/technicalindicators node tests/trading/test_indicator_parity.js
 * Without it the suite reports NOT_TESTED and exits with code 2. */
'use strict';
const path = require('path');
const I = require(path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'core', 'indicators.js'));
let TI;
try { TI = require(process.env.TIS_REF_MODULE || 'technicalindicators'); } catch (e) { console.log('NOT_TESTED: reference library not installed (set TIS_REF_MODULE)'); process.exit(2); }

let s = 1; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const N = 600, h = [], l = [], c = [], v = []; let p = 100;
for (let i = 0; i < N; i++) { const op = p, cl = op * (1 + (r() - 0.5) * 0.04); c.push(cl); h.push(Math.max(op, cl) * (1 + r() * 0.01)); l.push(Math.min(op, cl) * (1 - r() * 0.01)); v.push(Math.round(1000 + r() * 5000)); p = cl; }
// TIS_PARITY_DATA=binance: the same checks on RECORDED real Binance BTCUSDT 4h candles (tests/trading/fixtures/binance_recorded_20261218.json).
if (process.env.TIS_PARITY_DATA === 'binance') {
  const rec = require(path.join(__dirname, 'fixtures', 'binance_recorded_20261218.json')).klines.BTCUSDT['4h'];
  h.length = l.length = c.length = v.length = 0;
  rec.forEach(k => { h.push(+k[2]); l.push(+k[3]); c.push(+k[4]); v.push(+k[5]); });
  console.log('Data: recorded Binance BTCUSDT 4h, ' + c.length + ' candles');
}
// Tolerances: 1e-9 for exact formulas. RSI 0.005 because the reference rounds RSI to 2 decimals.
const cases = [];
function cmp(name, ours, ref, tol) {
  const a = ours.filter(x => x !== null), n = Math.min(a.length, ref.length);
  const ta = a.slice(a.length - n), tb = ref.slice(ref.length - n); let maxd = 0;
  for (let i = 0; i < n; i++) maxd = Math.max(maxd, Math.abs(ta[i] - tb[i]));
  const ok = maxd <= tol && n > 400; cases.push(ok);
  console.log((ok ? '  ✓ ' : '  ✗ ') + name.padEnd(16) + ' n=' + n + ' max|diff|=' + maxd.toExponential(2) + ' tol=' + tol);
}
cmp('SMA(20)', I.sma(c, 20), TI.SMA.calculate({ period: 20, values: c }), 1e-9);
cmp('EMA(21)', I.ema(c, 21), TI.EMA.calculate({ period: 21, values: c }), 1e-9);
cmp('RSI(14)', I.rsi(c, 14), TI.RSI.calculate({ period: 14, values: c }), 0.005);
const m = I.macd(c, 12, 26, 9), tm = TI.MACD.calculate({ values: c, fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, SimpleMAOscillator: false, SimpleMASignal: false });
cmp('MACD line', m.macd, tm.map(x => x.MACD), 1e-9);
cmp('MACD signal', m.signal, tm.filter(x => x.signal !== undefined).map(x => x.signal), 1e-9);
cmp('ATR(14)', I.atr(h, l, c, 14), TI.ATR.calculate({ high: h, low: l, close: c, period: 14 }), 1e-9);
const b = I.bollinger(c, 20, 2), tb = TI.BollingerBands.calculate({ period: 20, stdDev: 2, values: c });
cmp('Bollinger upper', b.upper, tb.map(x => x.upper), 1e-9);
cmp('Bollinger lower', b.lower, tb.map(x => x.lower), 1e-9);
cmp('Stoch %K(14,1)', I.stochastic(h, l, c, 14, 1, 3).k, TI.Stochastic.calculate({ high: h, low: l, close: c, period: 14, signalPeriod: 3 }).map(x => x.k), 1e-9);
const a = I.adx(h, l, c, 14), ta = TI.ADX.calculate({ high: h, low: l, close: c, period: 14 });
cmp('ADX(14)', a.adx, ta.map(x => x.adx), 1e-9);
cmp('+DI(14)', a.plusDI, ta.map(x => x.pdi), 1e-9);
cmp('-DI(14)', a.minusDI, ta.map(x => x.mdi), 1e-9);
cmp('OBV', I.obv(c, v), TI.OBV.calculate({ close: c, volume: v }), 1e-9);
const failed = cases.filter(x => !x).length;
console.log('\n' + (cases.length - failed) + '/' + cases.length + ' parity checks passed');
process.exit(failed ? 1 : 0);
