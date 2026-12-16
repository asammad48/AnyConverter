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
      access: 'Browser fetch, no key (public REST)', delay: 'Polled about every 60 s; not streaming', volume: 'Venue-reported (Coinbase only)',
      timeframes: { '30m': false, '1h': true, '4h': true, '1d': true, '1w': true }, history: '300 candles per request',
      rights: 'Owner/legal review of Coinbase market-data terms required before public release', verification: 'NOT_TESTED live from the build environment (host blocked); verify in a browser' },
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

  /* Fetch with timeout, cancellation and bounded retries (exponential backoff on 429/5xx/network). */
  function fetchJson(url, opts) {
    opts = opts || {};
    var attempts = opts.retries == null ? 3 : opts.retries, timeoutMs = opts.timeoutMs || 15000;
    function attempt(n) {
      var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, timeoutMs);
      if (opts.signal) opts.signal.addEventListener('abort', function () { ctl.abort(); }, { once: true });
      return fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(function (res) {
          clearTimeout(timer);
          if (res.status === 429 || res.status >= 500) { var err = new Error(res.status === 429 ? 'QUOTA' : 'HTTP_' + res.status); err.code = res.status === 429 ? 'quota' : 'server'; throw err; }
          if (!res.ok) { var e2 = new Error('HTTP_' + res.status); e2.code = 'http'; e2.final = true; throw e2; }
          return res.json();
        })
        .catch(function (e) {
          clearTimeout(timer);
          if (opts.signal && opts.signal.aborted) { var c = new Error('cancelled'); c.code = 'cancelled'; throw c; }
          if (e.name === 'AbortError') { e = new Error('timeout'); e.code = 'timeout'; }
          if (!e.code) e.code = 'network'; // includes CORS refusals, which browsers report as network errors
          if (e.final || n >= attempts) throw e;
          return sleep(500 * Math.pow(2, n), opts.signal).then(function () { return attempt(n + 1); });
        });
    }
    return attempt(0);
  }

  /* Coinbase candles: [time(s), low, high, open, close, volume], newest first, max 300 per request.
   * Fetches `pages` x 300 candles backwards from now. 4h is aggregated from 1h; 1w from 1d (UTC buckets). */
  function coinbaseCandles(product, baseTf, pages, opts) {
    opts = opts || {};
    var g = GRANULARITY[baseTf]; if (!g) return Promise.reject(Object.assign(new Error('unsupported timeframe'), { code: 'unsupported' }));
    var now = opts.nowMs || Date.now(), end = Math.floor(now / (g * 1000)) * g * 1000 + g * 1000, all = [];
    var meta = { instrumentId: product, venue: 'Coinbase Exchange', timeframe: baseTf, currency: product.split('-')[1] || 'USD',
      adjustment: 'not-applicable', sourceId: 'coinbase-exchange-rest' };
    var receivedAt = null;
    function page(k) {
      if (k >= pages) return Promise.resolve();
      var start = end - 300 * g * 1000;
      var url = COINBASE_BASE + '/products/' + encodeURIComponent(product) + '/candles?granularity=' + g +
        '&start=' + new Date(start).toISOString() + '&end=' + new Date(end).toISOString();
      return fetchJson(url, opts).then(function (rows) {
        if (!Array.isArray(rows)) throw Object.assign(new Error('unexpected response'), { code: 'invalid' });
        receivedAt = receivedAt || Date.now();
        rows.forEach(function (r) {
          if (!Array.isArray(r) || r.length < 6) return;
          all.push(B.makeBar(meta, r[0] * 1000, +r[3], +r[2], +r[1], +r[4], +r[5], now));
        });
        end = start;
        if (opts.onProgress) opts.onProgress((k + 1) / pages);
        return rows.length < 300 ? null : page(k + 1);
      });
    }
    return page(0).then(function () {
      var norm = B.normalize(all, { calendar: '24x7' });
      // Coinbase serves the still-forming candle: it is marked provisional by makeBar (close > now).
      return { bars: norm.bars, gaps: norm.gaps, invalid: norm.invalid, conflicts: norm.conflicts, coverage: norm.coverage,
        source: { id: 'coinbase', name: 'Coinbase Exchange (public REST)', venue: 'Coinbase Exchange', priceBasis: 'Trade candles (OHLC of executed trades)',
          session: '24/7 UTC', adjustment: 'not applicable (crypto)', dataStatus: 'delayed', delayNote: 'Polled REST; up to about 60 s behind',
          receivedAtUtc: receivedAt ? new Date(receivedAt).toISOString() : null, providerTimestampNote: 'Candle open time from provider' } };
    });
  }

  return { MATRIX: MATRIX, fetchJson: fetchJson, coinbaseCandles: coinbaseCandles };
});
