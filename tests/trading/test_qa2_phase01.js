#!/usr/bin/env node
/* Phase 01 independent QA, correction cycle 2: engine tests QA2-01 … QA2-25.
 * Each block checks computed values, versions, provenance or transaction outcomes (never only a message).
 * Run: node tests/trading/test_qa2_phase01.js      ADV_LOG=<file> writes a PASS/FAIL log; exit 1 on any failure. */
'use strict';
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
const C = require(path.join(base, 'core', 'contracts.js'));
const B = require(path.join(base, 'core', 'bars.js'));
const I = require(path.join(base, 'core', 'indicators.js'));
const R = require(path.join(base, 'core', 'regime.js'));
const K = require(path.join(base, 'core', 'risk.js'));
const T = require(path.join(base, 'core', 'backtest.js'));
const J = require(path.join(base, 'core', 'journal.js'));
const S = require(path.join(base, 'storage', 'store.js'));

let pass = 0, fail = 0; const results = [];
async function t(id, name, fn) {
  try { await fn(); pass++; results.push('PASS ' + id + ' ' + name); console.log('  ✓ ' + id + ' ' + name); }
  catch (e) { fail++; const m = String(e && e.message || e).split('\n')[0]; results.push('FAIL ' + id + ' ' + name + ' :: ' + m); console.log('  ✗ ' + id + ' ' + name + '\n      ' + m); }
}
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
function near(a, b, m, tol) { if (typeof a !== 'number' || Math.abs(a - b) > (tol || 1e-9)) throw new Error((m || '') + ' expected ≈' + b + ' got ' + a); }
function fn(o, name) { if (typeof o[name] !== 'function') throw new Error(name + ' is not implemented'); return o[name]; }
const H = 36e5, iso = ms => new Date(ms).toISOString();
const META = { instrumentId: 'X', venue: 'V', timeframe: '1h', currency: 'USD', adjustment: 'not-applicable', sourceId: 's' };
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
// Bars available at their close (declared), so availability is known unless a test changes it.
function walk(n, seed, startMs, tf, metaExtra) {
  const r = rnd(seed); let p = 100; const out = []; const step = C.TIMEFRAMES[tf || '1h'];
  for (let i = 0; i < n; i++) { const o = p, c = o * (1 + (r() - 0.5) * 0.03); out.push(B.makeBar(Object.assign({}, META, { timeframe: tf || '1h', availableAtClose: true }, metaExtra || {}), (startMs || Date.UTC(2026, 0, 5)) + i * step, o, Math.max(o, c) * 1.002, Math.min(o, c) * 0.998, c, 100)); p = c; }
  return out;
}
function rules(extra) { return Object.assign({ schemaVersion: '1.0', side: 'long', initialCapital: 10000, entry: { all: [{ left: { ind: 'ema', n: 5 }, op: 'crossesAbove', right: { ind: 'ema', n: 12 } }] }, exit: { any: [{ left: { ind: 'ema', n: 5 }, op: 'crossesBelow', right: { ind: 'ema', n: 12 } }] }, stop: null, execution: { fill: 'next-open', feeBps: 10, slippageBps: 5 }, sizing: { type: 'fraction', pct: 100 } }, extra || {}); }
const T0 = Date.UTC(2026, 0, 5, 0), T1 = iso(Date.UTC(2026, 0, 5, 2)), T2 = iso(Date.UTC(2026, 0, 6, 0)), T3 = iso(Date.UTC(2026, 0, 7, 0));
function obsBar(observedAtUtc, close, nowMs) { return B.makeBar(Object.assign({}, META, { observedAtUtc: observedAtUtc }), T0, 100, 110, 90, close, 5, nowMs); }

(async () => {
  console.log('Work package A — historical data integrity');
  await t('QA2-01', 'first observation is immutable; last observation is tracked separately on refresh', () => {
    const first = obsBar(T1, 105), again = obsBar(T2, 105);
    eq(first.firstObservedAtUtc, T1, 'first observation set on receipt'); eq(first.lastObservedAtUtc, T1, 'last observation set on receipt');
    const m = B.mergeRefresh([first], [again]).bars[0];
    eq(m.firstObservedAtUtc, T1, 'unchanged candle keeps its first observation'); eq(m.lastObservedAtUtc, T2, 'last observation updated');
    eq(B.closedAsOf([m], Date.parse(T1) + 60e3).length, 1, 'strict replay between the two observations still sees the candle');
    // A candle first seen while forming is known as CLOSED only from the poll that saw it closed.
    const forming = obsBar(iso(T0 + 30 * 60e3), 103, T0 + 30 * 60e3), closed = obsBar(T2, 105);
    const m2 = B.mergeRefresh([forming], [closed]).bars[0];
    eq(m2.firstObservedAtUtc, T2, 'closed values first observed at the poll after the close');
  });
  await t('QA2-02', 'revised candles keep a version history (values and observation times per version)', () => {
    const m1 = B.mergeRefresh([obsBar(T1, 105)], [obsBar(T2, 107)]).bars[0];
    ok(Array.isArray(m1.versions), 'versions array'); eq(m1.versions.length, 2, 'two versions');
    eq([m1.versions[0].close, m1.versions[0].firstObservedAtUtc, m1.versions[0].lastObservedAtUtc], [105, T1, T1], 'version 1 values and observation');
    eq([m1.versions[1].close, m1.versions[1].firstObservedAtUtc], [107, T2], 'version 2 values and observation');
    eq(m1.close, 107, 'current values are the latest version'); eq(m1.versionId, m1.versions[1].versionId, 'current version id');
    ok(m1.versions[0].versionId !== m1.versions[1].versionId, 'distinct version ids');
    const m2 = B.mergeRefresh([m1], [obsBar(T3, 107)]).bars[0];
    eq(m2.versions.length, 2, 'identical refresh adds no version'); eq(m2.versions[1].lastObservedAtUtc, T3, 'latest version last observation');
    const m3 = B.mergeRefresh([m2], [obsBar(iso(Date.UTC(2026, 0, 8)), 104)]).bars[0];
    eq(m3.versions.map(v => v.close), [105, 107, 104], 'third revision appended');
  });
  await t('QA2-03', 'the as-of resolver returns the vintage known at each moment, and every engine uses it', () => {
    const resolve = fn(B, 'resolveAsOf');
    const m = B.mergeRefresh([obsBar(T1, 105)], [obsBar(T2, 107)]).bars[0];
    eq(resolve(m, Date.parse(T1) + 1, 'strict').close, 105, 'before the revision'); eq(resolve(m, Date.parse(T2) + 1, 'strict').close, 107, 'after the revision');
    eq(resolve(m, Date.parse(T1) - 1, 'strict'), null, 'not known before its first observation (strict)');
    eq(resolve(m, Date.parse(T1) + 1, 'assumed').close, 105, 'assumption mode never back-dates a revision');
    eq(B.closedAsOf([m], Date.parse(T1) + 1)[0].close, 105, 'closedAsOf uses the resolver');
    // Indicators and regime at an as-of time are computed from the vintage known then.
    const bars = walk(80, 7, Date.UTC(2026, 0, 1)), revAt = bars[79].closeTimeUtc, k = 70;
    const fresh = Object.assign({}, bars[k], { close: bars[k].close * 1.2, high: bars[k].close * 1.25, observedAtUtc: revAt });
    const merged = B.mergeRefresh(bars, [B.makeBar(Object.assign({}, META, { observedAtUtc: revAt }), Date.parse(bars[k].openTimeUtc), fresh.open, fresh.high, fresh.low, fresh.close, 100)]).bars;
    const asOf = Date.parse(bars[75].closeTimeUtc);
    const then = B.closedAsOf(merged, asOf).map(b => b.close), orig = bars.slice(0, 76).map(b => b.close);
    eq(then, orig, 'closes known at the as-of moment are the original vintage');
    eq(R.evaluate(B.closedAsOf(merged, asOf)).score, R.evaluate(bars.slice(0, 76)).score, 'regime score uses the original vintage');
    // Autopsy evidence at entry uses the vintage known at entry.
    const fills = [{ id: 'a', instrumentId: 'X', side: 'buy', qty: 1, price: 100, fee: 0, currency: 'USD', timeUtc: bars[76].openTimeUtc, source: 'import' },
      { id: 'b', instrumentId: 'X', side: 'sell', qty: 1, price: 101, fee: 0, currency: 'USD', timeUtc: bars[78].openTimeUtc, source: 'import' }];
    const L = J.ledger(fills), au = J.autopsy(L.trades[0], fills, merged, null, []);
    eq(au.evidenceAtEntry.score, R.evaluate(bars.slice(0, 76)).score, 'autopsy evidence at entry from the original vintage');
  });
  await t('QA2-04', 'version histories are bounded by an explicit retention budget and persist through storage', async () => {
    ok(S.LIMITS && S.LIMITS.maxVersionsPerBar >= 2 && S.LIMITS.maxCacheEntries >= 1 && S.LIMITS.maxCacheBytes > 0, 'storage limits are declared');
    let m = obsBar(T1, 100);
    for (let k = 1; k <= 6; k++) m = B.mergeRefresh([m], [obsBar(iso(Date.UTC(2026, 0, 6 + k)), 100 + k)], { maxVersions: 3 }).bars[0];
    eq(m.versions.length, 3, 'at most maxVersions kept'); eq(m.versions[0].close, 100, 'the original vintage is always kept'); eq(m.versions[2].close, 106, 'latest kept');
    ok(Array.isArray(m.droppedVersions) && m.droppedVersions.length === 1, 'dropped versions are recorded as an unknown interval');
    const gapMs = Date.parse(m.droppedVersions[0].fromUtc) + 1;
    eq(B.resolveAsOf(m, gapMs, 'strict'), null, 'a moment whose vintage was dropped is reported unknown, not guessed');
    // Persistence through the store (memory fallback in Node) keeps every version and observation time.
    await S.put('cache', 'qa2|X|1h', { bars: [m], savedAtUtc: T3 });
    const back = await S.get('cache', 'qa2|X|1h');
    eq(back.bars[0].versions, m.versions, 'versions round-trip'); eq(back.bars[0].firstObservedAtUtc, T1, 'first observation round-trips');
    // Cache budget: the oldest entries are evicted beyond maxCacheEntries.
    const prune = fn(S, 'pruneCache');
    const keep = S.LIMITS.maxCacheEntries;
    for (let i = 0; i < keep + 3; i++) await S.put('cache', 'qa2-budget|' + i, { bars: [], savedAtUtc: iso(Date.UTC(2026, 0, 1) + i * H) });
    const report = await prune();
    const left = (await S.all('cache')).length;
    ok(left <= keep, 'cache entries within budget after pruning (' + left + ' > ' + keep + ')'); ok(report.evicted >= 3, 'evictions reported');
  });
  await t('QA2-05', 'no availability claim when availability cannot be established', () => {
    const p = C.buildEvidencePacket({ instrumentId: 'X', asOfUtc: T2, mode: 'strict', horizons: ['1h'], evidence: [], methodology: {}, datasets: [], provenance: {}, scores: {}, conflicts: [], gaps: [] });
    const v = C.verifyPacket(p);
    eq(v.ok, false, 'an empty packet is not reported as verified'); eq(v.status, 'no-evidence', 'status says nothing could be checked');
    const bar = B.makeBar(Object.assign({}, META), T0, 1, 2, 1, 2, 1); // no stated or observed availability
    eq(bar.availableAtUtc, null); eq(bar.firstObservedAtUtc, undefined, 'no observation time invented');
    eq(B.closedAsOf([bar], Date.UTC(2027, 0, 1)).length, 0, 'strict never uses it');
  });

  console.log('Work package B — backtesting integrity');
  await t('QA2-06', 'strict and assumption backtests enforce availability at each decision time and record assumptions', () => {
    const bars = walk(100, 3, Date.UTC(2026, 0, 5));
    // The last 50 bars were published 10 hours after their close (stated by the source).
    const late = bars.map((b, i) => i >= 50 ? Object.assign({}, b, { availableAtUtc: iso(Date.parse(b.closeTimeUtc) + 10 * H) }) : b);
    const s = T.run(late, rules(), { mode: 'strict' });
    ok(s.ok, (s.errors || []).join()); ok(s.availability, 'availability report');
    eq(s.availability.mode, 'strict'); eq(s.availability.decisionsEvaluated, 50, 'decisions with data known at the decision time');
    eq(s.availability.decisionsSkippedUnavailable, 49, 'decisions whose data was not yet published');
    ok(s.fills.every(f => f.index <= 50), 'no trade decided on data not yet available');
    // Unknown availability: strict refuses every decision; assumption mode trades and records each assumed bar.
    const unknown = bars.map(b => Object.assign({}, b, { availableAtUtc: null }));
    const s2 = T.run(unknown, rules(), { mode: 'strict' }), a2 = T.run(unknown, rules(), { mode: 'assumed' });
    eq(s2.availability.decisionsEvaluated, 0, 'strict: nothing known'); eq(s2.fills.length, 0, 'strict: no fills');
    eq(a2.availability.assumedBars, 100, 'every assumed bar counted');
    eq(a2.availability.assumptionRuns, [{ fromOpenUtc: bars[0].openTimeUtc, toOpenUtc: bars[99].openTimeUtc, bars: 100, assumption: 'available at bar close' }], 'assumptions recorded completely');
    eq(a2.fills.map(f => [f.index, f.side]), T.run(bars, rules(), { mode: 'strict' }).fills.map(f => [f.index, f.side]), 'assumption mode = close-time availability');
  });
  await t('QA2-07', 'revised values never reach decisions made before the revision was observed', () => {
    const bars = walk(160, 11, Date.UTC(2026, 0, 5));
    const base = T.run(bars, rules(), { mode: 'strict' });
    // Revise bar 60 sharply; the revision is first observed at the close of bar 120.
    const k = 60, revAt = bars[120].closeTimeUtc, b = bars[k], nc = b.close * 1.12;
    const fresh = B.makeBar(Object.assign({}, META, { observedAtUtc: revAt }), Date.parse(b.openTimeUtc), b.open, nc * 1.001, b.low, nc, 100);
    const merged = B.mergeRefresh(bars, [fresh]).bars;
    const finalValues = merged.map(x => Object.assign({}, x, { versions: undefined, availableAtUtc: x.closeTimeUtc }));
    const naive = T.run(finalValues, rules(), { mode: 'strict' }), pit = T.run(merged, rules(), { mode: 'strict' });
    const early = r => r.fills.filter(f => f.index <= 121).map(f => [f.index, f.side, +f.price.toFixed(6)]);
    ok(JSON.stringify(early(naive)) !== JSON.stringify(early(base)), 'precondition: the revision changes decisions if back-dated');
    eq(early(pit), early(base), 'point-in-time replay matches what was knowable before the revision');
    ok(pit.availability.revisionViews >= 2, 'replay used more than one data vintage');
  });
  await t('QA2-07b', 'aggregated horizons (4h, 1d, 1w) carry point-in-time versions built from their constituents', () => {
    const M = Object.assign({}, META, { observedAtUtc: '2026-01-07T00:00:00.000Z' }), d = Date.UTC(2026, 0, 5);
    let hs = []; for (let i = 0; i < 24; i++) hs.push(B.makeBar(M, d + i * H, 10, 11, 9, 10, 1));
    hs = B.mergeRefresh(hs, [B.makeBar(Object.assign({}, M, { observedAtUtc: '2026-01-09T00:00:00.000Z' }), d + 5 * H, 10, 20, 9, 10, 1)]).bars;
    const agg = B.aggregate(hs, '1d', Date.UTC(2026, 0, 10))[0];
    eq(agg.versions.map(v => [v.versionId, v.high, v.firstObservedAtUtc]), [['v1', 11, '2026-01-07T00:00:00.000Z'], ['v2', 20, '2026-01-09T00:00:00.000Z']], 'aggregate versions');
    eq([B.resolveAsOf(agg, Date.UTC(2026, 0, 8), 'strict').high, B.resolveAsOf(agg, Date.UTC(2026, 0, 9, 1), 'strict').high], [11, 20], 'resolver on the aggregate');
  });
  await t('QA2-08', 'gap-aware execution: a signal whose next bar is missing is not filled across the gap; gaps are reported', () => {
    const full = walk(200, 5, Date.UTC(2026, 0, 5)), r0 = T.run(full, rules(), { mode: 'strict' });
    const entry = r0.fills.find(f => f.side === 'buy'); ok(entry, 'precondition: an entry exists');
    const gapIx = entry.index; // remove the bar the entry would fill on
    const gapped = full.filter((_, i) => i !== gapIx);
    const g = T.run(gapped, rules(), { mode: 'strict', calendar: '24x7' });
    ok(g.gaps, 'gap report'); ok(g.gaps.signalsSkippedForGap >= 1, 'signal before the gap skipped');
    ok(!g.fills.some(f => f.timeUtc === full[gapIx + 1].openTimeUtc && f.reason === 'entry rules met' && f.signalBarCloseUtc === full[gapIx - 1].closeTimeUtc), 'not filled after the gap');
    ok(g.gaps.decisionsWithGapInLookback > 0, 'decisions whose indicator window spans a gap are counted');
    const n = T.run(gapped, rules(), { mode: 'strict', calendar: '24x7', gapPolicy: 'next-available' });
    const late = n.fills.find(f => f.signalBarCloseUtc === full[gapIx - 1].closeTimeUtc); ok(late && late.afterGap === true, 'next-available policy fills and flags the fill');
    // Returns never span a missing period.
    const ret = fn(B, 'contiguousReturns')(gapped, '24x7');
    eq(ret.length, gapped.length - 2, 'one return dropped for the gap');
    ok(!ret.some(x => x.fromOpenUtc === full[gapIx - 1].openTimeUtc), 'no return spans the missing bar');
  });
  await t('QA2-09', 'entries whose calculated protective stop is invalid (≤ 0) are rejected before execution', () => {
    // Wide-range bars (true range about 60 % of price): 50 x ATR(14) puts the computed stop far below zero.
    const bars = walk(300, 9, Date.UTC(2026, 0, 5)).map(x => Object.assign({}, x, { high: Math.max(x.open, x.close) * 1.3, low: Math.min(x.open, x.close) * 0.7 }));
    ok(T.run(bars, rules(), { mode: 'strict' }).fills.length > 0, 'precondition: the rules trade on these bars without a stop');
    const r = T.run(bars, rules({ stop: { type: 'atr', n: 14, mult: 50 } }), { mode: 'strict' });
    ok(r.ok); eq(r.fills.length, 0, 'no entry with a negative stop'); ok(r.rejectedEntries && r.rejectedEntries.length > 0, 'rejected entries listed');
    ok(r.rejectedEntries.every(x => x.stopPrice <= 0 && /stop/.test(x.reason)), 'reason and computed stop recorded');
  });
  await t('QA2-10', 'strategy and benchmark pay identical terminal execution costs', () => {
    const bars = walk(60, 4, Date.UTC(2026, 0, 5));
    const rl = rules({ execution: { fill: 'next-open', feeBps: 100, slippageBps: 50 } });
    const r = T.run(bars, rl, { mode: 'strict', forceExitAtEnd: true });
    const q = 10000 / (bars[0].open * 1.005 * 1.01), expect = q * bars[59].close * 0.995 * 0.99;
    near(r.benchmark[59], expect, 'benchmark final value pays exit slippage and fee', 1e-6);
    const r2 = T.run(bars, rl, { mode: 'strict', forceExitAtEnd: false });
    near(r2.benchmark[59], q * bars[59].close, 'without a forced exit both are marked at close without exit costs', 1e-6);
    ok(/benchmark/.test(r.assumptions.terminal) && /strategy/.test(r.assumptions.terminal), 'terminal policy stated for both');
  });
  await t('QA2-11', 'the result hash covers every computation-affecting option and input field', () => {
    const bars = walk(80, 2, Date.UTC(2026, 0, 5)), h = o => T.run(bars, rules(), Object.assign({ mode: 'strict' }, o)).inputHash;
    const h0 = h({});
    [{ forceExitAtEnd: true }, { tradeFromIndex: 5 }, { periodsPerYear: 252 }, { seed: 7 }, { mode: 'assumed' }, { gapPolicy: 'next-available' }, { calendar: 'xnys' }]
      .forEach(o => ok(h(o) !== h0, 'hash changes with ' + JSON.stringify(o)));
    const vol = bars.map((b, i) => i === 10 ? Object.assign({}, b, { volume: 999 }) : b);
    ok(T.run(vol, rules(), { mode: 'strict' }).inputHash !== h0, 'hash changes with volume');
  });
  await t('QA2-12', 'annualization follows the exchange calendar', () => {
    const a = fn(T, 'annualization');
    eq([a('1h', 'xnys').periodsPerYear, a('4h', 'xnys').periodsPerYear, a('1d', 'xnys').periodsPerYear, a('1w', 'xnys').periodsPerYear, a('30m', 'xnys').periodsPerYear], [1764, 504, 252, 52, 3276]);
    eq([a('1h', '24x7').periodsPerYear, a('1d', '24x7').periodsPerYear, a('1w', '24x7').periodsPerYear], [8760, 365, 52]);
    const r = T.run(walk(80, 2, Date.UTC(2026, 0, 5)), rules(), { mode: 'strict', calendar: 'xnys' });
    ok(/1764/.test(r.assumptions.annualization), 'run uses the calendar convention: ' + r.assumptions.annualization);
  });

  console.log('Work package C — candle aggregation and exchange calendars');
  const day = Date.UTC(2026, 0, 6);
  const hours = (n, skip, dup) => { const out = []; for (let i = 0; i < n; i++) { if (i === skip) continue; out.push(B.makeBar(Object.assign({}, META, { availableAtClose: true }), day + i * H, 1, 2, 1, 1.5, 1)); if (i === dup) out.push(B.makeBar(Object.assign({}, META, { availableAtClose: true }), day + i * H, 1, 2, 1, 1.5, 1)); } return out; };
  await t('QA2-13', 'aggregation checks the exact constituent timestamps; duplicates and off-slot bars never complete a bucket', () => {
    const dupe = B.aggregate(hours(24, 5, 6), '1d', day + 2 * 864e5)[0];
    eq([dupe.complete, dupe.constituents], [false, 23], 'duplicate hour cannot replace the missing one');
    eq(dupe.missingConstituents, [iso(day + 5 * H)], 'missing slot named exactly');
    const off = hours(24); off[3] = Object.assign({}, off[3], { openTimeUtc: iso(day + 3 * H + 30 * 60e3), closeTimeUtc: iso(day + 4 * H + 30 * 60e3) });
    const a = B.aggregate(off, '1d', day + 2 * 864e5)[0];
    eq(a.complete, false, 'an off-slot bar does not count'); eq(a.unexpectedConstituents, 1);
    eq(B.aggregate(hours(24), '1d', day + 2 * 864e5)[0].complete, true, 'control: a full day is complete');
  });
  await t('QA2-14', 'incomplete status propagates through every aggregation level', () => {
    const h4 = B.aggregate(hours(24, 7), '4h', day + 2 * 864e5);
    eq(h4.map(b => b.complete), [true, false, true, true, true, true], '4h bars');
    const d1 = B.aggregate(h4, '1d', day + 2 * 864e5)[0];
    eq([d1.complete, d1.incompleteConstituents], [false, 1], 'daily bar built from an incomplete 4h bar is incomplete');
  });
  const NY = 'America/New_York', meta1h = Object.assign({}, META, { calendar: 'xnys', timeZone: NY }), csv = rows => 'time,open,high,low,close\n' + rows.map(r => r + ',1,2,1,1.5').join('\n');
  await t('QA2-15', 'weekend and after-hours bars are rejected on the NYSE regular-session calendar', () => {
    ok(B.parseCsv(csv(['2026-01-05 09:30', '2026-01-05 10:30']), meta1h).ok, 'control: regular session accepted');
    const sat = B.parseCsv(csv(['2026-01-10 10:30']), meta1h); eq(sat.ok, false, 'Saturday rejected'); ok(/closed|weekend/i.test(sat.errors[0]), sat.errors[0]);
    const late = B.parseCsv(csv(['2026-01-05 17:30']), meta1h); eq(late.ok, false, 'after-hours rejected'); ok(/session/i.test(late.errors[0]), late.errors[0]);
    eq(B.parseCsv(csv(['2026-01-05 16:00']), meta1h).ok, false, 'bar opening at the close rejected');
    eq(B.parseCsv(csv(['2026-01-10']), Object.assign({}, meta1h, { timeframe: '1d' })).ok, false, 'Saturday daily bar rejected');
  });
  await t('QA2-16', 'date-only daily rows are exchange session dates (no timezone shift, no timezone required)', () => {
    const d = B.parseCsv(csv(['2026-01-05', '2026-01-06']), Object.assign({}, META, { timeframe: '1d', calendar: 'xnys' }));
    ok(d.ok, (d.errors || []).join()); eq([d.bars[0].openTimeUtc, d.bars[0].closeTimeUtc], ['2026-01-05T14:30:00.000Z', '2026-01-05T21:00:00.000Z'], 'session of Monday 5 January');
    const u = B.parseCsv(csv(['2026-01-05']), Object.assign({}, META, { timeframe: '1d', calendar: 'xnys', timeZone: 'UTC' }));
    eq(u.bars[0].openTimeUtc, '2026-01-05T14:30:00.000Z', 'choosing UTC does not move the session to Sunday');
    const c = B.parseCsv(csv(['2026-01-05']), Object.assign({}, META, { timeframe: '1d' }));
    ok(c.ok, (c.errors || []).join()); eq(c.bars[0].openTimeUtc, '2026-01-05T00:00:00.000Z', '24/7 daily date = UTC day');
  });
  await t('QA2-17', 'verified NYSE holidays and early closes; dates outside the verified range are refused', () => {
    const X = B.CALENDARS.xnys; fn(X, 'holiday'); fn(X, 'earlyClose');
    const count = y => B.expectedSlots('1d', 'xnys', Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1)).length;
    eq([count(2024), count(2025), count(2026)], [252, 250, 251], 'trading days per year (published NYSE calendars)');
    ['2024-03-29', '2025-01-09', '2025-04-18', '2026-07-03', '2022-06-20', '2021-12-24', '2018-12-05', '2026-11-26'].forEach(d => ok(X.holiday(d), d + ' is a holiday'));
    ['2021-12-31', '2026-07-02', '2022-12-23'].forEach(d => eq(X.holiday(d), null, d + ' is a trading day'));
    eq(['2025-07-03', '2024-11-29', '2026-12-24', '2019-12-24'].map(X.earlyClose), ['13:00', '13:00', '13:00', '13:00'], 'early closes');
    eq(X.earlyClose('2026-07-02'), null, 'no early close before an observed Friday holiday');
    const half = B.parseCsv(csv(['2025-07-03']), Object.assign({}, META, { timeframe: '1d', calendar: 'xnys' }));
    eq(half.bars[0].closeTimeUtc, '2025-07-03T17:00:00.000Z', 'half-day session closes at 13:00 New York');
    eq(B.expectedSlots('1h', 'xnys', Date.UTC(2025, 6, 3), Date.UTC(2025, 6, 4)).length, 4, 'four hourly slots on a half day');
    const hol = B.parseCsv(csv(['2025-07-04']), Object.assign({}, META, { timeframe: '1d', calendar: 'xnys' })); eq(hol.ok, false, 'holiday row rejected'); ok(/Independence/.test(hol.errors[0]), hol.errors[0]);
    const old = B.parseCsv(csv(['2015-06-01']), Object.assign({}, META, { timeframe: '1d', calendar: 'xnys' })); eq(old.ok, false); ok(/verified/.test(old.errors[0]), old.errors[0]);
  });
  await t('QA2-18', 'timestamps are validated field by field (date, hour, minute, second, offset)', () => {
    ['2026-02-30T10:00:00Z', '2026-01-05T24:00:00Z', '2026-02-29T10:00:00Z', '2026-13-01T00:00:00Z', '2026-01-05T10:00:00+25:00'].forEach(s => eq(B.parseTimestamp(s).ms, null, s));
    ['2026-02-29 10:00', '2026-01-05 25:00', '2026-01-05 10:61', '2026-01-05 10:00:60', '2026-04-31'].forEach(s => eq(B.parseTimestamp(s, NY).ms, null, s));
    eq(B.parseTimestamp('2024-02-29T10:00:00Z').ms, Date.UTC(2024, 1, 29, 10), 'leap day accepted'); eq(B.parseTimestamp('2026-01-05T10:00:00+01:00').ms, Date.UTC(2026, 0, 5, 9), 'offset applied');
  });
  await t('QA2-08b', 'realized volatility and indicator returns skip missing periods', () => {
    const bars = walk(60, 8, Date.UTC(2026, 0, 5)), g = bars.filter((_, i) => i !== 30);
    const r = B.contiguousReturns(g, '24x7');
    const expectLogs = []; for (let i = 1; i < g.length; i++) if (Date.parse(g[i].openTimeUtc) - Date.parse(g[i - 1].openTimeUtc) === H) expectLogs.push(Math.log(g[i].close / g[i - 1].close));
    eq(r.map(x => +x.r.toFixed(12)), expectLogs.map(x => +x.toFixed(12)), 'exact log returns between adjacent slots only');
  });

  console.log('Work package D — evidence contracts');
  const fixture = () => walk(60, 13, Date.UTC(2026, 0, 5), '1h', { observedAtUtc: iso(Date.UTC(2026, 0, 5)) });
  await t('QA2-19', 'dataset hashes cover every financially and historically relevant field', () => {
    const bars = fixture(), h0 = C.datasetHash(bars);
    const fields = { firstObservedAtUtc: iso(Date.UTC(2026, 0, 9)), lastObservedAtUtc: iso(Date.UTC(2026, 0, 9)), versionId: 'v9', currency: 'EUR', venue: 'Other', sourceId: 'other', adjustment: 'split-adjusted', complete: false, calendar: 'xnys', volume: 7, instrumentId: 'Y', availableAtUtc: iso(Date.UTC(2026, 1, 1)), assumedAvailableAtUtc: iso(Date.UTC(2026, 1, 1)), revised: true };
    Object.keys(fields).forEach(k => { const c = bars.map((b, i) => i === 5 ? Object.assign({}, b, { [k]: fields[k] }) : b); ok(C.datasetHash(c) !== h0, 'hash ignores ' + k); });
  });
  const packetFor = (bars, mode, extra) => C.buildEvidencePacket(Object.assign({ instrumentId: 'X', asOfUtc: bars[bars.length - 1].closeTimeUtc, mode: mode || 'strict', horizons: ['1h'],
    evidence: R.evaluate(bars).evidence.map(e => ({ id: '1h:' + e.id, type: 'indicator', sourceId: 's', availableAtUtc: bars[bars.length - 1].availableAtUtc, observedAtUtc: bars[bars.length - 1].closeTimeUtc, value: { raw: e.raw, contribution: e.contribution, barCloseUtc: e.barCloseUtc }, quality: e.ready ? 'ok' : 'unavailable', methodologyVersion: e.version })),
    methodology: { regime: R.METHODOLOGY_VERSION }, datasets: [{ id: 'csv:X:1h', timeframe: '1h', sourceId: 's', instrumentId: 'X', calendar: '24x7', firstOpenUtc: bars[0].openTimeUtc, lastCloseUtc: bars[bars.length - 1].closeTimeUtc, bars: bars.length, contentHash: C.datasetHash(bars) }],
    provenance: { provider: 'test' }, scores: { '1h': { regime: R.evaluate(bars).regime, score: R.evaluate(bars).score, groups: R.evaluate(bars).groups } }, conflicts: [], gaps: [] }, extra || {}));
  function rehash(p) { const c = JSON.parse(JSON.stringify(p)); delete c.contentHash; delete c.id; c.indicatorConfigHash = C.sha256Hex(C.canonicalJson(c.methodology)); const h = C.sha256Hex(C.canonicalJson(c)); c.contentHash = h; c.id = 'pkt_' + h.slice(0, 16); return c; }
  await t('QA2-20', 'packets: assumed times, full schema, scores and evidence references are verified against the inputs', () => {
    const bars = fixture();
    // (a) assumed availability timestamps are themselves validated
    const asOf = bars[59].closeTimeUtc;
    const p = C.buildEvidencePacket({ instrumentId: 'X', asOfUtc: asOf, mode: 'assumed', horizons: ['1h'], evidence: [{ id: 'e1', type: 'indicator', sourceId: 's', availableAtUtc: null, assumedAvailableAtUtc: iso(Date.parse(asOf) + H), observedAtUtc: asOf, value: 1, quality: 'ok', methodologyVersion: '1' }, { id: 'e2', type: 'indicator', sourceId: 's', availableAtUtc: null, assumedAvailableAtUtc: 'yesterday', observedAtUtc: asOf, value: 1, quality: 'ok', methodologyVersion: '1' }], methodology: {}, datasets: [], provenance: {}, scores: {}, conflicts: [], gaps: [] });
    const vr = C.verifyPacket(p).violations.map(v => v.id + ':' + v.reason).sort();
    eq(vr, ['e1:assumed-after-as-of', 'e2:assumed-time-invalid'], 'assumed times checked');
    // (b) full schema: a re-hashed packet with a malformed field fails validation
    const good = packetFor(bars); ok(C.validateEvidencePacket(good).ok, 'control: built packet validates: ' + C.validateEvidencePacket(good).errors.join());
    const bad1 = rehash(Object.assign({}, good, { horizons: '1h' })), bad2 = rehash(Object.assign({}, good, { evidence: good.evidence.map((e, i) => i ? e : Object.assign({}, e, { quality: 'great' })) }));
    const bad3 = rehash(Object.assign({}, good, { datasets: [Object.assign({}, good.datasets[0], { contentHash: 'abc' })] }));
    [bad1, bad2, bad3].forEach((b, i) => eq(C.validateEvidencePacket(b).ok, false, 'malformed packet ' + (i + 1) + ' rejected'));
    // (c) scores and references re-derived from the input bars
    const vin = fn(C, 'verifyPacketInputs');
    ok(vin(good, { '1h': bars }, R.evaluate).ok, 'control: inputs reproduce the packet');
    const wrongScore = rehash(Object.assign({}, good, { deterministicScores: { '1h': Object.assign({}, good.deterministicScores['1h'], { score: 0.99 }) } }));
    ok(vin(wrongScore, { '1h': bars }, R.evaluate).errors.some(e => /score/.test(e)), 'score not reproducible from inputs');
    const changed = bars.map((b, i) => i === 3 ? Object.assign({}, b, { close: b.close * 1.01 }) : b);
    ok(vin(good, { '1h': changed }, R.evaluate).errors.some(e => /dataset/.test(e)), 'dataset hash mismatch detected');
    const wrongRef = rehash(Object.assign({}, good, { evidence: good.evidence.map((e, i) => i ? e : Object.assign({}, e, { value: Object.assign({}, e.value, { barCloseUtc: bars[10].closeTimeUtc }) })) }));
    ok(vin(wrongRef, { '1h': bars }, R.evaluate).errors.some(e => /reference|bar/.test(e)), 'evidence reference to a bar not at the dataset end detected');
  });
  await t('QA2-21', 'legacy snapshots are migrated explicitly, never silently trusted', () => {
    const mig = fn(C, 'migrateSnapshot');
    const old = C.buildAnalysisSnapshot({ instrumentId: 'X', asOfUtc: T2, horizons: ['1h'], evidence: [{ id: 'a', availableAtUtc: T1 }], indicatorConfig: { k: 1 }, deterministicScores: { '1h': { score: 0.2 } }, conflicts: [], gaps: [] });
    const m = mig({ snapshot: old, evidence: [{ id: 'a', type: 'indicator', sourceId: 's', availableAtUtc: T1, observedAtUtc: T2, value: 1, quality: 'ok', methodologyVersion: '1' }] });
    ok(m.ok, (m.errors || []).join()); eq(m.packet.schemaVersion, C.PACKET_SCHEMA); ok(C.PACKET_SCHEMA !== '1.1', 'packet schema version bumped for the new contract');
    eq(m.packet.provenance.migration.from, '1.0'); eq(m.packet.provenance.migration.legacyContentHash, old.contentHash);
    eq(m.packet.mode, 'assumed', 'legacy availability is treated as an assumption'); eq(m.packet.evidence[0].availableAtUtc, null); eq(m.packet.evidence[0].assumedAvailableAtUtc, T1);
    ok(C.validateEvidencePacket(m.packet).ok, 'migrated packet validates');
    const tampered = Object.assign({}, old, { deterministicScores: { '1h': { score: 0.9 } } });
    eq(mig({ snapshot: tampered, evidence: [] }).ok, false, 'a legacy snapshot whose own hash fails is not migrated');
  });

  console.log('Work package E — journal and risk');
  const F = (id, side, qty, price, fee, h, ccy) => ({ id, instrumentId: 'X', side, qty, price, fee, currency: ccy || 'USD', timeUtc: iso(Date.UTC(2026, 0, 5, h)), source: 'import' });
  await t('QA2-22', 'reversing fills are allocated per trade; autopsy uses the allocated quantities and prices', () => {
    const fills = [F('f1', 'buy', 5, 100, 1, 1), F('f2', 'sell', 15, 110, 3, 2), F('f3', 'buy', 10, 105, 2, 3)];
    const L = J.ledger(fills);
    eq(L.trades.length, 2);
    eq(L.trades[0].allocations, [{ fillId: 'f1', role: 'entry', qty: 5, price: 100, fee: 1 }, { fillId: 'f2', role: 'exit', qty: 5, price: 110, fee: 1 }], 'long trade allocations');
    eq(L.trades[1].allocations, [{ fillId: 'f2', role: 'entry', qty: 10, price: 110, fee: 2 }, { fillId: 'f3', role: 'exit', qty: 10, price: 105, fee: 2 }], 'short trade allocations');
    const a = J.autopsy(L.trades[1], fills, [], null, []);
    eq([a.qty, a.avgEntry, a.avgExit], [10, 110, 105], 'autopsy of the reversed short');
    const a0 = J.autopsy(L.trades[0], fills, [], null, []);
    eq([a0.qty, a0.avgEntry, a0.avgExit, a0.exitQty], [5, 100, 110, 5], 'autopsy of the closed long');
  });
  await t('QA2-23', 'paper orders never fill on incomplete candles; fills state the bar they used', () => {
    const t0 = Date.UTC(2026, 0, 5);
    const bars = [B.makeBar(Object.assign({}, META, { timeframe: '4h', availableAtClose: true }), t0, 100, 101, 99, 100, 1), B.makeBar(Object.assign({}, META, { timeframe: '4h', availableAtClose: true }), t0 + 4 * H, 102, 103, 101, 102, 1)];
    bars[0] = Object.assign({}, bars[0], { complete: false, constituents: 3, expected: 4 });
    const order = { id: 'o1', instrumentId: 'X', side: 'buy', type: 'market', qty: 1, createdAtUtc: iso(t0 - H), status: 'working', feeBps: 0, slippageBps: 0, currency: 'USD' };
    const r = J.simulateOrder(order, bars, {});
    eq(r.status, 'filled'); eq([r.fill.price, r.fill.timeUtc], [102, iso(t0 + 4 * H)], 'fills on the first complete candle');
    eq(r.skippedIncomplete, 1, 'incomplete candle skipped and counted'); ok(r.fill.barQuality && r.fill.barQuality.complete === true && r.fill.barQuality.skippedIncomplete === 1, 'fill states its bar quality');
  });
  await t('QA2-24', 'FX rates are validated identically everywhere and labelled user-declared vs verified', () => {
    const v = fn(C, 'validateFxRate');
    const good = { from: 'EUR', to: 'USD', value: 1.1, source: 'ECB reference rate', asOfUtc: '2026-06-01T14:00:00Z' };
    ok(v(good).ok, v(good).errors.join()); eq(v(good).verification, 'user-declared', 'a typed rate is user-declared');
    [{ value: 0 }, { value: -1 }, { value: 2e9 }, { asOfUtc: 'yesterday' }, { source: '' }, { from: 'EU R' }, { verification: 'verified' }].forEach(x => eq(v(Object.assign({}, good, x)).ok, false, JSON.stringify(x)));
    eq(K.convert(100, Object.assign({}, good, { asOfUtc: 'yesterday' })).ok, false, 'risk converter uses the same validation');
    const L = J.ledger([F('a', 'buy', 1, 10, 0, 1, 'EUR')], { initialCash: { EUR: 100 } });
    const c = J.consolidate(L, 'USD', [good]); ok(c.ok); eq(c.verification, { userDeclared: 1, verified: 0 }, 'consolidation reports how rates were obtained');
    eq(J.consolidate(L, 'USD', [Object.assign({}, good, { asOfUtc: '2026-06-01' })]).ok, false, 'same rule in the journal');
    // Exposure: acquisition cost and current market value are separate figures.
    const ex = fn(K, 'exposure')([{ instrumentId: 'X', currency: 'USD', qty: 2, avgPrice: 100 }, { instrumentId: 'Y', currency: 'USD', qty: 1, avgPrice: 50 }], { X: { price: 120, currency: 'USD' } });
    eq(ex.byCurrency.USD.atCost.gross, 250); eq(ex.byCurrency.USD.atMarket.gross, 240, 'X at market'); eq(ex.byCurrency.USD.atMarket.unmarked, ['Y'], 'positions without a mark listed, not valued at cost');
  });
  await t('QA2-25', 'correlation pairs identical return intervals; reconciliation reports what it could not verify', () => {
    const a = walk(40, 1, Date.UTC(2026, 0, 5), '1d'), b = walk(40, 2, Date.UTC(2026, 0, 5), '1d').filter((_, i) => i !== 20);
    const al = fn(K, 'alignedReturns')(a, b, '24x7');
    eq(al.pairs.length, 37, 'returns paired only where both series have the same start and end bar');
    ok(al.pairs.every(p => p.fromOpenUtc !== a[19].openTimeUtc && p.fromOpenUtc !== a[20].openTimeUtc), 'intervals touching the gap excluded');
    const L = J.ledger([F('a', 'buy', 1, 10, 0, 1), F('b', 'buy', 1, 10, 0, 1, 'EUR')], { initialCash: { USD: 100, EUR: 100 } });
    const r = J.reconcile(L, { cash: { USD: 90 } });
    eq(r.ok, true, 'checked items match'); eq(r.fullyVerified, false); eq(r.unverified.sort(), ['cash EUR', 'positions'], 'unverified balances listed');
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (process.env.ADV_LOG) fs.writeFileSync(process.env.ADV_LOG, results.join('\n') + '\n' + pass + ' passed, ' + fail + ' failed\n');
  process.exit(fail ? 1 : 0);
})();
