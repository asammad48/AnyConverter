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

  return { METHODOLOGY_VERSION: METHODOLOGY_VERSION, DEFAULT_CONFIG: DEFAULT_CONFIG, evaluate: evaluate, sensitivity: sensitivity };
});
