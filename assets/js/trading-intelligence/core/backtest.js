/* Trading Intelligence Studio - deterministic strategy replay (engine v1.0.0). Paper research only.
 * Integrity rules:
 *  - Signals are evaluated on CLOSED bar i and filled at the OPEN of bar i+1 (next executable price), never at bar i.
 *  - Protective stops are checked intrabar from the fill bar on; a gap through the stop fills at the open (worse price).
 *  - Same-bar ambiguity (stop and exit both possible) resolves to the stop (conservative).
 *  - Fees and slippage are applied on every fill, adverse to the trader.
 *  - Rules use a restricted, whitelisted schema; no code is evaluated. Long-only in v1. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var I = isNode ? require('./indicators.js') : root.TIS.indicators;
  var C = isNode ? require('./contracts.js') : root.TIS.contracts;
  var api = factory(I, C);
  if (isNode) module.exports = api; else { root.TIS = root.TIS || {}; root.TIS.backtest = api; }
})(typeof self !== 'undefined' ? self : this, function (I, C) {
  'use strict';
  var ENGINE_VERSION = '1.0.0', RULE_SCHEMA = '1.0';
  var OPS = ['crossesAbove', 'crossesBelow', '>', '<', '>=', '<='];
  var IND = ['ema', 'sma', 'rsi', 'adx', 'atr', 'macdHist', 'stochK', 'donchianUpperPrev', 'donchianLowerPrev'];
  var FIELDS = ['open', 'high', 'low', 'close'];
  function ok(x) { return typeof x === 'number' && isFinite(x); }

  function validateOperand(o, path, e) {
    if (!o || typeof o !== 'object') { e.push(path + ' missing'); return; }
    var keys = Object.keys(o);
    if ('const' in o) { if (!ok(o.const)) e.push(path + '.const must be a number'); return; }
    if ('field' in o) { if (FIELDS.indexOf(o.field) < 0) e.push(path + '.field not allowed'); return; }
    if ('ind' in o) {
      if (IND.indexOf(o.ind) < 0) e.push(path + '.ind "' + o.ind + '" not in whitelist');
      if ('n' in o && !(Number.isInteger(o.n) && o.n >= 2 && o.n <= 500)) e.push(path + '.n must be an integer 2..500');
      keys.forEach(function (k) { if (['ind', 'n'].indexOf(k) < 0) e.push(path + '.' + k + ' not allowed'); });
      return;
    }
    e.push(path + ' must be {const}, {field} or {ind}');
  }
  function validateRules(r) {
    var e = [];
    if (!r || r.schemaVersion !== RULE_SCHEMA) return { ok: false, errors: ['rule schemaVersion must be ' + RULE_SCHEMA] };
    if (r.side !== 'long') e.push('only long side is supported in engine v1');
    function conds(list, path) {
      if (!Array.isArray(list) || !list.length) { e.push(path + ' needs at least one condition'); return; }
      if (list.length > 8) e.push(path + ' has too many conditions (max 8)');
      list.forEach(function (c, i) {
        if (OPS.indexOf(c.op) < 0) e.push(path + '[' + i + '].op not allowed');
        validateOperand(c.left, path + '[' + i + '].left', e); validateOperand(c.right, path + '[' + i + '].right', e);
      });
    }
    conds(r.entry && r.entry.all, 'entry.all');
    if (r.exit) conds(r.exit.any, 'exit.any');
    if (r.stop && !(r.stop.type === 'atr' && ok(r.stop.mult) && r.stop.mult > 0 && Number.isInteger(r.stop.n))) e.push('stop must be {type:"atr", n, mult>0}');
    var x = r.execution || {};
    if (x.fill !== 'next-open') e.push('execution.fill must be "next-open"');
    if (!(ok(x.feeBps) && x.feeBps >= 0)) e.push('execution.feeBps required (>= 0)');
    if (!(ok(x.slippageBps) && x.slippageBps >= 0)) e.push('execution.slippageBps required (>= 0)');
    var s = r.sizing || {};
    if (!(s.type === 'fraction' && ok(s.pct) && s.pct > 0 && s.pct <= 100)) e.push('sizing must be {type:"fraction", pct 0..100}');
    if (!(ok(r.initialCapital) && r.initialCapital > 0)) e.push('initialCapital required');
    return { ok: e.length === 0, errors: e };
  }

  function seriesFor(o, cols, cache) {
    if ('const' in o) return null;
    if ('field' in o) return cols[o.field];
    var key = o.ind + ':' + (o.n || '');
    if (cache[key]) return cache[key];
    var s, n = o.n;
    switch (o.ind) {
      case 'ema': s = I.ema(cols.close, n || 21); break;
      case 'sma': s = I.sma(cols.close, n || 20); break;
      case 'rsi': s = I.rsi(cols.close, n || 14); break;
      case 'adx': s = I.adx(cols.high, cols.low, cols.close, n || 14).adx; break;
      case 'atr': s = I.atr(cols.high, cols.low, cols.close, n || 14); break;
      case 'macdHist': s = I.macd(cols.close, 12, 26, 9).hist; break;
      case 'stochK': s = I.stochastic(cols.high, cols.low, cols.close, n || 14, 3, 3).k; break;
      case 'donchianUpperPrev': s = [null].concat(I.donchian(cols.high, cols.low, n || 20).upper.slice(0, -1)); break;
      case 'donchianLowerPrev': s = [null].concat(I.donchian(cols.high, cols.low, n || 20).lower.slice(0, -1)); break;
    }
    cache[key] = s; return s;
  }
  function val(o, s, i) { return 'const' in o ? o.const : (i >= 0 ? s[i] : null); }
  function condAt(c, cols, cache, i) {
    var ls = seriesFor(c.left, cols, cache), rs = seriesFor(c.right, cols, cache);
    var a = val(c.left, ls, i), b = val(c.right, rs, i);
    if (!ok(a) || !ok(b)) return null; // not ready => no signal
    if (c.op === '>') return a > b; if (c.op === '<') return a < b; if (c.op === '>=') return a >= b; if (c.op === '<=') return a <= b;
    var pa = val(c.left, ls, i - 1), pb = val(c.right, rs, i - 1);
    if (!ok(pa) || !ok(pb)) return null;
    if (c.op === 'crossesAbove') return pa <= pb && a > b;
    if (c.op === 'crossesBelow') return pa >= pb && a < b;
    return null;
  }

  // Deterministic PRNG for reproducible bootstrap.
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function run(bars, rules, opts) {
    opts = opts || {};
    var v = validateRules(rules); if (!v.ok) return { ok: false, errors: v.errors };
    var provisional = bars.filter(function (b) { return b.status !== 'closed'; });
    if (provisional.length) return { ok: false, errors: ['backtests use closed bars only; ' + provisional.length + ' provisional bar(s) supplied'] };
    var cols = I.columns(bars), cache = {}, n = bars.length, x = rules.execution;
    var fee = x.feeBps / 1e4, slip = x.slippageBps / 1e4;
    var stopAtr = rules.stop ? I.atr(cols.high, cols.low, cols.close, rules.stop.n) : null;
    var cash = rules.initialCapital, qty = 0, stop = null, entryIx = -1, pending = null;
    var fills = [], trades = [], equity = [], openTrade = null, ambiguous = 0;

    function fill(i, side, rawPrice, reason, signalIx) {
      var price = side === 'buy' ? rawPrice * (1 + slip) : rawPrice * (1 - slip);
      var q = side === 'buy' ? Math.floor((cash * rules.sizing.pct / 100) / (price * (1 + fee)) * 1e8) / 1e8 : qty;
      if (q <= 0) return false;
      var notional = q * price, f = notional * fee;
      if (side === 'buy') { cash -= notional + f; qty = q; } else { cash += notional - f; qty = 0; }
      var rec = { index: i, timeUtc: bars[i].openTimeUtc, side: side, rawPrice: rawPrice, price: price, qty: q, fee: f,
        slippageCost: Math.abs(price - rawPrice) * q, reason: reason, signalBarCloseUtc: signalIx >= 0 ? bars[signalIx].closeTimeUtc : null };
      fills.push(rec);
      if (side === 'buy') openTrade = { entry: rec };
      else { trades.push({ entry: openTrade.entry, exit: rec, holdingBars: i - openTrade.entry.index,
        pnl: (rec.price * rec.qty - rec.fee) - (openTrade.entry.price * openTrade.entry.qty + openTrade.entry.fee),
        returnPct: ((rec.price * rec.qty - rec.fee) / (openTrade.entry.price * openTrade.entry.qty + openTrade.entry.fee) - 1) * 100 }); openTrade = null; }
      return true;
    }

    for (var i = 0; i < n; i++) {
      var b = bars[i];
      // 1) Execute order decided on the previous closed bar at this bar's open.
      if (pending) {
        if (pending.side === 'buy' && qty === 0) {
          if (fill(i, 'buy', b.open, pending.reason, pending.signalIx)) {
            entryIx = i;
            stop = rules.stop && ok(stopAtr[pending.signalIx]) ? fills[fills.length - 1].rawPrice - rules.stop.mult * stopAtr[pending.signalIx] : null;
          }
        } else if (pending.side === 'sell' && qty > 0) fill(i, 'sell', b.open, pending.reason, pending.signalIx);
        pending = null;
      }
      // 2) Intrabar protective stop (conservative: checked before any close-based exit on the same bar).
      var stoppedThisBar = false;
      if (qty > 0 && stop !== null && b.low <= stop) {
        var px = b.open <= stop ? b.open : stop; // gap through stop => open
        fill(i, 'sell', px, b.open <= stop ? 'stop (gap through, filled at open)' : 'stop', -1);
        stoppedThisBar = true; stop = null;
      }
      // 3) Decide on this CLOSED bar; executes next bar.
      if (i < n - 1) {
        if (qty === 0 && !stoppedThisBar) {
          var all = rules.entry.all.map(function (c) { return condAt(c, cols, cache, i); });
          var stopReady = !rules.stop || (ok(stopAtr[i]) && stopAtr[i] > 0); // never enter without the protective stop the rules require
          if (stopReady && all.every(function (r) { return r === true; })) pending = { side: 'buy', reason: 'entry rules met', signalIx: i };
        } else if (qty > 0 && rules.exit) {
          var any = rules.exit.any.map(function (c) { return condAt(c, cols, cache, i); });
          if (any.some(function (r) { return r === true; })) pending = { side: 'sell', reason: 'exit rule met', signalIx: i };
        }
      } else if (stoppedThisBar && rules.exit) ambiguous++;
      equity.push(cash + qty * b.close);
    }
    var last = bars[n - 1];
    var openPosition = qty > 0 ? { qty: qty, markPrice: last.close, unrealized: qty * last.close - (openTrade.entry.price * openTrade.entry.qty + openTrade.entry.fee) } : null;

    // Benchmark: buy at the first bar open, hold to last close, same costs.
    var bq = rules.initialCapital / (bars[0].open * (1 + slip) * (1 + fee));
    var bench = bars.map(function (bb) { return bq * bb.close; });

    var ppy = opts.periodsPerYear || null;
    var rets = trades.map(function (t) { return t.returnPct; });
    var stats = summarize(equity, rules.initialCapital, bench, trades, fills, ppy, opts.seed || 42, n);
    // Reconciliation: cash flows from fills must reproduce final cash exactly.
    var recon = rules.initialCapital;
    fills.forEach(function (f) { recon += f.side === 'buy' ? -(f.price * f.qty + f.fee) : (f.price * f.qty - f.fee); });
    var reconciled = Math.abs(recon - cash) < 1e-6 * Math.max(1, rules.initialCapital);
    return { ok: true, engineVersion: ENGINE_VERSION, rules: rules, fills: fills, trades: trades, openPosition: openPosition,
      equity: equity, benchmark: bench, stats: stats, reconciliation: { ok: reconciled, cashFromFills: recon, cash: cash },
      assumptions: { fill: 'next bar open after a closed-bar signal', sameBar: 'stop first', gapThroughStop: 'filled at open',
        feeBps: x.feeBps, slippageBps: x.slippageBps, side: 'long only', annualization: ppy ? ppy + ' periods/year' : 'not annualized' },
      inputHash: C.sha256Hex(C.canonicalJson({ rules: rules, bars: bars.map(function (q) { return [q.openTimeUtc, q.open, q.high, q.low, q.close]; }) })),
      tradeReturns: rets, ambiguousBars: ambiguous };
  }

  function summarize(equity, cap, bench, trades, fills, ppy, seed, nBars) {
    var end = equity[equity.length - 1], peak = -Infinity, mdd = 0;
    equity.forEach(function (e) { if (e > peak) peak = e; mdd = Math.max(mdd, (peak - e) / peak); });
    var turnover = fills.reduce(function (s, f) { return s + f.price * f.qty; }, 0) / cap;
    var inMarket = 0; trades.forEach(function (t) { inMarket += t.holdingBars; });
    var rets = trades.map(function (t) { return t.returnPct; });
    var ci = null;
    if (rets.length >= 5) {
      var rnd = mulberry32(seed), means = [];
      for (var k = 0; k < 2000; k++) { var s = 0; for (var j = 0; j < rets.length; j++) s += rets[Math.floor(rnd() * rets.length)]; means.push(s / rets.length); }
      means.sort(function (a, b) { return a - b; });
      ci = { method: 'bootstrap of per-trade returns (2000 resamples, seed ' + seed + '); ignores serial dependence', low: means[49], high: means[1949] };
    }
    var netReturnPct = (end / cap - 1) * 100;
    return { netReturnPct: netReturnPct, benchmarkReturnPct: (bench[bench.length - 1] / cap - 1) * 100, maxDrawdownPct: mdd * 100,
      trades: trades.length, winRatePct: trades.length ? trades.filter(function (t) { return t.pnl > 0; }).length / trades.length * 100 : null,
      turnover: turnover, exposurePct: nBars ? inMarket / nBars * 100 : 0, meanTradeReturnPct: rets.length ? rets.reduce(function (a, b) { return a + b; }, 0) / rets.length : null,
      meanTradeReturnCI95: ci, annualizedReturnPct: ppy && nBars > 1 ? (Math.pow(end / cap, ppy / nBars) - 1) * 100 : null,
      sampleWarning: trades.length < 30 ? 'fewer than 30 trades: results are statistically weak' : null };
  }

  /* Walk-forward partitions over bar indices with an embargo gap between train and test to avoid overlap leakage. */
  function walkForward(nBars, o) {
    var parts = [], start = 0;
    while (start + o.trainBars + o.embargoBars + o.testBars <= nBars) {
      parts.push({ train: [start, start + o.trainBars - 1], embargo: [start + o.trainBars, start + o.trainBars + o.embargoBars - 1],
        test: [start + o.trainBars + o.embargoBars, start + o.trainBars + o.embargoBars + o.testBars - 1] });
      start += o.testBars;
    }
    return parts;
  }

  return { ENGINE_VERSION: ENGINE_VERSION, RULE_SCHEMA: RULE_SCHEMA, INDICATOR_WHITELIST: IND, validateRules: validateRules, run: run, walkForward: walkForward };
});
