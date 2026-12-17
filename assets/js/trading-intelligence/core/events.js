/* Trading Intelligence Studio - news, economic releases, corporate events and fundamentals with point-in-time rules (v1.0.0).
 * Only feed-provided text is shown (no summarization). Event time and availability time are separate; unknown availability is
 * never treated as known. Revised economic values (vintages) are only visible from their own release time. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var dep = isNode ? { C: require('./contracts.js'), B: require('./bars.js') } : { C: root.TIS.contracts, B: root.TIS.bars };
  var api = factory(dep.C, dep.B);
  if (isNode) module.exports = api; else { root.TIS = root.TIS || {}; root.TIS.events = api; }
})(typeof self !== 'undefined' ? self : this, function (C, B) {
  'use strict';
  var VERSION = '1.1.0', KINDS = ['economic', 'corporate', 'news', 'fundamental'];
  var ASSET_CLASSES = ['equity', 'crypto', 'fx', 'commodity', 'index', 'rates', 'any'];

  function iso(ms) { return new Date(ms).toISOString().replace('.000Z', 'Z'); }

  /* CSV columns: kind, title, event_time, available_at, value, unit, vintage, series, symbols (space/; separated),
   * asset_class, source, url, text, metric, period. All-or-nothing import. */
  function parseEventsCsv(text, opts) {
    opts = opts || {};
    var lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
    if (lines.length < 2) return { ok: false, errors: ['file has no data rows'], events: [] };
    if (lines.length > 100001) return { ok: false, errors: ['too many rows (max 100,000)'], events: [] };
    var head = B.splitCsvLine(lines[0]).map(function (x) { return x.toLowerCase().replace(/\s+/g, '_'); });
    function col(n) { for (var i = 0; i < head.length; i++) if (n.indexOf(head[i]) >= 0) return i; return -1; }
    var ix = { k: col(['kind', 'type', 'category']), ti: col(['title', 'headline', 'event', 'name']), t: col(['event_time', 'event_time_utc', 'time', 'date']),
      a: col(['available_at', 'available_at_utc', 'released_at', 'published_at', 'publication_time']), v: col(['value', 'actual']), u: col(['unit', 'units']),
      vin: col(['vintage', 'revision']), s: col(['series', 'series_id']), sym: col(['symbols', 'symbol', 'instruments', 'tickers']), ac: col(['asset_class', 'assetclass']),
      src: col(['source', 'publisher', 'source_id']), url: col(['url', 'link', 'source_url']), tx: col(['text', 'summary', 'body', 'snippet']), m: col(['metric']), p: col(['period']) };
    var miss = ['k', 'ti', 't', 'src'].filter(function (k) { return ix[k] < 0; });
    if (miss.length) return { ok: false, errors: ['missing columns: ' + miss.join(', ') + ' (need kind, title, event_time, source)'], events: [] };
    var out = [], errors = [];
    for (var r = 1; r < lines.length && errors.length < 50; r++) {
      var c = B.splitCsvLine(lines[r]), g = function (k) { return ix[k] >= 0 && c[ix[k]] != null ? String(c[ix[k]]).trim() : ''; };
      var kind = g('k').toLowerCase();
      if (KINDS.indexOf(kind) < 0) { errors.push('row ' + (r + 1) + ': kind must be one of ' + KINDS.join(', ')); continue; }
      var et = B.parseTimestamp(g('t'), opts.timeZone);
      if (et.ms == null) { errors.push('row ' + (r + 1) + ': event time: ' + et.error); continue; }
      var av = null;
      if (g('a')) { var a = B.parseTimestamp(g('a'), opts.timeZone); if (a.ms == null) { errors.push('row ' + (r + 1) + ': available time: ' + a.error); continue; } av = a.ms; }
      var url = g('url');
      if (url && !/^https:\/\/[^\s<>"']+$/.test(url)) { errors.push('row ' + (r + 1) + ': link must be an https URL'); continue; }
      var title = g('ti').slice(0, 300);
      if (!title) { errors.push('row ' + (r + 1) + ': title is empty'); continue; }
      var ac = (g('ac') || 'any').toLowerCase();
      if (ASSET_CLASSES.indexOf(ac) < 0) { errors.push('row ' + (r + 1) + ': asset class must be one of ' + ASSET_CLASSES.join(', ')); continue; }
      var val = g('v') === '' ? null : Number(g('v'));
      if (val !== null && !isFinite(val)) { errors.push('row ' + (r + 1) + ': value is not a number'); continue; }
      if (av !== null && av < et.ms && kind === 'economic') { errors.push('row ' + (r + 1) + ': economic release cannot be available before its event time'); continue; }
      var ev = { kind: kind, title: title, eventTimeUtc: iso(et.ms), availableAtUtc: av === null ? null : iso(av), value: val, unit: g('u').slice(0, 20) || null,
        vintage: g('vin').slice(0, 40) || null, seriesId: g('s').slice(0, 60) || null, symbols: g('sym') ? g('sym').toUpperCase().split(/[\s;|]+/).filter(Boolean).slice(0, 50) : [],
        assetClass: ac, sourceId: g('src').slice(0, 80), sourceUrl: url || null, text: g('tx').slice(0, 2000) || null, metric: g('m').slice(0, 60) || null, period: g('p').slice(0, 20) || null };
      ev.id = 'ev_' + C.sha256Hex(C.canonicalJson([ev.kind, ev.title, ev.eventTimeUtc, ev.availableAtUtc, ev.sourceId, ev.vintage, ev.value, ev.seriesId, ev.metric])).slice(0, 16);
      out.push(ev);
    }
    if (errors.length) return { ok: false, errors: errors, events: [] };
    var d = dedupe(out);
    return { ok: true, errors: [], events: d.events, duplicatesMerged: d.merged };
  }

  /* FRED / ALFRED CSV downloads (St. Louis Fed). Users download these themselves under the FRED terms of use.
   * - ALFRED vintage download: header "observation_date,SERIES_YYYYMMDD,SERIES_YYYYMMDD,..." — each column is the series as it
   *   was published on that vintage date. A value becomes available on its vintage date; the release hour is not in the file,
   *   so the END of the vintage date in New York (23:59:59 ET) is used: conservative, never earlier than the real release.
   * - Plain FRED download: header "DATE,SERIES" or "observation_date,SERIES" — today's revised values with no vintage, so
   *   availability is UNKNOWN (null) and strict mode will not use them.
   * Only first appearances and changed values become events. '.' or empty cells are missing values. */
  function parseFredCsv(text, opts) {
    opts = opts || {};
    var lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
    if (lines.length < 2) return { ok: false, errors: ['file has no data rows'], events: [] };
    var head = B.splitCsvLine(lines[0]);
    if (!/^(observation_date|date)$/i.test(head[0])) return { ok: false, errors: ['first column must be observation_date or DATE (FRED/ALFRED download)'], events: [] };
    if (head.length < 2) return { ok: false, errors: ['no series column'], events: [] };
    var cols = head.slice(1).map(function (h) {
      var m = /^([A-Za-z0-9_]+?)_(\d{8})$/.exec(h);
      if (m) {
        var y = +m[2].slice(0, 4), mo = +m[2].slice(4, 6), d = +m[2].slice(6, 8);
        var end = B.zonedWallTimeToUtc(y, mo, d, 23, 59, 59, 'America/New_York').ms;
        return { series: m[1], vintage: m[2].slice(0, 4) + '-' + m[2].slice(4, 6) + '-' + m[2].slice(6, 8), availableAtUtc: iso(end) };
      }
      return { series: h, vintage: null, availableAtUtc: null };
    });
    var seriesId = opts.seriesId || cols[0].series, title = (opts.title || seriesId).slice(0, 200), errors = [], out = [], last = {};
    for (var r = 1; r < lines.length && errors.length < 50; r++) {
      var c = B.splitCsvLine(lines[r]), m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c[0] || '');
      if (!m2) { errors.push('row ' + (r + 1) + ': observation date must be YYYY-MM-DD'); continue; }
      var obs = iso(Date.UTC(+m2[1], +m2[2] - 1, +m2[3]));
      cols.forEach(function (col, k) {
        var raw = c[k + 1]; if (raw === undefined || raw === '' || raw === '.') return;
        var val = Number(raw); if (!isFinite(val)) { errors.push('row ' + (r + 1) + ': value "' + raw + '" is not a number'); return; }
        var key = obs; if (last[key] === val) return; last[key] = val;
        var ev = { kind: 'economic', title: title, eventTimeUtc: obs, availableAtUtc: col.availableAtUtc, value: val, unit: (opts.unit || '').slice(0, 20) || null,
          vintage: col.vintage ? 'vintage ' + col.vintage : 'current values (vintage unknown)', seriesId: seriesId, symbols: [], assetClass: 'any',
          sourceId: 'FRED/ALFRED (St. Louis Fed)', sourceUrl: 'https://alfred.stlouisfed.org/series?seid=' + encodeURIComponent(seriesId), text: null, metric: null, period: obs.slice(0, 10) };
        if (ev.availableAtUtc && Date.parse(ev.availableAtUtc) < Date.parse(ev.eventTimeUtc)) return; // a vintage cannot predate the period
        ev.id = 'ev_' + C.sha256Hex(C.canonicalJson([ev.kind, ev.seriesId, ev.eventTimeUtc, ev.availableAtUtc, ev.value, ev.vintage])).slice(0, 16);
        out.push(ev);
      });
    }
    if (errors.length) return { ok: false, errors: errors, events: [] };
    if (!out.length) return { ok: false, errors: ['no values found'], events: [] };
    return { ok: true, errors: [], events: out, vintages: cols.filter(function (x) { return x.vintage; }).length,
      note: cols.some(function (x) { return x.vintage; }) ? 'Release hour not in the file: end of the vintage date (New York) is used as availability.' : 'Plain FRED download: availability unknown; strict mode will not use these values.' };
  }

  // Duplicate = same kind, normalized title, event time and value/vintage (e.g. the same headline from two feeds). Sources are merged.
  function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function dedupe(events) {
    var map = {}, order = [], merged = 0;
    events.forEach(function (e) {
      var k = [e.kind, norm(e.title), e.eventTimeUtc, e.value, e.vintage, e.metric].join('|');
      if (!map[k]) { map[k] = Object.assign({}, e, { sources: [{ sourceId: e.sourceId, sourceUrl: e.sourceUrl, availableAtUtc: e.availableAtUtc }] }); order.push(k); return; }
      merged++;
      var m = map[k]; m.sources.push({ sourceId: e.sourceId, sourceUrl: e.sourceUrl, availableAtUtc: e.availableAtUtc });
      // Earliest known availability among duplicates; unknown never overrides a known time.
      if (e.availableAtUtc && (!m.availableAtUtc || e.availableAtUtc < m.availableAtUtc)) m.availableAtUtc = e.availableAtUtc;
    });
    return { events: order.map(function (k) { return map[k]; }), merged: merged };
  }

  /* Point-in-time view at asOf: known (availableAt <= asOf), unknown availability (shown separately, never used as known),
   * not yet available (excluded). For economic series, only the latest vintage known at asOf is kept per (series, event time). */
  function asOf(events, asOfUtc) {
    var t = Date.parse(asOfUtc), known = [], unknown = [], excluded = 0, latest = {};
    events.forEach(function (e) {
      if (e.availableAtUtc === null) { if (Date.parse(e.eventTimeUtc) <= t) unknown.push(e); else excluded++; return; }
      if (Date.parse(e.availableAtUtc) > t) { excluded++; return; }
      if (e.kind === 'economic' && e.seriesId) {
        var k = e.seriesId + '|' + e.eventTimeUtc, prev = latest[k];
        if (!prev || e.availableAtUtc > prev.availableAtUtc) latest[k] = e;
        return;
      }
      known.push(e);
    });
    Object.keys(latest).forEach(function (k) { known.push(latest[k]); });
    var supersededCount = events.filter(function (e) { return e.kind === 'economic' && e.seriesId && e.availableAtUtc && Date.parse(e.availableAtUtc) <= t; }).length - Object.keys(latest).length;
    known.sort(function (a, b) { return a.eventTimeUtc < b.eventTimeUtc ? 1 : -1; });
    return { asOfUtc: asOfUtc, known: known, unknownAvailability: unknown, notYetAvailable: excluded, supersededVintages: supersededCount };
  }

  // Relevance is a tag match, not a causal link. Untagged macro items (no symbols) apply to every instrument.
  function filter(events, f) {
    f = f || {};
    var q = f.text ? norm(f.text) : null;
    return events.filter(function (e) {
      if (f.kinds && f.kinds.length && f.kinds.indexOf(e.kind) < 0) return false;
      if (f.instrumentId && e.symbols.length && e.symbols.indexOf(String(f.instrumentId).toUpperCase()) < 0 && e.symbols.indexOf(String(f.instrumentId).split('-')[0].toUpperCase()) < 0) return false;
      if (f.assetClass && e.assetClass !== 'any' && e.assetClass !== f.assetClass) return false;
      if (f.fromUtc && e.eventTimeUtc < f.fromUtc) return false;
      if (f.toUtc && e.eventTimeUtc > f.toUtc) return false;
      if (q && norm(e.title + ' ' + (e.text || '')).indexOf(q) < 0) return false;
      return true;
    });
  }

  // Fundamentals apply only to the asset class they were reported for (no universal P/E for crypto, for example).
  function applicableFundamentals(events, instrumentAssetClass) {
    var f = events.filter(function (e) { return e.kind === 'fundamental'; });
    return { applicable: f.filter(function (e) { return e.assetClass === instrumentAssetClass || e.assetClass === 'any'; }),
      notApplicable: f.filter(function (e) { return e.assetClass !== instrumentAssetClass && e.assetClass !== 'any'; }) };
  }

  function toEvidence(e, observedAtUtc) {
    return { id: e.id, type: e.kind, sourceId: e.sourceId, sourceUrl: e.sourceUrl || undefined, publishedAtUtc: e.eventTimeUtc, availableAtUtc: e.availableAtUtc,
      observedAtUtc: observedAtUtc, value: e.value === null ? { title: e.title } : { title: e.title, value: e.value, unit: e.unit, vintage: e.vintage }, quality: e.availableAtUtc ? 'ok' : 'partial', methodologyVersion: VERSION };
  }

  return { VERSION: VERSION, KINDS: KINDS, ASSET_CLASSES: ASSET_CLASSES, parseEventsCsv: parseEventsCsv, parseFredCsv: parseFredCsv, dedupe: dedupe, asOf: asOf, filter: filter,
    applicableFundamentals: applicableFundamentals, toEvidence: toEvidence };
});
