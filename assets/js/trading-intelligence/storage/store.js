/* Trading Intelligence Studio - local persistence in IndexedDB (watchlists, settings, snapshots, journal, events, imported datasets,
 * bar cache). Data stays on this device. Export/restore are explicit user actions.
 * - Restore validates the whole backup first and then writes it in ONE transaction: all or nothing.
 * - Erase clears every store in one transaction and bumps a generation number; writes started before the erase are dropped,
 *   so in-flight work cannot bring erased data back.
 * - Falls back to memory when IndexedDB is unavailable (private browsing, blocked storage). */
(function (root) {
  'use strict';
  var DB = 'anyconverter-trading-studio', VERSION = 3;
  var STORES = ['settings', 'watchlists', 'snapshots', 'cache', 'journal', 'events', 'datasets'];
  var EXPORT_SCHEMA = 'tis-export-2.0', LEGACY_SCHEMAS = ['tis-export-1.0'];
  var EXPORTABLE = ['settings', 'watchlists', 'snapshots', 'events', 'journal', 'datasets'];
  var LIMITS = { maxKey: 200, maxValueBytes: 25 * 1048576, maxWatchlist: 500, maxEvents: 100000, maxDatasetBars: 200000, maxFills: 50000, maxOrders: 5000 };
  var memory = {}, dbp = null, generation = 0, usingMemory = false;
  STORES.forEach(function (s) { memory[s] = {}; });
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      if (!root.indexedDB) { usingMemory = true; return resolve(null); }
      var req;
      try { req = root.indexedDB.open(DB, VERSION); } catch (e) { usingMemory = true; return resolve(null); }
      req.onupgradeneeded = function () { STORES.forEach(function (s) { if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s); }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { usingMemory = true; resolve(null); };
      req.onblocked = function () { usingMemory = true; resolve(null); };
    });
    return dbp;
  }
  function tx(stores, mode, fn) {
    return open().then(function (db) {
      if (!db) { var m = fn(null); return m && m.result !== undefined ? m.result : (m && typeof m === 'object' && 'result' in m ? undefined : m); }
      return new Promise(function (resolve, reject) {
        var t = db.transaction(stores, mode), out = fn(t);
        t.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error || new Error('storage transaction aborted (quota?)')); };
      });
    });
  }
  function get(store, key) { return tx([store], 'readonly', function (t) { return t ? t.objectStore(store).get(key) : { result: memory[store][key] }; }); }
  /* put(store, key, value, gen?): when gen is given and data was erased or restored since, the write is dropped. */
  function put(store, key, value, gen) {
    if (gen !== undefined && gen !== generation) return Promise.resolve(false);
    return tx([store], 'readwrite', function (t) { if (!t) { memory[store][key] = value; return value; } t.objectStore(store).put(value, key); });
  }
  function del(store, key) { return tx([store], 'readwrite', function (t) { if (!t) { delete memory[store][key]; return; } t.objectStore(store).delete(key); }); }
  function all(store) {
    return open().then(function (db) {
      if (!db) return Object.keys(memory[store]).map(function (k) { return { key: k, value: memory[store][k] }; });
      return new Promise(function (resolve, reject) {
        var out = [], req = db.transaction(store, 'readonly').objectStore(store).openCursor();
        req.onsuccess = function () { var c = req.result; if (c) { out.push({ key: c.key, value: c.value }); c.continue(); } else resolve(out); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function clearAll() {
    generation++;
    return tx(STORES, 'readwrite', function (t) {
      if (!t) { STORES.forEach(function (s) { memory[s] = {}; }); return; }
      STORES.forEach(function (s) { t.objectStore(s).clear(); });
    });
  }
  function estimate() { return root.navigator && root.navigator.storage && root.navigator.storage.estimate ? root.navigator.storage.estimate() : Promise.resolve(null); }

  /* Export. The bar cache is never exported (re-fetchable). The journal and imported datasets are private/large and are only
   * included when the user asks. Nothing secret is stored, so nothing needs redacting. */
  function exportAll(opts) {
    opts = opts || {};
    var stores = EXPORTABLE.filter(function (s) { return (s !== 'journal' || opts.includeJournal) && (s !== 'datasets' || opts.includeDatasets); });
    return Promise.all(stores.map(all)).then(function (r) {
      var out = { schema: EXPORT_SCHEMA, exportedAtUtc: new Date().toISOString(), includesJournal: stores.indexOf('journal') >= 0, includesDatasets: stores.indexOf('datasets') >= 0 };
      stores.forEach(function (s, i) { out[s] = r[i]; });
      return out;
    });
  }

  /* ---------- Backup validation (complete, before anything is written) ---------- */
  function T() { return root.TIS || {}; }
  function isIso(s) { return T().contracts ? T().contracts.isIsoUtc(s) : /^\d{4}-\d{2}-\d{2}T/.test(s); }
  function plainText(s, max) { return typeof s === 'string' && s.length <= max && !/[\u0000-\u001f]/.test(s); }
  var KINDS = ['economic', 'corporate', 'news', 'fundamental'];
  function validateRecord(store, row, e) {
    var where = store + '[' + (row && row.key) + ']';
    if (!row || typeof row !== 'object' || typeof row.key !== 'string' || !row.key || row.key.length > LIMITS.maxKey) { e.push(store + ': record without a valid key'); return; }
    var v = row.value, size = 0;
    try { size = JSON.stringify(v).length; } catch (x) { e.push(where + ': value is not plain data'); return; }
    if (size > LIMITS.maxValueBytes) { e.push(where + ': value too large'); return; }
    if (store === 'watchlists') {
      if (!Array.isArray(v) || v.length > LIMITS.maxWatchlist) { e.push(where + ': must be a list of instruments'); return; }
      v.forEach(function (w, i) {
        if (!w || !plainText(w.id, 40) || !w.id || ['coinbase', 'csv'].indexOf(w.source) < 0 || (w.name != null && !plainText(w.name, 120))) e.push(where + '[' + i + ']: invalid instrument');
        if (w && w.source === 'coinbase' && !/^[A-Z0-9]{2,10}-[A-Z0-9]{2,10}$/.test(w.id)) e.push(where + '[' + i + ']: invalid Coinbase product id');
      });
    } else if (store === 'snapshots') {
      var C = T().contracts, s = v && v.snapshot;
      if (!s || !C) { e.push(where + ': missing snapshot'); return; }
      var ok = s.kind === 'evidence-packet' ? C.validateEvidencePacket(s) : C.validateAnalysisSnapshot(s);
      if (!ok.ok) e.push(where + ': ' + ok.errors.slice(0, 2).join('; '));
      if (v.evidence !== undefined && !Array.isArray(v.evidence)) e.push(where + ': evidence must be a list');
    } else if (store === 'events') {
      if (!Array.isArray(v) || v.length > LIMITS.maxEvents) { e.push(where + ': must be a list of events'); return; }
      for (var i = 0; i < v.length && e.length < 50; i++) {
        var x = v[i];
        if (!x || KINDS.indexOf(x.kind) < 0 || !plainText(x.title, 300) || !isIso(x.eventTimeUtc) || (x.availableAtUtc !== null && !isIso(x.availableAtUtc)) ||
          (x.sourceUrl != null && !/^https:\/\/[^\s<>"']+$/.test(x.sourceUrl)) || !plainText(x.sourceId, 80) || (x.value !== null && x.value !== undefined && !(typeof x.value === 'number' && isFinite(x.value))))
          e.push(where + '[' + i + ']: invalid event');
      }
    } else if (store === 'journal') {
      var J = T().journal;
      if (!v || !Array.isArray(v.fills) || !Array.isArray(v.orders) || typeof v.plans !== 'object' || v.fills.length > LIMITS.maxFills || v.orders.length > LIMITS.maxOrders) { e.push(where + ': journal must have fills, orders and plans'); return; }
      if (!J) { e.push(where + ': journal validator unavailable'); return; }
      v.fills.forEach(function (f, i) { var r = J.validateFill(f); if (!r.ok) e.push(where + '.fills[' + i + ']: ' + r.errors[0]); });
      v.orders.forEach(function (o, i) { var r = J.validateOrder(o); if (!r.ok) e.push(where + '.orders[' + i + ']: ' + r.errors[0]); });
      var ids = {}; v.fills.forEach(function (f) { if (ids[f.id]) e.push(where + ': duplicate fill id ' + f.id); ids[f.id] = true; });
    } else if (store === 'datasets') {
      var C2 = T().contracts;
      if (!v || !v.meta || !Array.isArray(v.bars) || v.bars.length > LIMITS.maxDatasetBars) { e.push(where + ': invalid dataset'); return; }
      for (var k = 0; k < v.bars.length && e.length < 50; k++) { var r2 = C2.validateMarketBar(v.bars[k]); if (!r2.ok) { e.push(where + '.bars[' + k + ']: ' + r2.errors[0]); break; } }
    }
  }
  function validateBackup(obj) {
    var e = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['not a backup file'] };
    if (obj.schema !== EXPORT_SCHEMA && LEGACY_SCHEMAS.indexOf(obj.schema) < 0) return { ok: false, errors: ['unsupported file: expected ' + EXPORT_SCHEMA] };
    var allowed = ['schema', 'exportedAtUtc', 'includesJournal', 'includesDatasets'].concat(EXPORTABLE);
    Object.keys(obj).forEach(function (k) { if (allowed.indexOf(k) < 0) e.push('unknown section "' + k + '"'); });
    EXPORTABLE.forEach(function (s) {
      if (obj[s] === undefined) return;
      if (!Array.isArray(obj[s])) { e.push(s + ' must be a list'); return; }
      var keys = {};
      obj[s].forEach(function (row) { if (row && keys[row.key]) e.push(s + ': duplicate key ' + row.key); if (row) keys[row.key] = true; validateRecord(s, row, e); });
    });
    return { ok: e.length === 0, errors: e.slice(0, 50), stores: EXPORTABLE.filter(function (s) { return Array.isArray(obj[s]); }) };
  }
  /* Restore: validate everything, then replace each store present in the backup inside ONE transaction. */
  function restoreAll(obj) {
    var v = validateBackup(obj);
    if (!v.ok) return Promise.reject(Object.assign(new Error('Backup rejected: ' + v.errors.slice(0, 5).join('; ')), { errors: v.errors }));
    generation++;
    return tx(v.stores, 'readwrite', function (t) {
      if (!t) {
        var next = {}; v.stores.forEach(function (s) { next[s] = {}; obj[s].forEach(function (row) { next[s][row.key] = JSON.parse(JSON.stringify(row.value)); }); });
        v.stores.forEach(function (s) { memory[s] = next[s]; });
        return;
      }
      v.stores.forEach(function (s) { var st = t.objectStore(s); st.clear(); obj[s].forEach(function (row) { st.put(row.value, row.key); }); });
    }).then(function () { return v.stores.reduce(function (n, s) { return n + obj[s].length; }, 0); });
  }
  root.TIS = root.TIS || {};
  root.TIS.store = { open: open, get: get, put: put, del: del, all: all, clearAll: clearAll, estimate: estimate, exportAll: exportAll,
    validateBackup: validateBackup, restoreAll: restoreAll, importAll: restoreAll, gen: function () { return generation; },
    usingMemory: function () { return usingMemory; }, EXPORT_SCHEMA: EXPORT_SCHEMA, LIMITS: LIMITS };
})(typeof self !== 'undefined' ? self : this);
