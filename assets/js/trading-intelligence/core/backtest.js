/* Trading Intelligence Studio - deterministic strategy replay (engine v1.0.0). Paper research only.
 * Integrity rules:
 *  - Signals are evaluated on CLOSED bar i and filled at the OPEN of bar i+1 (next executable price), never at bar i.
 *  - Protective stops are checked intrabar from the fill bar on; a gap through the stop fills at the open (worse price).
 *  - Same-bar ambiguity (stop and exit both possible) resolves to the stop (conservative).
 *  - Fees and slippage are applied on every fill, adverse to the trader.
 *  - Rules use a restricted, whitelisted schema; no code is evaluated. Long-only in v1.
 *  - Point in time (engine 1.2): a decision on bar i is made at its close and uses only data available then. 'strict' mode needs a
 *    known availability time (stated, or observed by this application); 'assumed' mode assumes unknown availability at the bar
 *    close and records every assumption. Revised candles are used only from the moment the revision was observed.
 *  - Gaps: an entry signal whose next bar is missing is not filled across the gap (default); returns never span a gap.
 *  - Strategy and benchmark pay the same terminal costs; every computation-affecting option is in the result hash. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var I = isNode ? require('./indicators.js') : root.TIS.indicators;
  var C = isNode ? require('./contracts.js') : root.TIS.contracts;
  var B = isNode ? require('./bars.js') : root.TIS.bars;
  var api = factory(I, C, B);
  if (isNode) module.exports = api; else { root.TIS = root.TIS || {}; root.TIS.backtest = api; }
})(typeof self !== 'undefined' ? self : this, function (I, C, B) {
  'use strict';
  var ENGINE_VERSION = '1.2.0', RULE_SCHEMA = '1.0';
  var LIMITS = { maxBps: 1000, minCapital: 1, maxCapital: 1e15, maxBars: 500000, maxFolds: 1000, maxWindow: 1e7, maxRevisionViews: 200 };
  var MODES = ['strict', 'assumed'], GAP_POLICIES = ['skip-signal', 'next-available'], INDICATOR_GAP_POLICIES = ['flag', 'skip-decision'];
  /* Annualization by exchange calendar: bars per year on that calendar.
   * 24x7: 365 days; xnys: 252 sessions/year x bar slots per regular session (13 x 30m, 7 x 1h incl. the 15:30 half hour, 2 x 4h). */
  // Slots per 6.5 h NYSE session, counted from the 09:30 open: 2h = 09:30, 11:30, 13:30, 15:30; 6h = 09:30, 15:30; 8h and 12h = one bar.
  var PER_SESSION = { '30m': 13, '1h': 7, '2h': 4, '4h': 2, '6h': 2, '8h': 1, '12h': 1, '1d': 1 };
  function annualization(tf, calendarId) {
    if (tf === '1w') return { periodsPerYear: 52, convention: '52 weeks/year' };
    if (tf === '1M') return { periodsPerYear: 12, convention: '12 calendar months/year' };
    if ((calendarId || '24x7') === '24x7') { var p = Math.round(365 * 864e5 / C.TIMEFRAMES[tf]); return { periodsPerYear: p, convention: '24/7 market: 365 days/year = ' + p + ' ' + tf + ' bars/year' }; }
    if (calendarId === 'xnys' && PER_SESSION[tf]) return { periodsPerYear: 252 * PER_SESSION[tf], convention: 'NYSE: 252 sessions/year x ' + PER_SESSION[tf] + ' ' + tf + ' bars/session = ' + (252 * PER_SESSION[tf]) + ' bars/year (early-close days not distinguished)' };
    throw new Error('no annualization convention for ' + tf + ' on ' + calendarId);
  }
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
      if ('const' in o && !(Math.abs(o.const) <= 1e12)) e.push(path + '.const out of range');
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
    if (r.stop && !(r.stop.type === 'atr' && ok(r.stop.mult) && r.stop.mult > 0 && r.stop.mult <= 50 && Number.isInteger(r.stop.n) && r.stop.n >= 2 && r.stop.n <= 500)) e.push('stop must be {type:"atr", n 2..500, mult >0..50}');
    var x = r.execution || {};
    if (x.fill !== 'next-open') e.push('execution.fill must be "next-open"');
    if (!(ok(x.feeBps) && x.feeBps >= 0 && x.feeBps <= LIMITS.maxBps)) e.push('execution.feeBps must be a number from 0 to ' + LIMITS.maxBps);
    if (!(ok(x.slippageBps) && x.slippageBps >= 0 && x.slippageBps <= LIMITS.maxBps)) e.push('execution.slippageBps must be a number from 0 to ' + LIMITS.maxBps);
    var s = r.sizing || {};
    if (!(s.type === 'fraction' && ok(s.pct) && s.pct > 0 && s.pct <= 100)) e.push('sizing must be {type:"fraction", pct 0..100}');
    if (!(ok(r.initialCapital) && r.initialCapital >= LIMITS.minCapital && r.initialCapital <= LIMITS.maxCapital)) e.push('initialCapital must be from ' + LIMITS.minCapital + ' to ' + LIMITS.maxCapital);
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

  /* opts.tradeFromIndex     : no signal before this bar (earlier bars are indicator warm-up only).
   * opts.forceExitAtEnd      : close any open position at the last bar's close (costs applied), so a window ends flat. The benchmark
   *                            pays the same exit slippage and fee; without it both are marked at the last close without exit costs.
   * opts.mode                : 'strict' (default) | 'assumed' — availability at each decision time (see header).
   * opts.gapPolicy           : 'skip-signal' (default; an entry is never filled across a missing bar) | 'next-available' (flagged).
   * opts.indicatorGapPolicy  : 'flag' (default; decisions whose indicator look-back spans a gap are counted) | 'skip-decision'.
   * opts.calendar            : trading calendar for contiguity and annualization (default: the bars' calendar, else 24x7).
   * opts.periodsPerYear      : override of the calendar annualization. */
  function run(bars, rules, opts) {
    opts = opts || {};
    var v = validateRules(rules); if (!v.ok) return { ok: false, errors: v.errors };
    if (!Array.isArray(bars) || bars.length < 2) return { ok: false, errors: ['need at least 2 closed bars to replay a strategy'] };
    if (bars.length > LIMITS.maxBars) return { ok: false, errors: ['too many bars (' + bars.length + ' > ' + LIMITS.maxBars + ')'] };
    var mode = opts.mode || 'strict', gapPolicy = opts.gapPolicy || 'skip-signal', igp = opts.indicatorGapPolicy || 'flag';
    if (MODES.indexOf(mode) < 0) return { ok: false, errors: ['mode must be strict or assumed'] };
    if (GAP_POLICIES.indexOf(gapPolicy) < 0) return { ok: false, errors: ['gapPolicy must be skip-signal or next-available'] };
    if (INDICATOR_GAP_POLICIES.indexOf(igp) < 0) return { ok: false, errors: ['indicatorGapPolicy must be flag or skip-decision'] };
    var barCal = bars[0].calendar || null, calendar = opts.calendar || barCal || '24x7';
    if (barCal && opts.calendar && opts.calendar !== barCal) return { ok: false, errors: ['calendar ' + opts.calendar + ' differs from the bars\' calendar ' + barCal] };
    if (!B.CALENDARS[calendar]) return { ok: false, errors: ['unknown calendar ' + calendar] };
    var tradeFrom = Number.isInteger(opts.tradeFromIndex) && opts.tradeFromIndex > 0 ? opts.tradeFromIndex : 0;
    if (tradeFrom >= bars.length - 1) return { ok: false, errors: ['trading window is empty after the warm-up'] };
    var provisional = bars.filter(function (b) { return b.status !== 'closed'; });
    if (provisional.length) return { ok: false, errors: ['backtests use closed bars only; ' + provisional.length + ' provisional bar(s) supplied'] };
    var ppy = opts.periodsPerYear || null, annual = null;
    if (!ppy) { try { annual = annualization(bars[0].timeframe, calendar); ppy = annual.periodsPerYear; } catch (e) { ppy = null; } }
    var n = bars.length, x = rules.execution, fee = x.feeBps / 1e4, slip = x.slippageBps / 1e4;

    /* --- Point-in-time data: availability per bar and the data vintages (views) a decision may see --- */
    var closeMs = bars.map(function (b) { return Date.parse(b.closeTimeUtc); });
    // Availability of each bar: a time stated by the source wins; otherwise when this application first observed it (an upper bound).
    // 'assumed' mode: with no stated time, a bar not yet observed at its own close is assumed available at that close (recorded).
    var assumedIx = [], avail = bars.map(function (b, i) {
      var vs = b.versions && b.versions.length ? b.versions : null, first = b.firstObservedAtUtc || b.observedAtUtc || (vs && vs[0].firstObservedAtUtc) || null;
      if (b.availableAtUtc != null) return Date.parse(b.availableAtUtc);
      if (mode === 'assumed' && (first == null || Date.parse(first) > closeMs[i])) { assumedIx.push(i); return closeMs[i]; }
      return first != null ? Date.parse(first) : Infinity;
    });
    var prefix = [], mx = -Infinity; avail.forEach(function (a) { mx = Math.max(mx, a); prefix.push(mx); });
    var revTimes = [], dropped = [];
    bars.forEach(function (b, i) {
      (b.versions || []).slice(1).forEach(function (ver) { var t = Date.parse(ver.firstObservedAtUtc); if (isFinite(t) && revTimes.indexOf(t) < 0) revTimes.push(t); });
      (b.droppedVersions || []).forEach(function (d) { dropped.push({ i: i, from: Date.parse(d.fromUtc), to: Date.parse(d.toUtc) }); });
    });
    revTimes.sort(function (a, b) { return a - b; });
    if (revTimes.length + 1 > LIMITS.maxRevisionViews) return { ok: false, errors: ['too many revision times for a point-in-time replay (' + revTimes.length + ')'] };
    function viewOf(t) { var k = 0; while (k < revTimes.length && revTimes[k] <= t) k++; return k; }
    var viewCache = {};
    function view(k) {
      if (viewCache[k]) return viewCache[k];
      var t = k === 0 ? -Infinity : revTimes[k - 1];
      var vb = k === 0 && !revTimes.length ? bars : bars.map(function (b) {
        if (!b.versions || b.versions.length < 2) return b;
        var pick = b.versions[0]; b.versions.forEach(function (ver, j) { if (j && Date.parse(ver.firstObservedAtUtc) <= t) pick = ver; });
        return Object.assign({}, b, { open: pick.open, high: pick.high, low: pick.low, close: pick.close, volume: pick.volume, versionId: pick.versionId });
      });
      var cols = I.columns(vb);
      return (viewCache[k] = { bars: vb, cols: cols, cache: {}, stopAtr: rules.stop ? I.atr(cols.high, cols.low, cols.close, rules.stop.n) : null });
    }
    var barView = closeMs.map(viewOf);
    function unknownVintage(i, t) { return dropped.some(function (d) { return d.i <= i && t >= d.from && t < d.to; }); }
    // Contiguity: the bar after i is the next calendar slot.
    var contiguous = bars.map(function (b, i) { return i === 0 ? true : B.isNextSlot(bars[i - 1], b, calendar); });
    var warm = requiredWarmup(rules), lastGap = -1, gapBefore = contiguous.map(function (c, i) { if (!c) lastGap = i; return lastGap; });

    var cash = rules.initialCapital, qty = 0, stop = null, pending = null;
    var fills = [], trades = [], equity = [], openTrade = null, ambiguous = 0;
    var stats0 = { evaluated: 0, skippedUnavailable: 0, gapSkipped: 0, fillsAfterGap: 0, gapLookback: 0, gapDecisionsSkipped: 0 }, rejected = [];
    function fill(i, side, rawPrice, reason, signalIx, extra) {
      var price = side === 'buy' ? rawPrice * (1 + slip) : rawPrice * (1 - slip);
      var q = side === 'buy' ? Math.floor((cash * rules.sizing.pct / 100) / (price * (1 + fee)) * 1e8) / 1e8 : qty;
      if (q <= 0) return false;
      var notional = q * price, f = notional * fee;
      if (side === 'buy') { cash -= notional + f; qty = q; } else { cash += notional - f; qty = 0; }
      var rec = Object.assign({ index: i, timeUtc: bars[i].openTimeUtc, side: side, rawPrice: rawPrice, price: price, qty: q, fee: f,
        slippageCost: Math.abs(price - rawPrice) * q, reason: reason, signalBarCloseUtc: signalIx >= 0 ? bars[signalIx].closeTimeUtc : null, dataVersion: barView[i] }, extra || {});
      fills.push(rec);
      if (side === 'buy') openTrade = { entry: rec };
      else { trades.push({ entry: openTrade.entry, exit: rec, holdingBars: i - openTrade.entry.index,
        pnl: (rec.price * rec.qty - rec.fee) - (openTrade.entry.price * openTrade.entry.qty + openTrade.entry.fee),
        returnPct: ((rec.price * rec.qty - rec.fee) / (openTrade.entry.price * openTrade.entry.qty + openTrade.entry.fee) - 1) * 100 }); openTrade = null; }
      return true;
    }

    for (var i = 0; i < n; i++) {
      var V = view(barView[i]), b = V.bars[i];
      // 1) Execute the order decided on the previous closed bar at this bar's open (gap policy applies).
      if (pending) {
        var acrossGap = !contiguous[i], extra = acrossGap ? { afterGap: true } : null;
        if (pending.side === 'buy' && qty === 0) {
          if (acrossGap && gapPolicy === 'skip-signal') { stats0.gapSkipped++; }
          else {
            var sv = view(barView[pending.signalIx]), stopPx = rules.stop ? b.open - rules.stop.mult * sv.stopAtr[pending.signalIx] : null;
            if (rules.stop && !(ok(stopPx) && stopPx > 0 && stopPx < b.open)) rejected.push({ index: i, signalIndex: pending.signalIx, stopPrice: stopPx, reason: 'calculated protective stop ' + (ok(stopPx) ? stopPx.toFixed(6) : 'n/a') + ' is not between 0 and the entry price ' + b.open });
            else if (fill(i, 'buy', b.open, pending.reason, pending.signalIx, extra)) { stop = stopPx; if (acrossGap) stats0.fillsAfterGap++; }
          }
        } else if (pending.side === 'sell' && qty > 0) { if (fill(i, 'sell', b.open, pending.reason, pending.signalIx, extra) && acrossGap) stats0.fillsAfterGap++; } // exits are never skipped
        pending = null;
      }
      // 2) Intrabar protective stop (conservative: checked before any close-based exit on the same bar).
      var stoppedThisBar = false;
      if (qty > 0 && stop !== null && b.low <= stop) {
        var px = b.open <= stop ? b.open : stop; // gap through stop => open
        fill(i, 'sell', px, b.open <= stop ? 'stop (gap through, filled at open)' : 'stop', -1);
        stoppedThisBar = true; stop = null;
      }
      // 3) Decide on this CLOSED bar, using only data available at its close; executes next bar.
      if (opts.forceExitAtEnd && i === n - 1 && qty > 0) { fill(i, 'sell', b.close, 'forced exit at the end of the window (close)', -1); stop = null; }
      if (i < n - 1 && i >= tradeFrom) {
        var known = prefix[i] <= closeMs[i] && !unknownVintage(i, closeMs[i]);
        if (!known) stats0.skippedUnavailable++;
        else {
          stats0.evaluated++;
          var gapInLookback = gapBefore[i] > 0 && gapBefore[i] > i - warm;
          if (gapInLookback) stats0.gapLookback++;
          if (gapInLookback && igp === 'skip-decision') stats0.gapDecisionsSkipped++;
          else if (qty === 0 && !stoppedThisBar) {
            var all = rules.entry.all.map(function (c) { return condAt(c, V.cols, V.cache, i); });
            var stopReady = !rules.stop || (ok(V.stopAtr[i]) && V.stopAtr[i] > 0); // never enter without the protective stop the rules require
            if (stopReady && all.every(function (r) { return r === true; })) pending = { side: 'buy', reason: 'entry rules met', signalIx: i };
          } else if (qty > 0 && rules.exit) {
            var any = rules.exit.any.map(function (c) { return condAt(c, V.cols, V.cache, i); });
            if (any.some(function (r) { return r === true; })) pending = { side: 'sell', reason: 'exit rule met', signalIx: i };
          }
        }
      } else if (stoppedThisBar && rules.exit) ambiguous++;
      equity.push(cash + qty * b.close);
    }
    var lastV = view(barView[n - 1]).bars, last = lastV[n - 1];
    var openPosition = qty > 0 ? { qty: qty, markPrice: last.close, unrealized: qty * last.close - (openTrade.entry.price * openTrade.entry.qty + openTrade.entry.fee) } : null;

    // Benchmark: buy at the first tradable bar's open with the same slippage and fee; same terminal policy as the strategy.
    var b0 = view(barView[tradeFrom]).bars[tradeFrom], bq = rules.initialCapital / (b0.open * (1 + slip) * (1 + fee));
    var bench = bars.map(function (bb, k) { return k < tradeFrom ? rules.initialCapital : bq * view(barView[k]).bars[k].close; });
    if (opts.forceExitAtEnd) bench[n - 1] = bq * last.close * (1 - slip) * (1 - fee);

    var rets = trades.map(function (t) { return t.returnPct; });
    var stats = summarize(equity.slice(tradeFrom), rules.initialCapital, bench.slice(tradeFrom), trades, fills, ppy, opts.seed || 42, n - tradeFrom);
    // Reconciliation: cash flows from fills must reproduce final cash exactly.
    var recon = rules.initialCapital;
    fills.forEach(function (f) { recon += f.side === 'buy' ? -(f.price * f.qty + f.fee) : (f.price * f.qty - f.fee); });
    var reconciled = Math.abs(recon - cash) < 1e-6 * Math.max(1, rules.initialCapital);
    // Every assumed availability, as consecutive runs of bars (complete, compact).
    var runs = [];
    assumedIx.forEach(function (k) { var r = runs[runs.length - 1]; if (r && r.last === k - 1) { r.last = k; r.toOpenUtc = bars[k].openTimeUtc; r.bars++; } else runs.push({ last: k, fromOpenUtc: bars[k].openTimeUtc, toOpenUtc: bars[k].openTimeUtc, bars: 1, assumption: 'available at bar close' }); });
    runs.forEach(function (r) { delete r.last; });
    var hashOpts = { mode: mode, gapPolicy: gapPolicy, indicatorGapPolicy: igp, calendar: calendar, tradeFromIndex: tradeFrom, forceExitAtEnd: !!opts.forceExitAtEnd, periodsPerYear: ppy, seed: opts.seed || 42 };
    var versionsHash = C.sha256Hex(C.canonicalJson(bars.filter(function (q) { return q.versions || q.droppedVersions; }).map(function (q) { return [q.openTimeUtc, q.versions || null, q.droppedVersions || null]; })));
    return { ok: true, engineVersion: ENGINE_VERSION, rules: rules, fills: fills, trades: trades, openPosition: openPosition,
      equity: equity, benchmark: bench, stats: stats, reconciliation: { ok: reconciled, cashFromFills: recon, cash: cash },
      availability: { mode: mode, decisionsEvaluated: stats0.evaluated, decisionsSkippedUnavailable: stats0.skippedUnavailable, assumedBars: assumedIx.length, assumptionRuns: runs,
        revisionViews: revTimes.length + 1, unknownVintageIntervals: dropped.length },
      gaps: { policy: gapPolicy, indicatorPolicy: igp, missingSlotsBetweenBars: contiguous.filter(function (c) { return !c; }).length, signalsSkippedForGap: stats0.gapSkipped, fillsAfterGap: stats0.fillsAfterGap,
        decisionsWithGapInLookback: stats0.gapLookback, decisionsSkippedForGap: stats0.gapDecisionsSkipped },
      rejectedEntries: rejected,
      assumptions: { fill: 'next bar open after a closed-bar signal', sameBar: 'stop first', gapThroughStop: 'filled at open',
        feeBps: x.feeBps, slippageBps: x.slippageBps, side: 'long only', availability: mode === 'strict' ? 'strict: only data with a known availability time' : 'assumed: unknown availability treated as bar close (' + assumedIx.length + ' bars)',
        terminal: opts.forceExitAtEnd ? 'forced exit at the last close with slippage and fee, for the strategy and the benchmark' : 'open positions of the strategy and the benchmark marked at the last close without exit costs',
        annualization: ppy ? ppy + ' periods/year' + (annual ? ' (' + annual.convention + ')' : ' (given)') : 'not annualized' },
      inputHash: C.sha256Hex(C.canonicalJson({ engine: ENGINE_VERSION, rules: rules, options: hashOpts, bars: C.datasetHash(bars), versions: versionsHash })),
      tradeReturns: rets, ambiguousBars: ambiguous, tradeFromIndex: tradeFrom, positionAtStart: 0, openPositionAtEnd: openPosition };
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

  /* Walk-forward partitions over bar indices: train | embargo | test, rolling forward by testBars.
   * All window sizes must be whole numbers within limits, and the number of folds is capped, so bad input can never loop forever. */
  function walkForward(nBars, o) {
    o = o || {}; var e = [];
    function int(name, min) { var v = o[name]; if (!(Number.isInteger(v) && v >= min && v <= LIMITS.maxWindow)) e.push(name + ' must be a whole number from ' + min + ' to ' + LIMITS.maxWindow); }
    int('trainBars', 1); int('testBars', 1); int('embargoBars', 0);
    var maxFolds = o.maxFolds === undefined ? 200 : o.maxFolds;
    if (!(Number.isInteger(maxFolds) && maxFolds >= 1 && maxFolds <= LIMITS.maxFolds)) e.push('maxFolds must be a whole number from 1 to ' + LIMITS.maxFolds);
    if (!(Number.isInteger(nBars) && nBars >= 0 && nBars <= LIMITS.maxWindow)) e.push('number of bars out of range');
    if (e.length) return { ok: false, errors: e, folds: [] };
    var parts = [], start = 0;
    while (start + o.trainBars + o.embargoBars + o.testBars <= nBars && parts.length < maxFolds) {
      parts.push({ train: [start, start + o.trainBars - 1], embargo: o.embargoBars ? [start + o.trainBars, start + o.trainBars + o.embargoBars - 1] : null,
        test: [start + o.trainBars + o.embargoBars, start + o.trainBars + o.embargoBars + o.testBars - 1] });
      start += o.testBars;
    }
    if (!parts.length) return { ok: false, errors: ['not enough bars (' + nBars + ') for one train + embargo + test window'], folds: [] };
    return { ok: true, errors: [], folds: parts, truncated: start + o.trainBars + o.embargoBars + o.testBars <= nBars };
  }

  // Bars an indicator rule set needs before its first possible signal (largest look-back, +1 for crossovers).
  function requiredWarmup(rules) {
    var need = 1;
    function op(o) {
      if (!o || !('ind' in o)) return;
      var n = o.n, w = { ema: (n || 21) + 1, sma: (n || 20) + 1, rsi: (n || 14) + 2, adx: 2 * (n || 14) + 1, atr: (n || 14) + 2, macdHist: 26 + 9 + 1, stochK: (n || 14) + 6, donchianUpperPrev: (n || 20) + 2, donchianLowerPrev: (n || 20) + 2 }[o.ind] || 1;
      need = Math.max(need, w);
    }
    ((rules.entry && rules.entry.all) || []).concat((rules.exit && rules.exit.any) || []).forEach(function (c) { op(c.left); op(c.right); });
    if (rules.stop) need = Math.max(need, rules.stop.n + 2);
    return need;
  }

  /* Genuine walk-forward evaluation with frozen parameters.
   * Each fold runs two isolated replays: in-sample on the training window, out-of-sample on the test window.
   * The out-of-sample replay sees warm-up bars before the test window only to compute indicators (no trading there), starts flat
   * and is forced flat at the end of the window. Embargo bars sit between the training and test windows. The same rule hash is
   * used in every fold, and nothing from a test window can influence another fold. */
  function runWalkForward(bars, rules, o) {
    o = o || {};
    var v = validateRules(rules); if (!v.ok) return { ok: false, errors: v.errors };
    var wf = walkForward(bars.length, o); if (!wf.ok) return { ok: false, errors: wf.errors };
    var warm = o.warmupBars === undefined ? requiredWarmup(rules) : o.warmupBars;
    if (!(Number.isInteger(warm) && warm >= 0 && warm <= LIMITS.maxWindow)) return { ok: false, errors: ['warmupBars must be a whole number >= 0'] };
    var frozen = JSON.parse(JSON.stringify(rules)), rulesHash = C.sha256Hex(C.canonicalJson(frozen));
    var folds = wf.folds.map(function (p, k) {
      if (C.sha256Hex(C.canonicalJson(rules)) !== rulesHash) throw new Error('rules changed during walk-forward');
      var common = { seed: o.seed || 42, mode: o.mode, gapPolicy: o.gapPolicy, indicatorGapPolicy: o.indicatorGapPolicy, calendar: o.calendar, periodsPerYear: o.periodsPerYear };
      var ins = run(bars.slice(p.train[0], p.train[1] + 1), frozen, Object.assign({ forceExitAtEnd: true }, common));
      var from = Math.max(0, p.test[0] - warm), tradeFrom = p.test[0] - from;
      var oos = tradeFrom > 0 || from === p.test[0] ? run(bars.slice(from, p.test[1] + 1), frozen, Object.assign({ tradeFromIndex: tradeFrom, forceExitAtEnd: true }, common)) : null;
      var warmShort = p.test[0] - from < warm;
      return { fold: k + 1, train: p.train, embargo: p.embargo, test: p.test, rulesHash: rulesHash, warmupBarsUsed: p.test[0] - from, warmupShort: warmShort,
        inSample: ins.ok ? { stats: ins.stats, trades: ins.trades.length } : { error: ins.errors.join('; ') },
        outOfSample: oos && oos.ok ? { tradeFromIndex: oos.tradeFromIndex, positionAtStart: oos.positionAtStart, openPositionAtEnd: oos.openPositionAtEnd, fills: oos.fills.map(function (f) { return { index: f.index, side: f.side, price: f.price, timeUtc: f.timeUtc, reason: f.reason }; }), stats: oos.stats, reconciled: oos.reconciliation.ok, availability: oos.availability, gaps: oos.gaps, rejectedEntries: oos.rejectedEntries.length, inputHash: oos.inputHash }
          : { error: oos ? oos.errors.join('; ') : 'no out-of-sample window' } };
    });
    var good = folds.filter(function (f) { return f.outOfSample.stats; });
    var beat = good.filter(function (f) { return f.outOfSample.stats.netReturnPct > f.outOfSample.stats.benchmarkReturnPct; }).length;
    return { ok: true, engineVersion: ENGINE_VERSION, rulesHash: rulesHash, warmupBars: warm, embargoBars: o.embargoBars, folds: folds, mode: o.mode || 'strict',
      summary: { folds: folds.length, evaluated: good.length, beatBenchmark: beat,
        meanOutOfSampleReturnPct: good.length ? good.reduce(function (s, f) { return s + f.outOfSample.stats.netReturnPct; }, 0) / good.length : null },
      policy: 'Parameters frozen before the run (not optimized). Warm-up bars feed indicators only. Embargo of ' + o.embargoBars + ' bars between training and test. Each fold starts flat and ends flat.' };
  }

  return { ENGINE_VERSION: ENGINE_VERSION, RULE_SCHEMA: RULE_SCHEMA, LIMITS: LIMITS, MODES: MODES, GAP_POLICIES: GAP_POLICIES, INDICATOR_GAP_POLICIES: INDICATOR_GAP_POLICIES, annualization: annualization,
    INDICATOR_WHITELIST: IND, FIELDS: FIELDS, OPS: OPS, validateRules: validateRules, run: run,
    walkForward: walkForward, requiredWarmup: requiredWarmup, runWalkForward: runWalkForward };
});
