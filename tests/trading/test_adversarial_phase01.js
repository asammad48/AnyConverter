#!/usr/bin/env node
/* Phase 01 independent-QA correction cycle: adversarial engine tests.
 * One block per defect ID (see docs/trading/phase-01/independent-qa/DEFECT_REGISTER.md).
 * Run: node tests/trading/test_adversarial_phase01.js   (writes nothing; exit 1 on any failure) */
'use strict';
const path = require('path');
const { spawnSync } = require('child_process');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
const C = require(path.join(base, 'core', 'contracts.js'));
const B = require(path.join(base, 'core', 'bars.js'));
const I = require(path.join(base, 'core', 'indicators.js'));
const R = require(path.join(base, 'core', 'regime.js'));
const K = require(path.join(base, 'core', 'risk.js'));
const T = require(path.join(base, 'core', 'backtest.js'));
const J = require(path.join(base, 'core', 'journal.js'));
process.env.TIS_ENABLE_LIVE_FOR_TESTS = '1'; // adapters are off on the site; Node-only opt-in for these simulated-fetch tests
const P = require(path.join(base, 'providers', 'providers.js'));

let pass = 0, fail = 0; const results = [];
async function t(id, name, fn) {
  try { await fn(); pass++; results.push('PASS ' + id + ' ' + name); console.log('  ✓ ' + id + ' ' + name); }
  catch (e) { fail++; results.push('FAIL ' + id + ' ' + name + ' :: ' + String(e && e.message || e).split('\n')[0]); console.log('  ✗ ' + id + ' ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); }
}
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
function near(a, b, m, tol) { if (typeof a !== 'number' || Math.abs(a - b) > (tol || 1e-9)) throw new Error((m || '') + ' expected ≈' + b + ' got ' + a); }
const H = 36e5;
const META = { instrumentId: 'X', venue: 'V', timeframe: '1h', currency: 'USD', adjustment: 'not-applicable', sourceId: 's', availableAtClose: true };
function bar(openMs, o, h, l, c, v, extra) { return Object.assign(B.makeBar(Object.assign({}, META, extra || {}), openMs, o, h, l, c, v === undefined ? 100 : v), extra && extra.availableAtUtc === null ? { availableAtUtc: null } : {}); }
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function walk(n, seed, startMs, tf) { const r = rnd(seed); let p = 100; const out = []; const step = C.TIMEFRAMES[tf || '1h']; for (let i = 0; i < n; i++) { const o = p, c = o * (1 + (r() - 0.5) * 0.03); out.push(B.makeBar(Object.assign({}, META, { timeframe: tf || '1h' }), (startMs || Date.UTC(2026, 0, 5)) + i * step, o, Math.max(o, c) * 1.002, Math.min(o, c) * 0.998, c, 100)); p = c; } return out; }
function rules(extra) { return Object.assign({ schemaVersion: '1.0', side: 'long', initialCapital: 10000, entry: { all: [{ left: { ind: 'ema', n: 5 }, op: 'crossesAbove', right: { ind: 'ema', n: 12 } }] }, exit: { any: [{ left: { ind: 'ema', n: 5 }, op: 'crossesBelow', right: { ind: 'ema', n: 12 } }] }, stop: null, execution: { fill: 'next-open', feeBps: 10, slippageBps: 5 }, sizing: { type: 'fraction', pct: 100 } }, extra || {}); }

(async () => {
  console.log('Historical evidence availability');
  await t('D-01', 'strict replay never treats unknown availability as known at candle close', () => {
    const bars = [bar(Date.UTC(2026, 0, 5, 0), 1, 2, 1, 2, 1, { availableAtUtc: null }), bar(Date.UTC(2026, 0, 5, 1), 2, 3, 2, 3, 1, { availableAtUtc: null })];
    eq(B.closedAsOf(bars, Date.UTC(2026, 0, 6), { mode: 'strict' }).length, 0, 'strict');
    eq(B.closedAsOf(bars, Date.UTC(2026, 0, 6)).length, 0, 'default must be strict');
  });
  await t('D-02', 'separate strict and assumption-based replay modes; assumptions are recorded', () => {
    const bars = [bar(Date.UTC(2026, 0, 5, 0), 1, 2, 1, 2, 1, { availableAtUtc: null })];
    const a = B.closedAsOf(bars, Date.UTC(2026, 0, 6), { mode: 'assumed' });
    eq(a.length, 1); eq(a[0].availabilityAssumed, true); eq(a[0].assumedAvailableAtUtc, bars[0].closeTimeUtc);
    ok(bars[0].availableAtUtc === null, 'source bar must not be mutated');
    let threw = false; try { B.closedAsOf(bars, Date.UTC(2026, 0, 6), { mode: 'whatever' }); } catch (e) { threw = true; } ok(threw, 'unknown mode must throw');
  });
  await t('D-03a', 'aggregation distinguishes a closed bucket from a complete bucket (daily from 23 of 24 hours)', () => {
    const hours = walk(24, 3, Date.UTC(2026, 0, 5)); hours.splice(10, 1);
    const d = B.aggregate(hours, '1d', Date.UTC(2026, 0, 7));
    eq(d[0].status, 'closed'); eq(d[0].complete, false); eq(d[0].expected, 24); eq(d[0].constituents, 23);
  });
  await t('D-03b', 'exchange-session-aware calendar: NYSE regular session slots and weekend closure', () => {
    ok(B.CALENDARS && B.CALENDARS.xnys, 'xnys calendar');
    const mon = B.CALENDARS.xnys.slots(Date.UTC(2026, 6, 13), '1h'); // Monday 13 July 2026 (EDT)
    eq(mon.length, 7); eq(new Date(mon[0]).toISOString(), '2026-07-13T13:30:00.000Z');
    eq(B.CALENDARS.xnys.slots(Date.UTC(2026, 6, 11), '1h').length, 0, 'Saturday has no session');
    const winter = B.CALENDARS.xnys.slots(Date.UTC(2026, 0, 12), '1h'); eq(new Date(winter[0]).toISOString(), '2026-01-12T14:30:00.000Z', 'EST offset');
    const bars = mon.map((ms, i) => bar(ms, 100 + i, 101 + i, 99 + i, 100.5 + i));
    const cov = B.coverage(bars, '1h', 'xnys', Date.UTC(2026, 6, 11), Date.UTC(2026, 6, 14));
    eq(cov.expected, 7); eq(cov.present, 7); eq(cov.coverage, 1);
    const d = B.aggregate(bars, '1d', Date.UTC(2026, 6, 14), { calendar: 'xnys' });
    eq(d.length, 1); eq(d[0].complete, true); eq(d[0].openTimeUtc, '2026-07-13T13:30:00.000Z'); eq(d[0].closeTimeUtc, '2026-07-13T20:00:00.000Z');
  });
  await t('D-03c', 'CSV import accepts session-aligned equity bars (09:30 New York) instead of rejecting them', () => {
    const csv = 'time,open,high,low,close\n2026-07-13 09:30,100,101,99,100.5\n2026-07-13 10:30,100.5,102,100,101\n';
    const r = B.parseCsv(csv, Object.assign({}, META, { timeZone: 'America/New_York', calendar: 'xnys' }));
    ok(r.ok, r.errors && r.errors.join()); eq(r.bars.length, 2);
  });
  await t('D-04', 'aggregated bars inherit unknown availability and the packet verifier flags every predicate', () => {
    const hours = walk(4, 2, Date.UTC(2026, 0, 5)); hours[1] = Object.assign({}, hours[1], { availableAtUtc: null });
    const four = B.aggregate(hours, '4h', Date.UTC(2026, 0, 6));
    eq(four[0].availableAtUtc, null); eq(B.closedAsOf(four, Date.UTC(2026, 0, 6), { mode: 'strict' }).length, 0);
    ok(typeof C.verifyPacket === 'function', 'C.verifyPacket');
    const asOf = '2026-01-05T12:00:00Z';
    const v = C.verifyPacket({ mode: 'strict', asOfUtc: asOf, evidence: [{ id: 'a', availableAtUtc: '2026-01-05T11:00:00Z' }, { id: 'b', availableAtUtc: '2026-01-05T13:00:00Z' }, { id: 'c', availableAtUtc: null }] });
    eq(v.ok, false); eq(v.violations.map(x => x.id + ':' + x.reason).sort(), ['b:available-after-as-of', 'c:availability-unknown-in-strict-mode']);
  });
  await t('D-05', 'evidence packet hash covers values, methodology, datasets and provenance', () => {
    ok(typeof C.buildEvidencePacket === 'function', 'C.buildEvidencePacket');
    const baseIn = () => ({ instrumentId: 'X', asOfUtc: '2026-01-05T12:00:00Z', mode: 'strict', horizons: ['1h'], evidence: [{ id: 'e1', type: 'indicator', sourceId: 's', availableAtUtc: '2026-01-05T11:00:00Z', observedAtUtc: '2026-01-05T12:00:00Z', value: { raw: 1 }, quality: 'ok', methodologyVersion: '1.0.0' }],
      methodology: { formulaSet: '1.0.0', regime: '1.2.0', config: { a: 1 } }, datasets: [{ id: 'd1', sourceId: 's', instrumentId: 'X', timeframe: '1h', firstOpenUtc: '2026-01-05T01:00:00Z', lastCloseUtc: '2026-01-05T11:00:00Z', bars: 10, contentHash: 'a'.repeat(64) }], provenance: { provider: 'p', receivedAtUtc: '2026-01-05T11:59:00Z', assumptions: [] }, scores: { '1h': { regime: 'range', score: 0.1 } }, conflicts: [], gaps: [] }); // fixture made schema-1.2 valid (cycle 2); assertions unchanged
    const a = C.buildEvidencePacket(baseIn());
    const mut = [x => { x.evidence[0].value.raw = 2; }, x => { x.methodology.config.a = 2; }, x => { x.datasets[0].contentHash = 'b'.repeat(64); }, x => { x.provenance.provider = 'q'; }];
    mut.forEach((m, i) => { const inp = baseIn(); m(inp); ok(C.buildEvidencePacket(inp).contentHash !== a.contentHash, 'mutation ' + i + ' must change the hash'); });
    eq(C.validateEvidencePacket(a).ok, true);
    const tampered = JSON.parse(JSON.stringify(a)); tampered.evidence[0].value.raw = 9; eq(C.validateEvidencePacket(tampered).ok, false);
    ok(/^[0-9a-f]{64}$/.test(C.datasetHash(walk(3, 1))), 'dataset hash helper');
  });

  console.log('Financial inputs and walk-forward');
  await t('D-06', 'every financial input is validated (multiplier, lot, fees, slippage, capital, quantity, prices)', () => {
    eq(K.positionSize({ accountSize: 1000, riskPct: 1, entry: 10, stop: 9, multiplier: 0 }).ok, false, 'multiplier 0');
    eq(K.positionSize({ accountSize: 1000, riskPct: 1, entry: 10, stop: 9, lotStep: -1 }).ok, false, 'negative lot');
    eq(K.positionSize({ accountSize: 1000, riskPct: 1, entry: 10, stop: 9, feeBps: 5000 }).ok, false, 'fee above 1000 bps');
    eq(K.positionSize({ accountSize: Infinity, riskPct: 1, entry: 10, stop: 9 }).ok, false, 'infinite account');
    eq(T.validateRules(rules({ execution: { fill: 'next-open', feeBps: 1e9, slippageBps: 0 } })).ok, false, 'fee 1e9');
    eq(T.validateRules(rules({ execution: { fill: 'next-open', feeBps: 1, slippageBps: NaN } })).ok, false, 'slippage NaN');
    eq(T.validateRules(rules({ initialCapital: 1e300 })).ok, false, 'capital out of range');
    ok(typeof J.validateOrder === 'function', 'J.validateOrder');
    const o = { id: 'o', instrumentId: 'X', side: 'buy', type: 'limit', qty: 1, limitPrice: 10, createdAtUtc: '2026-01-01T00:00:00Z', feeBps: 0, slippageBps: 0, currency: 'USD' };
    eq(J.validateOrder(o).ok, true);
    [{ qty: 0 }, { qty: -1 }, { limitPrice: -5 }, { feeBps: -1 }, { slippageBps: 2000 }, { qty: Infinity }, { type: 'limit', limitPrice: null }, { currency: '' }].forEach((bad, i) => eq(J.validateOrder(Object.assign({}, o, bad)).ok, false, 'bad order ' + i));
    eq(J.simulateOrder(Object.assign({}, o, { limitPrice: -5 }), walk(5, 1)).status, 'rejected');
  });
  await t('D-07', 'walk-forward runs isolated folds with warm-up, embargo and frozen parameters', () => {
    ok(typeof T.runWalkForward === 'function', 'T.runWalkForward');
    const bars = walk(700, 11);
    const r = T.runWalkForward(bars, rules(), { trainBars: 200, embargoBars: 10, testBars: 100 });
    ok(r.ok, r.errors && r.errors.join()); ok(r.folds.length >= 3);
    eq(r.warmupBars, T.requiredWarmup(rules())); ok(r.warmupBars >= 12);
    const hashes = new Set(r.folds.map(f => f.rulesHash)); eq(hashes.size, 1, 'parameters frozen across folds');
    r.folds.forEach(f => {
      eq(f.outOfSample.positionAtStart, 0, 'flat at test start');
      eq(f.outOfSample.openPositionAtEnd, null, 'closed at test end');
      ok(f.outOfSample.fills.every(x => x.index >= f.outOfSample.tradeFromIndex), 'no fills during warm-up');
      ok(f.test[0] - f.train[1] - 1 === 10, 'embargo respected');
    });
    // Isolation: changing bars inside fold 2's test window must not change fold 1 results.
    const alt = bars.map((b, i) => i >= r.folds[1].test[0] && i <= r.folds[1].test[1] ? Object.assign({}, b, { close: b.close * 1.1, high: b.high * 1.1 }) : b);
    const r2 = T.runWalkForward(alt, rules(), { trainBars: 200, embargoBars: 10, testBars: 100 });
    eq(JSON.stringify(r2.folds[0].outOfSample.stats), JSON.stringify(r.folds[0].outOfSample.stats), 'fold isolation');
  });
  await t('D-08', 'zero, negative, non-finite or excessive walk-forward parameters are refused quickly (no hang)', () => {
    const code = "const T=require(" + JSON.stringify(path.join(base, 'core', 'backtest.js')) + ");const bad=[{trainBars:10,embargoBars:0,testBars:0},{trainBars:-5,embargoBars:0,testBars:10},{trainBars:10,embargoBars:-1,testBars:10},{trainBars:NaN,embargoBars:0,testBars:10},{trainBars:10,embargoBars:0,testBars:Infinity},{trainBars:1,embargoBars:0,testBars:1,maxFolds:1e9}];const out=bad.map(o=>{const r=T.walkForward(1e7,o);return r&&r.ok===false});console.log(JSON.stringify(out));";
    const p = spawnSync(process.execPath, ['-e', code], { timeout: 4000, encoding: 'utf8' });
    ok(!p.error && p.status === 0, 'child did not finish within 4 s (hang) or crashed: ' + (p.error ? p.error.code : p.stderr.split('\n')[0]));
    eq(JSON.parse(p.stdout.trim()), [true, true, true, true, true, true]);
  });

  console.log('Ledgers and fills');
  const F = (id, side, qty, price, fee, time, ccy, inst) => ({ id, instrumentId: inst || 'X', side, qty, price, fee: fee || 0, currency: ccy || 'USD', timeUtc: time, source: 'manual' });
  await t('D-09', 'currency-specific ledgers; base-currency consolidation only with sourced FX rates', () => {
    const L = J.ledger([F('a', 'buy', 1, 100, 1, '2026-01-01T00:00:00Z', 'USD', 'AAPL'), F('b', 'buy', 2, 50, 1, '2026-01-01T01:00:00Z', 'EUR', 'SAP')], { initialCash: { USD: 1000, EUR: 1000 } });
    ok(L.byCurrency && L.byCurrency.USD && L.byCurrency.EUR, 'byCurrency');
    near(L.byCurrency.USD.cash, 899); near(L.byCurrency.EUR.cash, 899);
    ok(!('cash' in L) || L.cash === null, 'no mixed-currency cash total');
    const miss = J.consolidate(L, 'USD', []); eq(miss.ok, false); ok(/EUR/.test(miss.errors.join()), 'names the missing rate');
    const c = J.consolidate(L, 'USD', [{ from: 'EUR', to: 'USD', value: 1.1, source: 'ECB', asOfUtc: '2026-01-01T00:00:00Z' }]);
    ok(c.ok, c.errors && c.errors.join()); near(c.cash, 899 + 899 * 1.1); eq(c.rates[0].source, 'ECB');
    eq(J.consolidate(L, 'USD', [{ from: 'EUR', to: 'USD', value: 1.1 }]).ok, false, 'rate without provenance refused');
  });
  await t('D-10a', 'duplicate-fill detection compares the whole fill (currency, order, fee)', () => {
    const a = F('x', 'buy', 1, 10, 0, '2026-01-01T00:00:00Z');
    eq(J.mergeFills([a], [Object.assign({}, a, { currency: 'EUR' })]).ok, false, 'currency differs');
    eq(J.mergeFills([a], [Object.assign({}, a, { orderId: 'o9' })]).ok, false, 'order differs');
    const csv = 'time,symbol,side,qty,price,fee,id\n2026-01-01T00:00:00Z,X,buy,1,10,0,dup\n2026-01-01T00:00:00Z,X,buy,1,10,5,dup\n';
    eq(J.parseFillsCsv(csv).ok, false, 'same id, different fee inside one file');
  });
  await t('D-10b', 'reversal fill fees are allocated pro rata between the closing and the new trade', () => {
    const L = J.ledger([F('a', 'buy', 1, 10, 0, '2026-01-01T00:00:00Z'), F('b', 'sell', 3, 12, 3, '2026-01-01T01:00:00Z')]);
    near(L.trades[0].fees, 1, 'closing trade gets 1/3'); near(L.trades[0].net, 1);
    near(L.positions[0].openTrade.fees, 2, 'new short gets 2/3');
    near(L.fees, 3);
  });
  await t('D-10c', 'paper-order settlement is atomic and does not mutate state on failure', () => {
    ok(typeof J.settleOrders === 'function', 'J.settleOrders');
    const bars = walk(10, 4);
    const state = { fills: [], orders: [{ id: 'o1', instrumentId: 'X', side: 'buy', type: 'market', qty: 1, createdAtUtc: bars[1].openTimeUtc, status: 'working', feeBps: 0, slippageBps: 0, currency: 'USD' }] };
    const frozen = JSON.stringify(state);
    const r = J.settleOrders(state, 'X', bars);
    ok(r.ok); eq(r.state.orders[0].status, 'filled'); eq(r.state.fills.length, 1); eq(JSON.stringify(state), frozen, 'input untouched');
    const again = J.settleOrders(r.state, 'X', bars); eq(again.state.fills.length, 1, 'idempotent');
    const clash = { fills: [Object.assign({}, r.state.fills[0], { price: 1 })], orders: frozen && JSON.parse(frozen).orders };
    const bad = J.settleOrders(clash, 'X', bars); eq(bad.ok, false); eq(clash.orders[0].status, 'working', 'no partial status change');
  });

  console.log('Backup, providers and data refresh');
  await t('D-11', 'backup restore validates everything and is all-or-nothing', async () => {
    delete require.cache[require.resolve(path.join(base, 'storage', 'store.js'))];
    const holder = {}; global.self = holder; global.TIS = undefined;
    holder.TIS = { contracts: C, journal: J };
    require(path.join(base, 'storage', 'store.js'));
    const S = holder.TIS.store; delete global.self;
    ok(S && typeof S.validateBackup === 'function', 'S.validateBackup');
    const snap = C.buildEvidencePacket({ instrumentId: 'X', asOfUtc: '2026-01-05T12:00:00Z', mode: 'strict', horizons: ['1h'], evidence: [], methodology: {}, datasets: [], provenance: { assumptions: [] }, scores: {}, conflicts: [], gaps: [] });
    const good = { schema: 'tis-export-2.0', settings: [], watchlists: [{ key: 'default', value: [{ id: 'BTC-USD', source: 'coinbase', name: 'B' }] }], snapshots: [{ key: snap.id, value: { snapshot: snap, evidence: [] } }], events: [], journal: [] };
    eq(S.validateBackup(good).ok, true, JSON.stringify(S.validateBackup(good).errors));
    const badHash = JSON.parse(JSON.stringify(good)); badHash.snapshots[0].value.snapshot.mode = 'assumed';
    eq(S.validateBackup(badHash).ok, false, 'tampered snapshot');
    const badFill = JSON.parse(JSON.stringify(good)); badFill.journal = [{ key: 'default', value: { fills: [{ id: 'f', side: 'buy', qty: -1 }], orders: [], plans: {} } }];
    eq(S.validateBackup(badFill).ok, false, 'invalid fill');
    await S.put('watchlists', 'default', [{ id: 'KEEP', source: 'coinbase', name: 'keep' }]);
    let rejected = false; try { await S.restoreAll(badFill); } catch (e) { rejected = true; }
    ok(rejected, 'restore must reject');
    eq((await S.get('watchlists', 'default'))[0].id, 'KEEP', 'nothing written on rejection');
    await S.restoreAll(good); eq((await S.get('watchlists', 'default'))[0].id, 'BTC-USD');
  });
  await t('A-01', 'in-memory storage fallback returns stored values (found during correction)', async () => {
    delete require.cache[require.resolve(path.join(base, 'storage', 'store.js'))];
    const holder = { TIS: { contracts: C, journal: J } }; global.self = holder; require(path.join(base, 'storage', 'store.js')); delete global.self;
    await holder.TIS.store.put('watchlists', 'default', [{ id: 'BTC-USD' }]);
    const v = await holder.TIS.store.get('watchlists', 'default'); ok(Array.isArray(v) && v[0].id === 'BTC-USD', JSON.stringify(v));
  });
  await t('D-17', 'provider: empty responses, cancellation without retries, timeouts reported correctly', async () => {
    let calls = 0;
    global.fetch = async () => { calls++; return { ok: true, status: 200, json: async () => [] }; };
    let e1 = null; try { await P.coinbaseCandles('ZZZ-USD', '1h', 2, {}); } catch (e) { e1 = e; }
    ok(e1 && e1.code === 'empty', 'empty response must be an error with code "empty", got ' + (e1 && e1.code));
    calls = 0;
    global.fetch = (url, o) => new Promise((res, rej) => { calls++; o.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))); });
    const ctl = new AbortController(); const pr = P.fetchJson('https://x/', { signal: ctl.signal, retries: 3, timeoutMs: 5000 }); setTimeout(() => ctl.abort(), 20);
    let e2 = null; try { await pr; } catch (e) { e2 = e; }
    eq(e2 && e2.code, 'cancelled'); eq(calls, 1, 'no retry after the user cancels');
    calls = 0;
    let e3 = null; try { await P.fetchJson('https://x/', { retries: 0, timeoutMs: 30 }); } catch (e) { e3 = e; }
    eq(e3 && e3.code, 'timeout');
  });
  await t('D-18', 'gaps and coverage are recalculated after a refresh merge', () => {
    ok(typeof B.mergeRefresh === 'function', 'B.mergeRefresh');
    const old = walk(10, 1); const fresh = walk(14, 1).slice(10); old.splice(4, 1);
    const m = B.mergeRefresh(old, fresh.concat([walk(14, 1)[4]]));
    eq(m.bars.length, 14); eq(m.gaps.length, 0, 'gap filled by refresh must disappear');
    const m2 = B.mergeRefresh(walk(10, 1), walk(14, 1).slice(12)); eq(m2.gaps.length, 1); eq(m2.gaps[0].missingBars, 2);
  });
  await t('D-19', 'provider revisions of closed candles are detected and recorded, not silently overwritten', () => {
    const old = walk(5, 1); const fresh = [Object.assign({}, old[2], { close: old[2].close * 1.05, high: Math.max(old[2].high, old[2].close * 1.05) })];
    const m = B.mergeRefresh(old, fresh, { nowMs: Date.UTC(2026, 0, 9) });
    eq(m.revisions.length, 1); eq(m.revisions[0].openTimeUtc, old[2].openTimeUtc); near(m.revisions[0].previous.close, old[2].close);
    eq(m.bars[2].revised, true);
    const same = B.mergeRefresh(old, [old[2]]); eq(same.revisions.length, 0);
  });
  await t('D-22', 'empty, single-bar and provisional-only datasets do not crash any engine', () => {
    const prov = walk(3, 1).map(b => Object.assign({}, b, { status: 'provisional', availableAtUtc: null }));
    eq(B.closedAsOf(prov, Date.UTC(2030, 0, 1)).length, 0);
    eq(B.aggregate([], '4h', Date.UTC(2030, 0, 1)).length, 0);
    eq(R.evaluate([]).regime, 'insufficient-data');
    eq(T.run(walk(1, 1), rules()).ok, false, 'one bar: refused with a message, not a crash');
    eq(T.run([], rules()).ok, false, 'empty: refused');
    ok(J.autopsy({ instrumentId: 'X', side: 'long', fills: [], entryTimeUtc: '2026-01-01T00:00:00Z', exitTimeUtc: null, realized: 0, fees: 0 }, [], prov, null, []));
    eq(I.computeStandardSet([]).rsi.ready, false);
  });
  await t('D-25', 'indicator methodology registry: warm-up, units, formula and readiness for every indicator', () => {
    ok(typeof I.methodology === 'function', 'I.methodology');
    const m = I.methodology(walk(60, 1));
    Object.keys(I.REGISTRY).forEach(id => { const x = m.find(r => r.id === id); ok(x, id); ok(x.formula && x.formula.length > 10, id + ' formula'); ok(typeof x.warmupBars === 'number'); ok('firstReadyUtc' in x); });
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (process.env.ADV_LOG) require('fs').writeFileSync(process.env.ADV_LOG, results.join('\n') + '\n' + pass + ' passed, ' + fail + ' failed\n');
  process.exit(fail ? 1 : 0);
})();
