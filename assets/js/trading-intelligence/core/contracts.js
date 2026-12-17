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
    '4h': 4 * 60 * 60 * 1000,
    '1d': 24 * 60 * 60 * 1000,
    '1w': 7 * 24 * 60 * 60 * 1000
  };
  // Decision horizons. 30m is display/context only, never a decision horizon.
  var DECISION_HORIZONS = ['1h', '4h', '1d', '1w'];

  var DATA_STATUS = ['realtime', 'delayed', 'historical', 'imported', 'synthetic-test', 'unavailable'];
  var BAR_STATUS = ['closed', 'provisional'];
  var ADJUSTMENTS = ['unadjusted', 'split-adjusted', 'split-dividend-adjusted', 'not-applicable'];
  var ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

  function isIsoUtc(s) { return typeof s === 'string' && ISO_UTC.test(s) && !isNaN(Date.parse(s)); }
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
      if (bar.timeframe !== '1d' && bar.timeframe !== '1w' && c - o > TIMEFRAMES[bar.timeframe]) e.push('closeTime - openTime must not exceed the timeframe');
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

  /* ---------- Evidence packet (schema 1.1): the full, hashed record of an analysis at an as-of time ----------
   * mode 'strict'  : only evidence with a known availability time <= asOf is included; unknown availability is excluded.
   * mode 'assumed' : evidence with unknown availability may be included, but every such item is listed in provenance.assumptions.
   * The content hash covers everything: evidence values, methodology, dataset references, provenance, scores, conflicts, gaps. */
  var PACKET_SCHEMA = '1.1', MODES = ['strict', 'assumed'];
  function sortById(list) { return (list || []).slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }); }
  function buildEvidencePacket(input) {
    if (MODES.indexOf(input.mode) < 0) throw new Error('mode must be "strict" or "assumed"');
    if (!isIsoUtc(input.asOfUtc)) throw new Error('asOfUtc must be ISO UTC');
    var asOf = Date.parse(input.asOfUtc), included = [], excluded = [], assumptions = ((input.provenance && input.provenance.assumptions) || []).slice();
    (input.evidence || []).forEach(function (item) {
      if (item.availableAtUtc == null) {
        if (input.mode === 'strict') { excluded.push({ id: item.id, reason: 'availability-unknown' }); return; }
        assumptions.push({ id: item.id, assumption: item.assumedAvailableAtUtc ? 'treated as available at ' + item.assumedAvailableAtUtc : 'treated as available at as-of' });
        included.push(item); return;
      }
      if (Date.parse(item.availableAtUtc) > asOf) { excluded.push({ id: item.id, reason: 'available-after-as-of' }); return; }
      included.push(item);
    });
    var body = {
      schemaVersion: PACKET_SCHEMA, kind: 'evidence-packet', instrumentId: input.instrumentId, asOfUtc: input.asOfUtc, mode: input.mode,
      horizons: (input.horizons || []).slice(), evidence: sortById(included), excluded: sortById(excluded),
      methodology: input.methodology || {}, datasets: sortById(input.datasets || []),
      provenance: Object.assign({}, input.provenance || {}, { assumptions: assumptions }),
      deterministicScores: input.scores || {}, conflicts: input.conflicts || [], gaps: input.gaps || []
    };
    body.evidenceIds = body.evidence.map(function (x) { return x.id; });
    body.indicatorConfigHash = sha256Hex(canonicalJson(body.methodology));
    body.contentHash = sha256Hex(canonicalJson(body));
    body.id = 'pkt_' + body.contentHash.slice(0, 16);
    return body;
  }
  /* Independent check of every availability predicate in a packet (does not trust how the packet was built). */
  function verifyPacket(packet) {
    var v = [], asOf = Date.parse(packet.asOfUtc), assumed = {};
    ((packet.provenance && packet.provenance.assumptions) || []).forEach(function (a) { assumed[a.id] = true; });
    if (MODES.indexOf(packet.mode) < 0) v.push({ id: '(packet)', reason: 'unknown-mode' });
    if (isNaN(asOf)) v.push({ id: '(packet)', reason: 'invalid-as-of' });
    (packet.evidence || []).forEach(function (item) {
      if (item.availableAtUtc == null) {
        if (packet.mode !== 'assumed') v.push({ id: item.id, reason: 'availability-unknown-in-strict-mode' });
        else if (!assumed[item.id]) v.push({ id: item.id, reason: 'assumption-not-recorded' });
      } else if (!isIsoUtc(item.availableAtUtc)) v.push({ id: item.id, reason: 'invalid-availability-time' });
      else if (Date.parse(item.availableAtUtc) > asOf) v.push({ id: item.id, reason: 'available-after-as-of' });
    });
    return { ok: v.length === 0, violations: v, checked: (packet.evidence || []).length };
  }
  function validateEvidencePacket(p) {
    var e = [];
    if (!p || p.schemaVersion !== PACKET_SCHEMA || p.kind !== 'evidence-packet') return { ok: false, errors: ['unsupported packet schema'] };
    var copy = JSON.parse(JSON.stringify(p)); delete copy.contentHash; delete copy.id;
    if (sha256Hex(canonicalJson(copy)) !== p.contentHash) e.push('contentHash mismatch');
    if (p.id !== 'pkt_' + String(p.contentHash).slice(0, 16)) e.push('id does not match hash');
    var v = verifyPacket(p); v.violations.forEach(function (x) { e.push(x.id + ': ' + x.reason); });
    return { ok: e.length === 0, errors: e };
  }
  // Hash of the exact bar values a computation used (dataset reference for packets).
  function datasetHash(bars) {
    return sha256Hex(canonicalJson((bars || []).map(function (b) { return [b.openTimeUtc, b.closeTimeUtc, b.open, b.high, b.low, b.close, b.volume, b.status, b.availableAtUtc]; })));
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
    PACKET_SCHEMA: PACKET_SCHEMA, MODES: MODES, buildEvidencePacket: buildEvidencePacket, verifyPacket: verifyPacket, validateEvidencePacket: validateEvidencePacket, datasetHash: datasetHash,
    validateComputeJob: validateComputeJob
  };
});
