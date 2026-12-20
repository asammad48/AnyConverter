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
  // Price text for notes, same digits as the chart (2 decimals from 1,000, 4 from 1, else 6).
  function px(x) { var a = Math.abs(x), d = a >= 1000 ? 2 : a >= 1 ? 4 : 6; return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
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
  var OUTLOOK_VERSION = 'bias-1.3.0';
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; }
  function pct(a, q) { var s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)] : null; }
  /* Indicator checklist for the last closed bar: each reading votes up (+1), down (-1), neutral (0) or is unavailable (null). */
  function checks(c, i, at, extra) {
    var out = [], close = c.close[i];
    function add(id, name, value, vote, note) { out.push({ id: id, name: name, value: ok(value) ? r4(value) : null, vote: ok(value) ? vote : null, note: note || '' }); }
    var e9 = I.ema(c.close, 9), e21 = I.ema(c.close, 21), e50 = I.ema(c.close, 50), s200 = I.sma(c.close, 200);
    add('ema9_21', 'EMA 9 vs EMA 21', ok(e9[i]) && ok(e21[i]) ? e9[i] - e21[i] : null, e9[i] > e21[i] ? 1 : e9[i] < e21[i] ? -1 : 0);
    add('price_ema50', 'Price vs EMA 50', ok(e50[i]) ? close - e50[i] : null, close > e50[i] ? 1 : close < e50[i] ? -1 : 0);
    add('price_sma200', 'Price vs SMA 200', ok(s200[i]) ? close - s200[i] : null, close > s200[i] ? 1 : close < s200[i] ? -1 : 0, ok(s200[i]) ? '' : 'needs 200 bars');
    var m = I.macd(c.close, 12, 26, 9); add('macd', 'MACD vs signal', ok(m.macd[i]) && ok(m.signal[i]) ? m.macd[i] - m.signal[i] : null, m.macd[i] > m.signal[i] ? 1 : m.macd[i] < m.signal[i] ? -1 : 0);
    var rs = I.rsi(c.close, 14)[i]; add('rsi', 'RSI 14', rs, rs > 55 ? 1 : rs < 45 ? -1 : 0, rs >= 70 ? 'overbought (≥ 70)' : rs <= 30 ? 'oversold (≤ 30)' : '');
    var st = I.stochastic(c.high, c.low, c.close, 14, 3, 3); add('stoch', 'Stochastic %K vs %D', ok(st.k[i]) && ok(st.d[i]) ? st.k[i] - st.d[i] : null, st.k[i] > st.d[i] ? 1 : st.k[i] < st.d[i] ? -1 : 0, st.k[i] >= 80 ? 'overbought (≥ 80)' : st.k[i] <= 20 ? 'oversold (≤ 20)' : '');
    var ax = I.adx(c.high, c.low, c.close, 14); add('dmi', '+DI vs −DI', ok(ax.plusDI[i]) && ok(ax.minusDI[i]) ? ax.plusDI[i] - ax.minusDI[i] : null, ax.plusDI[i] > ax.minusDI[i] ? 1 : ax.plusDI[i] < ax.minusDI[i] ? -1 : 0);
    var bb = I.bollinger(c.close, 20, 2), pb = ok(bb.upper[i]) && ok(bb.lower[i]) && bb.upper[i] > bb.lower[i] ? (close - bb.lower[i]) / (bb.upper[i] - bb.lower[i]) : null;
    add('bb_pctb', 'Bollinger %B (20, 2)', pb, pb > 0.5 ? 1 : pb < 0.5 ? -1 : 0, pb > 1 ? 'above the upper band' : pb !== null && pb < 0 ? 'below the lower band' : '');
    var ob = I.obv(c.close, c.volume), d10 = i >= 10 && ok(ob[i]) && ok(ob[i - 10]) ? ob[i] - ob[i - 10] : null;
    add('obv', 'OBV 10-bar change', d10, d10 > 0 ? 1 : d10 < 0 ? -1 : 0, d10 === null ? 'volume unavailable' : '');
    var su = I.supertrend(c.high, c.low, c.close, 10, 3);
    add('supertrend', 'Supertrend (10, 3)', ok(su.line[i]) ? close - su.line[i] : null, su.dir[i] === 1 ? 1 : su.dir[i] === -1 ? -1 : 0);
    if (extra && extra.vwapStart != null) { var av = I.anchoredVwap(c.high, c.low, c.close, c.volume, extra.vwapStart); add('anchored_vwap', 'Price vs anchored VWAP', ok(av) ? close - av : null, close > av ? 1 : close < av ? -1 : 0, ok(av) ? '' : 'volume unavailable'); }
    return out;
  }
  /* Regular divergence on the last two CONFIRMED swing highs / lows (3 bars each side), the newer one within the last `lookback` bars:
   * bearish = higher price high with a lower RSI (or MACD line) at that high; bullish = lower price low with a higher reading. */
  function divergences(bars, c, i, lookback) {
    var rs = I.rsi(c.close, 14), mc = I.macd(c.close, 12, 26, 9).macd, sw = I.swingLevels(c.high, c.low, 3).filter(function (l) { return l.confirmedAtIndex <= i; }), out = [];
    [['resistance', 'bearish'], ['support', 'bullish']].forEach(function (t) {
      var pts = sw.filter(function (l) { return l.type === t[0]; }); if (pts.length < 2) return;
      var p1 = pts[pts.length - 2], p2 = pts[pts.length - 1]; if (i - p2.index > lookback) return;
      var priceOk = t[1] === 'bearish' ? p2.price > p1.price : p2.price < p1.price; if (!priceOk) return;
      [['RSI 14', rs], ['MACD', mc]].forEach(function (ind) {
        var v1 = ind[1][p1.index], v2 = ind[1][p2.index]; if (!ok(v1) || !ok(v2)) return;
        if (t[1] === 'bearish' ? v2 < v1 : v2 > v1) out.push({ type: t[1], indicator: ind[0], fromUtc: bars[p1.index].openTimeUtc, toUtc: bars[p2.index].openTimeUtc, price1: r4(p1.price), price2: r4(p2.price), value1: r4(v1), value2: r4(v2), confirmedAtUtc: bars[p2.confirmedAtIndex].closeTimeUtc });
      });
    });
    return out;
  }
  /* Multi-timeframe agreement from regime results per horizon: direction = sign of the trend group (EMA spread in ATR units). */
  function mtfAgreement(results, order) {
    var rows = (order || Object.keys(results)).map(function (tf) { var r = results[tf], g = r && r.groups ? r.groups.trend : null; return { tf: tf, dir: ok(g) ? (g > 0.05 ? 1 : g < -0.05 ? -1 : 0) : null, regime: r ? r.regime : null }; });
    var up = rows.filter(function (x) { return x.dir === 1; }).length, dn = rows.filter(function (x) { return x.dir === -1; }).length, known = rows.filter(function (x) { return x.dir !== null; }).length;
    return { rows: rows, up: up, down: dn, flat: known - up - dn, unavailable: rows.length - known, agree: known > 0 && (up === known ? 'all-up' : dn === known ? 'all-down' : up > dn ? 'mostly-up' : dn > up ? 'mostly-down' : 'mixed') };
  }

  /* ---------- Market structure (methodology structure-1.0.0) ----------
   * Deterministic, closed bars only, confirmed swings only: a swing (3 bars each side) exists from its confirmedAtIndex on, never earlier.
   * Nothing here repaints: the result for bar i depends only on bars 0..i. Description of what happened, not a forecast. */
  var STRUCTURE_VERSION = 'structure-1.0.0';
  function confirmedSwings(c, i, k) { return I.swingLevels(c.high, c.low, k || 3).filter(function (l) { return l.confirmedAtIndex <= i; }); }
  /* Swing structure: compares the last two confirmed swing highs and the last two confirmed swing lows.
   * up = higher high AND higher low; down = lower high AND lower low; anything else = mixed. */
  function swingStructure(bars, i, sw) {
    var c = I.columns(bars); sw = sw || confirmedSwings(c, i, 3);
    var hs = sw.filter(function (l) { return l.type === 'resistance'; }), ls = sw.filter(function (l) { return l.type === 'support'; });
    if (hs.length < 2 || ls.length < 2) return null;
    var pt = function (l) { return { price: r4(l.price), atUtc: bars[l.index].openTimeUtc, index: l.index }; };
    var h1 = hs[hs.length - 2], h2 = hs[hs.length - 1], l1 = ls[ls.length - 2], l2 = ls[ls.length - 1];
    var hl = h2.price > h1.price ? 'HH' : h2.price < h1.price ? 'LH' : 'EH', ll = l2.price > l1.price ? 'HL' : l2.price < l1.price ? 'LL' : 'EL';
    return { state: hl === 'HH' && ll === 'HL' ? 'up' : hl === 'LH' && ll === 'LL' ? 'down' : 'mixed', highLabel: hl, lowLabel: ll, highs: [pt(h1), pt(h2)], lows: [pt(l1), pt(l2)] };
  }
  /* Break of structure / change of character, walked bar by bar from the start of the data.
   * The 'active' swing high (low) is the most recently confirmed swing high (low) that no close has gone beyond yet.
   * A close above the active high is a break up; a close below the active low is a break down. The structure direction is the
   * direction of the last break. A break in that direction is a BOS (continuation); a break against it is a CHoCH (the structure turns).
   * The first break in the data has no direction to compare with and is reported as a BOS.
   * chochLevel = the active swing on the other side: the close beyond it would be the next CHoCH. */
  function bosChoch(bars, i, k) {
    var c = I.columns(bars), sw = I.swingLevels(c.high, c.low, k || 3), byConf = {};
    sw.forEach(function (l) { if (l.confirmedAtIndex <= i) (byConf[l.confirmedAtIndex] = byConf[l.confirmedAtIndex] || []).push(l); });
    var hi = null, lo = null, trend = 0, events = [];
    for (var t = 0; t <= i; t++) {
      if (hi && c.close[t] > hi.price) { events.push({ type: trend === -1 ? 'CHoCH' : 'BOS', dir: 'up', level: hi, index: t }); trend = 1; hi = null; }
      if (lo && c.close[t] < lo.price) { events.push({ type: trend === 1 ? 'CHoCH' : 'BOS', dir: 'down', level: lo, index: t }); trend = -1; lo = null; }
      (byConf[t] || []).forEach(function (l) { if (l.type === 'resistance') hi = l; else lo = l; });
    }
    var ev = function (e) { return { type: e.type, dir: e.dir, level: r4(e.level.price), levelAtUtc: bars[e.level.index].openTimeUtc, barUtc: bars[e.index].openTimeUtc, barsAgo: i - e.index }; };
    var against = trend === 1 ? lo : trend === -1 ? hi : null;
    return { direction: trend === 1 ? 'up' : trend === -1 ? 'down' : null, last: events.length ? ev(events[events.length - 1]) : null, events: events.slice(-5).map(ev), count: events.length,
      chochLevel: against ? { price: r4(against.price), atUtc: bars[against.index].openTimeUtc, confirmedAtUtc: bars[against.confirmedAtIndex].closeTimeUtc } : null };
  }
  /* Liquidity sweeps in the last `lookback` closed bars. A bearish sweep: the bar's high goes above a confirmed swing high that no
   * earlier close had gone beyond, and the bar closes back below it. A bullish sweep: the low goes below such a swing low and the bar
   * closes back above it. When one bar sweeps several levels, the furthest one (largest liquidity taken) is reported.
   * wickAtr = how far the wick went beyond the level, in ATR(14) of that bar. */
  function sweeps(bars, i, lookback, k) {
    var c = I.columns(bars), sw = I.swingLevels(c.high, c.low, k || 3), at = I.atr(c.high, c.low, c.close, 14), out = [];
    sw.forEach(function (l) { l.brokenAt = null; for (var q = l.confirmedAtIndex + 1; q <= i; q++) if (l.type === 'resistance' ? c.close[q] > l.price : c.close[q] < l.price) { l.brokenAt = q; break; } });
    for (var t = Math.max(0, i - (lookback || 20) + 1); t <= i; t++) {
      var live = sw.filter(function (l) { return l.confirmedAtIndex < t && (l.brokenAt === null || l.brokenAt >= t); }), best = { bearish: null, bullish: null };
      live.forEach(function (l) {
        if (l.type === 'resistance' && c.high[t] > l.price && c.close[t] < l.price && (!best.bearish || l.price > best.bearish.price)) best.bearish = l;
        if (l.type === 'support' && c.low[t] < l.price && c.close[t] > l.price && (!best.bullish || l.price < best.bullish.price)) best.bullish = l;
      });
      ['bearish', 'bullish'].forEach(function (ty) { var l = best[ty]; if (!l) return;
        var wick = ty === 'bearish' ? c.high[t] - l.price : l.price - c.low[t];
        out.push({ type: ty, level: r4(l.price), levelAtUtc: bars[l.index].openTimeUtc, barUtc: bars[t].openTimeUtc, barsAgo: i - t, wickAtr: ok(at[t]) && at[t] > 0 ? r4(wick / at[t]) : null }); });
    }
    return out;
  }
  function outlook(bars, config, regimeResult, ctx) {
    var cfg = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    if (config) Object.keys(config).forEach(function (k) { cfg[k] = config[k]; });
    var out = { version: OUTLOOK_VERSION, bias: 'none', biasReason: null, direction: null, trend: null, endsIf: [], nearest: null, support: null, resistance: null, room: null, supertrend: null, divergences: [], vwap: null, profile: null, checks: [], checkSummary: null, adx: null, history: null, structure: null, bos: null, sweeps: [], notes: [] };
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
    // Next CONFIRMED support and resistance: the nearest swing low below / swing high above the last close, each confirmed by 3 lower
    // highs / higher lows on both sides (so it was knowable at bar confirmedAtIndex <= i). 'touches' = swing points within 0.5 x ATR.
    var allSw = I.swingLevels(c.high, c.low, 3).filter(function (l) { return l.confirmedAtIndex <= i; }), tol = ok(at[i]) ? 0.5 * at[i] : 0;
    function level(l) {
      if (!l) return null;
      var touches = allSw.filter(function (x) { return Math.abs(x.price - l.price) <= tol; }).length;
      return { price: r4(l.price), atUtc: bars[l.index].openTimeUtc, confirmedAtUtc: bars[l.confirmedAtIndex].closeTimeUtc, touches: Math.max(1, touches), distancePct: r4((l.price - c.close[i]) / c.close[i] * 100) };
    }
    var sups = allSw.filter(function (l) { return l.type === 'support' && l.price < c.close[i]; }), ress = allSw.filter(function (l) { return l.type === 'resistance' && l.price > c.close[i]; });
    out.support = level(sups.length ? sups.reduce(function (x, y) { return y.price > x.price || (y.price === x.price && y.index > x.index) ? y : x; }) : null);
    out.resistance = level(ress.length ? ress.reduce(function (x, y) { return y.price < x.price || (y.price === x.price && y.index > x.index) ? y : x; }) : null);
    var structural = dir > 0 ? out.support : out.resistance;
    if (structural) out.endsIf.push({ kind: 'swing', price: structural.price, atUtc: structural.atUtc, rule: 'close ' + (dir > 0 ? 'below the next confirmed support' : 'above the next confirmed resistance') });
    if (ok(at[i])) { var tr = dir > 0 ? maxC - 2 * at[i] : minC + 2 * at[i]; if (dir > 0 ? tr < c.close[i] : tr > c.close[i]) out.endsIf.push({ kind: 'atrTrail', price: r4(tr), rule: (dir > 0 ? 'highest close since start - 2 x ATR' : 'lowest close since start + 2 x ATR') + cfg.atr }); }
    var su = I.supertrend(c.high, c.low, c.close, 10, 3);
    if (ok(su.line[i])) { out.supertrend = { dir: su.dir[i] === 1 ? 'up' : 'down', line: r4(su.line[i]), distancePct: r4((su.line[i] - c.close[i]) / c.close[i] * 100) };
      if (su.dir[i] === dir) out.endsIf.push({ kind: 'supertrend', price: r4(su.line[i]), rule: 'Supertrend (10, 3) line, moves with each bar' }); }
    out.divergences = divergences(bars, c, i, 40);
    var av = I.anchoredVwap(c.high, c.low, c.close, c.volume, start);
    if (ok(av)) out.vwap = { anchorUtc: bars[start].openTimeUtc, value: r4(av), distancePct: r4((c.close[i] - av) / av * 100) };
    var vp = I.volumeProfile(c.high, c.low, c.volume, 200, 24);
    if (vp) out.profile = { poc: r4(vp.poc), val: r4(vp.val), vah: r4(vp.vah), bars: vp.bars, inValueArea: c.close[i] >= vp.val && c.close[i] <= vp.vah };
    // Market structure: swing structure, last BOS/CHoCH and recent liquidity sweeps (closed bars, confirmed swings only).
    out.structure = swingStructure(bars, i, allSw); out.bos = bosChoch(bars, i, 3); out.sweeps = sweeps(bars, i, cfg.sweepLookback || 20, 3);
    var sdir = dir > 0 ? 'up' : 'down';
    if (out.bos.direction === sdir && out.bos.chochLevel) out.endsIf.push({ kind: 'choch', price: out.bos.chochLevel.price, atUtc: out.bos.chochLevel.atUtc, rule: 'close ' + (dir > 0 ? 'below' : 'above') + ' the swing whose break would turn the structure (CHoCH)' });
    var valid = out.endsIf.filter(function (e) { return dir > 0 ? e.price < c.close[i] : e.price > c.close[i]; });
    if (valid.length) out.nearest = Object.assign({}, valid.reduce(function (a2, b2) { return dir > 0 ? (b2.price > a2.price ? b2 : a2) : (b2.price < a2.price ? b2 : a2); }));
    if (out.nearest) out.nearest.distancePct = r4((out.nearest.price - c.close[i]) / c.close[i] * 100);
    // Room in the trend's direction (to the next confirmed level) versus room against it (to the nearest end level).
    var ahead = dir > 0 ? out.resistance : out.support;
    if (ahead && out.nearest && out.nearest.distancePct !== 0) out.room = { aheadPct: r4(Math.abs(ahead.distancePct)), againstPct: r4(Math.abs(out.nearest.distancePct)), ratio: r4(Math.abs(ahead.distancePct) / Math.abs(out.nearest.distancePct)) };
    if (ahead && ok(at[i]) && Math.abs(ahead.price - c.close[i]) <= 0.5 * at[i]) out.notes.push(dir > 0 ? 'price is within 0.5 ATR of the next resistance' : 'price is within 0.5 ATR of the next support');
    out.checks = checks(c, i, at, { vwapStart: start });
    out.divergences.forEach(function (d) { d.againstTrend = (d.type === 'bearish' && dir > 0) || (d.type === 'bullish' && dir < 0); });
    var up = out.checks.filter(function (x) { return x.vote === 1; }).length, dn = out.checks.filter(function (x) { return x.vote === -1; }).length, ready = out.checks.filter(function (x) { return x.vote !== null; }).length;
    out.checkSummary = { up: up, down: dn, neutral: ready - up - dn, unavailable: out.checks.length - ready };
    // Agreement can lift a transition to a leaning bias: every timeframe agrees with the EMA direction AND at least two thirds of the
    // available indicator checks do. A range (ADX below the range threshold) is never lifted.
    var agreeTf = ctx && ctx.mtf && (dir > 0 ? ctx.mtf.agree === 'all-up' : ctx.mtf.agree === 'all-down'), agreeCk = ready > 0 && (dir > 0 ? up : dn) >= 2 / 3 * ready;
    if (out.bias === 'none' && r.regime === 'transition' && agreeTf && agreeCk) { out.bias = dir > 0 ? 'leaning-long' : 'leaning-short'; out.biasReason = 'transition; all timeframes and ' + (dir > 0 ? up : dn) + ' of ' + ready + ' indicator checks agree'; }
    else if (!out.biasReason) out.biasReason = r.regime === 'trend-up' || r.regime === 'trend-down' ? 'trending regime (ADX ' + (out.adx !== null ? out.adx.toFixed(1) : 'n/a') + ' ≥ ' + cfg.adxTrend + ')'
      : r.regime === 'range' ? 'ranging market (ADX below ' + cfg.adxRange + ')' : out.bias !== 'none' ? 'transition; composite score and EMA direction agree' : 'transition without enough agreement';
    var bdir = out.bias === 'long' || out.bias === 'leaning-long' ? 'up' : out.bias === 'short' || out.bias === 'leaning-short' ? 'down' : null, fresh = cfg.structureFreshBars || 10;
    if (bdir && out.structure && out.structure.state !== 'mixed' && out.structure.state !== bdir) out.notes.push('swing structure is ' + (out.structure.state === 'up' ? 'up (higher highs and higher lows)' : 'down (lower highs and lower lows)') + ': it does not confirm the bias');
    var le = out.bos.last;
    if (bdir && le && le.barsAgo <= fresh) {
      if (le.dir !== bdir) out.notes.push('a ' + (le.type === 'CHoCH' ? 'change of character (CHoCH)' : 'break of structure') + ' ' + le.dir + ' happened ' + le.barsAgo + ' bar(s) ago, against the bias');
      else out.structureConfirms = le.type;
    }
    var swAgainst = bdir ? out.sweeps.filter(function (x) { return x.type === (bdir === 'up' ? 'bearish' : 'bullish'); }) : [];
    if (swAgainst.length) { var ls2 = swAgainst[swAgainst.length - 1]; out.notes.push('a ' + ls2.type + ' liquidity sweep of ' + px(ls2.level) + ' happened ' + ls2.barsAgo + ' bar(s) ago, against the bias'); }
    if ((out.bias === 'long' || out.bias === 'leaning-long') && dn > up) out.notes.push('most indicator checks point down: the bias is not confirmed by them');
    if ((out.bias === 'short' || out.bias === 'leaning-short') && up > dn) out.notes.push('most indicator checks point up: the bias is not confirmed by them');
    return out;
  }

  return { METHODOLOGY_VERSION: METHODOLOGY_VERSION, OUTLOOK_VERSION: OUTLOOK_VERSION, DEFAULT_CONFIG: DEFAULT_CONFIG, evaluate: evaluate, sensitivity: sensitivity, outlook: outlook, mtfAgreement: mtfAgreement, divergences: divergences,
    STRUCTURE_VERSION: STRUCTURE_VERSION, swingStructure: swingStructure, bosChoch: bosChoch, sweeps: sweeps };
});
