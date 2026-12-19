/* Trading Intelligence Studio - workspace controller (Phase 01). Research and paper analysis only; no orders. */
(function (root) {
  'use strict';
  var T = root.TIS, C = T.contracts, B = T.bars, I = T.indicators, P = T.providers, S = T.store, K = T.risk, BT = T.backtest;
  var HORIZONS = ['30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d', '1w', '1M'], DECISION = C.DECISION_HORIZONS;
  // Chart timeframes that are not decision horizons show the evidence of the nearest decision horizon (stated on screen).
  var DECISION_FOR = { '30m': '1h', '2h': '4h', '6h': '4h', '8h': '4h', '12h': '1d', '1M': '1w' };
  function decisionTf(tf) { return DECISION.indexOf(tf) >= 0 ? tf : (DECISION_FOR[tf] || '4h'); }
  // The timeframe the inspector shows: the chart's own when it has been analysed, otherwise the nearest decision horizon.
  function inspectTf() { var a = st.analysis; return a && a.horizons && a.horizons[st.tf] && a.horizons[st.tf].regime ? st.tf : decisionTf(st.tf); }
  // Aggregation source rule: weeks and calendar months only from daily bars; other horizons from a finer base that divides them.
  function canDerive(fromTf, toTf) { if (C.TIMEFRAMES[fromTf] >= C.TIMEFRAMES[toTf]) return false; return toTf === '1w' || toTf === '1M' ? fromTf === '1d' : C.TIMEFRAMES[toTf] % C.TIMEFRAMES[fromTf] === 0; }
  var $ = function (id) { return document.getElementById(id); };
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') el.className = attrs[k]; else if (k === 'text') el.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]); else if (attrs[k] !== null && attrs[k] !== undefined) el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c !== null && c !== undefined) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  var fmt = T.chart.fmt;
  function dirClass(x) { return x === null || x === undefined || !isFinite(x) ? '' : x > 0.05 ? 'up' : x < -0.05 ? 'dn' : 'flat'; }
  function ago(ms) { var s = Math.round((Date.now() - ms) / 1000); return s < 60 ? s + ' s ago' : s < 3600 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago'; }
  function announce(msg) { $('tis-live').textContent = msg; }

  // Binance is the preferred crypto source when it is switched on; each venue and quote asset stays its own instrument.
  // 31 widely traded Binance spot pairs quoted in USDT (each checked as TRADING on Binance on 2026-12-18; TONUSDT was not and is left
  // out). Only the pair a visitor opens is loaded. Any other pair can be added from the live Binance pair list.
  var DEFAULT_BINANCE = ['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'DOGE', 'TRX', 'LINK', 'AVAX', 'DOT', 'LTC', 'BCH', 'XLM', 'SHIB', 'SUI', 'POL', 'UNI',
    'ATOM', 'ETC', 'NEAR', 'APT', 'ARB', 'OP', 'PEPE', 'FIL', 'ICP', 'HBAR', 'AAVE', 'INJ', 'RENDER'];
  var DEFAULT_WATCHLIST = DEFAULT_BINANCE.map(function (b) { return { id: b + 'USDT', source: 'binance', name: b + '/USDT', base: b, quote: 'USDT' }; }).concat([
    { id: 'BTC-USD', source: 'coinbase', name: 'Bitcoin / US Dollar' }, { id: 'ETH-USD', source: 'coinbase', name: 'Ether / US Dollar' }]);
  // Names for searching the Binance pair list by asset name (names only: the list of pairs itself always comes from Binance).
  var ASSET_NAMES = { BTC: 'Bitcoin', ETH: 'Ethereum', SOL: 'Solana', BNB: 'BNB', XRP: 'XRP', ADA: 'Cardano', DOGE: 'Dogecoin', TRX: 'TRON', DOT: 'Polkadot', LTC: 'Litecoin',
    LINK: 'Chainlink', AVAX: 'Avalanche', MATIC: 'Polygon', POL: 'Polygon', SHIB: 'Shiba Inu', BCH: 'Bitcoin Cash', XLM: 'Stellar', ATOM: 'Cosmos', UNI: 'Uniswap', ETC: 'Ethereum Classic',
    NEAR: 'NEAR Protocol', APT: 'Aptos', ARB: 'Arbitrum', OP: 'Optimism', TON: 'Toncoin', SUI: 'Sui', PEPE: 'Pepe', FIL: 'Filecoin', ICP: 'Internet Computer', HBAR: 'Hedera',
    AAVE: 'Aave', INJ: 'Injective', RENDER: 'Render' };
  var QUOTE_ORDER = ['USDT', 'USDC', 'FDUSD', 'USD', 'EUR', 'BTC', 'ETH', 'BNB', 'TRY', 'BRL', 'JPY', 'GBP'];
  var st = { watchlist: [], current: null, tf: '4h', data: null, analysis: null, chart: null, pollTimer: null, loadCtl: null, workers: {}, jobs: {}, jobSeq: 0, tab: 'matrix',
    history: 'standard', tmMode: 'strict', loadSeq: 0 };
  // History depth presets: pages of 300 candles per base timeframe, within the provider adapter's bar budget.
  var HISTORY_PRESETS = { standard: { label: 'Standard (900 h, 600 d)', h1: 3, d1: 2 }, extended: { label: 'Extended (3,000 h, 1,200 d)', h1: 10, d1: 4 }, maximum: { label: 'Maximum (9,000 h, 3,000 d)', h1: 30, d1: 10 } };
  var FALLBACK = { maxAnalysisBarsPerHorizon: 5000, maxBacktestBars: 20000 };
  function code(c, msg) { return Object.assign(new Error(msg || c), { code: c }); }

  /* ---------- Compute jobs: one worker per channel ('analysis', 'backtest'), each with its own timeout and cancellation.
   * Without Web Workers a bounded, cancellable fallback runs on the main thread. ---------- */
  // The worker URL keeps the page's ?v= version stamp; the worker passes it on to its own importScripts (no stale cached copies).
  function workerUrl() { return document.querySelector('script[src*="trading-intelligence/ui/app.js"]').src.replace('ui/app.js', 'core/compute-worker.js'); }
  function workerFor(channel) {
    if (st.noWorker || typeof Worker === 'undefined') { st.noWorker = true; return null; }
    if (st.workers[channel]) return st.workers[channel];
    try {
      var w = new Worker(workerUrl());
      w.onmessage = function (e) { var j = st.jobs[e.data.id]; if (!j) return; delete st.jobs[e.data.id]; clearTimeout(j.timer); if (e.data.status === 'succeeded') j.resolve(e.data); else j.reject(new Error(e.data.error)); };
      st.workers[channel] = w; return w;
    } catch (e) { st.noWorker = true; return null; }
  }
  function terminate(channel) { if (st.workers[channel]) { st.workers[channel].terminate(); delete st.workers[channel]; } }
  function runJob(kind, payload, timeoutMs, channel) {
    channel = channel || kind;
    var id = 'job' + (++st.jobSeq), w = workerFor(channel);
    if (!w) return runFallback(id, kind, payload, timeoutMs, channel);
    st.workerMode = 'web worker';
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { delete st.jobs[id]; terminate(channel); reject(code('timeout', 'Computation exceeded ' + timeoutMs / 1000 + ' s and was stopped')); }, timeoutMs);
      st.jobs[id] = { resolve: resolve, reject: reject, timer: timer, channel: channel };
      w.postMessage(Object.assign({ id: id, kind: kind }, payload));
    });
  }
  function runFallback(id, kind, payload, timeoutMs, channel) {
    st.workerMode = 'main-thread fallback (bounded)';
    return new Promise(function (resolve, reject) {
      var cancelled = false, t0 = performance.now();
      var timer = setTimeout(function () { cancelled = true; delete st.jobs[id]; reject(code('timeout', 'Computation exceeded ' + timeoutMs / 1000 + ' s and was stopped')); }, timeoutMs);
      st.jobs[id] = { resolve: resolve, reject: reject, timer: timer, channel: channel, cancel: function () { cancelled = true; } };
      function finish(out) { if (cancelled || !st.jobs[id]) return; delete st.jobs[id]; clearTimeout(timer); resolve({ result: out, elapsedMs: performance.now() - t0, fallback: true }); }
      if (kind === 'analysis') {
        var keys = Object.keys(payload.horizons), out = { horizons: {}, truncated: {} }, k = 0;
        (function step() { // one horizon per task, so the page stays responsive and can cancel between steps
          if (cancelled) return;
          if (k >= keys.length) return finish(out);
          var tf = keys[k++], b = payload.horizons[tf];
          if (b.length > FALLBACK.maxAnalysisBarsPerHorizon) { out.truncated[tf] = b.length; b = b.slice(-FALLBACK.maxAnalysisBarsPerHorizon); }
          out.horizons[tf] = { regime: b.length ? T.regime.evaluate(b) : null, indicators: b.length ? I.computeStandardSet(b) : null };
          setTimeout(step, 0);
        })();
      } else {
        var n = (payload.bars || []).length;
        if (n > FALLBACK.maxBacktestBars) { delete st.jobs[id]; clearTimeout(timer); return reject(code('limit', 'This period (' + n + ' bars) is too large to replay without background computation (limit ' + FALLBACK.maxBacktestBars + ' bars). Use a shorter period or a browser with Web Workers.')); }
        setTimeout(function () { if (cancelled) return; finish(kind === 'walkforward' ? BT.runWalkForward(payload.bars, payload.rules, payload.opts) : BT.run(payload.bars, payload.rules, payload.opts)); }, 30);
      }
    });
  }
  function cancelJobs(channel) {
    Object.keys(st.jobs).forEach(function (id) {
      var j = st.jobs[id]; if (channel && j.channel !== channel) return;
      clearTimeout(j.timer); if (j.cancel) j.cancel(); delete st.jobs[id]; j.reject(code('cancelled', 'cancelled'));
    });
    if (channel) terminate(channel); else Object.keys(st.workers).forEach(terminate);
  }

  /* ---------- Data loading ---------- */
  function cacheKey(inst, tf) { return [inst.source, inst.id, tf, 'not-applicable', C.SCHEMA_VERSION].join('|'); }
  function calendarOf(inst) { return inst && inst.calendar ? inst.calendar : '24x7'; }
  function deriveHorizons(base, calendar) {
    // Each horizon comes from the provider directly, or is aggregated (closed as of now) from the coarsest finer base
    // that divides it evenly, on the instrument's trading calendar. Weekly bars are only built from daily bars.
    var now = Date.now(), out = {};
    HORIZONS.forEach(function (tf) {
      if (base[tf]) { out[tf] = base[tf]; return; }
      // Without a verified session calendar there are no slots to aggregate into: other horizons are unavailable, never guessed
      // (for example, a UTC-midnight "day" is not the trading day of an OTC metal or a non-US exchange).
      if (calendar === 'provider') { out[tf] = null; return; }
      var src = Object.keys(base).filter(function (b) { return canDerive(b, tf); }).sort(function (a, b) { return C.TIMEFRAMES[b] - C.TIMEFRAMES[a]; })[0];
      out[tf] = src ? B.aggregate(base[src], tf, now, { calendar: calendar }) : null;
    });
    return out;
  }
  /* ---------- Live providers ----------
   * fetchSeries returns {tf: providerResult} for one instrument. Coinbase: 1h and 1d (4h and 1w are aggregated on the 24/7 calendar).
   * Twelve Data: 1h and 1d; for exchanges without a verified calendar here, 4h and 1w are fetched too (no aggregation without slots).
   * A poll asks for a few recent bars only. */
  var LIVE = { binance: true, coinbase: true, twelvedata: true };
  function emptyMessage() { return anyLive() ? 'Choose an instrument from the watchlist, add a Coinbase product id, or import a CSV file. Nothing loads until you choose.' : 'Live market data is switched off until the data rights are confirmed. Import a CSV file of data you have the rights to use to research it here.'; }
  function isLive(inst) { return !!(inst && LIVE[inst.source] && P.liveEnabled(inst.source)); }
  function anyLive() { return P.liveEnabled('binance') || P.liveEnabled('coinbase') || P.liveEnabled('twelvedata'); }
  function liveOffMessage(inst) { return 'Live ' + (inst.source === 'twelvedata' ? 'stock data (Twelve Data)' : inst.source === 'binance' ? 'crypto data (Binance)' : 'crypto data (Coinbase)') + ' is switched off until the data rights are confirmed. Research works on your own data: use Import CSV.'; }
  function pollMs(inst) { return inst.source === 'twelvedata' ? P.TWELVE.pollMs : 60000; }
  function fetchSeries(inst, poll, signal, prog) {
    var preset = HISTORY_PRESETS[st.history] || HISTORY_PRESETS.standard;
    if (inst.source === 'coinbase') {
      return Promise.all([P.coinbaseCandles(inst.id, '1h', poll ? 1 : preset.h1, { signal: signal, onProgress: prog }), P.coinbaseCandles(inst.id, '1d', poll ? 1 : preset.d1, { signal: signal })])
        .then(function (r) { return { '1h': r[0], '1d': r[1] }; });
    }
    if (inst.source === 'binance') {
      // Native Binance candles for 30m, 1h, 4h and 1d (1,000 per request, paged); 2h, 6h, 8h, 12h, 1w and 1M are aggregated on the
      // 24/7 calendar (verified equal to Binance's own 2h..1M candles, tests/trading/live_binance_check.js). A poll asks for 3 bars each.
      var hb = poll ? 3 : preset.h1 * 300, db = poll ? 3 : preset.d1 * 300, bo = { signal: signal, quoteAsset: inst.quote || null }, res = {}, done = 0;
      var tfs = [['30m', hb], ['1h', hb], ['4h', hb], ['1d', db]];
      // The four series are independent: requested in parallel (each one pages sequentially); about 8 of 6,000 weight per minute.
      return Promise.all(tfs.map(function (x) {
        return P.binanceCandles(inst.id, x[0], Object.assign({ bars: x[1] }, bo)).then(function (r) { res[x[0]] = r; done++; if (prog) prog(done / tfs.length); if (!inst.quote && r.bars[0]) inst.quote = r.bars[0].currency; });
      })).then(function () { return res; });
    }
    if (inst.source === 'twelvedata') {
      if (!st.tdKey) return Promise.reject(Object.assign(new Error('no key'), { code: 'nokey' }));
      var o = { apiKey: st.tdKey, signal: signal, perMinute: st.tdPerMinute || P.TWELVE.perMinute }, size = function (pages) { return poll ? 30 : Math.min(P.TWELVE.maxOutput, pages * 300); };
      var out = {};
      if (prog) prog(0.1);
      return P.twelveDataCandles(inst.id, '1h', Object.assign({ outputsize: size(preset.h1) }, o)).then(function (r) {
        out['1h'] = r; if (prog) prog(0.4);
        return P.twelveDataCandles(inst.id, '1d', Object.assign({ outputsize: size(preset.d1) }, o));
      }).then(function (r) {
        out['1d'] = r; if (prog) prog(0.6);
        if (out['1h'].calendar !== 'provider') return out;
        return P.twelveDataCandles(inst.id, '4h', Object.assign({ outputsize: size(preset.h1) }, o)).then(function (r2) {
          out['4h'] = r2; if (prog) prog(0.8);
          return P.twelveDataCandles(inst.id, '1w', Object.assign({ outputsize: size(preset.d1) }, o));
        }).then(function (r3) { out['1w'] = r3; return out; });
      });
    }
    return Promise.reject(Object.assign(new Error('not a live source'), { code: 'http' }));
  }
  function liveCalendar(series) { var any = series['1h'] || series['1d']; return any && any.calendar ? any.calendar : '24x7'; }
  function loadCoinbase(inst) { return loadLive(inst); } // kept name for older callers
  function loadLive(inst) {
    if (st.loadCtl) st.loadCtl.abort();
    var ctl = st.loadCtl = new AbortController(), seq = ++st.loadSeq, preset = HISTORY_PRESETS[st.history] || HISTORY_PRESETS.standard;
    var mine = function () { return st.loadSeq === seq && st.current === inst && !ctl.signal.aborted; }; // ignore late answers for anything else
    setState('loading');
    var prog = function (p) { if (mine()) $('tis-progress').style.width = Math.round(p * 100) + '%'; };
    var TFS = ['1h', '1d', '4h', '1w', '30m'];
    // Show cached bars first (labelled as cached), then refresh. The refresh is MERGED into the cached history, so first observation
    // times and revision versions survive reloads (they are the evidence for point-in-time replay).
    var usable = function (x) { return x && Array.isArray(x.bars) && x.bars.length; };
    var cached = Promise.all(TFS.map(function (tf) { return S.get('cache', cacheKey(inst, tf)); })).then(function (c) {
      if (mine() && usable(c[0]) && usable(c[1]) && (!st.data || st.data.inst !== inst)) {
        var base = {}; TFS.forEach(function (tf, i) { if (usable(c[i])) base[tf] = c[i].bars; });
        if (inst.source === 'twelvedata') { inst.calendar = c[0].bars[0].calendar || 'provider'; inst.assetClass = 'equity'; }
        applyData(inst, base, Object.assign({}, c[0].source, { dataStatus: 'cached', cachedAtUtc: c[0].savedAtUtc }), (c[0].gaps || []).concat(c[1].gaps || []), true);
      }
      return c;
    }).catch(function () { return [null, null, null, null]; });
    return Promise.all([fetchSeries(inst, false, ctl.signal, prog), cached])
      .then(function (r) {
        if (!mine()) return;
        var series = r[0], c = r[1] || [], base = {}, merged = {}, revs = 0, gaps = [], invalid = 0, conflicts = 0, received = {};
        if (inst.source === 'twelvedata') { inst.calendar = liveCalendar(series); inst.assetClass = 'equity'; }
        TFS.forEach(function (tf, i) {
          if (!series[tf]) return;
          var m = merged[tf] = mergeWithHistory(c[i], series[tf].bars);
          persistSeries(inst, tf, m, series[tf].source);
          base[tf] = m.bars; revs += m.revisions.length; gaps = gaps.concat(m.gaps); invalid += series[tf].invalid.length + m.invalid.length; conflicts += series[tf].conflicts.length; received[tf] = series[tf].bars.length;
        });
        var src = Object.assign({}, series['1h'].source, { history: { preset: st.history, label: preset.label, barsReceived: received, barsKept: Object.keys(base).reduce(function (o, tf) { o[tf] = base[tf].length; return o; }, {}),
          budget: inst.source === 'twelvedata' ? { maxBars: P.TWELVE.maxOutput, maxPages: 1, perMinute: st.tdPerMinute || P.TWELVE.perMinute, perDay: P.TWELVE.perDay } : inst.source === 'binance' ? { maxBars: preset.h1 * 300, perRequest: P.BINANCE.maxLimit, weightLimitPerMinute: P.BINANCE.weightLimit } : P.HISTORY } });
        if (inst.source === 'twelvedata') { st.tdUsedToday = (st.tdUsedToday || 0) + Object.keys(series).length; saveTdUsage(); }
        applyData(inst, base, src, gaps, false, { invalid: invalid, conflicts: conflicts, coverage: merged['1h'].coverage });
        if (revs) setNotice('warn', 'Since the last visit the provider revised ' + revs + ' closed candle(s). Each version is kept; replays use the version known at the time.');
        schedulePoll(inst); afterLiveLoad(inst);
      })
      .catch(function (e) { if (e.code === 'cancelled' || !mine()) return; showLoadError(e, inst); });
  }
  // Merge a fresh provider series into the stored history (keeps first observations and versions; bounded by the version budget).
  function mergeWithHistory(cachedEntry, freshBars) {
    var old = cachedEntry && Array.isArray(cachedEntry.bars) ? cachedEntry.bars : [];
    var m = B.mergeRefresh(old, freshBars, { maxVersions: S.LIMITS.maxVersionsPerBar });
    if (m.bars.length > S.LIMITS.maxCacheBars) { m.bars = m.bars.slice(-S.LIMITS.maxCacheBars); m.trimmed = true; }
    return m;
  }
  function persistSeries(inst, tf, m, source) {
    S.put('cache', cacheKey(inst, tf), { bars: m.bars, gaps: m.gaps, source: source, savedAtUtc: new Date().toISOString() }, S.gen())
      .then(function () { return S.pruneCache(); }).then(function (r) { if (r && r.evicted) st.cacheEvicted = (st.cacheEvicted || 0) + r.evicted; }).catch(storageWarn);
  }
  // Revision history of the loaded series, from the versions stored with each candle (persists across reloads).
  function revisionsOf(base) {
    var out = [];
    Object.keys(base || {}).forEach(function (tf) {
      (base[tf] || []).forEach(function (b) {
        var v = b.versions || []; for (var k = 1; k < v.length; k++) out.push({ timeframe: tf, openTimeUtc: b.openTimeUtc, versionId: v[k].versionId, detectedAtUtc: v[k].firstObservedAtUtc, lastSeenUtc: v[k].lastObservedAtUtc, previous: v[k - 1], current: v[k], dropped: (b.droppedVersions || []).length });
      });
    });
    return out.sort(function (a, b) { return a.detectedAtUtc < b.detectedAtUtc ? -1 : 1; });
  }
  function storageWarn() { setNotice('warn', 'Could not save to local storage (it may be full). Export your data and clear the cache in the Data tab.'); }
  function schedulePoll(inst, delayMs) {
    clearTimeout(st.pollTimer);
    st.pollTimer = setTimeout(function () {
      if (st.current !== inst) return; // another instrument is open: this poll ends
      if (document.visibilityState !== 'visible' || !navigator.onLine) return schedulePoll(inst);
      if (inst.source === 'twelvedata' && (st.tdUsedToday || 0) >= P.TWELVE.perDay - 20) { renderFreshness(); return schedulePoll(inst); } // keep a reserve of the daily plan
      var seq = st.loadSeq;
      fetchSeries(inst, true, null, null).then(function (series) {
        if (st.current !== inst || st.loadSeq !== seq || !st.data || st.data.inst !== inst) return;
        // Merge with revision detection and recompute gaps and coverage on the merged series.
        var base = Object.assign({}, st.data.base), gaps = [], revs = 0, invalid = 0, conflicts = 0, cov = null;
        Object.keys(series).forEach(function (tf) {
          var m = mergeWithHistory({ bars: st.data.base[tf] || [] }, series[tf].bars);
          persistSeries(inst, tf, m, series[tf].source);
          base[tf] = m.bars; gaps = gaps.concat(m.gaps); revs += m.revisions.length; invalid += m.invalid.length; conflicts += m.conflicts.length; if (tf === '1h') cov = m.coverage;
        });
        if (inst.source === 'twelvedata') { st.tdUsedToday = (st.tdUsedToday || 0) + Object.keys(series).length; saveTdUsage(); }
        var src = Object.assign({}, series['1h'].source, { history: st.data.source.history });
        applyData(inst, base, src, gaps, false, { invalid: invalid, conflicts: conflicts, coverage: cov });
        if (revs) setNotice('warn', 'The provider revised ' + revs + ' closed candle(s). Each version is kept; replays use the version known at the time (Data & sources).');
        st.retry = 0; schedulePoll(inst); if (inst.source === 'binance') loadBinance24h(inst);
      }).catch(function (e) { if (e && e.retryAfterMs) { renderFreshness(); clearTimeout(st.pollTimer); st.pollTimer = setTimeout(function () { schedulePoll(inst); }, Math.min(3 * 864e5, e.retryAfterMs + 1000)); return; } st.retry = (st.retry || 0) + 1; renderFreshness(); clearTimeout(st.pollTimer); st.pollTimer = setTimeout(function () { schedulePoll(inst); }, Math.min(300000, 15000 * Math.pow(2, st.retry))); });
    }, delayMs != null ? delayMs : pollMs(inst));
  }
  /* ---------- Binance extras: 24h statistics, live stream for the forming candle, pair list ---------- */
  function afterLiveLoad(inst) { if (inst.source !== 'binance' || st.current !== inst) return; loadBinance24h(inst); startStream(inst); }
  function loadBinance24h(inst) {
    P.binanceTicker24h(inst.id).then(function (t) {
      if (st.current !== inst) return;
      st.bn24 = { changePct: +t.priceChangePercent, high: +t.highPrice, low: +t.lowPrice, quoteVolume: +t.quoteVolume, trades: t.count, closeTimeUtc: new Date(t.closeTime).toISOString() };
      renderQuote();
    }).catch(function () {});
  }
  function bnStreamTf() { return ['30m', '1h', '4h', '1d'].indexOf(st.tf) >= 0 ? st.tf : '1h'; }
  function stopStream() { if (st.streamH) { st.streamH.stop(); st.streamH = null; } st.stream = null; }
  function startStream(inst) {
    stopStream();
    if (inst.source !== 'binance' || !P.liveEnabled('binance') || st.current !== inst) return;
    var tf = bnStreamTf(), mine = { tf: tf, status: 'connecting', info: {}, updates: 0, lastAt: null };
    st.stream = mine;
    st.streamH = P.binanceStream(inst.id, tf, {
      onStatus: function (s, info) { if (st.stream !== mine) return; mine.status = s; mine.info = info || {}; renderFreshness(); },
      onCandle: function (k) { if (st.stream !== mine || st.current !== inst || !st.data || st.data.inst !== inst) return; applyStreamCandle(inst, tf, k, mine); },
      // A streamed candle has closed: confirmed history comes from REST, so refresh over REST shortly (never from the stream).
      onClosed: function () { if (st.stream === mine && st.current === inst) schedulePoll(inst, 1500); }
    });
  }
  // The forming candle only: replaces the provisional newest bar (same open) or appends the next slot. Closed candles, gaps and
  // anything older are ignored here and left to the REST refresh. Analysis and running backtests are not touched.
  function applyStreamCandle(inst, tf, k, mine) {
    var arr = st.data.base[tf]; if (!arr || !arr.length || k.closed) return;
    var last = arr[arr.length - 1], lastOpen = Date.parse(last.openTimeUtc);
    var nextOpen = B.nextSlotMs(lastOpen, tf, '24x7');
    if (!(k.openMs === lastOpen && last.status === 'provisional') && !(k.openMs === nextOpen && last.status === 'closed')) return;
    var bar = B.makeBar({ instrumentId: inst.id, venue: 'Binance', timeframe: tf, currency: last.currency, adjustment: 'not-applicable', sourceId: 'binance-spot-stream', observedAtUtc: k.eventTimeUtc },
      k.openMs, k.open, k.high, k.low, k.close, k.volume, Date.now());
    if (bar.status !== 'provisional') return;
    bar.ext = k.ext;
    if (k.openMs === lastOpen) arr[arr.length - 1] = bar; else arr.push(bar);
    mine.updates++; mine.lastAt = Date.now();
    if (!st.streamRenderAt || Date.now() - st.streamRenderAt > 1000) { st.streamRenderAt = Date.now(); renderQuote(); if (!st.tmChart && st.tf === tf) renderChart(); renderFreshness(); }
  }
  function bnSearchLabel(x) { return (ASSET_NAMES[x.base] ? ASSET_NAMES[x.base] + ' · ' : '') + x.base + '/' + x.quote; }
  // Binance spot pairs from /api/v3/exchangeInfo, kept on this device for 24 h (symbol, base and quote only).
  function loadBinanceSymbols(force) {
    if (!P.liveEnabled('binance')) return Promise.resolve(null);
    if (st.bnSymbols && !force) return Promise.resolve(st.bnSymbols);
    if (st.bnSymbolsLoading) return st.bnSymbolsLoading;
    st.bnSymbolsLoading = S.get('settings', 'binance-symbols').catch(function () { return null; }).then(function (c) {
      if (!force && c && Array.isArray(c.symbols) && c.symbols.length && Date.now() - Date.parse(c.fetchedAtUtc) < P.BINANCE.symbolsTtlMs) return c;
      return P.binanceSymbols().then(function (r) { S.put('settings', 'binance-symbols', r, S.gen()).catch(function () {}); return r; });
    }).then(function (r) {
      st.bnSymbolsLoading = null;
      var rank = function (q) { var i = QUOTE_ORDER.indexOf(q); return i < 0 ? 99 : i; };
      r.symbols.sort(function (a, b) { return (ASSET_NAMES[a.base] ? 0 : 1) - (ASSET_NAMES[b.base] ? 0 : 1) || rank(a.quote) - rank(b.quote) || (a.base < b.base ? -1 : a.base > b.base ? 1 : 0); });
      st.bnSymbols = r; st.bnBySymbol = {}; r.symbols.forEach(function (x) { st.bnBySymbol[x.symbol] = x; });
      var dl = $('tis-symbols'); if (dl) { clear(dl); r.symbols.forEach(function (x) { dl.appendChild(h('option', { value: x.symbol, label: bnSearchLabel(x) })); }); }
      return r;
    }, function (e) { st.bnSymbolsLoading = null; throw e; });
    return st.bnSymbolsLoading;
  }
  /* Twelve Data key and usage (the key is the visitor's own; it never leaves this device except to api.twelvedata.com). */
  var TD_KEY = 'secret|twelvedata-api-key';
  function todayUtc() { return new Date().toISOString().slice(0, 10); }
  function saveTdUsage() { S.put('settings', 'twelvedata-usage', { day: todayUtc(), used: st.tdUsedToday || 0 }, S.gen()).catch(function () {}); }
  function loadTdSettings() {
    return Promise.all([S.get('settings', TD_KEY), S.get('settings', 'twelvedata-usage'), S.get('settings', 'twelvedata-per-minute')]).then(function (r) {
      st.tdKey = typeof r[0] === 'string' && r[0] ? r[0] : null;
      st.tdUsedToday = r[1] && r[1].day === todayUtc() ? r[1].used : 0;
      st.tdPerMinute = Number.isInteger(r[2]) && r[2] >= 1 && r[2] <= 1000 ? r[2] : P.TWELVE.perMinute;
    }).catch(function () {});
  }
  function showLoadError(e, inst) {
    var msg = e.code === 'quota' ? 'The provider rate limit was reached. Cached data stays usable; try again in a minute.'
      : e.code === 'timeout' ? 'The provider did not answer in time.'
      : e.code === 'empty' ? 'The provider returned no data for ' + inst.id + '. Check the id; the provider may not list it' + (inst.source === 'twelvedata' ? ' on your plan.' : '.')
      : e.code === 'nokey' ? 'Stocks need your own Twelve Data API key (free sign-up at twelvedata.com). Add it in Data & sources; it is stored only on this device.'
      : e.code === 'auth' ? 'Twelve Data refused the API key: ' + e.message + ' Check the key in Data & sources.'
      : e.code === 'region' ? 'Binance market data is not available from your location (' + e.message + '). It is not worked around: choose another source.'
      : e.code === 'banned' ? 'Binance has temporarily blocked requests from this network after too many requests; nothing is sent until the wait ends (' + Math.ceil((e.retryAfterMs || 0) / 60000) + ' min).'
      : e.code === 'notfound' && inst.source === 'binance' ? inst.id + ' is not a Binance spot pair. Search the pair list (for example BTCUSDT, ETHUSDC).'
      : e.code === 'notfound' ? 'Twelve Data could not find ' + inst.id + ' (' + e.message + '). Use the form SYMBOL or SYMBOL:EXCHANGE, for example VOD:LSE; some exchanges need a paid plan.'
      : e.code === 'network' ? (navigator.onLine ? 'The data provider could not be reached from this browser (network, CORS or an ad/privacy blocker).' : 'You are offline.')
      : e.code === 'http' ? 'The provider refused the request (' + e.message + '). The symbol may not exist on this venue.'
      : 'Data could not be loaded: ' + e.message;
    if (st.data && st.data.inst === inst) { setNotice('err', msg + ' Showing earlier data, marked as cached.'); st.data.source.dataStatus = 'cached'; renderFreshness(); return; }
    setState('error', msg, function () { loadCoinbase(inst); });
    // Explicit fallback (never silent): offer the Coinbase USD pair of the same base asset, clearly labelled as a different instrument.
    if (inst.source === 'binance' && inst.base && P.liveEnabled('coinbase') && ['network', 'region', 'banned', 'quota', 'timeout', 'server'].indexOf(e.code) >= 0) {
      var alt = { id: inst.base + '-USD', source: 'coinbase', name: inst.base + ' / US Dollar' };
      $('tis-state').querySelector('.tis-empty').appendChild(h('button', { class: 'tis-btn', type: 'button', id: 'tis-fallback', onclick: function () {
        if (!st.watchlist.some(function (w) { return w.id === alt.id && w.source === 'coinbase'; })) { st.watchlist.push(alt); saveWatchlist(); }
        select(st.watchlist.filter(function (w) { return w.id === alt.id && w.source === 'coinbase'; })[0]);
      }, text: 'Open ' + alt.id + ' on Coinbase instead (different exchange, quoted in USD not ' + (inst.quote || 'the Binance quote asset') + ')' }));
    }
  }

  function applyData(inst, base, source, gaps, fromCache, quality, revisions) {
    if (inst !== st.current) return; // never show data for an instrument the user has left
    var sameInstrument = st.data && st.data.inst === inst;
    var hz = deriveHorizons(base, calendarOf(inst));
    st.data = { inst: inst, base: base, horizons: hz, source: source, gaps: gaps || [], fromCache: fromCache, quality: quality || {}, loadedAt: Date.now(), revisions: revisionsOf(base) };
    setState('ready'); renderWatchlist(); renderQuote(); renderChart(); renderFreshness();
    // A refresh of the same instrument must not rebuild tabs with forms or results the user is working in.
    if (sameInstrument) refreshDisplayTab(); else renderTab();
    analyse();
  }
  // Tabs that only display computed data can be rebuilt on every update; Risk, Backtest, Journal and Events keep their state.
  function refreshDisplayTab() { if (st.tab === 'matrix' || st.tab === 'data') renderTab(); }

  /* ---------- Analysis (as of now: every bar used was received by this app or has a stated availability) ---------- */
  function closedByHorizon() {
    var out = {}, now = Date.now(), excluded = {};
    // Every chart timeframe is analysed (not only the decision horizons), so the inspector and the bias card follow the chart.
    HORIZONS.forEach(function (tf) {
      var b = st.data.horizons[tf]; if (!b || !b.length) { if (DECISION.indexOf(tf) < 0) return; b = []; }
      var all = B.closedAsOf(b, now, { mode: 'strict' }), complete = all.filter(function (x) { return x.complete !== false; });
      out[tf] = complete; excluded[tf] = all.length - complete.length;
    });
    st.incompleteExcluded = excluded;
    return out;
  }
  function analyse() {
    if (!st.data) return;
    cancelJobs('analysis'); // only the analysis channel: a running backtest is never cancelled by a data refresh
    var inst = st.data.inst, t0 = performance.now(), horizons = closedByHorizon();
    $('tis-inspector-body').setAttribute('aria-busy', 'true');
    runJob('analysis', { horizons: horizons }, 10000, 'analysis').then(function (r) {
      if (!st.data || st.data.inst !== inst) return;
      // The fallback analyses at most the most recent N bars per horizon: record exactly what was analysed.
      Object.keys(r.result.truncated || {}).forEach(function (tf) { horizons[tf] = horizons[tf].slice(-FALLBACK.maxAnalysisBarsPerHorizon); });
      st.analysis = { inst: inst, horizons: r.result.horizons, closed: horizons, elapsedMs: r.elapsedMs, roundTripMs: performance.now() - t0, asOfUtc: new Date().toISOString(), fallback: !!r.fallback, truncated: r.result.truncated || {} };
      $('tis-inspector-body').removeAttribute('aria-busy');
      if (r.fallback && !st.fallbackNoticed) { st.fallbackNoticed = true; setNotice('warn', 'Background computation is unavailable in this browser, so analysis runs on the main thread in small steps and uses at most the latest ' + FALLBACK.maxAnalysisBarsPerHorizon.toLocaleString('en-US') + ' bars per horizon; replays are limited to ' + FALLBACK.maxBacktestBars.toLocaleString('en-US') + ' bars.'); }
      renderInspector(); refreshDisplayTab();
      if (!st.tmChart) renderChart(); // draws the support / resistance lines of the new analysis
    }).catch(function (e) { if (e.code === 'cancelled') return; setNotice('err', 'Analysis failed: ' + e.message + '. Charts stay usable.'); });
  }

  /* ---------- Rendering ---------- */
  function setNotice(kind, text) { var n = $('tis-notice-area'); clear(n); if (text) n.appendChild(h('div', { class: 'tis-note ' + kind, role: kind === 'err' ? 'alert' : 'status' }, [text])); }
  function setState(s, msg, retry) {
    $('tis-chart-wrap').hidden = s !== 'ready'; $('tis-skel').hidden = s !== 'loading'; $('tis-state').hidden = s === 'ready' || s === 'loading';
    $('tis-progress').parentNode.hidden = s !== 'loading';
    if (s === 'loading') { $('tis-progress').style.width = '0%'; announce('Loading market data'); }
    if (s === 'error' || s === 'empty') {
      var box = clear($('tis-state'));
      box.appendChild(h('div', { class: 'tis-empty', role: s === 'error' ? 'alert' : null }, [h('b', { text: s === 'error' ? 'No data loaded' : 'No instrument selected' }), h('p', { text: msg || '' }),
        retry ? h('button', { class: 'tis-btn pri', type: 'button', onclick: retry, text: 'Retry' }) : null,
        s === 'empty' ? h('div', { class: 'tis-quickpick', role: 'group', 'aria-label': 'Open an instrument' }, st.watchlist.filter(function (w) { return (w.source === 'coinbase' || w.source === 'binance') && P.liveEnabled(w.source); }).slice(0, 4).map(function (w) { return h('button', { class: 'tis-btn pri', type: 'button', onclick: function () { select(w); }, text: w.id }); })) : null,
        ' ', h('button', { class: 'tis-btn', type: 'button', onclick: openImport, text: 'Import a CSV file' })]));
    }
  }
  function renderAll() { renderWatchlist(); renderQuote(); renderChart(); renderFreshness(); renderTab(); }
  function renderWatchlist() {
    var ul = clear($('tis-watch-list'));
    if (!st.watchlist.length) ul.appendChild(h('li', { class: 'tis-watch-empty', text: 'Nothing here yet. Import a CSV file to start.' }));
    st.watchlist.forEach(function (w) {
      ul.appendChild(h('li', null, [h('button', { type: 'button', 'aria-current': st.current && st.current.id === w.id && st.current.source === w.source ? 'true' : 'false', onclick: function () { select(w); } }, [
        h('span', null, [h('b', { class: 'tis-m', text: w.id }), h('small', { text: (w.source === 'csv' ? 'Imported file' : w.source === 'twelvedata' ? 'Twelve Data · stock' : w.source === 'binance' ? 'Binance · crypto · ' + (w.quote || '') : 'Coinbase · crypto') })]),
        w.source === 'csv' ? h('span', { class: 'tis-chip imported', text: '▣ file' }) : P.liveEnabled(w.source) ? h('span', { class: 'tis-chip delayed', text: '◐ polled' }) : h('span', { class: 'tis-chip na', text: '⊘ off' })])]));
    });
  }
  function compactNum(x) { var a = Math.abs(x); return a >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : a >= 1e4 ? (x / 1e3).toFixed(1) + 'K' : fmt(x, 0); }
  // Compact quote: pair, last price and change on one line; source, quote currency, session and (Binance) 24h statistics on one
  // small line. Adjustment and price basis are in the tooltip and in Data & sources.
  function renderQuote() {
    var d = st.data, q = clear($('tis-quote'));
    if (!d) return;
    var bars = d.horizons[st.tf] || [], last = bars[bars.length - 1], prev = bars[bars.length - 2];
    var ch = last && prev ? last.close - prev.close : null;
    q.appendChild(h('h2', { text: d.inst.name || d.inst.id }));
    if (last) {
      q.appendChild(h('span', { class: 'tis-price', text: fmt(last.close) }));
      if (ch !== null) q.appendChild(h('span', { class: 'tis-q-chg ' + dirClass(ch), text: (ch > 0 ? '+' : '') + fmt(ch, Math.abs(last.close) >= 1000 ? 2 : Math.abs(last.close) >= 1 ? 4 : 6) + ' (' + (ch / prev.close * 100).toFixed(2) + '%) vs previous ' + st.tf + ' bar' }));
    }
    var full = [d.source.venue, last ? last.currency : '', d.source.adjustment || '', d.source.session || '', d.source.priceBasis || ''].filter(Boolean).join(' · ');
    var meta = h('div', { class: 'tis-q-meta', title: full }, [[d.source.venue, last ? last.currency : '', d.source.session || ''].filter(Boolean).join(' · ')]);
    if (d.inst.source === 'binance' && st.bn24) {
      var b = st.bn24;
      meta.appendChild(h('span', { id: 'tis-bn24', text: ' · 24h ' + (b.changePct >= 0 ? '+' : '') + b.changePct.toFixed(2) + '% · H ' + fmt(b.high) + ' · L ' + fmt(b.low) + ' · Vol ' + compactNum(b.quoteVolume) + ' ' + (last ? last.currency : '') + ' · ' + compactNum(b.trades) + ' trades' }));
    }
    q.appendChild(meta);
  }
  function renderChart() {
    var d = st.data; if (!d) return;
    var bars = d.horizons[st.tf];
    if (!bars || !bars.length) { setState('error', st.tf + ' is not available for this source.'); return; }
    var closes = bars.map(function (b) { return b.close; });
    var overlays = [{ label: 'EMA9', values: I.ema(closes, 9), color: 's1' }, { label: 'EMA21', values: I.ema(closes, 21), color: 's2', dash: [5, 3] }];
    var cmp = compareOverlay(bars); if (cmp) overlays.push(cmp);
    // Next confirmed support / resistance of the decision horizon, drawn as dashed horizontal lines.
    var sr = srLevels(); if (sr) { if (sr.resistance) overlays.push({ label: 'Resistance', values: bars.map(function () { return sr.resistance.price; }), color: 'bear', dash: [2, 4] });
      if (sr.support) overlays.push({ label: 'Support', values: bars.map(function () { return sr.support.price; }), color: 'bull', dash: [2, 4] });
      if (sr.bos && sr.bos.chochLevel) overlays.push({ label: 'CHoCH', values: bars.map(function () { return sr.bos.chochLevel.price; }), color: sr.bos.direction === 'up' ? 'bear' : 'bull', dash: [8, 4] }); }
    $('tis-compare-legend').textContent = cmp ? cmp.label + ' (cached ' + utcShort(st.compare.savedAtUtc) + ' UTC)' : '';
    st.tmChart = false; $('tis-tm-back').hidden = true;
    st.chart.setData(bars, overlays, d.gaps.filter(function (g) { return bars.some(function (b) { return b.openTimeUtc === g.beforeUtc; }); }));
    populateCompare(); refreshNotes();
    $('tis-canvas').setAttribute('aria-label', 'Price chart of ' + d.inst.id + ', ' + st.tf + ' bars');
    $('tis-chart-caption').textContent = 'Candlestick chart of ' + d.inst.id + ', ' + st.tf + ' bars, ' + bars.length + ' bars, last ' + T.chart.utc(bars[bars.length - 1].openTimeUtc) + '. Use left and right arrow keys to read each bar.';
    var hz = $('tis-tf').querySelectorAll('button');
    hz.forEach(function (b) { var tf = b.getAttribute('data-tf'); b.setAttribute('aria-pressed', tf === st.tf ? 'true' : 'false'); b.disabled = !d.horizons[tf] || !d.horizons[tf].length; b.title = b.disabled ? tf + ' not available for this source' : (tf === '30m' ? 'Display only, not a decision horizon' : ''); });
  }
  /* Freshness from what was actually measured: when the newest closed candle closed, and when the provider last answered.
   * No fixed latency is claimed: the provider does not state one. */
  function freshness() {
    var d = st.data; if (!d) return null;
    var bars = d.horizons[st.tf] || [], closed = bars.filter(function (b) { return b.status === 'closed'; }), lastClosed = closed[closed.length - 1] || null;
    var recv = d.source.receivedAtUtc ? Date.parse(d.source.receivedAtUtc) : null;
    var candleAge = lastClosed ? Date.now() - Date.parse(lastClosed.closeTimeUtc) : null;
    var live = d.source.dataStatus === 'polled';
    var stalePoll = live && recv && Date.now() - recv > Math.max(5 * 60000, 2.5 * pollMs(d.inst));
    // Candle staleness is judged against the trading calendar: on the NYSE calendar the newest candle is compared with the latest slot
    // that has closed (so nights, weekends and holidays are not stale); without a verified calendar only the poll age can be judged.
    var cal = calendarOf(d.inst), staleCandle = false, expectedLast = null, marketClosed = null;
    if (live && lastClosed) {
      if (cal === '24x7') staleCandle = candleAge > 2 * C.TIMEFRAMES[st.tf];
      else if (cal === 'xnys') {
        var now = Date.now(), slots = B.expectedSlots(st.tf, 'xnys', now - 20 * 864e5, now).filter(function (t) { return B.CALENDARS.xnys.bucketEnd(t, st.tf) <= now; });
        expectedLast = slots.length ? slots[slots.length - 1] : null;
        staleCandle = expectedLast !== null && Date.parse(lastClosed.openTimeUtc) < expectedLast - 2 * C.TIMEFRAMES[st.tf];
        var sess = B.CALENDARS.xnys.session(now); marketClosed = !sess || now < sess.open || now >= sess.close;
      }
    }
    return { recv: recv, lastClosed: lastClosed, candleAge: candleAge, stale: stalePoll || staleCandle, stalePoll: stalePoll, staleCandle: staleCandle, marketClosed: marketClosed, calendarUnverified: cal === 'provider' };
  }
  function dur(ms) { var m = Math.round(ms / 60000); return m < 1 ? 'under 1 min' : m < 120 ? m + ' min' : m < 2880 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; }
  function renderFreshness() {
    var d = st.data, el = clear($('tis-fresh'));
    if (!d) return;
    var f = freshness(), s = d.source.dataStatus, candle = f.lastClosed ? 'last candle closed ' + dur(f.candleAge) + ' ago' : 'no closed candle';
    var chip = !navigator.onLine && s !== 'imported' ? h('span', { class: 'tis-chip err', text: '✕ Offline · showing earlier data · ' + candle })
      : f.stale ? h('span', { class: 'tis-chip stale', title: f.stalePoll ? 'The provider has not answered for over 5 minutes' : 'The newest closed candle is older than two bars', text: '⚠ Stale · ' + candle + (f.recv ? ' · checked ' + ago(f.recv) : '') })
      : s === 'imported' ? h('span', { class: 'tis-chip imported', text: '▣ Imported file' })
      : s === 'cached' ? h('span', { class: 'tis-chip', text: '○ Cached · saved ' + (d.source.cachedAtUtc ? ago(Date.parse(d.source.cachedAtUtc)) : 'earlier') + ' · ' + candle })
      : h('span', { class: 'tis-chip delayed', title: d.source.delayNote || '', text: '◐ Polled · ' + candle + (f.recv ? ' · checked ' + ago(f.recv) : '') + (f.marketClosed ? ' · market closed' : '') + (f.calendarUnverified ? ' · market hours not verified' : '') });
    el.appendChild(chip);
    if (st.stream && d.inst.source === 'binance') {
      var ss = st.stream, txt = ss.status === 'open' ? '● Live stream · forming ' + ss.tf + ' candle' + (ss.lastAt ? ' · updated ' + ago(ss.lastAt) : '')
        : ss.status === 'connecting' ? '◌ Live stream connecting' : ss.status === 'reconnecting' ? '◌ Live stream reconnecting' + (ss.info.attempt ? ' (attempt ' + ss.info.attempt + ')' : '')
        : ss.status === 'stale' ? '⚠ Live stream stale · reconnecting' : ss.status === 'closed' ? null : '○ Live stream unavailable · polling every 60 s';
      if (txt) el.appendChild(h('span', { class: 'tis-chip ' + (ss.status === 'open' ? 'delayed' : ss.status === 'stale' ? 'stale' : ''), id: 'tis-stream', text: txt }));
    }
  }
  function groupRow(name, v) {
    var w = v === null ? 0 : Math.abs(v) * 50, left = v === null ? 50 : v >= 0 ? 50 : 50 - w;
    return h('div', { class: 'tis-grp' }, [h('span', { text: name }), h('div', { class: 'tis-bar', role: 'img', 'aria-label': name + ' ' + (v === null ? 'unavailable' : v.toFixed(2)) }, [h('i', { style: 'left:' + left + '%;width:' + w + '%;background:var(' + (v === null ? '--tis-grid' : v >= 0 ? '--tis-bull' : '--tis-bear') + ')' })]),
      h('b', { class: v === null ? '' : dirClass(v), text: v === null ? 'n/a' : (v > 0 ? '+' : '') + v.toFixed(2) })]);
  }
  /* Position bias card (regime.outlook, bias-1.0.0): long / short / no clear bias from the indicators, the current trend's range,
   * the closing prices that would end it, and how long past trends in the same data lasted. Explained, not advice or a forecast. */
  function srLevels() {
    var a = st.analysis, tf = inspectTf(); if (!a || !a.closed || !a.closed[tf] || !a.closed[tf].length || !a.horizons[tf] || !a.horizons[tf].regime) return null;
    if (a.outlookTf !== tf || a.outlook === undefined) { try { var res = {}; DECISION.forEach(function (h2) { res[h2] = a.horizons[h2] ? a.horizons[h2].regime : null; }); a.outlook = T.regime.outlook(a.closed[tf], null, a.horizons[tf].regime, { mtf: T.regime.mtfAgreement(res, DECISION) }); } catch (e) { a.outlook = null; } a.outlookTf = tf; }
    return a.outlook;
  }
  function biasCard(o, tf) {
    var box = h('div', { class: 'tis-bias', id: 'tis-bias' });
    box.appendChild(h('div', { class: 'tis-lbl', text: 'Position bias (indicators, not advice)' }));
    var lab = { long: ['▲ Long bias', 'bias-up'], 'leaning-long': ['△ Leaning long', 'bias-up'], short: ['▼ Short bias', 'bias-dn'], 'leaning-short': ['▽ Leaning short', 'bias-dn'], none: ['■ No clear bias', ''] }[o.bias];
    box.appendChild(h('div', { class: 'tis-bias-main ' + lab[1], text: lab[0] }));
    if (o.biasReason) box.appendChild(h('div', { class: 'tis-prov', id: 'tis-bias-why', text: 'Why: ' + o.biasReason }));
    if (o.trend) box.appendChild(h('div', { class: 'tis-prov', text: (o.direction === 'up' ? 'Trend up since ' : 'Trend down since ') + T.chart.utc(o.trend.startUtc) + ' · ' + o.trend.bars + ' bars · range ' + fmt(o.trend.low) + ' – ' + fmt(o.trend.high) + ' · move ' + (o.trend.movePct >= 0 ? '+' : '') + o.trend.movePct.toFixed(2) + '%' }));
    var kind = function (e) { return e.kind === 'emaFlip' ? 'EMA 9/21 cross' : e.kind === 'swing' ? (o.direction === 'up' ? 'next confirmed support' : 'next confirmed resistance') : e.kind === 'supertrend' ? 'Supertrend line' : e.kind === 'choch' ? 'CHoCH level' : '2×ATR trail'; };
    // Multi-timeframe agreement across the decision horizons (trend direction of each).
    var res = {}; DECISION.forEach(function (h2) { res[h2] = st.analysis && st.analysis.horizons[h2] ? st.analysis.horizons[h2].regime : null; });
    var mt = T.regime.mtfAgreement(res, DECISION), arrow = function (d) { return d === 1 ? '▲' : d === -1 ? '▼' : d === 0 ? '■' : '–'; };
    box.appendChild(h('div', { class: 'tis-bias-end', id: 'tis-mtf' }, ['Timeframes: ' + mt.rows.map(function (r) { return r.tf + ' ' + arrow(r.dir); }).join(' · ') + ' — ' + mt.up + ' up · ' + mt.down + ' down' + (mt.agree === 'all-up' || mt.agree === 'all-down' ? ' (all agree)' : '')]));
    (o.divergences || []).forEach(function (d) {
      box.appendChild(h('div', { class: 'tis-note' + (d.againstTrend ? ' warn' : ''), text: (d.againstTrend ? '⚠ ' : '') + (d.type === 'bearish' ? 'Bearish ' : 'Bullish ') + d.indicator + ' divergence: ' + (d.type === 'bearish' ? 'higher high ' : 'lower low ') + fmt(d.price1) + ' → ' + fmt(d.price2) + ', ' + d.indicator + ' ' + fmt(d.value1, 2) + ' → ' + fmt(d.value2, 2) + ' (' + d.fromUtc.slice(0, 10) + ' → ' + d.toUtc.slice(0, 10) + ')' }));
    });
    var lvl = function (name, l) { return h('div', { class: 'tis-bias-lvl' }, [h('span', { text: name }), h('b', { class: 'tis-m', text: fmt(l.price) }), h('span', { class: 'tis-prov', text: (l.distancePct >= 0 ? '+' : '') + l.distancePct.toFixed(2) + '% · touched ' + l.touches + '× · confirmed ' + T.chart.utc(l.confirmedAtUtc) })]); };
    if (o.resistance) box.appendChild(lvl('Next resistance', o.resistance));
    if (o.support) box.appendChild(lvl('Next support', o.support));
    if (!o.resistance && !o.support) box.appendChild(h('div', { class: 'tis-prov', text: 'No confirmed support or resistance in the loaded data.' }));
    if (o.nearest) box.appendChild(h('div', { class: 'tis-bias-end' }, ['Ends if a closed ' + tf + (o.direction === 'up' ? ' bar closes below ' : ' bar closes above ') + fmt(o.nearest.price) + ' (' + Math.abs(o.nearest.distancePct).toFixed(2) + '% away · ' + kind(o.nearest) + ')']));
    var others = o.endsIf.filter(function (e) { return !o.nearest || e.kind !== o.nearest.kind; });
    if (others.length) box.appendChild(h('div', { class: 'tis-prov', text: 'Other levels: ' + others.map(function (e) { return kind(e) + ' ' + fmt(e.price); }).join(' · ') }));
    if (o.room) box.appendChild(h('div', { class: 'tis-prov', text: (o.direction === 'up' ? 'Room up to resistance ' : 'Room down to support ') + o.room.aheadPct.toFixed(2) + '% vs ' + o.room.againstPct.toFixed(2) + '% to the trend end · ' + o.room.ratio.toFixed(2) + ' : 1' }));
    if (o.structure || (o.bos && o.bos.last) || o.sweeps) box.appendChild(structureBlock(o));
    o.notes.forEach(function (n) { box.appendChild(h('div', { class: 'tis-note warn', text: '⚠ ' + n.charAt(0).toUpperCase() + n.slice(1) + '.' })); });
    if (o.checks && o.checks.length) {
      var cs = o.checkSummary;
      box.appendChild(h('div', { class: 'tis-lbl', text: 'Indicator checks: ' + cs.up + ' up · ' + cs.down + ' down · ' + cs.neutral + ' flat' + (cs.unavailable ? ' · ' + cs.unavailable + ' n/a' : '') }));
      box.appendChild(h('table', { class: 'tis-t tis-checks' }, [h('tbody', null, o.checks.map(function (x) {
        return h('tr', null, [h('td', { text: x.name }), h('td', { class: 'n', title: x.value === null ? null : String(x.value), text: x.value === null ? 'n/a' : Math.abs(x.value) >= 1e4 ? compactNum(x.value) : fmt(x.value, Math.abs(x.value) >= 100 ? 2 : 3) }),
          h('td', { class: 'n ' + (x.vote === 1 ? 'up' : x.vote === -1 ? 'dn' : x.vote === 0 ? 'flat' : ''), }, x.vote === null ? [x.note || 'n/a'] : [x.vote === 1 ? 'up' : x.vote === -1 ? 'down' : 'neutral', x.note ? ' · ' + x.note : null])]);
      }))]));
    }
    if (o.supertrend) box.appendChild(h('div', { class: 'tis-prov', text: 'Supertrend (10, 3): ' + (o.supertrend.dir === 'up' ? 'up' : 'down') + ' · line ' + fmt(o.supertrend.line) + ' (' + (o.supertrend.distancePct >= 0 ? '+' : '') + o.supertrend.distancePct.toFixed(2) + '%)' }));
    if (o.vwap) box.appendChild(h('div', { class: 'tis-prov', text: 'Anchored VWAP since the trend start: ' + fmt(o.vwap.value) + ' (price ' + (o.vwap.distancePct >= 0 ? '+' : '') + o.vwap.distancePct.toFixed(2) + '% from it)' }));
    if (o.profile) box.appendChild(h('div', { class: 'tis-prov', text: 'Volume profile (' + o.profile.bars + ' bars): POC ' + fmt(o.profile.poc) + ' · value area ' + fmt(o.profile.val) + ' – ' + fmt(o.profile.vah) + (o.profile.inValueArea ? ' · price inside' : ' · price outside') }));
    if (o.adx !== null) box.appendChild(h('div', { class: 'tis-prov', text: 'Trend strength: ADX ' + o.adx.toFixed(1) + (o.adx >= 25 ? ' (strong)' : o.adx >= 20 ? ' (moderate)' : ' (weak)') }));
    if (o.history) box.appendChild(h('div', { class: 'tis-prov', text: 'Past trends in this data: median ' + o.history.medianBars + ' bars; 75% ended within ' + o.history.p75Bars + ' bars. This one: ' + o.history.currentBars + ' bars. Past behaviour, not a forecast.' }));
    box.appendChild(h('div', { class: 'tis-prov', text: 'No indicator can tell when a trend will end; these are the closing prices that would end it.' }));
    return box;
  }
  /* Market structure: confirmed swings only (3 bars each side), closed bars only; describes what happened, not what will happen. */
  function structureBlock(o) {
    var wrap = h('div', { class: 'tis-struct', id: 'tis-struct' }, [h('div', { class: 'tis-lbl', text: 'Market structure' })]), s = o.structure, b = o.bos;
    var word = { HH: 'higher high', LH: 'lower high', EH: 'equal high', HL: 'higher low', LL: 'lower low', EL: 'equal low' };
    if (s) wrap.appendChild(h('div', { class: 'tis-bias-end', id: 'tis-struct-state', title: s.highs.concat(s.lows).map(function (p) { return fmt(p.price) + ' @ ' + T.chart.utc(p.atUtc); }).join(' · ') },
      ['Structure: ' + (s.state === 'up' ? 'higher highs and higher lows (up)' : s.state === 'down' ? 'lower highs and lower lows (down)' : 'mixed (' + word[s.highLabel] + ', ' + word[s.lowLabel] + ')') + ' — highs ' + fmt(s.highs[0].price) + ' → ' + fmt(s.highs[1].price) + ' · lows ' + fmt(s.lows[0].price) + ' → ' + fmt(s.lows[1].price)]));
    else wrap.appendChild(h('div', { class: 'tis-prov', text: 'Not enough confirmed swings for a structure reading.' }));
    if (b && b.last) wrap.appendChild(h('div', { class: 'tis-prov', id: 'tis-struct-break', title: 'Swing ' + fmt(b.last.level) + ' @ ' + T.chart.utc(b.last.levelAtUtc) },
      ['Last break: ' + b.last.type + (b.last.dir === 'up' ? ' up through ' : ' down through ') + fmt(b.last.level) + ' · ' + T.chart.utc(b.last.barUtc) + ' · bars ago: ' + b.last.barsAgo + (b.last.type === 'CHoCH' ? ' · the structure turned' : '')]));
    if (b && b.chochLevel) wrap.appendChild(h('div', { class: 'tis-prov', text: (b.direction === 'up' ? 'Structure turns down if a bar closes below ' : 'Structure turns up if a bar closes above ') + fmt(b.chochLevel.price) + ' (CHoCH)' }));
    // the latest sweep of each direction, newest first
    var sw = ['bearish', 'bullish'].map(function (ty) { return (o.sweeps || []).filter(function (x) { return x.type === ty; }).pop(); }).filter(Boolean).sort(function (a, b) { return a.barsAgo - b.barsAgo; });
    wrap.appendChild(h('div', { class: 'tis-prov', id: 'tis-struct-sweeps', text: sw.length ? 'Liquidity sweeps (last 20 bars): ' + sw.map(function (x) { return (x.type === 'bearish' ? 'bearish ' : 'bullish ') + fmt(x.level) + ' (bars ago: ' + x.barsAgo + (x.wickAtr !== null ? ', wick ' + x.wickAtr.toFixed(2) + ' ATR' : '') + ')'; }).join(' · ') : 'Liquidity sweeps (last 20 bars): none' }));
    wrap.appendChild(h('div', { class: 'tis-prov', text: 'BOS: a close beyond the last swing in the structure direction. CHoCH: a close beyond it against that direction. Sweep: a wick beyond a swing that closes back inside.' }));
    return wrap;
  }
  function renderInspector() {
    var body = clear($('tis-inspector-body')), a = st.analysis;
    var tf = inspectTf();
    $('tis-insp-tf').textContent = tf + ' · closed bars';
    if (tf !== st.tf) body.appendChild(h('div', { class: 'tis-note info', text: st.tf + ' is shown for context only. Evidence below is for the ' + tf + ' decision horizon.' }));
    var r = a && a.horizons[tf] && a.horizons[tf].regime;
    if (!r) { body.appendChild(h('div', { class: 'tis-note', text: 'No closed ' + tf + ' bars yet.' })); return; }
    var ol = srLevels(); if (ol) body.appendChild(biasCard(ol, tf));
    var label = { 'trend-up': 'Trend · up', 'trend-down': 'Trend · down', range: 'Range', transition: 'Transition', 'insufficient-data': 'Insufficient data' }[r.regime];
    body.appendChild(h('div', { class: 'tis-lbl', text: 'Deterministic regime (v' + r.methodologyVersion + ')' }));
    body.appendChild(h('div', { style: 'font-size:18px;font-weight:700' }, [label + (r.regimeQualifier ? ' · ' + r.regimeQualifier : ''), r.structureEvent ? h('span', { class: 'tis-chip', style: 'margin-left:8px', text: r.structureEvent.replace('-', ' ') }) : null]));
    body.appendChild(h('div', { class: 'tis-prov', text: 'Bar ' + T.chart.utc(r.bar.openTimeUtc) + ' → ' + r.bar.closeTimeUtc.slice(11, 16) + ' UTC · composite ' + (r.score === null ? 'n/a' : r.score.toFixed(2)) }));
    body.appendChild(h('div', { class: 'tis-lbl', text: 'Confluence: explained evidence, not a prediction' }));
    ['trend', 'momentum', 'structure', 'volume'].forEach(function (g) { body.appendChild(groupRow(g.charAt(0).toUpperCase() + g.slice(1), r.groups[g])); });
    if (r.conflicts.length) body.appendChild(h('div', { class: 'tis-note warn', role: 'status' }, ['⚠ Conflicting evidence: ' + r.conflicts.map(function (c) { return c.groups.join(' vs ') + ' (' + c.values.map(function (x) { return x.toFixed(2); }).join(' / ') + ')'; }).join('; ') + '. RSI, stochastic and MACD count as one momentum vote.']));
    if (r.gaps.length) body.appendChild(h('div', { class: 'tis-note', text: 'Gaps: ' + r.gaps.join('; ') }));
    body.appendChild(h('div', { class: 'tis-lbl', text: 'Evidence trace' }));
    var tbl = h('table', { class: 'tis-t' }, [h('thead', null, [h('tr', null, [h('th', { text: 'Item' }), h('th', { class: 'n', text: 'Raw' }), h('th', { class: 'n', text: 'Contrib.' })])])]), tb = h('tbody');
    r.evidence.forEach(function (e) {
      tb.appendChild(h('tr', { title: e.formula + ' · v' + e.version + ' · bar closed ' + e.barCloseUtc }, [h('td', null, [e.id.replace(/_/g, ' '), h('div', { class: 'tis-prov', text: e.formula })]), h('td', { class: 'n', text: e.raw === null ? 'not ready' : fmt(e.raw, 2) }), h('td', { class: 'n ' + dirClass(e.contribution), text: e.contribution === null ? '—' : e.contribution.toFixed(2) })]));
    });
    tbl.appendChild(tb); body.appendChild(tbl);
    var sens = T.regime.sensitivity(a.closed[tf], [18, 21, 26, 34]);
    body.appendChild(h('div', { class: 'tis-lbl', text: 'Sensitivity: regime vs slow EMA period' }));
    body.appendChild(h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, sens.map(function (s) { return h('span', { class: 'tis-chip', title: 'score ' + (s.score === null ? 'n/a' : s.score), text: s.emaSlow + ': ' + s.regime }); })));
    var stable = sens.every(function (s) { return s.regime === sens[0].regime; });
    body.appendChild(h('div', { class: 'tis-prov', style: 'margin-top:4px', text: stable ? 'Label stable across tested periods.' : 'Label changes with the parameter: low robustness.' }));
  }

  /* ---------- Lower tabs ---------- */
  function renderTab() {
    var p = clear($('tis-tabpanel'));
    $('tis-tabs').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === st.tab ? 'true' : 'false'); b.tabIndex = b.getAttribute('data-tab') === st.tab ? 0 : -1; });
    p.setAttribute('aria-labelledby', 'tab-' + st.tab);
    ({ matrix: tabMatrix, risk: tabRisk, backtest: tabBacktest, data: tabData, events: tabEvents, journal: tabJournal, time: tabTimeMachine })[st.tab](p);
  }
  function tabMatrix(p) {
    var a = st.analysis; if (!a) { p.appendChild(h('div', { class: 'tis-note', text: st.data ? 'Computing…' : 'Load an instrument to see the indicator matrix.' })); return; }
    var rows = [['EMA spread (9/21)', 'ema_spread', 'Trend'], ['ADX (14)', 'adx', 'Trend strength'], ['RSI (14)', 'rsi', 'Momentum (correlated)'], ['Stochastic %K', 'stoch_k', 'Momentum (correlated)'], ['MACD histogram', 'macd_hist', 'Momentum (correlated)'], ['Donchian position', 'donchian_position', 'Structure'], ['OBV flow', 'obv_flow', 'Volume'], ['ATR% percentile', 'atr_pct_percentile', 'Volatility']];
    var tbl = h('table', { class: 'tis-t' }), hr = h('tr', null, [h('th', { text: 'Indicator' }), h('th', { text: 'Group' })]);
    DECISION.forEach(function (tf) { hr.appendChild(h('th', { class: 'n', text: tf })); });
    tbl.appendChild(h('thead', null, [hr]));
    var tb = h('tbody');
    rows.forEach(function (r) {
      var tr = h('tr', null, [h('td', { text: r[0] }), h('td', { text: r[2] })]);
      DECISION.forEach(function (tf) {
        var reg = a.horizons[tf] && a.horizons[tf].regime, e = reg && reg.evidence.find(function (x) { return x.id === r[1]; });
        var cell = h('td', { class: 'n ' + (e ? dirClass(e.contribution) : '') });
        if (e) cell.appendChild(h('button', { type: 'button', class: 'tis-cellbtn', 'aria-label': r[0] + ' ' + tf + ': ' + (e.raw === null ? 'not ready' : fmt(e.raw, 2)) + '. Show details', onclick: (function (id, h2) { return function () { matrixDrill(id, h2); }; })(r[1], tf), text: e.raw === null ? 'n/a' : fmt(e.raw, 2) }));
        else cell.textContent = 'n/a';
        tr.appendChild(cell);
      });
      tb.appendChild(tr);
    });
    var tr2 = h('tr', null, [h('td', null, [h('b', { text: 'Regime' })]), h('td', { text: 'Deterministic v' + T.regime.METHODOLOGY_VERSION })]);
    DECISION.forEach(function (tf) { var reg = a.horizons[tf] && a.horizons[tf].regime; tr2.appendChild(h('td', { class: 'n', text: reg ? reg.regime : 'n/a' })); });
    tb.appendChild(tr2); tbl.appendChild(tb); p.appendChild(tbl);
    p.appendChild(h('div', { id: 'tis-drill', 'aria-live': 'polite' }));
    p.appendChild(h('p', { class: 'tis-prov', style: 'margin-top:8px', text: 'Select a value for its formula, source bar and counter-evidence. ▲/▼/■ show the direction of each normalized contribution; n/a means not ready or unavailable, never zero. Higher horizons use only bars that had closed at ' + a.asOfUtc.slice(0, 16).replace('T', ' ') + ' UTC. Compute: ' + Math.round(a.elapsedMs) + ' ms in ' + (st.workerMode || 'worker') + '.' }));
  }
  function numInput(id, label, attrs) { return h('label', { for: id }, [label, h('input', Object.assign({ id: id, class: 'tis-input tis-m', type: 'number', inputmode: 'decimal', step: 'any' }, attrs || {}))]); }
  function tabRisk(p) {
    p.appendChild(h('div', { class: 'tis-note info', text: 'Arithmetic only. Every field starts empty: there are no suggested risk levels. This is not advice.' }));
    var f = h('form', { class: 'tis-form', onsubmit: function (e) { e.preventDefault(); calc(); } }, [numInput('r-acct', 'Account size'), numInput('r-risk', 'Risk per trade (%)'), numInput('r-entry', 'Entry price'), numInput('r-stop', 'Stop price'), numInput('r-target', 'Target price (optional)'), numInput('r-fee', 'Fee per side (bps)'), numInput('r-slip', 'Slippage per side (bps)'), numInput('r-lot', 'Lot step (optional)'), numInput('r-mult', 'Contract multiplier (optional, default 1)')]);
    p.appendChild(f); p.appendChild(h('div', { style: 'margin-top:10px' }, [h('button', { class: 'tis-btn pri', type: 'button', onclick: calc, text: 'Calculate' })]));
    var out = h('div', { id: 'r-out', 'aria-live': 'polite' }); p.appendChild(out);
    function v(id) { var x = $(id).value; return x === '' ? undefined : Number(x); }
    function calc() {
      clear(out);
      var r = K.positionSize({ accountSize: v('r-acct'), riskPct: v('r-risk'), entry: v('r-entry'), stop: v('r-stop'), feeBps: v('r-fee'), slippageBps: v('r-slip'), lotStep: v('r-lot'), multiplier: v('r-mult') });
      if (!r.ok) { out.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: r.errors.join('. ') + '.' })); return; }
      var rows = [['Side (from stop)', r.side], ['Risk budget', fmt(r.budget, 2)], ['Loss per unit incl. costs', fmt(r.perUnitLoss)], ['Units', fmt(r.units, 4)], ['Notional', fmt(r.notional, 2)], ['Leverage', r.leverage.toFixed(2) + '×'], ['Risk if stopped (incl. costs)', fmt(r.actualRisk, 2)]];
      var t = v('r-target'); if (t !== undefined) { var rr = K.riskReward(v('r-entry'), v('r-stop'), t); rows.push(['Reward / risk', rr.ok ? rr.ratio.toFixed(2) : rr.errors.join()]); }
      var box = h('div', { class: 'tis-panel tis-pb', style: 'margin-top:10px;max-width:520px' }, rows.map(function (x) { return h('div', { class: 'tis-kv' }, [h('span', { text: x[0] }), h('span', { class: 'tis-m', text: x[1] })]); }));
      out.appendChild(box); r.warnings.forEach(function (w) { out.appendChild(h('div', { class: 'tis-note warn', text: w })); });
      out.appendChild(h('p', { class: 'tis-prov', text: 'Formula: units = floor(account × risk% ÷ ((|entry − stop| + 2 × (fee + slippage) × entry) × multiplier) ÷ lot) × lot. Account and prices must be in the same currency; use the converter below if they are not.' }));
    }
    // FX conversion with a user-supplied, sourced rate (no rate is ever invented).
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Currency conversion (your rate, with its source)' }));
    var fxOut = h('div', { id: 'r-fx-out', 'aria-live': 'polite' });
    p.appendChild(h('div', { class: 'tis-form' }, [numInput('r-fx-amt', 'Amount'), h('label', { for: 'r-fx-pair' }, ['Pair (e.g. EUR/USD)', h('input', { id: 'r-fx-pair', class: 'tis-input tis-m', type: 'text', maxlength: '9' })]), numInput('r-fx-rate', 'Rate (1 base = ? quote)'),
      h('label', { for: 'r-fx-src' }, ['Rate source', h('input', { id: 'r-fx-src', class: 'tis-input', type: 'text', maxlength: '80' })]), h('label', { for: 'r-fx-at' }, ['Rate as of (UTC)', h('input', { id: 'r-fx-at', class: 'tis-input tis-m', type: 'datetime-local' })])]));
    p.appendChild(h('div', { style: 'margin:8px 0' }, [h('button', { class: 'tis-btn', type: 'button', text: 'Convert', onclick: function () {
      clear(fxOut);
      var at = $('r-fx-at').value, iso = at ? at + ':00Z' : '', pair = $('r-fx-pair').value.trim().toUpperCase();
      if (iso && !C.isIsoUtc(iso)) iso = '';
      if (!/^[A-Z0-9]{2,8}\/[A-Z0-9]{2,8}$/.test(pair)) { fxOut.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: 'pair must look like EUR/USD.' })); return; }
      var r = K.convert(v('r-fx-amt'), { from: pair.split('/')[0], to: pair.split('/')[1], value: v('r-fx-rate'), source: $('r-fx-src').value.trim(), asOfUtc: iso });
      if (!r.ok) { fxOut.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: r.errors.join('; ') + '.' })); return; }
      fxOut.appendChild(kvBox([['Result', fmt(r.value, 4) + ' ' + pair.split('/')[1]], ['Rate used', '1 ' + pair.split('/')[0] + ' = ' + v('r-fx-rate') + ' ' + pair.split('/')[1]], ['Source and time', r.provenance.source + ', ' + utcShort(r.provenance.asOfUtc) + ' UTC'], ['Verification', 'user-declared (typed in; not independently verified)']], 'max-width:520px'));
    } })])); p.appendChild(fxOut);
    riskExtras(p);
  }
  /* ---------- Visual rule builder: whitelisted indicators, fields and constants only (no code) ---------- */
  var IND_LABEL = { ema: 'EMA', sma: 'SMA', rsi: 'RSI', adx: 'ADX', atr: 'ATR', macdHist: 'MACD histogram (12,26,9)', stochK: 'Stochastic %K', donchianUpperPrev: 'Donchian upper (previous bar)', donchianLowerPrev: 'Donchian lower (previous bar)' };
  var IND_DEFAULT_N = { ema: 21, sma: 20, rsi: 14, adx: 14, atr: 14, stochK: 14, donchianUpperPrev: 20, donchianLowerPrev: 20 };
  var OP_LABEL = { crossesAbove: 'crosses above', crossesBelow: 'crosses below', '>': 'is above', '<': 'is below', '>=': 'is at or above', '<=': 'is at or below' };
  function defaultRules() { return { entry: [{ left: { ind: 'ema', n: 9 }, op: 'crossesAbove', right: { ind: 'ema', n: 21 } }], exit: [{ left: { ind: 'ema', n: 9 }, op: 'crossesBelow', right: { ind: 'ema', n: 21 } }] }; }
  function operandText(o) { return 'const' in o ? String(o.const) : 'field' in o ? o.field : IND_LABEL[o.ind] + (o.n && o.ind !== 'macdHist' ? '(' + o.n + ')' : ''); }
  function ruleBuilder(key, title, max) {
    var box = h('fieldset', { id: 'rb-' + key, class: 'tis-panel tis-pb', style: 'margin:8px 0' }, [h('legend', { class: 'tis-lbl', text: title })]);
    var list = h('div'); box.appendChild(list);
    function operandEditor(c, side, row) {
      var o = c[side], kind = 'const' in o ? 'const' : 'field' in o ? 'field' : 'ind', wrap = h('span', { style: 'display:inline-flex;gap:4px;flex-wrap:wrap;align-items:center' });
      var kindSel = h('select', { class: 'tis-select rb-' + side + '-kind', 'aria-label': (side === 'left' ? 'Left' : 'Right') + ' value type' }, [['ind', 'Indicator'], ['field', 'Price'], ['const', 'Number']].map(function (x) { return h('option', { value: x[0], text: x[1] }); }));
      kindSel.value = kind;
      kindSel.addEventListener('change', function () { c[side] = kindSel.value === 'ind' ? { ind: 'ema', n: 21 } : kindSel.value === 'field' ? { field: 'close' } : { const: 0 }; drawRow(row, c); changed(); });
      wrap.appendChild(kindSel);
      if (kind === 'ind') {
        var indSel = h('select', { class: 'tis-select rb-' + side + '-ind', 'aria-label': 'Indicator' }, BT.INDICATOR_WHITELIST.map(function (k) { return h('option', { value: k, text: IND_LABEL[k] || k }); }));
        indSel.value = o.ind;
        indSel.addEventListener('change', function () { c[side] = indSel.value === 'macdHist' ? { ind: 'macdHist' } : { ind: indSel.value, n: IND_DEFAULT_N[indSel.value] }; drawRow(row, c); changed(); });
        wrap.appendChild(indSel);
        if (o.ind !== 'macdHist') {
          var nIn = h('input', { class: 'tis-input tis-m rb-' + side + '-n', type: 'number', min: '2', max: '500', step: '1', value: o.n, style: 'width:5.5em', 'aria-label': 'Period (bars)' });
          nIn.addEventListener('input', function () { o.n = nIn.value === '' ? NaN : Number(nIn.value); changed(); });
          wrap.appendChild(nIn);
        }
      } else if (kind === 'field') {
        var fSel = h('select', { class: 'tis-select rb-' + side + '-field', 'aria-label': 'Price field' }, BT.FIELDS.map(function (k) { return h('option', { value: k, text: k }); }));
        fSel.value = o.field; fSel.addEventListener('change', function () { o.field = fSel.value; changed(); }); wrap.appendChild(fSel);
      } else {
        var cIn = h('input', { class: 'tis-input tis-m rb-' + side + '-const', type: 'number', step: 'any', value: o.const, style: 'width:7em', 'aria-label': 'Number' });
        cIn.addEventListener('input', function () { o.const = cIn.value === '' ? NaN : Number(cIn.value); changed(); }); wrap.appendChild(cIn);
      }
      return wrap;
    }
    function drawRow(row, c) {
      clear(row);
      var opSel = h('select', { class: 'tis-select rb-op', 'aria-label': 'Comparison' }, BT.OPS.map(function (k) { return h('option', { value: k, text: OP_LABEL[k] }); }));
      opSel.value = c.op; opSel.addEventListener('change', function () { c.op = opSel.value; changed(); });
      row.appendChild(operandEditor(c, 'left', row)); row.appendChild(opSel); row.appendChild(operandEditor(c, 'right', row));
      row.appendChild(h('button', { class: 'tis-btn rb-remove', type: 'button', 'aria-label': 'Remove this condition', text: '✕', onclick: function () {
        var arr = st.rules[key]; if (arr.length <= 1) { announce('At least one condition is needed'); return; }
        arr.splice(arr.indexOf(c), 1); draw(); changed();
      } }));
    }
    function draw() {
      clear(list);
      st.rules[key].forEach(function (c, i) {
        if (i) list.appendChild(h('div', { class: 'tis-prov', text: key === 'entry' ? 'and' : 'or' }));
        var row = h('div', { class: 'rb-cond', style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0' }); drawRow(row, c); list.appendChild(row);
      });
    }
    draw();
    box.appendChild(h('button', { class: 'tis-btn rb-add', type: 'button', text: '+ Add condition', onclick: function () {
      if (st.rules[key].length >= max) { announce('At most ' + max + ' conditions'); return; }
      st.rules[key].push({ left: { field: 'close' }, op: '>', right: { ind: 'sma', n: 50 } }); draw(); changed();
    } }));
    function changed() { if (st.onRulesChanged) st.onRulesChanged(); }
    return box;
  }
  function rulesKey() { return 'rules|' + st.data.inst.source + '|' + st.data.inst.id; }
  function tabBacktest(p) {
    if (!st.data) { p.appendChild(h('div', { class: 'tis-note', text: 'Load data first.' })); return; }
    p.appendChild(h('div', { class: 'tis-note info', text: 'Paper research on closed historical bars. Signals fill at the next bar open with your fees and slippage; stops are checked first when a bar could hit both. Past results do not predict future results.' }));
    if (!st.rules) st.rules = defaultRules();
    var tfs = DECISION.filter(function (tf) { return st.data.horizons[tf] && st.data.horizons[tf].length; });
    var sel = h('select', { id: 'b-tf', class: 'tis-select' }, tfs.map(function (tf) { return h('option', { value: tf, text: tf }); }));
    p.appendChild(ruleBuilder('entry', 'Enter long when ALL of these are true (on a closed bar)', 8));
    p.appendChild(ruleBuilder('exit', 'Exit when ANY of these is true', 8));
    var preview = h('pre', { id: 'rb-preview', 'data-notr': '', class: 'tis-m tis-prov', style: 'white-space:pre-wrap;max-height:9em;overflow:auto;margin:4px 0', 'aria-live': 'polite' });
    p.appendChild(h('details', null, [h('summary', { text: 'Rule summary and exact rule data' }), preview]));
    var modeSel = h('select', { id: 'b-mode', class: 'tis-select' }, [h('option', { value: 'strict', text: 'Strict' }), h('option', { value: 'assumed', text: 'Assumption' })]);
    modeSel.value = st.btMode || 'strict'; modeSel.addEventListener('change', function () { st.btMode = modeSel.value; });
    var gapSel = h('select', { id: 'b-gap', class: 'tis-select' }, [h('option', { value: 'skip-signal', text: 'Skip at a gap' }), h('option', { value: 'next-available', text: 'Next bar (flagged)' })]);
    gapSel.value = st.btGap || 'skip-signal'; gapSel.addEventListener('change', function () { st.btGap = gapSel.value; });
    p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'b-tf' }, ['Horizon', sel]), h('label', { for: 'b-mode' }, ['Data availability', modeSel]), h('label', { for: 'b-gap' }, ['Gap policy', gapSel]),
      numInput('b-stop', 'ATR(14) stop multiple (blank = off)'), numInput('b-fee', 'Fee per side (bps)'), numInput('b-slip', 'Slippage per side (bps)'), numInput('b-cap', 'Initial capital'), numInput('b-pct', 'Position size (% of equity)')]));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Long only. Fee, slippage, capital and position size are required (0 is allowed for fee and slippage) and are checked against limits. Parameters and every option are frozen into the result hash when you run.' }));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Gap policy: an entry signal whose next bar is missing is skipped, or filled at the next available bar and flagged; exits are always filled at the next available bar.' }));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Strict: each decision uses only bars whose availability time is known (stated by the source, or when this app received them) and at or before that decision; a revised candle is used only from the moment the revision was observed. Assumption: bars with unknown availability are treated as available at their close, and every such bar is listed with the result.' }));
    var out = h('div', { id: 'b-out', 'aria-live': 'polite' });
    var btn = h('button', { class: 'tis-btn pri', type: 'button', text: 'Run replay', onclick: run }), cancel = h('button', { class: 'tis-btn', type: 'button', text: 'Cancel', hidden: 'hidden', onclick: function () { cancelJobs('backtest'); } });
    p.appendChild(h('div', { style: 'display:flex;gap:8px;margin:8px 0' }, [btn, cancel])); p.appendChild(out);
    backtestExtras(p, getRules);
    function n(id) { var x = $(id).value; return x === '' ? null : Number(x); }
    function build() {
      return { schemaVersion: BT.RULE_SCHEMA, side: 'long', initialCapital: n('b-cap'), entry: { all: st.rules.entry }, exit: { any: st.rules.exit },
        stop: n('b-stop') === null ? null : { type: 'atr', n: 14, mult: n('b-stop') }, execution: { fill: 'next-open', feeBps: n('b-fee'), slippageBps: n('b-slip') }, sizing: { type: 'fraction', pct: n('b-pct') } };
    }
    function label() { return 'Entry: ' + st.rules.entry.map(function (c) { return operandText(c.left) + ' ' + OP_LABEL[c.op] + ' ' + operandText(c.right); }).join(' AND ') + ' · Exit: ' + st.rules.exit.map(function (c) { return operandText(c.left) + ' ' + OP_LABEL[c.op] + ' ' + operandText(c.right); }).join(' OR '); }
    function showPreview() {
      var r = build(), v = BT.validateRules(r);
      preview.textContent = label() + (n('b-stop') !== null ? ' · stop ' + n('b-stop') + '×ATR(14)' : '') + '\n' + (v.ok ? '✓ valid' : '✕ ' + v.errors.join('; ')) + '\n' + JSON.stringify({ entry: r.entry, exit: r.exit });
    }
    st.onRulesChanged = function () { showPreview(); if (st.data) S.put('settings', rulesKey(), st.rules, S.gen()).catch(function () {}); };
    ['b-stop', 'b-fee', 'b-slip', 'b-cap', 'b-pct'].forEach(function (id) { $(id).addEventListener('input', showPreview); });
    showPreview();
    function getRules() {
      clear(out);
      var tf = $('b-tf').value, rules = build();
      var v = BT.validateRules(rules); if (!v.ok) { out.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: 'Cannot run: ' + v.errors.join('; ') })); return null; }
      // Strict: complete, closed bars whose availability is known (observed on receipt for providers, declared for imports).
      // Closed, complete bars with their full observation and version history: the engine resolves availability and vintages per decision.
      var now = Date.now(), bars = st.data.horizons[tf].filter(function (b) { return b.status === 'closed' && b.complete !== false && Date.parse(b.closeTimeUtc) <= now; });
      if (bars.length < 2) { out.appendChild(h('div', { class: 'tis-note warn', text: 'Not enough closed ' + tf + ' bars (' + bars.length + ') to replay.' })); return null; }
      if (bars.length > BT.LIMITS.maxBars) { out.appendChild(h('div', { class: 'tis-note err', text: 'This period has ' + bars.length + ' bars; the replay limit is ' + BT.LIMITS.maxBars + '.' })); return null; }
      return { tf: tf, bars: bars, rules: JSON.parse(JSON.stringify(rules)), inst: st.data.inst, label: label() + ', fee ' + n('b-fee') + ' bps, slip ' + n('b-slip') + ' bps' };
    }
    function run() {
      var g = getRules(); if (!g) return;
      var tf = g.tf, bars = g.bars, rules = g.rules;
      var cal = calendarOf(st.data.inst), mode = $('b-mode').value, gap = $('b-gap').value;
      btn.disabled = true; cancel.hidden = false; out.appendChild(h('div', { class: 'tis-note', text: 'Running on ' + bars.length + ' closed ' + tf + ' bars…' }));
      runJob('backtest', { bars: bars, rules: rules, opts: { mode: mode, gapPolicy: gap, calendar: cal, seed: 42 } }, 20000, 'backtest').then(function (r) {
          if (!st.data || st.data.inst !== g.inst || !out.isConnected) return; // instrument changed: discard
          renderBacktest(out, r.result, tf, bars);
          if (r.result.ok) logTrial({ atUtc: new Date().toISOString(), kind: 'replay', tf: tf, params: g.label, net: r.result.stats.netReturnPct, trades: r.result.stats.trades, hash: r.result.inputHash }).then(function () { if (st.onTrial) st.onTrial(); });
        })
        .catch(function (e) { if (!out.isConnected) return; clear(out); out.appendChild(h('div', { class: 'tis-note ' + (e.code === 'cancelled' ? 'warn' : 'err'), role: 'alert', text: e.code === 'cancelled' ? 'Cancelled.' : e.code === 'limit' ? e.message : 'Failed: ' + e.message })); })
        .then(function () { btn.disabled = false; cancel.hidden = true; });
    }
  }
  function renderBacktest(out, r, tf, bars) {
    clear(out);
    if (!r.ok) { out.appendChild(h('div', { class: 'tis-note err', text: r.errors.join('; ') })); return; }
    var s = r.stats, pct = function (x) { return x === null ? 'n/a' : (x >= 0 ? '+' : '') + x.toFixed(2) + '%'; };
    if (s.sampleWarning) out.appendChild(h('div', { class: 'tis-note warn', text: '⚠ ' + s.sampleWarning + '.' }));
    out.appendChild(h('div', { class: 'tis-note ' + (r.reconciliation.ok ? 'ok' : 'err'), text: r.reconciliation.ok ? '✓ Ledger reconciles to raw fills.' : '✕ Ledger does not reconcile.' }));
    var av = r.availability, gp = r.gaps;
    if (av) {
      if (!av.decisionsEvaluated) out.appendChild(h('div', { class: 'tis-note warn', role: 'alert', text: 'No decision could be made: ' + av.decisionsSkippedUnavailable + ' decision time(s) had no data with an established availability. ' + (av.mode === 'strict' ? 'These bars were only received recently (or the file states no publication time), so a strict replay of the past has nothing it could have known. Choose Assumption mode to replay with bars treated as available at their close.' : '') }));
      out.appendChild(kvBox([['Data availability', av.mode === 'strict' ? 'strict: known availability only' : 'assumption: unknown availability treated as bar close'], ['Decisions evaluated', String(av.decisionsEvaluated)], ['Decisions skipped (data not yet available)', String(av.decisionsSkippedUnavailable)],
        ['Bars with assumed availability', av.assumedBars ? av.assumedBars + ' (' + av.assumptionRuns.map(function (x) { return utcShort(x.fromOpenUtc) + ' → ' + utcShort(x.toOpenUtc) + ', ' + x.bars + ' bars'; }).slice(0, 3).join('; ') + (av.assumptionRuns.length > 3 ? '; …' : '') + ')' : 'none'],
        ['Data vintages used', av.revisionViews > 1 ? av.revisionViews + ' (revised candles used only after each revision was observed)' : '1 (no revised candles)'],
        ['Missing bars between bars', String(gp.missingSlotsBetweenBars)], ['Entry signals skipped at a gap', String(gp.signalsSkippedForGap)], ['Fills after a gap', String(gp.fillsAfterGap)], ['Decisions with a gap in the indicator look-back', String(gp.decisionsWithGapInLookback)],
        ['Entries refused (invalid protective stop)', String(r.rejectedEntries.length)]], 'max-width:640px;margin-top:6px'));
      if (r.rejectedEntries.length) out.appendChild(h('p', { class: 'tis-prov', text: 'Refused entries: ' + r.rejectedEntries.slice(0, 3).map(function (x) { return utcShort(bars[x.index].openTimeUtc) + ' (' + x.reason + ')'; }).join('; ') + (r.rejectedEntries.length > 3 ? '; …' : '') }));
    }
    var rows = [['Period', T.chart.utc(bars[0].openTimeUtc) + ' → ' + T.chart.utc(bars[bars.length - 1].closeTimeUtc) + ' (' + bars.length + ' ' + tf + ' bars)'], ['Net return (after costs)', pct(s.netReturnPct)], ['Benchmark: buy and hold', pct(s.benchmarkReturnPct)],
      ['Annualized (' + r.assumptions.annualization + ')', pct(s.annualizedReturnPct)], ['Max drawdown', pct(-s.maxDrawdownPct)], ['Trades', String(s.trades)], ['Mean trade return', pct(s.meanTradeReturnPct)],
      ['95% interval of mean trade return', s.meanTradeReturnCI95 ? pct(s.meanTradeReturnCI95.low) + ' … ' + pct(s.meanTradeReturnCI95.high) : 'needs ≥ 5 trades'], ['Turnover (× capital)', s.turnover.toFixed(2)], ['Time in market', s.exposurePct.toFixed(1) + '%'], ['Win rate (secondary)', s.winRatePct === null ? 'n/a' : s.winRatePct.toFixed(1) + '%'], ['Input hash', r.inputHash.slice(0, 16) + '…']];
    out.appendChild(h('div', { class: 'tis-panel tis-pb', style: 'max-width:640px' }, rows.map(function (x) { return h('div', { class: 'tis-kv' }, [h('span', { text: x[0] }), h('span', { class: 'tis-m', text: x[1] })]); })));
    if (s.meanTradeReturnCI95) out.appendChild(h('p', { class: 'tis-prov', text: s.meanTradeReturnCI95.method + '.' }));
    out.appendChild(h('p', { class: 'tis-prov', text: 'Assumptions: ' + Object.keys(r.assumptions).map(function (k) { return k + ' = ' + r.assumptions[k]; }).join(' · ') + '. Survivorship: only this instrument, as currently listed.' }));
    var tbl = h('table', { class: 'tis-t', style: 'margin-top:8px' }, [h('thead', null, [h('tr', null, ['#', 'Signal bar closed (UTC)', 'Fill (UTC)', 'Side', 'Raw price', 'Fill price', 'Qty', 'Fee', 'Reason'].map(function (x, i) { return h('th', { class: i >= 4 && i <= 7 ? 'n' : null, text: x }); }))])]), tb = h('tbody');
    r.fills.slice(-200).forEach(function (f, i) { tb.appendChild(h('tr', null, [h('td', { text: String(i + 1) }), h('td', { class: 'tis-m', text: f.signalBarCloseUtc ? f.signalBarCloseUtc.slice(0, 16).replace('T', ' ') : 'intrabar' }), h('td', { class: 'tis-m', text: f.timeUtc.slice(0, 16).replace('T', ' ') }), h('td', { text: f.side }), h('td', { class: 'n', text: fmt(f.rawPrice) }), h('td', { class: 'n', text: fmt(f.price) }), h('td', { class: 'n', text: fmt(f.qty, 6) }), h('td', { class: 'n', text: fmt(f.fee, 2) }), h('td', { text: f.reason })])); });
    tbl.appendChild(tb); out.appendChild(h('div', { class: 'tis-lbl', text: 'Ledger (' + r.fills.length + ' fills' + (r.fills.length > 200 ? ', last 200 shown' : '') + ')' })); out.appendChild(tbl);
    if (r.openPosition) out.appendChild(h('p', { class: 'tis-prov', text: 'Open position at the end: ' + fmt(r.openPosition.qty, 6) + ' units, unrealized ' + fmt(r.openPosition.unrealized, 2) + ' (marked at last close).' }));
  }
  function tabData(p) {
    var d = st.data;
    if (d) {
      var hz = d.horizons[st.tf] || [], f = freshness(), base = finestBase(), bb = d.base[base] || [];
      var cov = bb.length ? B.coverage(bb, base, calendarOf(d.inst), Date.parse(bb[0].openTimeUtc), Date.parse(bb[bb.length - 1].openTimeUtc) + 1) : null;
      var incomplete = hz.filter(function (b) { return b.status === 'closed' && b.complete === false; }).length;
      var hist = d.source.history;
      var AC = { equity: 'stock / ETF', crypto: 'crypto spot', fx: 'FX', commodity: 'commodity / future', 'metal-spot': 'precious metal spot (not a futures contract)', index: 'index', any: 'other' };
      var ccy = (bb[0] && bb[0].currency) || 'n/a';
      var kv = [['Instrument', d.inst.id + ' · ' + (AC[assetClassOf(d.inst)] || assetClassOf(d.inst)) + ' · quoted in ' + (ccy === 'N/A' || ccy === 'n/a' ? 'currency not stated' : ccy)], ['Provider', d.source.name], ['Data status', d.source.dataStatus + (d.fromCache ? ' (from local cache)' : '')], ['Venue', d.source.venue], ['Price basis', d.source.priceBasis], ['Session / calendar', d.source.session + ' · ' + B.CALENDARS[calendarOf(d.inst)].name], ['Adjustment', d.source.adjustment],
        ['Provider timestamp', d.source.providerTimestampNote || 'bar open time'], ['Requested → received (UTC)', (d.source.requestedAtUtc || 'n/a') + ' → ' + (d.source.receivedAtUtc || 'n/a')], ['Measured round trip', d.source.roundTripMs != null ? d.source.roundTripMs + ' ms' : 'n/a'],
        ['Newest candle (open, status)', d.source.newestCandleOpenUtc ? d.source.newestCandleOpenUtc + ' · ' + d.source.newestCandleStatus : 'n/a'], ['Last closed ' + st.tf + ' candle (open → close)', f.lastClosed ? T.chart.utc(f.lastClosed.openTimeUtc) + ' → ' + T.chart.utc(f.lastClosed.closeTimeUtc) + ' (closed ' + dur(f.candleAge) + ' ago)' : 'none'], ['Update method', d.source.delayNote || 'n/a'],
        ['History budget', hist ? hist.label + ' · received ' + Object.keys(hist.barsReceived).map(function (k) { return k + ' ' + hist.barsReceived[k]; }).join(', ') + ' bars · limit ' + hist.budget.maxBars + ' bars and ' + hist.budget.maxPages + ' requests per timeframe' : 'file as imported (limit 200,000 rows)'],
        ['Bars at ' + st.tf, String(hz.length)], ['Coverage of ' + base + ' bars', cov ? (cov.coverage === null ? 'n/a' : (cov.coverage * 100).toFixed(2) + '% (' + cov.present + ' of ' + cov.expected + ' expected slots)') : 'n/a'],
        ['Missing-bar gaps', String(d.gaps.length) + (d.gaps.some(function (g) { return /not verified/.test(g.kind); }) ? ' (some fall outside the verified NYSE calendar range and may be holidays)' : '')],
        ['Closed but incomplete ' + st.tf + ' bars', String(incomplete) + (incomplete ? ' (excluded from evidence)' : '')], ['Provider revisions of closed candles', String((d.revisions || []).length) + ' (every version is kept, up to ' + S.LIMITS.maxVersionsPerBar + ' per candle)'],
        ['Rejected invalid bars', String(d.quality.invalid || 0)], ['Conflicting duplicates', String(d.quality.conflicts || 0)],
        ['Bar availability', d.source.dataStatus === 'imported' ? (bb.some(function (b) { return b.availableAtUtc; }) ? 'stated per bar by the file (available_at column)' : 'not stated in the file: known only from the import time (' + (bb[0] && bb[0].firstObservedAtUtc || 'n/a') + ')') : 'not stated by the provider: known from the time each candle was first received'],
        ['Newest closed ' + base + ' candle observed', (function () { var lc = bb.filter(function (b) { return b.status === 'closed'; }).pop(); return lc ? 'first ' + (lc.firstObservedAtUtc ? utcShort(lc.firstObservedAtUtc) + ' UTC' : 'unknown') + ' · last confirmed ' + (lc.lastObservedAtUtc ? utcShort(lc.lastObservedAtUtc) + ' UTC' : 'unknown') + ' · version ' + (lc.versionId || 'v1') : 'n/a'; })()],
        ['Retention budget', 'up to ' + S.LIMITS.maxVersionsPerBar + ' versions per candle · ' + S.LIMITS.maxCacheEntries + ' cached series · ' + Math.round(S.LIMITS.maxCacheBytes / 1048576) + ' MB of market data · ' + S.LIMITS.maxCacheBars + ' bars per series' + (st.cacheEvicted ? ' · ' + st.cacheEvicted + ' older series evicted this session' : '')],
        ['Compute', st.workerMode || 'web worker'], ['Storage', S.usingMemory() ? 'in memory only (this browser blocks local storage): data is lost on reload' : 'this device (IndexedDB)']];
      if (calendarOf(d.inst) === 'xnys') {
        var cs = B.CALENDARS.xnys.status(Date.now());
        kv.push(['Exchange calendar verified until', cs.verifiedTo + (cs.expired ? ' (expired: dates after it are treated as unverified)' : cs.expiringSoon ? ' (' + cs.daysLeft + ' days left: the holiday list needs its yearly update)' : '')]);
        if (cs.expired || cs.expiringSoon) p.appendChild(h('div', { class: 'tis-note warn', text: 'The NYSE holiday calendar in this tool is verified until ' + cs.verifiedTo + '. ' + (cs.expired ? 'Later dates are refused for import and live US data is labelled "calendar not verified".' : 'It must be re-verified against nyse.com before then.') }));
      }
      p.appendChild(h('div', { class: 'tis-lbl', text: 'Source details' }));
      p.appendChild(kvBox(kv));
      if ((d.revisions || []).length) { p.appendChild(h('div', { class: 'tis-lbl', text: 'Candle version history' })); p.appendChild(table(['Timeframe', 'Candle open (UTC)', 'Version', 'First observed (UTC)', 'Last confirmed (UTC)', 'Previous close', 'This close'], d.revisions.slice(-50).reverse().map(function (r) { return [r.timeframe, utcShort(r.openTimeUtc), r.versionId + (r.dropped ? ' (older versions dropped by the budget)' : ''), utcShort(r.detectedAtUtc), utcShort(r.lastSeenUtc), fmt(r.previous.close), fmt(r.current.close)]; }), [5, 6])); }
      if (cov && cov.missingCount) p.appendChild(h('p', { class: 'tis-prov', text: 'First missing slots (UTC): ' + cov.missing.slice(0, 10).map(utcShort).join(', ') + (cov.missingCount > 10 ? ' …' : '') + '. ' + cov.note }));
      p.appendChild(h('div', { class: 'tis-lbl', text: 'Indicator methodology and availability (' + st.tf + ')' }));
      p.appendChild(table(['Indicator', 'Version', 'Formula', 'Units', 'Parameters', 'Warm-up bars', 'First value (UTC)', 'Value on latest bar'], I.methodology(B.closedAsOf(hz, Date.now(), { mode: 'strict' })).map(function (m) {
        return [m.id + (m.correlatedGroup ? ' (correlated)' : ''), m.version, m.formula, m.units, JSON.stringify(m.params).replace(/[{}"]/g, '').replace(/,/g, ', '), String(m.warmupBars), m.firstReadyUtc ? utcShort(m.firstReadyUtc) : 'not yet (needs more bars)', m.readyNow ? 'yes' : 'n/a'];
      }), [5]));
    }
    binancePanel(p);
    tdKeyPanel(p);
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Market capability matrix (verified only)' }));
    var tbl = h('table', { class: 'tis-t' }, [h('thead', null, [h('tr', null, ['Market', 'Provider', 'Status', 'Delay', 'Volume', 'Timeframes', 'Rights / verification'].map(function (x) { return h('th', { text: x }); }))])]), tb = h('tbody');
    P.MATRIX.forEach(function (m) { tb.appendChild(h('tr', null, [h('td', { text: m.market }), h('td', { text: m.provider }), h('td', null, [h('span', { class: 'tis-chip ' + (m.status === 'enabled' ? 'delayed' : 'na'), text: m.status === 'enabled' ? 'enabled' : '⊘ disabled' })]), h('td', { text: m.delay }), h('td', { text: m.volume }), h('td', { class: 'tis-m', text: Object.keys(m.timeframes).filter(function (k) { return m.timeframes[k]; }).join(' ') || '—' }), h('td', { text: m.rights + '. ' + m.verification })])); });
    tbl.appendChild(tb); p.appendChild(tbl);
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Saved snapshots' }));
    var snapBox = h('div'); p.appendChild(snapBox);
    S.all('snapshots').then(function (rows) {
      rows = rows.filter(function (r) { return r.value && r.value.snapshot; });
      if (!rows.length) { snapBox.appendChild(h('p', { class: 'tis-prov', text: 'None yet. "Save snapshot" stores what was knowable now as a hashed evidence packet.' })); return; }
      var legacyCount = 0;
      rows.sort(function (a, b) { return a.value.snapshot.asOfUtc < b.value.snapshot.asOfUtc ? 1 : -1; }).slice(0, 20).forEach(function (r) {
        var s = r.value.snapshot, current = s.kind === 'evidence-packet' && s.schemaVersion === C.PACKET_SCHEMA, v = current ? C.validateEvidencePacket(s) : null;
        if (!current) legacyCount++;
        var label = s.instrumentId + ' · as-of ' + String(s.asOfUtc).slice(0, 16).replace('T', ' ') + ' UTC · ' + (current ? s.mode + ' mode' + (s.provenance && s.provenance.migration ? ' · migrated from ' + s.provenance.migration.from : '') : 'legacy schema ' + s.schemaVersion + ' (not verified against the current contract)');
        snapBox.appendChild(h('div', { class: 'tis-kv' }, [h('span', { text: label }), h('span', { class: 'tis-m', text: (current ? (v.ok ? '✓ ' : '✕ ' + v.errors[0] + ' ') : '— ') + String(s.contentHash).slice(0, 12) + '…' })]));
      });
      if (legacyCount) snapBox.appendChild(h('div', { style: 'margin-top:6px' }, [h('button', { class: 'tis-btn', type: 'button', id: 'tis-migrate', text: 'Migrate ' + legacyCount + ' legacy snapshot(s)', onclick: migrateLegacySnapshots }),
        h('span', { class: 'tis-prov', text: ' Legacy availability times become recorded assumptions; a snapshot whose own hash fails is left unchanged.' })]));
    });
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Your data on this device' }));
    var est = h('span', { class: 'tis-prov' }); S.estimate().then(function (e) { if (e && e.quota) est.textContent = 'Storage used ' + (e.usage / 1048576).toFixed(1) + ' MB of ' + (e.quota / 1048576).toFixed(0) + ' MB available to this site.'; });
    var incJ = h('input', { type: 'checkbox', id: 'tis-export-journal' }), incD = h('input', { type: 'checkbox', id: 'tis-export-datasets' }), incC = h('input', { type: 'checkbox', id: 'tis-export-cache' });
    p.appendChild(h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:6px;font-size:13px' }, [h('label', { for: 'tis-export-journal', style: 'display:flex;gap:4px;align-items:center' }, [incJ, 'Include my journal (private)']), h('label', { for: 'tis-export-datasets', style: 'display:flex;gap:4px;align-items:center' }, [incD, 'Include imported price files']),
      h('label', { for: 'tis-export-cache', style: 'display:flex;gap:4px;align-items:center' }, [incC, 'Include market-data history (candle observation times and versions)'])]));
    p.appendChild(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, [h('button', { class: 'tis-btn', type: 'button', onclick: exportData, text: 'Export (JSON)' }), h('button', { class: 'tis-btn', type: 'button', id: 'tis-export-series', onclick: exportSeries, text: 'Export normalized series (JSON)' }), h('label', { class: 'tis-btn', for: 'tis-import-json' }, ['Import (JSON)']), h('input', { id: 'tis-import-json', type: 'file', accept: 'application/json,.json', class: 'tis-sr', onchange: importData }), h('button', { class: 'tis-btn', type: 'button', onclick: clearData, text: 'Erase all local data' }), est]));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Restoring a backup checks every record first and then replaces the stored data in one step: if anything is invalid, nothing changes.' }));
  }

  /* Stocks: the visitor's own Twelve Data API key. Stored only on this device (never exported or restored), sent only to
   * api.twelvedata.com in a header. "Check key" calls the usage endpoint, which does not spend a market-data credit. */
  // Binance: status of the public market-data connection, pair list, request weight, and an on-demand order book / trades view.
  function binancePanel(p) {
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Crypto data: Binance spot (public market data, no key)' }));
    if (!P.liveEnabled('binance')) { p.appendChild(h('p', { class: 'tis-prov', id: 'bn-off', text: 'Binance live data is switched off on this site until the usage rights and regional availability are confirmed.' })); return; }
    var s = P.binanceStatus(), list = st.bnSymbols;
    p.appendChild(kvBox([['Pairs available', list ? list.symbols.length + ' (list from ' + utcShort(list.fetchedAtUtc) + ' UTC)' : 'not loaded yet'],
      ['Request weight used this minute', s.usedWeight1m + ' of ' + s.weightLimit + (s.blockedUntilUtc ? ' · waiting until ' + utcShort(s.blockedUntilUtc) + ' UTC (' + s.blockedCode + ')' : '')],
      ['Live stream', st.stream ? st.stream.status + ' · ' + st.stream.tf + ' · ' + st.stream.updates + ' update(s)' : 'not connected']]));
    var out = h('div', { id: 'bn-book' });
    p.appendChild(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin:6px 0' }, [h('button', { class: 'tis-btn', type: 'button', id: 'bn-load-book', text: 'Load order book and recent trades', onclick: function () {
      var inst = st.data && st.data.inst; if (!inst || inst.source !== 'binance') { out.textContent = 'Open a Binance pair first.'; return; }
      out.textContent = 'Loading…';
      Promise.all([P.binanceDepth(inst.id, 10), P.binanceTrades(inst.id, 10)]).then(function (r) {
        clear(out);
        var book = r[0], trades = r[1], rows = [];
        for (var k = 0; k < Math.min(10, book.bids.length, book.asks.length); k++) rows.push([fmt(+book.bids[k][1], 5), fmt(+book.bids[k][0]), fmt(+book.asks[k][0]), fmt(+book.asks[k][1], 5)]);
        out.appendChild(h('div', { class: 'tis-lbl', text: 'Order book (top 10) · ' + inst.id + ' · loaded ' + utcShort(new Date().toISOString()) + ' UTC' }));
        out.appendChild(table(['Bid size', 'Bid', 'Ask', 'Ask size'], rows, [0, 1, 2, 3]));
        out.appendChild(h('div', { class: 'tis-lbl', text: 'Recent trades · ' + inst.id }));
        out.appendChild(table(['Time (UTC)', 'Price', 'Size', 'Aggressor'], trades.slice().reverse().map(function (t) { return [utcShort(new Date(t.time).toISOString()), fmt(+t.price), fmt(+t.qty, 5), t.isBuyerMaker ? 'sell' : 'buy']; }), [1, 2]));
      }, function (e) { out.textContent = 'Could not load: ' + e.message; });
    } })]));
    p.appendChild(out);
  }
  function tdKeyPanel(p) {
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Stock data: your Twelve Data API key' }));
    if (!P.liveEnabled('twelvedata')) { p.appendChild(h('p', { class: 'tis-prov', id: 'td-off', text: 'Live stock data is switched off until the data rights are confirmed. Import a CSV file of data you have the rights to use.' })); return; }
    var status = h('span', { id: 'td-key-status', class: 'tis-prov', 'aria-live': 'polite', text: st.tdKey ? 'A key is saved on this device (ends …' + st.tdKey.slice(-4) + ').' : 'No key saved: stock symbols cannot load.' });
    var input = h('input', { id: 'td-key', class: 'tis-input tis-m', type: 'password', autocomplete: 'off', spellcheck: 'false', maxlength: '64', placeholder: st.tdKey ? '•••• saved' : 'paste your key' });
    var rate = h('input', { id: 'td-rate', class: 'tis-input tis-m', type: 'number', min: '1', max: '1000', step: '1', value: String(st.tdPerMinute || P.TWELVE.perMinute) });
    p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'td-key' }, ['API key', input]), h('label', { for: 'td-rate' }, ['Requests per minute your plan allows', rate])]));
    p.appendChild(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0' }, [
      h('button', { class: 'tis-btn pri', type: 'button', text: 'Save key', onclick: function () {
        var k = input.value.trim();
        if (!/^[A-Za-z0-9_\-]{4,64}$/.test(k)) { setNotice('err', 'That does not look like a Twelve Data API key (letters and digits).'); return; }
        var r = Number(rate.value); if (!(Number.isInteger(r) && r >= 1 && r <= 1000)) { setNotice('err', 'Requests per minute must be a whole number from 1 to 1000.'); return; }
        S.put('settings', TD_KEY, k, S.gen()).then(function () { return S.put('settings', 'twelvedata-per-minute', r, S.gen()); }).then(function () { st.tdKey = k; st.tdPerMinute = r; input.value = ''; setNotice('ok', 'Key saved on this device only. It is never exported and is sent only to api.twelvedata.com.'); later(renderTab); }).catch(storageWarn);
      } }),
      h('button', { class: 'tis-btn', type: 'button', text: 'Check key', onclick: function () {
        if (!st.tdKey) { status.textContent = 'Save a key first.'; return; }
        status.textContent = 'Checking…';
        P.twelveDataUsage({ apiKey: st.tdKey, perMinute: st.tdPerMinute }).then(function (u) { status.textContent = '✓ Key accepted by Twelve Data · this minute ' + (u.current_usage != null ? u.current_usage : '?') + ' of ' + (u.plan_limit != null ? u.plan_limit : '?') + ' requests' + (u.plan_category ? ' · plan ' + u.plan_category : '') + '.'; },
          function (e) { status.textContent = '✕ ' + (e.code === 'auth' ? 'Twelve Data refused this key' : e.code === 'network' ? 'Twelve Data could not be reached from this browser' : 'Check failed') + ' (' + e.message + ').'; });
      } }),
      st.tdKey ? h('button', { class: 'tis-btn', type: 'button', text: 'Remove key', onclick: function () { S.del('settings', TD_KEY).then(function () { st.tdKey = null; setNotice('ok', 'Key removed from this device.'); later(renderTab); }); } }) : null, status]));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Free sign-up at twelvedata.com gives a key (the free plan allows about 8 requests a minute and 800 a day, US markets in real time and a limited set of other exchanges). Which exchanges you can load, and how delayed they are, depends on your plan and its terms. Requests used today on this device: ' + (st.tdUsedToday || 0) + ' of ' + P.TWELVE.perDay + ' (free plan); polling pauses near the limit.' }));
  }

  /* ---------- Evidence packets, export, restore, erase ---------- */
  function datasetRefs(closed) {
    return DECISION.filter(function (tf) { return closed[tf] && closed[tf].length; }).map(function (tf) {
      var b = closed[tf];
      return { id: st.data.inst.source + ':' + st.data.inst.id + ':' + tf, sourceId: st.data.source.id || 'csv', instrumentId: st.data.inst.id, timeframe: tf, calendar: calendarOf(st.data.inst),
        adjustment: b[0].adjustment, currency: b[0].currency, venue: b[0].venue, firstOpenUtc: b[0].openTimeUtc, lastCloseUtc: b[b.length - 1].closeTimeUtc, bars: b.length, contentHash: C.datasetHash(b) };
    });
  }
  function buildPacket(asOfUtc, mode, results, closed) {
    var ev = [], scores = {}, conflicts = [], gaps = [];
    DECISION.forEach(function (tf) {
      var r = results[tf]; if (!r) return;
      var bars = closed[tf], lastBar = bars[bars.length - 1], anyAssumed = bars.some(function (b) { return b.availabilityAssumed; }), av = null;
      // Indicator evidence is knowable once its LAST input is knowable; if any input's availability is assumed, so is the evidence.
      if (!anyAssumed) bars.forEach(function (b) { var k = b.availableAtUtc || b.firstObservedAtUtc || b.observedAtUtc || null; if (k === null) av = undefined; else if (av !== undefined && (av === null || k > av)) av = k; });
      if (av === undefined) av = null;
      r.evidence.forEach(function (e) {
        ev.push({ id: tf + ':' + e.id, type: 'indicator', sourceId: st.data.source.id || 'csv', availableAtUtc: av, assumedAvailableAtUtc: av ? undefined : lastBar.closeTimeUtc, observedAtUtc: asOfUtc,
          value: { raw: e.raw, contribution: e.contribution, formula: e.formula, group: e.group, barCloseUtc: e.barCloseUtc }, quality: e.ready ? 'ok' : 'unavailable', methodologyVersion: e.version });
      });
      scores[tf] = { regime: r.regime, score: r.score, groups: r.groups };
      r.conflicts.forEach(function (c) { conflicts.push(Object.assign({ horizon: tf }, c)); }); r.gaps.forEach(function (g) { gaps.push(tf + ': ' + g); });
    });
    var events = EV.asOf(EV.filter(st.events, { instrumentId: st.data.inst.id }), asOfUtc);
    events.known.forEach(function (e) { ev.push(EV.toEvidence(e, asOfUtc)); });
    if (mode === 'assumed') events.unknownAvailability.forEach(function (e) { ev.push(Object.assign(EV.toEvidence(e, asOfUtc), { assumedAvailableAtUtc: e.eventTimeUtc })); });
    return C.buildEvidencePacket({ instrumentId: st.data.inst.id, asOfUtc: asOfUtc, mode: mode, horizons: DECISION, evidence: ev,
      methodology: { formulaSet: I.FORMULA_SET_VERSION, regime: T.regime.METHODOLOGY_VERSION, config: T.regime.DEFAULT_CONFIG, events: EV.VERSION },
      datasets: datasetRefs(closed), provenance: { provider: st.data.source.name, venue: st.data.source.venue, receivedAtUtc: st.data.source.receivedAtUtc || null, revisions: (st.data.revisions || []).length, app: 'AnyConverter Trading Studio', assumptions: [] },
      scores: scores, conflicts: conflicts, gaps: gaps });
  }
  /* A packet is saved (or downloaded) only when it passes the full contract: schema, hash and every availability predicate
   * (validateEvidencePacket), it holds evidence, and its dataset hashes, scores and evidence references re-derive from the exact
   * bars it was built from (verifyPacketInputs). Otherwise nothing is stored and the reason is shown. */
  function savePacket(packet, closed, andDownload) {
    var v = C.validateEvidencePacket(packet), vi = v.ok ? C.verifyPacketInputs(packet, closed, function (bars) { return T.regime.evaluate(bars); }) : { ok: false, errors: [] };
    if (!v.ok || !vi.ok || v.status === 'no-evidence') { setNotice('err', 'Snapshot not saved: ' + (v.status === 'no-evidence' ? 'it holds no evidence whose availability could be established' : v.errors.concat(vi.errors).slice(0, 3).join('; ')) + '.'); return Promise.resolve(false); }
    var record = { snapshot: packet, evidence: [], inputCheck: { ok: true, checkedAtUtc: new Date().toISOString(), datasets: packet.datasets.length } };
    return S.put('snapshots', packet.id, record, S.gen()).then(function () {
      if (andDownload) download('evidence-packet-' + packet.instrumentId + '-' + packet.asOfUtc.replace(/[:]/g, '') + '-' + packet.mode + '.json', record);
      announce('Snapshot saved, hash ' + packet.contentHash.slice(0, 12));
      setNotice('ok', 'Snapshot saved (' + packet.id + ', ' + packet.mode + ' mode). It holds ' + packet.evidence.length + ' evidence items known at ' + packet.asOfUtc + ', the dataset hashes and the methodology; ' + packet.excluded.length + ' item(s) were excluded.');
      if (st.tab === 'data') renderTab();
    }).catch(storageWarn);
  }
  function saveSnapshot() {
    var a = st.analysis; if (!a || !st.data || a.inst !== st.data.inst) { announce('Nothing to save yet'); return; }
    var results = {}; DECISION.forEach(function (tf) { results[tf] = a.horizons[tf] && a.horizons[tf].regime; });
    // Keep millisecond precision: truncating the as-of time could place it before an observation made in the same second.
    savePacket(buildPacket(a.asOfUtc, 'strict', results, a.closed), a.closed, false);
  }
  function download(name, obj) { var url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' })); var a = h('a', { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000); }
  // Only packets that pass the current contract are exported; legacy snapshots must be migrated first.
  function exportableSnapshot(rec) {
    var s = rec && rec.snapshot;
    if (!s) return { ok: false, errors: ['no snapshot'] };
    if (s.kind !== 'evidence-packet' || s.schemaVersion !== C.PACKET_SCHEMA) return { ok: false, errors: ['legacy snapshot (schema ' + s.schemaVersion + '): migrate it first'] };
    return C.validateEvidencePacket(s);
  }
  // Normalized series of the open instrument at the chart timeframe (tis-market-series-1.0): OHLCV, quote volume, trades, observation
  // and availability times, explicit missing rows, provisional flags. For later research engines; nothing is filled in.
  function exportSeries() {
    if (!st.data) { setNotice('warn', 'Open an instrument first.'); return; }
    var bars = st.data.horizons[st.tf] || [];
    if (!bars.length) { setNotice('warn', st.tf + ' is not available for this source.'); return; }
    var out = B.normalizedSeries(bars, { calendar: calendarOf(st.data.inst) });
    out.source = { id: st.data.source.id || st.data.inst.source, name: st.data.source.name || null, venue: st.data.source.venue || null, priceBasis: st.data.source.priceBasis || null, receivedAtUtc: st.data.source.receivedAtUtc || null };
    download('trading-studio-series-' + st.data.inst.id.replace(/[^A-Za-z0-9_-]/g, '_') + '-' + st.tf + '.json', out);
    setNotice('ok', 'Exported ' + out.counts.bars + ' ' + st.tf + ' bars with ' + out.counts.missing + ' missing slot(s) marked and ' + out.counts.provisional + ' forming bar(s) flagged.');
  }
  function exportData() {
    var j = $('tis-export-journal'), d = $('tis-export-datasets'), c = $('tis-export-cache');
    S.exportAll({ includeJournal: !!(j && j.checked), includeDatasets: !!(d && d.checked), includeCache: !!(c && c.checked), validateSnapshot: exportableSnapshot }).then(function (o) {
      download('trading-studio-export-' + o.exportedAtUtc.slice(0, 10) + '.json', o);
      if (o.refusedSnapshots.length) setNotice('warn', 'Exported, but ' + o.refusedSnapshots.length + ' snapshot(s) were not exported because they do not pass the evidence contract: ' + o.refusedSnapshots.slice(0, 3).map(function (r) { return r.key + ' (' + r.errors[0] + ')'; }).join('; ') + '.');
      else setNotice('ok', 'Exported ' + (o.snapshots ? o.snapshots.length : 0) + ' verified snapshot(s)' + (o.includesCache ? ' and the market-data history with its candle versions' : '') + '.');
    });
  }
  // Explicit migration of legacy snapshots: each must verify against its own hash; the migrated packet replaces it.
  function migrateLegacySnapshots() {
    S.all('snapshots').then(function (rows) {
      var legacy = rows.filter(function (r) { var s = r.value && r.value.snapshot; return s && !(s.kind === 'evidence-packet' && s.schemaVersion === C.PACKET_SCHEMA); }), done = 0, failed = [];
      return Promise.all(legacy.map(function (r) {
        var m = C.migrateSnapshot(r.value);
        if (!m.ok) { failed.push(r.key + ': ' + m.errors[0]); return null; }
        done++;
        return S.put('snapshots', m.packet.id, { snapshot: m.packet, evidence: [], migratedFrom: { key: r.key, schemaVersion: r.value.snapshot.schemaVersion } }, S.gen()).then(function () { return S.del('snapshots', r.key); });
      })).then(function () { setNotice(failed.length ? 'warn' : 'ok', 'Migrated ' + done + ' legacy snapshot(s) to evidence packet ' + C.PACKET_SCHEMA + (failed.length ? '; ' + failed.length + ' could not be migrated and were left unchanged: ' + failed.slice(0, 3).join('; ') : '') + '.'); renderTab(); });
    });
  }
  // Forget everything held in memory for the current session (used after erase and after restore).
  function resetSession() {
    cancelJobs(); if (st.loadCtl) st.loadCtl.abort(); st.loadSeq++; clearTimeout(st.pollTimer);
    st.current = null; st.data = null; st.analysis = null; st.tm = null; st.compare = null; st.notes = []; st.tdKey = null; st.journal = { fills: [], orders: [], plans: {}, initialCash: {}, fx: [] }; st.events = [];
    if ($('tis-compare')) $('tis-compare').value = '';
    clear($('tis-quote')); clear($('tis-fresh')); clear($('tis-inspector-body')); $('tis-insp-tf').textContent = '—';
  }
  function reloadAll() {
    return Promise.all([loadWatchlist(), loadJournalAndEvents(), loadTdSettings()]).then(function () {
      renderWatchlist(); renderTab();
      setState('empty', emptyMessage());
    });
  }
  function importData(e) {
    var file = e.target.files[0]; e.target.value = ''; if (!file) return;
    if (file.size > 50 * 1048576) { setNotice('err', 'File too large (max 50 MB).'); return; }
    file.text().then(function (t) { var obj; try { obj = JSON.parse(t); } catch (x) { throw new Error('the file is not valid JSON'); } return S.restoreAll(obj); })
      .then(function (n) { resetSession(); return reloadAll().then(function () { setNotice('ok', 'Restored ' + n + ' records. Watchlists, snapshots, journal and events were reloaded.'); }); })
      .catch(function (err) { setNotice('err', 'Restore failed: ' + err.message + '. Nothing was changed.'); });
  }
  function clearData() {
    if (!confirm('Erase watchlists, snapshots, journal, events, imported files and cached data stored by this tool on this device?')) return;
    resetSession();
    S.clearAll().then(function () { return reloadAll(); }).then(function () { setNotice('ok', 'Local data erased. Nothing from before the erase is kept in this page.'); }).catch(storageWarn);
  }

  /* ---------- CSV import dialog ---------- */
  function openImport() { var d = $('tis-import'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); $('csv-errors').textContent = ''; }
  function datasetKey(id) { return 'csv|' + id; }
  function doImport(ev) {
    ev.preventDefault();
    var file = $('csv-file').files[0], errBox = clear($('csv-errors'));
    if (!file) { errBox.appendChild(h('div', { class: 'tis-note err', text: 'Choose a file.' })); return; }
    if (file.size > 30 * 1048576) { errBox.appendChild(h('div', { class: 'tis-note err', text: 'File too large (max 30 MB).' })); return; }
    var id = $('csv-symbol').value.trim().slice(0, 40) || 'IMPORTED', observed = new Date().toISOString();
    var meta = { instrumentId: id, venue: $('csv-venue').value.trim().slice(0, 60) || 'Unknown venue', timeframe: $('csv-tf').value, currency: ($('csv-ccy').value.trim().slice(0, 8) || 'n/a').toUpperCase(),
      adjustment: $('csv-adj').value, sourceId: 'csv:' + file.name.slice(0, 80), timeZone: $('csv-tz').value || undefined, calendar: $('csv-cal').value };
    var basis = $('csv-basis') ? $('csv-basis').value : 'unknown', BASIS = { last: 'last trade prices', bid: 'bid prices', ask: 'ask prices', mid: 'mid prices (bid/ask average)', unknown: 'not stated in the file' };
    var keep = $('csv-keep') && $('csv-keep').checked;
    file.text().then(function (text) {
      var r = B.parseCsv(text, meta, { nowMs: Date.now(), observedAtUtc: observed });
      if (!r.ok) { errBox.appendChild(h('div', { class: 'tis-note err', role: 'alert' }, ['Nothing was imported. ' + r.errors.slice(0, 8).join(' · ') + (r.errors.length > 8 ? ' · …' : '')])); return; }
      if (!r.bars.some(function (b) { return b.status === 'closed'; })) { errBox.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: 'Nothing was imported: the file has no closed bars.' })); return; }
      var inst = { id: id, source: 'csv', name: id + ' (imported)', assetClass: $('csv-ac').value, calendar: r.calendar, kept: !!keep };
      var source = { id: 'csv', name: 'CSV import: ' + file.name, venue: meta.venue, priceBasis: BASIS[basis] || BASIS.unknown, priceBasisCode: basis, assetClass: inst.assetClass,
        session: r.calendar === 'xnys' ? 'NYSE regular session only' : r.calendar === 'provider' ? 'sessions as in the file (calendar not verified: missing bars, holidays and other horizons are not derived)' : '24/7 (every hour expected)',
        adjustment: meta.adjustment, dataStatus: 'imported', receivedAtUtc: observed, delayNote: 'historical file' };
      st.watchlist = st.watchlist.filter(function (w) { return !(w.source === 'csv' && w.id === id); }).concat([inst]); saveWatchlist();
      var finish = function (savedNote) {
        resetInstrumentState(); st.current = inst; st.tf = meta.timeframe === '30m' ? '1h' : meta.timeframe;
        var base = {}; base[meta.timeframe] = r.bars;
        applyData(inst, base, source, r.gaps, false, { invalid: 0, conflicts: 0, coverage: r.coverage });
        var d = $('tis-import'); if (d.close) d.close(); else d.removeAttribute('open');
        setNotice(r.gaps.length ? 'warn' : 'ok', 'Imported ' + r.bars.length + ' bars' + (r.duplicatesSkipped ? ', ' + r.duplicatesSkipped + ' exact duplicates skipped' : '') + (r.gaps.length ? ', ' + r.gaps.length + ' gap(s) kept as missing bars (not filled)' : '') + (r.ambiguousTimes ? ', ' + r.ambiguousTimes + ' DST-ambiguous times resolved to the earlier instant' : '') + '. The file was read on this device only. ' + savedNote);
      };
      if (!keep) { S.del('datasets', datasetKey(id)).catch(function () {}); return finish('It is kept for this visit only.'); }
      S.put('datasets', datasetKey(id), { meta: { inst: inst, source: source, gaps: r.gaps, coverage: r.coverage, timeframe: meta.timeframe }, bars: r.bars, savedAtUtc: observed }, S.gen())
        .then(function () { finish('A copy is kept on this device so it reopens later.'); }, function () { finish('It could not be kept on this device (storage full?) and is available for this visit only.'); });
    });
  }

  /* ---------- Watchlist ---------- */
  // Default entries are offered only for live sources that are switched on; with live data off the watchlist starts empty.
  function defaultWatchlist() { return DEFAULT_WATCHLIST.filter(function (w) { return P.liveEnabled(w.source); }); }
  function loadWatchlist() { return S.get('watchlists', 'default').then(function (w) { st.watchlist = Array.isArray(w) && w.length ? w : defaultWatchlist(); }).catch(function () { st.watchlist = defaultWatchlist(); }); }
  function saveWatchlist() { S.put('watchlists', 'default', st.watchlist, S.gen()).catch(storageWarn); }
  function addSymbol(ev) {
    ev.preventDefault();
    var src = $('tis-source') ? $('tis-source').value : 'coinbase', v = $('tis-symbol').value.trim().toUpperCase(), inst;
    if (!P.liveEnabled(src)) { setNotice('warn', liveOffMessage({ source: src })); return; }
    if (src === 'binance') {
      var bs = P.parseBinanceSymbol(v);
      if (!bs) { setNotice('err', 'Use a Binance spot pair like BTCUSDT or ETHUSDC (choose from the list as you type).'); return; }
      var known = st.bnBySymbol && st.bnBySymbol[bs];
      if (st.bnBySymbol && !known) { setNotice('err', bs + ' is not a trading Binance spot pair. Choose a pair from the list; the quote asset (USDT, USDC, EUR, ...) is part of the pair.'); return; }
      inst = known ? { id: bs, source: 'binance', name: known.base + '/' + known.quote, base: known.base, quote: known.quote } : { id: bs, source: 'binance', name: bs };
    } else if (src === 'twelvedata') {
      var sym = P.parseTwelveSymbol(v);
      if (!sym) { setNotice('err', 'Use a stock symbol like AAPL, or SYMBOL:EXCHANGE for other exchanges, for example VOD:LSE or SAP:XETR.'); return; }
      inst = { id: sym.id, source: 'twelvedata', name: sym.id, assetClass: 'equity' };
    } else {
      if (!/^[A-Z0-9]{2,10}-[A-Z0-9]{2,10}$/.test(v)) { setNotice('err', 'Use a Coinbase product id like BTC-USD. For stocks choose "Stocks (Twelve Data)".'); return; }
      inst = { id: v, source: 'coinbase', name: v };
    }
    var existing = st.watchlist.filter(function (w) { return w.id === inst.id && w.source === inst.source; })[0];
    if (existing) inst = existing; else { st.watchlist.push(inst); saveWatchlist(); }
    $('tis-symbol').value = ''; select(inst);
  }
  function syncSymbolPlaceholder() {
    var s2 = $('tis-source'), i = $('tis-symbol'); if (!s2 || !i) return;
    i.placeholder = s2.value === 'twelvedata' ? 'Add stock, e.g. AAPL or VOD:LSE' : s2.value === 'binance' ? 'Search pair, e.g. BTCUSDT or Solana' : 'Add product, e.g. SOL-USD';
    // The Binance pair list is offered as suggestions only while Binance is the chosen source.
    if (s2.value === 'binance') i.setAttribute('list', 'tis-symbols'); else i.removeAttribute('list');
  }
  // The pair list is downloaded only when a visitor starts searching (not on every page view), then kept for 24 h.
  function pairSearchStarted() {
    var s2 = $('tis-source'); if (!s2 || s2.value !== 'binance') return;
    loadBinanceSymbols().catch(function () { setNotice('warn', 'The Binance pair list could not be loaded; you can still type a pair such as BTCUSDT.'); });
  }
  // Everything tied to the previously open instrument is dropped, so nothing carries over to the next one.
  function resetInstrumentState() {
    cancelJobs(); if (st.loadCtl) st.loadCtl.abort(); st.loadSeq++; clearTimeout(st.pollTimer); stopStream(); st.bn24 = null;
    st.data = null; st.analysis = null; st.tm = null; st.compare = null; st.notes = []; st.rules = null; st.onRulesChanged = null;
    if ($('tis-compare')) $('tis-compare').value = '';
    if ($('tis-compare-legend')) $('tis-compare-legend').textContent = '';
    if ($('tis-notes')) clear($('tis-notes'));
    clear($('tis-quote')); clear($('tis-fresh')); clear($('tis-inspector-body'));
  }
  function select(inst) {
    resetInstrumentState();
    st.current = inst; renderWatchlist(); setNotice(null); renderTab();
    S.put('settings', 'last', { id: inst.id, source: inst.source, tf: st.tf }, S.gen()).catch(function () {});
    S.get('settings', 'rules|' + inst.source + '|' + inst.id).then(function (r) { // saved rule-builder state for this instrument
      if (st.current !== inst || st.rules || !r || !Array.isArray(r.entry) || !Array.isArray(r.exit)) return;
      var v = BT.validateRules({ schemaVersion: BT.RULE_SCHEMA, side: 'long', initialCapital: 1, entry: { all: r.entry }, exit: { any: r.exit }, stop: null, execution: { fill: 'next-open', feeBps: 0, slippageBps: 0 }, sizing: { type: 'fraction', pct: 1 } });
      if (v.ok) st.rules = r;
    }).catch(function () {});
    if (isLive(inst)) { loadLive(inst); return; }
    if (LIVE[inst.source]) { setState('error', liveOffMessage(inst)); return; }
    setState('loading');
    S.get('datasets', datasetKey(inst.id)).then(function (ds) {
      if (st.current !== inst) return;
      if (!ds || !Array.isArray(ds.bars) || !ds.bars.length) { setState('error', 'This imported file was not kept on this device. Import it again to analyse it.'); return; }
      var base = {}; base[ds.meta.timeframe] = ds.bars;
      st.tf = ds.meta.timeframe === '30m' ? '1h' : ds.meta.timeframe;
      applyData(inst, base, Object.assign({}, ds.meta.source, { reopenedAtUtc: new Date().toISOString() }), ds.meta.gaps || [], true, { invalid: 0, conflicts: 0, coverage: ds.meta.coverage });
    }).catch(function () { if (st.current === inst) setState('error', 'The saved file could not be read from this device. Import it again.'); });
  }

  /* ====================== Phase 01 increment 2: journal, events, time machine, risk/backtest extras, compare, notes ====================== */
  var J = T.journal, EV = T.events;
  st.journal = { fills: [], orders: [], plans: {}, initialCash: {}, fx: [] };
  st.events = [];
  // Re-render after the current event (a change fired by blur) has finished, so the focused field is not removed mid-event.
  function later(fn) { setTimeout(fn, 0); }
  function finestBase() { return Object.keys(st.data.base).sort(function (a, b) { return C.TIMEFRAMES[a] - C.TIMEFRAMES[b]; })[0]; }
  function assetClassOf(inst) { return inst.assetClass || (inst.source === 'coinbase' ? 'crypto' : inst.source === 'twelvedata' ? 'equity' : 'any'); }
  function saveJournal() { return S.put('journal', 'default', st.journal, S.gen()).catch(storageWarn); }
  // Variant that reports a failed write so the caller can roll back its in-memory change.
  function saveJournalOrFail() { return S.put('journal', 'default', st.journal, S.gen()).then(function (ok) { if (ok === false) throw new Error('stale'); }); }
  function saveEvents() { return S.put('events', 'default', st.events, S.gen()).catch(storageWarn); }
  function loadJournalAndEvents() {
    return Promise.all([S.get('journal', 'default'), S.get('events', 'default')]).then(function (r) {
      if (r[0] && Array.isArray(r[0].fills)) {
        st.journal = Object.assign({ fills: [], orders: [], plans: {}, initialCash: {}, fx: [] }, r[0]);
        if (typeof st.journal.initialCash === 'number') { var c0 = (st.journal.fills[0] || {}).currency || 'USD', o = {}; o[c0] = st.journal.initialCash; st.journal.initialCash = o; } // older single-currency journals
        if (!st.journal.initialCash || typeof st.journal.initialCash !== 'object') st.journal.initialCash = {};
        if (!Array.isArray(st.journal.fx)) st.journal.fx = [];
      }
      if (Array.isArray(r[1])) st.events = r[1];
    }).catch(function () {});
  }
  function kvBox(rows, style) { return h('div', { class: 'tis-panel tis-pb', style: style || 'max-width:720px' }, rows.map(function (x) { return h('div', { class: 'tis-kv' }, [h('span', { text: x[0] }), h('span', { class: 'tis-m', text: x[1] === null || x[1] === undefined ? 'n/a' : String(x[1]) })]); })); }
  function sel(id, label, options, value) { return h('label', { for: id }, [label, h('select', { id: id, class: 'tis-select' }, options.map(function (o) { var e = h('option', { value: o[0], text: o[1] }); if (o[0] === value) e.selected = true; return e; }))]); }
  function fileBtn(id, label, accept, onchange) { return h('span', null, [h('label', { class: 'tis-btn', for: id }, [label]), h('input', { id: id, type: 'file', accept: accept, class: 'tis-sr', onchange: onchange })]); }
  var TZ_OPTIONS = [['', 'Times include Z / offset'], ['UTC', 'UTC'], ['America/New_York', 'America/New_York'], ['Europe/London', 'Europe/London'], ['Europe/Copenhagen', 'Europe/Copenhagen'], ['Europe/Madrid', 'Europe/Madrid'], ['Asia/Karachi', 'Asia/Karachi'], ['Asia/Tokyo', 'Asia/Tokyo']];
  function utcShort(iso) { return iso ? iso.slice(0, 16).replace('T', ' ') : 'unknown'; }
  function signedFmt(x) { return x === null || x === undefined ? 'n/a' : (x >= 0 ? '+' : '') + fmt(x, 2); }

  /* ---------- Journal ---------- */
  // The instrument's currency, or null when the source did not state one (never assumed).
  function instCurrency() { var b = st.data && st.data.horizons[finestBase()], c = b && b[0] && b[0].currency; return c && !/^n\/a$/i.test(c) ? String(c).toUpperCase() : null; }
  function tabJournal(p) {
    p.appendChild(h('div', { class: 'tis-note info', text: 'Paper trading and your own records only. Nothing here can send an order to any exchange or broker. The journal is stored on this device and is only exported when you ask.' }));
    var L = J.ledger(st.journal.fills, { initialCash: st.journal.initialCash });
    var ccys = L.currencies.slice(); if (instCurrency() && ccys.indexOf(instCurrency()) < 0) ccys.push(instCurrency()); ccys.sort();
    // New paper order
    p.appendChild(h('div', { class: 'tis-lbl', text: 'New paper order' + (st.data ? ' · ' + st.data.inst.id + ' (' + (instCurrency() || 'currency not stated') + ')' : '') }));
    if (!st.data) p.appendChild(h('p', { class: 'tis-prov', text: 'Load an instrument to place paper orders against its bars.' }));
    else {
      p.appendChild(h('div', { class: 'tis-form' }, [sel('j-side', 'Side', [['buy', 'Buy'], ['sell', 'Sell']], 'buy'), sel('j-type', 'Type', [['market', 'Market (next bar open)'], ['limit', 'Limit'], ['stop', 'Stop']], 'market'),
        numInput('j-qty', 'Quantity'), numInput('j-px', 'Limit / stop price'), numInput('j-pstop', 'Plan: protective stop'), numInput('j-ptarget', 'Plan: target'), numInput('j-prisk', 'Plan: max loss amount'),
        numInput('j-fee', 'Fee (bps)'), numInput('j-slip', 'Slippage (bps)'), h('label', { for: 'j-thesis' }, ['Plan: reason (your words)', h('input', { id: 'j-thesis', class: 'tis-input', maxlength: '300' })])]));
      p.appendChild(h('div', { style: 'display:flex;gap:8px;margin:8px 0;flex-wrap:wrap' }, [h('button', { class: 'tis-btn pri', type: 'button', text: 'Place paper order', onclick: placeOrder }), h('button', { class: 'tis-btn', type: 'button', text: 'Check working orders against closed bars', onclick: updateOrders })]));
    }
    var out = h('div', { id: 'j-out', 'aria-live': 'polite' }); p.appendChild(out);
    // Imports
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Import executions (CSV: time, symbol, side, qty, price, fee, id, currency)' }));
    p.appendChild(h('div', { style: 'display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap' }, [sel('j-tz', 'Time zone of times without offset', TZ_OPTIONS, ''),
      h('label', { for: 'j-ccy' }, ['Currency for rows without one', h('input', { id: 'j-ccy', type: 'text', class: 'tis-input tis-m', maxlength: '8', placeholder: 'e.g. USD', value: instCurrency() || '' })]), fileBtn('j-file', 'Import fills CSV', '.csv,text/csv,text/plain', importFills)]));
    // Positions
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Open positions' }));
    var marks = {};
    if (st.data) { var fb = st.data.horizons[finestBase()], lc = fb.filter(function (b) { return b.status === 'closed'; }).pop(); if (lc) marks[st.data.inst.id] = { price: lc.close, asOfUtc: lc.closeTimeUtc, source: st.data.source.name, currency: instCurrency() || 'n/a' }; }
    var mtm = J.markToMarket(L.positions, marks);
    if (!mtm.length) p.appendChild(h('p', { class: 'tis-prov', text: 'No open positions.' }));
    else p.appendChild(table(['Instrument', 'Currency', 'Qty', 'Avg price', 'Mark (time, source)', 'Unrealized'], mtm.map(function (x) { return [x.instrumentId, x.currency, fmt(x.qty, 6), fmt(x.avgPrice), x.mark ? fmt(x.mark.price) + ' (' + utcShort(x.mark.asOfUtc) + ', ' + x.mark.source + ')' : 'no current price', x.unrealized === null ? 'unknown' + (x.note ? ': ' + x.note : '') : signedFmt(x.unrealized)]; }), [2, 3, 5]));
    // Per-currency ledger, never summed across currencies
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Ledger by currency' }));
    var cashRow = h('div', { class: 'tis-form' }, ccys.map(function (c) {
      var v = st.journal.initialCash[c];
      return h('label', { for: 'j-cash-' + c }, ['Starting cash ' + c, h('input', { id: 'j-cash-' + c, class: 'tis-input tis-m', type: 'number', step: 'any', value: v === undefined ? '' : v, onchange: function () {
        var n = this.value === '' ? null : Number(this.value);
        if (n !== null && !(isFinite(n) && Math.abs(n) <= 1e15)) { setNotice('err', 'Starting cash must be a number.'); return; }
        if (n === null) delete st.journal.initialCash[c]; else st.journal.initialCash[c] = n; saveJournal(); later(renderTab);
      } })]);
    }));
    p.appendChild(cashRow);
    p.appendChild(table(['Currency', 'Realized (before fees)', 'Fees', 'Realized net', 'Cash'], L.currencies.map(function (c) { var a = L.byCurrency[c]; return [c, signedFmt(a.realized), fmt(a.fees, 2), signedFmt(a.realized - a.fees), a.cash === null ? 'set starting cash' : fmt(a.cash, 2)]; }), [1, 2, 3, 4]));
    L.warnings.forEach(function (w) { p.appendChild(h('div', { class: 'tis-note warn', text: w })); });
    // Base-currency view with sourced FX rates
    var base = st.journal.base || instCurrency() || L.currencies.filter(function (c) { return c !== 'n/a'; })[0] || 'USD';
    var baseSel = h('select', { id: 'j-base', class: 'tis-select', onchange: function () { st.journal.base = this.value; saveJournal(); later(renderTab); } }, ccys.concat(['USD', 'EUR', 'GBP', 'DKK', 'PKR', 'JPY']).filter(function (c, i, a) { return a.indexOf(c) === i; }).map(function (c) { var o = h('option', { value: c, text: c }); if (c === base) o.selected = true; return o; }));
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Portfolio in one currency' }));
    p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'j-base' }, ['Base currency', baseSel])]));
    L.currencies.filter(function (c) { return c !== base && c !== 'n/a'; }).forEach(function (c) {
      var r = st.journal.fx.filter(function (x) { return x.from === c && x.to === base; })[0] || {};
      var val = h('input', { id: 'j-fx-' + c, class: 'tis-input tis-m', type: 'number', step: 'any', value: r.value === undefined ? '' : r.value });
      var src = h('input', { id: 'j-fxsrc-' + c, class: 'tis-input', type: 'text', maxlength: '80', placeholder: 'e.g. ECB reference rate', value: r.source || '' });
      var at = h('input', { id: 'j-fxat-' + c, class: 'tis-input tis-m', type: 'datetime-local', value: r.asOfUtc ? r.asOfUtc.slice(0, 16) : '' });
      p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'j-fx-' + c }, ['1 ' + c + ' = ? ' + base, val]), h('label', { for: 'j-fxsrc-' + c }, ['Rate source', src]), h('label', { for: 'j-fxat-' + c }, ['Rate as of (UTC)', at]),
        h('button', { class: 'tis-btn', type: 'button', text: 'Save rate', onclick: function () {
          var rate = { from: c, to: base, value: val.value === '' ? NaN : Number(val.value), source: src.value.trim().slice(0, 80), asOfUtc: at.value ? at.value + ':00Z' : '', verification: 'user-declared' };
          var vr = C.validateFxRate(rate, { nowMs: Date.now() }); // the same validator the ledger, converter and exposure use
          if (!vr.ok) { setNotice('err', 'Rate not saved: ' + vr.errors.join('; ') + '.'); return; }
          st.journal.fx = st.journal.fx.filter(function (x) { return !(x.from === c && x.to === base); }).concat([rate]);
          saveJournal(); later(renderTab);
        } })]));
    });
    var con = J.consolidate(L, base, st.journal.fx);
    p.appendChild(con.ok ? kvBox([['Base currency', base], ['Realized (before fees)', signedFmt(con.realized)], ['Fees', fmt(con.fees, 2)], ['Cash', con.cash === null ? 'set starting cash for every currency' : fmt(con.cash, 2)], ['Rates used', con.rates.length ? con.rates.map(function (r) { return '1 ' + r.from + ' = ' + r.value + ' ' + r.to + ' (' + r.source + ', ' + utcShort(r.asOfUtc) + ' UTC, ' + r.verification + ')'; }).join('; ') : 'none needed'],
      ['Rate verification', con.rates.length ? con.verification.userDeclared + ' user-declared (typed in, not independently verified) · ' + con.verification.verified + ' verified' : 'n/a']], 'max-width:720px;margin-top:6px')
      : h('div', { class: 'tis-note warn', text: 'Not combined: ' + con.errors.join('; ') + '. Each currency is shown separately above; enter a sourced rate to combine them (missing FX rate).' }));
    // Reconciliation per currency
    var recOut = h('span', { class: 'tis-prov' }), stmtInputs = {};
    p.appendChild(h('div', { style: 'display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin-top:6px' }, L.currencies.map(function (c) { stmtInputs[c] = h('input', { id: 'j-stmt-' + c, class: 'tis-input tis-m', type: 'number', step: 'any', placeholder: 'statement cash ' + c }); return h('label', { for: 'j-stmt-' + c }, ['Statement cash ' + c, stmtInputs[c]]); }).concat([
      h('button', { class: 'tis-btn', type: 'button', text: 'Reconcile with statement cash', onclick: function () {
        var cash = {}; Object.keys(stmtInputs).forEach(function (c) { if (stmtInputs[c].value !== '') cash[c] = Number(stmtInputs[c].value); });
        var r = J.reconcile(L, { cash: cash });
        recOut.textContent = !Object.keys(cash).length ? 'Enter at least one statement amount.' : r.ok ? '✓ Ledger matches the statement (±0.01) for ' + Object.keys(cash).map(function (c) { return 'cash ' + c; }).join(', ') + '.' + (r.unverified.length ? ' Not verified: ' + r.unverified.join(', ') + ' (no statement figure).' : ' Every balance verified.') : '✕ ' + r.differences.map(function (d) { return d.item + ': ' + (d.note || 'ledger ' + fmt(d.ledger, 2) + ' vs statement ' + fmt(d.statement, 2)); }).join('; ') + (r.unverified.length ? ' · Not verified: ' + r.unverified.join(', ') : '');
      } }), recOut])));
    var modeSel = h('select', { id: 'j-mode', class: 'tis-select', onchange: function () { st.autopsyMode = this.value; } }, [h('option', { value: 'strict', text: 'Strict (known availability)' }), h('option', { value: 'assumed', text: 'Assumption (at bar close)' })]);
    modeSel.value = st.autopsyMode || 'strict';
    p.appendChild(h('div', { class: 'tis-form', style: 'margin-top:8px' }, [h('label', { for: 'j-mode' }, ['Autopsy evidence mode', modeSel])]));
    // Trades + autopsy
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Closed trades' }));
    if (!L.trades.length) p.appendChild(h('p', { class: 'tis-prov', text: 'No closed round trips yet.' }));
    else {
      var tb = h('tbody'), t2 = h('table', { class: 'tis-t' }, [h('thead', null, [h('tr', null, ['Instrument', 'Side', 'Entry (UTC)', 'Exit (UTC)', 'Realized', 'Fees', 'Net', ''].map(function (x, i) { return h('th', { class: i >= 4 && i <= 6 ? 'n' : null, text: x }); }))]), tb]);
      L.trades.slice().reverse().forEach(function (tr) {
        tb.appendChild(h('tr', null, [h('td', { class: 'tis-m', text: tr.instrumentId }), h('td', { text: tr.side }), h('td', { class: 'tis-m', text: utcShort(tr.entryTimeUtc) }), h('td', { class: 'tis-m', text: utcShort(tr.exitTimeUtc) }),
          h('td', { class: 'n', text: signedFmt(tr.realized) }), h('td', { class: 'n', text: fmt(tr.fees, 2) }), h('td', { class: 'n ' + dirClass(tr.net), text: signedFmt(tr.net) }),
          h('td', null, [h('button', { class: 'tis-btn', type: 'button', text: 'Autopsy', onclick: function () { showAutopsy(tr); } })])]));
      });
      p.appendChild(t2);
    }
    p.appendChild(h('div', { id: 'j-autopsy' }));
    // Orders and fills
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Paper orders' }));
    if (!st.journal.orders.length) p.appendChild(h('p', { class: 'tis-prov', text: 'None.' }));
    else p.appendChild(table(['Created (UTC)', 'Instrument', 'Side', 'Type', 'Qty', 'Price', 'Status'], st.journal.orders.slice(-50).reverse().map(function (o) { return [utcShort(o.createdAtUtc), o.instrumentId, o.side, o.type, fmt(o.qty, 6), o.limitPrice || o.stopPrice ? fmt(o.limitPrice || o.stopPrice) : 'market', o.status]; }), [4, 5]));
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Fills (latest 100)' }));
    if (st.journal.fills.length) p.appendChild(table(['Time (UTC)', 'Instrument', 'Side', 'Qty', 'Price', 'Fee', 'Source', 'Id'], st.journal.fills.slice(-100).reverse().map(function (f) { return [utcShort(f.timeUtc), f.instrumentId, f.side, fmt(f.qty, 6), fmt(f.price), fmt(f.fee, 2), f.source === 'paper' ? 'paper (simulated)' : f.source, f.id]; }), [3, 4, 5]));
    p.appendChild(h('div', { style: 'margin-top:10px' }, [h('button', { class: 'tis-btn', type: 'button', text: 'Erase journal', onclick: function () { if (!confirm('Erase all paper orders, fills and plans on this device?')) return; st.journal = { fills: [], orders: [], plans: {}, initialCash: {}, fx: [] }; saveJournal(); renderTab(); } })]));
  }
  function table(head, rows, numericCols) {
    numericCols = numericCols || [];
    return h('table', { class: 'tis-t' }, [h('thead', null, [h('tr', null, head.map(function (x, i) { return h('th', { class: numericCols.indexOf(i) >= 0 ? 'n' : null, text: x }); }))]),
      h('tbody', null, rows.map(function (r) { return h('tr', null, r.map(function (c, i) { return h('td', { class: numericCols.indexOf(i) >= 0 ? 'n' : null, text: c === null || c === undefined ? 'n/a' : String(c) }); })); }))]);
  }
  function jv(id) { var e = $(id); return !e || e.value === '' ? null : Number(e.value); }
  function placeOrder() {
    var out = clear($('j-out')), type = $('j-type').value, qty = jv('j-qty'), px = jv('j-px'), fee = jv('j-fee'), slip = jv('j-slip');
    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z'), id = 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var order = { id: id, instrumentId: st.data.inst.id, side: $('j-side').value, type: type, qty: qty, limitPrice: type === 'limit' ? px : null, stopPrice: type === 'stop' ? px : null,
      createdAtUtc: now, status: 'working', currency: instCurrency() || 'n/a', feeBps: fee === null ? 0 : fee, slippageBps: slip === null ? 0 : slip };
    var errs = [];
    var v = J.validateOrder(order); errs = errs.concat(v.errors);
    ['j-pstop', 'j-ptarget', 'j-prisk'].forEach(function (k) { var x = jv(k); if ($(k).value !== '' && !(x > 0 && x <= 1e12)) errs.push($(k).previousSibling.textContent.toLowerCase() + ' must be a positive number'); });
    if (errs.length) { out.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: 'Order not placed: ' + errs.join('; ') + '.' })); return; }
    var lastClose = B.closedAsOf(st.data.horizons[finestBase()], Date.now(), { mode: 'assumed' }).pop();
    var prev = JSON.parse(JSON.stringify(st.journal));
    st.journal.orders.push(order);
    st.journal.plans[id] = { createdAtUtc: now, entry: type === 'market' ? (lastClose ? lastClose.close : null) : px, stop: jv('j-pstop'), target: jv('j-ptarget'), riskAmount: jv('j-prisk'), thesis: $('j-thesis').value.slice(0, 300) };
    saveJournalOrFail().then(function () { renderTab(); setNotice('ok', 'Paper order placed (' + order.side + ' ' + qty + ' ' + order.instrumentId + ', ' + type + '). It fills only against bars that close after ' + utcShort(now) + ' UTC.'); },
      function () { st.journal = prev; renderTab(); setNotice('err', 'The order could not be saved on this device, so it was not placed.'); });
  }
  function updateOrders() {
    var r = J.settleOrders(st.journal, st.data.inst.id, st.data.horizons[finestBase()]);
    if (!r.ok) { setNotice('err', 'No orders were changed: ' + r.errors.slice(0, 4).join('; ')); return; }
    var prev = st.journal; st.journal = r.state;
    saveJournalOrFail().then(function () { renderTab(); setNotice('ok', r.filled + ' paper order(s) filled, ' + r.expired + ' expired' + (r.rejected ? ', ' + r.rejected + ' rejected as invalid' : '') + '. Working orders wait for the next closed bar.'); },
      function () { st.journal = prev; renderTab(); setNotice('err', 'The results could not be saved on this device, so no order was changed.'); });
  }
  function importFills(e) {
    var file = e.target.files[0]; e.target.value = ''; if (!file) return;
    if (file.size > 20 * 1048576) { setNotice('err', 'File too large (max 20 MB).'); return; }
    file.text().then(function (text) {
      var r = J.parseFillsCsv(text, { timeZone: $('j-tz').value || undefined, currency: ($('j-ccy').value || '').trim().toUpperCase() || undefined });
      if (!r.ok) { setNotice('err', 'Nothing was imported. ' + r.errors.slice(0, 6).join(' · ')); return; }
      var m = J.mergeFills(st.journal.fills, r.fills);
      if (!m.ok) { setNotice('err', 'Nothing was imported. ' + m.errors.slice(0, 6).join(' · ')); return; }
      st.journal.fills = m.fills;
      saveJournal().then(function () { renderTab(); setNotice('ok', 'Imported ' + m.added + ' fill(s)' + (m.duplicatesSkipped + r.duplicatesInFile ? ', ' + (m.duplicatesSkipped + r.duplicatesInFile) + ' duplicate(s) skipped' : '') + '.'); });
    });
  }
  function showAutopsy(tr) {
    var box = clear($('j-autopsy'));
    var bars = st.data && st.data.inst.id === tr.instrumentId ? st.data.horizons[finestBase()] : [];
    var planFill = st.journal.fills.find(function (f) { return tr.fills.indexOf(f.id) >= 0 && f.orderId && st.journal.plans[f.orderId]; });
    var plan = planFill ? st.journal.plans[planFill.orderId] : null;
    var evs = EV.filter(st.events, { instrumentId: tr.instrumentId });
    var a = J.autopsy(tr, st.journal.fills, bars, plan, evs, { mode: st.autopsyMode || 'strict' });
    box.appendChild(h('div', { class: 'tis-panel tis-pb', style: 'margin-top:10px' }, [
      h('div', { class: 'tis-lbl', text: 'Autopsy · ' + a.instrumentId + ' ' + a.side + ' (v' + a.version + ')' }),
      kvBox([['Entry → exit (UTC)', utcShort(a.entryTimeUtc) + ' → ' + utcShort(a.exitTimeUtc)], ['Holding time', a.holdingHours === null ? 'open' : a.holdingHours.toFixed(1) + ' h'], ['Quantity entered / exited', fmt(a.qty, 6) + ' / ' + fmt(a.exitQty, 6)], ['Average entry / exit', fmt(a.avgEntry) + ' / ' + (a.avgExit === null ? 'open' : fmt(a.avgExit))],
        ['Fill allocations', a.allocations.map(function (x) { return x.role + ' ' + x.fillId + ': ' + fmt(x.qty, 6) + ' @ ' + fmt(x.price) + ', fee ' + fmt(x.fee, 2); }).join('; ')], ['Realized / fees / net', signedFmt(a.realized) + ' / ' + fmt(a.fees, 2) + ' / ' + signedFmt(a.net)]], 'max-width:640px;margin:6px 0'),
      h('div', { class: 'tis-lbl', text: 'Known at entry (only bars closed before entry)' }),
      evidenceLine(a.evidenceAtEntry),
      h('div', { class: 'tis-lbl', text: 'At exit (for comparison; not used to judge the entry)' }),
      a.evidenceAtExit ? evidenceLine(a.evidenceAtExit) : h('p', { class: 'tis-prov', text: 'n/a' }),
      h('div', { class: 'tis-lbl', text: 'Rule checks' }),
      h('ul', { style: 'margin:0 0 0 18px' }, a.checks.map(function (c) { return h('li', { text: (c.pass === true ? '✓ ' : c.pass === false ? '✕ ' : '• ') + c.rule + ': ' + c.detail }); })),
      h('div', { class: 'tis-lbl', text: 'Timeline' }),
      h('ul', { style: 'margin:0 0 0 18px' }, a.timeline.map(function (x) { return h('li', null, [h('span', { class: 'tis-m', text: utcShort(x.timeUtc) + ' ' }), h('span', { class: 'tis-chip' + (x.knownAtEntry ? ' bull' : ' na'), text: x.knownAtEntry ? 'known at entry' : 'hindsight' }), ' ' + x.text]); })),
      a.missingContext.length ? h('div', { class: 'tis-note warn', text: 'Missing context: ' + a.missingContext.join('; ') + '.' }) : null,
      h('p', { class: 'tis-prov', text: a.disclaimer })]));
    box.scrollIntoView({ block: 'nearest' });
  }
  function evidenceLine(e) {
    if (!e || !e.available) return h('p', { class: 'tis-prov', text: 'Not available: ' + (e ? e.reason : 'no data') });
    return h('p', { class: 'tis-m', style: 'font-size:12.5px', text: 'Regime ' + e.regime + ' · composite ' + (e.score === null ? 'n/a' : e.score.toFixed(2)) + ' · trend ' + (e.groups.trend === null ? 'n/a' : e.groups.trend) + ' · momentum ' + (e.groups.momentum === null ? 'n/a' : e.groups.momentum) + ' · conflicts ' + e.conflicts.length + ' · last bar closed ' + utcShort(e.barCloseUtc) });
  }

  /* ---------- News, events and fundamentals ---------- */
  st.evFilter = { kinds: ['economic', 'corporate', 'news', 'fundamental'], text: '', onlyInstrument: true, asOf: 'now' };
  function tabEvents(p) {
    p.appendChild(h('div', { class: 'tis-note info', text: 'No licensed news or economic-data feed is connected. Import a CSV from a source you have the rights to use. Only the text in your file is shown; nothing is summarized or rated. Links to an event are matches by tag, not proof of cause.' }));
    p.appendChild(h('div', { style: 'display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap' }, [sel('e-tz', 'Time zone of times without offset', TZ_OPTIONS, ''), fileBtn('e-file', 'Import events CSV', '.csv,text/csv,text/plain', importEvents),
      h('button', { class: 'tis-btn', type: 'button', text: 'Erase events', onclick: function () { if (!confirm('Erase imported events?')) return; st.events = []; saveEvents(); renderTab(); } })]));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Columns: kind (economic, corporate, news, fundamental), title, event_time, available_at, value, unit, vintage, series, symbols, asset_class, source, url, text, metric, period.' }));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Economic series: a CSV downloaded from FRED or ALFRED (St. Louis Fed) is also accepted. ALFRED vintage columns (SERIES_YYYYMMDD) make each value known only from the end of its release day (New York); a plain FRED download has no release dates, so its values are listed as availability unknown and are never used as point-in-time evidence.' }));
    if (!st.events.length) { p.appendChild(h('div', { class: 'tis-empty' }, [h('b', { text: 'No events imported' }), h('p', { text: 'Charts and indicators work without them; the evidence simply shows that news and macro context are unknown.' })])); return; }
    var f = st.evFilter;
    var kinds = h('fieldset', { style: 'border:0;display:flex;gap:10px;flex-wrap:wrap;align-items:center' }, [h('legend', { class: 'tis-sr', text: 'Kinds' })].concat(EV.KINDS.map(function (k) {
      var cb = h('input', { type: 'checkbox', id: 'ek-' + k, onchange: function () { f.kinds = EV.KINDS.filter(function (x) { return $('ek-' + x).checked; }); later(renderTab); } }); cb.checked = f.kinds.indexOf(k) >= 0;
      return h('label', { for: 'ek-' + k, style: 'display:flex;gap:4px;align-items:center;font-size:13px' }, [cb, k]);
    })));
    var only = h('input', { type: 'checkbox', id: 'e-only', onchange: function () { f.onlyInstrument = this.checked; later(renderTab); } }); only.checked = f.onlyInstrument;
    var q = h('input', { id: 'e-q', class: 'tis-input', placeholder: 'Search text', value: f.text, onchange: function () { f.text = this.value; later(renderTab); } });
    var asOfSel = h('select', { id: 'e-asof', class: 'tis-select', onchange: function () { f.asOf = this.value; later(renderTab); } }, [h('option', { value: 'now', text: 'As of now' }), h('option', { value: 'tm', text: 'As of the time-machine moment' + (st.tm ? ' (' + utcShort(st.tm.asOfUtc) + ')' : '') })]);
    asOfSel.value = f.asOf;
    p.appendChild(h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:8px 0' }, [kinds, h('label', { for: 'e-only', style: 'display:flex;gap:4px;align-items:center;font-size:13px' }, [only, 'Only items tagged for the current instrument (untagged macro always shown)']), h('label', { for: 'e-q', class: 'tis-sr', text: 'Search' }), q, h('label', { for: 'e-asof', class: 'tis-sr', text: 'As of' }), asOfSel]));
    var asOfUtc = f.asOf === 'tm' && st.tm ? st.tm.asOfUtc : new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var list = EV.filter(st.events, { kinds: f.kinds, text: f.text || null, instrumentId: f.onlyInstrument && st.data ? st.data.inst.id : null });
    var view = EV.asOf(list, asOfUtc);
    p.appendChild(h('p', { class: 'tis-prov', text: 'As of ' + utcShort(asOfUtc) + ' UTC: ' + view.known.length + ' known · ' + view.unknownAvailability.length + ' with unknown availability · ' + view.notYetAvailable + ' not yet available (hidden) · ' + view.supersededVintages + ' older data vintage(s) replaced by a later release.' }));
    var nonFund = view.known.filter(function (e) { return e.kind !== 'fundamental'; });
    p.appendChild(eventList(nonFund.slice(0, 200), 'Known at this time'));
    if (view.unknownAvailability.length) p.appendChild(eventList(view.unknownAvailability.slice(0, 100), 'Availability unknown (never used as evidence)'));
    if (st.data) {
      var fa = EV.applicableFundamentals(view.known, assetClassOf(st.data.inst));
      p.appendChild(h('div', { class: 'tis-lbl', text: 'Fundamentals for ' + st.data.inst.id + ' (' + assetClassOf(st.data.inst) + ')' }));
      if (fa.applicable.length) p.appendChild(table(['Metric', 'Period', 'Value', 'Published (UTC)', 'Available (UTC)', 'Source'], fa.applicable.map(function (e) { return [e.metric || e.title, e.period, e.value === null ? 'n/a' : fmt(e.value, 2) + (e.unit ? ' ' + e.unit : ''), utcShort(e.eventTimeUtc), utcShort(e.availableAtUtc), e.sourceId]; }), [2]));
      else p.appendChild(h('p', { class: 'tis-prov', text: 'No fundamentals for this asset class.' }));
      if (fa.notApplicable.length) p.appendChild(h('p', { class: 'tis-prov', text: fa.notApplicable.length + ' fundamental item(s) belong to other asset classes and are not applied here.' }));
    }
  }
  function eventList(items, heading) {
    var wrap = h('div', null, [h('div', { class: 'tis-lbl', text: heading + ' (' + items.length + ')' })]);
    items.forEach(function (e) {
      var links = (e.sources || [{ sourceId: e.sourceId, sourceUrl: e.sourceUrl }]).map(function (s) {
        return s.sourceUrl ? h('a', { href: s.sourceUrl, target: '_blank', rel: 'noopener noreferrer nofollow', style: 'color:var(--tis-accent-text)', text: s.sourceId + ' ↗' }) : h('span', { text: s.sourceId });
      });
      var meta = [e.kind, 'event ' + utcShort(e.eventTimeUtc), 'available ' + utcShort(e.availableAtUtc)];
      if (e.value !== null) meta.push('value ' + fmt(e.value, 2) + (e.unit ? ' ' + e.unit : '') + (e.vintage ? ' (' + e.vintage + ')' : ''));
      var row = h('div', { style: 'padding:8px 0;border-bottom:1px solid var(--tis-grid)' }, [h('b', { text: e.title }), h('div', { class: 'tis-prov', text: meta.join(' · ') }), h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;font-size:12.5px' }, links)]);
      if (e.text) row.appendChild(h('details', null, [h('summary', { style: 'font-size:12.5px;cursor:pointer', text: 'Feed text' }), h('p', { style: 'font-size:13px;white-space:pre-wrap', text: e.text })]));
      wrap.appendChild(row);
    });
    return wrap;
  }
  function importEvents(e) {
    var file = e.target.files[0]; e.target.value = ''; if (!file) return;
    if (file.size > 30 * 1048576) { setNotice('err', 'File too large (max 30 MB).'); return; }
    file.text().then(function (text) {
      // A FRED or ALFRED download (first column observation_date or DATE) is read as economic data with vintage availability.
      var fred = /^\uFEFF?"?(observation_date|date)"?\s*,/i.test(text);
      var r = fred ? EV.parseFredCsv(text, { title: file.name.replace(/\.csv$/i, '').slice(0, 80) }) : EV.parseEventsCsv(text, { timeZone: $('e-tz').value || undefined });
      if (fred && r.ok) r.duplicatesMerged = r.duplicatesMerged || 0;
      if (!r.ok) { setNotice('err', 'Nothing was imported. ' + r.errors.slice(0, 6).join(' · ')); return; }
      var merged = EV.dedupe(st.events.concat(r.events));
      st.events = merged.events;
      saveEvents().then(function () { renderTab(); setNotice('ok', 'Imported ' + r.events.length + ' event(s); ' + (r.duplicatesMerged + merged.merged) + ' duplicate(s) merged.'); });
    });
  }

  /* ---------- Evidence-Time Machine ---------- */
  st.tm = null;
  function tabTimeMachine(p) {
    p.appendChild(h('div', { class: 'tis-note info', text: 'Rebuilds what was knowable at a past moment: only bars that had closed and events that had been published by then. Later data is excluded, so indicators cannot repaint.' }));
    if (!st.data) { p.appendChild(h('p', { class: 'tis-prov', text: 'Load an instrument first.' })); return; }
    var fb = st.data.horizons[finestBase()], lastClosed = B.closedAsOf(fb, Date.now(), { mode: 'assumed' }).pop();
    if (!fb.length || !lastClosed) { p.appendChild(h('p', { class: 'tis-prov', text: 'This dataset has no closed bars yet, so there is no past moment to rebuild.' })); return; }
    var first = Date.parse(fb[0].closeTimeUtc), last = Date.parse(lastClosed.closeTimeUtc);
    var step = C.TIMEFRAMES[finestBase()], cur = st.tm ? Date.parse(st.tm.asOfUtc) : Math.max(first, last - 7 * 864e5);
    var input = h('input', { id: 'tm-at', class: 'tis-input tis-m', type: 'datetime-local', step: '60', style: 'min-width:15em', value: new Date(cur).toISOString().slice(0, 16), min: new Date(first).toISOString().slice(0, 16), max: new Date(last).toISOString().slice(0, 16) });
    var slider = h('input', { id: 'tm-slider', type: 'range', min: String(first), max: String(last), step: String(step), value: String(Math.round(cur / step) * step), style: 'width:100%', 'aria-label': 'As-of moment' });
    slider.addEventListener('input', function () { input.value = new Date(Number(slider.value)).toISOString().slice(0, 16); });
    slider.addEventListener('change', function () { rebuild(Number(slider.value)); });
    input.addEventListener('change', function () { var ms = Date.parse(input.value + ':00Z'); if (!isNaN(ms)) rebuild(ms); });
    p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'tm-at' }, ['As-of moment (UTC)', input])]));
    p.appendChild(h('div', { style: 'margin:6px 0' }, [slider, h('div', { class: 'tis-prov', style: 'display:flex;justify-content:space-between' }, [h('span', { text: utcShort(new Date(first).toISOString()) }), h('span', { text: utcShort(new Date(last).toISOString()) + ' (latest closed bar)' })])]));
    var modeSel = h('select', { id: 'tm-mode', class: 'tis-select' }, [h('option', { value: 'strict', text: 'Strict (known availability)' }), h('option', { value: 'assumed', text: 'Assumption (at bar close)' })]);
    modeSel.value = st.tmMode || 'strict';
    modeSel.addEventListener('change', function () { st.tmMode = modeSel.value; rebuild(st.tm ? Date.parse(st.tm.asOfUtc) : cur); });
    p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'tm-mode' }, ['Replay mode', modeSel])]));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Strict uses only data whose availability time is known (stated by the source, or the time this app received it). Assumption also uses data with unknown availability, treated as available at bar close, and records every such assumption.' }));
    var out = h('div', { id: 'tm-out' }); p.appendChild(out);
    function rebuild(ms) { st.tm = timeMachine(ms, st.tmMode); st.tm.inst = st.data.inst; renderTimeMachine(out); }
    if (!st.tm || st.tm.inst !== st.data.inst) { st.tm = timeMachine(cur, st.tmMode); st.tm.inst = st.data.inst; }
    renderTimeMachine(out);
  }
  function timeMachine(asOfMs, mode) {
    mode = mode === 'assumed' ? 'assumed' : 'strict';
    var asOfUtc = new Date(asOfMs).toISOString().replace(/\.\d+Z$/, 'Z'), cal = calendarOf(st.data.inst), base = {}, closed = {};
    var res = { asOfUtc: asOfUtc, mode: mode, horizons: {}, violations: [] };
    Object.keys(st.data.base).forEach(function (tf) { base[tf] = B.closedAsOf(st.data.base[tf], asOfMs, { mode: mode }); });
    DECISION.forEach(function (tf) {
      var bars, everClosed, unknown = 0, incomplete = 0;
      if (st.data.base[tf]) {
        everClosed = st.data.base[tf].filter(function (b) { return b.status === 'closed' && Date.parse(b.closeTimeUtc) <= asOfMs; });
        bars = base[tf];
      } else {
        var src = Object.keys(base).filter(function (b) { return canDerive(b, tf); }).sort(function (a, b) { return C.TIMEFRAMES[b] - C.TIMEFRAMES[a]; })[0];
        var agg = src ? B.aggregate(base[src], tf, asOfMs, { calendar: cal }) : [];
        everClosed = src ? B.aggregate(st.data.base[src].filter(function (b) { return b.status === 'closed' && Date.parse(b.closeTimeUtc) <= asOfMs; }), tf, asOfMs, { calendar: cal }).filter(function (b) { return b.status === 'closed'; }) : [];
        bars = B.closedAsOf(agg, asOfMs, { mode: mode, requireComplete: true });
        incomplete = agg.filter(function (b) { return b.status === 'closed' && b.complete === false; }).length;
      }
      unknown = Math.max(0, everClosed.length - bars.length - incomplete);
      closed[tf] = bars;
      // Independent re-check of every bar that will be used (does not trust closedAsOf).
      bars.forEach(function (b) {
        if (b.status !== 'closed' || Date.parse(b.closeTimeUtc) > asOfMs) res.violations.push(tf + ' ' + b.openTimeUtc + ': closed after the as-of moment');
        var k = b.availableAtUtc || b.observedAtUtc;
        if (b.availabilityAssumed) { if (mode !== 'assumed') res.violations.push(tf + ' ' + b.openTimeUtc + ': assumed availability in strict mode'); }
        else if (!k) res.violations.push(tf + ' ' + b.openTimeUtc + ': no availability time');
        else if (Date.parse(k) > asOfMs) res.violations.push(tf + ' ' + b.openTimeUtc + ': available after the as-of moment');
      });
      var r = bars.length >= 2 ? T.regime.evaluate(bars) : null;
      res.horizons[tf] = { bars: bars.length, excludedUnknown: unknown, incomplete: incomplete, assumed: bars.filter(function (b) { return b.availabilityAssumed; }).length, lastBar: bars.length ? bars[bars.length - 1] : null, regime: r };
    });
    var evs = EV.asOf(EV.filter(st.events, { instrumentId: st.data.inst.id }), asOfUtc);
    evs.known.forEach(function (e) { if (Date.parse(e.availableAtUtc) > asOfMs) res.violations.push('event ' + e.id + ': published after the as-of moment'); });
    res.events = evs;
    var results = {}; DECISION.forEach(function (tf) { results[tf] = res.horizons[tf].regime; });
    res.packet = buildPacket(asOfUtc, mode, results, closed); res.closed = closed;
    res.check = C.verifyPacket(res.packet);
    return res;
  }
  function renderTimeMachine(out) {
    clear(out);
    var tm = st.tm, now = st.analysis, unknown = 0, assumed = 0, used = 0;
    DECISION.forEach(function (tf) { unknown += tm.horizons[tf].excludedUnknown; assumed += tm.horizons[tf].assumed; used += tm.horizons[tf].bars; });
    var bad = tm.violations.length + tm.check.violations.length;
    // No availability claim when nothing could be established: an empty result is not "verified".
    out.appendChild(bad ? h('div', { class: 'tis-note err', role: 'alert', text: '✕ ' + bad + ' availability check(s) failed: ' + tm.violations.concat(tm.check.violations.map(function (v) { return v.id + ' ' + v.reason; })).slice(0, 5).join('; ') })
      : !used || tm.check.status === 'no-evidence' ? h('div', { class: 'tis-note info', text: 'Nothing to verify at ' + utcShort(tm.asOfUtc) + ' UTC: no bar or event had an established availability time then, so no evidence is shown or claimed.' })
      : h('div', { class: 'tis-note ok', text: '✓ Independently re-checked: every bar used had closed by ' + utcShort(tm.asOfUtc) + ' UTC, ' + (tm.mode === 'strict' ? 'and every item had a known availability time at or before it' : 'and every item without a known availability time is listed as an assumption') + ' (' + tm.check.checked + ' evidence items checked).' }));
    if (!used) out.appendChild(h('div', { class: 'tis-note warn', text: tm.mode === 'strict' ? 'No bar had a known availability time at this moment. Coinbase does not publish when a candle became available, so bars are only known from the time this app received them (' + (st.data.source.receivedAtUtc ? utcShort(st.data.source.receivedAtUtc) + ' UTC' : 'unknown') + '). Choose a later moment, or switch to Assumption mode to replay with bars treated as available at their close.' : 'No closed bars at this moment.' }));
    if (tm.mode === 'strict' && unknown) out.appendChild(h('div', { class: 'tis-note info', text: unknown + ' closed bar(s) with unknown availability at this moment were excluded (strict mode never substitutes the close time).' }));
    if (tm.mode === 'assumed') out.appendChild(h('div', { class: 'tis-note warn', text: 'Assumption mode: ' + assumed + ' bar(s) with unknown availability are treated as available at their close. This is an assumption, not evidence; it is recorded in the snapshot (' + tm.packet.provenance.assumptions.length + ' assumption(s)).' }));
    var rows = DECISION.map(function (tf) {
      var x = tm.horizons[tf], r = x.regime, n = now && now.horizons[tf] && now.horizons[tf].regime, lb = x.lastBar;
      return [tf, String(x.bars), String(x.excludedUnknown) + (x.incomplete ? ' (+' + x.incomplete + ' incomplete)' : ''), lb ? utcShort(lb.closeTimeUtc) : 'none',
        lb ? (lb.availabilityAssumed ? 'unknown · assumed at close' : lb.availableAtUtc ? utcShort(lb.availableAtUtc) : lb.observedAtUtc ? 'received ' + utcShort(lb.observedAtUtc) : 'unknown') : 'n/a',
        r ? r.regime + ' (' + (r.score === null ? 'n/a' : r.score.toFixed(2)) + ')' : 'insufficient data', n ? n.regime + ' (' + (n.score === null ? 'n/a' : n.score.toFixed(2)) + ')' : 'n/a', r ? (r.conflicts.length ? r.conflicts.map(function (c) { return c.groups.join(' vs '); }).join(', ') : 'none') : 'n/a'];
    });
    out.appendChild(h('div', { class: 'tis-lbl', text: 'Then vs now' }));
    out.appendChild(table(['Horizon', 'Bars used', 'Excluded (unknown availability)', 'Last bar closed (UTC)', 'Availability', 'Regime then', 'Regime now', 'Conflicts then'], rows, [1, 2]));
    var gapsThen = []; DECISION.forEach(function (tf) { var r = tm.horizons[tf].regime; if (r) r.gaps.forEach(function (g) { gapsThen.push(tf + ': ' + g); }); });
    out.appendChild(h('div', { class: 'tis-lbl', text: 'Known and unknown at that moment' }));
    out.appendChild(kvBox([['Mode', tm.mode === 'strict' ? 'Strict (known availability only)' : 'Assumption (unknown treated as at close)'], ['Events known', tm.events.known.length], ['Events with unknown availability', tm.events.unknownAvailability.length + (tm.mode === 'strict' ? ' (not used)' : ' (used as assumptions)')], ['Events published later (excluded)', tm.events.notYetAvailable], ['Older data vintages replaced', tm.events.supersededVintages], ['Evidence items excluded from the snapshot', tm.packet.excluded.length], ['Evidence gaps', gapsThen.length ? gapsThen.slice(0, 6).join('; ') : 'none']]));
    if (tm.events.known.length) out.appendChild(eventList(tm.events.known.slice(0, 20), 'Events known then'));
    out.appendChild(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px' }, [
      h('button', { class: 'tis-btn', type: 'button', text: 'Show this moment on the chart', onclick: function () {
        var bars = B.closedAsOf(st.data.horizons[st.tf] || [], Date.parse(tm.asOfUtc), { mode: tm.mode }); if (!bars.length) { announce('No bars known at this moment'); return; }
        var closes = bars.map(function (b) { return b.close; });
        st.chart.setData(bars, [{ label: 'EMA9', values: I.ema(closes, 9), color: 's1' }, { label: 'EMA21', values: I.ema(closes, 21), color: 's2', dash: [5, 3] }], []);
        st.chart.setMarkers([{ openTimeUtc: bars[bars.length - 1].openTimeUtc, label: 'as-of', text: 'Time-machine moment ' + utcShort(tm.asOfUtc) + ' UTC' }]);
        st.tmChart = true; $('tis-tm-back').hidden = false; $('tis-canvas').focus(); announce('Chart shows bars known at ' + utcShort(tm.asOfUtc));
      } }),
      h('button', { class: 'tis-btn pri', type: 'button', text: 'Save snapshot of this moment', disabled: bad || !used ? '' : null, onclick: function () { if (bad || !used) return; savePacket(tm.packet, tm.closed, true); } })]));
  }

  /* ---------- Risk extras: drawdown, volatility, correlation, exposure ---------- */
  function riskExtras(p) {
    if (!st.data) return;
    var cal = calendarOf(st.data.inst), bars = B.closedAsOf(st.data.horizons[st.tf] || [], Date.now(), { requireComplete: true }), closes = bars.map(function (b) { return b.close; });
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Historical drawdown of ' + st.data.inst.id + ' (' + st.tf + ', closed bars)' }));
    if (closes.length > 2) {
      var d = K.maxDrawdown(closes), ann = null;
      try { ann = BT.annualization(st.tf, cal); } catch (e) { ann = null; } // no convention without a verified exchange calendar
      // Volatility from returns between ADJACENT calendar slots only: a return never spans a missing period.
      var rets = B.contiguousReturns(bars, cal), win = rets.slice(-30), vol = null;
      if (win.length >= 2) { var mean = win.reduce(function (s2, x) { return s2 + x.r; }, 0) / win.length; vol = Math.sqrt(win.reduce(function (s2, x) { return s2 + (x.r - mean) * (x.r - mean); }, 0) / (win.length - 1) * (ann ? ann.periodsPerYear : 1)); }
      p.appendChild(kvBox([['Period', utcShort(bars[0].openTimeUtc) + ' → ' + utcShort(bars[bars.length - 1].closeTimeUtc) + ' UTC'], ['Max drawdown', (d.maxDrawdown * 100).toFixed(2) + '%'], ['Peak → trough', utcShort(bars[d.peakIndex].closeTimeUtc) + ' → ' + utcShort(bars[d.troughIndex].closeTimeUtc)], ['Longest time below a previous high', d.longestUnderwaterBars + ' bars'],
        [ann ? 'Realized volatility (annualized)' : 'Realized volatility (per bar, not annualized)', vol === null ? 'n/a (needs 3 adjacent bars)' : (vol * 100).toFixed(ann ? 1 : 3) + '% from the last ' + win.length + ' returns between adjacent bars' + (bars.length - 1 - rets.length ? '; ' + (bars.length - 1 - rets.length) + ' return(s) spanning missing bars excluded' : '')],
        ['Annualization', ann ? ann.convention : 'none: this exchange has no verified calendar here, so bars per year are unknown (gaps cannot be detected either)']]));
    }
    var corrBox = h('div'); p.appendChild(h('div', { class: 'tis-lbl', text: 'Correlation of daily log returns with other cached instruments' })); p.appendChild(corrBox);
    var mine = st.data.horizons['1d'] ? B.closedAsOf(st.data.horizons['1d'], Date.now(), { requireComplete: true }) : [];
    S.all('cache').then(function (rows) {
      var others = rows.filter(function (r) { return /\|1d\|/.test(r.key) && r.key.split('|')[1] !== st.data.inst.id && r.value && r.value.bars; });
      if (!mine.length || !others.length) { corrBox.appendChild(h('p', { class: 'tis-prov', text: 'Load at least two instruments with daily bars to compare.' })); return; }
      corrBox.appendChild(table(['Instrument', 'Correlation r', 'Paired intervals', 'Intervals skipped (gap in either series)'], others.map(function (o) {
        var al = K.alignedReturns(mine, B.closedAsOf(o.value.bars, Date.now()), cal), c = K.correlation(al.pairs.map(function (x) { return x.a; }), al.pairs.map(function (x) { return x.b; }));
        return [o.key.split('|')[1], c.ok ? c.r.toFixed(2) : c.errors[0], String(al.pairs.length), String(al.skipped)];
      }), [1, 2, 3]));
      corrBox.appendChild(h('p', { class: 'tis-prov', text: 'Pearson r on returns over identical intervals (same start and end bar in both series, adjacent calendar slots); correlation is not stable over time and is not a hedge guarantee.' }));
    });
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Portfolio exposure of open journal positions (per currency)' }));
    var L = J.ledger(st.journal.fills, { initialCash: st.journal.initialCash });
    var marks = {};
    if (st.data) { var lc = (st.data.horizons[finestBase()] || []).filter(function (b) { return b.status === 'closed'; }).pop(); if (lc && instCurrency()) marks[st.data.inst.id] = { price: lc.close, asOfUtc: lc.closeTimeUtc, source: st.data.source.name, currency: instCurrency() }; }
    var ex = K.exposure(L.positions, marks), cs = Object.keys(ex.byCurrency).sort();
    if (!cs.length) { p.appendChild(h('p', { class: 'tis-prov', text: 'No open positions in the journal.' })); return; }
    cs.forEach(function (c) {
      var e = ex.byCurrency[c], cash = L.byCurrency[c] ? L.byCurrency[c].cash : null;
      var con = K.concentration(L.positions.filter(function (x) { return x.currency === c; }).map(function (x) { return { key: x.instrumentId, value: x.qty * x.avgPrice }; }));
      p.appendChild(table(['Currency ' + c, 'Gross', 'Net', 'Notes'], [['At acquisition cost', fmt(e.atCost.gross, 2), signedFmt(e.atCost.net), cash !== null ? 'gross ÷ (cash + net at cost) ' + ((cash + e.atCost.net) > 0 ? (e.atCost.gross / (cash + e.atCost.net)).toFixed(2) + '×' : 'n/a') : 'set starting cash in the Journal for leverage'],
        ['At current market', e.atMarket.marks.length ? fmt(e.atMarket.gross, 2) : 'n/a', e.atMarket.marks.length ? signedFmt(e.atMarket.net) : 'n/a', (e.atMarket.marks.length ? 'marks: ' + e.atMarket.marks.map(function (m) { return m.instrumentId + ' ' + fmt(m.price) + ' (' + utcShort(m.asOfUtc) + ' UTC)'; }).join(', ') : '') + (e.atMarket.unmarked.length ? (e.atMarket.marks.length ? '; ' : '') + 'no current price for ' + e.atMarket.unmarked.join(', ') + ' (not included)' : '')]], [1, 2]));
      if (con.ok) p.appendChild(h('p', { class: 'tis-prov', text: 'Weights at cost: ' + con.weights.map(function (w) { return w.key + ' ' + (w.weight * 100).toFixed(1) + '%'; }).join(', ') + ' · Herfindahl ' + con.herfindahl.toFixed(3) }));
    });
    var base = st.journal.base, rates = st.journal.fx || [];
    if (cs.length > 1) {
      var tot = 0, miss = [];
      cs.forEach(function (c) { var g = ex.byCurrency[c].atCost.gross; if (c === base) tot += g; else { var r = rates.filter(function (x) { return x.from === c && x.to === base && C.validateFxRate(x).ok; })[0]; if (r) tot += g * r.value; else miss.push(c); } });
      p.appendChild(h('div', { class: 'tis-note ' + (miss.length || !base ? 'warn' : 'info'), text: !base ? 'Positions are in several currencies; choose a base currency and enter sourced rates in the Journal to see a combined exposure.' : miss.length ? 'Combined exposure needs a valid ' + miss.join(', ') + ' to ' + base + ' rate (missing FX rate). Currencies are shown separately.' : 'Combined gross exposure at cost ≈ ' + fmt(tot, 2) + ' ' + base + ' using user-declared rates saved in the Journal (not independently verified).' }));
    }
  }

  /* ---------- Backtest extras: walk-forward and trial log ---------- */
  function trialsKey() { return 'trials|' + st.data.inst.source + '|' + st.data.inst.id; }
  function logTrial(entry) { return S.get('settings', trialsKey()).then(function (list) { list = Array.isArray(list) ? list : []; list.push(entry); return S.put('settings', trialsKey(), list.slice(-500)); }).catch(function () {}); }
  function backtestExtras(p, getRules) {
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Walk-forward check (same frozen parameters on consecutive out-of-sample windows)' }));
    p.appendChild(h('div', { class: 'tis-form' }, [numInput('wf-train', 'Training bars', { value: 300 }), numInput('wf-embargo', 'Embargo bars', { value: 10 }), numInput('wf-test', 'Test bars', { value: 100 })]));
    var out = h('div', { id: 'wf-out', 'aria-live': 'polite' });
    p.appendChild(h('div', { style: 'margin:8px 0' }, [h('button', { class: 'tis-btn', type: 'button', text: 'Run walk-forward', onclick: run })])); p.appendChild(out);
    var trialBox = h('div'); p.appendChild(h('div', { class: 'tis-lbl', text: 'Trial log for this instrument' })); p.appendChild(trialBox);
    function showTrials() {
      clear(trialBox);
      S.get('settings', trialsKey()).then(function (list) {
        list = Array.isArray(list) ? list : [];
        trialBox.appendChild(h('p', { class: 'tis-prov', text: list.length + ' trial(s) recorded. The more variations you try, the more likely the best one looks good by luck; report the count with any result.' }));
        if (list.length) trialBox.appendChild(table(['Run (UTC)', 'Kind', 'Horizon', 'Parameters', 'Net', 'Trades', 'Hash'], list.slice(-20).reverse().map(function (t) { return [utcShort(t.atUtc), t.kind, t.tf, t.params, t.net === null ? 'n/a' : t.net.toFixed(2) + '%', String(t.trades), t.hash.slice(0, 10)]; }), [4, 5]));
      });
    }
    showTrials();
    st.onTrial = showTrials;
    function run() {
      clear(out);
      var g = getRules(); if (!g) return;
      var raw = function (id) { return $(id).value === '' ? NaN : Number($(id).value); }, bars = g.bars;
      var o = { trainBars: raw('wf-train'), embargoBars: raw('wf-embargo'), testBars: raw('wf-test') };
      var plan = BT.walkForward(bars.length, o); // validates and bounds the parameters before any work is queued
      if (!plan.ok) { out.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: 'Cannot run: ' + plan.errors.join('; ') + '.' })); return; }
      if (!plan.folds.length) { out.appendChild(h('div', { class: 'tis-note err', text: 'Not enough bars (' + bars.length + ') for one training + embargo + test window.' })); return; }
      var warm = BT.requiredWarmup(g.rules);
      out.appendChild(h('div', { class: 'tis-note', text: 'Running ' + plan.folds.length + ' fold(s), each evaluated separately…' }));
      runJob('walkforward', { bars: bars, rules: g.rules, opts: Object.assign({ seed: 42, mode: $('b-mode').value, gapPolicy: $('b-gap').value, calendar: calendarOf(st.data.inst) }, o) }, 60000, 'backtest').then(function (r) {
        if (!out.isConnected || !st.data || st.data.inst !== g.inst) return;
        clear(out); r = r.result; if (!r.ok) { out.appendChild(h('div', { class: 'tis-note err', text: r.errors.join('; ') })); return; }
        var pc = function (x) { return x === null || x === undefined ? 'n/a' : (x >= 0 ? '+' : '') + x.toFixed(2) + '%'; };
        var rows = r.folds.map(function (f) {
          var oos = f.outOfSample.stats, ins = f.inSample.stats;
          return [String(f.fold), utcShort(bars[f.train[0]].openTimeUtc) + ' → ' + utcShort(bars[f.train[1]].closeTimeUtc), utcShort(bars[f.test[0]].openTimeUtc) + ' → ' + utcShort(bars[f.test[1]].closeTimeUtc),
            ins ? pc(ins.netReturnPct) : f.inSample.error, oos ? pc(oos.netReturnPct) : f.outOfSample.error, oos ? pc(oos.benchmarkReturnPct) : 'n/a', oos ? String(oos.trades) : 'n/a', String(f.warmupBarsUsed) + (f.warmupShort ? ' (short)' : '')];
        });
        out.appendChild(table(['Fold', 'Train window (UTC)', 'Test window (UTC)', 'Train return', 'Test return', 'Test benchmark', 'Test trades', 'Warm-up bars'], rows, [3, 4, 5, 6, 7]));
        out.appendChild(h('p', { class: 'tis-prov', text: r.summary.beatBenchmark + ' of ' + r.summary.evaluated + ' test windows beat buy-and-hold (mean test return ' + pc(r.summary.meanOutOfSampleReturnPct) + '). ' + r.policy + ' Warm-up needed: ' + warm + ' bars. Rules hash ' + r.rulesHash.slice(0, 12) + '… (identical in every fold). Few folds give weak evidence.' }));
        logTrial({ atUtc: new Date().toISOString(), kind: 'walk-forward', tf: g.tf, params: g.label, net: r.summary.meanOutOfSampleReturnPct, trades: r.folds.reduce(function (s, f) { return s + (f.outOfSample.stats ? f.outOfSample.stats.trades : 0); }, 0), hash: r.rulesHash }).then(showTrials);
      }).catch(function (e) { if (!out.isConnected) return; clear(out); out.appendChild(h('div', { class: 'tis-note err', text: e.message })); });
    }
  }

  /* ---------- Matrix drill-down ---------- */
  function matrixDrill(id, tf) {
    var box = $('tis-drill'); if (!box) return; clear(box);
    var reg = st.analysis.horizons[tf] && st.analysis.horizons[tf].regime; if (!reg) return;
    var e = reg.evidence.find(function (x) { return x.id === id; }); if (!e) return;
    var counter = Object.keys(reg.groups).filter(function (g) { return g !== e.group && reg.groups[g] !== null && e.contribution !== null && Math.sign(reg.groups[g]) === -Math.sign(e.contribution) && Math.abs(reg.groups[g]) >= 0.05; });
    box.appendChild(h('div', { class: 'tis-panel tis-pb', style: 'margin-top:10px;max-width:720px' }, [h('div', { class: 'tis-lbl', text: 'Drill-down · ' + id.replace(/_/g, ' ') + ' · ' + tf }),
      kvBox([['Formula', e.formula], ['Version', e.version], ['Raw value', e.raw === null ? 'not ready' : fmt(e.raw, 4)], ['Normalized contribution', e.contribution === null ? 'none (informational)' : e.contribution.toFixed(4)], ['Group', e.group + (e.correlatedGroup ? ' (correlated: one vote with the other oscillators)' : '')], ['Source bar closed (UTC)', utcShort(e.barCloseUtc)], ['Regime methodology', 'v' + reg.methodologyVersion]], 'max-width:none'),
      h('p', { class: 'tis-prov', style: 'margin-top:6px', text: counter.length ? 'Counter-evidence: ' + counter.map(function (g) { return g + ' ' + reg.groups[g].toFixed(2); }).join(', ') + '.' : 'No opposing group on this horizon.' })]));
  }

  /* ---------- Chart: compare and notes ---------- */
  function notesKey() { return 'notes|' + st.data.inst.source + '|' + st.data.inst.id + '|' + st.tf; }
  function refreshNotes() { if (!st.data) return; S.get('settings', notesKey()).then(function (n) { st.notes = Array.isArray(n) ? n : []; st.chart.setMarkers(st.notes); renderNoteList(); }).catch(function () {}); }
  function renderNoteList() {
    var el = $('tis-notes'); if (!el) return; clear(el);
    (st.notes || []).forEach(function (n, i) { el.appendChild(h('li', null, [h('span', { class: 'tis-m', text: (i + 1) + '. ' + utcShort(n.openTimeUtc) + ' ' }), n.text + ' ', h('button', { class: 'tis-btn', type: 'button', style: 'min-height:28px;padding:2px 8px', 'aria-label': 'Delete note ' + (i + 1), text: '✕', onclick: function () { st.notes.splice(i, 1); n.label = null; S.put('settings', notesKey(), st.notes.map(function (x, j) { return Object.assign(x, { label: String(j + 1) }); })).then(refreshNotes); } })])); });
  }
  function addNote(ev) {
    ev.preventDefault();
    var b = st.chart.cursorBar(), txt = $('tis-note-text').value.trim().slice(0, 200);
    if (!b || !txt) { announce('Select a bar on the chart and type a note'); return; }
    st.notes = (st.notes || []).concat([{ openTimeUtc: b.openTimeUtc, text: txt, label: String((st.notes || []).length + 1), createdAtUtc: new Date().toISOString() }]);
    $('tis-note-text').value = '';
    S.put('settings', notesKey(), st.notes).then(refreshNotes).catch(storageWarn);
  }
  function populateCompare() {
    var s = $('tis-compare'); if (!s || !st.data) return;
    var keep = s.value; clear(s); s.appendChild(h('option', { value: '', text: 'Compare with… (none)' }));
    st.watchlist.filter(function (w) { return w.source === 'coinbase' && w.id !== st.data.inst.id; }).forEach(function (w) { s.appendChild(h('option', { value: w.id, text: w.id + ' (from local cache)' })); });
    s.value = keep;
  }
  function applyCompare() {
    var id = $('tis-compare').value;
    if (!id || !st.data) { st.compare = null; renderChart(); return; }
    S.get('cache', cacheKey({ source: 'coinbase', id: id }, '1h')).then(function (h1) {
      return S.get('cache', cacheKey({ source: 'coinbase', id: id }, '1d')).then(function (d1) {
        if (!h1 || !d1) { setNotice('warn', id + ' has no cached data yet: open it once from the watchlist, then compare.'); $('tis-compare').value = ''; st.compare = null; renderChart(); return; }
        st.compare = { id: id, horizons: deriveHorizons({ '1h': h1.bars, '1d': d1.bars }), savedAtUtc: h1.savedAtUtc };
        renderChart();
      });
    });
  }
  function compareOverlay(bars) {
    if (!st.compare) return null;
    var other = st.compare.horizons[st.tf]; if (!other) return null;
    var m = {}; other.forEach(function (b) { m[b.openTimeUtc] = b.close; });
    var start = Math.max(0, bars.length - 160), base = null, k;
    for (k = start; k < bars.length; k++) if (m[bars[k].openTimeUtc] != null) { base = k; break; }
    if (base === null) return null;
    var scale = bars[base].close / m[bars[base].openTimeUtc];
    return { label: st.compare.id + ' rebased', color: 's4', dash: [2, 2], values: bars.map(function (b, i) { return i < base || m[b.openTimeUtc] == null ? null : m[b.openTimeUtc] * scale; }) };
  }

  /* ---------- Init ---------- */
  function init() {
    st.chart = T.chart.create($('tis-canvas'), $('tis-readout'));
    $('tis-tf').querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { st.tf = b.getAttribute('data-tf'); renderQuote(); renderChart(); renderFreshness(); renderInspector(); if (st.data && st.data.inst.source === 'binance' && st.stream && st.stream.tf !== bnStreamTf()) startStream(st.data.inst); }); });
    var tabs = $('tis-tabs').querySelectorAll('button');
    tabs.forEach(function (b, i) {
      b.addEventListener('click', function () { st.tab = b.getAttribute('data-tab'); renderTab(); });
      b.addEventListener('keydown', function (e) { var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null; if (j === null) return; e.preventDefault(); var t = tabs[(j + tabs.length) % tabs.length]; t.focus(); t.click(); });
    });
    $('tis-add').addEventListener('submit', addSymbol);
    $('tis-open-import').addEventListener('click', openImport);
    $('csv-form').addEventListener('submit', doImport);
    $('csv-cancel').addEventListener('click', function () { var d = $('tis-import'); if (d.close) d.close(); else d.removeAttribute('open'); });
    $('tis-snapshot').addEventListener('click', saveSnapshot);
    $('tis-compare').addEventListener('change', applyCompare);
    $('tis-note-form').addEventListener('submit', addNote);
    $('tis-tm-back').addEventListener('click', function () { renderChart(); });
    var hist = $('tis-history');
    if (hist) {
      hist.addEventListener('change', function () {
        st.history = HISTORY_PRESETS[hist.value] ? hist.value : 'standard';
        S.put('settings', 'history', st.history, S.gen()).catch(function () {});
        if (isLive(st.current)) loadLive(st.current);
      });
      S.get('settings', 'history').then(function (v) { if (HISTORY_PRESETS[v]) { st.history = v; hist.value = v; } }).catch(function () {});
    }
    $('tis-refresh').addEventListener('click', function () { if (isLive(st.current)) loadLive(st.current); });
    window.addEventListener('online', function () { renderFreshness(); if (isLive(st.current)) loadLive(st.current); });
    if ($('tis-source')) {
      // Live sources that are switched off are not offered at all; with none left the add-instrument form is removed.
      Array.prototype.slice.call($('tis-source').options).forEach(function (o) { if (!P.liveEnabled(o.value)) o.parentNode.removeChild(o); });
      if (!$('tis-source').options.length && $('tis-add')) $('tis-add').parentNode.removeChild($('tis-add'));
      else { $('tis-source').addEventListener('change', syncSymbolPlaceholder); syncSymbolPlaceholder(); $('tis-symbol').addEventListener('focus', pairSearchStarted); $('tis-symbol').addEventListener('input', pairSearchStarted); }
    }
    // Refresh and history depth only apply to live data: hidden while every live source is switched off.
    if (!anyLive()) ['tis-refresh', 'tis-history'].forEach(function (id) { if ($(id)) $(id).hidden = true; });
    window.addEventListener('offline', renderFreshness);
    setInterval(renderFreshness, 15000);
    renderTab();
    Promise.all([loadWatchlist(), loadJournalAndEvents(), loadTdSettings()]).then(function () {
      renderWatchlist();
      setState('empty', emptyMessage());
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof self !== 'undefined' ? self : this);
