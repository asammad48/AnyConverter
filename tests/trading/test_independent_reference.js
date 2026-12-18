#!/usr/bin/env node
/* Compares Trading Studio's engine with INDEPENDENT reference answers computed in Python from the documented rules
 * (tests/trading/reference/independent_reference.py -> tests/trading/fixtures/independent_reference.json). The engine never produces
 * its own expected values here. Run: node tests/trading/test_independent_reference.js */
'use strict';
const path = require('path');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
const C = require(path.join(base, 'core', 'contracts.js')), B = require(path.join(base, 'core', 'bars.js')), J = require(path.join(base, 'core', 'journal.js'));
const K = require(path.join(base, 'core', 'risk.js')), T = require(path.join(base, 'core', 'backtest.js'));
const REF = require(path.join(__dirname, 'fixtures', 'independent_reference.json'));
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function near(a, b, m, tol) { if (typeof a !== 'number' || Math.abs(a - b) > (tol || 1e-9) * Math.max(1, Math.abs(b))) throw new Error((m || '') + ' expected ' + b + ' got ' + a); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
const meta = (tf, extra) => Object.assign({ instrumentId: 'X', venue: 'V', timeframe: tf, currency: 'USD', adjustment: 'not-applicable', sourceId: 's', availableAtClose: true }, extra || {});

t('FIFO ledger: cash, realized, fees per currency; open positions; per-trade allocations (reversal included)', () => {
  const R = REF.fifo, L = J.ledger(R.fills, { initialCash: R.initialCash });
  ['USD', 'EUR'].forEach(c => { near(L.byCurrency[c].cash, R.cash[c], 'cash ' + c); near(L.byCurrency[c].realized, R.realized[c], 'realized ' + c); near(L.byCurrency[c].fees, R.fees[c], 'fees ' + c); });
  eq(L.positions.map(p => [p.instrumentId, p.currency, p.qty, +p.avgPrice.toFixed(9)]), R.positions.map(p => [p.instrumentId, p.currency, p.qty, +p.avgPrice.toFixed(9)]), 'positions');
  eq(L.trades.map(x => x.side), R.trades.map(x => x.side), 'trade sides');
  L.trades.forEach((x, i) => { near(x.realized, R.trades[i].realized, 'trade ' + i + ' realized'); eq(x.allocations.map(a => [a.fillId, a.role, a.qty, a.price, +a.fee.toFixed(9)]), R.trades[i].allocations.map(a => [a.fillId, a.role, a.qty, a.price, +a.fee.toFixed(9)]), 'trade ' + i + ' allocations'); });
});
t('FX: consolidation to USD and risk conversion with a sourced rate', () => {
  const R = REF.fx, L = J.ledger(REF.fifo.fills, { initialCash: REF.fifo.initialCash }), c = J.consolidate(L, 'USD', [R.rate]);
  near(c.cash, R.consolidated.cash, 'cash'); near(c.realized, R.consolidated.realized, 'realized'); near(c.fees, R.consolidated.fees, 'fees');
  near(K.convert(R.convert.amount, R.rate).value, R.convert.value, 'convert');
});
t('exposure: acquisition cost and market value are separate', () => {
  const R = REF.exposure, L = J.ledger(REF.fifo.fills, { initialCash: REF.fifo.initialCash });
  const marks = {}; Object.keys(R.marks).forEach(k => { marks[k] = { price: R.marks[k], currency: 'EUR' }; });
  const e = K.exposure(L.positions, marks);
  Object.keys(R.atCost).forEach(c => { near(e.byCurrency[c].atCost.gross, R.atCost[c].gross); near(e.byCurrency[c].atCost.net, R.atCost[c].net); near(e.byCurrency[c].atMarket.gross, R.atMarket[c].gross); eq(e.byCurrency[c].atMarket.unmarked, R.atMarket[c].unmarked); });
});
t('24/7 aggregation: daily OHLCV, constituent count and completeness', () => {
  const R = REF.agg24x7, hb = R.hourly.map(b => B.makeBar(meta('1h'), Date.parse(b.open), b.o, b.h, b.l, b.c, b.v));
  const d = B.aggregate(hb, '1d', Date.parse('2026-01-08T00:00:00Z'));
  eq(d.map(x => [x.openTimeUtc, x.open, x.high, x.low, x.close, x.volume, x.constituents, x.complete]), R.daily.map(x => [x.open, x.o, x.h, x.l, x.c, x.v, x.n, x.complete]));
});
t('NYSE aggregation on a normal day and an early-close day (zoneinfo reference)', () => {
  REF.aggXnys.forEach(D => {
    const hb = D.hourly.map(b => B.makeBar(meta('1h', { calendar: 'xnys' }), Date.parse(b.open), b.o, b.h, b.l, b.c, b.v));
    const d = B.aggregate(hb, '1d', Date.parse('2026-12-01T00:00:00Z'), { calendar: 'xnys' })[0];
    eq([d.openTimeUtc, d.closeTimeUtc, d.open, d.high, d.low, d.close, d.constituents, d.complete], [D.daily.open, D.daily.close, D.daily.o, D.daily.h, D.daily.l, D.daily.c, D.daily.n, true], D.day);
  });
});
t('historical availability and revisions: the closes known at each as-of time (strict and assumed)', () => {
  const R = REF.availability;
  let bars = R.bars.map(b => Object.assign(B.makeBar(meta('1h', { availableAtClose: false, observedAtUtc: b.firstObservedAtUtc || undefined }), Date.parse(b.open), b.v1, b.v1 + 1, b.v1 - 1, b.v1, 1), { availableAtUtc: b.availableAtUtc }));
  const rev = R.bars[R.revision.bar], rb = B.makeBar(meta('1h', { availableAtClose: false, observedAtUtc: R.revision.firstObservedAtUtc }), Date.parse(rev.open), rev.v1, rev.v1 + 1, rev.v1 - 1, R.revision.close, 1);
  bars = B.mergeRefresh(bars, [rb]).bars;
  R.expect.forEach(x => {
    eq(B.closedAsOf(bars, Date.parse(x.asOf), { mode: 'strict' }).map(b => b.close), x.strict, 'strict at ' + x.asOf);
    eq(B.closedAsOf(bars, Date.parse(x.asOf), { mode: 'assumed' }).map(b => b.close), x.assumed, 'assumed at ' + x.asOf);
  });
});
t('walk-forward partitions', () => {
  const R = REF.walkForward, w = T.walkForward(R.n, { trainBars: R.train, embargoBars: R.embargo, testBars: R.test });
  eq(w.folds.map(f => ({ train: f.train, test: f.test })), R.folds);
});
t('paper orders: market, limit and stop fills, prices, bars and fees', () => {
  const R = REF.paperOrders, bars = R.bars.map(b => B.makeBar(meta('1h'), Date.parse(b.open), b.o, b.h, b.l, b.c, 1));
  R.orders.forEach(o => {
    const order = Object.assign({ instrumentId: 'X', status: 'working', currency: 'USD', feeBps: R.feeBps, slippageBps: R.slippageBps, limitPrice: null, stopPrice: null }, o); delete order.expect;
    const r = J.simulateOrder(order, bars, { feeBps: R.feeBps, slippageBps: R.slippageBps });
    eq(r.status, 'filled', o.id); near(r.fill.price, o.expect.price, o.id + ' price'); eq(r.fill.timeUtc, new Date(Date.parse(o.expect.bar)).toISOString(), o.id + ' bar'); near(r.fill.fee, o.expect.fee, o.id + ' fee');
  });
});
t('correlation: identical intervals only, Pearson r', () => {
  const R = REF.correlation, mk = s => s.map(b => B.makeBar(meta('1d'), Date.parse(b.open), b.c, b.c, b.c, b.c, 1));
  const al = K.alignedReturns(mk(R.a), mk(R.b), '24x7'), c = K.correlation(al.pairs.map(p => p.a), al.pairs.map(p => p.b));
  eq(al.pairs.length, R.pairs); near(c.r, R.r, 'r', 1e-9);
});
t('backtest arithmetic: next-open entry, forced exit with costs, benchmark with identical costs', () => {
  const R = REF.backtest, bars = R.bars.map(b => B.makeBar(meta('1h'), Date.parse(b.open), b.o, b.h, b.l, b.c, 1));
  const rules = { schemaVersion: '1.0', side: 'long', initialCapital: R.capital, entry: { all: [{ left: { field: 'close' }, op: '>', right: { const: 0 } }] }, exit: null, stop: null,
    execution: { fill: 'next-open', feeBps: R.feeBps, slippageBps: R.slippageBps }, sizing: { type: 'fraction', pct: 100 } };
  const r = T.run(bars, rules, { mode: 'strict', forceExitAtEnd: true });
  near(r.fills[0].qty, R.qty, 'quantity'); near(r.equity[r.equity.length - 1], R.finalEquity, 'final equity', 1e-12); near(r.stats.netReturnPct, R.netReturnPct, 'net return', 1e-12);
  near(r.benchmark[r.benchmark.length - 1], R.benchmarkFinal, 'benchmark final', 1e-12); near(r.stats.benchmarkReturnPct, R.benchmarkReturnPct, 'benchmark return', 1e-12);
});
console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
