/* Trading Intelligence Studio - bar normalization, UTC/timezone handling, CSV import, aggregation.
 * Missing bars are kept distinct from valid zero-volume bars. Nothing is inferred or filled in. */
(function (root, factory) {
  var contracts = (typeof module === 'object' && module.exports) ? require('./contracts.js') : root.TIS.contracts;
  var api = factory(contracts);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.TIS = root.TIS || {}; root.TIS.bars = api; }
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var TF = C.TIMEFRAMES;

  /* Convert a wall-clock time in an IANA zone to UTC milliseconds (DST aware).
   * Returns {ms, ambiguous, nonexistent}. Ambiguous (fall-back) times resolve to the EARLIER instant and are flagged;
   * nonexistent (spring-forward gap) times are flagged and rejected by callers. */
  function zonedWallTimeToUtc(y, mo, d, h, mi, s, timeZone) {
    var guess = Date.UTC(y, mo - 1, d, h, mi, s || 0);
    var fmt = new Intl.DateTimeFormat('en-US', { timeZone: timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    function offsetAt(ms) {
      var p = {}; fmt.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
      var asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
      return asUtc - ms;
    }
    var candidates = [];
    [-36e5 * 14, -36e5 * 3, 0, 36e5 * 3, 36e5 * 14].forEach(function (shift) {
      var off = offsetAt(guess + shift), ms = guess - off;
      if (offsetAt(ms) === off && candidates.indexOf(ms) < 0) candidates.push(ms);
    });
    candidates.sort(function (a, b) { return a - b; });
    if (candidates.length === 0) return { ms: null, ambiguous: false, nonexistent: true };
    return { ms: candidates[0], ambiguous: candidates.length > 1, nonexistent: false };
  }

  /* Parse a timestamp cell. Accepted: ISO with Z or offset; epoch seconds/milliseconds; naive "YYYY-MM-DD[ HH:MM[:SS]]"
   * ONLY when the caller supplies timeZone (never guessed). */
  function parseTimestamp(raw, timeZone) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return { ms: null, error: 'empty timestamp' };
    if (/^\d{9,13}$/.test(s)) { var n = +s; return { ms: s.length <= 10 ? n * 1000 : n }; }
    if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(s) && /^\d{4}-\d{2}-\d{2}[T ]/.test(s)) {
      var ms = Date.parse(s.replace(' ', 'T'));
      return isNaN(ms) ? { ms: null, error: 'invalid timestamp ' + s } : { ms: ms };
    }
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
    if (m) {
      if (!timeZone) return { ms: null, error: 'timestamp "' + s + '" has no timezone; choose the file timezone' };
      var mo = +m[2], d = +m[3];
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return { ms: null, error: 'invalid date ' + s };
      var r = zonedWallTimeToUtc(+m[1], mo, d, +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), timeZone);
      if (r.nonexistent) return { ms: null, error: 'time ' + s + ' does not exist in ' + timeZone + ' (DST gap)' };
      return { ms: r.ms, ambiguous: r.ambiguous };
    }
    return { ms: null, error: 'unrecognized timestamp ' + s };
  }

  // UTC bucket start for a timeframe. Weeks start Monday 00:00 UTC; days 00:00 UTC.
  function bucketStart(ms, tf) {
    if (tf === '1w') {
      var d = new Date(ms), day = (d.getUTCDay() + 6) % 7;
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
    }
    return Math.floor(ms / TF[tf]) * TF[tf];
  }

  function makeBar(meta, openMs, o, h, l, c, v, nowMs) {
    var closeMs = openMs + TF[meta.timeframe];
    var closed = nowMs == null ? true : closeMs <= nowMs;
    return {
      schemaVersion: C.SCHEMA_VERSION, instrumentId: meta.instrumentId, venue: meta.venue, timeframe: meta.timeframe,
      openTimeUtc: C.toIso(openMs), closeTimeUtc: C.toIso(closeMs),
      availableAtUtc: closed ? (meta.availableAtUtc || (meta.availabilityKnown === false ? null : C.toIso(closeMs))) : null,
      open: o, high: h, low: l, close: c, volume: v, currency: meta.currency, adjustment: meta.adjustment || 'not-applicable',
      status: closed ? 'closed' : 'provisional', sourceId: meta.sourceId
    };
  }

  /* Normalize a list of bars: validate, sort, remove exact duplicates, flag conflicting duplicates, detect gaps.
   * calendar: '24x7' (gaps are real missing bars) or 'session' (gaps between sessions are expected; reported as 'possible-closure'). */
  function normalize(rawBars, opts) {
    opts = opts || {};
    var invalid = [], byOpen = {}, duplicates = 0, conflicts = [];
    rawBars.forEach(function (b, i) {
      var v = C.validateMarketBar(b);
      if (!v.ok) { invalid.push({ index: i, errors: v.errors }); return; }
      var key = b.openTimeUtc, prev = byOpen[key];
      if (!prev) { byOpen[key] = b; return; }
      var same = prev.open === b.open && prev.high === b.high && prev.low === b.low && prev.close === b.close && prev.volume === b.volume;
      if (same) duplicates++;
      else { conflicts.push({ openTimeUtc: key, kept: 'none', reason: 'conflicting duplicate bars' }); byOpen[key] = 'CONFLICT'; }
    });
    var bars = Object.keys(byOpen).filter(function (k) { return byOpen[k] !== 'CONFLICT'; }).map(function (k) { return byOpen[k]; })
      .sort(function (a, b) { return Date.parse(a.openTimeUtc) - Date.parse(b.openTimeUtc); });
    var gaps = [];
    for (var i = 1; i < bars.length; i++) {
      var tf = bars[i].timeframe, prevOpen = Date.parse(bars[i - 1].openTimeUtc), cur = Date.parse(bars[i].openTimeUtc);
      var step = TF[tf], missing = Math.round((cur - prevOpen) / step) - 1;
      if (tf === '1w') missing = Math.round((cur - prevOpen) / TF['1w']) - 1;
      if (missing > 0) gaps.push({ afterUtc: bars[i - 1].openTimeUtc, beforeUtc: bars[i].openTimeUtc, missingBars: missing,
        kind: opts.calendar === 'session' ? 'possible-closure' : 'missing' });
    }
    return { bars: bars, invalid: invalid, duplicates: duplicates, conflicts: conflicts, gaps: gaps,
      coverage: bars.length ? bars.length / (bars.length + gaps.filter(function (g) { return g.kind === 'missing'; }).reduce(function (s, g) { return s + g.missingBars; }, 0)) : 0 };
  }

  function splitCsvLine(line) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',' || ch === ';' || ch === '\t') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(function (s) { return s.trim(); });
  }

  /* Parse OHLCV CSV. Nothing is imported if any row fails (all-or-nothing), so a bad file never half-loads.
   * meta: {instrumentId, venue, timeframe, currency, adjustment, sourceId, timeZone?} */
  function parseCsv(text, meta, opts) {
    opts = opts || {};
    var maxRows = opts.maxRows || 200000;
    var lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
    if (lines.length < 2) return { ok: false, errors: ['file has no data rows'], bars: [] };
    if (lines.length - 1 > maxRows) return { ok: false, errors: ['too many rows (' + (lines.length - 1) + ' > ' + maxRows + ')'], bars: [] };
    var head = splitCsvLine(lines[0]).map(function (h) { return h.toLowerCase(); });
    function col(names) { for (var i = 0; i < head.length; i++) if (names.indexOf(head[i]) >= 0) return i; return -1; }
    var ix = { t: col(['time', 'timestamp', 'date', 'datetime', 'open_time', 'opentime']), o: col(['open', 'o']), h: col(['high', 'h']),
      l: col(['low', 'l']), c: col(['close', 'c', 'adj close']), v: col(['volume', 'vol', 'v']) };
    var missingCols = ['t', 'o', 'h', 'l', 'c'].filter(function (k) { return ix[k] < 0; });
    if (missingCols.length) return { ok: false, errors: ['missing columns: ' + missingCols.join(', ') + ' (need time, open, high, low, close)'], bars: [] };
    var errors = [], bars = [], ambiguous = 0;
    for (var r = 1; r < lines.length; r++) {
      var cells = splitCsvLine(lines[r]);
      var ts = parseTimestamp(cells[ix.t], meta.timeZone);
      if (ts.ms == null) { errors.push('row ' + (r + 1) + ': ' + ts.error); continue; }
      if (ts.ambiguous) ambiguous++;
      var num = function (k) { var s = cells[ix[k]]; return s === '' || s == null ? NaN : Number(s); };
      var o = num('o'), h = num('h'), l = num('l'), c = num('c');
      var v = ix.v < 0 || cells[ix.v] === '' || cells[ix.v] == null ? null : Number(cells[ix.v]);
      if ([o, h, l, c].some(function (x) { return !isFinite(x); })) { errors.push('row ' + (r + 1) + ': price is not a number'); continue; }
      if (v !== null && !isFinite(v)) { errors.push('row ' + (r + 1) + ': volume is not a number'); continue; }
      var openMs = bucketStart(ts.ms, meta.timeframe);
      if (openMs !== ts.ms && meta.timeframe !== '1d' && meta.timeframe !== '1w') { errors.push('row ' + (r + 1) + ': timestamp not aligned to ' + meta.timeframe + ' bar open'); continue; }
      var bar = makeBar(Object.assign({}, meta, { availabilityKnown: false }), openMs, o, h, l, c, v, opts.nowMs);
      var val = C.validateMarketBar(bar);
      if (!val.ok) { errors.push('row ' + (r + 1) + ': ' + val.errors.join('; ')); continue; }
      bars.push(bar);
      if (errors.length > 50) break;
    }
    if (errors.length) return { ok: false, errors: errors, bars: [] };
    var n = normalize(bars, { calendar: meta.calendar });
    if (n.conflicts.length) return { ok: false, errors: n.conflicts.map(function (c2) { return 'conflicting duplicate rows at ' + c2.openTimeUtc; }), bars: [] };
    return { ok: true, errors: [], bars: n.bars, duplicatesSkipped: n.duplicates, gaps: n.gaps, coverage: n.coverage, ambiguousTimes: ambiguous };
  }

  /* Aggregate closed lower-timeframe bars into a higher timeframe as known at asOfMs.
   * A bucket is 'closed' only when its end <= asOf; otherwise 'provisional' (never used for confirmed signals).
   * A bucket with missing constituent bars is kept but flagged partial. */
  function aggregate(bars, toTf, asOfMs) {
    if (!bars.length) return [];
    var fromTf = bars[0].timeframe, perBucket = TF[toTf] / TF[fromTf];
    var groups = {}, order = [];
    bars.forEach(function (b) {
      var o = Date.parse(b.openTimeUtc);
      if (asOfMs != null && Date.parse(b.closeTimeUtc) > asOfMs) return; // future or still-forming input bar
      var k = bucketStart(o, toTf);
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(b);
    });
    return order.sort(function (a, b) { return a - b; }).map(function (k) {
      var g = groups[k], end = k + TF[toTf];
      var vol = g.some(function (b) { return b.volume === null; }) ? null : g.reduce(function (s, b) { return s + b.volume; }, 0);
      var bar = makeBar({ instrumentId: g[0].instrumentId, venue: g[0].venue, timeframe: toTf, currency: g[0].currency, adjustment: g[0].adjustment, sourceId: g[0].sourceId },
        k, g[0].open, Math.max.apply(null, g.map(function (b) { return b.high; })), Math.min.apply(null, g.map(function (b) { return b.low; })), g[g.length - 1].close, vol,
        asOfMs == null ? end : asOfMs);
      if (bar.status === 'closed') {
        var lastAvail = g.map(function (b) { return b.availableAtUtc; });
        bar.availableAtUtc = lastAvail.indexOf(null) >= 0 ? null : lastAvail.sort().pop();
      }
      bar.quality = g.length < Math.round(perBucket) && toTf !== '1w' && toTf !== '1d' ? 'partial' : 'ok';
      bar.constituents = g.length;
      return bar;
    });
  }

  /* Bars that were closed AND known at asOf. Used for every confirmed signal and backtest decision. */
  function closedAsOf(bars, asOfMs) {
    return bars.filter(function (b) {
      return b.status === 'closed' && Date.parse(b.closeTimeUtc) <= asOfMs && (b.availableAtUtc === null ? Date.parse(b.closeTimeUtc) <= asOfMs : Date.parse(b.availableAtUtc) <= asOfMs);
    });
  }

  return { zonedWallTimeToUtc: zonedWallTimeToUtc, parseTimestamp: parseTimestamp, bucketStart: bucketStart, makeBar: makeBar,
    normalize: normalize, parseCsv: parseCsv, aggregate: aggregate, closedAsOf: closedAsOf, splitCsvLine: splitCsvLine };
});
