/* Trading Intelligence Studio - deterministic regime, structure and confluence engine (methodology v1.2.0).
 * Explained evidence, not a prediction. Correlated oscillators (RSI, stochastic, MACD) form ONE group with one vote.
 * Only closed bars known at asOf are used. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var I = isNode ? require('./indicators.js') : root.TIS.indicators;
  var api = factory(I);
  if (isNode) module.exports = api; else { root.TIS = root.TIS || {}; root.TIS.regime = api; }
})(typeof self !== 'undefined' ? self : this, function (I) {
  'use strict';
  var METHODOLOGY_VERSION = '1.2.0';
  var DEFAULT_CONFIG = {
    emaFast: 9, emaSlow: 21, rsi: 14, stoch: { n: 14, kSmooth: 3, dSmooth: 3 }, macd: { fast: 12, slow: 26, signal: 9 },
    atr: 14, adx: 14, donchian: 20, obvLookback: 10, atrPctLookback: 100,
    weights: { trend: 1, momentum: 1, structure: 1, volume: 0.5 },
    adxTrend: 25, adxRange: 20, conflictThreshold: 0.2
  };
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function ok(x) { return typeof x === 'number' && isFinite(x); }
  function r4(x) { return ok(x) ? Math.round(x * 10000) / 10000 : null; }

  /* bars: closed bars only, ascending. Returns a fully traced evaluation of the LAST bar. */
  function evaluate(bars, config) {
    var cfg = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    if (config) Object.keys(config).forEach(function (k) { cfg[k] = config[k]; });
    var bad = bars.filter(function (b) { return b.status !== 'closed'; });
    if (bad.length) throw new Error('regime.evaluate received provisional bars; pass closed bars only');
    var c = I.columns(bars), n = bars.length, i = n - 1;
    var res = { methodologyVersion: METHODOLOGY_VERSION, formulaSet: I.FORMULA_SET_VERSION, config: cfg,
      bar: n ? { openTimeUtc: bars[i].openTimeUtc, closeTimeUtc: bars[i].closeTimeUtc } : null,
      groups: {}, evidence: [], conflicts: [], gaps: [], score: null, regime: 'insufficient-data', volatilityState: null };
    if (n < 2) { res.gaps.push('fewer than 2 closed bars'); return res; }

    var ef = I.ema(c.close, cfg.emaFast), es = I.ema(c.close, cfg.emaSlow), at = I.atr(c.high, c.low, c.close, cfg.atr);
    var rs = I.rsi(c.close, cfg.rsi), st = I.stochastic(c.high, c.low, c.close, cfg.stoch.n, cfg.stoch.kSmooth, cfg.stoch.dSmooth);
    var mc = I.macd(c.close, cfg.macd.fast, cfg.macd.slow, cfg.macd.signal), ax = I.adx(c.high, c.low, c.close, cfg.adx);
    var dc = I.donchian(c.high, c.low, cfg.donchian), ob = I.obv(c.close, c.volume);
    function ev(id, raw, contribution, meta) {
      res.evidence.push(Object.assign({ id: id, raw: r4(raw), contribution: contribution === null ? null : r4(contribution),
        barCloseUtc: bars[i].closeTimeUtc, ready: ok(raw) }, meta));
    }
    var atrNow = at[i];
    if (!ok(atrNow) || atrNow <= 0) res.gaps.push('ATR not ready: normalization unavailable (need ' + (cfg.atr + 1) + ' bars)');

    // Trend: EMA spread in ATR units, squashed to [-1, 1].
    var trend = null;
    if (ok(ef[i]) && ok(es[i]) && ok(atrNow) && atrNow > 0) trend = clamp((ef[i] - es[i]) / atrNow / 2, -1, 1);
    else res.gaps.push('EMA ' + cfg.emaFast + '/' + cfg.emaSlow + ' not ready');
    ev('ema_spread', ok(ef[i]) && ok(es[i]) ? ef[i] - es[i] : null, trend, { group: 'trend', formula: '(EMA' + cfg.emaFast + ' - EMA' + cfg.emaSlow + ') / ATR' + cfg.atr + ' / 2, clamped', version: '1.0.0' });

    // Momentum group: correlated oscillators averaged into ONE vote.
    var parts = [];
    if (ok(rs[i])) parts.push((rs[i] - 50) / 50);
    if (ok(st.k[i])) parts.push((st.k[i] - 50) / 50);
    var macdN = ok(mc.hist[i]) && ok(atrNow) && atrNow > 0 ? clamp(mc.hist[i] / atrNow, -1, 1) : null;
    if (macdN !== null) parts.push(macdN);
    var momentum = parts.length ? parts.reduce(function (a, b) { return a + b; }, 0) / parts.length : null;
    if (parts.length < 3) res.gaps.push('momentum group partial (' + parts.length + '/3 oscillators ready)');
    ev('rsi', rs[i], ok(rs[i]) ? (rs[i] - 50) / 50 : null, { group: 'momentum', correlatedGroup: 'oscillator', formula: 'Wilder RSI(' + cfg.rsi + ')', version: '1.0.0' });
    ev('stoch_k', st.k[i], ok(st.k[i]) ? (st.k[i] - 50) / 50 : null, { group: 'momentum', correlatedGroup: 'oscillator', formula: 'Stochastic %K(' + cfg.stoch.n + ',' + cfg.stoch.kSmooth + ')', version: '1.0.0' });
    ev('macd_hist', mc.hist[i], macdN, { group: 'momentum', correlatedGroup: 'oscillator', formula: 'MACD(' + cfg.macd.fast + ',' + cfg.macd.slow + ',' + cfg.macd.signal + ') hist / ATR', version: '1.0.0' });

    // Structure: close position inside the PREVIOUS bar's Donchian channel (avoids self-reference).
    var structure = null, j = i - 1;
    if (j >= 0 && ok(dc.upper[j]) && ok(dc.lower[j]) && dc.upper[j] > dc.lower[j]) {
      var mid = (dc.upper[j] + dc.lower[j]) / 2, half = (dc.upper[j] - dc.lower[j]) / 2;
      structure = clamp((c.close[i] - mid) / half, -1, 1);
      if (c.close[i] > dc.upper[j]) res.structureEvent = 'breakout-up';
      else if (c.close[i] < dc.lower[j]) res.structureEvent = 'breakout-down';
    } else res.gaps.push('Donchian(' + cfg.donchian + ') not ready');
    ev('donchian_position', ok(structure) ? c.close[i] : null, structure, { group: 'structure', formula: 'close vs previous-bar Donchian(' + cfg.donchian + ') midpoint / half-width', version: '1.0.0' });

    // Volume: OBV change over lookback relative to total volume in that window. Unavailable volume => no vote.
    var volume = null, L = cfg.obvLookback;
    if (i - L >= 0 && ok(ob[i]) && ok(ob[i - L])) {
      var tv = 0; for (var k = i - L + 1; k <= i; k++) tv += c.volume[k];
      volume = tv > 0 ? clamp((ob[i] - ob[i - L]) / tv, -1, 1) : 0;
    } else res.gaps.push('volume evidence unavailable (no volume or < ' + (L + 1) + ' bars)');
    ev('obv_flow', ok(ob[i]) ? ob[i] : null, volume, { group: 'volume', formula: 'ΔOBV(' + L + ') / Σvolume(' + L + ')', version: '1.0.0' });

    // Volatility state (non-directional): ATR% percentile vs lookback.
    var atrPct = c.close.map(function (x, q) { return ok(at[q]) && x > 0 ? at[q] / x : null; });
    var hist = atrPct.slice(Math.max(0, i - cfg.atrPctLookback), i + 1).filter(ok);
    if (hist.length >= 20 && ok(atrPct[i])) {
      var below = hist.filter(function (x) { return x <= atrPct[i]; }).length / hist.length;
      res.volatilityState = below >= 0.8 ? 'high' : below <= 0.2 ? 'low' : 'normal';
      ev('atr_pct_percentile', below * 100, null, { group: 'volatility', formula: 'percentile of ATR/close over ' + hist.length + ' bars', version: '1.0.0' });
    } else res.gaps.push('volatility percentile needs ≥ 20 ATR values');

    res.groups = { trend: r4(trend), momentum: r4(momentum), structure: r4(structure), volume: r4(volume) };
    var wsum = 0, acc = 0;
    Object.keys(res.groups).forEach(function (g) { if (ok(res.groups[g])) { acc += res.groups[g] * cfg.weights[g]; wsum += cfg.weights[g]; } });
    res.score = wsum > 0 ? r4(acc / wsum) : null;
    var keys = Object.keys(res.groups).filter(function (g) { return ok(res.groups[g]) && Math.abs(res.groups[g]) >= cfg.conflictThreshold; });
    for (var a = 0; a < keys.length; a++) for (var b = a + 1; b < keys.length; b++)
      if (Math.sign(res.groups[keys[a]]) !== Math.sign(res.groups[keys[b]])) res.conflicts.push({ groups: [keys[a], keys[b]], values: [res.groups[keys[a]], res.groups[keys[b]]] });

    var adxNow = ax.adx[i];
    ev('adx', adxNow, null, { group: 'trend-strength', formula: 'Wilder ADX(' + cfg.adx + ')', version: '1.0.0' });
    if (!ok(adxNow) || trend === null) res.regime = 'insufficient-data';
    else if (adxNow >= cfg.adxTrend && Math.abs(trend) >= 0.3) res.regime = trend > 0 ? 'trend-up' : 'trend-down';
    else if (adxNow < cfg.adxRange) res.regime = 'range';
    else res.regime = 'transition';
    if (res.volatilityState === 'high') res.regimeQualifier = 'volatile';
    return res;
  }

  /* Sensitivity: re-run with alternative slow-EMA periods and report whether the regime label is stable. */
  function sensitivity(bars, periods, config) {
    return periods.map(function (p) {
      var r = evaluate(bars, Object.assign({}, config || {}, { emaSlow: p }));
      return { emaSlow: p, regime: r.regime, score: r.score };
    });
  }

  /* Position bias and trend status (methodology bias-1.0.0). Deterministic, from closed bars only; explained, not a forecast.
   * - bias: 'long' / 'short' when the regime is trend-up / trend-down; 'leaning-long' / 'leaning-short' in a transition whose EMA
   *   direction and composite score agree (|score| >= 0.2); otherwise 'none'.
   * - trend: the current EMA(fast) vs EMA(slow) run: start bar, length, high/low range and % move since it began.
   * - endsIf: closing prices that would end the trend, each exact for the NEXT closed bar:
   *     emaFlip   = the close at which EMA(fast) would cross EMA(slow) (solved from the EMA recursions);
   *     swing     = last confirmed swing low (up-trend) / swing high (down-trend), 3 bars each side;
   *     atrTrail  = highest close since the start - 2 x ATR (up) / lowest close + 2 x ATR (down).
   *   'nearest' is the first of these price would reach. No indicator can say WHEN a trend ends; this says WHAT would end it.
   * - history: lengths of completed EMA runs in the same data (median, 75th percentile): past behaviour, not a forecast. */
  var OUTLOOK_VERSION = 'bias-1.0.0';
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; }
  function pct(a, q) { var s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)] : null; }
  function outlook(bars, config, regimeResult) {
    var cfg = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    if (config) Object.keys(config).forEach(function (k) { cfg[k] = config[k]; });
    var out = { version: OUTLOOK_VERSION, bias: 'none', direction: null, trend: null, endsIf: [], nearest: null, adx: null, history: null, notes: [] };
    var n = bars.length, i = n - 1;
    if (n < cfg.emaSlow + 2) { out.notes.push('needs at least ' + (cfg.emaSlow + 2) + ' closed bars'); return out; }
    var r = regimeResult || evaluate(bars, cfg), c = I.columns(bars);
    var ef = I.ema(c.close, cfg.emaFast), es = I.ema(c.close, cfg.emaSlow), at = I.atr(c.high, c.low, c.close, cfg.atr), ax = I.adx(c.high, c.low, c.close, cfg.adx);
    if (!ok(ef[i]) || !ok(es[i]) || ef[i] === es[i]) { out.notes.push('EMA direction undefined'); return out; }
    var dir = ef[i] > es[i] ? 1 : -1; out.direction = dir > 0 ? 'up' : 'down'; out.adx = ok(ax.adx[i]) ? r4(ax.adx[i]) : null;
    if (r.regime === 'trend-up') out.bias = 'long';
    else if (r.regime === 'trend-down') out.bias = 'short';
    else if (r.regime === 'transition' && ok(r.score) && Math.abs(r.score) >= 0.2 && Math.sign(r.score) === dir) out.bias = dir > 0 ? 'leaning-long' : 'leaning-short';
    // Current run of the EMA direction, and completed runs for history.
    var sign = function (q) { return ok(ef[q]) && ok(es[q]) && ef[q] !== es[q] ? (ef[q] > es[q] ? 1 : -1) : 0; };
    var start = i; while (start - 1 >= 0 && sign(start - 1) === dir) start--;
    var hi = -Infinity, lo = Infinity, hiAt = null, loAt = null, maxC = -Infinity, minC = Infinity;
    for (var q = start; q <= i; q++) {
      if (c.high[q] > hi) { hi = c.high[q]; hiAt = bars[q].openTimeUtc; } if (c.low[q] < lo) { lo = c.low[q]; loAt = bars[q].openTimeUtc; }
      maxC = Math.max(maxC, c.close[q]); minC = Math.min(minC, c.close[q]);
    }
    var ref = start > 0 ? c.close[start - 1] : c.open[start];
    out.trend = { startUtc: bars[start].openTimeUtc, bars: i - start + 1, startedAtDataStart: start === 0 || sign(start - 1) === 0, high: hi, highAtUtc: hiAt, low: lo, lowAtUtc: loAt,
      movePct: r4((c.close[i] - ref) / ref * 100), close: c.close[i] };
    var runs = [], len = 0, prev = 0;
    for (var k = 0; k <= i; k++) { var sg = sign(k); if (sg === 0) { prev = 0; len = 0; continue; } if (sg === prev) len++; else { if (prev !== 0 && len > 0 && k - len > 0 && sign(k - len - 1) !== 0) runs.push(len); prev = sg; len = 1; } }
    if (runs.length >= 3) out.history = { completedRuns: runs.length, medianBars: median(runs), p75Bars: pct(runs, 0.75), longestBars: Math.max.apply(null, runs), currentBars: i - start + 1 };
    else out.notes.push('too few completed trends in the loaded data for a duration history');
    // Exact EMA-flip close for the next bar: EMAf' = ef + af (x - ef), EMAs' = es + as (x - es); flip when EMAf' = EMAs'.
    var af = 2 / (cfg.emaFast + 1), as = 2 / (cfg.emaSlow + 1), flip = (es[i] * (1 - as) - ef[i] * (1 - af)) / (af - as);
    if (ok(flip) && flip > 0) out.endsIf.push({ kind: 'emaFlip', price: r4(flip), rule: 'EMA' + cfg.emaFast + ' would cross ' + (dir > 0 ? 'below' : 'above') + ' EMA' + cfg.emaSlow });
    var sw = I.swingLevels(c.high, c.low, 3).filter(function (l) { return l.confirmedAtIndex <= i && l.type === (dir > 0 ? 'support' : 'resistance'); });
    var lastSw = sw.length ? sw[sw.length - 1] : null;
    if (lastSw && (dir > 0 ? lastSw.price < c.close[i] : lastSw.price > c.close[i])) out.endsIf.push({ kind: 'swing', price: r4(lastSw.price), atUtc: bars[lastSw.index].openTimeUtc, rule: 'close ' + (dir > 0 ? 'below the last swing low' : 'above the last swing high') });
    if (ok(at[i])) { var tr = dir > 0 ? maxC - 2 * at[i] : minC + 2 * at[i]; if (dir > 0 ? tr < c.close[i] : tr > c.close[i]) out.endsIf.push({ kind: 'atrTrail', price: r4(tr), rule: (dir > 0 ? 'highest close since start - 2 x ATR' : 'lowest close since start + 2 x ATR') + cfg.atr }); }
    var valid = out.endsIf.filter(function (e) { return dir > 0 ? e.price < c.close[i] : e.price > c.close[i]; });
    if (valid.length) out.nearest = Object.assign({}, valid.reduce(function (a2, b2) { return dir > 0 ? (b2.price > a2.price ? b2 : a2) : (b2.price < a2.price ? b2 : a2); }));
    if (out.nearest) out.nearest.distancePct = r4((out.nearest.price - c.close[i]) / c.close[i] * 100);
    return out;
  }

  return { METHODOLOGY_VERSION: METHODOLOGY_VERSION, OUTLOOK_VERSION: OUTLOOK_VERSION, DEFAULT_CONFIG: DEFAULT_CONFIG, evaluate: evaluate, sensitivity: sensitivity, outlook: outlook };
});
