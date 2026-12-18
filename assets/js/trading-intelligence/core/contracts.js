/* Trading Intelligence Studio - shared data contracts (Phase 01, schema 1.0).
 * Plain validators, no dependencies. Works as a browser classic script (window.TIS.contracts)
 * and as a CommonJS module for Node tests. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.TIS = root.TIS || {}; root.TIS.contracts = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SCHEMA_VERSION = '1.0';

  var TIMEFRAMES = {
    '30m': 30 * 60 * 1000,
    '1h': 60 * 60 * 1000,
    '2h': 2 * 60 * 60 * 1000,
    '4h': 4 * 60 * 60 * 1000,
    '6h': 6 * 60 * 60 * 1000,
    '8h': 8 * 60 * 60 * 1000,
    '12h': 12 * 60 * 60 * 1000,
    '1d': 24 * 60 * 60 * 1000,
    '1w': 7 * 24 * 60 * 60 * 1000,
    // Calendar month (UTC, 1st 00:00 to 1st 00:00). Its length varies (28-31 days): this value is the NOMINAL mean month, used only
    // for ordering, staleness and annualisation (12 per year). Bucket boundaries always use real calendar months (bars.js).
    '1M': 30.4375 * 24 * 60 * 60 * 1000
  };
  var CALENDAR_TIMEFRAMES = { '1M': true }; // variable-length buckets
  // Decision horizons. 30m is display/context only, never a decision horizon.
  var DECISION_HORIZONS = ['1h', '4h', '1d', '1w'];

  var DATA_STATUS = ['realtime', 'delayed', 'historical', 'imported', 'synthetic-test', 'unavailable'];
  var BAR_STATUS = ['closed', 'provisional'];
  var ADJUSTMENTS = ['unadjusted', 'split-adjusted', 'split-dividend-adjusted', 'not-applicable'];
  var ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

  // ISO-8601 UTC with every field checked: 2026-02-30T00:00:00Z is not a date and is refused (Date.parse would roll it over).
  function isIsoUtc(s) {
    if (typeof s !== 'string' || !ISO_UTC.test(s)) return false;
    var y = +s.slice(0, 4), mo = +s.slice(5, 7), d = +s.slice(8, 10), h = +s.slice(11, 13), mi = +s.slice(14, 16), se = +s.slice(17, 19);
    return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate() && h <= 23 && mi <= 59 && se <= 59;
  }
  function isFiniteNumber(n) { return typeof n === 'number' && isFinite(n); }
  function toIso(ms) { return new Date(ms).toISOString(); }

  /* MarketBar { schemaVersion; instrumentId; venue; timeframe; openTimeUtc; closeTimeUtc; availableAtUtc;
   *   open; high; low; close; volume: number|null; currency; adjustment; status; sourceId } */
  function validateMarketBar(bar) {
    var e = [];
    if (!bar || typeof bar !== 'object') return { ok: false, errors: ['not an object'] };
    if (bar.schemaVersion !== SCHEMA_VERSION) e.push('schemaVersion must be ' + SCHEMA_VERSION);
    ['instrumentId', 'venue', 'currency', 'sourceId'].forEach(function (k) {
      if (typeof bar[k] !== 'string' || !bar[k]) e.push(k + ' required');
    });
    if (!TIMEFRAMES[bar.timeframe]) e.push('unknown timeframe ' + bar.timeframe);
    ['openTimeUtc', 'closeTimeUtc'].forEach(function (k) { if (!isIsoUtc(bar[k])) e.push(k + ' must be ISO-8601 UTC (Z)'); });
    if (bar.availableAtUtc !== null && !isIsoUtc(bar.availableAtUtc)) e.push('availableAtUtc must be ISO UTC or null (unknown)');
    if (ADJUSTMENTS.indexOf(bar.adjustment) < 0) e.push('adjustment invalid');
    if (BAR_STATUS.indexOf(bar.status) < 0) e.push('status invalid');
    ['open', 'high', 'low', 'close'].forEach(function (k) {
      if (!isFiniteNumber(bar[k])) e.push(k + ' must be a finite number');
      else if (bar[k] <= 0) e.push(k + ' must be > 0');
    });
    if (bar.volume !== null && !(isFiniteNumber(bar.volume) && bar.volume >= 0)) e.push('volume must be >= 0 or null (not available)');
    if (e.length === 0) {
      if (bar.high < Math.max(bar.open, bar.close, bar.low)) e.push('OHLC invariant: high below open/close/low');
      if (bar.low > Math.min(bar.open, bar.close, bar.high)) e.push('OHLC invariant: low above open/close/high');
      var o = Date.parse(bar.openTimeUtc), c = Date.parse(bar.closeTimeUtc);
      // Exchange sessions can shorten the last bar of a session (e.g. 15:30-16:00 New York), never lengthen it.
      if (bar.timeframe !== '1d' && bar.timeframe !== '1w' && !CALENDAR_TIMEFRAMES[bar.timeframe] && c - o > TIMEFRAMES[bar.timeframe]) e.push('closeTime - openTime must not exceed the timeframe');
      if (CALENDAR_TIMEFRAMES[bar.timeframe] && c - o > 31 * 864e5) e.push('closeTime - openTime must not exceed one calendar month');
      if (c <= o) e.push('closeTime must be after openTime');
      if (bar.status === 'closed' && bar.availableAtUtc && Date.parse(bar.availableAtUtc) < c) e.push('closed bar available before it closed');
    }
    return { ok: e.length === 0, errors: e };
  }

  /* EvidenceItem { id; type; sourceId; sourceUrl?; publishedAtUtc?; availableAtUtc; observedAtUtc; value; quality; methodologyVersion } */
  function validateEvidenceItem(it) {
    var e = [];
    if (!it || typeof it !== 'object') return { ok: false, errors: ['not an object'] };
    ['id', 'type', 'sourceId', 'methodologyVersion'].forEach(function (k) { if (typeof it[k] !== 'string' || !it[k]) e.push(k + ' required'); });
    if (it.availableAtUtc !== null && !isIsoUtc(it.availableAtUtc)) e.push('availableAtUtc must be ISO UTC or null (unknown)');
    if (!isIsoUtc(it.observedAtUtc)) e.push('observedAtUtc must be ISO UTC');
    if (it.publishedAtUtc != null && !isIsoUtc(it.publishedAtUtc)) e.push('publishedAtUtc must be ISO UTC when present');
    if (it.sourceUrl != null && !/^https:\/\//.test(it.sourceUrl)) e.push('sourceUrl must be https');
    if (['ok', 'partial', 'stale', 'unavailable'].indexOf(it.quality) < 0) e.push('quality invalid');
    if (!('value' in it)) e.push('value required (use null when unavailable)');
    return { ok: e.length === 0, errors: e };
  }

  /* Mandatory historical predicate: evidence is usable at asOf only if availableAtUtc <= asOfUtc.
   * Unknown availability (null) is never assumed available. */
  function isKnowableAt(item, asOfUtc) {
    if (!item || item.availableAtUtc == null) return false;
    return Date.parse(item.availableAtUtc) <= Date.parse(asOfUtc);
  }

  // Canonical JSON: sorted keys, no whitespace; used for stable hashes.
  function canonicalJson(v) {
    if (v === null || typeof v !== 'object') {
      if (typeof v === 'number' && !isFinite(v)) return 'null';
      return JSON.stringify(v);
    }
    if (Array.isArray(v)) return '[' + v.map(canonicalJson).join(',') + ']';
    return '{' + Object.keys(v).sort().filter(function (k) { return v[k] !== undefined; })
      .map(function (k) { return JSON.stringify(k) + ':' + canonicalJson(v[k]); }).join(',') + '}';
  }

  // SHA-256 (hex). Pure JS so hashes are identical in browser, worker and Node.
  function sha256Hex(str) {
    var bytes = utf8(str), K = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var k0 = '428a2f98 71374491 b5c0fbcf e9b5dba5 3956c25b 59f111f1 923f82a4 ab1c5ed5 d807aa98 12835b01 243185be 550c7dc3 72be5d74 80deb1fe 9bdc06a7 c19bf174 e49b69c1 efbe4786 0fc19dc6 240ca1cc 2de92c6f 4a7484aa 5cb0a9dc 76f988da 983e5152 a831c66d b00327c8 bf597fc7 c6e00bf3 d5a79147 06ca6351 14292967 27b70a85 2e1b2138 4d2c6dfc 53380d13 650a7354 766a0abb 81c2c92e 92722c85 a2bfe8a1 a81a664b c24b8b70 c76c51a3 d192e819 d6990624 f40e3585 106aa070 19a4c116 1e376c08 2748774c 34b0bcb5 391c0cb3 4ed8aa4a 5b9cca4f 682e6ff3 748f82ee 78a5636f 84c87814 8cc70208 90befffa a4506ceb bef9a3f7 c67178f2'.split(' ');
    for (var i = 0; i < 64; i++) K[i] = parseInt(k0[i], 16) | 0;
    var l = bytes.length, withOne = l + 1, padLen = ((withOne + 8 + 63) >> 6) << 6, m = new Uint8Array(padLen);
    m.set(bytes); m[l] = 0x80;
    var bitLenHi = Math.floor(l / 0x20000000), bitLenLo = (l << 3) >>> 0;
    m[padLen - 8] = bitLenHi >>> 24; m[padLen - 7] = bitLenHi >>> 16; m[padLen - 6] = bitLenHi >>> 8; m[padLen - 5] = bitLenHi;
    m[padLen - 4] = bitLenLo >>> 24; m[padLen - 3] = bitLenLo >>> 16; m[padLen - 2] = bitLenLo >>> 8; m[padLen - 1] = bitLenLo;
    var w = new Int32Array(64);
    for (var off = 0; off < padLen; off += 64) {
      for (i = 0; i < 16; i++) w[i] = (m[off + i * 4] << 24) | (m[off + i * 4 + 1] << 16) | (m[off + i * 4 + 2] << 8) | m[off + i * 4 + 3];
      for (i = 16; i < 64; i++) {
        var x = w[i - 15], y = w[i - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var mj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  }
  function utf8(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) { c = 0x10000 + ((c - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00); }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
  }

  /* AnalysisSnapshot { id; schemaVersion; instrumentId; asOfUtc; horizons; evidenceIds; indicatorConfigHash;
   *   deterministicScores; conflicts; gaps; contentHash } */
  function buildAnalysisSnapshot(input) {
    var body = {
      schemaVersion: SCHEMA_VERSION,
      instrumentId: input.instrumentId,
      asOfUtc: input.asOfUtc,
      horizons: (input.horizons || []).slice(),
      evidenceIds: (input.evidence || []).filter(function (x) { return isKnowableAt(x, input.asOfUtc); }).map(function (x) { return x.id; }).sort(),
      excludedEvidenceIds: (input.evidence || []).filter(function (x) { return !isKnowableAt(x, input.asOfUtc); }).map(function (x) { return x.id; }).sort(),
      indicatorConfigHash: sha256Hex(canonicalJson(input.indicatorConfig || {})),
      deterministicScores: input.deterministicScores || {},
      conflicts: input.conflicts || [],
      gaps: input.gaps || []
    };
    body.contentHash = sha256Hex(canonicalJson(body));
    body.id = 'snap_' + body.contentHash.slice(0, 16);
    return body;
  }

  function validateAnalysisSnapshot(s) {
    var e = [];
    if (!s || s.schemaVersion !== SCHEMA_VERSION) e.push('unsupported schemaVersion');
    else {
      if (!isIsoUtc(s.asOfUtc)) e.push('asOfUtc must be ISO UTC');
      var copy = JSON.parse(JSON.stringify(s)); delete copy.contentHash; delete copy.id;
      if (sha256Hex(canonicalJson(copy)) !== s.contentHash) e.push('contentHash mismatch');
    }
    return { ok: e.length === 0, errors: e };
  }

  /* ---------- Evidence packet (schema 1.2): THE authoritative evidence contract ----------
   * One record of an analysis at an as-of time; later phases (including any future GenAI or deep-learning consumer) receive only
   * packets that pass validateEvidencePacket (structure, hash, availability) and, where inputs are at hand, verifyPacketInputs.
   * mode 'strict'  : only evidence with a known availability time <= asOf is included; unknown availability is excluded.
   * mode 'assumed' : evidence with unknown availability may be included; each such item carries assumedAvailableAtUtc, which must
   *                  itself be a valid time <= asOf, and is listed in provenance.assumptions.
   * The content hash covers everything: evidence values, exclusions, methodology, dataset references (whose own hashes cover every
   * financially and historically relevant bar field), provenance, scores, conflicts and gaps. Older schemas are migrated explicitly
   * (migrateSnapshot), never read as current. */
  var PACKET_SCHEMA = '1.2', LEGACY_PACKET_SCHEMAS = ['1.1'], MODES = ['strict', 'assumed'];
  var EXCLUSION_REASONS = ['availability-unknown', 'available-after-as-of', 'legacy-item-invalid'];
  function sortById(list) { return (list || []).slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }); }
  function packetBody(input) {
    var asOf = Date.parse(input.asOfUtc), included = [], excluded = [], assumptions = ((input.provenance && input.provenance.assumptions) || []).slice();
    (input.evidence || []).forEach(function (item) {
      if (item.availableAtUtc == null) {
        if (input.mode === 'strict') { excluded.push({ id: item.id, reason: 'availability-unknown' }); return; }
        assumptions.push({ id: item.id, assumption: item.assumedAvailableAtUtc ? 'treated as available at ' + item.assumedAvailableAtUtc : 'no assumed time given', assumedAvailableAtUtc: item.assumedAvailableAtUtc || null });
        included.push(item); return;
      }
      if (Date.parse(item.availableAtUtc) > asOf) { excluded.push({ id: item.id, reason: 'available-after-as-of' }); return; }
      included.push(item);
    });
    (input.excluded || []).forEach(function (x) { excluded.push(x); });
    var body = {
      schemaVersion: PACKET_SCHEMA, kind: 'evidence-packet', instrumentId: input.instrumentId, asOfUtc: input.asOfUtc, mode: input.mode,
      horizons: (input.horizons || []).slice(), evidence: sortById(included), excluded: sortById(excluded),
      methodology: input.methodology || {}, datasets: sortById(input.datasets || []),
      provenance: Object.assign({}, input.provenance || {}, { assumptions: sortById(assumptions) }),
      deterministicScores: input.scores || {}, conflicts: input.conflicts || [], gaps: input.gaps || []
    };
    body.evidenceIds = body.evidence.map(function (x) { return x.id; });
    body.indicatorConfigHash = sha256Hex(canonicalJson(body.methodology));
    return body;
  }
  function seal(body) { body.contentHash = sha256Hex(canonicalJson(body)); body.id = 'pkt_' + body.contentHash.slice(0, 16); return body; }
  function buildEvidencePacket(input) {
    if (MODES.indexOf(input.mode) < 0) throw new Error('mode must be "strict" or "assumed"');
    if (!isIsoUtc(input.asOfUtc)) throw new Error('asOfUtc must be ISO UTC');
    return seal(packetBody(input));
  }
  /* Independent check of every availability predicate in a packet (does not trust how the packet was built).
   * A packet with no evidence is not "verified": status 'no-evidence', ok false (nothing could be established). */
  function verifyPacket(packet) {
    var v = [], asOf = Date.parse(packet.asOfUtc), assumed = {};
    ((packet.provenance && packet.provenance.assumptions) || []).forEach(function (a) { if (a) assumed[a.id] = a; });
    if (MODES.indexOf(packet.mode) < 0) v.push({ id: '(packet)', reason: 'unknown-mode' });
    if (!isIsoUtc(packet.asOfUtc)) v.push({ id: '(packet)', reason: 'invalid-as-of' });
    (packet.evidence || []).forEach(function (item) {
      if (item.availableAtUtc == null) {
        if (packet.mode !== 'assumed') { v.push({ id: item.id, reason: 'availability-unknown-in-strict-mode' }); return; }
        if (!assumed[item.id]) v.push({ id: item.id, reason: 'assumption-not-recorded' });
        if (item.assumedAvailableAtUtc == null) v.push({ id: item.id, reason: 'assumed-time-missing' });
        else if (!isIsoUtc(item.assumedAvailableAtUtc)) v.push({ id: item.id, reason: 'assumed-time-invalid' });
        else if (Date.parse(item.assumedAvailableAtUtc) > asOf) v.push({ id: item.id, reason: 'assumed-after-as-of' });
        else if (assumed[item.id] && assumed[item.id].assumedAvailableAtUtc !== undefined && assumed[item.id].assumedAvailableAtUtc !== item.assumedAvailableAtUtc) v.push({ id: item.id, reason: 'assumption-record-mismatch' });
      } else if (!isIsoUtc(item.availableAtUtc)) v.push({ id: item.id, reason: 'invalid-availability-time' });
      else if (Date.parse(item.availableAtUtc) > asOf) v.push({ id: item.id, reason: 'available-after-as-of' });
    });
    var n = (packet.evidence || []).length;
    return { ok: v.length === 0 && n > 0, status: v.length ? 'violations' : n ? 'verified' : 'no-evidence', violations: v, checked: n };
  }
  var HEX64 = /^[0-9a-f]{64}$/;
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function str(x, max) { return typeof x === 'string' && x.length > 0 && x.length <= (max || 200); }
  /* Full structural validation of a packet against schema 1.2 (independent of its hash). */
  var PACKET_KEYS = ['schemaVersion', 'kind', 'id', 'instrumentId', 'asOfUtc', 'mode', 'horizons', 'evidence', 'excluded', 'methodology', 'datasets', 'provenance', 'deterministicScores', 'conflicts', 'gaps', 'evidenceIds', 'indicatorConfigHash', 'contentHash'];
  function validatePacketSchema(p) {
    var e = [];
    if (!isObj(p)) return { ok: false, errors: ['packet must be an object'] };
    Object.keys(p).forEach(function (k) { if (PACKET_KEYS.indexOf(k) < 0) e.push('unknown field ' + k); });
    if (p.schemaVersion !== PACKET_SCHEMA) e.push('schemaVersion must be ' + PACKET_SCHEMA);
    if (p.kind !== 'evidence-packet') e.push('kind must be evidence-packet');
    if (!/^pkt_[0-9a-f]{16}$/.test(p.id || '')) e.push('id must be pkt_ + 16 hex');
    if (!str(p.instrumentId, 80)) e.push('instrumentId required');
    if (!isIsoUtc(p.asOfUtc)) e.push('asOfUtc must be ISO UTC');
    if (MODES.indexOf(p.mode) < 0) e.push('mode must be strict or assumed');
    if (!Array.isArray(p.horizons) || p.horizons.some(function (h, i) { return !TIMEFRAMES[h] || p.horizons.indexOf(h) !== i; })) e.push('horizons must be a list of distinct known timeframes');
    var ids = {};
    if (!Array.isArray(p.evidence)) e.push('evidence must be a list');
    else p.evidence.forEach(function (it, i) {
      var r = validateEvidenceItem(it); if (!r.ok) e.push('evidence[' + i + ']: ' + r.errors[0]);
      if (it && ids[it.id]) e.push('evidence[' + i + ']: duplicate id ' + it.id); if (it) ids[it.id] = true;
      if (it && it.assumedAvailableAtUtc !== undefined && it.assumedAvailableAtUtc !== null && typeof it.assumedAvailableAtUtc !== 'string') e.push('evidence[' + i + ']: assumedAvailableAtUtc must be a string');
    });
    if (!Array.isArray(p.excluded) || p.excluded.some(function (x) { return !isObj(x) || !str(x.id) || EXCLUSION_REASONS.indexOf(x.reason) < 0; })) e.push('excluded must be a list of {id, reason}');
    if (!isObj(p.methodology)) e.push('methodology must be an object');
    if (!Array.isArray(p.datasets)) e.push('datasets must be a list');
    else p.datasets.forEach(function (d, i) {
      if (!isObj(d) || !str(d.id) || !TIMEFRAMES[d.timeframe] || !str(d.instrumentId, 80) || !str(d.sourceId, 80) || !isIsoUtc(d.firstOpenUtc) || !isIsoUtc(d.lastCloseUtc) || !(Number.isInteger(d.bars) && d.bars >= 1) || !HEX64.test(d.contentHash || ''))
        e.push('datasets[' + i + ']: needs id, timeframe, instrumentId, sourceId, firstOpenUtc, lastCloseUtc, bars >= 1 and a sha256 contentHash');
      else if (Date.parse(d.lastCloseUtc) > Date.parse(p.asOfUtc)) e.push('datasets[' + i + ']: ends after the as-of time');
    });
    if (!isObj(p.provenance) || !Array.isArray(p.provenance.assumptions) || p.provenance.assumptions.some(function (a) { return !isObj(a) || !str(a.id) || typeof a.assumption !== 'string'; })) e.push('provenance.assumptions must be a list of {id, assumption}');
    if (!isObj(p.deterministicScores)) e.push('deterministicScores must be an object');
    else Object.keys(p.deterministicScores).forEach(function (k) { var x = p.deterministicScores[k]; if (!TIMEFRAMES[k] || !isObj(x) || !(x.score === null || isFiniteNumber(x.score)) || typeof x.regime !== 'string') e.push('deterministicScores.' + k + ' must be {regime, score}'); });
    if (!Array.isArray(p.conflicts)) e.push('conflicts must be a list');
    if (!Array.isArray(p.gaps) || p.gaps.some(function (g) { return typeof g !== 'string'; })) e.push('gaps must be a list of strings');
    if (!Array.isArray(p.evidenceIds) || !Array.isArray(p.evidence) || canonicalJson(p.evidenceIds) !== canonicalJson(p.evidence.map(function (x) { return x && x.id; }))) e.push('evidenceIds must list the evidence ids in order');
    if (isObj(p.methodology) && p.indicatorConfigHash !== sha256Hex(canonicalJson(p.methodology))) e.push('indicatorConfigHash does not match the methodology');
    if (!HEX64.test(p.contentHash || '')) e.push('contentHash must be sha256 hex');
    return { ok: e.length === 0, errors: e };
  }
  function validateEvidencePacket(p) {
    if (!p || p.kind !== 'evidence-packet' || p.schemaVersion !== PACKET_SCHEMA) return { ok: false, errors: [p && LEGACY_PACKET_SCHEMAS.indexOf(p.schemaVersion) >= 0 ? 'packet schema ' + p.schemaVersion + ' must be migrated (migrateSnapshot)' : 'unsupported packet schema'] };
    var e = validatePacketSchema(p).errors.slice();
    var copy = JSON.parse(JSON.stringify(p)); delete copy.contentHash; delete copy.id;
    if (sha256Hex(canonicalJson(copy)) !== p.contentHash) e.push('contentHash mismatch');
    if (p.id !== 'pkt_' + String(p.contentHash).slice(0, 16)) e.push('id does not match hash');
    var v = verifyPacket(p); v.violations.forEach(function (x) { e.push(x.id + ': ' + x.reason); });
    return { ok: e.length === 0, errors: e, status: v.status };
  }
  /* Re-derive a packet from its inputs: dataset hashes from the bars, scores from the scoring function, and every indicator
   * evidence reference (tf:id) from the dataset it names. closedByTf: {tf: bars used}; evaluate(bars) -> {regime, score, evidence}. */
  function verifyPacketInputs(p, closedByTf, evaluate) {
    var e = [], byTf = {};
    (p.datasets || []).forEach(function (d) {
      var bars = closedByTf && closedByTf[d.timeframe]; byTf[d.timeframe] = d;
      if (!bars || !bars.length) { e.push('dataset ' + d.id + ': input bars not supplied'); return; }
      if (datasetHash(bars) !== d.contentHash) e.push('dataset ' + d.id + ': hash does not match the input bars');
      if (bars.length !== d.bars || bars[0].openTimeUtc !== d.firstOpenUtc || bars[bars.length - 1].closeTimeUtc !== d.lastCloseUtc) e.push('dataset ' + d.id + ': range or count differs from the input bars');
    });
    var fresh = {};
    Object.keys(p.deterministicScores || {}).forEach(function (tf) {
      var bars = closedByTf && closedByTf[tf], s = p.deterministicScores[tf];
      if (!bars || !bars.length || !evaluate) { e.push('score ' + tf + ': cannot be re-derived (no input bars)'); return; }
      var r = fresh[tf] = evaluate(bars);
      if (r.regime !== s.regime || !((r.score === null && s.score === null) || (r.score !== null && s.score !== null && Math.abs(r.score - s.score) <= 1e-12))) e.push('score ' + tf + ': ' + s.regime + ' ' + s.score + ' is not reproducible from the inputs (' + r.regime + ' ' + r.score + ')');
    });
    (p.evidence || []).forEach(function (it) {
      if (it.type !== 'indicator') return;
      var tf = String(it.id).split(':')[0], d = byTf[tf];
      if (!d) { e.push('evidence ' + it.id + ': references horizon ' + tf + ' with no dataset'); return; }
      if (!it.value || it.value.barCloseUtc !== d.lastCloseUtc) e.push('evidence ' + it.id + ': reference to bar ' + (it.value && it.value.barCloseUtc) + ' is not the dataset end ' + d.lastCloseUtc);
      var r = fresh[tf], src = r && (r.evidence || []).filter(function (x) { return tf + ':' + x.id === it.id; })[0];
      if (r && !src) e.push('evidence ' + it.id + ': not produced by the inputs');
      else if (src && canonicalJson(src.raw) !== canonicalJson(it.value && it.value.raw)) e.push('evidence ' + it.id + ': value differs from the inputs');
    });
    return { ok: e.length === 0, errors: e };
  }
  /* Explicit migration of stored snapshots to the current packet schema. Nothing older is ever read as current:
   * - 1.0 analysis snapshots: their own hash must verify. Their availability times came from a builder that could substitute the
   *   close time for unknown availability, so every item becomes an ASSUMPTION (assumedAvailableAtUtc = the old time), mode 'assumed'.
   * - 1.1 packets: their own hash must verify; dataset hashes covered fewer fields and are marked hashScope 'legacy-partial'.
   * Returns {ok, packet, notes} or {ok:false, errors}. */
  function migrateSnapshot(record) {
    var s = record && record.snapshot;
    if (!s) return { ok: false, errors: ['no snapshot'] };
    if (s.kind === 'evidence-packet' && s.schemaVersion === PACKET_SCHEMA) { var v0 = validateEvidencePacket(s); return v0.ok ? { ok: true, packet: s, notes: [] } : { ok: false, errors: v0.errors }; }
    var own = JSON.parse(JSON.stringify(s)); delete own.contentHash; delete own.id;
    if (sha256Hex(canonicalJson(own)) !== s.contentHash) return { ok: false, errors: ['legacy snapshot hash does not verify; not migrated'] };
    if (!isIsoUtc(s.asOfUtc)) return { ok: false, errors: ['legacy snapshot has no valid as-of time'] };
    var migration = { from: s.schemaVersion, legacyId: s.id, legacyContentHash: s.contentHash };
    if (s.kind === 'evidence-packet' && LEGACY_PACKET_SCHEMAS.indexOf(s.schemaVersion) >= 0) {
      var prov = Object.assign({}, s.provenance, { migration: Object.assign(migration, { note: 'dataset hashes from schema 1.1 cover fewer bar fields' }) }); delete prov.assumptions;
      var p11 = buildEvidencePacket({ instrumentId: s.instrumentId, asOfUtc: s.asOfUtc, mode: s.mode, horizons: s.horizons, evidence: s.evidence.map(function (it) { return it.availableAtUtc == null && !it.assumedAvailableAtUtc ? Object.assign({}, it, { assumedAvailableAtUtc: s.asOfUtc }) : it; }),
        excluded: s.excluded, methodology: s.methodology, datasets: (s.datasets || []).map(function (d) { return Object.assign({}, d, { hashScope: 'legacy-partial' }); }), provenance: prov,
        scores: s.deterministicScores, conflicts: s.conflicts, gaps: s.gaps });
      var c1 = validateEvidencePacket(p11); return c1.ok ? { ok: true, packet: p11, notes: ['migrated from 1.1'] } : { ok: false, errors: c1.errors };
    }
    if (s.schemaVersion !== SCHEMA_VERSION || !Array.isArray(s.evidenceIds)) return { ok: false, errors: ['unknown snapshot schema ' + s.schemaVersion] };
    var excluded = [], evidence = [];
    (record.evidence || []).forEach(function (it) {
      if (!it || s.evidenceIds.indexOf(it.id) < 0) return;
      var item = Object.assign({}, it, { availableAtUtc: null, assumedAvailableAtUtc: it.availableAtUtc || null });
      var ok = validateEvidenceItem(item).ok && item.assumedAvailableAtUtc && isIsoUtc(item.assumedAvailableAtUtc);
      if (ok) evidence.push(item); else excluded.push({ id: String(it.id || '(unnamed)'), reason: 'legacy-item-invalid' });
    });
    var scores = {}; Object.keys(s.deterministicScores || {}).forEach(function (k) { var x = s.deterministicScores[k] || {}; scores[k] = { regime: typeof x.regime === 'string' ? x.regime : 'unknown', score: isFiniteNumber(x.score) ? x.score : null, groups: x.groups || null }; });
    var pk = buildEvidencePacket({ instrumentId: s.instrumentId, asOfUtc: s.asOfUtc, mode: 'assumed', horizons: (s.horizons || []).filter(function (h) { return TIMEFRAMES[h]; }), evidence: evidence, excluded: excluded,
      methodology: { legacyIndicatorConfigHash: s.indicatorConfigHash }, datasets: [],
      provenance: { migration: Object.assign(migration, { note: 'schema 1.0 availability times are treated as assumptions; no dataset hashes were recorded' }) },
      scores: scores, conflicts: s.conflicts || [], gaps: (s.gaps || []).map(String) });
    var c = validateEvidencePacket(pk);
    return c.ok || c.status === 'no-evidence' && c.errors.length === 0 ? { ok: true, packet: pk, notes: ['migrated from 1.0'] } : { ok: false, errors: c.errors };
  }
  /* Hash of the exact bars a computation used: every financially and historically relevant field (identity, values, currency, venue,
   * calendar, adjustment, source, status, completeness, availability, observation times, version, assumptions). */
  function datasetHash(bars) {
    return sha256Hex(canonicalJson((bars || []).map(function (b) {
      return [b.instrumentId, b.venue, b.timeframe, b.openTimeUtc, b.closeTimeUtc, b.open, b.high, b.low, b.close, b.volume, b.currency, b.adjustment, b.sourceId,
        b.calendar || '24x7', b.status, b.complete === undefined ? null : b.complete, b.expected === undefined ? null : b.expected, b.constituents === undefined ? null : b.constituents,
        b.availableAtUtc == null ? null : b.availableAtUtc, b.firstObservedAtUtc || b.observedAtUtc || null, b.lastObservedAtUtc || null, b.versionId || 'v1', !!b.revised,
        !!b.availabilityAssumed, b.assumedAvailableAtUtc || null];
    })));
  }
  /* FX rate {from, to, value, source, asOfUtc, verification?, verifiedBy?}. One validator for every calculation path.
   * verification 'user-declared' (default): typed in by the user with a named source. 'verified': only with verifiedBy
   * {source, method, checkedAtUtc} recording an independent check. opts.nowMs refuses rates dated in the future. */
  function validateFxRate(r, opts) {
    var e = [];
    if (!isObj(r)) return { ok: false, errors: ['rate must be an object'] };
    if (!/^[A-Z0-9]{2,8}$/.test(r.from || '') || !/^[A-Z0-9]{2,8}$/.test(r.to || '')) e.push('currency codes must be 2-8 capital letters or digits');
    else if (r.from === r.to) e.push('a rate needs two different currencies');
    if (!(isFiniteNumber(r.value) && r.value > 0 && r.value <= 1e9)) e.push('rate must be a positive number up to 1e9');
    if (!(typeof r.source === 'string' && r.source.trim().length > 0 && r.source.length <= 80)) e.push('rate needs a source (up to 80 characters)');
    if (!isIsoUtc(r.asOfUtc)) e.push('rate needs an as-of time in UTC');
    else if (opts && opts.nowMs && Date.parse(r.asOfUtc) > opts.nowMs + 60000) e.push('rate as-of time is in the future');
    var ver = r.verification || 'user-declared';
    if (ver !== 'user-declared' && ver !== 'verified') e.push('verification must be user-declared or verified');
    if (ver === 'verified' && !(isObj(r.verifiedBy) && str(r.verifiedBy.source, 80) && str(r.verifiedBy.method, 120) && isIsoUtc(r.verifiedBy.checkedAtUtc))) e.push('a verified rate must record who verified it, how and when');
    return { ok: e.length === 0, errors: e, verification: ver };
  }

  /* ComputeJob { id; kind; inputHash; createdAtUtc; status; timeoutMs; errorCode?; artifactRefs? } */
  var JOB_STATUS = ['queued', 'running', 'succeeded', 'failed', 'cancelled', 'timeout'];
  function validateComputeJob(j) {
    var e = [];
    if (!j || typeof j.id !== 'string') e.push('id required');
    else {
      if (['indicators', 'regime', 'backtest', 'import'].indexOf(j.kind) < 0) e.push('kind must be a deterministic Phase 01 kind');
      if (!/^[0-9a-f]{64}$/.test(j.inputHash || '')) e.push('inputHash must be sha256 hex');
      if (!isIsoUtc(j.createdAtUtc)) e.push('createdAtUtc must be ISO UTC');
      if (JOB_STATUS.indexOf(j.status) < 0) e.push('status invalid');
      if (!(j.timeoutMs > 0)) e.push('timeoutMs must be > 0');
    }
    return { ok: e.length === 0, errors: e };
  }

  return {
    SCHEMA_VERSION: SCHEMA_VERSION, TIMEFRAMES: TIMEFRAMES, DECISION_HORIZONS: DECISION_HORIZONS,
    DATA_STATUS: DATA_STATUS, BAR_STATUS: BAR_STATUS, ADJUSTMENTS: ADJUSTMENTS, JOB_STATUS: JOB_STATUS,
    isIsoUtc: isIsoUtc, toIso: toIso, validateMarketBar: validateMarketBar, validateEvidenceItem: validateEvidenceItem,
    isKnowableAt: isKnowableAt, canonicalJson: canonicalJson, sha256Hex: sha256Hex,
    buildAnalysisSnapshot: buildAnalysisSnapshot, validateAnalysisSnapshot: validateAnalysisSnapshot,
    PACKET_SCHEMA: PACKET_SCHEMA, LEGACY_PACKET_SCHEMAS: LEGACY_PACKET_SCHEMAS, MODES: MODES, PACKET_KEYS: PACKET_KEYS, EXCLUSION_REASONS: EXCLUSION_REASONS,
    buildEvidencePacket: buildEvidencePacket, verifyPacket: verifyPacket, validatePacketSchema: validatePacketSchema, validateEvidencePacket: validateEvidencePacket,
    verifyPacketInputs: verifyPacketInputs, migrateSnapshot: migrateSnapshot, datasetHash: datasetHash, validateFxRate: validateFxRate,
    validateComputeJob: validateComputeJob
  };
});
