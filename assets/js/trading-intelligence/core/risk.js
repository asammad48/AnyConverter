/* Trading Intelligence Studio - risk laboratory arithmetic. No advice defaults: every input is explicit.
 * Functions return {ok:false, errors} instead of a number when inputs are missing, zero or contradictory. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var api = factory(isNode ? require('./contracts.js') : root.TIS.contracts, isNode ? require('./bars.js') : root.TIS.bars);
  if (isNode) module.exports = api;
  else { root.TIS = root.TIS || {}; root.TIS.risk = api; }
})(typeof self !== 'undefined' ? self : this, function (C, B) {
  'use strict';
  function num(x) { return typeof x === 'number' && isFinite(x); }
  var LIMITS = { maxBps: 1000, maxMoney: 1e15, maxPrice: 1e12 };

  /* Position size from fixed fractional risk.
   * risk budget = accountSize * riskPct/100
   * per-unit loss = |entry - stop| * multiplier + round-trip costs per unit ((feeBps + slippageBps) * 2 / 1e4 * entry * multiplier)
   * units = floor(budget / per-unit loss / lotStep) * lotStep */
  function positionSize(p) {
    var e = [];
    ['accountSize', 'riskPct', 'entry', 'stop'].forEach(function (k) { if (!num(p[k])) e.push(k + ' is required'); });
    if (e.length) return { ok: false, errors: e };
    // Optional inputs: absent means the default; present but invalid is an error (never silently replaced).
    function opt(k, dflt, min, max, label) {
      if (p[k] === undefined || p[k] === null) return dflt;
      if (!num(p[k]) || p[k] < min || p[k] > max) { e.push(label + ' must be a number from ' + min + ' to ' + max); return dflt; }
      return p[k];
    }
    var mult = opt('multiplier', 1, 1e-9, 1e6, 'contract multiplier'), lot = opt('lotStep', 1, 1e-12, 1e9, 'lot step');
    var fee = opt('feeBps', 0, 0, LIMITS.maxBps, 'fee (bps)'), slip = opt('slippageBps', 0, 0, LIMITS.maxBps, 'slippage (bps)');
    if (mult <= 0) e.push('contract multiplier must be > 0');
    if (lot <= 0) e.push('lot step must be > 0');
    if (p.accountSize <= 0 || p.accountSize > LIMITS.maxMoney) e.push('account size must be > 0 and at most ' + LIMITS.maxMoney);
    if (p.riskPct <= 0 || p.riskPct > 100) e.push('risk % must be between 0 and 100');
    if (p.entry <= 0 || p.stop <= 0 || p.entry > LIMITS.maxPrice || p.stop > LIMITS.maxPrice) e.push('prices must be > 0 and at most ' + LIMITS.maxPrice);
    if (p.entry === p.stop) e.push('stop distance is zero: size is undefined');
    if (e.length) return { ok: false, errors: e };
    var side = p.stop < p.entry ? 'long' : 'short';
    var budget = p.accountSize * p.riskPct / 100;
    var perUnitPrice = Math.abs(p.entry - p.stop) * mult;
    var perUnitCost = (fee + slip) * 2 / 1e4 * p.entry * mult;
    var perUnit = perUnitPrice + perUnitCost;
    var units = Math.floor(budget / perUnit / lot + 1e-9) * lot;
    var notional = units * p.entry * mult;
    return { ok: true, errors: [], side: side, budget: budget, perUnitLoss: perUnit, perUnitCost: perUnitCost, units: units,
      notional: notional, leverage: notional / p.accountSize, actualRisk: units * perUnit,
      warnings: units === 0 ? ['risk budget is smaller than one unit/lot'] : (notional > p.accountSize ? ['notional exceeds account size (leverage > 1)'] : []) };
  }

  function riskReward(entry, stop, target) {
    if (![entry, stop, target].every(num)) return { ok: false, errors: ['entry, stop and target are required'] };
    var risk = Math.abs(entry - stop), reward = Math.abs(target - entry);
    if (risk === 0) return { ok: false, errors: ['stop distance is zero'] };
    var long = stop < entry;
    if ((long && target <= entry) || (!long && target >= entry)) return { ok: false, errors: ['target is on the wrong side of entry'] };
    return { ok: true, ratio: reward / risk, risk: risk, reward: reward };
  }

  function maxDrawdown(equity) {
    var peak = -Infinity, mdd = 0, peakIx = 0, start = 0, end = 0, underwater = 0, longest = 0;
    for (var i = 0; i < equity.length; i++) {
      if (!num(equity[i])) continue;
      if (equity[i] > peak) { peak = equity[i]; peakIx = i; underwater = 0; }
      else { underwater++; longest = Math.max(longest, underwater); }
      var dd = peak > 0 ? (peak - equity[i]) / peak : 0;
      if (dd > mdd) { mdd = dd; start = peakIx; end = i; }
    }
    return { maxDrawdown: mdd, peakIndex: start, troughIndex: end, longestUnderwaterBars: longest };
  }

  // Pearson correlation over pairs where both values exist. Needs >= 3 pairs.
  function correlation(a, b) {
    var x = [], y = [];
    for (var i = 0; i < Math.min(a.length, b.length); i++) if (num(a[i]) && num(b[i])) { x.push(a[i]); y.push(b[i]); }
    if (x.length < 3) return { ok: false, n: x.length, errors: ['need at least 3 overlapping observations'] };
    var mx = x.reduce(function (s, v) { return s + v; }, 0) / x.length, my = y.reduce(function (s, v) { return s + v; }, 0) / y.length;
    var sxy = 0, sxx = 0, syy = 0;
    for (i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) * (x[i] - mx); syy += (y[i] - my) * (y[i] - my); }
    if (sxx === 0 || syy === 0) return { ok: false, n: x.length, errors: ['a series is constant: correlation undefined'] };
    return { ok: true, n: x.length, r: sxy / Math.sqrt(sxx * syy) };
  }

  function concentration(positions) {
    var total = positions.reduce(function (s, p) { return s + Math.abs(p.value); }, 0);
    if (!(total > 0)) return { ok: false, errors: ['no exposure'] };
    var w = positions.map(function (p) { return { key: p.key, weight: Math.abs(p.value) / total }; });
    return { ok: true, weights: w, herfindahl: w.reduce(function (s, x) { return s + x.weight * x.weight; }, 0) };
  }

  /* Convert an amount between currencies with explicit rate provenance; refuses without a rate. */
  // Currency conversion with a sourced rate; the rate is checked by the same validator as every other FX path (contracts.validateFxRate).
  function convert(amount, rate) {
    if (!num(amount)) return { ok: false, errors: ['amount must be a number'] };
    var v = C.validateFxRate(rate);
    if (!v.ok) return { ok: false, errors: v.errors };
    return { ok: true, value: amount * rate.value, provenance: { pair: rate.from + '/' + rate.to, source: rate.source, asOfUtc: rate.asOfUtc, verification: v.verification } };
  }

  /* Exposure per currency, two separate figures (never mixed):
   * atCost   : quantity x average acquisition price (what was paid).
   * atMarket : quantity x current mark, only for positions with a mark in the same currency; others are listed as unmarked
   *            and are NOT valued at cost in this figure. */
  function exposure(positions, marks) {
    var by = {};
    (positions || []).forEach(function (p) {
      var c = by[p.currency] || (by[p.currency] = { atCost: { gross: 0, net: 0 }, atMarket: { gross: 0, net: 0, unmarked: [], marks: [] } });
      var cost = p.qty * p.avgPrice; c.atCost.gross += Math.abs(cost); c.atCost.net += cost;
      var m = marks && marks[p.instrumentId];
      if (m && num(m.price) && (!m.currency || m.currency === p.currency)) { var mv = p.qty * m.price; c.atMarket.gross += Math.abs(mv); c.atMarket.net += mv; c.atMarket.marks.push({ instrumentId: p.instrumentId, price: m.price, asOfUtc: m.asOfUtc || null, source: m.source || null }); }
      else c.atMarket.unmarked.push(p.instrumentId);
    });
    return { byCurrency: by };
  }

  /* Pair two return series on IDENTICAL intervals: a return counts only when both series have a bar at the same start AND the same
   * end, and that end is the next calendar slot after the start in both. Intervals that touch a gap in either series are skipped. */
  function alignedReturns(a, b, calendarId) {
    function rets(bars) { var m = {}; (bars || []).forEach(function (x, i) { if (i && B.isNextSlot(bars[i - 1], x, calendarId)) m[bars[i - 1].openTimeUtc + '>' + x.openTimeUtc] = Math.log(x.close / bars[i - 1].close); }); return m; }
    var ra = rets(a), rb = rets(b), pairs = [], total = Object.keys(ra).length;
    Object.keys(ra).sort().forEach(function (k) { if (k in rb) { var p = k.split('>'); pairs.push({ fromOpenUtc: p[0], toOpenUtc: p[1], a: ra[k], b: rb[k] }); } });
    return { pairs: pairs, skipped: total - pairs.length };
  }

  // Cost sensitivity grid for a round trip: net return per trade for fee/slippage combinations.
  function costGrid(grossReturnPct, feesBps, slippagesBps) {
    return slippagesBps.map(function (s) { return feesBps.map(function (f) { return grossReturnPct - (f + s) * 2 / 100; }); });
  }

  return { LIMITS: LIMITS, positionSize: positionSize, riskReward: riskReward, maxDrawdown: maxDrawdown, correlation: correlation,
    concentration: concentration, convert: convert, exposure: exposure, alignedReturns: alignedReturns, costGrid: costGrid };
});
