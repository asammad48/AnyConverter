#!/usr/bin/env node
/* Journal, paper orders, fill import, ledger reconciliation and autopsy tests. Run: node tests/trading/test_trading_journal.js */
'use strict';
const path = require('path');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'core');
const J = require(path.join(base, 'journal.js')), B = require(path.join(base, 'bars.js'));
let pass = 0, fail = 0;
function t(n, fn) { try { fn(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n      ' + e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function near(a, b, m) { if (a === null || Math.abs(a - b) > 1e-9) throw new Error((m || '') + ' expected ≈' + b + ' got ' + a); }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
const F = (id, side, qty, price, fee, time, inst) => ({ id, instrumentId: inst || 'X', side, qty, price, fee: fee || 0, currency: 'USD', timeUtc: time || '2026-01-05T0' + id.slice(-1) + ':00:00Z', source: 'manual' });
const META = { instrumentId: 'X', venue: 'T', timeframe: '1h', currency: 'USD', sourceId: 'f', availableAtClose: true };
function bars(n, seed, start) { let s = seed; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; let p = 100; const out = []; for (let i = 0; i < n; i++) { const o = p, c = o * (1 + (r() - 0.5) * 0.03); out.push(B.makeBar(META, (start || Date.UTC(2026, 0, 1)) + i * 36e5, o, Math.max(o, c) * 1.002, Math.min(o, c) * 0.998, c, 100)); p = c; } return out; }

console.log('Ledger (hand-calculated)');
t('partial exits with fees: realized -20, fees 3, cash 977', () => {
  const L = J.ledger([F('f1', 'buy', 10, 100, 1), F('f2', 'sell', 4, 110, 1), F('f3', 'sell', 6, 90, 1)], { initialCash: 1000 });
  near(L.realizedTotal, -20); near(L.fees, 3); near(L.cash, 977); eq(L.trades.length, 1); near(L.trades[0].net, -23); eq(L.positions.length, 0);
});
t('FIFO across lots leaves the later lot open', () => {
  const L = J.ledger([F('f1', 'buy', 5, 100), F('f2', 'buy', 5, 110), F('f3', 'sell', 7, 120)]);
  near(L.realizedTotal, 120); eq(L.positions[0].qty, 3); near(L.positions[0].avgPrice, 110);
});
t('short round trip', () => { const L = J.ledger([F('f1', 'sell', 2, 50), F('f2', 'buy', 2, 40)]); near(L.realizedTotal, 20); eq(L.trades[0].side, 'short'); });
t('one fill closing and reversing closes the trade and opens a new one', () => {
  const L = J.ledger([F('f1', 'buy', 1, 10), F('f2', 'sell', 3, 12)]);
  eq(L.trades.length, 1); near(L.trades[0].realized, 2); eq(L.positions[0].qty, -2); near(L.positions[0].avgPrice, 12); eq(L.positions[0].openTrade.side, 'short');
});
t('order of input does not matter (sorted by time)', () => { const a = [F('f1', 'buy', 5, 100), F('f2', 'sell', 5, 105)]; eq(J.ledger(a).realizedTotal, J.ledger(a.slice().reverse()).realizedTotal); });
t('mark to market; missing price stays unknown', () => {
  const L = J.ledger([F('f1', 'buy', 2, 100), F('f2', 'buy', 1, 50, 0, null, 'Y')]);
  const m = J.markToMarket(L.positions, { X: { price: 110, asOfUtc: '2026-01-06T00:00:00Z', source: 'test' } });
  near(m.find(p => p.instrumentId === 'X').unrealized, 20); eq(m.find(p => p.instrumentId === 'Y').unrealized, null);
});
t('reconcile against a statement', () => {
  const L = J.ledger([F('f1', 'buy', 10, 100, 1)], { initialCash: 2000 });
  eq(J.reconcile(L, { cash: 999, positions: { X: 10 } }).ok, true);
  const r = J.reconcile(L, { cash: 1000, positions: { X: 9 } }); eq(r.ok, false); eq(r.differences.length, 2);
  eq(J.reconcile(L, { cash: 999 }).ok, true, 'cash-only statement'); eq(J.reconcile(L, { cash: 999 }).positionsChecked, false);
});

console.log('Fill import and merge');
const CSV = 'Time,Symbol,Side,Qty,Price,Fee,ID\n2026-03-08 01:30,AAPL,BUY,10,100,1,e1\n2026-03-08 03:30,AAPL,S,4,101,1,e2\n2026-03-08 03:30,AAPL,S,4,101,1,e2\n';
t('naive times use the chosen zone across DST; identical duplicate rows skipped; side synonyms', () => {
  const r = J.parseFillsCsv(CSV, { timeZone: 'America/New_York' }); ok(r.ok, r.errors.join());
  eq(r.fills.length, 2); eq(r.fills[0].timeUtc, '2026-03-08T06:30:00Z'); eq(r.fills[1].timeUtc, '2026-03-08T07:30:00Z'); eq(r.fills[1].side, 'sell'); eq(r.duplicatesInFile, 1);
});
t('naive time without a zone is refused', () => { const r = J.parseFillsCsv(CSV); eq(r.ok, false); ok(/no timezone/.test(r.errors[0])); });
t('same id with different values rejects the file', () => { eq(J.parseFillsCsv('time,symbol,side,qty,price,id\n2026-01-01T00:00:00Z,X,buy,1,10,a\n2026-01-01T00:00:00Z,X,buy,2,10,a\n').ok, false); });
t('missing columns and bad values named by row', () => {
  ok(/missing columns/.test(J.parseFillsCsv('time,side,qty\n1,2,3\n').errors[0]));
  ok(/row 2/.test(J.parseFillsCsv('time,symbol,side,qty,price\n2026-01-01T00:00:00Z,X,hold,1,10\n').errors[0]));
});
t('rows without ids get deterministic ids', () => { const a = J.parseFillsCsv('time,symbol,side,qty,price\n2026-01-01T00:00:00Z,X,buy,1,10\n'), b = J.parseFillsCsv('time,symbol,side,qty,price\n2026-01-01T00:00:00Z,X,buy,1,10\n'); eq(a.fills[0].id, b.fills[0].id); });
t('merge skips identical duplicates and refuses conflicts', () => {
  const a = [F('f1', 'buy', 1, 10)];
  const m = J.mergeFills(a, [F('f1', 'buy', 1, 10), F('f2', 'sell', 1, 11)]); eq(m.ok, true); eq(m.added, 1); eq(m.duplicatesSkipped, 1);
  eq(J.mergeFills(a, [F('f1', 'buy', 2, 10)]).ok, false);
});
t('export/import roundtrip keeps the ledger identical', () => { const fills = J.parseFillsCsv(CSV, { timeZone: 'America/New_York' }).fills; const back = JSON.parse(JSON.stringify(fills)); eq(J.ledger(back), J.ledger(fills)); });

console.log('Paper orders');
const bs = bars(10, 3, Date.UTC(2026, 0, 1));
t('market order fills at the next bar open with adverse slippage', () => {
  const r = J.simulateOrder({ id: 'o1', instrumentId: 'X', side: 'buy', type: 'market', qty: 1, createdAtUtc: '2026-01-01T02:30:00Z' }, bs, { slippageBps: 10, feeBps: 10 });
  eq(r.status, 'filled'); eq(r.fill.timeUtc, bs[3].openTimeUtc); near(r.fill.price, bs[3].open * 1.001); near(r.fill.fee, r.fill.price * 0.001);
});
t('limit buy fills at min(open, limit) only when low reaches it', () => {
  const lim = Math.min.apply(null, bs.slice(4).map(b => b.low)) + 1e-6;
  const r = J.simulateOrder({ id: 'o2', instrumentId: 'X', side: 'buy', type: 'limit', limitPrice: lim, qty: 1, createdAtUtc: bs[4].openTimeUtc }, bs);
  eq(r.status, 'filled'); ok(r.fill.price <= lim);
  eq(J.simulateOrder({ id: 'o3', instrumentId: 'X', side: 'buy', type: 'limit', limitPrice: 1, qty: 1, createdAtUtc: bs[0].openTimeUtc }, bs).status, 'working');
});
t('stop sell gapping through fills at the open', () => {
  const g = bars(3, 1); g.push(B.makeBar(META, Date.parse(g[2].openTimeUtc) + 36e5, 50, 51, 49, 50, 100));
  const r = J.simulateOrder({ id: 'o4', instrumentId: 'X', side: 'sell', type: 'stop', stopPrice: 90, qty: 1, createdAtUtc: g[0].openTimeUtc }, g);
  near(r.fill.price, 50);
});
t('order expires', () => { eq(J.simulateOrder({ id: 'o5', instrumentId: 'X', side: 'buy', type: 'limit', limitPrice: 1, qty: 1, createdAtUtc: bs[0].openTimeUtc, expiresAtUtc: bs[2].openTimeUtc }, bs).status, 'expired'); });
t('provisional bars never fill paper orders', () => { const p = bars(3, 2); p.forEach(b => { b.status = 'provisional'; }); eq(J.simulateOrder({ id: 'o6', instrumentId: 'X', side: 'buy', type: 'market', qty: 1, createdAtUtc: p[0].openTimeUtc }, p).status, 'working'); });

console.log('Autopsy');
const hist = bars(120, 5);
const fills = [F('a1', 'buy', 2, hist[60].open, 1, hist[60].openTimeUtc), F('a2', 'sell', 2, hist[80].open, 1, hist[80].openTimeUtc)];
const L = J.ledger(fills);
t('plan written after entry fails the checks; size check uses planned risk', () => {
  const a = J.autopsy(L.trades[0], fills, hist, { createdAtUtc: hist[70].openTimeUtc, stop: hist[60].open - 1, riskAmount: 1, entry: hist[60].open }, []);
  eq(a.checks.find(c => c.rule === 'Stop defined before entry').pass, false);
  eq(a.checks.find(c => /planned risk/.test(c.rule)).pass, false);
});
t('evidence at entry ignores everything after entry', () => {
  const alt = hist.slice(0, 60).concat(bars(60, 99, Date.parse(hist[60].openTimeUtc)));
  const a = J.autopsy(L.trades[0], fills, hist, null, []), b = J.autopsy(L.trades[0], fills, alt, null, []);
  eq(a.evidenceAtEntry, b.evidenceAtEntry); ok(a.evidenceAtEntry.available);
});
t('events are labelled known/unknown at entry, no causal claim', () => {
  const ev = [{ title: 'CPI', eventTimeUtc: hist[70].openTimeUtc, availableAtUtc: hist[70].openTimeUtc, sourceId: 's' }, { title: 'Old', eventTimeUtc: hist[50].openTimeUtc, availableAtUtc: hist[50].openTimeUtc, sourceId: 's' }];
  const a = J.autopsy(L.trades[0], fills, hist, null, ev);
  eq(a.timeline.find(x => x.text === 'CPI').knownAtEntry, false); eq(a.timeline.find(x => x.text === 'Old').knownAtEntry, true);
  ok(/not cause/.test(a.disclaimer)); eq(a.checks[0].rule, 'Trade plan recorded');
});
t('missing context is reported', () => { ok(J.autopsy(L.trades[0], fills, [], null, []).missingContext.length >= 2); });

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
