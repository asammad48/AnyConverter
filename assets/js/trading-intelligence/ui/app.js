/* Trading Intelligence Studio - workspace controller (Phase 01). Research and paper analysis only; no orders. */
(function (root) {
  'use strict';
  var T = root.TIS, C = T.contracts, B = T.bars, I = T.indicators, P = T.providers, S = T.store, K = T.risk, BT = T.backtest;
  var HORIZONS = ['30m', '1h', '4h', '1d', '1w'], DECISION = C.DECISION_HORIZONS;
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

  var DEFAULT_WATCHLIST = [{ id: 'BTC-USD', source: 'coinbase', name: 'Bitcoin / US Dollar' }, { id: 'ETH-USD', source: 'coinbase', name: 'Ether / US Dollar' }];
  var st = { watchlist: [], current: null, tf: '1h', data: null, analysis: null, chart: null, pollTimer: null, loadCtl: null, worker: null, jobs: {}, jobSeq: 0, tab: 'matrix' };

  /* ---------- Compute job manager (worker with timeout, cancellation and main-thread fallback) ---------- */
  function workerUrl() { return document.querySelector('script[src*="trading-intelligence/ui/app.js"]').src.replace('ui/app.js', 'core/compute-worker.js').split('?')[0]; }
  function ensureWorker() {
    if (st.worker !== null) return st.worker;
    try { st.worker = new Worker(workerUrl()); st.worker.onmessage = function (e) { var j = st.jobs[e.data.id]; if (j) { delete st.jobs[e.data.id]; clearTimeout(j.timer); e.data.status === 'succeeded' ? j.resolve(e.data) : j.reject(new Error(e.data.error)); } }; }
    catch (e) { st.worker = false; }
    return st.worker;
  }
  function runJob(kind, payload, timeoutMs) {
    var id = 'job' + (++st.jobSeq), w = ensureWorker();
    if (!w) { // fallback: same code on the main thread (labelled in the Data tab)
      st.workerMode = 'main-thread fallback';
      return new Promise(function (resolve) { setTimeout(function () {
        var t0 = performance.now(), out;
        if (kind === 'analysis') { out = { horizons: {} }; Object.keys(payload.horizons).forEach(function (k) { var b = payload.horizons[k]; out.horizons[k] = { regime: b.length ? T.regime.evaluate(b) : null, indicators: b.length ? I.computeStandardSet(b) : null }; }); }
        else out = BT.run(payload.bars, payload.rules, payload.opts);
        resolve({ result: out, elapsedMs: performance.now() - t0 });
      }, 0); });
    }
    st.workerMode = 'web worker';
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { delete st.jobs[id]; w.terminate(); st.worker = null; reject(Object.assign(new Error('Computation exceeded ' + timeoutMs / 1000 + ' s and was stopped'), { code: 'timeout' })); }, timeoutMs);
      st.jobs[id] = { resolve: resolve, reject: reject, timer: timer };
      w.postMessage(Object.assign({ id: id, kind: kind }, payload));
    });
  }
  function cancelJobs() { Object.keys(st.jobs).forEach(function (id) { clearTimeout(st.jobs[id].timer); st.jobs[id].reject(Object.assign(new Error('cancelled'), { code: 'cancelled' })); delete st.jobs[id]; }); if (st.worker) { st.worker.terminate(); st.worker = null; } }

  /* ---------- Data loading ---------- */
  function cacheKey(inst, tf) { return [inst.source, inst.id, tf, 'not-applicable', C.SCHEMA_VERSION].join('|'); }
  function deriveHorizons(base) {
    // Each horizon comes from the provider directly, or is aggregated (closed as of now) from the coarsest finer base
    // that divides it evenly. Weekly bars are only built from daily bars.
    var now = Date.now(), out = {};
    HORIZONS.forEach(function (tf) {
      if (base[tf]) { out[tf] = base[tf]; return; }
      var src = Object.keys(base).filter(function (b) {
        if (C.TIMEFRAMES[b] >= C.TIMEFRAMES[tf]) return false;
        return tf === '1w' ? b === '1d' : C.TIMEFRAMES[tf] % C.TIMEFRAMES[b] === 0;
      }).sort(function (a, b) { return C.TIMEFRAMES[b] - C.TIMEFRAMES[a]; })[0];
      out[tf] = src ? B.aggregate(base[src], tf, now) : null;
    });
    return out;
  }
  function loadCoinbase(inst) {
    if (st.loadCtl) st.loadCtl.abort();
    var ctl = st.loadCtl = new AbortController();
    setState('loading');
    var prog = function (p) { $('tis-progress').style.width = Math.round(p * 100) + '%'; };
    // Show cached bars first (labelled as cached), then refresh.
    Promise.all([S.get('cache', cacheKey(inst, '1h')), S.get('cache', cacheKey(inst, '1d'))]).then(function (c) {
      if (c[0] && c[1] && !st.data) applyData(inst, { '1h': c[0].bars, '1d': c[1].bars }, Object.assign({}, c[0].source, { dataStatus: 'historical', cachedAtUtc: c[0].savedAtUtc }), c[0].gaps.concat(c[1].gaps), true);
    }).catch(function () {});
    return Promise.all([P.coinbaseCandles(inst.id, '1h', 3, { signal: ctl.signal, onProgress: prog }), P.coinbaseCandles(inst.id, '1d', 2, { signal: ctl.signal })])
      .then(function (r) {
        if (ctl.signal.aborted) return;
        var saved = new Date().toISOString();
        S.put('cache', cacheKey(inst, '1h'), { bars: r[0].bars, gaps: r[0].gaps, source: r[0].source, savedAtUtc: saved }).catch(function () { storageWarn(); });
        S.put('cache', cacheKey(inst, '1d'), { bars: r[1].bars, gaps: r[1].gaps, source: r[1].source, savedAtUtc: saved }).catch(function () { storageWarn(); });
        applyData(inst, { '1h': r[0].bars, '1d': r[1].bars }, r[0].source, r[0].gaps.concat(r[1].gaps), false, { invalid: r[0].invalid.length + r[1].invalid.length, conflicts: r[0].conflicts.length + r[1].conflicts.length, coverage: r[0].coverage });
        schedulePoll(inst);
      })
      .catch(function (e) { if (e.code === 'cancelled') return; showLoadError(e, inst); });
  }
  function storageWarn() { setNotice('warn', 'Could not save to local storage (it may be full). Export your data and clear the cache in the Data tab.'); }
  function schedulePoll(inst) {
    clearTimeout(st.pollTimer);
    st.pollTimer = setTimeout(function () {
      if (document.visibilityState !== 'visible' || !navigator.onLine || st.current !== inst) return schedulePoll(inst);
      Promise.all([P.coinbaseCandles(inst.id, '1h', 1, {}), P.coinbaseCandles(inst.id, '1d', 1, {})]).then(function (r) {
        if (st.current !== inst || !st.data) return;
        var merge = function (old, fresh) { var m = {}; old.concat(fresh).forEach(function (b) { m[b.openTimeUtc] = b; }); return B.normalize(Object.keys(m).map(function (k) { return m[k]; })).bars; };
        applyData(inst, { '1h': merge(st.data.base['1h'], r[0].bars), '1d': merge(st.data.base['1d'], r[1].bars) }, r[0].source, st.data.gaps, false, st.data.quality);
        st.retry = 0; schedulePoll(inst);
      }).catch(function () { st.retry = (st.retry || 0) + 1; renderFreshness(); st.pollTimer = setTimeout(function () { schedulePoll(inst); }, Math.min(300000, 15000 * Math.pow(2, st.retry))); });
    }, 60000);
  }
  function showLoadError(e, inst) {
    var msg = e.code === 'quota' ? 'The provider rate limit was reached. Cached data stays usable; try again in a minute.'
      : e.code === 'timeout' ? 'The provider did not answer in time.'
      : e.code === 'network' ? (navigator.onLine ? 'The data provider could not be reached from this browser (network, CORS or an ad/privacy blocker).' : 'You are offline.')
      : e.code === 'http' ? 'The provider refused the request (' + e.message + '). The symbol may not exist on this venue.'
      : 'Data could not be loaded: ' + e.message;
    if (st.data && st.data.inst === inst) { setNotice('err', msg + ' Showing earlier data, marked as historical.'); st.data.source.dataStatus = 'historical'; renderFreshness(); return; }
    setState('error', msg, function () { loadCoinbase(inst); });
  }

  function applyData(inst, base, source, gaps, fromCache, quality) {
    var sameInstrument = st.data && st.data.inst === inst;
    var hz = deriveHorizons(base);
    st.data = { inst: inst, base: base, horizons: hz, source: source, gaps: gaps || [], fromCache: fromCache, quality: quality || {}, loadedAt: Date.now() };
    setState('ready'); renderWatchlist(); renderQuote(); renderChart(); renderFreshness();
    // A refresh of the same instrument must not rebuild tabs with forms or results the user is working in.
    if (sameInstrument) refreshDisplayTab(); else renderTab();
    analyse();
  }
  // Tabs that only display computed data can be rebuilt on every update; Risk, Backtest, Journal and Events keep their state.
  function refreshDisplayTab() { if (st.tab === 'matrix' || st.tab === 'data') renderTab(); }

  /* ---------- Analysis ---------- */
  function closedByHorizon() {
    var out = {}, now = Date.now();
    DECISION.forEach(function (tf) { var b = st.data.horizons[tf]; out[tf] = b ? B.closedAsOf(b, now) : []; });
    return out;
  }
  function analyse() {
    if (!st.data) return;
    cancelJobs();
    var t0 = performance.now(), horizons = closedByHorizon();
    $('tis-inspector-body').setAttribute('aria-busy', 'true');
    runJob('analysis', { horizons: horizons }, 10000).then(function (r) {
      st.analysis = { horizons: r.result.horizons, closed: horizons, elapsedMs: r.elapsedMs, roundTripMs: performance.now() - t0, asOfUtc: new Date().toISOString() };
      $('tis-inspector-body').removeAttribute('aria-busy');
      renderInspector(); refreshDisplayTab();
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
        s === 'empty' ? h('div', { class: 'tis-quickpick', role: 'group', 'aria-label': 'Open an instrument' }, st.watchlist.filter(function (w) { return w.source === 'coinbase'; }).slice(0, 4).map(function (w) { return h('button', { class: 'tis-btn pri', type: 'button', onclick: function () { select(w); }, text: w.id }); })) : null,
        ' ', h('button', { class: 'tis-btn', type: 'button', onclick: openImport, text: 'Import a CSV file' })]));
    }
  }
  function renderAll() { renderWatchlist(); renderQuote(); renderChart(); renderFreshness(); renderTab(); }
  function renderWatchlist() {
    var ul = clear($('tis-watch-list'));
    st.watchlist.forEach(function (w) {
      ul.appendChild(h('li', null, [h('button', { type: 'button', 'aria-current': st.current && st.current.id === w.id && st.current.source === w.source ? 'true' : 'false', onclick: function () { select(w); } }, [
        h('span', null, [h('b', { class: 'tis-m', text: w.id }), h('small', { text: (w.source === 'csv' ? 'Imported file' : 'Coinbase · crypto') })]),
        w.source === 'csv' ? h('span', { class: 'tis-chip imported', text: '▣ file' }) : h('span', { class: 'tis-chip delayed', text: '◐ polled' })])]));
    });
  }
  function renderQuote() {
    var d = st.data, q = clear($('tis-quote'));
    if (!d) return;
    var bars = d.horizons[st.tf] || [], last = bars[bars.length - 1], prev = bars[bars.length - 2];
    var ch = last && prev ? last.close - prev.close : null;
    q.appendChild(h('div', { class: 'tis-sp' }, [h('h2', { text: d.inst.name || d.inst.id }), h('div', { class: 'tis-prov', text: [d.source.venue, last ? last.currency : '', d.source.adjustment || '', d.source.session || '', d.source.priceBasis || ''].filter(Boolean).join(' · ') })]));
    if (last) q.appendChild(h('div', { style: 'text-align:right' }, [h('div', { class: 'tis-price', text: fmt(last.close) }),
      h('div', { class: 'tis-m ' + dirClass(ch), text: ch === null ? '' : (ch >= 0 ? '+' : '') + fmt(ch, Math.abs(last.close) >= 1000 ? 2 : Math.abs(last.close) >= 1 ? 4 : 6) + ' (' + (ch / prev.close * 100).toFixed(2) + '%) vs previous ' + st.tf + ' bar' })]));
  }
  function renderChart() {
    var d = st.data; if (!d) return;
    var bars = d.horizons[st.tf];
    if (!bars || !bars.length) { setState('error', st.tf + ' is not available for this source.'); return; }
    var closes = bars.map(function (b) { return b.close; });
    var overlays = [{ label: 'EMA9', values: I.ema(closes, 9), color: 's1' }, { label: 'EMA21', values: I.ema(closes, 21), color: 's2', dash: [5, 3] }];
    var cmp = compareOverlay(bars); if (cmp) overlays.push(cmp);
    $('tis-compare-legend').textContent = cmp ? cmp.label + ' (cached ' + utcShort(st.compare.savedAtUtc) + ' UTC)' : '';
    st.tmChart = false; $('tis-tm-back').hidden = true;
    st.chart.setData(bars, overlays, d.gaps.filter(function (g) { return bars.some(function (b) { return b.openTimeUtc === g.beforeUtc; }); }));
    populateCompare(); refreshNotes();
    $('tis-canvas').setAttribute('aria-label', 'Price chart of ' + d.inst.id + ', ' + st.tf + ' bars');
    $('tis-chart-caption').textContent = 'Candlestick chart of ' + d.inst.id + ', ' + st.tf + ' bars, ' + bars.length + ' bars, last ' + T.chart.utc(bars[bars.length - 1].openTimeUtc) + '. Use left and right arrow keys to read each bar.';
    var hz = $('tis-tf').querySelectorAll('button');
    hz.forEach(function (b) { var tf = b.getAttribute('data-tf'); b.setAttribute('aria-pressed', tf === st.tf ? 'true' : 'false'); b.disabled = !d.horizons[tf] || !d.horizons[tf].length; b.title = b.disabled ? tf + ' not available for this source' : (tf === '30m' ? 'Display only, not a decision horizon' : ''); });
  }
  function freshness() {
    var d = st.data; if (!d) return null;
    var bars = d.horizons[st.tf] || [], lastClosed = B.closedAsOf(bars, Date.now()).pop();
    var recv = d.source.receivedAtUtc ? Date.parse(d.source.receivedAtUtc) : null;
    var stale = d.source.dataStatus === 'delayed' && recv && Date.now() - recv > 5 * 60000;
    var tooOld = lastClosed && Date.now() - Date.parse(lastClosed.closeTimeUtc) > 2 * C.TIMEFRAMES[st.tf] && d.source.dataStatus !== 'imported';
    return { recv: recv, stale: stale || tooOld, lastClosed: lastClosed };
  }
  function renderFreshness() {
    var d = st.data, el = clear($('tis-fresh'));
    if (!d) return;
    var f = freshness(), s = d.source.dataStatus;
    var chip = !navigator.onLine && s !== 'imported' ? h('span', { class: 'tis-chip err', text: '✕ Offline · showing earlier data' })
      : f.stale ? h('span', { class: 'tis-chip stale', text: '⚠ Stale · ' + (f.recv ? 'updated ' + ago(f.recv) : 'no recent update') })
      : s === 'imported' ? h('span', { class: 'tis-chip imported', text: '▣ Imported file' })
      : s === 'historical' ? h('span', { class: 'tis-chip', text: '○ Cached (historical)' + (d.source.cachedAtUtc ? ' · ' + ago(Date.parse(d.source.cachedAtUtc)) : '') })
      : h('span', { class: 'tis-chip delayed', title: d.source.delayNote || '', text: '◐ Delayed ≤1 min · ' + (f.recv ? ago(f.recv) : '') });
    el.appendChild(chip);
  }
  function groupRow(name, v) {
    var w = v === null ? 0 : Math.abs(v) * 50, left = v === null ? 50 : v >= 0 ? 50 : 50 - w;
    return h('div', { class: 'tis-grp' }, [h('span', { text: name }), h('div', { class: 'tis-bar', role: 'img', 'aria-label': name + ' ' + (v === null ? 'unavailable' : v.toFixed(2)) }, [h('i', { style: 'left:' + left + '%;width:' + w + '%;background:var(' + (v === null ? '--tis-grid' : v >= 0 ? '--tis-bull' : '--tis-bear') + ')' })]),
      h('b', { class: v === null ? '' : dirClass(v), text: v === null ? 'n/a' : (v > 0 ? '+' : '') + v.toFixed(2) })]);
  }
  function renderInspector() {
    var body = clear($('tis-inspector-body')), a = st.analysis;
    var tf = DECISION.indexOf(st.tf) >= 0 ? st.tf : '1h';
    $('tis-insp-tf').textContent = tf + ' · closed bars';
    if (st.tf === '30m') body.appendChild(h('div', { class: 'tis-note info', text: '30m is shown for context only. Evidence below is for the 1h decision horizon.' }));
    var r = a && a.horizons[tf] && a.horizons[tf].regime;
    if (!r) { body.appendChild(h('div', { class: 'tis-note', text: 'No closed ' + tf + ' bars yet.' })); return; }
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
    var f = h('form', { class: 'tis-form', onsubmit: function (e) { e.preventDefault(); calc(); } }, [numInput('r-acct', 'Account size'), numInput('r-risk', 'Risk per trade (%)'), numInput('r-entry', 'Entry price'), numInput('r-stop', 'Stop price'), numInput('r-target', 'Target price (optional)'), numInput('r-fee', 'Fee per side (bps)'), numInput('r-slip', 'Slippage per side (bps)'), numInput('r-lot', 'Lot step (optional)')]);
    p.appendChild(f); p.appendChild(h('div', { style: 'margin-top:10px' }, [h('button', { class: 'tis-btn pri', type: 'button', onclick: calc, text: 'Calculate' })]));
    var out = h('div', { id: 'r-out', 'aria-live': 'polite' }); p.appendChild(out);
    function v(id) { var x = $(id).value; return x === '' ? undefined : Number(x); }
    function calc() {
      clear(out);
      var r = K.positionSize({ accountSize: v('r-acct'), riskPct: v('r-risk'), entry: v('r-entry'), stop: v('r-stop'), feeBps: v('r-fee'), slippageBps: v('r-slip'), lotStep: v('r-lot') });
      if (!r.ok) { out.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: r.errors.join('. ') + '.' })); return; }
      var rows = [['Side (from stop)', r.side], ['Risk budget', fmt(r.budget, 2)], ['Loss per unit incl. costs', fmt(r.perUnitLoss)], ['Units', fmt(r.units, 4)], ['Notional', fmt(r.notional, 2)], ['Leverage', r.leverage.toFixed(2) + '×'], ['Risk if stopped (incl. costs)', fmt(r.actualRisk, 2)]];
      var t = v('r-target'); if (t !== undefined) { var rr = K.riskReward(v('r-entry'), v('r-stop'), t); rows.push(['Reward / risk', rr.ok ? rr.ratio.toFixed(2) : rr.errors.join()]); }
      var box = h('div', { class: 'tis-panel tis-pb', style: 'margin-top:10px;max-width:520px' }, rows.map(function (x) { return h('div', { class: 'tis-kv' }, [h('span', { text: x[0] }), h('span', { class: 'tis-m', text: x[1] })]); }));
      out.appendChild(box); r.warnings.forEach(function (w) { out.appendChild(h('div', { class: 'tis-note warn', text: w })); });
      out.appendChild(h('p', { class: 'tis-prov', text: 'Formula: units = floor(account × risk% ÷ (|entry − stop| + 2 × (fee + slippage) × entry) ÷ lot) × lot. Prices are in the instrument currency; no currency conversion applied.' }));
    }
    riskExtras(p);
  }
  function tabBacktest(p) {
    if (!st.data) { p.appendChild(h('div', { class: 'tis-note', text: 'Load data first.' })); return; }
    p.appendChild(h('div', { class: 'tis-note info', text: 'Paper research on closed historical bars. Signals fill at the next bar open with your fees and slippage; stops are checked first when a bar could hit both. Past results do not predict future results.' }));
    var sel = h('select', { id: 'b-tf', class: 'tis-select' }, DECISION.filter(function (tf) { return st.data.horizons[tf] && st.data.horizons[tf].length; }).map(function (tf) { return h('option', { value: tf, text: tf }); }));
    p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'b-tf' }, ['Horizon', sel]), numInput('b-fast', 'Entry: EMA fast crosses above', { value: 9 }), numInput('b-slow', 'EMA slow', { value: 21 }),
      numInput('b-adx', 'And ADX(14) above (blank = off)'), numInput('b-stop', 'ATR(14) stop multiple (blank = off)'), numInput('b-fee', 'Fee per side (bps)'), numInput('b-slip', 'Slippage per side (bps)'), numInput('b-cap', 'Initial capital'), numInput('b-pct', 'Position size (% of equity)')]));
    p.appendChild(h('p', { class: 'tis-prov', text: 'Exit: EMA fast crosses below EMA slow. Long only. Parameters are frozen into the result hash when you run.' }));
    var out = h('div', { id: 'b-out', 'aria-live': 'polite' });
    var btn = h('button', { class: 'tis-btn pri', type: 'button', text: 'Run replay', onclick: run }), cancel = h('button', { class: 'tis-btn', type: 'button', text: 'Cancel', hidden: 'hidden', onclick: function () { cancelJobs(); } });
    p.appendChild(h('div', { style: 'display:flex;gap:8px;margin:8px 0' }, [btn, cancel])); p.appendChild(out);
    backtestExtras(p, getRules);
    function n(id) { var x = $(id).value; return x === '' ? null : Number(x); }
    function getRules() {
      clear(out);
      var tf = $('b-tf').value, bars = B.closedAsOf(st.data.horizons[tf], Date.now());
      var entry = [{ left: { ind: 'ema', n: n('b-fast') }, op: 'crossesAbove', right: { ind: 'ema', n: n('b-slow') } }];
      if (n('b-adx') !== null) entry.push({ left: { ind: 'adx', n: 14 }, op: '>', right: { const: n('b-adx') } });
      var rules = { schemaVersion: '1.0', side: 'long', initialCapital: n('b-cap'), entry: { all: entry }, exit: { any: [{ left: { ind: 'ema', n: n('b-fast') }, op: 'crossesBelow', right: { ind: 'ema', n: n('b-slow') } }] },
        stop: n('b-stop') === null ? null : { type: 'atr', n: 14, mult: n('b-stop') }, execution: { fill: 'next-open', feeBps: n('b-fee'), slippageBps: n('b-slip') }, sizing: { type: 'fraction', pct: n('b-pct') } };
      var v = BT.validateRules(rules); if (!v.ok) { out.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: 'Cannot run: ' + v.errors.join('; ') })); return null; }
      return { tf: tf, bars: bars, rules: rules, label: 'EMA ' + n('b-fast') + '/' + n('b-slow') + (n('b-adx') !== null ? ', ADX>' + n('b-adx') : '') + (n('b-stop') !== null ? ', stop ' + n('b-stop') + '×ATR' : '') + ', fee ' + n('b-fee') + ' bps, slip ' + n('b-slip') + ' bps' };
    }
    function run() {
      var g = getRules(); if (!g) return;
      var tf = g.tf, bars = g.bars, rules = g.rules;
      var ppy = { '1h': 8760, '4h': 2190, '1d': 365, '1w': 52 }[tf];
      btn.disabled = true; cancel.hidden = false; out.appendChild(h('div', { class: 'tis-note', text: 'Running on ' + bars.length + ' closed ' + tf + ' bars…' }));
      runJob('backtest', { bars: bars, rules: rules, opts: { periodsPerYear: ppy, seed: 42 } }, 20000).then(function (r) {
          renderBacktest(out, r.result, tf, bars);
          if (r.result.ok) logTrial({ atUtc: new Date().toISOString(), kind: 'replay', tf: tf, params: g.label, net: r.result.stats.netReturnPct, trades: r.result.stats.trades, hash: r.result.inputHash }).then(function () { if (st.onTrial) st.onTrial(); });
        })
        .catch(function (e) { clear(out); out.appendChild(h('div', { class: 'tis-note ' + (e.code === 'cancelled' ? 'warn' : 'err'), text: e.code === 'cancelled' ? 'Cancelled.' : 'Failed: ' + e.message })); })
        .then(function () { btn.disabled = false; cancel.hidden = true; });
    }
  }
  function renderBacktest(out, r, tf, bars) {
    clear(out);
    if (!r.ok) { out.appendChild(h('div', { class: 'tis-note err', text: r.errors.join('; ') })); return; }
    var s = r.stats, pct = function (x) { return x === null ? 'n/a' : (x >= 0 ? '+' : '') + x.toFixed(2) + '%'; };
    if (s.sampleWarning) out.appendChild(h('div', { class: 'tis-note warn', text: '⚠ ' + s.sampleWarning + '.' }));
    out.appendChild(h('div', { class: 'tis-note ' + (r.reconciliation.ok ? 'ok' : 'err'), text: r.reconciliation.ok ? '✓ Ledger reconciles to raw fills.' : '✕ Ledger does not reconcile.' }));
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
      var hz = d.horizons[st.tf] || [], f = freshness();
      var kv = [['Provider', d.source.name], ['Data status', d.source.dataStatus + (d.fromCache ? ' (from local cache)' : '')], ['Venue', d.source.venue], ['Price basis', d.source.priceBasis], ['Session', d.source.session], ['Adjustment', d.source.adjustment],
        ['Provider timestamp', d.source.providerTimestampNote || 'bar open time'], ['Received (UTC)', d.source.receivedAtUtc || 'n/a'], ['Delay', d.source.delayNote || 'n/a'], ['Bars at ' + st.tf, String(hz.length)],
        ['Last closed bar', f.lastClosed ? T.chart.utc(f.lastClosed.openTimeUtc) : 'none'], ['Missing-bar gaps', String(d.gaps.filter(function (g) { return g.kind === 'missing'; }).length)], ['Rejected invalid bars', String(d.quality.invalid || 0)], ['Conflicting duplicates', String(d.quality.conflicts || 0)],
        ['Bar availability', d.source.dataStatus === 'imported' ? 'unknown for imported files; treated as known at bar close' : 'known at bar close'], ['Compute', st.workerMode || 'web worker']];
      p.appendChild(h('div', { class: 'tis-lbl', text: 'Source details' }));
      p.appendChild(h('div', { class: 'tis-panel tis-pb', style: 'max-width:720px' }, kv.map(function (x) { return h('div', { class: 'tis-kv' }, [h('span', { text: x[0] }), h('span', { class: 'tis-m', text: x[1] || 'n/a' })]); })));
    }
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Market capability matrix (verified only)' }));
    var tbl = h('table', { class: 'tis-t' }, [h('thead', null, [h('tr', null, ['Market', 'Provider', 'Status', 'Delay', 'Volume', 'Timeframes', 'Rights / verification'].map(function (x) { return h('th', { text: x }); }))])]), tb = h('tbody');
    P.MATRIX.forEach(function (m) { tb.appendChild(h('tr', null, [h('td', { text: m.market }), h('td', { text: m.provider }), h('td', null, [h('span', { class: 'tis-chip ' + (m.status === 'enabled' ? 'delayed' : 'na'), text: m.status === 'enabled' ? 'enabled' : '⊘ disabled' })]), h('td', { text: m.delay }), h('td', { text: m.volume }), h('td', { class: 'tis-m', text: Object.keys(m.timeframes).filter(function (k) { return m.timeframes[k]; }).join(' ') || '—' }), h('td', { text: m.rights + '. ' + m.verification })])); });
    tbl.appendChild(tb); p.appendChild(tbl);
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Saved snapshots' }));
    var snapBox = h('div'); p.appendChild(snapBox);
    S.all('snapshots').then(function (rows) {
      if (!rows.length) { snapBox.appendChild(h('p', { class: 'tis-prov', text: 'None yet. "Save snapshot" stores what was knowable now, with a content hash.' })); return; }
      rows.filter(function (r) { return r.value && r.value.snapshot; }).sort(function (a, b) { return a.value.snapshot.asOfUtc < b.value.snapshot.asOfUtc ? 1 : -1; }).slice(0, 20).forEach(function (r) { var s = r.value.snapshot; snapBox.appendChild(h('div', { class: 'tis-kv' }, [h('span', { text: s.instrumentId + ' · as-of ' + s.asOfUtc.slice(0, 16).replace('T', ' ') + ' UTC' }), h('span', { class: 'tis-m', text: (C.validateAnalysisSnapshot(s).ok ? '✓ ' : '✕ hash mismatch ') + s.contentHash.slice(0, 12) + '…' })])); });
    });
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Your data on this device' }));
    var est = h('span', { class: 'tis-prov' }); S.estimate().then(function (e) { if (e && e.quota) est.textContent = 'Storage used ' + (e.usage / 1048576).toFixed(1) + ' MB of ' + (e.quota / 1048576).toFixed(0) + ' MB available to this site.'; });
    p.appendChild(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, [h('button', { class: 'tis-btn', type: 'button', onclick: exportData, text: 'Export (JSON)' }), h('label', { class: 'tis-btn', for: 'tis-import-json' }, ['Import (JSON)']), h('input', { id: 'tis-import-json', type: 'file', accept: 'application/json,.json', class: 'tis-sr', onchange: importData }), h('button', { class: 'tis-btn', type: 'button', onclick: clearData, text: 'Erase all local data' }), est]));
  }

  /* ---------- Snapshots, export/import ---------- */
  function saveSnapshot() {
    var a = st.analysis; if (!a || !st.data) { announce('Nothing to save yet'); return; }
    var asOf = a.asOfUtc, ev = [], scores = {}, conflicts = [], gaps = [];
    DECISION.forEach(function (tf) {
      var r = a.horizons[tf] && a.horizons[tf].regime; if (!r) return;
      var lastBar = a.closed[tf][a.closed[tf].length - 1];
      r.evidence.forEach(function (e) { ev.push({ id: tf + ':' + e.id, type: 'indicator', sourceId: st.data.source.id || 'csv', availableAtUtc: lastBar.availableAtUtc || lastBar.closeTimeUtc, observedAtUtc: asOf, value: { raw: e.raw, contribution: e.contribution }, quality: e.ready ? 'ok' : 'unavailable', methodologyVersion: e.version }); });
      scores[tf] = { regime: r.regime, score: r.score, groups: r.groups };
      r.conflicts.forEach(function (c) { conflicts.push(Object.assign({ horizon: tf }, c)); }); r.gaps.forEach(function (g) { gaps.push(tf + ': ' + g); });
    });
    var snap = C.buildAnalysisSnapshot({ instrumentId: st.data.inst.id, asOfUtc: asOf.replace(/\.\d+Z$/, 'Z'), horizons: DECISION, evidence: ev, indicatorConfig: { regime: T.regime.DEFAULT_CONFIG, formulaSet: I.FORMULA_SET_VERSION }, deterministicScores: scores, conflicts: conflicts, gaps: gaps });
    // The hashed snapshot stays exactly as built; its evidence items are stored beside it, not inside it.
    var record = { snapshot: snap, evidence: ev.filter(function (e) { return snap.evidenceIds.indexOf(e.id) >= 0; }) };
    S.put('snapshots', snap.id, record).then(function () { announce('Snapshot saved, hash ' + snap.contentHash.slice(0, 12)); setNotice('ok', 'Snapshot saved (' + snap.id + '). It records only evidence that was available at ' + snap.asOfUtc + '.'); if (st.tab === 'data') renderTab(); }).catch(storageWarn);
  }
  function download(name, obj) { var url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' })); var a = h('a', { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000); }
  function exportData() { S.exportAll().then(function (o) { download('trading-studio-export-' + o.exportedAtUtc.slice(0, 10) + '.json', o); }); }
  function importData(e) {
    var file = e.target.files[0]; if (!file) return;
    if (file.size > 20 * 1048576) { setNotice('err', 'File too large (max 20 MB).'); return; }
    file.text().then(function (t) { return S.importAll(JSON.parse(t)); }).then(function (n) { setNotice('ok', 'Imported ' + n + ' records.'); return loadWatchlist().then(function () { renderWatchlist(); renderTab(); }); })
      .catch(function (err) { setNotice('err', 'Import failed: ' + err.message + '. Nothing was changed.'); });
    e.target.value = '';
  }
  function clearData() { if (!confirm('Erase watchlists, snapshots and cached data stored by this tool on this device?')) return; S.clearAll().then(function () { setNotice('ok', 'Local data erased.'); return loadWatchlist(); }).then(function () { renderWatchlist(); renderTab(); }); }

  /* ---------- CSV import dialog ---------- */
  function openImport() { var d = $('tis-import'); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); $('csv-errors').textContent = ''; }
  function doImport(ev) {
    ev.preventDefault();
    var file = $('csv-file').files[0], errBox = clear($('csv-errors'));
    if (!file) { errBox.appendChild(h('div', { class: 'tis-note err', text: 'Choose a file.' })); return; }
    if (file.size > 30 * 1048576) { errBox.appendChild(h('div', { class: 'tis-note err', text: 'File too large (max 30 MB).' })); return; }
    var id = $('csv-symbol').value.trim().slice(0, 40) || 'IMPORTED';
    var meta = { instrumentId: id, venue: $('csv-venue').value.trim().slice(0, 60) || 'Unknown venue', timeframe: $('csv-tf').value, currency: $('csv-ccy').value.trim().slice(0, 8) || 'n/a',
      adjustment: $('csv-adj').value, sourceId: 'csv:' + file.name.slice(0, 80), timeZone: $('csv-tz').value || undefined, calendar: $('csv-cal').value };
    file.text().then(function (text) {
      var r = B.parseCsv(text, meta, { nowMs: Date.now() });
      if (!r.ok) { errBox.appendChild(h('div', { class: 'tis-note err', role: 'alert' }, ['Nothing was imported. ' + r.errors.slice(0, 8).join(' · ') + (r.errors.length > 8 ? ' · …' : '')])); return; }
      var inst = { id: id, source: 'csv', name: id + ' (imported)', assetClass: $('csv-ac').value };
      st.watchlist = st.watchlist.filter(function (w) { return !(w.source === 'csv' && w.id === id); }).concat([inst]); saveWatchlist();
      st.current = inst; st.tf = meta.timeframe === '30m' ? '1h' : meta.timeframe; clearTimeout(st.pollTimer);
      var base = {}; base[meta.timeframe] = r.bars;
      if (meta.timeframe !== '1d' && meta.timeframe !== '1w') { var dly = B.aggregate(r.bars, '1d', Date.now()); if (dly.length) base['1d'] = dly; }
      applyData(inst, base, { id: 'csv', name: 'CSV import: ' + file.name, venue: meta.venue, priceBasis: 'as provided in file', session: meta.calendar === 'session' ? 'exchange sessions (gaps between sessions expected)' : '24/7', adjustment: meta.adjustment, dataStatus: 'imported', receivedAtUtc: new Date().toISOString(), delayNote: 'historical file' },
        r.gaps, false, { invalid: 0, conflicts: 0, coverage: r.coverage });
      var d = $('tis-import'); if (d.close) d.close(); else d.removeAttribute('open');
      setNotice(r.gaps.length ? 'warn' : 'ok', 'Imported ' + r.bars.length + ' bars' + (r.duplicatesSkipped ? ', ' + r.duplicatesSkipped + ' exact duplicates skipped' : '') + (r.gaps.length ? ', ' + r.gaps.length + ' gap(s) kept as missing bars (not filled)' : '') + (r.ambiguousTimes ? ', ' + r.ambiguousTimes + ' DST-ambiguous times resolved to the earlier instant' : '') + '. The file was read on this device only.');
    });
  }

  /* ---------- Watchlist ---------- */
  function loadWatchlist() { return S.get('watchlists', 'default').then(function (w) { st.watchlist = Array.isArray(w) && w.length ? w : DEFAULT_WATCHLIST.slice(); }).catch(function () { st.watchlist = DEFAULT_WATCHLIST.slice(); }); }
  function saveWatchlist() { S.put('watchlists', 'default', st.watchlist).catch(storageWarn); }
  function addSymbol(ev) {
    ev.preventDefault();
    var v = $('tis-symbol').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,10}-[A-Z0-9]{2,10}$/.test(v)) { setNotice('err', 'Use a Coinbase product id like BTC-USD. Other markets: import a CSV file.'); return; }
    var inst = { id: v, source: 'coinbase', name: v };
    if (!st.watchlist.some(function (w) { return w.id === v && w.source === 'coinbase'; })) { st.watchlist.push(inst); saveWatchlist(); }
    $('tis-symbol').value = ''; select(inst);
  }
  function select(inst) {
    st.current = inst; st.data = null; st.analysis = null; renderWatchlist(); clearTimeout(st.pollTimer); setNotice(null);
    S.put('settings', 'last', { id: inst.id, source: inst.source, tf: st.tf }).catch(function () {});
    if (inst.source === 'coinbase') loadCoinbase(inst);
    else setState('error', 'Imported files are not kept between visits. Import the file again to analyse it.');
  }

  /* ====================== Phase 01 increment 2: journal, events, time machine, risk/backtest extras, compare, notes ====================== */
  var J = T.journal, EV = T.events;
  st.journal = { fills: [], orders: [], plans: {}, initialCash: null };
  st.events = [];
  // Re-render after the current event (a change fired by blur) has finished, so the focused field is not removed mid-event.
  function later(fn) { setTimeout(fn, 0); }
  function finestBase() { return Object.keys(st.data.base).sort(function (a, b) { return C.TIMEFRAMES[a] - C.TIMEFRAMES[b]; })[0]; }
  function assetClassOf(inst) { return inst.assetClass || (inst.source === 'coinbase' ? 'crypto' : 'any'); }
  function saveJournal() { return S.put('journal', 'default', st.journal).catch(storageWarn); }
  function saveEvents() { return S.put('events', 'default', st.events).catch(storageWarn); }
  function loadJournalAndEvents() {
    return Promise.all([S.get('journal', 'default'), S.get('events', 'default')]).then(function (r) {
      if (r[0] && Array.isArray(r[0].fills)) st.journal = Object.assign({ fills: [], orders: [], plans: {}, initialCash: null }, r[0]);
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
  function tabJournal(p) {
    p.appendChild(h('div', { class: 'tis-note info', text: 'Paper trading and your own records only. Nothing here can send an order to any exchange or broker. The journal is stored on this device and is only exported when you ask.' }));
    var cashIn = h('input', { id: 'j-cash', class: 'tis-input tis-m', type: 'number', step: 'any', value: st.journal.initialCash === null ? '' : st.journal.initialCash, onchange: function () { st.journal.initialCash = this.value === '' ? null : Number(this.value); saveJournal(); later(renderTab); } });
    p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'j-cash' }, ['Starting cash (for the cash ledger)', cashIn])]));
    // New paper order
    p.appendChild(h('div', { class: 'tis-lbl', text: 'New paper order' + (st.data ? ' · ' + st.data.inst.id : '') }));
    if (!st.data) p.appendChild(h('p', { class: 'tis-prov', text: 'Load an instrument to place paper orders against its bars.' }));
    else {
      p.appendChild(h('div', { class: 'tis-form' }, [sel('j-side', 'Side', [['buy', 'Buy'], ['sell', 'Sell']], 'buy'), sel('j-type', 'Type', [['market', 'Market (next bar open)'], ['limit', 'Limit'], ['stop', 'Stop']], 'market'),
        numInput('j-qty', 'Quantity'), numInput('j-px', 'Limit / stop price'), numInput('j-pstop', 'Plan: protective stop'), numInput('j-ptarget', 'Plan: target'), numInput('j-prisk', 'Plan: max loss amount'),
        numInput('j-fee', 'Fee (bps)'), numInput('j-slip', 'Slippage (bps)'), h('label', { for: 'j-thesis' }, ['Plan: reason (your words)', h('input', { id: 'j-thesis', class: 'tis-input', maxlength: '300' })])]));
      p.appendChild(h('div', { style: 'display:flex;gap:8px;margin:8px 0;flex-wrap:wrap' }, [h('button', { class: 'tis-btn pri', type: 'button', text: 'Place paper order', onclick: placeOrder }), h('button', { class: 'tis-btn', type: 'button', text: 'Check working orders against closed bars', onclick: updateOrders })]));
    }
    var out = h('div', { id: 'j-out', 'aria-live': 'polite' }); p.appendChild(out);
    // Imports
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Import executions (CSV: time, symbol, side, qty, price, fee, id)' }));
    p.appendChild(h('div', { style: 'display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap' }, [sel('j-tz', 'Time zone of times without offset', TZ_OPTIONS, ''), fileBtn('j-file', 'Import fills CSV', '.csv,text/csv,text/plain', importFills)]));
    var L = J.ledger(st.journal.fills, { initialCash: st.journal.initialCash === null ? 0 : st.journal.initialCash });
    // Positions
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Open positions' }));
    var marks = {};
    if (st.data) { var fb = st.data.horizons[finestBase()], lc = B.closedAsOf(fb, Date.now()).pop(); if (lc) marks[st.data.inst.id] = { price: lc.close, asOfUtc: lc.closeTimeUtc, source: st.data.source.name }; }
    var mtm = J.markToMarket(L.positions, marks);
    if (!mtm.length) p.appendChild(h('p', { class: 'tis-prov', text: 'No open positions.' }));
    else p.appendChild(table(['Instrument', 'Qty', 'Avg price', 'Mark (time, source)', 'Unrealized'], mtm.map(function (x) { return [x.instrumentId, fmt(x.qty, 6), fmt(x.avgPrice), x.mark ? fmt(x.mark.price) + ' (' + utcShort(x.mark.asOfUtc) + ', ' + x.mark.source + ')' : 'no current price', x.unrealized === null ? 'unknown' : signedFmt(x.unrealized)]; }), [1, 2, 4]));
    // Ledger summary + reconciliation
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Ledger' }));
    p.appendChild(kvBox([['Fills', st.journal.fills.length], ['Realized P&L (before fees)', signedFmt(L.realizedTotal)], ['Fees', fmt(L.fees, 2)], ['Realized net', signedFmt(L.realizedTotal - L.fees)], ['Cash (from starting cash and all fills)', st.journal.initialCash === null ? 'set starting cash' : fmt(L.cash, 2)]]));
    var stmt = h('input', { id: 'j-stmt', class: 'tis-input tis-m', type: 'number', step: 'any', placeholder: 'statement cash' });
    var recOut = h('span', { class: 'tis-prov' });
    p.appendChild(h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px' }, [h('label', { for: 'j-stmt', class: 'tis-sr', text: 'Statement cash' }), stmt, h('button', { class: 'tis-btn', type: 'button', text: 'Reconcile with statement cash', onclick: function () {
      var r = J.reconcile(L, { cash: stmt.value === '' ? undefined : Number(stmt.value) });
      recOut.textContent = r.ok ? '✓ Ledger matches the statement (±0.01).' : '✕ ' + r.differences.map(function (d) { return d.item + ': ledger ' + fmt(d.ledger, 2) + ' vs statement ' + fmt(d.statement, 2); }).join('; ');
    } }), recOut]));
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
    p.appendChild(h('div', { style: 'margin-top:10px' }, [h('button', { class: 'tis-btn', type: 'button', text: 'Erase journal', onclick: function () { if (!confirm('Erase all paper orders, fills and plans on this device?')) return; st.journal = { fills: [], orders: [], plans: {}, initialCash: null }; saveJournal(); renderTab(); } })]));
  }
  function table(head, rows, numericCols) {
    numericCols = numericCols || [];
    return h('table', { class: 'tis-t' }, [h('thead', null, [h('tr', null, head.map(function (x, i) { return h('th', { class: numericCols.indexOf(i) >= 0 ? 'n' : null, text: x }); }))]),
      h('tbody', null, rows.map(function (r) { return h('tr', null, r.map(function (c, i) { return h('td', { class: numericCols.indexOf(i) >= 0 ? 'n' : null, text: c === null || c === undefined ? 'n/a' : String(c) }); })); }))]);
  }
  function jv(id) { var e = $(id); return !e || e.value === '' ? null : Number(e.value); }
  function placeOrder() {
    var out = clear($('j-out')), type = $('j-type').value, qty = jv('j-qty'), px = jv('j-px');
    var errs = [];
    if (!(qty > 0)) errs.push('quantity must be > 0');
    if (type !== 'market' && !(px > 0)) errs.push('limit/stop price is required for ' + type + ' orders');
    if (errs.length) { out.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: errs.join('; ') + '.' })); return; }
    var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z'), id = 'o' + Date.now().toString(36);
    var order = { id: id, instrumentId: st.data.inst.id, side: $('j-side').value, type: type, qty: qty, limitPrice: type === 'limit' ? px : null, stopPrice: type === 'stop' ? px : null,
      createdAtUtc: now, status: 'working', currency: (st.data.horizons[finestBase()][0] || {}).currency || 'n/a', feeBps: jv('j-fee') || 0, slippageBps: jv('j-slip') || 0 };
    var lastClose = B.closedAsOf(st.data.horizons[finestBase()], Date.now()).pop();
    st.journal.orders.push(order);
    st.journal.plans[id] = { createdAtUtc: now, entry: type === 'market' ? (lastClose ? lastClose.close : null) : px, stop: jv('j-pstop'), target: jv('j-ptarget'), riskAmount: jv('j-prisk'), thesis: $('j-thesis').value.slice(0, 300) };
    saveJournal().then(function () { renderTab(); setNotice('ok', 'Paper order placed (' + order.side + ' ' + qty + ' ' + order.instrumentId + ', ' + type + '). It fills only against bars that close after ' + utcShort(now) + ' UTC.'); });
  }
  function updateOrders() {
    var bars = st.data.horizons[finestBase()], filled = 0, expired = 0, fills = [];
    st.journal.orders.forEach(function (o) {
      if (o.status !== 'working' || o.instrumentId !== st.data.inst.id) return;
      var r = J.simulateOrder(o, bars, { feeBps: o.feeBps, slippageBps: o.slippageBps });
      if (r.status === 'filled') { o.status = 'filled'; fills.push(r.fill); filled++; } else if (r.status === 'expired') { o.status = 'expired'; expired++; }
    });
    var m = J.mergeFills(st.journal.fills, fills);
    if (m.ok) st.journal.fills = m.fills;
    saveJournal().then(function () { renderTab(); setNotice('ok', filled + ' paper order(s) filled, ' + expired + ' expired. Working orders wait for the next closed bar.'); });
  }
  function importFills(e) {
    var file = e.target.files[0]; e.target.value = ''; if (!file) return;
    if (file.size > 20 * 1048576) { setNotice('err', 'File too large (max 20 MB).'); return; }
    file.text().then(function (text) {
      var r = J.parseFillsCsv(text, { timeZone: $('j-tz').value || undefined });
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
    var a = J.autopsy(tr, st.journal.fills, bars, plan, evs);
    box.appendChild(h('div', { class: 'tis-panel tis-pb', style: 'margin-top:10px' }, [
      h('div', { class: 'tis-lbl', text: 'Autopsy · ' + a.instrumentId + ' ' + a.side + ' (v' + a.version + ')' }),
      kvBox([['Entry → exit (UTC)', utcShort(a.entryTimeUtc) + ' → ' + utcShort(a.exitTimeUtc)], ['Holding time', a.holdingHours === null ? 'open' : a.holdingHours.toFixed(1) + ' h'], ['Quantity', fmt(a.qty, 6)], ['Average entry / exit', fmt(a.avgEntry) + ' / ' + fmt(a.avgExit)], ['Realized / fees / net', signedFmt(a.realized) + ' / ' + fmt(a.fees, 2) + ' / ' + signedFmt(a.net)]], 'max-width:640px;margin:6px 0'),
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
      var r = EV.parseEventsCsv(text, { timeZone: $('e-tz').value || undefined });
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
    var fb = st.data.horizons[finestBase()], first = Date.parse(fb[0].closeTimeUtc), last = Date.parse(B.closedAsOf(fb, Date.now()).pop().closeTimeUtc);
    var step = C.TIMEFRAMES[finestBase()], cur = st.tm ? Date.parse(st.tm.asOfUtc) : Math.max(first, last - 7 * 864e5);
    var input = h('input', { id: 'tm-at', class: 'tis-input tis-m', type: 'datetime-local', step: '60', value: new Date(cur).toISOString().slice(0, 16), min: new Date(first).toISOString().slice(0, 16), max: new Date(last).toISOString().slice(0, 16) });
    var slider = h('input', { id: 'tm-slider', type: 'range', min: String(first), max: String(last), step: String(step), value: String(Math.round(cur / step) * step), style: 'width:100%', 'aria-label': 'As-of moment' });
    slider.addEventListener('input', function () { input.value = new Date(Number(slider.value)).toISOString().slice(0, 16); });
    slider.addEventListener('change', function () { rebuild(Number(slider.value)); });
    input.addEventListener('change', function () { var ms = Date.parse(input.value + ':00Z'); if (!isNaN(ms)) rebuild(ms); });
    p.appendChild(h('div', { class: 'tis-form' }, [h('label', { for: 'tm-at' }, ['As-of moment (UTC)', input])]));
    p.appendChild(h('div', { style: 'margin:6px 0' }, [slider, h('div', { class: 'tis-prov', style: 'display:flex;justify-content:space-between' }, [h('span', { text: utcShort(new Date(first).toISOString()) }), h('span', { text: utcShort(new Date(last).toISOString()) + ' (latest closed bar)' })])]));
    var out = h('div', { id: 'tm-out' }); p.appendChild(out);
    function rebuild(ms) { st.tm = timeMachine(ms); renderTimeMachine(out); }
    if (!st.tm) st.tm = timeMachine(cur);
    renderTimeMachine(out);
  }
  function timeMachine(asOfMs) {
    var asOfUtc = new Date(asOfMs).toISOString().replace(/\.\d+Z$/, 'Z'), base = {};
    Object.keys(st.data.base).forEach(function (tf) { base[tf] = B.closedAsOf(st.data.base[tf], asOfMs); });
    var res = { asOfUtc: asOfUtc, horizons: {}, violations: 0 };
    DECISION.forEach(function (tf) {
      var bars = base[tf] ? base[tf] : null;
      if (!bars) {
        var src = Object.keys(base).filter(function (b) { return C.TIMEFRAMES[b] < C.TIMEFRAMES[tf] && (tf === '1w' ? b === '1d' : C.TIMEFRAMES[tf] % C.TIMEFRAMES[b] === 0); }).sort(function (a, b) { return C.TIMEFRAMES[b] - C.TIMEFRAMES[a]; })[0];
        bars = src ? B.closedAsOf(B.aggregate(base[src], tf, asOfMs), asOfMs) : [];
      }
      bars.forEach(function (b) { if (Date.parse(b.closeTimeUtc) > asOfMs) res.violations++; });
      var r = bars.length >= 2 ? T.regime.evaluate(bars) : null;
      res.horizons[tf] = { bars: bars.length, lastBar: bars.length ? bars[bars.length - 1] : null, regime: r };
    });
    var evs = EV.asOf(EV.filter(st.events, { instrumentId: st.data.inst.id }), asOfUtc);
    evs.known.forEach(function (e) { if (Date.parse(e.availableAtUtc) > asOfMs) res.violations++; });
    res.events = evs;
    return res;
  }
  function renderTimeMachine(out) {
    clear(out);
    var tm = st.tm, now = st.analysis;
    out.appendChild(h('div', { class: 'tis-note ' + (tm.violations ? 'err' : 'ok'), text: tm.violations ? '✕ ' + tm.violations + ' item(s) dated after the as-of moment were found.' : '✓ Every bar used had closed, and every event had been published, by ' + utcShort(tm.asOfUtc) + ' UTC.' }));
    var rows = DECISION.map(function (tf) {
      var x = tm.horizons[tf], r = x.regime, n = now && now.horizons[tf] && now.horizons[tf].regime;
      return [tf, String(x.bars), x.lastBar ? utcShort(x.lastBar.closeTimeUtc) : 'none', x.lastBar ? (x.lastBar.availableAtUtc ? utcShort(x.lastBar.availableAtUtc) : 'unknown (imported): treated as at close') : 'n/a',
        r ? r.regime + ' (' + (r.score === null ? 'n/a' : r.score.toFixed(2)) + ')' : 'insufficient data', n ? n.regime + ' (' + (n.score === null ? 'n/a' : n.score.toFixed(2)) + ')' : 'n/a', r ? (r.conflicts.length ? r.conflicts.map(function (c) { return c.groups.join(' vs '); }).join(', ') : 'none') : 'n/a'];
    });
    out.appendChild(h('div', { class: 'tis-lbl', text: 'Then vs now' }));
    out.appendChild(table(['Horizon', 'Closed bars', 'Last bar closed (UTC)', 'Available (UTC)', 'Regime then', 'Regime now', 'Conflicts then'], rows, [1]));
    var gapsThen = []; DECISION.forEach(function (tf) { var r = tm.horizons[tf].regime; if (r) r.gaps.forEach(function (g) { gapsThen.push(tf + ': ' + g); }); });
    out.appendChild(h('div', { class: 'tis-lbl', text: 'Known and unknown at that moment' }));
    out.appendChild(kvBox([['Events known', tm.events.known.length], ['Events with unknown availability (not used)', tm.events.unknownAvailability.length], ['Events published later (excluded)', tm.events.notYetAvailable], ['Older data vintages replaced', tm.events.supersededVintages], ['Evidence gaps', gapsThen.length ? gapsThen.slice(0, 6).join('; ') : 'none']]));
    if (tm.events.known.length) out.appendChild(eventList(tm.events.known.slice(0, 20), 'Events known then'));
    out.appendChild(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px' }, [
      h('button', { class: 'tis-btn', type: 'button', text: 'Show this moment on the chart', onclick: function () {
        var bars = B.closedAsOf(st.data.horizons[st.tf] || [], Date.parse(tm.asOfUtc)); if (!bars.length) return;
        var closes = bars.map(function (b) { return b.close; });
        st.chart.setData(bars, [{ label: 'EMA9', values: I.ema(closes, 9), color: 's1' }, { label: 'EMA21', values: I.ema(closes, 21), color: 's2', dash: [5, 3] }], []);
        st.chart.setMarkers([{ openTimeUtc: bars[bars.length - 1].openTimeUtc, label: 'as-of', text: 'Time-machine moment ' + utcShort(tm.asOfUtc) + ' UTC' }]);
        st.tmChart = true; $('tis-tm-back').hidden = false; $('tis-canvas').focus(); announce('Chart shows bars known at ' + utcShort(tm.asOfUtc));
      } }),
      h('button', { class: 'tis-btn pri', type: 'button', text: 'Save snapshot of this moment', onclick: function () { saveSnapshotAt(tm); } })]));
  }
  function saveSnapshotAt(tm) {
    var ev = [], scores = {}, conflicts = [], gaps = [];
    DECISION.forEach(function (tf) {
      var x = tm.horizons[tf], r = x.regime; if (!r) return;
      r.evidence.forEach(function (e) { ev.push({ id: tf + ':' + e.id, type: 'indicator', sourceId: st.data.source.id || 'csv', availableAtUtc: x.lastBar.availableAtUtc || x.lastBar.closeTimeUtc, observedAtUtc: tm.asOfUtc, value: { raw: e.raw, contribution: e.contribution }, quality: e.ready ? 'ok' : 'unavailable', methodologyVersion: e.version }); });
      scores[tf] = { regime: r.regime, score: r.score, groups: r.groups };
      r.conflicts.forEach(function (c) { conflicts.push(Object.assign({ horizon: tf }, c)); }); r.gaps.forEach(function (g) { gaps.push(tf + ': ' + g); });
    });
    tm.events.known.forEach(function (e) { ev.push(EV.toEvidence(e, tm.asOfUtc)); });
    var snap = C.buildAnalysisSnapshot({ instrumentId: st.data.inst.id, asOfUtc: tm.asOfUtc, horizons: DECISION, evidence: ev, indicatorConfig: { regime: T.regime.DEFAULT_CONFIG, formulaSet: I.FORMULA_SET_VERSION }, deterministicScores: scores, conflicts: conflicts, gaps: gaps });
    var record = { snapshot: snap, evidence: ev.filter(function (e) { return snap.evidenceIds.indexOf(e.id) >= 0; }) };
    S.put('snapshots', snap.id, record).then(function () { download('snapshot-' + st.data.inst.id + '-' + tm.asOfUtc.replace(/[:]/g, '') + '.json', record); setNotice('ok', 'Snapshot of ' + utcShort(tm.asOfUtc) + ' UTC saved and downloaded (hash ' + snap.contentHash.slice(0, 12) + '…).'); }).catch(storageWarn);
  }

  /* ---------- Risk extras: drawdown, correlation, concentration ---------- */
  function riskExtras(p) {
    if (!st.data) return;
    var bars = B.closedAsOf(st.data.horizons[st.tf] || [], Date.now()), closes = bars.map(function (b) { return b.close; });
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Historical drawdown of ' + st.data.inst.id + ' (' + st.tf + ', closed bars)' }));
    if (closes.length > 2) {
      var d = K.maxDrawdown(closes);
      p.appendChild(kvBox([['Period', utcShort(bars[0].openTimeUtc) + ' → ' + utcShort(bars[bars.length - 1].closeTimeUtc) + ' UTC'], ['Max drawdown', (d.maxDrawdown * 100).toFixed(2) + '%'], ['Peak → trough', utcShort(bars[d.peakIndex].closeTimeUtc) + ' → ' + utcShort(bars[d.troughIndex].closeTimeUtc)], ['Longest time below a previous high', d.longestUnderwaterBars + ' bars'], ['Realized volatility (annualized, ' + { '30m': 17520, '1h': 8760, '4h': 2190, '1d': 365, '1w': 52 }[st.tf] + ' periods/yr)', (function () { var v = I.realizedVol(closes, Math.min(30, closes.length - 2), { '30m': 17520, '1h': 8760, '4h': 2190, '1d': 365, '1w': 52 }[st.tf]); var x = v[v.length - 1]; return x === null ? 'n/a' : (x * 100).toFixed(1) + '% (last ' + Math.min(30, closes.length - 2) + ' bars)'; })()]]));
    }
    var corrBox = h('div'); p.appendChild(h('div', { class: 'tis-lbl', text: 'Correlation of daily log returns with other cached instruments' })); p.appendChild(corrBox);
    var mine = st.data.horizons['1d'] ? B.closedAsOf(st.data.horizons['1d'], Date.now()) : [];
    S.all('cache').then(function (rows) {
      var others = rows.filter(function (r) { return /\|1d\|/.test(r.key) && r.key.split('|')[1] !== st.data.inst.id && r.value && r.value.bars; });
      if (!mine.length || !others.length) { corrBox.appendChild(h('p', { class: 'tis-prov', text: 'Load at least two instruments with daily bars to compare.' })); return; }
      var lr = function (b) { var m = {}; for (var i = 1; i < b.length; i++) m[b[i].openTimeUtc] = Math.log(b[i].close / b[i - 1].close); return m; };
      var a = lr(mine);
      corrBox.appendChild(table(['Instrument', 'Correlation r', 'Overlapping days'], others.map(function (o) {
        var b = lr(B.closedAsOf(o.value.bars, Date.now())), keys = Object.keys(a).filter(function (k) { return k in b; }).sort();
        var c = K.correlation(keys.map(function (k) { return a[k]; }), keys.map(function (k) { return b[k]; }));
        return [o.key.split('|')[1], c.ok ? c.r.toFixed(2) : c.errors[0], String(c.n)];
      }), [1, 2]));
      corrBox.appendChild(h('p', { class: 'tis-prov', text: 'Pearson r on days present for both instruments; correlation is not stable over time and is not a hedge guarantee.' }));
    });
    p.appendChild(h('div', { class: 'tis-lbl', text: 'Concentration of open journal positions' }));
    var L = J.ledger(st.journal.fills), pos = L.positions.map(function (x) { return { key: x.instrumentId, value: x.qty * x.avgPrice }; });
    var con = K.concentration(pos);
    if (!con.ok) p.appendChild(h('p', { class: 'tis-prov', text: 'No open positions in the journal.' }));
    else { p.appendChild(table(['Instrument', 'Weight (at cost)'], con.weights.map(function (w) { return [w.key, (w.weight * 100).toFixed(1) + '%']; }), [1])); p.appendChild(h('p', { class: 'tis-prov', text: 'Herfindahl index ' + con.herfindahl.toFixed(3) + ' (1 = everything in one instrument). Weights use cost, not current value, and mix currencies if positions are in different currencies.' })); }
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
      var n = function (id) { return Number($(id).value); }, bars = g.bars;
      var parts = BT.walkForward(bars.length, { trainBars: n('wf-train'), embargoBars: n('wf-embargo'), testBars: n('wf-test') });
      if (!parts.length) { out.appendChild(h('div', { class: 'tis-note err', text: 'Not enough bars (' + bars.length + ') for one training + embargo + test window.' })); return; }
      out.appendChild(h('div', { class: 'tis-note', text: 'Running ' + parts.length + ' fold(s)…' }));
      // One deterministic replay over the full history; each fold reads its own window from the equity curve, so test windows never influence parameters.
      runJob('backtest', { bars: bars, rules: g.rules, opts: { seed: 42 } }, 20000).then(function (r) {
        clear(out); r = r.result; if (!r.ok) { out.appendChild(h('div', { class: 'tis-note err', text: r.errors.join('; ') })); return; }
        var eq = r.equity, bench = r.benchmark, seg = function (a, b) { return a > 0 ? (eq[b] / eq[a - 1] - 1) * 100 : (eq[b] / g.rules.initialCapital - 1) * 100; }, bseg = function (a, b) { return a > 0 ? (bench[b] / bench[a - 1] - 1) * 100 : (bench[b] / g.rules.initialCapital - 1) * 100; };
        var rows = parts.map(function (pt, i) { return [String(i + 1), utcShort(bars[pt.train[0]].openTimeUtc) + ' → ' + utcShort(bars[pt.train[1]].closeTimeUtc), utcShort(bars[pt.test[0]].openTimeUtc) + ' → ' + utcShort(bars[pt.test[1]].closeTimeUtc), seg(pt.train[0], pt.train[1]).toFixed(2) + '%', seg(pt.test[0], pt.test[1]).toFixed(2) + '%', bseg(pt.test[0], pt.test[1]).toFixed(2) + '%']; });
        out.appendChild(table(['Fold', 'Train window (UTC)', 'Test window (UTC)', 'Train return', 'Test return', 'Test benchmark'], rows, [3, 4, 5]));
        var pos = parts.filter(function (pt) { return seg(pt.test[0], pt.test[1]) > bseg(pt.test[0], pt.test[1]); }).length;
        out.appendChild(h('p', { class: 'tis-prov', text: pos + ' of ' + parts.length + ' test windows beat buy-and-hold. Parameters were fixed by you before the run (not optimized); embargo of ' + n('wf-embargo') + ' bars separates training and test windows. Few folds give weak evidence.' }));
        logTrial({ atUtc: new Date().toISOString(), kind: 'walk-forward', tf: g.tf, params: g.label, net: null, trades: r.trades.length, hash: r.inputHash }).then(showTrials);
      }).catch(function (e) { clear(out); out.appendChild(h('div', { class: 'tis-note err', text: e.message })); });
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
    $('tis-tf').querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { st.tf = b.getAttribute('data-tf'); renderQuote(); renderChart(); renderFreshness(); renderInspector(); }); });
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
    $('tis-refresh').addEventListener('click', function () { if (st.current && st.current.source === 'coinbase') loadCoinbase(st.current); });
    window.addEventListener('online', function () { renderFreshness(); if (st.current && st.current.source === 'coinbase') loadCoinbase(st.current); });
    window.addEventListener('offline', renderFreshness);
    setInterval(renderFreshness, 15000);
    renderTab();
    Promise.all([loadWatchlist(), loadJournalAndEvents()]).then(function () {
      renderWatchlist();
      setState('empty', 'Choose an instrument from the watchlist, add a Coinbase product id, or import a CSV file. Nothing loads until you choose.');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof self !== 'undefined' ? self : this);
