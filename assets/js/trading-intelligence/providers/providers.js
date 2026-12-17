/* Trading Intelligence Studio - market data providers and capability matrix.
 * Only providers whose access is lawful from a static browser page are wired. Unverified markets stay disabled. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var B = isNode ? require('../core/bars.js') : root.TIS.bars;
  var api = factory(B);
  if (isNode) module.exports = api; else { root.TIS = root.TIS || {}; root.TIS.providers = api; }
})(typeof self !== 'undefined' ? self : this, function (B) {
  'use strict';

  /* Capability matrix. status: 'enabled' | 'disabled'. verification records what was actually proven, never assumed. */
  var MATRIX = [
    { market: 'Crypto spot', provider: 'Coinbase Exchange public market data', id: 'coinbase', status: 'enabled',
      access: 'Browser fetch, no key (public REST)', delay: 'Polled about every 60 s; not streaming; measured age shown in the app', volume: 'Venue-reported (Coinbase only)',
      timeframes: { '30m': false, '1h': true, '4h': true, '1d': true, '1w': true }, history: '300 candles per request',
      rights: 'Owner/legal review of Coinbase market-data terms required before public release', verification: 'See docs/trading/phase-01/independent-qa/LIVE_PROVIDER_VERIFICATION.md' },
    { market: 'Any market (your file)', provider: 'CSV import', id: 'csv', status: 'enabled', access: 'Local file, never uploaded',
      delay: 'Historical / as imported', volume: 'As provided; blank = unavailable', timeframes: { '30m': true, '1h': true, '4h': true, '1d': true, '1w': true },
      history: 'Up to 200,000 rows', rights: 'You must hold the rights to the data you import', verification: 'Unit-tested (tests/trading)' },
    { market: 'US equities / ETFs', provider: 'None licensed yet', id: 'equities', status: 'disabled', access: 'Needs a licensed provider with browser access or a relay approved by the owner',
      delay: '-', volume: '-', timeframes: {}, history: '-', rights: 'BLOCKED_EXTERNAL: licence, splits/dividends feed', verification: 'Use CSV import of licensed data meanwhile' },
    { market: 'FX', provider: 'None', id: 'fx', status: 'disabled', access: '-', delay: '-', volume: 'Usually unavailable or proxy', timeframes: {}, history: '-', rights: 'BLOCKED_EXTERNAL', verification: '-' },
    { market: 'Futures / commodities', provider: 'None', id: 'futures', status: 'disabled', access: '-', delay: '-', volume: '-', timeframes: {}, history: '-', rights: 'BLOCKED_EXTERNAL: contract roll rules not defined', verification: '-' },
    { market: 'Indices', provider: 'None', id: 'indices', status: 'disabled', access: '-', delay: '-', volume: '-', timeframes: {}, history: '-', rights: 'BLOCKED_EXTERNAL', verification: '-' }
  ];

  var COINBASE_BASE = 'https://api.exchange.coinbase.com';
  var GRANULARITY = { '1h': 3600, '1d': 86400 };

  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(resolve, ms);
      if (signal) signal.addEventListener('abort', function () { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
    });
  }

  /* Fetch JSON with a per-attempt timeout, user cancellation and bounded retries.
   * Error codes: 'cancelled' (user/caller aborted: never retried), 'timeout', 'quota' (429), 'server' (5xx),
   * 'http' (other non-2xx: never retried), 'network' (includes CORS refusals and blocked hosts), 'invalid' (not JSON). */
  function fetchJson(url, opts) {
    opts = opts || {};
    var attempts = opts.retries == null ? 3 : Math.max(0, Math.min(5, opts.retries | 0)), timeoutMs = Math.max(50, Math.min(60000, opts.timeoutMs || 15000));
    var outer = opts.signal;
    function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
    if (outer && outer.aborted) return Promise.reject(err('cancelled', 'cancelled'));
    function attempt(n) {
      var ctl = new AbortController(), timedOut = false;
      var timer = setTimeout(function () { timedOut = true; ctl.abort(); }, timeoutMs);
      var onAbort = function () { ctl.abort(); };
      if (outer) outer.addEventListener('abort', onAbort, { once: true });
      function done() { clearTimeout(timer); if (outer) outer.removeEventListener('abort', onAbort); }
      return fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(function (res) {
          if (res.status === 429) throw err('quota', 'QUOTA');
          if (res.status >= 500) throw err('server', 'HTTP_' + res.status);
          if (!res.ok) { var e2 = err('http', 'HTTP_' + res.status); e2.final = true; throw e2; }
          return res.json().catch(function () { var e3 = err('invalid', 'response was not JSON'); e3.final = true; throw e3; });
        })
        .then(function (json) { done(); return json; }, function (e) {
          done();
          if (outer && outer.aborted) throw err('cancelled', 'cancelled');
          if (timedOut) e = err('timeout', 'timeout after ' + timeoutMs + ' ms');
          else if (!e.code) e = err('network', e.message || 'network error');
          if (e.final || n >= attempts) throw e;
          return sleep(500 * Math.pow(2, n), outer).then(function () { return attempt(n + 1); }, function () { throw err('cancelled', 'cancelled'); });
        });
    }
    return attempt(0);
  }

  /* Coinbase candles: [time(s), low, high, open, close, volume], newest first, max 300 per request.
   * Fetches up to `pages` x 300 candles backwards from now, within opts.maxBars (resource budget).
   * An empty first page is an error ('empty'): the product has no candles at this granularity or does not exist.
   * Returned source metadata records what was actually measured (request and receive times, newest candle). */
  var HISTORY = { maxPages: 30, maxBars: 9000 };
  function coinbaseCandles(product, baseTf, pages, opts) {
    opts = opts || {};
    var g = GRANULARITY[baseTf]; if (!g) return Promise.reject(Object.assign(new Error('unsupported timeframe'), { code: 'unsupported' }));
    pages = Math.max(1, Math.min(HISTORY.maxPages, pages | 0));
    var maxBars = Math.max(300, Math.min(HISTORY.maxBars, opts.maxBars || HISTORY.maxBars));
    var now = opts.nowMs || Date.now(), end = Math.floor(now / (g * 1000)) * g * 1000 + g * 1000, all = [];
    var meta = { instrumentId: product, venue: 'Coinbase Exchange', timeframe: baseTf, currency: product.split('-')[1] || 'USD',
      adjustment: 'not-applicable', sourceId: 'coinbase-exchange-rest' };
    var requestedAt = Date.now(), receivedAt = null, pagesFetched = 0;
    function page(k) {
      if (k >= pages || all.length >= maxBars) return Promise.resolve();
      var start = end - 300 * g * 1000;
      var url = COINBASE_BASE + '/products/' + encodeURIComponent(product) + '/candles?granularity=' + g +
        '&start=' + new Date(start).toISOString() + '&end=' + new Date(end).toISOString();
      return fetchJson(url, opts).then(function (rows) {
        if (!Array.isArray(rows)) throw Object.assign(new Error('unexpected response'), { code: 'invalid' });
        pagesFetched++; receivedAt = Date.now(); meta.observedAtUtc = new Date(receivedAt).toISOString();
        if (k === 0 && rows.length === 0) throw Object.assign(new Error('the provider returned no candles for ' + product), { code: 'empty' });
        rows.forEach(function (r) {
          if (!Array.isArray(r) || r.length < 6 || all.length >= maxBars) return;
          all.push(B.makeBar(meta, r[0] * 1000, +r[3], +r[2], +r[1], +r[4], +r[5], now));
        });
        end = start;
        if (opts.onProgress) opts.onProgress((k + 1) / pages);
        return rows.length < 300 ? null : page(k + 1);
      });
    }
    return page(0).then(function () {
      var norm = B.normalize(all, { calendar: '24x7' });
      if (!norm.bars.length) throw Object.assign(new Error('the provider returned no valid candles for ' + product), { code: 'empty' });
      var newest = norm.bars[norm.bars.length - 1];
      return { bars: norm.bars, gaps: norm.gaps, invalid: norm.invalid, conflicts: norm.conflicts, coverage: norm.coverage,
        source: { id: 'coinbase', name: 'Coinbase Exchange (public REST)', venue: 'Coinbase Exchange', priceBasis: 'Trade candles (OHLC of executed trades)',
          session: '24/7 UTC', adjustment: 'not applicable (crypto)', dataStatus: 'polled', delayNote: 'Polled about every 60 s while the page is visible; the provider does not state a delay',
          requestedAtUtc: new Date(requestedAt).toISOString(), receivedAtUtc: receivedAt ? new Date(receivedAt).toISOString() : null, roundTripMs: receivedAt ? receivedAt - requestedAt : null,
          newestCandleOpenUtc: newest.openTimeUtc, newestCandleStatus: newest.status, pagesFetched: pagesFetched, barsReceived: all.length, budget: { maxBars: maxBars, maxPages: pages },
          providerTimestampNote: 'Candle open time from provider; no per-candle publication time is given' } };
    });
  }

  return { MATRIX: MATRIX, HISTORY: HISTORY, fetchJson: fetchJson, coinbaseCandles: coinbaseCandles };
});
