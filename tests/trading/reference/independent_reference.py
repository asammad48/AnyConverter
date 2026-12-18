"""Independent reference answers for Trading Studio's critical calculations.

Written from the documented rules, in Python, WITHOUT reading or calling the JavaScript engine. The output JSON is committed as
tests/trading/fixtures/independent_reference.json and compared with the engine by tests/trading/test_independent_reference.js.
Run: python3 tests/trading/reference/independent_reference.py tests/trading/fixtures/independent_reference.json
"""
import json, math, statistics, sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

UTC = timezone.utc
def iso(dt): return dt.astimezone(UTC).strftime('%Y-%m-%dT%H:%M:%S.000Z')
out = {}

# 1. FIFO ledger per currency (realized excludes fees; reversal fee split pro rata by quantity).
fills = [
    ('f1', 'A', 'buy', 10, 100.0, 1.0, 'USD', '2026-01-05T10:00:00Z'),
    ('f2', 'A', 'buy', 5, 110.0, 0.5, 'USD', '2026-01-05T11:00:00Z'),
    ('f3', 'A', 'sell', 12, 120.0, 1.2, 'USD', '2026-01-05T12:00:00Z'),   # closes 10 @100 and 2 @110
    ('f4', 'A', 'sell', 8, 115.0, 2.0, 'USD', '2026-01-05T13:00:00Z'),    # closes 3 @110, opens short 5 @115
    ('f5', 'A', 'buy', 5, 105.0, 0.5, 'USD', '2026-01-05T14:00:00Z'),     # covers short 5 @115
    ('e1', 'B', 'buy', 4, 50.0, 0.4, 'EUR', '2026-01-05T10:30:00Z'),
    ('e2', 'B', 'sell', 1, 55.0, 0.1, 'EUR', '2026-01-05T15:00:00Z'),
]
init = {'USD': 10000.0, 'EUR': 1000.0}
cash = dict(init); realized = {'USD': 0.0, 'EUR': 0.0}; fees = {'USD': 0.0, 'EUR': 0.0}; lots = {}
trades = []; open_trade = {}
for fid, inst, side, qty, px, fee, ccy, ts in sorted(fills, key=lambda f: (f[7], f[0])):
    key = (inst, ccy); L = lots.setdefault(key, []); d = 1 if side == 'buy' else -1
    cash[ccy] += -qty * px if side == 'buy' else qty * px
    cash[ccy] -= fee; fees[ccy] += fee
    closable = sum(abs(l[0]) for l in L if (l[0] > 0) != (d > 0))
    close_qty = min(qty, closable); open_qty = qty - close_qty
    fee_close = fee * close_qty / qty; fee_open = fee - fee_close; remaining = close_qty
    if close_qty > 0:
        t = open_trade[key]; t['allocations'].append({'fillId': fid, 'role': 'exit', 'qty': close_qty, 'price': px, 'fee': fee_close})
        while remaining > 1e-12:
            lot = L[0]; take = min(remaining, abs(lot[0])); sign = 1 if lot[0] > 0 else -1
            pnl = (px - lot[1]) * take * sign; realized[ccy] += pnl; t['realized'] += pnl
            lot[0] -= take * sign; remaining -= take
            if abs(lot[0]) < 1e-12: L.pop(0)
        if not L:
            trades.append(t); del open_trade[key]
    if open_qty > 0:
        t = open_trade.setdefault(key, {'instrumentId': inst, 'currency': ccy, 'side': 'long' if d > 0 else 'short', 'realized': 0.0, 'allocations': []})
        t['allocations'].append({'fillId': fid, 'role': 'entry', 'qty': open_qty, 'price': px, 'fee': fee_open})
        L.append([open_qty * d, px])
positions = []
for (inst, ccy), L in sorted(lots.items()):
    q = sum(l[0] for l in L)
    if abs(q) > 1e-12: positions.append({'instrumentId': inst, 'currency': ccy, 'qty': q, 'avgPrice': sum(l[0] * l[1] for l in L) / q})
out['fifo'] = {'fills': [dict(id=f[0], instrumentId=f[1], side=f[2], qty=f[3], price=f[4], fee=f[5], currency=f[6], timeUtc=f[7], source='import') for f in fills],
               'initialCash': init, 'cash': cash, 'realized': realized, 'fees': fees, 'positions': positions,
               'trades': [{'side': t['side'], 'realized': t['realized'], 'allocations': t['allocations']} for t in trades]}

# 2. FX consolidation to USD with a sourced rate; risk conversion.
rate = 1.08
out['fx'] = {'rate': {'from': 'EUR', 'to': 'USD', 'value': rate, 'source': 'Test rate', 'asOfUtc': '2026-01-05T16:00:00Z'},
             'consolidated': {'cash': cash['USD'] + cash['EUR'] * rate, 'realized': realized['USD'] + realized['EUR'] * rate, 'fees': fees['USD'] + fees['EUR'] * rate},
             'convert': {'amount': 250.0, 'value': 250.0 * rate}}

# 3. Exposure (cost vs market) for the open positions with a mark on B only.
marks = {'B': 60.0}
cost = {}; market = {}
for p in positions:
    c = cost.setdefault(p['currency'], {'gross': 0.0, 'net': 0.0}); v = p['qty'] * p['avgPrice']; c['gross'] += abs(v); c['net'] += v
    m = market.setdefault(p['currency'], {'gross': 0.0, 'net': 0.0, 'unmarked': []})
    if p['instrumentId'] in marks: mv = p['qty'] * marks[p['instrumentId']]; m['gross'] += abs(mv); m['net'] += mv
    else: m['unmarked'].append(p['instrumentId'])
out['exposure'] = {'marks': marks, 'atCost': cost, 'atMarket': market}

# 4. Hourly bars (24x7) -> daily aggregation with one missing hour on day 2.
def bar_vals(i): o = 100 + i * 0.5; c = o + (1 if i % 3 else -1); return o, max(o, c) + 0.3, min(o, c) - 0.2, c, 10 + i
start = datetime(2026, 1, 5, tzinfo=UTC); hourly = []
for i in range(48):
    if i == 30: continue
    o, h, l, c, v = bar_vals(i); hourly.append({'open': iso(start + timedelta(hours=i)), 'o': o, 'h': h, 'l': l, 'c': c, 'v': v})
daily = []
for d in range(2):
    g = [b for b in hourly if b['open'].startswith((start + timedelta(days=d)).strftime('%Y-%m-%d'))]
    daily.append({'open': iso(start + timedelta(days=d)), 'o': g[0]['o'], 'h': max(b['h'] for b in g), 'l': min(b['l'] for b in g), 'c': g[-1]['c'], 'v': sum(b['v'] for b in g), 'n': len(g), 'complete': len(g) == 24})
out['agg24x7'] = {'hourly': hourly, 'daily': daily}

# 5. NYSE hourly bars on an early-close day (2026-11-27, 13:00 New York) and a normal day -> daily bars (zoneinfo, not the engine).
NY = ZoneInfo('America/New_York'); xd = []
for day, close_h in (('2026-11-25', 16), ('2026-11-27', 13)):
    y, m, dd = map(int, day.split('-')); op = datetime(y, m, dd, 9, 30, tzinfo=NY); cl = datetime(y, m, dd, close_h, 0, tzinfo=NY)
    slots = []; t = op
    while t < cl: slots.append(t); t += timedelta(hours=1)
    bars = [{'open': iso(s), 'o': 50 + k, 'h': 51 + k, 'l': 49 + k, 'c': 50.5 + k, 'v': 1} for k, s in enumerate(slots)]
    xd.append({'day': day, 'hourly': bars, 'daily': {'open': iso(op), 'close': iso(cl), 'o': bars[0]['o'], 'h': max(b['h'] for b in bars), 'l': min(b['l'] for b in bars), 'c': bars[-1]['c'], 'n': len(bars)}})
out['aggXnys'] = xd

# 6. Availability and revisions: which close is known at each as-of time.
out['availability'] = {
    'bars': [{'open': '2026-01-05T00:00:00Z', 'close': '2026-01-05T01:00:00Z', 'availableAtUtc': None, 'firstObservedAtUtc': '2026-01-05T03:00:00Z', 'v1': 10.0},
             {'open': '2026-01-05T01:00:00Z', 'close': '2026-01-05T02:00:00Z', 'availableAtUtc': '2026-01-05T02:30:00Z', 'firstObservedAtUtc': '2026-01-06T00:00:00Z', 'v1': 11.0},
             {'open': '2026-01-05T02:00:00Z', 'close': '2026-01-05T03:00:00Z', 'availableAtUtc': None, 'firstObservedAtUtc': None, 'v1': 12.0}],
    'revision': {'bar': 0, 'close': 10.5, 'firstObservedAtUtc': '2026-01-05T05:00:00Z'},
    # expected known closes per as-of, strict and assumed (rules: stated time, else first observation; assumed = close time; revision from its observation)
    'expect': [
        {'asOf': '2026-01-05T02:15:00Z', 'strict': [], 'assumed': [10.0]},
        {'asOf': '2026-01-05T02:45:00Z', 'strict': [11.0], 'assumed': [10.0, 11.0]},
        {'asOf': '2026-01-05T03:30:00Z', 'strict': [10.0, 11.0], 'assumed': [10.0, 11.0, 12.0]},
        {'asOf': '2026-01-05T06:00:00Z', 'strict': [10.5, 11.0], 'assumed': [10.5, 11.0, 12.0]},
    ]}

# 7. Walk-forward partitions (train | embargo | test, rolling by test length).
def wf(n, tr, em, te):
    res = []; s = 0
    while s + tr + em + te <= n: res.append({'train': [s, s + tr - 1], 'test': [s + tr + em, s + tr + em + te - 1]}); s += te
    return res
out['walkForward'] = {'n': 1000, 'train': 300, 'embargo': 10, 'test': 100, 'folds': wf(1000, 300, 10, 100)}

# 8. Paper orders against closed bars after creation (market: next open; limit buy: low <= limit at min(open, limit); stop sell: low <= stop at min(open, stop)*(1-slip)).
pbars = [{'open': '2026-01-05T10:00:00Z', 'o': 100, 'h': 102, 'l': 99, 'c': 101}, {'open': '2026-01-05T11:00:00Z', 'o': 101, 'h': 103, 'l': 97, 'c': 98}, {'open': '2026-01-05T12:00:00Z', 'o': 98, 'h': 99, 'l': 94, 'c': 95}]
slip = 10 / 1e4; fee_rate = 20 / 1e4
orders = [
    {'id': 'm1', 'side': 'buy', 'type': 'market', 'qty': 2, 'createdAtUtc': '2026-01-05T09:30:00Z', 'expect': {'price': 100 * (1 + slip), 'bar': '2026-01-05T10:00:00Z'}},
    {'id': 'l1', 'side': 'buy', 'type': 'limit', 'qty': 1, 'limitPrice': 98.0, 'createdAtUtc': '2026-01-05T09:30:00Z', 'expect': {'price': 98.0, 'bar': '2026-01-05T11:00:00Z'}},
    # 11:00 low is 97 (> 96): no trigger; 12:00 low 94 triggers at min(open 98, stop 96). (Reference corrected on 2026-12-18: an earlier
    # draft of this file wrongly expected the 11:00 bar; the engine was right.)
    {'id': 's1', 'side': 'sell', 'type': 'stop', 'qty': 1, 'stopPrice': 96.0, 'createdAtUtc': '2026-01-05T09:30:00Z', 'expect': {'price': 96.0 * (1 - slip), 'bar': '2026-01-05T12:00:00Z'}},
]
for o in orders: o['expect']['fee'] = o['expect']['price'] * o['qty'] * fee_rate
out['paperOrders'] = {'bars': pbars, 'feeBps': 20, 'slippageBps': 10, 'orders': orders}

# 9. Correlation of log returns on identical intervals (series B misses day 5).
a = [100 * (1.01 ** i) * (1 + 0.02 * math.sin(i)) for i in range(12)]
bb = [50 * (1.005 ** i) * (1 + 0.03 * math.cos(i * 1.3)) for i in range(12)]
days = [datetime(2026, 1, 5, tzinfo=UTC) + timedelta(days=i) for i in range(12)]
ra = {(days[i - 1], days[i]): math.log(a[i] / a[i - 1]) for i in range(1, 12)}
keep_b = [i for i in range(12) if i != 5]
rb = {}
for j in range(1, len(keep_b)):
    i0, i1 = keep_b[j - 1], keep_b[j]
    if i1 == i0 + 1: rb[(days[i0], days[i1])] = math.log(bb[i1] / bb[i0])
pairs = sorted(k for k in ra if k in rb)
out['correlation'] = {'a': [{'open': iso(days[i]), 'c': a[i]} for i in range(12)], 'b': [{'open': iso(days[i]), 'c': bb[i]} for i in keep_b],
                      'pairs': len(pairs), 'r': statistics.correlation([ra[k] for k in pairs], [rb[k] for k in pairs])}

# 10. Backtest arithmetic: always-in rule (close > 0) enters at bar 1 open; forced exit at last close; fees and slippage both sides.
bt = [{'open': iso(datetime(2026, 1, 5, tzinfo=UTC) + timedelta(hours=i)), 'o': 100 + i, 'h': 101.5 + i, 'l': 99 + i, 'c': 100.5 + i} for i in range(10)]
cap, fee_b, slip_b = 10000.0, 25 / 1e4, 10 / 1e4
buy_px = bt[1]['o'] * (1 + slip_b); q = math.floor(cap / (buy_px * (1 + fee_b)) * 1e8) / 1e8
cash_bt = cap - q * buy_px * (1 + fee_b); sell_px = bt[-1]['c'] * (1 - slip_b); final = cash_bt + q * sell_px * (1 - fee_b)
bq = cap / (bt[0]['o'] * (1 + slip_b) * (1 + fee_b)); bench_final = bq * bt[-1]['c'] * (1 - slip_b) * (1 - fee_b)
out['backtest'] = {'bars': bt, 'feeBps': 25, 'slippageBps': 10, 'capital': cap, 'qty': q, 'finalEquity': final, 'netReturnPct': (final / cap - 1) * 100,
                   'benchmarkFinal': bench_final, 'benchmarkReturnPct': (bench_final / cap - 1) * 100}

json.dump(out, open(sys.argv[1], 'w'), indent=1)
print('written', sys.argv[1])
