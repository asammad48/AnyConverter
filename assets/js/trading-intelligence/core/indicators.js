/* Trading Intelligence Studio - indicator engine and registry (formula set v1.0.0).
 * Conventions (documented in docs/trading/phase-01/FORMULA_REGISTRY.md):
 *  - Output arrays align with input bars. null = not ready (warm-up) or unavailable input. Never 0 as a stand-in.
 *  - Every value at index i uses only bars 0..i (no lookahead). Tests verify prefix stability for every indicator.
 *  - EMA seeded with the SMA of the first n values (TA-Lib convention). Wilder smoothing (RSI, ATR, ADX) seeded likewise.
 *  - Any null input inside a window makes that output null; EMA/Wilder chains restart after a null. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.TIS = root.TIS || {}; root.TIS.indicators = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var FORMULA_SET_VERSION = '1.0.0';
  function ok(x) { return x !== null && x !== undefined && typeof x === 'number' && isFinite(x); }
  function nulls(n) { var a = new Array(n); for (var i = 0; i < n; i++) a[i] = null; return a; }

  function sma(v, n) {
    var out = nulls(v.length), sum = 0, cnt = 0;
    for (var i = 0; i < v.length; i++) {
      if (!ok(v[i])) { sum = 0; cnt = 0; continue; }
      sum += v[i]; cnt++;
      if (cnt > n) { sum -= v[i - n]; cnt = n; }
      if (cnt === n) out[i] = sum / n;
    }
    return out;
  }

  // Generic seeded smoother: alpha=2/(n+1) for EMA, 1/n for Wilder (RMA).
  function smooth(v, n, alpha) {
    var out = nulls(v.length), prev = null, buf = [];
    for (var i = 0; i < v.length; i++) {
      if (!ok(v[i])) { prev = null; buf = []; continue; }
      if (prev === null) {
        buf.push(v[i]);
        if (buf.length === n) { prev = buf.reduce(function (s, x) { return s + x; }, 0) / n; out[i] = prev; }
      } else { prev = alpha * v[i] + (1 - alpha) * prev; out[i] = prev; }
    }
    return out;
  }
  function ema(v, n) { return smooth(v, n, 2 / (n + 1)); }
  function rma(v, n) { return smooth(v, n, 1 / n); }

  function stdevPop(v, n, means) {
    var out = nulls(v.length);
    for (var i = n - 1; i < v.length; i++) {
      if (!ok(means[i])) continue;
      var s = 0; for (var j = i - n + 1; j <= i; j++) s += (v[j] - means[i]) * (v[j] - means[i]);
      out[i] = Math.sqrt(s / n);
    }
    return out;
  }

  // RSI (Wilder). Both average gain and loss zero (flat series) => 50 by definition (documented rule).
  function rsi(close, n) {
    var g = nulls(close.length), l = nulls(close.length);
    for (var i = 1; i < close.length; i++) if (ok(close[i]) && ok(close[i - 1])) { var d = close[i] - close[i - 1]; g[i] = d > 0 ? d : 0; l[i] = d < 0 ? -d : 0; }
    var ag = rma(g, n), al = rma(l, n), out = nulls(close.length);
    for (i = 0; i < close.length; i++) {
      if (!ok(ag[i]) || !ok(al[i])) continue;
      if (ag[i] === 0 && al[i] === 0) out[i] = 50;
      else if (al[i] === 0) out[i] = 100;
      else out[i] = 100 - 100 / (1 + ag[i] / al[i]);
    }
    return out;
  }

  function macd(close, fast, slow, signal) {
    var f = ema(close, fast), s = ema(close, slow), line = nulls(close.length);
    for (var i = 0; i < close.length; i++) if (ok(f[i]) && ok(s[i])) line[i] = f[i] - s[i];
    var sig = ema(line, signal), hist = nulls(close.length);
    for (i = 0; i < close.length; i++) if (ok(line[i]) && ok(sig[i])) hist[i] = line[i] - sig[i];
    return { macd: line, signal: sig, hist: hist };
  }

  function rollingExtreme(v, n, isMax) {
    var out = nulls(v.length);
    for (var i = n - 1; i < v.length; i++) {
      var m = null, bad = false;
      for (var j = i - n + 1; j <= i; j++) { if (!ok(v[j])) { bad = true; break; } if (m === null || (isMax ? v[j] > m : v[j] < m)) m = v[j]; }
      if (!bad) out[i] = m;
    }
    return out;
  }

  // Stochastic (n, kSmooth, dSmooth). HH == LL (no range) => 50 (documented).
  function stochastic(high, low, close, n, kSmooth, dSmooth) {
    var hh = rollingExtreme(high, n, true), ll = rollingExtreme(low, n, false), raw = nulls(close.length);
    for (var i = 0; i < close.length; i++) if (ok(hh[i]) && ok(ll[i]) && ok(close[i])) raw[i] = hh[i] === ll[i] ? 50 : (close[i] - ll[i]) / (hh[i] - ll[i]) * 100;
    var k = kSmooth > 1 ? sma(raw, kSmooth) : raw, d = sma(k, dSmooth);
    return { k: k, d: d };
  }

  function trueRange(high, low, close) {
    var tr = nulls(close.length);
    for (var i = 1; i < close.length; i++) {
      if (!ok(high[i]) || !ok(low[i]) || !ok(close[i - 1])) continue;
      tr[i] = Math.max(high[i] - low[i], Math.abs(high[i] - close[i - 1]), Math.abs(low[i] - close[i - 1]));
    }
    return tr; // tr[0] is null: first TR needs a previous close (TA-Lib convention)
  }
  function atr(high, low, close, n) { return rma(trueRange(high, low, close), n); }

  function bollinger(close, n, k) {
    var mid = sma(close, n), sd = stdevPop(close, n, mid), up = nulls(close.length), lo = nulls(close.length), bw = nulls(close.length);
    for (var i = 0; i < close.length; i++) if (ok(mid[i]) && ok(sd[i])) { up[i] = mid[i] + k * sd[i]; lo[i] = mid[i] - k * sd[i]; bw[i] = mid[i] ? (up[i] - lo[i]) / mid[i] : null; }
    return { middle: mid, upper: up, lower: lo, bandwidth: bw };
  }

  // Donchian over the n bars INCLUDING the current bar. Breakout logic compares close with the PREVIOUS bar's channel.
  function donchian(high, low, n) {
    var u = rollingExtreme(high, n, true), l = rollingExtreme(low, n, false), m = nulls(high.length);
    for (var i = 0; i < high.length; i++) if (ok(u[i]) && ok(l[i])) m[i] = (u[i] + l[i]) / 2;
    return { upper: u, lower: l, middle: m };
  }

  // OBV: starts at 0 on the first bar. Unavailable (null) from the first missing volume onward: never infer volume.
  function obv(close, volume) {
    var out = nulls(close.length), acc = 0, broken = false;
    for (var i = 0; i < close.length; i++) {
      if (broken || !ok(volume[i]) || !ok(close[i])) { broken = true; continue; }
      if (i > 0) { if (close[i] > close[i - 1]) acc += volume[i]; else if (close[i] < close[i - 1]) acc -= volume[i]; }
      out[i] = acc;
    }
    return out;
  }

  // ADX / DMI (Wilder). Smoothed sums seeded with the sum of the first n values; ADX seeded with the mean of n DX values.
  function adx(high, low, close, n) {
    var len = close.length, pdm = nulls(len), mdm = nulls(len), tr = trueRange(high, low, close);
    for (var i = 1; i < len; i++) {
      if (!ok(high[i]) || !ok(low[i]) || !ok(high[i - 1]) || !ok(low[i - 1])) continue;
      var up = high[i] - high[i - 1], dn = low[i - 1] - low[i];
      pdm[i] = up > dn && up > 0 ? up : 0; mdm[i] = dn > up && dn > 0 ? dn : 0;
    }
    function wsum(v) {
      var out = nulls(len), s = null, buf = [];
      for (var j = 0; j < len; j++) {
        if (!ok(v[j])) { s = null; buf = []; continue; }
        if (s === null) { buf.push(v[j]); if (buf.length === n) { s = buf.reduce(function (a, b) { return a + b; }, 0); out[j] = s; } }
        else { s = s - s / n + v[j]; out[j] = s; }
      }
      return out;
    }
    var str = wsum(tr), sp = wsum(pdm), sm = wsum(mdm), pdi = nulls(len), mdi = nulls(len), dx = nulls(len);
    for (i = 0; i < len; i++) {
      if (!ok(str[i]) || !ok(sp[i]) || !ok(sm[i])) continue;
      pdi[i] = str[i] === 0 ? 0 : 100 * sp[i] / str[i];
      mdi[i] = str[i] === 0 ? 0 : 100 * sm[i] / str[i];
      var den = pdi[i] + mdi[i];
      dx[i] = den === 0 ? 0 : 100 * Math.abs(pdi[i] - mdi[i]) / den;
    }
    return { adx: rma(dx, n), plusDI: pdi, minusDI: mdi };
  }

  /* Session VWAP anchored at each session start (sessionKey(i) changes => reset). Requires volume;
   * returns all-null with reason when volume is unavailable (e.g. FX) or the market has no session anchor. */
  /* Supertrend(n, mult): bands = (high + low) / 2 +/- mult x ATR(n) (Wilder). The upper band only moves down and the lower band only up
   * while price stays inside; direction flips when a close crosses the active band. dir: 1 = up (line = lower band), -1 = down. */
  function supertrend(high, low, close, n, mult) {
    var a = atr(high, low, close, n), L = close.length, line = nulls(L), dir = nulls(L), fu = null, fl = null, d = null;
    for (var i = 0; i < L; i++) {
      if (!ok(a[i]) || !ok(high[i]) || !ok(low[i]) || !ok(close[i])) continue;
      var mid = (high[i] + low[i]) / 2, bu = mid + mult * a[i], bl = mid - mult * a[i];
      if (d === null) { fu = bu; fl = bl; d = close[i] >= mid ? 1 : -1; }
      else {
        var pc = close[i - 1];
        fu = (bu < fu || pc > fu) ? bu : fu;
        fl = (bl > fl || pc < fl) ? bl : fl;
        if (d === -1 && close[i] > fu) d = 1; else if (d === 1 && close[i] < fl) d = -1;
      }
      dir[i] = d; line[i] = d === 1 ? fl : fu;
    }
    return { line: line, dir: dir };
  }
  /* Anchored VWAP: sum(typical price x volume) / sum(volume) from bar `from` to the end; null when any volume is unavailable. */
  function anchoredVwap(high, low, close, volume, from) {
    var pv = 0, vv = 0;
    for (var i = Math.max(0, from); i < close.length; i++) { if (!ok(volume[i])) return null; var tp = (high[i] + low[i] + close[i]) / 3; pv += tp * volume[i]; vv += volume[i]; }
    return vv > 0 ? pv / vv : null;
  }
  /* Volume profile of the last `lookback` bars in `bins` equal price bins: each bar's volume is spread over the bins its high-low range
   * covers, in proportion to the overlap. POC = bin with most volume; value area = POC widened bin by bin (larger neighbour first)
   * until it holds >= 70 % of the volume. Returns null without volume. */
  function volumeProfile(high, low, volume, lookback, bins) {
    var L = volume.length, from = Math.max(0, L - lookback), lo = Infinity, hi = -Infinity;
    for (var i = from; i < L; i++) { if (!ok(volume[i])) return null; lo = Math.min(lo, low[i]); hi = Math.max(hi, high[i]); }
    if (!(hi > lo)) return null;
    var w = (hi - lo) / bins, vol = []; for (var b = 0; b < bins; b++) vol.push(0);
    for (i = from; i < L; i++) {
      var r = high[i] - low[i];
      if (r <= 0) { vol[Math.min(bins - 1, Math.floor((low[i] - lo) / w))] += volume[i]; continue; }
      for (b = Math.max(0, Math.floor((low[i] - lo) / w)); b <= Math.min(bins - 1, Math.floor((high[i] - lo) / w)); b++) {
        var ov = Math.min(high[i], lo + (b + 1) * w) - Math.max(low[i], lo + b * w); if (ov > 0) vol[b] += volume[i] * ov / r;
      }
    }
    var total = vol.reduce(function (x, y) { return x + y; }, 0), poc = 0;
    for (b = 1; b < bins; b++) if (vol[b] > vol[poc]) poc = b;
    var a = poc, z = poc, acc = vol[poc];
    while (acc < 0.7 * total && (a > 0 || z < bins - 1)) {
      var dn = a > 0 ? vol[a - 1] : -1, up = z < bins - 1 ? vol[z + 1] : -1;
      if (up >= dn) { z++; acc += vol[z]; } else { a--; acc += vol[a]; }
    }
    return { poc: lo + (poc + 0.5) * w, val: lo + a * w, vah: lo + (z + 1) * w, low: lo, high: hi, binWidth: w, bars: L - from, volume: vol };
  }
  function vwap(high, low, close, volume, sessionKeys) {
    var out = nulls(close.length), pv = 0, vv = 0, key = null;
    for (var i = 0; i < close.length; i++) {
      if (!ok(volume[i])) return { values: nulls(close.length), reason: 'volume unavailable' };
      if (sessionKeys[i] !== key) { key = sessionKeys[i]; pv = 0; vv = 0; }
      var tp = (high[i] + low[i] + close[i]) / 3; pv += tp * volume[i]; vv += volume[i];
      out[i] = vv > 0 ? pv / vv : null;
    }
    return { values: out, reason: null };
  }

  // Classic floor pivots from the PREVIOUS completed period (H, L, C of period k-1 apply to period k).
  function pivotsClassic(prevHigh, prevLow, prevClose) {
    var p = (prevHigh + prevLow + prevClose) / 3;
    return { p: p, r1: 2 * p - prevLow, s1: 2 * p - prevHigh, r2: p + (prevHigh - prevLow), s2: p - (prevHigh - prevLow) };
  }

  function logReturns(close) {
    var out = nulls(close.length);
    for (var i = 1; i < close.length; i++) if (ok(close[i]) && ok(close[i - 1]) && close[i - 1] > 0 && close[i] > 0) out[i] = Math.log(close[i] / close[i - 1]);
    return out;
  }
  // Realized volatility: sample stdev of log returns over n, annualized by sqrt(periodsPerYear) (convention stated by caller).
  function realizedVol(close, n, periodsPerYear) {
    var r = logReturns(close), out = nulls(close.length);
    for (var i = n; i < close.length; i++) {
      var w = r.slice(i - n + 1, i + 1); if (w.some(function (x) { return !ok(x); })) continue;
      var m = w.reduce(function (a, b) { return a + b; }, 0) / n, s = 0;
      w.forEach(function (x) { s += (x - m) * (x - m); });
      out[i] = Math.sqrt(s / (n - 1)) * Math.sqrt(periodsPerYear);
    }
    return out;
  }

  /* Swing support/resistance: a swing high at i needs k lower highs on both sides, so it is only CONFIRMED at bar i+k.
   * Returns levels with confirmedAtIndex; consumers must ignore levels whose confirmedAtIndex > decision index. */
  function swingLevels(high, low, k) {
    var levels = [];
    for (var i = k; i < high.length - k; i++) {
      var isH = true, isL = true;
      for (var j = 1; j <= k; j++) {
        if (!(high[i] > high[i - j] && high[i] >= high[i + j])) isH = false;
        if (!(low[i] < low[i - j] && low[i] <= low[i + j])) isL = false;
      }
      if (isH) levels.push({ type: 'resistance', price: high[i], index: i, confirmedAtIndex: i + k });
      if (isL) levels.push({ type: 'support', price: low[i], index: i, confirmedAtIndex: i + k });
    }
    return levels;
  }

  // ---------- Registry ----------
  function cols(bars) {
    return { open: bars.map(function (b) { return b.open; }), high: bars.map(function (b) { return b.high; }), low: bars.map(function (b) { return b.low; }),
      close: bars.map(function (b) { return b.close; }), volume: bars.map(function (b) { return b.volume; }) };
  }
  var REGISTRY = {
    sma: { version: '1.0.0', group: 'trend', units: 'price', params: { n: 20 }, warmup: function (p) { return p.n; }, run: function (c, p) { return { value: sma(c.close, p.n) }; } },
    ema: { version: '1.0.0', group: 'trend', units: 'price', params: { n: 21 }, warmup: function (p) { return p.n; }, run: function (c, p) { return { value: ema(c.close, p.n) }; } },
    rsi: { version: '1.0.0', group: 'momentum', correlatedGroup: 'oscillator', units: '0-100', params: { n: 14 }, warmup: function (p) { return p.n + 1; }, run: function (c, p) { return { value: rsi(c.close, p.n) }; } },
    macd: { version: '1.0.0', group: 'momentum', correlatedGroup: 'oscillator', units: 'price', params: { fast: 12, slow: 26, signal: 9 }, warmup: function (p) { return p.slow + p.signal - 1; }, run: function (c, p) { return macd(c.close, p.fast, p.slow, p.signal); } },
    stoch: { version: '1.0.0', group: 'momentum', correlatedGroup: 'oscillator', units: '0-100', params: { n: 14, kSmooth: 3, dSmooth: 3 }, warmup: function (p) { return p.n + p.kSmooth + p.dSmooth - 2; }, run: function (c, p) { return stochastic(c.high, c.low, c.close, p.n, p.kSmooth, p.dSmooth); } },
    adx: { version: '1.0.0', group: 'trend-strength', units: '0-100', params: { n: 14 }, warmup: function (p) { return 2 * p.n; }, run: function (c, p) { return adx(c.high, c.low, c.close, p.n); } },
    atr: { version: '1.0.0', group: 'volatility', units: 'price', params: { n: 14 }, warmup: function (p) { return p.n + 1; }, run: function (c, p) { return { value: atr(c.high, c.low, c.close, p.n) }; } },
    bollinger: { version: '1.0.0', group: 'volatility', units: 'price', params: { n: 20, k: 2 }, warmup: function (p) { return p.n; }, run: function (c, p) { return bollinger(c.close, p.n, p.k); } },
    donchian: { version: '1.0.0', group: 'structure', units: 'price', params: { n: 20 }, warmup: function (p) { return p.n; }, run: function (c, p) { return donchian(c.high, c.low, p.n); } },
    obv: { version: '1.0.0', group: 'volume', units: 'volume', params: {}, warmup: function () { return 1; }, run: function (c) { return { value: obv(c.close, c.volume) }; } },
    realizedVol: { version: '1.0.0', group: 'volatility', units: 'annualized fraction', params: { n: 20, periodsPerYear: 8760 }, warmup: function (p) { return p.n + 1; }, run: function (c, p) { return { value: realizedVol(c.close, p.n, p.periodsPerYear) }; } }
  };

  var FORMULAS = {
    sma: 'Simple moving average: mean of the last n closes.',
    ema: 'Exponential moving average: alpha = 2/(n+1), seeded with the SMA of the first n closes.',
    rsi: 'Wilder RSI: 100 - 100/(1 + average gain / average loss), Wilder smoothing (alpha = 1/n) seeded with the mean of the first n changes; no movement gives 50.',
    macd: 'MACD line = EMA(fast) - EMA(slow); signal = EMA(signal) of the line; histogram = line - signal.',
    stoch: 'Stochastic %K = (close - lowest low n) / (highest high n - lowest low n) x 100, smoothed by an SMA of kSmooth; %D = SMA(dSmooth) of %K; zero range gives 50.',
    adx: 'Wilder ADX/DMI: smoothed +DM, -DM and true range (seeded with the sum of the first n); DX = 100 x |+DI - -DI| / (+DI + -DI); ADX = Wilder average of DX.',
    atr: 'Average true range: Wilder smoothing of max(high - low, |high - previous close|, |low - previous close|); the first bar has no true range.',
    bollinger: 'Bollinger Bands: SMA(n) +/- k x population standard deviation of the last n closes.',
    donchian: 'Donchian channel: highest high and lowest low of the last n bars including the current bar.',
    obv: 'On-balance volume: running sum of +volume on up closes and -volume on down closes; unavailable from the first missing volume.',
    realizedVol: 'Realized volatility: sample standard deviation of the last n log returns x sqrt(periods per year).'
  };
  /* Methodology and availability of every registry indicator on a bar series: formula, version, units, parameters,
   * warm-up, first bar with a value, and whether a value exists on the latest bar. */
  function methodology(bars, overrides) {
    overrides = overrides || {};
    return Object.keys(REGISTRY).map(function (id) {
      var r = compute(id, bars || [], overrides[id]), last = (bars || []).length - 1, firstKey = Object.keys(r.series)[0];
      return { id: id, version: r.version, formulaSet: FORMULA_SET_VERSION, group: r.group, correlatedGroup: r.correlatedGroup, units: r.units, params: r.params,
        formula: FORMULAS[id], warmupBars: r.warmupBars, firstReadyIndex: r.firstReadyIndex,
        firstReadyUtc: r.firstReadyIndex >= 0 ? bars[r.firstReadyIndex].closeTimeUtc : null,
        readyNow: last >= 0 && r.series[firstKey][last] !== null };
    });
  }

  function compute(id, bars, params) {
    var def = REGISTRY[id]; if (!def) throw new Error('unknown indicator ' + id);
    var p = Object.assign({}, def.params, params || {});
    var series = def.run(cols(bars), p), firstKey = Object.keys(series)[0], vals = series[firstKey];
    var firstReady = -1; for (var i = 0; i < vals.length; i++) if (vals[i] !== null) { firstReady = i; break; }
    return { id: id, version: def.version, formulaSet: FORMULA_SET_VERSION, params: p, units: def.units, group: def.group,
      correlatedGroup: def.correlatedGroup || null, warmupBars: def.warmup(p), series: series, firstReadyIndex: firstReady,
      ready: firstReady >= 0 };
  }
  function computeStandardSet(bars, overrides) {
    overrides = overrides || {};
    var out = {};
    Object.keys(REGISTRY).forEach(function (id) { out[id] = compute(id, bars, overrides[id]); });
    return out;
  }

  return { FORMULA_SET_VERSION: FORMULA_SET_VERSION, REGISTRY: REGISTRY, sma: sma, ema: ema, rma: rma, rsi: rsi, macd: macd,
    supertrend: supertrend, anchoredVwap: anchoredVwap, volumeProfile: volumeProfile,
    stochastic: stochastic, trueRange: trueRange, atr: atr, bollinger: bollinger, donchian: donchian, obv: obv, adx: adx, vwap: vwap,
    pivotsClassic: pivotsClassic, logReturns: logReturns, realizedVol: realizedVol, swingLevels: swingLevels,
    compute: compute, computeStandardSet: computeStandardSet, columns: cols, FORMULAS: FORMULAS, methodology: methodology };
});
