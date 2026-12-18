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

  function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
  // Field-by-field validation: a date that does not exist (30 February, hour 24, minute 60, second 60) is an error, never rolled over.
  function validFields(y, mo, d, h, mi, s) {
    if (!(mo >= 1 && mo <= 12)) return 'month ' + mo + ' does not exist';
    if (!(d >= 1 && d <= daysInMonth(y, mo))) return 'day ' + d + ' does not exist in ' + y + '-' + ('0' + mo).slice(-2);
    if (!(h >= 0 && h <= 23)) return 'hour ' + h + ' is out of range';
    if (!(mi >= 0 && mi <= 59)) return 'minute ' + mi + ' is out of range';
    if (!(s >= 0 && s <= 59)) return 'second ' + s + ' is out of range';
    return null;
  }
  /* Parse a timestamp cell. Accepted: ISO with Z or offset; epoch seconds/milliseconds; naive "YYYY-MM-DD[ HH:MM[:SS]]"
   * ONLY when the caller supplies timeZone (never guessed). Every field is validated; nothing rolls over into another day. */
  function parseTimestamp(raw, timeZone) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return { ms: null, error: 'empty timestamp' };
    if (/^\d{9,13}$/.test(s)) { var n = +s; return { ms: s.length <= 10 ? n * 1000 : n }; }
    var z = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d{1,3})?)?(?:([zZ])|([+-])(\d{2}):?(\d{2}))$/.exec(s);
    if (z) {
      var bad = validFields(+z[1], +z[2], +z[3], +z[4], +z[5], +(z[6] || 0));
      if (bad) return { ms: null, error: 'invalid timestamp ' + s + ': ' + bad };
      var off = 0;
      if (!z[8]) { var oh = +z[10], om = +z[11]; if (oh > 14 || om > 59) return { ms: null, error: 'invalid UTC offset in ' + s }; off = (z[9] === '-' ? -1 : 1) * (oh * 60 + om) * 60000; }
      return { ms: Date.UTC(+z[1], +z[2] - 1, +z[3], +z[4], +z[5], +(z[6] || 0), z[7] ? Math.round(+z[7] * 1000) : 0) - off };
    }
    if (/^\d{4}-\d{2}-\d{2}[T ]/.test(s) && /[zZ]$|[+-]\d{2}:?\d{2}$/.test(s)) return { ms: null, error: 'invalid timestamp ' + s };
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
    if (m) {
      var bad2 = validFields(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
      if (bad2) return { ms: null, error: 'invalid date ' + s + ': ' + bad2 };
      if (!timeZone) return { ms: null, error: 'timestamp "' + s + '" has no timezone; choose the file timezone' };
      var r = zonedWallTimeToUtc(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), timeZone);
      if (r.nonexistent) return { ms: null, error: 'time ' + s + ' does not exist in ' + timeZone + ' (DST gap)' };
      return { ms: r.ms, ambiguous: r.ambiguous };
    }
    return { ms: null, error: 'unrecognized timestamp ' + s };
  }
  // A date-only cell (YYYY-MM-DD), validated. Returns {y, m, d} or {error}.
  function parseDateOnly(raw) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(raw == null ? '' : raw).trim());
    if (!m) return null;
    var bad = validFields(+m[1], +m[2], +m[3], 0, 0, 0);
    return bad ? { error: 'invalid date ' + m[0] + ': ' + bad } : { y: +m[1], m: +m[2], d: +m[3] };
  }

  // UTC bucket start for a timeframe on a 24/7 calendar. Weeks start Monday 00:00 UTC; days 00:00 UTC.
  function monthStart(ms) { var d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
  function nextMonth(ms) { var d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }
  // End of a 24/7 bucket that opens at `start` (calendar months vary in length; every other timeframe is fixed).
  function addTf(start, tf) { return tf === '1M' ? nextMonth(start) : start + TF[tf]; }
  // Whole calendar months between two month starts.
  function monthsBetween(a, b) { var x = new Date(a), y = new Date(b); return (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth()); }
  function bucketStart(ms, tf) {
    if (tf === '1M') return monthStart(ms);
    if (tf === '1w') {
      var d = new Date(ms), day = (d.getUTCDay() + 6) % 7;
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
    }
    return Math.floor(ms / TF[tf]) * TF[tf];
  }

  /* ---------- Trading calendars ----------
   * '24x7' : continuous markets (crypto); days are UTC days.
   * 'xnys' : US equities regular session, 09:30-16:00 America/New_York (DST aware), with NYSE holidays and 13:00 early closes
   *          computed from the exchange's published rules and special closures. Verified against the published NYSE calendars for
   *          VERIFIED_FROM..VERIFIED_TO; dates outside that range are refused for import and labelled unverified elsewhere. */
  var NY = 'America/New_York';
  /* Verified range: 2026-2028 against the official NYSE holiday page (nyse.com/markets/hours-calendars, fetched 2026-12-18) and
   * 2016-2028 against the independent exchange_calendars XNYS calendar (tests/trading/fixtures/xnys_reference_2016_2028.json).
   * Maintenance: when NYSE publishes 2029, re-verify and extend `to`. Within EXPIRY_WARN_DAYS of `to` the app warns; after it, dates are
   * refused for import and US listings fall back to the unverified provider calendar. */
  var XNYS_VERIFIED = { from: '2016-01-01', to: '2028-12-31', verifiedOn: '2026-12-18', sources: ['https://www.nyse.com/markets/hours-calendars', 'exchange_calendars XNYS'] };
  var EXPIRY_WARN_DAYS = 180;
  function xnysCalendarStatus(nowMs) {
    var to = Date.parse(XNYS_VERIFIED.to + 'T23:59:59Z'), days = Math.floor((to - nowMs) / 864e5);
    return { verifiedTo: XNYS_VERIFIED.to, daysLeft: days, expired: days < 0, expiringSoon: days >= 0 && days <= EXPIRY_WARN_DAYS };
  }
  var XNYS_SPECIAL = { '2018-12-05': 'National Day of Mourning (President George H. W. Bush)', '2025-01-09': 'National Day of Mourning (President Jimmy Carter)' };
  var nyFmt = typeof Intl !== 'undefined' ? new Intl.DateTimeFormat('en-US', { timeZone: NY, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }) : null;
  function nyDate(ms) { var p = {}; nyFmt.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; }); return { y: +p.year, m: +p.month, d: +p.day, wd: p.weekday }; }
  function ymd(y, m, d) { var t = new Date(Date.UTC(y, m - 1, d)); return t.toISOString().slice(0, 10); }
  function dow(y, m, d) { return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); } // 0 Sun .. 6 Sat
  function nthWeekday(y, m, wd, n) { var first = dow(y, m, 1), d = 1 + ((wd - first + 7) % 7) + (n - 1) * 7; return ymd(y, m, d); }
  function lastWeekday(y, m, wd) { var last = daysInMonth(y, m), d = last - ((dow(y, m, last) - wd + 7) % 7); return ymd(y, m, d); }
  function easter(y) { // anonymous Gregorian algorithm
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, mm = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * mm + 114) / 31), day = ((h + l - 7 * mm + 114) % 31) + 1;
    return Date.UTC(y, month - 1, day);
  }
  function observed(y, m, d) { var w = dow(y, m, d); return w === 6 ? ymd(y, m, d - 1) : w === 0 ? ymd(y, m, d + 1) : ymd(y, m, d); }
  var holidayMemo = {};
  function xnysHolidays(y) {
    if (holidayMemo[y]) return holidayMemo[y];
    var h = {};
    if (dow(y, 1, 1) !== 6) h[observed(y, 1, 1)] = "New Year's Day"; // NYSE does not close on Friday 31 December when 1 January is a Saturday
    h[nthWeekday(y, 1, 1, 3)] = 'Martin Luther King Jr. Day';
    h[nthWeekday(y, 2, 1, 3)] = "Washington's Birthday";
    h[new Date(easter(y) - 2 * 864e5).toISOString().slice(0, 10)] = 'Good Friday';
    h[lastWeekday(y, 5, 1)] = 'Memorial Day';
    if (y >= 2022) h[observed(y, 6, 19)] = 'Juneteenth National Independence Day';
    h[observed(y, 7, 4)] = 'Independence Day';
    h[nthWeekday(y, 9, 1, 1)] = 'Labor Day';
    h[nthWeekday(y, 11, 4, 4)] = 'Thanksgiving Day';
    h[observed(y, 12, 25)] = 'Christmas Day';
    Object.keys(XNYS_SPECIAL).forEach(function (k) { if (+k.slice(0, 4) === y) h[k] = XNYS_SPECIAL[k]; });
    return (holidayMemo[y] = h);
  }
  function xnysHoliday(date) { return xnysHolidays(+date.slice(0, 4))[date] || null; }
  function xnysEarlyClose(date) {
    var y = +date.slice(0, 4), m = +date.slice(5, 7), d = +date.slice(8, 10), w = dow(y, m, d);
    if (w === 0 || w === 6 || xnysHoliday(date)) return null;
    if ((m === 7 && d === 3 && w >= 1 && w <= 4) || (m === 12 && d === 24 && w >= 1 && w <= 4)) return '13:00';
    var tg = nthWeekday(y, 11, 4, 4); if (date === ymd(+tg.slice(0, 4), 11, +tg.slice(8, 10) + 1)) return '13:00';
    return null;
  }
  function xnysVerified(date) { return date >= XNYS_VERIFIED.from && date <= XNYS_VERIFIED.to; }
  // Why the exchange is closed on a date (null when it is a trading day).
  function xnysClosedReason(y, m, d) { var w = dow(y, m, d); if (w === 0 || w === 6) return 'weekend'; return xnysHoliday(ymd(y, m, d)); }
  function nySession(y, m, d) {
    var date = ymd(y, m, d); if (xnysClosedReason(y, m, d)) return null;
    var ec = xnysEarlyClose(date);
    return { date: date, open: zonedWallTimeToUtc(y, m, d, 9, 30, 0, NY).ms, close: zonedWallTimeToUtc(y, m, d, ec ? 13 : 16, 0, 0, NY).ms, earlyClose: ec, verified: xnysVerified(date) };
  }
  // First and last trading sessions of the Monday-Sunday week containing the New York date y-m-d.
  function weekSessions(y, m, d) {
    var back = (dow(y, m, d) + 6) % 7, out = [];
    for (var k = 0; k < 7; k++) { var t = new Date(Date.UTC(y, m - 1, d - back + k)), s = nySession(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); if (s) out.push(s); }
    return out;
  }
  // Trading sessions of a New York calendar month (first session opens the monthly bar, last session closes it).
  function monthSessions(y, m) {
    var out = [];
    for (var d = 1; d <= daysInMonth(y, m); d++) { var s = nySession(y, m, d); if (s) out.push(s); }
    return out;
  }
  var CALENDARS = {
    '24x7': {
      id: '24x7', name: '24/7 (UTC days)', note: 'Continuous market; every slot is expected.',
      // Slot opens for the UTC day that contains dayMs.
      slots: function (dayMs, tf) {
        var d0 = Date.UTC(new Date(dayMs).getUTCFullYear(), new Date(dayMs).getUTCMonth(), new Date(dayMs).getUTCDate());
        if (tf === '1d') return [d0];
        if (tf === '1w') return new Date(d0).getUTCDay() === 1 ? [d0] : [];
        if (tf === '1M') return new Date(d0).getUTCDate() === 1 ? [d0] : [];
        var out = []; for (var t = d0; t < d0 + 864e5; t += TF[tf]) out.push(t); return out;
      },
      bucket: function (ms, tf) { return bucketStart(ms, tf); },
      bucketEnd: function (start, tf) { return addTf(start, tf); },
      dayOpen: function (y, m, d) { return { ms: Date.UTC(y, m - 1, d) }; },
      verified: function () { return true; }
    },
    xnys: {
      id: 'xnys', name: 'NYSE regular session (New York time)',
      note: 'Mon-Fri 09:30-16:00 New York with NYSE holidays and 13:00 early closes (verified ' + XNYS_VERIFIED.from.slice(0, 4) + '-' + XNYS_VERIFIED.to.slice(0, 4) + ' against the official NYSE calendar and an independent calendar library).',
      verifiedRange: XNYS_VERIFIED, holiday: xnysHoliday, earlyClose: xnysEarlyClose, status: xnysCalendarStatus,
      verified: function (ms) { var nd = nyDate(ms); return xnysVerified(ymd(nd.y, nd.m, nd.d)); },
      session: function (ms) { var nd = nyDate(ms); return nySession(nd.y, nd.m, nd.d); },
      slots: function (dayMs, tf) {
        var nd = nyDate(dayMs + 12 * 36e5); // the New York calendar date around this UTC day
        var s = nySession(nd.y, nd.m, nd.d); if (!s) return [];
        if (tf === '1d') return [s.open];
        if (tf === '1w') { var w = weekSessions(nd.y, nd.m, nd.d); return w.length && w[0].date === s.date ? [s.open] : []; }
        if (tf === '1M') { var mo = monthSessions(nd.y, nd.m); return mo.length && mo[0].date === s.date ? [s.open] : []; }
        var out = []; for (var t = s.open; t < s.close; t += TF[tf]) out.push(t); return out;
      },
      // Bucket open for a timestamp, or null when the exchange is closed at that moment (weekend, holiday, outside the session).
      bucket: function (ms, tf) {
        var nd = nyDate(ms);
        if (tf === '1w') { var w = weekSessions(nd.y, nd.m, nd.d); return w.length ? w[0].open : null; }
        if (tf === '1M') { var mo = monthSessions(nd.y, nd.m); return mo.length ? mo[0].open : null; }
        var s = nySession(nd.y, nd.m, nd.d); if (!s) return null;
        if (tf === '1d') return ms >= s.open && ms < s.close ? s.open : null;
        if (ms < s.open || ms >= s.close) return null;
        return s.open + Math.floor((ms - s.open) / TF[tf]) * TF[tf];
      },
      bucketEnd: function (start, tf) {
        var nd = nyDate(start);
        if (tf === '1w') { var w = weekSessions(nd.y, nd.m, nd.d); return w[w.length - 1].close; }
        if (tf === '1M') { var mo = monthSessions(nd.y, nd.m); return mo[mo.length - 1].close; }
        var s = nySession(nd.y, nd.m, nd.d);
        if (tf === '1d') return s.close;
        return Math.min(start + TF[tf], s.close);
      },
      dayOpen: function (y, m, d) {
        var date = ymd(y, m, d), why = xnysClosedReason(y, m, d);
        if (!xnysVerified(date)) return { error: date + ' is outside the verified NYSE calendar range (' + XNYS_VERIFIED.from + ' to ' + XNYS_VERIFIED.to + ')' };
        if (why) return { error: 'NYSE closed on ' + date + ' (' + why + ')' };
        return { ms: nySession(y, m, d).open };
      }
    }
  };
  // Sessions exactly as a data provider returned them, for exchanges without a verified calendar here. No slot is expected, so gaps
  // and coverage are NOT assessed (reported as such), consecutive bars are treated as adjacent, and nothing is aggregated.
  CALENDARS.provider = {
    id: 'provider', name: 'Exchange sessions as returned by the provider (calendar not verified)',
    note: 'No verified exchange calendar: holidays, session hours and missing bars cannot be checked.',
    slots: function () { return []; }, bucket: function (ms) { return ms; },
    bucketEnd: function (start, tf) { return addTf(start, tf); },
    dayOpen: function (y, m, d) { return { ms: Date.UTC(y, m - 1, d) }; },
    verified: function () { return false; }, expected: function () { return null; }
  };
  CALENDARS.session = CALENDARS.xnys; // legacy option name used by earlier imports
  function cal(id) { var c = CALENDARS[id || '24x7']; if (!c) throw new Error('unknown calendar ' + id); return c; }
  // Exact constituent slot opens of a higher-timeframe bucket [start, end) on a calendar.
  function constituentSlots(c, start, toTf, fromTf) {
    var end = c.bucketEnd(start, toTf), out = [], seen = {};
    for (var day = start - 864e5; day <= end + 864e5; day += 864e5) c.slots(day, fromTf).forEach(function (t) { if (t >= start && t < end && !seen[t]) { seen[t] = true; out.push(t); } });
    return out.sort(function (a, b) { return a - b; });
  }
  CALENDARS['24x7'].expected = function (start, tf, fromTf) { return constituentSlots(this, start, tf, fromTf).length; };
  CALENDARS.xnys.expected = CALENDARS['24x7'].expected;

  /* Expected slots and coverage of a bar series between fromMs and toMs (bar opens in [from, to)). */
  function expectedSlots(tf, calendarId, fromMs, toMs, cap) {
    var c = cal(calendarId), out = [], seen = {};
    for (var day = Date.UTC(new Date(fromMs).getUTCFullYear(), new Date(fromMs).getUTCMonth(), new Date(fromMs).getUTCDate()) - 864e5; day <= toMs + 864e5; day += 864e5) {
      c.slots(day, tf).forEach(function (t) { if (t >= fromMs && t < toMs && !seen[t]) { seen[t] = true; out.push(t); } });
      if (cap && out.length > cap) break;
    }
    return out.sort(function (a, b) { return a - b; });
  }
  // The next calendar slot open after a bar's open (for contiguity checks), or null if none within 14 days.
  function nextSlotMs(openMs, tf, calendarId) {
    if ((calendarId || '24x7') === '24x7') return addTf(openMs, tf);
    var c = cal(calendarId);
    for (var day = openMs; day < openMs + 15 * 864e5; day += 864e5) {
      var nx = c.slots(day, tf).filter(function (t) { return t > openMs; });
      if (nx.length) return Math.min.apply(null, nx);
    }
    return null;
  }
  function isNextSlot(prev, next, calendarId) {
    var cid = calendarId || prev.calendar;
    if (cid === 'provider') return Date.parse(next.openTimeUtc) > Date.parse(prev.openTimeUtc); // gaps cannot be assessed without a calendar
    return Date.parse(next.openTimeUtc) === nextSlotMs(Date.parse(prev.openTimeUtc), prev.timeframe, cid);
  }
  // Log returns only between adjacent calendar slots: a return never spans a missing period.
  function contiguousReturns(bars, calendarId) {
    var out = [];
    for (var i = 1; i < bars.length; i++) if (isNextSlot(bars[i - 1], bars[i], calendarId)) out.push({ fromOpenUtc: bars[i - 1].openTimeUtc, toOpenUtc: bars[i].openTimeUtc, r: Math.log(bars[i].close / bars[i - 1].close) });
    return out;
  }
  function coverage(bars, tf, calendarId, fromMs, toMs) {
    if (calendarId === 'provider') return { calendar: 'provider', expected: null, present: bars.length, coverage: null, missing: [], missingCount: null, assessed: false, note: CALENDARS.provider.note };
    var exp = expectedSlots(tf, calendarId, fromMs, toMs, 500000), have = {};
    bars.forEach(function (b) { have[Date.parse(b.openTimeUtc)] = true; });
    var missing = exp.filter(function (t) { return !have[t]; });
    return { calendar: calendarId || '24x7', expected: exp.length, present: exp.length - missing.length, coverage: exp.length ? (exp.length - missing.length) / exp.length : null,
      missing: missing.slice(0, 50).map(function (t) { return C.toIso(t); }), missingCount: missing.length,
      note: cal(calendarId).note };
  }

  var LIMITS = { maxVersionsPerBar: 10 };
  function makeBar(meta, openMs, o, h, l, c, v, nowMs) {
    var calendar = meta.calendar && CALENDARS[meta.calendar] ? (meta.calendar === 'session' ? 'xnys' : meta.calendar) : '24x7';
    var closeMs = calendar === '24x7' ? addTf(openMs, meta.timeframe) : cal(calendar).bucketEnd(openMs, meta.timeframe);
    var closed = nowMs == null ? true : closeMs <= nowMs;
    var bar = {
      schemaVersion: C.SCHEMA_VERSION, instrumentId: meta.instrumentId, venue: meta.venue, timeframe: meta.timeframe,
      openTimeUtc: C.toIso(openMs), closeTimeUtc: C.toIso(closeMs),
      // Availability is only known when the source states it (meta.availableAtUtc) or the caller explicitly declares that bars are
      // published at their close (meta.availableAtClose, e.g. synthetic fixtures). Otherwise it stays unknown (null).
      availableAtUtc: closed ? (meta.availableAtUtc || (meta.availableAtClose ? C.toIso(closeMs) : null)) : null,
      open: o, high: h, low: l, close: c, volume: v, currency: meta.currency, adjustment: meta.adjustment || 'not-applicable',
      status: closed ? 'closed' : 'provisional', sourceId: meta.sourceId, versionId: 'v1'
    };
    if (calendar !== '24x7') bar.calendar = calendar;
    // Observation times: when this application actually received these values. firstObservedAtUtc never changes afterwards;
    // lastObservedAtUtc moves with each refresh that returns the same values. observedAtUtc is kept for older readers.
    if (meta.observedAtUtc) { bar.firstObservedAtUtc = meta.observedAtUtc; bar.lastObservedAtUtc = meta.observedAtUtc; bar.observedAtUtc = meta.observedAtUtc; }
    return bar;
  }
  function firstObs(b) { return b.firstObservedAtUtc || b.observedAtUtc || null; }
  function sameValues(a, b) { return a.open === b.open && a.high === b.high && a.low === b.low && a.close === b.close && a.volume === b.volume; }
  function versionOf(b) { var f = firstObs(b); return { versionId: b.versionId || 'v1', open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, firstObservedAtUtc: f, lastObservedAtUtc: b.lastObservedAtUtc || f }; }

  /* Normalize a list of bars: validate, sort, remove exact duplicates, flag conflicting duplicates, detect gaps against the calendar.
   * opts.calendar: '24x7' (every slot expected) or 'xnys' (NYSE sessions expected). */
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
      if (sameValues(prev, b)) duplicates++;
      else { conflicts.push({ openTimeUtc: key, kept: 'none', reason: 'conflicting duplicate bars' }); byOpen[key] = 'CONFLICT'; }
    });
    var bars = Object.keys(byOpen).filter(function (k) { return byOpen[k] !== 'CONFLICT'; }).map(function (k) { return byOpen[k]; })
      .sort(function (a, b) { return Date.parse(a.openTimeUtc) - Date.parse(b.openTimeUtc); });
    var gaps = [], missingTotal = 0;
    for (var i = 1; i < bars.length; i++) {
      var tf = bars[i].timeframe, prevOpen = Date.parse(bars[i - 1].openTimeUtc), cur = Date.parse(bars[i].openTimeUtc);
      var missing = calendarId === '24x7' ? (tf === '1M' ? monthsBetween(prevOpen, cur) - 1 : Math.round((cur - prevOpen) / TF[tf]) - 1) : expectedSlots(tf, calendarId, prevOpen + 1, cur, 100000).length;
      if (missing > 0) {
        missingTotal += missing;
        var verified = calendarId === '24x7' || (cal(calendarId).verified(prevOpen) && cal(calendarId).verified(cur));
        gaps.push({ afterUtc: bars[i - 1].openTimeUtc, beforeUtc: bars[i].openTimeUtc, missingBars: missing, kind: verified ? 'missing' : 'missing-or-holiday (calendar not verified for these dates)', calendar: calendarId });
      }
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
   * - Intraday rows must open on a calendar slot: UTC hours for 24/7; NYSE session slots (09:30, 10:30, ...) for 'xnys'.
   *   Weekend, holiday and out-of-session rows are refused on 'xnys'.
   * - Daily and weekly rows given as a date only (YYYY-MM-DD) are exchange session dates: no timezone is needed or applied.
   * - An optional available_at column (ISO with Z or offset) states when each bar was published; otherwise availability is unknown.
   * - On 'xnys', rows outside the verified calendar range are refused. */
  function parseCsv(text, meta, opts) {
    opts = opts || {};
    var calendarId = meta.calendar === 'session' ? 'xnys' : (meta.calendar || '24x7'), c = cal(calendarId);
    // An imported file never tells us when each bar became available unless it has an available_at column.
    meta = Object.assign({}, meta, { calendar: calendarId, availableAtClose: false, availableAtUtc: undefined });
    var maxRows = opts.maxRows || 200000;
    var lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
    if (lines.length < 2) return { ok: false, errors: ['file has no data rows'], bars: [] };
    if (lines.length - 1 > maxRows) return { ok: false, errors: ['too many rows (' + (lines.length - 1) + ' > ' + maxRows + ')'], bars: [] };
    var head = splitCsvLine(lines[0]).map(function (h) { return h.toLowerCase(); });
    function col(names) { for (var i = 0; i < head.length; i++) if (names.indexOf(head[i]) >= 0) return i; return -1; }
    var ix = { t: col(['time', 'timestamp', 'date', 'datetime', 'open_time', 'opentime']), o: col(['open', 'o']), h: col(['high', 'h']),
      l: col(['low', 'l']), c: col(['close', 'c', 'adj close']), v: col(['volume', 'vol', 'v']), a: col(['available_at', 'available_at_utc', 'availableat', 'published_at']) };
    var missingCols = ['t', 'o', 'h', 'l', 'c'].filter(function (k) { return ix[k] < 0; });
    if (missingCols.length) return { ok: false, errors: ['missing columns: ' + missingCols.join(', ') + ' (need time, open, high, low, close)'], bars: [] };
    var errors = [], bars = [], ambiguous = 0, daily = meta.timeframe === '1d' || meta.timeframe === '1w';
    for (var r = 1; r < lines.length; r++) {
      var cells = splitCsvLine(lines[r]), openMs = null;
      var dOnly = daily ? parseDateOnly(cells[ix.t]) : null;
      if (dOnly && dOnly.error) { errors.push('row ' + (r + 1) + ': ' + dOnly.error); continue; }
      if (dOnly) {
        // A date-only daily row is the trading session of that date on the calendar (no timezone conversion).
        var dayOpen = c.dayOpen(dOnly.y, dOnly.m, dOnly.d);
        if (dayOpen.error) { errors.push('row ' + (r + 1) + ': ' + dayOpen.error); continue; }
        openMs = c.bucket(dayOpen.ms, meta.timeframe);
      } else {
        var ts = parseTimestamp(cells[ix.t], meta.timeZone);
        if (ts.ms == null) { errors.push('row ' + (r + 1) + ': ' + ts.error); continue; }
        if (ts.ambiguous) ambiguous++;
        if (calendarId === 'xnys') {
          var nd = nyDate(ts.ms), date = ymd(nd.y, nd.m, nd.d);
          if (!xnysVerified(date)) { errors.push('row ' + (r + 1) + ': ' + date + ' is outside the verified NYSE calendar range (' + XNYS_VERIFIED.from + ' to ' + XNYS_VERIFIED.to + ')'); continue; }
          var why = xnysClosedReason(nd.y, nd.m, nd.d);
          if (why) { errors.push('row ' + (r + 1) + ': NYSE closed on ' + date + ' (' + why + ')'); continue; }
        }
        openMs = c.bucket(ts.ms, meta.timeframe);
        if (openMs === null) { errors.push('row ' + (r + 1) + ': time is outside the ' + c.name + (calendarId === 'xnys' ? ' session (09:30-16:00 New York, 13:00 on early-close days)' : '')); continue; }
        if (!daily && openMs !== ts.ms) { errors.push('row ' + (r + 1) + ': timestamp not aligned to a ' + meta.timeframe + ' bar open for the ' + c.name + ' calendar'); continue; }
      }
      var num = function (k) { var s2 = cells[ix[k]]; return s2 === '' || s2 == null ? NaN : Number(s2); };
      var o = num('o'), h = num('h'), l = num('l'), cl = num('c');
      var v = ix.v < 0 || cells[ix.v] === '' || cells[ix.v] == null ? null : Number(cells[ix.v]);
      if ([o, h, l, cl].some(function (x) { return !isFinite(x); })) { errors.push('row ' + (r + 1) + ': price is not a number'); continue; }
      if (v !== null && !isFinite(v)) { errors.push('row ' + (r + 1) + ': volume is not a number'); continue; }
      var rowMeta = Object.assign({}, meta, { observedAtUtc: opts.observedAtUtc || meta.observedAtUtc });
      if (ix.a >= 0 && cells[ix.a]) {
        var av = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(cells[ix.a]) ? parseTimestamp(cells[ix.a]) : { ms: null, error: 'available_at must include Z or a UTC offset' };
        if (av.ms == null) { errors.push('row ' + (r + 1) + ': available_at: ' + av.error); continue; }
        rowMeta.availableAtUtc = C.toIso(av.ms);
      }
      var bar = makeBar(rowMeta, openMs, o, h, l, cl, v, opts.nowMs);
      var val = C.validateMarketBar(bar);
      if (!val.ok) { errors.push('row ' + (r + 1) + ': ' + val.errors.join('; ')); continue; }
      bars.push(bar);
      if (errors.length > 50) break;
    }
    if (errors.length) return { ok: false, errors: errors, bars: [] };
    var n = normalize(bars, { calendar: calendarId });
    if (n.conflicts.length) return { ok: false, errors: n.conflicts.map(function (c2) { return 'conflicting duplicate rows at ' + c2.openTimeUtc; }), bars: [] };
    return { ok: true, errors: [], bars: n.bars, duplicatesSkipped: n.duplicates, gaps: n.gaps, coverage: n.coverage, ambiguousTimes: ambiguous, calendar: calendarId,
      availabilityColumn: ix.a >= 0 };
  }

  /* Aggregate lower-timeframe bars into a higher timeframe as known at asOfMs, on a calendar.
   * status   'closed'  : the bucket's end time has passed (end <= asOf); otherwise 'provisional'.
   * complete true     : every expected constituent slot is present exactly once, every constituent is closed and complete,
   *                     and no constituent lies off the calendar's slots. Duplicates never stand in for a missing slot.
   * Values come from the on-slot constituents only. availableAtUtc is the latest stated constituent availability (null if any is
   * unknown); firstObservedAtUtc is the latest constituent first observation (absent if any is unknown). */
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
      var end = c.bucketEnd(k, toTf), slots = constituentSlots(c, k, toTf, fromTf), slotSet = {}, seen = {}, dup = 0, unexpected = 0, g = [];
      slots.forEach(function (t) { slotSet[t] = true; });
      groups[k].slice().sort(function (a, b) { return Date.parse(a.openTimeUtc) - Date.parse(b.openTimeUtc); }).forEach(function (b) {
        var t = Date.parse(b.openTimeUtc);
        if (!slotSet[t]) { unexpected++; return; }
        if (seen[t]) { dup++; return; }
        seen[t] = true; g.push(b);
      });
      if (!g.length) return null;
      var missing = slots.filter(function (t) { return !seen[t]; });
      var incomplete = g.filter(function (b) { return b.complete === false; }).length;
      var vol = g.some(function (b) { return b.volume === null; }) ? null : g.reduce(function (s, b) { return s + b.volume; }, 0);
      var closed = asOfMs == null ? true : end <= asOfMs;
      var bar = {
        schemaVersion: C.SCHEMA_VERSION, instrumentId: g[0].instrumentId, venue: g[0].venue, timeframe: toTf,
        openTimeUtc: C.toIso(k), closeTimeUtc: C.toIso(end), availableAtUtc: null,
        open: g[0].open, high: Math.max.apply(null, g.map(function (b) { return b.high; })), low: Math.min.apply(null, g.map(function (b) { return b.low; })),
        close: g[g.length - 1].close, volume: vol, currency: g[0].currency, adjustment: g[0].adjustment, status: closed ? 'closed' : 'provisional', sourceId: g[0].sourceId,
        constituents: g.length, expected: slots.length, complete: closed && missing.length === 0 && dup === 0 && unexpected === 0 && incomplete === 0, calendar: calendarId
      };
      if (missing.length) bar.missingConstituents = missing.slice(0, 50).map(function (t) { return C.toIso(t); });
      if (dup) bar.duplicateConstituents = dup;
      if (unexpected) bar.unexpectedConstituents = unexpected;
      if (incomplete) bar.incompleteConstituents = incomplete;
      bar.quality = bar.complete ? 'ok' : 'partial';
      // Provider extras (quote-asset volume, trade counts, taker-buy volumes) are sums, so they aggregate exactly when every
      // constituent has them; otherwise they are left out rather than understated.
      if (g.every(function (b) { return b.ext; })) bar.ext = ['quoteVolume', 'trades', 'takerBuyBaseVolume', 'takerBuyQuoteVolume'].reduce(function (o, k) { o[k] = g.every(function (b) { return isFinite(b.ext[k]); }) ? g.reduce(function (s, b) { return s + b.ext[k]; }, 0) : null; return o; }, {});
      var ids = g.map(function (b) { return b.versionId || 'v1'; });
      bar.versionId = ids.every(function (x) { return x === 'v1'; }) ? 'v1' : 'agg-' + C.sha256Hex(ids.join(',')).slice(0, 12);
      if (g.some(function (b) { return b.availabilityAssumed; })) { bar.availabilityAssumed = true; bar.assumedAvailableAtUtc = bar.closeTimeUtc; }
      // Revised constituents: the aggregate gets its own versions, one per moment a constituent revision was first observed, so
      // a point-in-time reader (resolveAsOf, backtests) sees exactly the aggregate that was computable then.
      if (g.some(function (b) { return b.versions && b.versions.length > 1; })) {
        var times = [], drops = [];
        g.forEach(function (b) { (b.versions || []).slice(1).forEach(function (v) { if (times.indexOf(v.firstObservedAtUtc) < 0) times.push(v.firstObservedAtUtc); }); (b.droppedVersions || []).forEach(function (d) { drops.push({ fromUtc: d.fromUtc, toUtc: d.toUtc, versions: d.versions }); }); });
        times.sort();
        var at = function (b, t) { var vs = b.versions && b.versions.length ? b.versions : [versionOf(b)], pick = vs[0]; if (t) vs.forEach(function (v, j) { if (j && v.firstObservedAtUtc <= t) pick = v; }); return pick; };
        var aggV = function (t, id) { var vals = g.map(function (b) { return at(b, t); }); return { versionId: id, open: vals[0].open, high: Math.max.apply(null, vals.map(function (x) { return x.high; })), low: Math.min.apply(null, vals.map(function (x) { return x.low; })), close: vals[vals.length - 1].close,
          volume: vals.some(function (x) { return x.volume === null; }) ? null : vals.reduce(function (s2, x) { return s2 + x.volume; }, 0), firstObservedAtUtc: t, lastObservedAtUtc: t }; };
        bar.versions = [aggV(null, 'v1')].concat(times.map(function (t, k) { return aggV(t, 'v' + (k + 2)); }));
        bar.versionId = bar.versions[bar.versions.length - 1].versionId; bar.revised = true;
        if (drops.length) bar.droppedVersions = drops;
      }
      if (closed) {
        var av = g.map(function (b) { return b.availableAtUtc; }); bar.availableAtUtc = av.indexOf(null) >= 0 || av.indexOf(undefined) >= 0 ? null : av.sort().pop();
        var fo = g.map(firstObs); if (fo.indexOf(null) < 0) { bar.firstObservedAtUtc = bar.observedAtUtc = fo.sort().pop(); bar.lastObservedAtUtc = g.map(function (b) { return b.lastObservedAtUtc || firstObs(b); }).sort().pop(); }
        if (bar.versions) { bar.versions[0].firstObservedAtUtc = bar.firstObservedAtUtc || null; bar.versions[0].lastObservedAtUtc = bar.firstObservedAtUtc || null; }
      }
      return bar;
    }).filter(Boolean);
  }

  /* Point-in-time resolver: the version of a CLOSED bar known at asOfMs, or null when nothing is known then.
   * - The original version (v1) is known from its stated availability (availableAtUtc, from the source) or, failing that, from when
   *   this application first observed it. In 'assumed' mode an unknown availability is assumed to be the bar's close (flagged).
   * - A revision is known only from the moment it was first observed; it is never back-dated, in either mode.
   * - If a retention budget dropped the version that was current at asOf, the answer is unknown (null), never a neighbour. */
  function resolveAsOf(b, asOfMs, mode) {
    mode = mode || 'strict';
    if (!b || b.status !== 'closed' || Date.parse(b.closeTimeUtc) > asOfMs) return null;
    var versions = b.versions && b.versions.length ? b.versions : [versionOf(b)], v1 = versions[0];
    var stated = b.availableAtUtc != null ? b.availableAtUtc : null, known = stated || v1.firstObservedAtUtc, assumed = false;
    if (!(known != null && Date.parse(known) <= asOfMs)) {
      if (stated != null || mode !== 'assumed') return null; // stated later than asOf, or unknown in strict mode
      assumed = true;
    }
    if ((b.droppedVersions || []).some(function (d) { return asOfMs >= Date.parse(d.fromUtc) && asOfMs < Date.parse(d.toUtc); })) return null;
    var pick = v1;
    for (var i = 1; i < versions.length; i++) if (versions[i].firstObservedAtUtc && Date.parse(versions[i].firstObservedAtUtc) <= asOfMs) pick = versions[i];
    var out = Object.assign({}, b, { open: pick.open, high: pick.high, low: pick.low, close: pick.close, volume: pick.volume, versionId: pick.versionId });
    delete out.versions; delete out.droppedVersions; delete out.revisionCount; delete out.revised;
    if (pick !== v1) out.revised = true; // a revision observed by asOf is part of what was known then
    var f = pick === v1 ? (v1.firstObservedAtUtc || null) : pick.firstObservedAtUtc;
    if (f && Date.parse(f) <= asOfMs) { out.firstObservedAtUtc = out.observedAtUtc = f; var lo = pick.lastObservedAtUtc; out.lastObservedAtUtc = lo && Date.parse(lo) <= asOfMs ? lo : f; }
    else { delete out.firstObservedAtUtc; delete out.lastObservedAtUtc; delete out.observedAtUtc; }
    if (assumed) { out.availabilityAssumed = true; out.assumedAvailableAtUtc = b.closeTimeUtc; }
    return out;
  }

  /* Bars usable as evidence at asOf, each resolved to the version known then (resolveAsOf).
   * mode 'strict' (default): availability must be known (stated, or observed by this application) and <= asOf.
   * mode 'assumed'         : bars with unknown availability are included as copies flagged availabilityAssumed (close time).
   * opts.requireComplete   : also exclude aggregated bars that are closed but incomplete. */
  function closedAsOf(bars, asOfMs, opts) {
    opts = opts || {};
    var mode = opts.mode || 'strict';
    if (mode !== 'strict' && mode !== 'assumed') throw new Error('closedAsOf mode must be "strict" or "assumed"');
    var out = [];
    (bars || []).forEach(function (b) {
      if (opts.requireComplete && b.complete === false) return;
      var r = resolveAsOf(b, asOfMs, mode); if (r) out.push(r);
    });
    return out;
  }

  /* Merge a provider refresh into existing bars. Recomputes gaps and coverage and keeps observation and version history:
   * - an unchanged closed bar keeps its firstObservedAtUtc; only lastObservedAtUtc moves;
   * - a bar first seen forming is known as closed from the first refresh that returns it closed;
   * - a closed bar that comes back with different values gets a new version (old versions kept, never overwritten);
   * - at most opts.maxVersions versions are kept per bar: the original and the latest ones; dropped versions are recorded as an
   *   interval whose vintage is unknown. */
  function mergeRefresh(oldBars, freshBars, opts) {
    opts = opts || {};
    var map = {}, revisions = [], now = opts.nowMs || Date.now(), maxV = opts.maxVersions || LIMITS.maxVersionsPerBar;
    if (!(Number.isInteger(maxV) && maxV >= 2)) throw new Error('maxVersions must be a whole number >= 2');
    (oldBars || []).forEach(function (b) { map[b.openTimeUtc] = b; });
    (freshBars || []).forEach(function (b) {
      var prev = map[b.openTimeUtc];
      if (!prev || prev.status !== 'closed') { map[b.openTimeUtc] = b; return; }
      if (b.status !== 'closed') return; // a closed bar is never replaced by a forming one
      var cur = prev.versions && prev.versions.length ? prev.versions[prev.versions.length - 1] : versionOf(prev), last = b.lastObservedAtUtc || firstObs(b);
      if (sameValues(cur, b)) {
        var keep = Object.assign({}, prev);
        if (last && (!prev.lastObservedAtUtc || last > prev.lastObservedAtUtc)) keep.lastObservedAtUtc = last;
        if (prev.versions) { keep.versions = prev.versions.slice(); var lv = Object.assign({}, keep.versions[keep.versions.length - 1]); if (last && (!lv.lastObservedAtUtc || last > lv.lastObservedAtUtc)) lv.lastObservedAtUtc = last; keep.versions[keep.versions.length - 1] = lv; }
        map[b.openTimeUtc] = keep; return;
      }
      var versions = (prev.versions && prev.versions.length ? prev.versions : [versionOf(prev)]).slice();
      var maxN = versions.reduce(function (m, v) { var n = +String(v.versionId).replace(/\D/g, ''); return n > m ? n : m; }, 1); // the latest version is always kept, so numbering never repeats
      var nv = { versionId: 'v' + (maxN + 1), open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, firstObservedAtUtc: firstObs(b) || C.toIso(now), lastObservedAtUtc: last || C.toIso(now) };
      versions.push(nv);
      var dropped = (prev.droppedVersions || []).slice();
      while (versions.length > maxV) {
        var gone = versions.splice(1, 1)[0], nextFirst = versions[1].firstObservedAtUtc, lastDrop = dropped[dropped.length - 1];
        if (lastDrop && lastDrop.toUtc === gone.firstObservedAtUtc) { lastDrop.toUtc = nextFirst; lastDrop.versions++; }
        else dropped.push({ fromUtc: gone.firstObservedAtUtc, toUtc: nextFirst, versions: 1 });
      }
      revisions.push({ openTimeUtc: b.openTimeUtc, detectedAtUtc: nv.firstObservedAtUtc, versionId: nv.versionId,
        previous: { open: cur.open, high: cur.high, low: cur.low, close: cur.close, volume: cur.volume },
        current: { open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume } });
      var merged = Object.assign({}, prev, { open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, versionId: nv.versionId,
        lastObservedAtUtc: nv.lastObservedAtUtc, versions: versions, revised: true, revisionCount: (prev.revisionCount || 0) + 1 });
      if (dropped.length) merged.droppedVersions = dropped;
      map[b.openTimeUtc] = merged;
    });
    var n = normalize(Object.keys(map).map(function (k) { return map[k]; }), { calendar: opts.calendar });
    return { bars: n.bars, gaps: n.gaps, coverage: n.coverage, invalid: n.invalid, conflicts: n.conflicts, revisions: revisions };
  }

  /* Normalized market series for later research engines (deep learning, generative explanation). One row per expected slot:
   * real bars carry OHLCV, provider extras (quote-asset volume, trade count, taker-buy volumes) and their observation and availability
   * times; slots the calendar expects but the source did not deliver are explicit rows with missing = true and null values (never
   * filled, interpolated or invented). Forming candles are flagged provisional. Spot only: futures and derivatives are never mixed in. */
  var SERIES_SCHEMA = 'tis-market-series-1.0';
  function normalizedSeries(bars, opts) {
    opts = opts || {};
    var list = (bars || []).slice().sort(function (a, b) { return Date.parse(a.openTimeUtc) - Date.parse(b.openTimeUtc); });
    if (!list.length) return { schema: SERIES_SCHEMA, instrument: null, rows: [], counts: { bars: 0, missing: 0, provisional: 0 } };
    var f = list[0], tf = f.timeframe, calendarId = opts.calendar || f.calendar || '24x7', rows = [], missing = 0, provisional = 0;
    var expected = calendarId === 'provider' ? null : expectedSlots(tf, calendarId, Date.parse(f.openTimeUtc), Date.parse(list[list.length - 1].openTimeUtc) + 1, 500000);
    var byOpen = {}; list.forEach(function (b) { byOpen[Date.parse(b.openTimeUtc)] = b; });
    function row(b) {
      var x = b.ext || {};
      if (b.status !== 'closed') provisional++;
      return { openTimeUtc: b.openTimeUtc, closeTimeUtc: b.closeTimeUtc, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume,
        quoteVolume: x.quoteVolume != null ? x.quoteVolume : null, trades: x.trades != null ? x.trades : null, takerBuyBaseVolume: x.takerBuyBaseVolume != null ? x.takerBuyBaseVolume : null,
        takerBuyQuoteVolume: x.takerBuyQuoteVolume != null ? x.takerBuyQuoteVolume : null, status: b.status, complete: b.complete !== false, missing: false,
        availableAtUtc: b.availableAtUtc || null, firstObservedAtUtc: b.firstObservedAtUtc || b.observedAtUtc || null, lastObservedAtUtc: b.lastObservedAtUtc || null,
        versionId: b.versionId || 'v1', sourceId: b.sourceId };
    }
    if (expected) {
      var seen = {};
      expected.forEach(function (t) { seen[t] = true; if (byOpen[t]) rows.push(row(byOpen[t])); else { missing++; rows.push({ openTimeUtc: C.toIso(t), closeTimeUtc: C.toIso(cal(calendarId).bucketEnd(t, tf)), open: null, high: null, low: null, close: null, volume: null,
        quoteVolume: null, trades: null, takerBuyBaseVolume: null, takerBuyQuoteVolume: null, status: 'missing', complete: false, missing: true, availableAtUtc: null, firstObservedAtUtc: null, lastObservedAtUtc: null, versionId: null, sourceId: null }); } });
      list.forEach(function (b) { if (!seen[Date.parse(b.openTimeUtc)]) rows.push(row(b)); }); // off-slot bars are kept, never dropped silently
      rows.sort(function (a, b) { return Date.parse(a.openTimeUtc) - Date.parse(b.openTimeUtc); });
    } else rows = list.map(row);
    return { schema: SERIES_SCHEMA, market: 'spot',
      instrument: { instrumentId: f.instrumentId, venue: f.venue, quoteAsset: f.currency, timeframe: tf, calendar: calendarId, adjustment: f.adjustment, sourceIds: list.map(function (b) { return b.sourceId; }).filter(function (v, i, a) { return a.indexOf(v) === i; }) },
      gapsAssessed: !!expected, rows: rows, counts: { bars: list.length, missing: missing, provisional: provisional }, generatedAtUtc: new Date().toISOString() };
  }

  return { SERIES_SCHEMA: SERIES_SCHEMA, normalizedSeries: normalizedSeries, LIMITS: LIMITS, zonedWallTimeToUtc: zonedWallTimeToUtc, parseTimestamp: parseTimestamp, parseDateOnly: parseDateOnly, bucketStart: bucketStart, makeBar: makeBar,
    CALENDARS: CALENDARS, expectedSlots: expectedSlots, coverage: coverage, nextSlotMs: nextSlotMs, isNextSlot: isNextSlot, contiguousReturns: contiguousReturns,
    resolveAsOf: resolveAsOf, versionOf: versionOf,
    normalize: normalize, parseCsv: parseCsv, aggregate: aggregate, closedAsOf: closedAsOf, mergeRefresh: mergeRefresh, splitCsvLine: splitCsvLine };
});
