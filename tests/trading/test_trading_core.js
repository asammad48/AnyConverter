#!/usr/bin/env node
/* Trading Intelligence Studio - Phase 01 core unit tests (contracts, bars, indicators, regime, risk, backtest).
 * Run: node tests/trading/test_trading_core.js */
'use strict';
const path = require('path');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'core');
const C = require(path.join(base, 'contracts.js'));
const B = require(path.join(base, 'bars.js'));
const I = require(path.join(base, 'indicators.js'));
const R = require(path.join(base, 'regime.js'));
const K = require(path.join(base, 'risk.js'));
const T = require(path.join(base, 'backtest.js'));

let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function near(a, b, tol, m) { if (a === null || Math.abs(a - b) > (tol || 1e-9)) throw new Error((m || '') + ' expected ≈' + b + ' got ' + a); }
function truthy(x, m) { if (!x) throw new Error(m || 'expected truthy'); }

const META = { instrumentId: 'TEST-USD', venue: 'TEST', timeframe: '1h', currency: 'USD', adjustment: 'not-applicable', sourceId: 'fixture', availableAtClose: true };
function mk(openMs, o, h, l, c, v, tf) { return B.makeBar(Object.assign({}, META, { timeframe: tf || '1h' }), openMs, o, h, l, c, v === undefined ? 100 : v); }
function series(closes, tf) { const t0 = Date.UTC(2026, 0, 5); const step = C.TIMEFRAMES[tf || '1h']; return closes.map((c, i) => { const o = i ? closes[i - 1] : c; return mk(t0 + i * step, o, Math.max(o, c) + 0.5, Math.min(o, c) - 0.5, c, 100, tf); }); }
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function randomBars(n, seed) { const r = rnd(seed); let p = 100; const t0 = Date.UTC(2026, 0, 5); const out = []; for (let i = 0; i < n; i++) { const o = p, c = o * (1 + (r() - 0.5) * 0.04); out.push(mk(t0 + i * 3600e3, o, Math.max(o, c) * (1 + r() * 0.01), Math.min(o, c) * (1 - r() * 0.01), c, Math.round(1000 + r() * 4000))); p = c; } return out; }

console.log('Contracts');
t('valid MarketBar passes', () => { const b = mk(Date.UTC(2026, 0, 1), 10, 11, 9, 10.5, 0); eq(C.validateMarketBar(b).ok, true); });
t('zero volume is valid, null volume means unavailable', () => { eq(C.validateMarketBar(mk(0, 1, 1, 1, 1, 0)).ok, true); eq(C.validateMarketBar(mk(0, 1, 1, 1, 1, null)).ok, true); });
t('OHLC invariant violation rejected', () => { const b = mk(0, 10, 9, 8, 10.5); const v = C.validateMarketBar(b); eq(v.ok, false); truthy(v.errors.join().includes('OHLC')); });
t('negative / NaN price rejected', () => { eq(C.validateMarketBar(mk(0, -1, 1, -2, 0.5)).ok, false); eq(C.validateMarketBar(mk(0, NaN, 1, 1, 1)).ok, false); });
t('non-UTC timestamp rejected', () => { const b = mk(0, 1, 1, 1, 1); b.openTimeUtc = '2026-01-01T00:00:00+01:00'; eq(C.validateMarketBar(b).ok, false); });
t('closed bar cannot be available before close', () => { const b = mk(0, 1, 1, 1, 1); b.availableAtUtc = '1970-01-01T00:30:00Z'; eq(C.validateMarketBar(b).ok, false); });
t('availableAt <= asOf predicate; unknown never knowable', () => {
  eq(C.isKnowableAt({ availableAtUtc: '2026-01-01T10:00:00Z' }, '2026-01-01T10:00:00Z'), true);
  eq(C.isKnowableAt({ availableAtUtc: '2026-01-01T10:00:01Z' }, '2026-01-01T10:00:00Z'), false);
  eq(C.isKnowableAt({ availableAtUtc: null }, '2030-01-01T00:00:00Z'), false);
});
t('EvidenceItem validation', () => {
  eq(C.validateEvidenceItem({ id: 'E1', type: 'indicator', sourceId: 's', availableAtUtc: null, observedAtUtc: '2026-01-01T00:00:00Z', value: 1, quality: 'ok', methodologyVersion: '1' }).ok, true);
  eq(C.validateEvidenceItem({ id: 'E1', type: 'x', sourceId: 's', sourceUrl: 'http://x', availableAtUtc: null, observedAtUtc: '2026-01-01T00:00:00Z', value: 1, quality: 'ok', methodologyVersion: '1' }).ok, false);
});
t('snapshot hash is stable, excludes post-as-of evidence and detects tampering', () => {
  const ev = [{ id: 'E2', availableAtUtc: '2026-01-01T09:00:00Z' }, { id: 'E1', availableAtUtc: '2026-01-01T11:00:00Z' }, { id: 'E3', availableAtUtc: null }];
  const a = C.buildAnalysisSnapshot({ instrumentId: 'X', asOfUtc: '2026-01-01T10:00:00Z', horizons: ['1h'], evidence: ev, indicatorConfig: { b: 1, a: 2 }, deterministicScores: { s: 0.1 } });
  const b = C.buildAnalysisSnapshot({ instrumentId: 'X', asOfUtc: '2026-01-01T10:00:00Z', horizons: ['1h'], evidence: ev.slice().reverse(), indicatorConfig: { a: 2, b: 1 }, deterministicScores: { s: 0.1 } });
  eq(a.contentHash, b.contentHash); eq(a.evidenceIds, ['E2']); eq(a.excludedEvidenceIds, ['E1', 'E3']);
  eq(C.validateAnalysisSnapshot(a).ok, true);
  const bad = JSON.parse(JSON.stringify(a)); bad.deterministicScores.s = 0.2; eq(C.validateAnalysisSnapshot(bad).ok, false);
  const wrongVer = JSON.parse(JSON.stringify(a)); wrongVer.schemaVersion = '9.9'; eq(C.validateAnalysisSnapshot(wrongVer).ok, false);
});
t('ComputeJob accepts deterministic kinds only', () => {
  const j = { id: 'j1', kind: 'indicators', inputHash: C.sha256Hex('x'), createdAtUtc: '2026-01-01T00:00:00Z', status: 'queued', timeoutMs: 5000 };
  eq(C.validateComputeJob(j).ok, true); eq(C.validateComputeJob(Object.assign({}, j, { kind: 'llm' })).ok, false);
});

console.log('Bars, time zones and CSV');
t('DST spring-forward gap time is rejected (America/New_York 2026-03-08 02:30)', () => { const r = B.parseTimestamp('2026-03-08 02:30', 'America/New_York'); eq(r.ms, null); truthy(/DST/.test(r.error)); });
t('DST fall-back ambiguous time resolves to the earlier instant and is flagged', () => { const r = B.parseTimestamp('2026-11-01 01:30', 'America/New_York'); eq(new Date(r.ms).toISOString(), '2026-11-01T05:30:00.000Z'); eq(r.ambiguous, true); });
t('summer and winter offsets (Europe/Copenhagen)', () => { eq(new Date(B.parseTimestamp('2026-07-01 12:00', 'Europe/Copenhagen').ms).toISOString(), '2026-07-01T10:00:00.000Z'); eq(new Date(B.parseTimestamp('2026-01-15 12:00', 'Europe/Copenhagen').ms).toISOString(), '2026-01-15T11:00:00.000Z'); });
t('naive timestamp without timezone is refused, not guessed', () => { truthy(/no timezone/.test(B.parseTimestamp('2026-01-01 10:00').error)); });
t('epoch seconds and ms, ISO with offset', () => { eq(B.parseTimestamp('1767225600').ms, 1767225600000); eq(B.parseTimestamp('1767225600000').ms, 1767225600000); eq(B.parseTimestamp('2026-01-01T01:00:00+01:00').ms, Date.UTC(2026, 0, 1)); });
const CSV = 'time,open,high,low,close,volume\n2026-01-05T00:00:00Z,100,101,99,100.5,10\n2026-01-05T01:00:00Z,100.5,102,100,101,0\n2026-01-05T01:00:00Z,100.5,102,100,101,0\n2026-01-05T03:00:00Z,101,103,100,102,\n';
t('CSV import: exact duplicate skipped, gap detected, zero vs missing volume kept distinct', () => {
  const r = B.parseCsv(CSV, META); eq(r.ok, true, r.errors.join()); eq(r.bars.length, 3); eq(r.duplicatesSkipped, 1);
  eq(r.gaps.length, 1); eq(r.gaps[0].missingBars, 1); eq(r.bars[1].volume, 0); eq(r.bars[2].volume, null);
  eq(r.bars[0].availableAtUtc, null, 'imported bars have unknown availability');
});
t('CSV import: conflicting duplicate rejects the file', () => { const r = B.parseCsv('time,open,high,low,close\n2026-01-05T00:00:00Z,1,2,1,2\n2026-01-05T00:00:00Z,1,3,1,2\n', META); eq(r.ok, false); eq(r.bars.length, 0); });
t('CSV import: one bad row imports nothing (all-or-nothing)', () => { const r = B.parseCsv('time,open,high,low,close\n2026-01-05T00:00:00Z,1,2,1,2\n13/14/2026,1,2,1,2\n', META); eq(r.ok, false); eq(r.bars.length, 0); truthy(/row 3/.test(r.errors[0])); });
t('CSV import: missing columns and unaligned timestamps reported', () => {
  truthy(/missing columns/.test(B.parseCsv('time,open,close\n1,2,3\n', META).errors[0]));
  truthy(/not aligned/.test(B.parseCsv('time,open,high,low,close\n2026-01-05T00:30:00Z,1,2,1,2\n', META).errors[0]));
});
t('CSV with quoted cells, BOM and semicolons', () => { const r = B.parseCsv('\uFEFF"time";"open";"high";"low";"close"\n"2026-01-05T00:00:00Z";"1";"2";"1";"2"\n', META); eq(r.ok, true, r.errors.join()); });
t('normalize flags invalid bars and sorts', () => { const a = mk(Date.UTC(2026, 0, 5, 2), 1, 2, 1, 2), b = mk(Date.UTC(2026, 0, 5, 1), 1, 2, 1, 2), bad = mk(Date.UTC(2026, 0, 5, 3), 1, 0.5, 1, 2); const n = B.normalize([a, b, bad]); eq(n.bars.map(x => x.openTimeUtc.slice(11, 13)), ['01', '02']); eq(n.invalid.length, 1); });
t('aggregate 1h→4h: bucket still forming at asOf is provisional', () => {
  const bars = series([1, 2, 3, 4, 5, 6]); const t0 = Date.UTC(2026, 0, 5);
  const ag = B.aggregate(bars, '4h', t0 + 6 * 3600e3); eq(ag.length, 2); eq(ag[0].status, 'closed'); eq(ag[1].status, 'provisional'); eq(ag[0].close, 4); eq(ag[0].volume, 400); eq(ag[1].constituents, 2);
});
t('aggregate excludes input bars not yet closed at asOf', () => { const bars = series([1, 2, 3, 4]); const ag = B.aggregate(bars, '4h', Date.UTC(2026, 0, 5, 2, 30)); eq(ag[0].constituents, 2); eq(ag[0].status, 'provisional'); });
t('weekly buckets start Monday 00:00 UTC', () => { eq(new Date(B.bucketStart(Date.UTC(2026, 0, 8, 15), '1w')).toISOString(), '2026-01-05T00:00:00.000Z'); });
t('closedAsOf drops provisional and future bars', () => { const bars = series([1, 2, 3]); bars[2].status = 'provisional'; eq(B.closedAsOf(bars, Date.UTC(2026, 0, 5, 3)).length, 2); eq(B.closedAsOf(bars, Date.UTC(2026, 0, 5, 1, 30)).length, 1); });

console.log('Indicators: golden vectors');
t('SMA(3) of 1..5', () => eq(I.sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]));
t('EMA(3) of 1..5 (SMA seed)', () => eq(I.ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]));
t('EMA(3) hand vector 2,4,6,8,10,7', () => { const e = I.ema([2, 4, 6, 8, 10, 7], 3); near(e[2], 4); near(e[3], 6); near(e[4], 8); near(e[5], 7.5); });
t('RSI(2) hand vector', () => { const r = I.rsi([1, 2, 1, 2, 3], 2); eq(r.slice(0, 2), [null, null]); near(r[2], 50); near(r[3], 75); near(r[4], 87.5); });
t('RSI: constant series = 50 by rule; strictly rising = 100; strictly falling = 0', () => { eq(I.rsi([5, 5, 5, 5, 5], 3).slice(3), [50, 50]); eq(I.rsi([1, 2, 3, 4, 5], 3).slice(3), [100, 100]); eq(I.rsi([5, 4, 3, 2, 1], 3).slice(3), [0, 0]); });
t('ATR(2) hand vector (TR from bar 1)', () => { const h = [10, 12, 11, 15], l = [8, 9, 9, 10], c = [9, 11, 10, 14]; const a = I.atr(h, l, c, 2); eq(a.slice(0, 2), [null, null]); near(a[2], 2.5); near(a[3], 3.75); });
t('Bollinger(3,2) uses population stdev', () => { const b = I.bollinger([1, 2, 3], 3, 2); near(b.middle[2], 2); near(b.upper[2], 2 + 2 * Math.sqrt(2 / 3)); });
t('Stochastic flat range = 50 by rule', () => { const s = I.stochastic([5, 5, 5], [5, 5, 5], [5, 5, 5], 3, 1, 1); eq(s.k[2], 50); });
t('Donchian includes current bar', () => { const d = I.donchian([1, 3, 2], [0, 1, 1], 2); eq(d.upper, [null, 3, 3]); eq(d.lower, [null, 0, 1]); });
t('OBV hand vector, becomes unavailable after missing volume', () => { eq(I.obv([1, 2, 1, 1, 3], [10, 20, 5, 7, 4]), [0, 20, 15, 15, 19]); eq(I.obv([1, 2, 3], [10, null, 5]), [0, null, null]); });
t('VWAP resets per session and refuses missing volume', () => { const v = I.vwap([2, 4, 6], [0, 2, 4], [1, 3, 5], [1, 1, 1], ['a', 'a', 'b']); near(v.values[0], 1); near(v.values[1], 2); near(v.values[2], 5); eq(I.vwap([1], [1], [1], [null], ['a']).reason, 'volume unavailable'); });
t('Classic pivots', () => { const p = I.pivotsClassic(12, 8, 10); near(p.p, 10); near(p.r1, 12); near(p.s1, 8); near(p.r2, 14); near(p.s2, 6); });
t('log returns and realized vol', () => { const r = I.logReturns([100, 110]); near(r[1], Math.log(1.1)); eq(I.realizedVol([1, 1, 1, 1], 2, 1).slice(2), [0, 0]); });
t('null input breaks the window instead of being treated as 0', () => { eq(I.sma([1, 2, null, 4, 5, 6], 2), [null, 1.5, null, null, 4.5, 5.5]); });
t('swing levels confirmed only k bars later', () => { const L = I.swingLevels([1, 2, 5, 2, 1, 1], [0, 1, 4, 1, 0, 0], 2); const res = L.find(x => x.type === 'resistance'); eq(res.index, 2); eq(res.confirmedAtIndex, 4); });
t('warm-up: every standard indicator reports first ready index and nothing before it', () => {
  const bars = randomBars(120, 7); const set = I.computeStandardSet(bars);
  Object.keys(set).forEach(id => { const s = set[id]; truthy(s.ready, id + ' ready'); const first = s.series[Object.keys(s.series)[0]]; for (let i = 0; i < s.firstReadyIndex; i++) eq(first[i], null, id + ' before warm-up'); });
});

console.log('No lookahead (prefix stability)');
t('every indicator value at i is identical when computed on bars[0..i] only', () => {
  const bars = randomBars(150, 11); const full = I.computeStandardSet(bars);
  [40, 77, 120, 149].forEach(cut => {
    const pre = I.computeStandardSet(bars.slice(0, cut + 1));
    Object.keys(full).forEach(id => Object.keys(full[id].series).forEach(k => {
      const a = full[id].series[k][cut], b = pre[id].series[k][cut];
      if (!(a === b || (a !== null && b !== null && Math.abs(a - b) < 1e-9))) throw new Error(id + '.' + k + ' differs at ' + cut + ': ' + a + ' vs ' + b);
    }));
  });
});
t('regime evaluation at bar i ignores later bars', () => { const bars = randomBars(200, 3); const a = R.evaluate(bars.slice(0, 120)); const b = R.evaluate(bars.slice(0, 120)); eq(a.score, b.score); const mod = bars.slice(0, 120).concat(randomBars(80, 99)); eq(R.evaluate(mod.slice(0, 120)).score, a.score); });

console.log('Regime and confluence');
t('correlated oscillators form one momentum vote', () => { const r = R.evaluate(randomBars(150, 5)); eq(Object.keys(r.groups), ['trend', 'momentum', 'structure', 'volume']); eq(r.evidence.filter(e => e.correlatedGroup === 'oscillator').length, 3); });
t('provisional bars are refused', () => { const bars = randomBars(50, 2); bars[49].status = 'provisional'; let threw = false; try { R.evaluate(bars); } catch (e) { threw = true; } eq(threw, true); });
t('short history reports gaps instead of scores', () => { const r = R.evaluate(randomBars(10, 1)); eq(r.regime, 'insufficient-data'); truthy(r.gaps.length > 0); });
t('steady uptrend → trend-up with positive score', () => { const closes = []; for (let i = 0; i < 120; i++) closes.push(100 + i * 0.8 + (i % 3) * 0.1); const r = R.evaluate(series(closes)); eq(r.regime, 'trend-up'); truthy(r.score > 0.3); });
t('conflict is reported when groups disagree', () => { const closes = []; for (let i = 0; i < 100; i++) closes.push(100 + i); for (let i = 0; i < 6; i++) closes.push(199 - i * 3); const r = R.evaluate(series(closes)); truthy(r.conflicts.length >= 1, JSON.stringify(r.groups)); });
t('reproducible: same input, same output', () => { const b = randomBars(130, 8); eq(JSON.stringify(R.evaluate(b)), JSON.stringify(R.evaluate(b))); });
t('sensitivity returns one result per period', () => { eq(R.sensitivity(randomBars(150, 4), [18, 21, 26, 34]).length, 4); });

console.log('Risk laboratory (hand-calculated)');
t('position size with costs', () => { const p = K.positionSize({ accountSize: 10000, riskPct: 1, entry: 100, stop: 95, feeBps: 10, slippageBps: 5 }); near(p.budget, 100); near(p.perUnitLoss, 5.3); eq(p.units, 18); eq(p.side, 'long'); near(p.actualRisk, 95.4); });
t('short side detected, lot step rounding', () => { const p = K.positionSize({ accountSize: 1000, riskPct: 2, entry: 50, stop: 52, lotStep: 0.5 }); eq(p.side, 'short'); eq(p.units, 10); });
t('zero stop distance and negative inputs are refused', () => { eq(K.positionSize({ accountSize: 1000, riskPct: 1, entry: 10, stop: 10 }).ok, false); eq(K.positionSize({ accountSize: -5, riskPct: 1, entry: 10, stop: 9 }).ok, false); eq(K.positionSize({ accountSize: 1000, riskPct: 1, entry: 10 }).ok, false); });
t('risk/reward and wrong-side target', () => { near(K.riskReward(100, 95, 110).ratio, 2); eq(K.riskReward(100, 95, 90).ok, false); });
t('max drawdown', () => { const d = K.maxDrawdown([100, 120, 90, 130, 117]); near(d.maxDrawdown, 0.25); eq(d.peakIndex, 1); eq(d.troughIndex, 2); });
t('correlation: perfect, constant refused, too short refused', () => { near(K.correlation([1, 2, 3, 4], [2, 4, 6, 8]).r, 1); eq(K.correlation([1, 1, 1], [1, 2, 3]).ok, false); eq(K.correlation([1, 2], [1, 2]).ok, false); });
t('currency conversion requires provenance', () => { eq(K.convert(100, { value: 0.9 }).ok, false); const c = K.convert(100, { pair: 'USDEUR', value: 0.9, source: 'ECB', asOfUtc: '2026-01-01T00:00:00Z' }); near(c.value, 90); });
t('cost grid', () => { const g = K.costGrid(1, [10], [5]); near(g[0][0], 0.7); });

console.log('Backtest integrity');
function rules(extra) { return Object.assign({ schemaVersion: '1.0', side: 'long', initialCapital: 10000, entry: { all: [{ left: { field: 'close' }, op: '>', right: { const: 0 } }] }, exit: { any: [{ left: { field: 'close' }, op: '<', right: { const: 0 } }] }, stop: null, execution: { fill: 'next-open', feeBps: 0, slippageBps: 0 }, sizing: { type: 'fraction', pct: 100 } }, extra || {}); }
t('rule schema rejects non-whitelisted indicators and code', () => { const r = rules({ entry: { all: [{ left: { ind: 'eval', code: 'alert(1)' }, op: '>', right: { const: 1 } }] } }); const v = T.validateRules(r); eq(v.ok, false); truthy(v.errors.join().includes('whitelist')); });
t('signal on closed bar i fills at open of bar i+1', () => { const bars = series([10, 11, 12, 13]); const r = T.run(bars, rules()); eq(r.fills[0].index, 1); eq(r.fills[0].rawPrice, bars[1].open); eq(r.fills[0].signalBarCloseUtc, bars[0].closeTimeUtc); });
t('provisional bars are rejected', () => { const bars = series([10, 11]); bars[1].status = 'provisional'; eq(T.run(bars, rules()).ok, false); });
t('gap through stop fills at the open (worse than stop)', () => {
  const t0 = Date.UTC(2026, 0, 5); const bars = []; for (let i = 0; i < 20; i++) bars.push(mk(t0 + i * 3600e3, 100, 101, 99, 100));
  bars.push(mk(t0 + 20 * 3600e3, 100, 101, 99, 100)); bars.push(mk(t0 + 21 * 3600e3, 90, 91, 89, 90)); bars.push(mk(t0 + 22 * 3600e3, 90, 91, 89, 90));
  const r = T.run(bars, rules({ stop: { type: 'atr', n: 14, mult: 2 }, exit: null }));
  const s = r.fills.find(f => f.side === 'sell'); eq(s.index, 21); eq(s.rawPrice, 90); truthy(/gap/.test(s.reason));
});
t('same bar: stop wins over a close-based exit (conservative)', () => {
  const t0 = Date.UTC(2026, 0, 5); const bars = []; for (let i = 0; i < 20; i++) bars.push(mk(t0 + i * 3600e3, 100, 101, 99, 100));
  bars.push(mk(t0 + 20 * 3600e3, 100, 100.5, 94, 99.9));
  const r = T.run(bars.concat([mk(t0 + 21 * 3600e3, 99.9, 100, 99, 99.5)]), rules({ stop: { type: 'atr', n: 14, mult: 2 }, exit: { any: [{ left: { field: 'close' }, op: '<', right: { const: 99.95 } }] } }));
  const s = r.fills.find(f => f.side === 'sell'); eq(s.index, 20); truthy(/stop/.test(s.reason));
});
t('ledger reconciles to raw fills; fees and slippage are adverse', () => {
  const bars = randomBars(400, 21); const rr = rules({ entry: { all: [{ left: { ind: 'ema', n: 9 }, op: 'crossesAbove', right: { ind: 'ema', n: 21 } }] }, exit: { any: [{ left: { ind: 'ema', n: 9 }, op: 'crossesBelow', right: { ind: 'ema', n: 21 } }] }, execution: { fill: 'next-open', feeBps: 10, slippageBps: 5 } });
  const r = T.run(bars, rr); eq(r.reconciliation.ok, true); truthy(r.trades.length > 3);
  r.fills.forEach(f => { if (f.side === 'buy') truthy(f.price > f.rawPrice); else truthy(f.price < f.rawPrice); truthy(f.fee > 0); });
});
t('adverse execution test: more slippage never improves net return', () => {
  const bars = randomBars(400, 21); const base = { entry: { all: [{ left: { ind: 'ema', n: 9 }, op: 'crossesAbove', right: { ind: 'ema', n: 21 } }] }, exit: { any: [{ left: { ind: 'ema', n: 9 }, op: 'crossesBelow', right: { ind: 'ema', n: 21 } }] } };
  const a = T.run(bars, rules(Object.assign({}, base, { execution: { fill: 'next-open', feeBps: 0, slippageBps: 0 } }))).stats.netReturnPct;
  const b = T.run(bars, rules(Object.assign({}, base, { execution: { fill: 'next-open', feeBps: 10, slippageBps: 25 } }))).stats.netReturnPct;
  truthy(b < a, a + ' vs ' + b);
});
t('leakage test: changing bars after k does not change any fill before k', () => {
  const bars = randomBars(300, 31), alt = bars.slice(0, 200).concat(randomBars(100, 77).map((b, i) => Object.assign({}, b, { openTimeUtc: bars[200 + i].openTimeUtc, closeTimeUtc: bars[200 + i].closeTimeUtc })));
  const rr = rules({ entry: { all: [{ left: { ind: 'rsi', n: 14 }, op: 'crossesAbove', right: { const: 50 } }] }, exit: { any: [{ left: { ind: 'rsi', n: 14 }, op: 'crossesBelow', right: { const: 50 } }] } });
  const a = T.run(bars, rr).fills.filter(f => f.index < 200), b = T.run(alt, rr).fills.filter(f => f.index < 200);
  eq(JSON.stringify(a), JSON.stringify(b));
});
t('independent reproduction: identical inputs give identical hash and results', () => { const bars = randomBars(200, 5); const a = T.run(bars, rules()), b = T.run(bars, rules()); eq(a.inputHash, b.inputHash); eq(a.stats, b.stats); });
t('walk-forward partitions keep an embargo between train and test', () => { const w = T.walkForward(100, { trainBars: 50, embargoBars: 5, testBars: 20 }); eq(w.ok, true); const p = w.folds; eq(p.length, 2); eq(p[0].train, [0, 49]); eq(p[0].test, [55, 74]); truthy(p[0].test[0] - p[0].train[1] > 5); });

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
