/* Trading Intelligence Studio - local persistence in IndexedDB (watchlists, settings, snapshots, bar cache).
 * Data stays on this device. Export/import are explicit user actions. Falls back to memory if IndexedDB is unavailable. */
(function (root) {
  'use strict';
  var DB = 'anyconverter-trading-studio', VERSION = 2, STORES = ['settings', 'watchlists', 'snapshots', 'cache', 'journal', 'events'];
  var EXPORT_SCHEMA = 'tis-export-1.0';
  var memory = {}, dbp = null;
  STORES.forEach(function (s) { memory[s] = {}; });
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      if (!root.indexedDB) return resolve(null);
      var req = root.indexedDB.open(DB, VERSION);
      req.onupgradeneeded = function () { STORES.forEach(function (s) { if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s); }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { resolve(null); };
      req.onblocked = function () { resolve(null); };
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return open().then(function (db) {
      if (!db) return fn(null);
      return new Promise(function (resolve, reject) {
        var t = db.transaction(store, mode), s = t.objectStore(store), out = fn(s);
        t.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error || new Error('storage aborted (quota?)')); };
      });
    });
  }
  function get(store, key) { return tx(store, 'readonly', function (s) { return s ? s.get(key) : { result: memory[store][key] }; }); }
  function put(store, key, value) { return tx(store, 'readwrite', function (s) { if (!s) { memory[store][key] = value; return value; } s.put(value, key); }); }
  function del(store, key) { return tx(store, 'readwrite', function (s) { if (!s) { delete memory[store][key]; return; } s.delete(key); }); }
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
  function clearAll() { return Promise.all(STORES.map(function (s) { return tx(s, 'readwrite', function (st) { if (!st) { memory[s] = {}; return; } st.clear(); }); })); }
  function estimate() { return root.navigator && navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(null); }

  // Export everything except the bar cache (re-fetchable). Nothing secret is stored, so nothing to redact.
  // The journal is private: it is only included when the user ticks the option.
  var EXPORTABLE = ['settings', 'watchlists', 'snapshots', 'events', 'journal'];
  function exportAll(opts) {
    var stores = EXPORTABLE.filter(function (s) { return s !== 'journal' || (opts && opts.includeJournal); });
    return Promise.all(stores.map(all)).then(function (r) {
      var out = { schema: EXPORT_SCHEMA, exportedAtUtc: new Date().toISOString(), includesJournal: stores.indexOf('journal') >= 0 };
      stores.forEach(function (s, i) { out[s] = r[i]; });
      return out;
    });
  }
  function importAll(obj) {
    if (!obj || obj.schema !== EXPORT_SCHEMA) return Promise.reject(new Error('Unsupported file: expected ' + EXPORT_SCHEMA));
    var ops = [];
    EXPORTABLE.forEach(function (s) {
      if (!Array.isArray(obj[s])) return;
      obj[s].forEach(function (row) { if (row && typeof row.key === 'string' && row.key.length < 200) ops.push(put(s, row.key, row.value)); });
    });
    return Promise.all(ops).then(function () { return ops.length; });
  }
  root.TIS = root.TIS || {};
  root.TIS.store = { open: open, get: get, put: put, del: del, all: all, clearAll: clearAll, estimate: estimate, exportAll: exportAll, importAll: importAll, EXPORT_SCHEMA: EXPORT_SCHEMA };
})(typeof self !== 'undefined' ? self : this);
