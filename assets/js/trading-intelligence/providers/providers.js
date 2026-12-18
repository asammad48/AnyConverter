/* Trading Intelligence Studio - market data providers and capability matrix.
 * Only providers whose access is lawful from a static browser page are wired. Unverified markets stay disabled. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var B = isNode ? require('../core/bars.js') : root.TIS.bars;
  var api = factory(B, root, isNode);
  if (isNode) module.exports = api; else { root.TIS = root.TIS || {}; root.TIS.providers = api; }
})(typeof self !== 'undefined' ? self : this, function (B, root, isNode) {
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
    { market: 'Stocks and ETFs (US and international exchanges)', provider: 'Twelve Data (your own API key)', id: 'twelvedata', status: 'enabled',
      access: 'Browser fetch with YOUR Twelve Data API key (stored only on this device, sent only to api.twelvedata.com in a header)', delay: 'As your Twelve Data plan and each exchange allow (many non-US exchanges are delayed); polled about every 5 min; measured age shown',
      volume: 'As reported by Twelve Data', timeframes: { '30m': false, '1h': true, '4h': true, '1d': true, '1w': true }, history: 'Up to 5,000 bars per timeframe per request',
      rights: 'Data is used under the visitor\'s own Twelve Data plan and terms; which exchanges and how live depends on that plan', verification: 'See docs/trading/phase-01/STOCK_PROVIDER.md' },
    { market: 'FX', provider: 'None', id: 'fx', status: 'disabled', access: '-', delay: '-', volume: 'Usually unavailable or proxy', timeframes: {}, history: '-', rights: 'BLOCKED_EXTERNAL', verification: '-' },
    { market: 'Futures / commodities', provider: 'None', id: 'futures', status: 'disabled', access: '-', delay: '-', volume: '-', timeframes: {}, history: '-', rights: 'BLOCKED_EXTERNAL: contract roll rules not defined', verification: '-' },
    { market: 'Indices', provider: 'None', id: 'indices', status: 'disabled', access: '-', delay: '-', volume: '-', timeframes: {}, history: '-', rights: 'BLOCKED_EXTERNAL', verification: '-' }
  ];

  /* Public live-data switch (owner decision). Both live integrations are OFF by default until written confirmation of the data rights is
   * obtained (docs/trading/phase-01/final/DATA_RIGHTS_AND_LICENSING.md). Import-only research mode works regardless.
   * To enable after the owner's approval, set the source to true here (a reviewed code change). There is no runtime switch in the
   * browser: no setting, URL parameter, stored flag or global turns it on, the object is frozen, and the network adapters themselves
   * refuse to run while a source is off. In addition, the page's Content-Security-Policy (_headers, /trading-studio/*) blocks every
   * connection to the providers; enabling a source therefore also needs that policy changed. Automated browser tests serve a modified copy of this file inside their own test browser;
   * Node unit tests may opt in with the environment variable TIS_ENABLE_LIVE_FOR_TESTS=1 (Node only, never in a browser). */
  // Owner decision 2026-12-18: live data ON for the public site (data-rights confirmation still outstanding; see DATA_RIGHTS_AND_LICENSING.md).
  var LIVE_DATA_ENABLED = Object.freeze({ coinbase: true, twelvedata: true });
  var NODE_TEST_OVERRIDE = !!(isNode && typeof process !== 'undefined' && process.env && process.env.TIS_ENABLE_LIVE_FOR_TESTS === '1');
  function liveEnabled(source) { return Object.prototype.hasOwnProperty.call(LIVE_DATA_ENABLED, source) && (LIVE_DATA_ENABLED[source] === true || NODE_TEST_OVERRIDE); }
  function liveOff(source) { return Promise.reject(Object.assign(new Error('live data from ' + source + ' is switched off on this site'), { code: 'disabled', final: true })); }
  var COINBASE_BASE = 'https://api.exchange.coinbase.com', TWELVE_BASE = 'https://api.twelvedata.com';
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
      return fetch(url, { signal: ctl.signal, headers: Object.assign({ Accept: 'application/json' }, opts.headers || {}), credentials: 'omit', referrerPolicy: 'no-referrer' })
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
    if (!liveEnabled('coinbase')) return liveOff('coinbase');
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

  /* ---------- Twelve Data (stocks and ETFs, US and international) ----------
   * Each visitor uses their OWN API key: it is kept on their device and sent only to api.twelvedata.com, in the Authorization header
   * (never in the URL, so it does not appear in logs or the referrer). Which exchanges are available, and how delayed, depends on the
   * visitor's Twelve Data plan. Instrument ids: "AAPL" (US) or "SYMBOL:EXCHANGE" such as "VOD:LSE".
   * Calendars: US listings (NYSE, NASDAQ and other US venues) use the verified NYSE calendar ('xnys'); other exchanges use 'provider'
   * (sessions as returned, gaps not assessed: no verified calendar). Every timeframe is fetched from the provider (no aggregation). */
  var TWELVE = { intervals: { '1h': '1h', '4h': '4h', '1d': '1day', '1w': '1week' }, maxOutput: 5000, perMinute: 8, perDay: 800, pollMs: 300000,
    usMics: ['XNYS', 'XNAS', 'XNGS', 'XNMS', 'XNCM', 'ARCX', 'XASE', 'BATS', 'XCBO', 'IEXG'], usExchanges: ['NYSE', 'NASDAQ', 'NYSE ARCA', 'NYSE AMERICAN', 'AMEX', 'CBOE', 'BATS', 'IEX'] };
  var tdLog = [];
  // Client-side rate limit (default 8 requests per rolling minute, the free plan); waits rather than exceeding it.
  function tdThrottle(perMinute, signal) {
    var now = Date.now(); tdLog = tdLog.filter(function (t) { return t > now - 60000; });
    if (tdLog.length < perMinute) { tdLog.push(now); return Promise.resolve(0); }
    var wait = tdLog[0] + 60000 - now + 50;
    return sleep(wait, signal).then(function () { return tdThrottle(perMinute, signal); }).then(function (w) { return w + wait; });
  }
  function parseTwelveSymbol(id) {
    var m = /^([A-Z0-9][A-Z0-9.\-\/]{0,14})(?::([A-Z0-9][A-Z0-9 _.\-]{1,19}))?$/.exec(String(id || '').trim().toUpperCase());
    return m ? { symbol: m[1], exchange: m[2] || null, id: m[1] + (m[2] ? ':' + m[2] : '') } : null;
  }
  function tdError(json, code) {
    var c = json && json.code, msg = (json && json.message) || 'Twelve Data error';
    var e = new Error(msg); e.final = true;
    e.code = c === 401 || c === 403 ? 'auth' : c === 429 ? 'quota' : c === 400 || c === 404 ? 'notfound' : code || 'http';
    return e;
  }
  function tdGet(path, params, opts) {
    if (!liveEnabled('twelvedata')) return liveOff('twelvedata');
    opts = opts || {};
    if (!opts.apiKey) return Promise.reject(Object.assign(new Error('a Twelve Data API key is needed'), { code: 'nokey' }));
    var q = Object.keys(params).filter(function (k) { return params[k] != null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    return tdThrottle(opts.perMinute || TWELVE.perMinute, opts.signal).then(function () {
      return fetchJson(TWELVE_BASE + path + '?' + q, { signal: opts.signal, timeoutMs: opts.timeoutMs, retries: opts.retries == null ? 1 : opts.retries, headers: { Authorization: 'apikey ' + opts.apiKey } });
    }).then(function (json) { if (!json || json.status === 'error') throw tdError(json); return json; }, function (e) { if (e.code === 'http' && /401|403/.test(e.message)) e.code = 'auth'; throw e; });
  }
  function isUsListing(meta) { return TWELVE.usMics.indexOf(String(meta.mic_code || '').toUpperCase()) >= 0 || TWELVE.usExchanges.indexOf(String(meta.exchange || '').toUpperCase()) >= 0; }
  /* Candles for one timeframe. Returns the same shape as coinbaseCandles. Rows the calendar cannot place (for example extended-hours bars
   * on the NYSE calendar, or holiday rows) are counted as invalid, never forced into a slot. */
  function twelveDataCandles(id, tf, opts) {
    opts = opts || {};
    var sym = parseTwelveSymbol(id); if (!sym) return Promise.reject(Object.assign(new Error('instrument id must look like AAPL or VOD:LSE'), { code: 'http' }));
    var interval = TWELVE.intervals[tf]; if (!interval) return Promise.reject(Object.assign(new Error('unsupported timeframe'), { code: 'unsupported' }));
    var size = Math.max(1, Math.min(TWELVE.maxOutput, opts.outputsize || 1000)), requestedAt = Date.now(), now = opts.nowMs || Date.now();
    return tdGet('/time_series', { symbol: sym.symbol, exchange: sym.exchange, interval: interval, outputsize: size, timezone: 'UTC', order: 'asc', format: 'JSON' }, opts).then(function (json) {
      var receivedAt = Date.now(), meta = json.meta || {}, rows = Array.isArray(json.values) ? json.values : null;
      if (!rows) throw Object.assign(new Error('unexpected response'), { code: 'invalid' });
      if (!rows.length) throw Object.assign(new Error('the provider returned no candles for ' + sym.id), { code: 'empty' });
      // US listings use the verified NYSE calendar only while it is in date; after its verified range they fall back to 'provider'.
      var calendar = isUsListing(meta) && !B.CALENDARS.xnys.status(now).expired ? 'xnys' : 'provider', c = B.CALENDARS[calendar];
      var bmeta = { instrumentId: sym.id, venue: (meta.exchange || sym.exchange || 'unknown') + (meta.mic_code ? ' (' + meta.mic_code + ')' : ''), timeframe: tf, currency: meta.currency || 'n/a',
        adjustment: 'split-adjusted', sourceId: 'twelvedata-rest', calendar: calendar, observedAtUtc: new Date(receivedAt).toISOString() };
      var bars = [], bad = [];
      rows.forEach(function (r, i) {
        var o = +r.open, h = +r.high, l = +r.low, cl = +r.close, v = r.volume == null || r.volume === '' ? null : +r.volume, openMs = null;
        var d = B.parseDateOnly(r.datetime);
        if (d && !d.error) { var dOpen = c.dayOpen(d.y, d.m, d.d); openMs = dOpen.error ? null : (tf === '1w' && calendar === 'xnys' ? c.bucket(dOpen.ms, '1w') : dOpen.ms); if (dOpen.error) bad.push({ index: i, errors: [dOpen.error] }); }
        else {
          var ts = B.parseTimestamp(String(r.datetime || '').replace(' ', 'T') + 'Z');
          if (ts.ms == null) { bad.push({ index: i, errors: [ts.error] }); return; }
          openMs = calendar === 'xnys' ? c.bucket(ts.ms, tf) : ts.ms;
          if (openMs !== ts.ms) { bad.push({ index: i, errors: ['bar at ' + r.datetime + ' UTC is not a regular-session ' + tf + ' slot'] }); return; }
        }
        if (openMs == null) return;
        if (![o, h, l, cl].every(isFinite) || (v !== null && !isFinite(v))) { bad.push({ index: i, errors: ['non-numeric values'] }); return; }
        bars.push(B.makeBar(bmeta, openMs, o, h, l, cl, v, now));
      });
      var norm = B.normalize(bars, { calendar: calendar });
      if (!norm.bars.length) throw Object.assign(new Error('the provider returned no usable candles for ' + sym.id), { code: 'empty' });
      var newest = norm.bars[norm.bars.length - 1];
      return { bars: norm.bars, gaps: norm.gaps, invalid: bad.concat(norm.invalid), conflicts: norm.conflicts, coverage: norm.coverage, meta: meta, calendar: calendar,
        source: { id: 'twelvedata', name: 'Twelve Data (your API key)', venue: bmeta.venue, priceBasis: 'Exchange trade bars as delivered by Twelve Data (' + (meta.type || 'instrument') + ')',
          session: calendar === 'xnys' ? 'US regular session (NYSE calendar)' : 'Exchange sessions as returned by Twelve Data (' + (meta.exchange_timezone || 'time zone not stated') + '); calendar not verified',
          adjustment: 'split-adjusted, not dividend-adjusted (checked against AAPL 4-for-1 split, 2020-08-31)', dataStatus: 'polled', delayNote: 'Polled about every 5 min while the page is visible; delay depends on your Twelve Data plan and the exchange',
          requestedAtUtc: new Date(requestedAt).toISOString(), receivedAtUtc: new Date(receivedAt).toISOString(), roundTripMs: receivedAt - requestedAt,
          newestCandleOpenUtc: newest.openTimeUtc, newestCandleStatus: newest.status, pagesFetched: 1, barsReceived: rows.length, budget: { maxBars: size, maxPages: 1, perMinute: opts.perMinute || TWELVE.perMinute, perDay: TWELVE.perDay },
          providerTimestampNote: 'Bar open time from the provider (requested in UTC); no per-bar publication time is given', exchangeTimezone: meta.exchange_timezone || null, micCode: meta.mic_code || null } };
    });
  }
  // Key check without spending a market-data credit: plan usage for the current minute.
  function twelveDataUsage(opts) { return tdGet('/api_usage', {}, Object.assign({ retries: 0 }, opts)); }

  MATRIX.forEach(function (m) { if (m.id in LIVE_DATA_ENABLED && !liveEnabled(m.id)) { m.status = 'disabled'; m.rights = 'Switched off pending data-rights confirmation (owner decision). ' + m.rights; } });
  return { MATRIX: MATRIX, HISTORY: HISTORY, TWELVE: TWELVE, LIVE_DATA_ENABLED: LIVE_DATA_ENABLED, liveEnabled: liveEnabled, fetchJson: fetchJson, coinbaseCandles: coinbaseCandles,
    twelveDataCandles: twelveDataCandles, twelveDataUsage: twelveDataUsage, parseTwelveSymbol: parseTwelveSymbol };
});
