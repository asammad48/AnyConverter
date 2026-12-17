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

  // UTC bucket start for a timeframe on a 24/7 calendar. Weeks start Monday 00:00 UTC; days 00:00 UTC.
  function bucketStart(ms, tf) {
    if (tf === '1w') {
      var d = new Date(ms), day = (d.getUTCDay() + 6) % 7;
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
    }
    return Math.floor(ms / TF[tf]) * TF[tf];
  }

  /* ---------- Trading calendars ----------
   * '24x7' : continuous markets (crypto); days are UTC days.
   * 'xnys' : US equities regular session, Mon-Fri 09:30-16:00 America/New_York (DST aware). Exchange holidays and
   *          half days are NOT included: a missing weekday session is reported as a possible closure, never filled. */
  var NY = 'America/New_York';
  var nyFmt = typeof Intl !== 'undefined' ? new Intl.DateTimeFormat('en-US', { timeZone: NY, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }) : null;
  function nyDate(ms) { var p = {}; nyFmt.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; }); return { y: +p.year, m: +p.month, d: +p.day, wd: p.weekday }; }
  function nySession(y, m, d) {
    var o = zonedWallTimeToUtc(y, m, d, 9, 30, 0, NY).ms, c = zonedWallTimeToUtc(y, m, d, 16, 0, 0, NY).ms;
    return { open: o, close: c };
  }
  var CALENDARS = {
    '24x7': {
      id: '24x7', name: '24/7 (UTC days)', note: 'Continuous market; every slot is expected.',
      // Slot opens for the UTC day that contains dayMs.
      slots: function (dayMs, tf) {
        var d0 = Date.UTC(new Date(dayMs).getUTCFullYear(), new Date(dayMs).getUTCMonth(), new Date(dayMs).getUTCDate());
        if (tf === '1d') return [d0];
        if (tf === '1w') return new Date(d0).getUTCDay() === 1 ? [d0] : [];
        var out = []; for (var t = d0; t < d0 + 864e5; t += TF[tf]) out.push(t); return out;
      },
      bucket: function (ms, tf) { return bucketStart(ms, tf); },
      bucketEnd: function (start, tf) { return start + TF[tf]; },
      expected: function (start, tf, fromTf) { return Math.round(TF[tf] / TF[fromTf]); }
    },
    xnys: {
      id: 'xnys', name: 'US equities regular session (NYSE hours, New York time)', note: 'Mon-Fri 09:30-16:00 New York. Exchange holidays and half days are not included and are reported as possible closures.',
      slots: function (dayMs, tf) {
        var nd = nyDate(dayMs + 12 * 36e5); // the New York calendar date around this UTC day
        if (nd.wd === 'Sat' || nd.wd === 'Sun') return [];
        var s = nySession(nd.y, nd.m, nd.d);
        if (tf === '1d') return [s.open];
        if (tf === '1w') return nd.wd === 'Mon' ? [s.open] : [];
        var out = []; for (var t = s.open; t < s.close; t += TF[tf]) out.push(t); return out;
      },
      bucket: function (ms, tf) {
        var nd = nyDate(ms), s = nySession(nd.y, nd.m, nd.d);
        if (tf === '1d') return s.open;
        if (tf === '1w') { var back = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }[nd.wd]; var md = new Date(Date.UTC(nd.y, nd.m - 1, nd.d - back)); return nySession(md.getUTCFullYear(), md.getUTCMonth() + 1, md.getUTCDate()).open; }
        if (ms < s.open) return null; // outside the regular session
        return s.open + Math.floor((ms - s.open) / TF[tf]) * TF[tf];
      },
      bucketEnd: function (start, tf) {
        var nd = nyDate(start), s = nySession(nd.y, nd.m, nd.d);
        if (tf === '1d') return s.close;
        if (tf === '1w') { var f = new Date(Date.UTC(nd.y, nd.m - 1, nd.d + 4)); return nySession(f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate()).close; }
        return Math.min(start + TF[tf], s.close);
      },
      expected: function (start, tf, fromTf) {
        var end = this.bucketEnd(start, tf), n = 0;
        for (var day = start - 864e5; day <= end + 864e5; day += 864e5) this.slots(day, fromTf).forEach(function (t) { if (t >= start && t < end) n++; });
        return n;
      }
    }
  };
  CALENDARS.session = CALENDARS.xnys; // legacy option name used by earlier imports
  function cal(id) { var c = CALENDARS[id || '24x7']; if (!c) throw new Error('unknown calendar ' + id); return c; }

  /* Expected slots and coverage of a bar series between fromMs and toMs (bar opens in [from, to)). */
  function expectedSlots(tf, calendarId, fromMs, toMs, cap) {
    var c = cal(calendarId), out = [], seen = {};
    for (var day = Date.UTC(new Date(fromMs).getUTCFullYear(), new Date(fromMs).getUTCMonth(), new Date(fromMs).getUTCDate()) - 864e5; day <= toMs + 864e5; day += 864e5) {
      c.slots(day, tf).forEach(function (t) { if (t >= fromMs && t < toMs && !seen[t]) { seen[t] = true; out.push(t); } });
      if (cap && out.length > cap) break;
    }
    return out.sort(function (a, b) { return a - b; });
  }
  function coverage(bars, tf, calendarId, fromMs, toMs) {
    var exp = expectedSlots(tf, calendarId, fromMs, toMs, 500000), have = {};
    bars.forEach(function (b) { have[Date.parse(b.openTimeUtc)] = true; });
    var missing = exp.filter(function (t) { return !have[t]; });
    return { calendar: calendarId || '24x7', expected: exp.length, present: exp.length - missing.length, coverage: exp.length ? (exp.length - missing.length) / exp.length : null,
      missing: missing.slice(0, 50).map(function (t) { return C.toIso(t); }), missingCount: missing.length,
      note: cal(calendarId).note };
  }

  function makeBar(meta, openMs, o, h, l, c, v, nowMs) {
    var calendar = meta.calendar && CALENDARS[meta.calendar] ? meta.calendar : '24x7';
    var closeMs = calendar === '24x7' ? openMs + TF[meta.timeframe] : cal(calendar).bucketEnd(openMs, meta.timeframe);
    var closed = nowMs == null ? true : closeMs <= nowMs;
    var bar = {
      schemaVersion: C.SCHEMA_VERSION, instrumentId: meta.instrumentId, venue: meta.venue, timeframe: meta.timeframe,
      openTimeUtc: C.toIso(openMs), closeTimeUtc: C.toIso(closeMs),
      // Availability is only known when the source states it (meta.availableAtUtc) or the caller explicitly declares that bars are
      // published at their close (meta.availableAtClose, e.g. synthetic fixtures). Otherwise it stays unknown (null).
      availableAtUtc: closed ? (meta.availableAtUtc || (meta.availableAtClose ? C.toIso(closeMs) : null)) : null,
      open: o, high: h, low: l, close: c, volume: v, currency: meta.currency, adjustment: meta.adjustment || 'not-applicable',
      status: closed ? 'closed' : 'provisional', sourceId: meta.sourceId
    };
    if (calendar !== '24x7') bar.calendar = calendar;
    // observedAtUtc: when this application actually received the bar. A real upper bound on availability.
    if (meta.observedAtUtc) bar.observedAtUtc = meta.observedAtUtc;
    return bar;
  }

  /* Normalize a list of bars: validate, sort, remove exact duplicates, flag conflicting duplicates, detect gaps against the calendar.
   * opts.calendar: '24x7' (every slot expected) or 'xnys' (only regular-session weekday slots expected). */
  function normalize(rawBars, opts) {
    opts = opts || {};
    var calendarId = opts.calendar === 'session' ? 'xnys' : (opts.calendar || '24x7');
    var invalid = [], byOpen = {}, duplicates = 0, conflicts = [];
    rawBars.forEach(function (b, i) {
      var v = C.validateMarketBar(b);
      if (!v.ok) { invalid.push({ index: i, errors: v.errors }); return; }
      var key = b.openTimeUtc, prev = byOpen[key];
      if (!prev) { byOpen[key] = b; return; }
      if (prev === 'CONFLICT') return;
      var same = prev.open === b.open && prev.high === b.high && prev.low === b.low && prev.close === b.close && prev.volume === b.volume;
      if (same) duplicates++;
      else { conflicts.push({ openTimeUtc: key, kept: 'none', reason: 'conflicting duplicate bars' }); byOpen[key] = 'CONFLICT'; }
    });
    var bars = Object.keys(byOpen).filter(function (k) { return byOpen[k] !== 'CONFLICT'; }).map(function (k) { return byOpen[k]; })
      .sort(function (a, b) { return Date.parse(a.openTimeUtc) - Date.parse(b.openTimeUtc); });
    var gaps = [], missingTotal = 0;
    for (var i = 1; i < bars.length; i++) {
      var tf = bars[i].timeframe, prevOpen = Date.parse(bars[i - 1].openTimeUtc), cur = Date.parse(bars[i].openTimeUtc);
      var missing = calendarId === '24x7' ? (tf === '1w' ? Math.round((cur - prevOpen) / TF['1w']) - 1 : Math.round((cur - prevOpen) / TF[tf]) - 1) : expectedSlots(tf, calendarId, prevOpen + 1, cur, 100000).length;
      if (missing > 0) { missingTotal += missing; gaps.push({ afterUtc: bars[i - 1].openTimeUtc, beforeUtc: bars[i].openTimeUtc, missingBars: missing, kind: calendarId === '24x7' ? 'missing' : 'missing-or-holiday', calendar: calendarId }); }
    }
    return { bars: bars, invalid: invalid, duplicates: duplicates, conflicts: conflicts, gaps: gaps, calendar: calendarId,
      coverage: bars.length ? bars.length / (bars.length + missingTotal) : 0 };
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
   * meta: {instrumentId, venue, timeframe, currency, adjustment, sourceId, timeZone?, calendar?}
   * Intraday rows must start on a calendar slot: UTC hours for 24/7, session-aligned (09:30, 10:30, ...) for 'xnys'. */
  function parseCsv(text, meta, opts) {
    opts = opts || {};
    var calendarId = meta.calendar === 'session' ? 'xnys' : (meta.calendar || '24x7'), c = cal(calendarId);
    // An imported file never tells us when each bar became available: availability stays unknown (observedAtUtc is the import time).
    meta = Object.assign({}, meta, { calendar: calendarId, availableAtClose: false, availableAtUtc: undefined });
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
    var errors = [], bars = [], ambiguous = 0, daily = meta.timeframe === '1d' || meta.timeframe === '1w';
    for (var r = 1; r < lines.length; r++) {
      var cells = splitCsvLine(lines[r]);
      var ts = parseTimestamp(cells[ix.t], meta.timeZone);
      if (ts.ms == null) { errors.push('row ' + (r + 1) + ': ' + ts.error); continue; }
      if (ts.ambiguous) ambiguous++;
      var num = function (k) { var s = cells[ix[k]]; return s === '' || s == null ? NaN : Number(s); };
      var o = num('o'), h = num('h'), l = num('l'), cl = num('c');
      var v = ix.v < 0 || cells[ix.v] === '' || cells[ix.v] == null ? null : Number(cells[ix.v]);
      if ([o, h, l, cl].some(function (x) { return !isFinite(x); })) { errors.push('row ' + (r + 1) + ': price is not a number'); continue; }
      if (v !== null && !isFinite(v)) { errors.push('row ' + (r + 1) + ': volume is not a number'); continue; }
      var openMs = c.bucket(ts.ms, meta.timeframe);
      if (openMs === null) { errors.push('row ' + (r + 1) + ': time is outside the ' + c.name + ' session'); continue; }
      if (!daily && openMs !== ts.ms) { errors.push('row ' + (r + 1) + ': timestamp not aligned to a ' + meta.timeframe + ' bar open for the ' + c.name + ' calendar'); continue; }
      var bar = makeBar(Object.assign({}, meta, { observedAtUtc: opts.observedAtUtc || meta.observedAtUtc }), openMs, o, h, l, cl, v, opts.nowMs);
      var val = C.validateMarketBar(bar);
      if (!val.ok) { errors.push('row ' + (r + 1) + ': ' + val.errors.join('; ')); continue; }
      bars.push(bar);
      if (errors.length > 50) break;
    }
    if (errors.length) return { ok: false, errors: errors, bars: [] };
    var n = normalize(bars, { calendar: calendarId });
    if (n.conflicts.length) return { ok: false, errors: n.conflicts.map(function (c2) { return 'conflicting duplicate rows at ' + c2.openTimeUtc; }), bars: [] };
    return { ok: true, errors: [], bars: n.bars, duplicatesSkipped: n.duplicates, gaps: n.gaps, coverage: n.coverage, ambiguousTimes: ambiguous, calendar: calendarId };
  }

  /* Aggregate lower-timeframe bars into a higher timeframe as known at asOfMs, on a calendar.
   * status   'closed'      : the bucket's end time has passed (end <= asOf); otherwise 'provisional'.
   * complete true         : every expected constituent bar for this bucket is present and closed.
   * A closed but incomplete bucket is kept and flagged; strict analysis can exclude it (closedAsOf requireComplete).
   * availableAtUtc is the latest constituent availability, or null if any constituent's availability is unknown. */
  function aggregate(bars, toTf, asOfMs, opts) {
    opts = opts || {};
    if (!bars || !bars.length) return [];
    var calendarId = opts.calendar === 'session' ? 'xnys' : (opts.calendar || bars[0].calendar || '24x7'), c = cal(calendarId);
    var fromTf = bars[0].timeframe, groups = {}, order = [];
    bars.forEach(function (b) {
      if (b.status !== 'closed') return; // a forming input bar never feeds an aggregate
      if (asOfMs != null && Date.parse(b.closeTimeUtc) > asOfMs) return;
      var k = c.bucket(Date.parse(b.openTimeUtc), toTf);
      if (k === null) return;
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(b);
    });
    return order.sort(function (a, b) { return a - b; }).map(function (k) {
      var g = groups[k], end = c.bucketEnd(k, toTf), expected = c.expected(k, toTf, fromTf);
      var vol = g.some(function (b) { return b.volume === null; }) ? null : g.reduce(function (s, b) { return s + b.volume; }, 0);
      var closed = asOfMs == null ? true : end <= asOfMs;
      var bar = {
        schemaVersion: C.SCHEMA_VERSION, instrumentId: g[0].instrumentId, venue: g[0].venue, timeframe: toTf,
        openTimeUtc: C.toIso(k), closeTimeUtc: C.toIso(end), availableAtUtc: null,
        open: g[0].open, high: Math.max.apply(null, g.map(function (b) { return b.high; })), low: Math.min.apply(null, g.map(function (b) { return b.low; })),
        close: g[g.length - 1].close, volume: vol, currency: g[0].currency, adjustment: g[0].adjustment, status: closed ? 'closed' : 'provisional', sourceId: g[0].sourceId,
        constituents: g.length, expected: expected, complete: closed && g.length >= expected, calendar: calendarId
      };
      bar.quality = bar.complete ? 'ok' : 'partial';
      if (closed) {
        var av = g.map(function (b) { return b.availableAtUtc; }); bar.availableAtUtc = av.indexOf(null) >= 0 ? null : av.sort().pop();
        var ob = g.map(function (b) { return b.availableAtUtc || b.observedAtUtc || null; }); if (ob.indexOf(null) < 0) bar.observedAtUtc = ob.sort().pop();
      }
      return bar;
    });
  }

  /* Bars usable as evidence at asOf.
   * mode 'strict' (default): closed, closed by asOf, and availability KNOWN and <= asOf. Known means a stated availableAtUtc,
   *                          or observedAtUtc (when this application received the bar: an upper bound). Otherwise excluded.
   * mode 'assumed'         : as strict, but bars with unknown availability are included as copies flagged
   *                          availabilityAssumed=true with assumedAvailableAtUtc = close time (the assumption is explicit).
   * opts.requireComplete   : also exclude aggregated bars that are closed but incomplete. */
  function closedAsOf(bars, asOfMs, opts) {
    opts = opts || {};
    var mode = opts.mode || 'strict';
    if (mode !== 'strict' && mode !== 'assumed') throw new Error('closedAsOf mode must be "strict" or "assumed"');
    var out = [];
    (bars || []).forEach(function (b) {
      if (b.status !== 'closed' || Date.parse(b.closeTimeUtc) > asOfMs) return;
      if (opts.requireComplete && b.complete === false) return;
      var known = b.availableAtUtc != null ? b.availableAtUtc : (b.observedAtUtc || null);
      if (known != null && Date.parse(known) <= asOfMs) { out.push(b); return; }
      if (b.availableAtUtc != null) return; // stated availability after asOf: never usable
      if (mode === 'assumed') out.push(Object.assign({}, b, { availabilityAssumed: true, assumedAvailableAtUtc: b.closeTimeUtc }));
    });
    return out;
  }

  /* Merge a provider refresh into existing bars. Recomputes gaps and coverage, and records revisions:
   * a CLOSED bar that comes back with different values is updated, flagged revised, and logged (never silently replaced). */
  function mergeRefresh(oldBars, freshBars, opts) {
    opts = opts || {};
    var map = {}, revisions = [], now = opts.nowMs || Date.now();
    (oldBars || []).forEach(function (b) { map[b.openTimeUtc] = b; });
    (freshBars || []).forEach(function (b) {
      var prev = map[b.openTimeUtc];
      if (prev && prev.status === 'closed' && b.status === 'closed' &&
        (prev.open !== b.open || prev.high !== b.high || prev.low !== b.low || prev.close !== b.close || prev.volume !== b.volume)) {
        revisions.push({ openTimeUtc: b.openTimeUtc, detectedAtUtc: C.toIso(now),
          previous: { open: prev.open, high: prev.high, low: prev.low, close: prev.close, volume: prev.volume },
          current: { open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume } });
        map[b.openTimeUtc] = Object.assign({}, b, { revised: true, revisionCount: (prev.revisionCount || 0) + 1 });
        return;
      }
      map[b.openTimeUtc] = prev && prev.revised && b.status === 'closed' ? Object.assign({}, b, { revised: true, revisionCount: prev.revisionCount }) : b;
    });
    var n = normalize(Object.keys(map).map(function (k) { return map[k]; }), { calendar: opts.calendar });
    return { bars: n.bars, gaps: n.gaps, coverage: n.coverage, invalid: n.invalid, conflicts: n.conflicts, revisions: revisions };
  }

  return { zonedWallTimeToUtc: zonedWallTimeToUtc, parseTimestamp: parseTimestamp, bucketStart: bucketStart, makeBar: makeBar,
    CALENDARS: CALENDARS, expectedSlots: expectedSlots, coverage: coverage,
    normalize: normalize, parseCsv: parseCsv, aggregate: aggregate, closedAsOf: closedAsOf, mergeRefresh: mergeRefresh, splitCsvLine: splitCsvLine };
});
