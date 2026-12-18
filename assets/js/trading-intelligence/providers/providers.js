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
    { market: 'Crypto spot (all Binance spot pairs; quote asset is part of the instrument)', provider: 'Binance spot public market data', id: 'binance', status: 'enabled',
      access: 'Browser fetch, no key (data-api.binance.vision REST; data-stream.binance.vision live stream for the forming candle)', delay: 'Polled about every 60 s; the forming candle updates from the live stream when it is connected',
      volume: 'Base and quote volume, trade count and taker-buy volume (Binance only)', timeframes: { '30m': true, '1h': true, '2h': true, '4h': true, '6h': true, '8h': true, '12h': true, '1d': true, '1w': true, '1M': true },
      history: '1,000 candles per request, paged', rights: 'Binance market-data and Vision dataset terms: non-commercial licence; commercial use needs a written licence from Binance', verification: 'See docs/trading/phase-01/final/binance/BINANCE_TEST_RESULTS.md' },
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
  // Binance: ON by owner decision (2026-12-18) before Binance's written reply; the published Vision Dataset Terms grant a
  // non-commercial licence only (docs/trading/phase-01/final/binance/BINANCE_DATA_RIGHTS_REVIEW.md). Set to false to switch it off.
  var LIVE_DATA_ENABLED = Object.freeze({ binance: true, coinbase: true, twelvedata: true });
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

  /* ---------- Binance spot market data (public, no key) ----------
   * Official market-data-only hosts: REST https://data-api.binance.vision, streams wss://data-stream.binance.vision.
   * No account, API key or secret is ever used or requested. Instruments are Binance spot SYMBOLS (BTCUSDT): the quote asset
   * (USDT, USDC, FDUSD, EUR, BTC, ...) is part of the instrument, so BTC/USDT is never treated as BTC/USD or merged with any
   * other venue. Candles: [openTime, open, high, low, close, volume, closeTime, quoteVolume, trades, takerBuyBase, takerBuyQuote, -].
   * Rate limits (REQUEST_WEIGHT 6000/min per IP): the used weight from X-MBX-USED-WEIGHT-1M is tracked; on HTTP 429 or 418 nothing
   * is retried until Retry-After has passed (418 = IP ban: no request at all until it ends). HTTP 451/403 = not available from the
   * visitor's region: reported as such, never worked around. */
  var BINANCE_BASE = 'https://data-api.binance.vision', BINANCE_WS = 'wss://data-stream.binance.vision';
  var BINANCE = { intervals: { '30m': '30m', '1h': '1h', '2h': '2h', '4h': '4h', '6h': '6h', '8h': '8h', '12h': '12h', '1d': '1d', '1w': '1w', '1M': '1M' },
    maxLimit: 1000, maxBars: 20000, weightLimit: 6000, weightReserve: 0.8, pollMs: 60000, symbolsTtlMs: 24 * 3600 * 1000 };
  var bnState = { usedWeight1m: 0, weightAtMs: 0, blockedUntil: 0, blockedCode: null, log: [] };
  function bnErr(code, msg, extra) { return Object.assign(new Error(msg), { code: code }, extra || {}); }
  function retryAfterMs(res) { var s = parseInt(res.headers.get('Retry-After'), 10); return isFinite(s) && s > 0 ? s * 1000 : 60000; }
  // One Binance GET: per-attempt timeout, caller cancellation, retries only for network errors and 5xx (bounded backoff).
  function binanceGet(path, params, opts) {
    if (!liveEnabled('binance')) return liveOff('binance');
    opts = opts || {};
    var now = Date.now();
    if (bnState.blockedUntil > now) return Promise.reject(bnErr(bnState.blockedCode === 'banned' ? 'banned' : 'quota', 'Binance asked us to wait ' + Math.ceil((bnState.blockedUntil - now) / 1000) + ' s (rate limit)', { retryAfterMs: bnState.blockedUntil - now, final: true }));
    if (bnState.usedWeight1m >= BINANCE.weightLimit * BINANCE.weightReserve && now - bnState.weightAtMs < 60000) return Promise.reject(bnErr('quota', 'Binance request weight for this minute is nearly used up; waiting', { retryAfterMs: 60000 - (now - bnState.weightAtMs), final: true }));
    var q = Object.keys(params || {}).filter(function (k) { return params[k] != null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    var url = BINANCE_BASE + path + (q ? '?' + q : ''), attempts = opts.retries == null ? 2 : Math.max(0, Math.min(4, opts.retries | 0)), timeoutMs = opts.timeoutMs || 15000, outer = opts.signal;
    if (outer && outer.aborted) return Promise.reject(bnErr('cancelled', 'cancelled'));
    function attempt(n) {
      var ctl = new AbortController(), timedOut = false, timer = setTimeout(function () { timedOut = true; ctl.abort(); }, timeoutMs);
      var onAbort = function () { ctl.abort(); }; if (outer) outer.addEventListener('abort', onAbort, { once: true });
      function done() { clearTimeout(timer); if (outer) outer.removeEventListener('abort', onAbort); }
      var t0 = Date.now();
      return fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (res) {
        var w = parseInt(res.headers.get('X-MBX-USED-WEIGHT-1M'), 10);
        if (isFinite(w)) { bnState.usedWeight1m = w; bnState.weightAtMs = Date.now(); }
        bnState.log.push({ path: path, status: res.status, weight: isFinite(w) ? w : null, ms: Date.now() - t0, atUtc: new Date().toISOString() }); if (bnState.log.length > 50) bnState.log.shift();
        if (res.status === 429 || res.status === 418) {
          var wait = retryAfterMs(res); bnState.blockedUntil = Date.now() + wait; bnState.blockedCode = res.status === 418 ? 'banned' : 'quota';
          throw bnErr(res.status === 418 ? 'banned' : 'quota', res.status === 418 ? 'Binance has temporarily blocked requests from this network (HTTP 418)' : 'Binance rate limit reached (HTTP 429)', { retryAfterMs: wait, final: true });
        }
        if (res.status === 451 || res.status === 403) throw bnErr('region', 'Binance market data is not available from your location (HTTP ' + res.status + ')', { final: true });
        if (res.status >= 500) throw bnErr('server', 'HTTP_' + res.status);
        if (!res.ok) return res.json().catch(function () { return {}; }).then(function (j) { throw bnErr(j && j.code === -1121 ? 'notfound' : 'http', (j && j.msg) || 'HTTP_' + res.status, { final: true }); });
        return res.json().catch(function () { throw bnErr('invalid', 'response was not JSON', { final: true }); });
      }).then(function (json) { done(); return json; }, function (e) {
        done();
        if (outer && outer.aborted) throw bnErr('cancelled', 'cancelled');
        if (timedOut) e = bnErr('timeout', 'timeout after ' + timeoutMs + ' ms');
        else if (!e.code) e = bnErr('network', e.message || 'network error');
        if (e.final || n >= attempts) throw e;
        return sleep(500 * Math.pow(2, n), outer).then(function () { return attempt(n + 1); }, function () { throw bnErr('cancelled', 'cancelled'); });
      });
    }
    return attempt(0);
  }
  var BN_SYMBOL = /^[A-Z0-9]{2,20}$/;
  function parseBinanceSymbol(raw) { var s = String(raw || '').trim().toUpperCase().replace(/[\s\/\-_]/g, ''); return BN_SYMBOL.test(s) ? s : null; }
  /* Trading spot pairs, fetched from /api/v3/exchangeInfo (never a hard-coded list). Only symbol, base and quote are kept. */
  function binanceSymbols(opts) {
    return binanceGet('/api/v3/exchangeInfo', { permissions: 'SPOT', symbolStatus: 'TRADING', showPermissionSets: 'false' }, Object.assign({ timeoutMs: 30000 }, opts)).then(function (j) {
      if (!j || !Array.isArray(j.symbols)) throw bnErr('invalid', 'unexpected exchangeInfo response');
      var list = j.symbols.filter(function (x) { return x && x.status === 'TRADING' && x.isSpotTradingAllowed !== false && BN_SYMBOL.test(x.symbol); })
        .map(function (x) { return { symbol: x.symbol, base: x.baseAsset, quote: x.quoteAsset }; });
      return { symbols: list, fetchedAtUtc: new Date().toISOString(), serverTimeUtc: j.serverTime ? new Date(j.serverTime).toISOString() : null };
    });
  }
  /* Candles for one interval, paged backwards from now with endTime (1,000 per request), up to opts.bars (budget-capped).
   * Each candle keeps Binance's own close time check, quote-asset volume, trade count and taker-buy volumes (bar.ext). */
  function binanceCandles(symbol, tf, opts) {
    if (!liveEnabled('binance')) return liveOff('binance');
    opts = opts || {};
    var sym = parseBinanceSymbol(symbol), interval = BINANCE.intervals[tf];
    if (!sym) return Promise.reject(bnErr('http', 'use a Binance spot symbol such as BTCUSDT'));
    if (!interval) return Promise.reject(bnErr('unsupported', 'unsupported timeframe'));
    var want = Math.max(1, Math.min(BINANCE.maxBars, opts.bars || 1000)), now = opts.nowMs || Date.now(), all = [], seen = {}, dup = 0, closeMismatch = 0;
    var meta = { instrumentId: sym, venue: 'Binance', timeframe: tf, currency: opts.quoteAsset || null, adjustment: 'not-applicable', sourceId: 'binance-spot-rest' };
    var requestedAt = Date.now(), receivedAt = null, pages = 0, endTime = null, maxPages = Math.ceil(want / BINANCE.maxLimit);
    // The quote asset is part of the instrument: taken from the symbol list, or looked up for this one symbol when not given.
    var quote = opts.quoteAsset ? Promise.resolve(opts.quoteAsset) : binanceGet('/api/v3/exchangeInfo', { symbol: sym }, opts).then(function (j) {
      var x = j && Array.isArray(j.symbols) && j.symbols[0]; if (!x || x.symbol !== sym) throw bnErr('notfound', sym + ' is not a Binance spot symbol', { final: true });
      return x.quoteAsset;
    });
    function page() {
      if (pages >= maxPages || all.length >= want) return Promise.resolve();
      var limit = Math.min(BINANCE.maxLimit, want - all.length);
      return binanceGet('/api/v3/klines', { symbol: sym, interval: interval, limit: limit, endTime: endTime }, opts).then(function (rows) {
        if (!Array.isArray(rows)) throw bnErr('invalid', 'unexpected response');
        pages++; receivedAt = Date.now(); meta.observedAtUtc = new Date(receivedAt).toISOString();
        if (pages === 1 && !rows.length) throw bnErr('empty', 'Binance returned no candles for ' + sym);
        var batch = [];
        rows.forEach(function (r) {
          if (!Array.isArray(r) || r.length < 11) return;
          var openMs = +r[0]; if (seen[openMs]) { dup++; return; } seen[openMs] = true;
          var bar = B.makeBar(meta, openMs, +r[1], +r[2], +r[3], +r[4], +r[5], now);
          // Binance closeTime is the last millisecond of the candle: it must equal our calendar close - 1 ms.
          if (+r[6] !== Date.parse(bar.closeTimeUtc) - 1) { closeMismatch++; return; }
          bar.ext = { quoteVolume: +r[7], trades: +r[8], takerBuyBaseVolume: +r[9], takerBuyQuoteVolume: +r[10] };
          batch.push(bar);
        });
        all = batch.concat(all);
        if (opts.onProgress) opts.onProgress(Math.min(1, all.length / want));
        if (rows.length < limit || !rows.length) return null;
        endTime = +rows[0][0] - 1;
        return page();
      });
    }
    return quote.then(function (qa) { meta.currency = qa; return page(); }).then(function () {
      var norm = B.normalize(all, { calendar: '24x7' });
      if (!norm.bars.length) throw bnErr('empty', 'Binance returned no valid candles for ' + sym);
      var newest = norm.bars[norm.bars.length - 1];
      return { bars: norm.bars, gaps: norm.gaps, invalid: norm.invalid.concat(closeMismatch ? [{ index: -1, errors: [closeMismatch + ' candle(s) with an unexpected close time were rejected'] }] : []), conflicts: norm.conflicts, coverage: norm.coverage,
        duplicatesDropped: dup, calendar: '24x7',
        source: { id: 'binance', name: 'Binance spot (public market data)', venue: 'Binance', instrument: sym, quoteAsset: meta.currency, priceBasis: 'Trade candles (OHLC of executed spot trades)',
          session: '24/7 UTC', adjustment: 'not applicable (crypto)', dataStatus: 'polled', delayNote: 'Polled about every 60 s; a live stream updates the forming candle when available',
          requestedAtUtc: new Date(requestedAt).toISOString(), receivedAtUtc: receivedAt ? new Date(receivedAt).toISOString() : null, roundTripMs: receivedAt ? receivedAt - requestedAt : null,
          newestCandleOpenUtc: newest.openTimeUtc, newestCandleStatus: newest.status, pagesFetched: pages, barsReceived: all.length, budget: { maxBars: want, maxPages: maxPages, perRequest: BINANCE.maxLimit },
          usedWeight1m: bnState.usedWeight1m, providerTimestampNote: 'Candle open and close times from Binance (UTC ms); no per-candle publication time is given' } };
    });
  }
  function binanceTicker24h(symbol, opts) { var s = parseBinanceSymbol(symbol); return s ? binanceGet('/api/v3/ticker/24hr', { symbol: s }, opts) : Promise.reject(bnErr('http', 'bad symbol')); }
  function binancePrice(symbol, opts) { var s = parseBinanceSymbol(symbol); return s ? binanceGet('/api/v3/ticker/price', { symbol: s }, opts) : Promise.reject(bnErr('http', 'bad symbol')); }
  function binanceDepth(symbol, limit, opts) { var s = parseBinanceSymbol(symbol); return s ? binanceGet('/api/v3/depth', { symbol: s, limit: [5, 10, 20, 50, 100].indexOf(limit) >= 0 ? limit : 10 }, opts) : Promise.reject(bnErr('http', 'bad symbol')); }
  function binanceTrades(symbol, limit, opts) { var s = parseBinanceSymbol(symbol); return s ? binanceGet('/api/v3/trades', { symbol: s, limit: Math.max(1, Math.min(100, limit || 20)) }, opts) : Promise.reject(bnErr('http', 'bad symbol')); }
  function binanceStatus() { return { usedWeight1m: bnState.usedWeight1m, weightLimit: BINANCE.weightLimit, blockedUntilUtc: bnState.blockedUntil > Date.now() ? new Date(bnState.blockedUntil).toISOString() : null, blockedCode: bnState.blockedUntil > Date.now() ? bnState.blockedCode : null, recent: bnState.log.slice(-10) }; }

  /* Live kline stream for the forming candle (wss://data-stream.binance.vision/ws/<symbol>@kline_<interval>).
   * Closed candles are never taken from the stream: when a streamed candle closes, onClosed() asks the app to refresh over REST,
   * so confirmed history always comes from the same REST source. Reconnects with bounded exponential backoff (1 s to 60 s, at most
   * 8 attempts in a row, then 'fallback' = REST polling only); events older than the newest one seen are ignored (no duplicates);
   * no message for staleMs marks the stream stale and reconnects. */
  function binanceStream(symbol, tf, handlers, opts) {
    opts = opts || {}; handlers = handlers || {};
    var sym = parseBinanceSymbol(symbol), interval = BINANCE.intervals[tf], WS = opts.WebSocket || root.WebSocket || (typeof WebSocket === 'function' ? WebSocket : null);
    var s = { status: 'idle', attempts: 0, lastEventMs: 0, lastMsgAt: 0, closed: false, ws: null, timer: null, staleTimer: null, received: 0, ignored: 0 };
    function set(st2, info) { s.status = st2; if (handlers.onStatus) handlers.onStatus(st2, info || {}); }
    if (!liveEnabled('binance') || !sym || !interval || typeof WS !== 'function') { set('unavailable', { reason: !liveEnabled('binance') ? 'disabled' : 'no-websocket' }); return { stop: function () {}, state: s }; }
    var staleMs = opts.staleMs || 30000, maxAttempts = opts.maxAttempts || 8;
    function armStale() { clearTimeout(s.staleTimer); s.staleTimer = setTimeout(function () { if (s.closed) return; set('stale', { lastMessageAtUtc: s.lastMsgAt ? new Date(s.lastMsgAt).toISOString() : null }); try { s.ws.close(); } catch (e) { /* closed */ } }, staleMs); }
    function connect() {
      if (s.closed) return;
      set(s.attempts ? 'reconnecting' : 'connecting', { attempt: s.attempts });
      var ws; try { ws = new WS(BINANCE_WS + '/ws/' + sym.toLowerCase() + '@kline_' + interval); } catch (e) { return retry(); }
      s.ws = ws;
      ws.onopen = function () { s.attempts = 0; set('open'); armStale(); };
      ws.onmessage = function (ev) {
        s.lastMsgAt = Date.now(); armStale();
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        var k = m && m.k; if (!k || m.e !== 'kline' || String(m.s).toUpperCase() !== sym || k.i !== interval) return;
        if (+m.E <= s.lastEventMs) { s.ignored++; return; } // duplicate or out-of-order event
        s.lastEventMs = +m.E; s.received++;
        var bar = { openMs: +k.t, closeMs: +k.T + 1, open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v, closed: !!k.x, eventTimeUtc: new Date(+m.E).toISOString(),
          ext: { quoteVolume: +k.q, trades: +k.n, takerBuyBaseVolume: +k.V, takerBuyQuoteVolume: +k.Q } };
        if (handlers.onCandle) handlers.onCandle(bar);
        if (bar.closed && handlers.onClosed) handlers.onClosed(bar);
      };
      ws.onerror = function () { /* onclose follows */ };
      ws.onclose = function () { clearTimeout(s.staleTimer); if (!s.closed) retry(); };
    }
    function retry() {
      if (s.closed) return;
      s.attempts++;
      if (s.attempts > maxAttempts) { set('fallback', { reason: 'too many reconnection attempts; REST polling continues' }); return; }
      var delay = Math.min(60000, 1000 * Math.pow(2, s.attempts - 1));
      set('reconnecting', { attempt: s.attempts, inMs: delay });
      s.timer = setTimeout(connect, delay);
    }
    connect();
    return { state: s, stop: function () { s.closed = true; clearTimeout(s.timer); clearTimeout(s.staleTimer); if (s.ws) { try { s.ws.close(); } catch (e) { /* closed */ } } set('closed'); } };
  }

  MATRIX.forEach(function (m) { if (m.id in LIVE_DATA_ENABLED && !liveEnabled(m.id)) { m.status = 'disabled'; m.rights = 'Switched off pending data-rights confirmation (owner decision). ' + m.rights; } });
  return { MATRIX: MATRIX, HISTORY: HISTORY, TWELVE: TWELVE, LIVE_DATA_ENABLED: LIVE_DATA_ENABLED, liveEnabled: liveEnabled, fetchJson: fetchJson, coinbaseCandles: coinbaseCandles,
    twelveDataCandles: twelveDataCandles, twelveDataUsage: twelveDataUsage, parseTwelveSymbol: parseTwelveSymbol,
    BINANCE: BINANCE, binanceSymbols: binanceSymbols, binanceCandles: binanceCandles, binanceTicker24h: binanceTicker24h, binancePrice: binancePrice,
    binanceDepth: binanceDepth, binanceTrades: binanceTrades, binanceStream: binanceStream, binanceStatus: binanceStatus, parseBinanceSymbol: parseBinanceSymbol };
});
