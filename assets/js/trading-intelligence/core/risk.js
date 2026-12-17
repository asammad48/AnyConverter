/* Trading Intelligence Studio - risk laboratory arithmetic. No advice defaults: every input is explicit.
 * Functions return {ok:false, errors} instead of a number when inputs are missing, zero or contradictory. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.TIS = root.TIS || {}; root.TIS.risk = api; }
})(typeof self !== 'undefined' ? self : this, function () {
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
  function convert(amount, rate) {
    if (!num(amount) || !rate || !num(rate.value) || rate.value <= 0 || rate.value > 1e9) return { ok: false, errors: ['an FX rate with a value is required'] };
    if (!rate.source || !rate.asOfUtc) return { ok: false, errors: ['FX rate needs source and asOfUtc (provenance)'] };
    return { ok: true, value: amount * rate.value, provenance: { pair: rate.pair, source: rate.source, asOfUtc: rate.asOfUtc } };
  }

  // Cost sensitivity grid for a round trip: net return per trade for fee/slippage combinations.
  function costGrid(grossReturnPct, feesBps, slippagesBps) {
    return slippagesBps.map(function (s) { return feesBps.map(function (f) { return grossReturnPct - (f + s) * 2 / 100; }); });
  }

  return { LIMITS: LIMITS, positionSize: positionSize, riskReward: riskReward, maxDrawdown: maxDrawdown, correlation: correlation,
    concentration: concentration, convert: convert, costGrid: costGrid };
});
