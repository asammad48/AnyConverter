#!/usr/bin/env node
/* Timeframes 30m, 1h, 2h, 4h, 6h, 8h, 12h, 1d, 1w and 1M (calendar month).
 * Expected values are computed HERE from raw timestamps and plain arithmetic (independent grouping), never with the engine's
 * own bucketing. Run: node tests/trading/test_timeframes.js */
'use strict';
const path = require('path');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
const C = require(path.join(base, 'core', 'contracts.js')), B = require(path.join(base, 'core', 'bars.js')), BT = require(path.join(base, 'core', 'backtest.js'));
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'mismatch') + ': ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b)); }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
const H = 36e5, D = 864e5;
// Deterministic synthetic hourly series (no randomness): prices from a fixed formula.
function hourly(fromMs, toMs, skip) {
  const meta = { instrumentId: 'SYN-USD', venue: 'Synthetic', timeframe: '1h', currency: 'USD', sourceId: 'synthetic', availableAtClose: true }, out = [];
  for (let ms = fromMs, k = 0; ms < toMs; ms += H, k++) {
    if (skip && skip.has(ms)) continue;
    const o = 100 + (k % 17) * 0.5, c = 100 + ((k + 3) % 17) * 0.5, h = Math.max(o, c) + 1 + (k % 3) * 0.25, l = Math.min(o, c) - 1 - (k % 5) * 0.2;
    out.push(B.makeBar(meta, ms, o, h, l, c, 10 + (k % 7), null));
  }
  return out;
}
// Independent grouping: fixed-length buckets aligned to UTC epoch multiples.
function groupFixed(bars, lenMs) {
  const g = new Map();
  for (const b of bars) { const k = Math.floor(Date.parse(b.openTimeUtc) / lenMs) * lenMs; if (!g.has(k)) g.set(k, []); g.get(k).push(b); }
  return [...g.entries()].sort((a, b) => a[0] - b[0]).map(([k, gs]) => ({ open: new Date(k).toISOString(), o: gs[0].open, h: Math.max(...gs.map(x => x.high)), l: Math.min(...gs.map(x => x.low)), c: gs[gs.length - 1].close, v: gs.reduce((s, x) => s + x.volume, 0), n: gs.length }));
}
const iso = (ms) => new Date(ms).toISOString();

t('all ten timeframes are known; 1M is a calendar month; 2h..12h divide a UTC day', () => {
  eq(Object.keys(C.TIMEFRAMES).sort(), ['12h', '1M', '1d', '1h', '1w', '2h', '30m', '4h', '6h', '8h'].sort());
  for (const tf of ['2h', '6h', '8h', '12h']) ok(D % C.TIMEFRAMES[tf] === 0, tf + ' divides a day');
});
t('2h, 4h, 6h, 8h and 12h aggregates equal an independent epoch-aligned grouping of hourly bars (Jan 2026, 744 h)', () => {
  const from = Date.UTC(2026, 0, 1), to = Date.UTC(2026, 1, 1), hb = hourly(from, to);
  for (const [tf, n] of [['2h', 2], ['4h', 4], ['6h', 6], ['8h', 8], ['12h', 12]]) {
    const agg = B.aggregate(hb, tf, null, { calendar: '24x7' }), exp = groupFixed(hb, n * H);
    eq(agg.length, exp.length, tf + ' count');
    agg.forEach((a, i) => { const e = exp[i];
      eq([a.openTimeUtc, a.open, a.high, a.low, a.close, a.volume, a.constituents, a.complete], [iso(Date.parse(e.open)), e.o, e.h, e.l, e.c, e.v, n, true], tf + ' bar ' + i); });
    eq(agg[0].closeTimeUtc, iso(from + n * H), tf + ' first close');
  }
});
t('a missing hour makes exactly the containing 2h/6h/8h/12h bars partial, never silently complete', () => {
  const from = Date.UTC(2026, 0, 1), miss = Date.UTC(2026, 0, 3, 13), hb = hourly(from, from + 7 * D, new Set([miss]));
  for (const [tf, n] of [['2h', 2], ['6h', 6], ['8h', 8], ['12h', 12]]) {
    const agg = B.aggregate(hb, tf, null, { calendar: '24x7' }), start = Math.floor(miss / (n * H)) * n * H;
    const partial = agg.filter(a => !a.complete).map(a => a.openTimeUtc);
    eq(partial, [iso(start)], tf + ' partial bars');
    eq(agg.find(a => a.openTimeUtc === iso(start)).missingConstituents, [iso(miss)], tf + ' missing listed');
  }
});
t('1M from daily bars: real calendar months (Jan 31, Feb 28, Mar 31 days), UTC 1st 00:00 boundaries, values from independent grouping', () => {
  const meta = { instrumentId: 'SYN-USD', venue: 'Synthetic', timeframe: '1d', currency: 'USD', sourceId: 'synthetic', availableAtClose: true }, db = [];
  for (let ms = Date.UTC(2026, 0, 1), k = 0; ms < Date.UTC(2026, 3, 1); ms += D, k++) db.push(B.makeBar(meta, ms, 50 + k, 52 + k, 49 + k, 51 + k, 1 + k, null));
  const agg = B.aggregate(db, '1M', null, { calendar: '24x7' });
  eq(agg.map(a => [a.openTimeUtc, a.closeTimeUtc, a.constituents, a.expected, a.complete]), [
    ['2026-01-01T00:00:00.000Z', '2026-02-01T00:00:00.000Z', 31, 31, true], ['2026-02-01T00:00:00.000Z', '2026-03-01T00:00:00.000Z', 28, 28, true], ['2026-03-01T00:00:00.000Z', '2026-04-01T00:00:00.000Z', 31, 31, true]]);
  // independent values: month k of daily index ranges [0,31), [31,59), [59,90)
  const rng = [[0, 31], [31, 59], [59, 90]];
  agg.forEach((a, i) => { const [s, e] = rng[i]; eq([a.open, a.high, a.low, a.close, a.volume], [50 + s, 52 + e - 1, 49 + s, 51 + e - 1, (e - s) * (1 + s + 1 + e - 1) / 2], 'month ' + i); });
  ok(C.validateMarketBar(agg[1]).ok, C.validateMarketBar(agg[1]).errors.join(';'));
});
t('1M provider bars: close is the next month start; leap February 2028 has 29 days; a 32-day bar is rejected', () => {
  const meta = { instrumentId: 'BTCUSDT', venue: 'Binance', timeframe: '1M', currency: 'USDT', sourceId: 'binance-spot-rest' };
  const feb = B.makeBar(meta, Date.UTC(2028, 1, 1), 1, 2, 0.5, 1.5, 10, Date.UTC(2028, 5, 1));
  eq([feb.closeTimeUtc, feb.status], ['2028-03-01T00:00:00.000Z', 'closed']); ok(C.validateMarketBar(feb).ok);
  const bad = Object.assign({}, feb, { closeTimeUtc: '2028-03-04T00:00:00.000Z' });
  ok(!C.validateMarketBar(bad).ok, '32-day month must be invalid');
  const forming = B.makeBar(meta, Date.UTC(2026, 11, 1), 1, 2, 0.5, 1.5, 10, Date.UTC(2026, 11, 18));
  eq(forming.status, 'provisional', 'current month is still forming');
});
t('gap detection counts whole calendar months (Jan then Apr = 2 missing) and weeks', () => {
  const meta = { instrumentId: 'X', venue: 'V', timeframe: '1M', currency: 'USD', sourceId: 's' };
  const n = B.normalize([B.makeBar(meta, Date.UTC(2026, 0, 1), 1, 2, 0.5, 1, 1, null), B.makeBar(meta, Date.UTC(2026, 3, 1), 1, 2, 0.5, 1, 1, null)], { calendar: '24x7' });
  eq(n.gaps.map(g => g.missingBars), [2]);
  const w = Object.assign({}, meta, { timeframe: '1w' });
  const n2 = B.normalize([B.makeBar(w, Date.UTC(2026, 0, 5), 1, 2, 0.5, 1, 1, null), B.makeBar(w, Date.UTC(2026, 0, 26), 1, 2, 0.5, 1, 1, null)], { calendar: '24x7' });
  eq(n2.gaps.map(g => g.missingBars), [2]);
});
t('NYSE month: February 2026 opens on the first session (Feb 2, 09:30 New York) and closes after the last (Feb 27, 16:00); Presidents Day excluded', () => {
  const c = B.CALENDARS.xnys, start = c.bucket(Date.UTC(2026, 1, 10, 15), '1M');
  eq(iso(start), '2026-02-02T14:30:00.000Z'); eq(iso(c.bucketEnd(start, '1M')), '2026-02-27T21:00:00.000Z');
  // independent count: weekdays in Feb 2026 = 20, minus Presidents Day (Mon Feb 16) = 19 sessions
  let wd = 0; for (let d = 1; d <= 28; d++) { const x = new Date(Date.UTC(2026, 1, d)).getUTCDay(); if (x !== 0 && x !== 6) wd++; }
  eq(c.expected(start, '1M', '1d'), wd - 1);
});
t('NYSE 2h/6h/8h/12h slots start at the 09:30 open and stop at the close (half-day sessions shortened)', () => {
  const c = B.CALENDARS.xnys, day = Date.UTC(2026, 2, 10);
  eq(c.slots(day, '2h').map(iso), ['2026-03-10T13:30:00.000Z', '2026-03-10T15:30:00.000Z', '2026-03-10T17:30:00.000Z', '2026-03-10T19:30:00.000Z']);
  eq(c.slots(day, '6h').map(iso), ['2026-03-10T13:30:00.000Z', '2026-03-10T19:30:00.000Z']);
  eq(c.slots(day, '8h').length, 1); eq(c.slots(day, '12h').length, 1);
  eq(iso(c.bucketEnd(Date.UTC(2026, 2, 10, 19, 30), '6h')), '2026-03-10T20:00:00.000Z');
});
t('annualisation: 24/7 2h = 4380, 6h = 1460, 8h = 1095, 12h = 730, 1M = 12; NYSE 2h = 1008, 6h = 504, 1M = 12', () => {
  eq([BT.annualization('2h').periodsPerYear, BT.annualization('6h').periodsPerYear, BT.annualization('8h').periodsPerYear, BT.annualization('12h').periodsPerYear, BT.annualization('1M').periodsPerYear], [4380, 1460, 1095, 730, 12]);
  eq([BT.annualization('2h', 'xnys').periodsPerYear, BT.annualization('6h', 'xnys').periodsPerYear, BT.annualization('1M', 'xnys').periodsPerYear], [1008, 504, 12]);
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
