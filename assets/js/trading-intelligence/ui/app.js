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
    var hz = deriveHorizons(base);
    st.data = { inst: inst, base: base, horizons: hz, source: source, gaps: gaps || [], fromCache: fromCache, quality: quality || {}, loadedAt: Date.now() };
    setState('ready'); renderAll(); analyse();
  }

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
      renderInspector(); renderTab();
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
        retry ? h('button', { class: 'tis-btn pri', type: 'button', onclick: retry, text: 'Retry' }) : null, ' ', h('button', { class: 'tis-btn', type: 'button', onclick: openImport, text: 'Import a CSV file' })]));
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
    st.chart.setData(bars, [{ label: 'EMA9', values: I.ema(closes, 9), color: 's1' }, { label: 'EMA21', values: I.ema(closes, 21), color: 's2', dash: [5, 3] }],
      d.gaps.filter(function (g) { return bars.some(function (b) { return b.openTimeUtc === g.beforeUtc; }); }));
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
    ({ matrix: tabMatrix, risk: tabRisk, backtest: tabBacktest, data: tabData, events: tabNotBuilt, journal: tabNotBuilt })[st.tab](p);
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
        tr.appendChild(h('td', { class: 'n ' + (e ? dirClass(e.contribution) : ''), title: e ? e.formula + ' · bar closed ' + e.barCloseUtc : 'unavailable', text: !e || e.raw === null ? 'n/a' : fmt(e.raw, 2) }));
      });
      tb.appendChild(tr);
    });
    var tr2 = h('tr', null, [h('td', null, [h('b', { text: 'Regime' })]), h('td', { text: 'Deterministic v' + T.regime.METHODOLOGY_VERSION })]);
    DECISION.forEach(function (tf) { var reg = a.horizons[tf] && a.horizons[tf].regime; tr2.appendChild(h('td', { class: 'n', text: reg ? reg.regime : 'n/a' })); });
    tb.appendChild(tr2); tbl.appendChild(tb); p.appendChild(tbl);
    p.appendChild(h('p', { class: 'tis-prov', style: 'margin-top:8px', text: '▲/▼/■ show the direction of each normalized contribution; n/a means not ready or unavailable, never zero. Higher horizons use only bars that had closed at ' + a.asOfUtc.slice(0, 16).replace('T', ' ') + ' UTC. Compute: ' + Math.round(a.elapsedMs) + ' ms in ' + (st.workerMode || 'worker') + '.' }));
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
    function n(id) { var x = $(id).value; return x === '' ? null : Number(x); }
    function run() {
      clear(out);
      var tf = $('b-tf').value, bars = B.closedAsOf(st.data.horizons[tf], Date.now());
      var entry = [{ left: { ind: 'ema', n: n('b-fast') }, op: 'crossesAbove', right: { ind: 'ema', n: n('b-slow') } }];
      if (n('b-adx') !== null) entry.push({ left: { ind: 'adx', n: 14 }, op: '>', right: { const: n('b-adx') } });
      var rules = { schemaVersion: '1.0', side: 'long', initialCapital: n('b-cap'), entry: { all: entry }, exit: { any: [{ left: { ind: 'ema', n: n('b-fast') }, op: 'crossesBelow', right: { ind: 'ema', n: n('b-slow') } }] },
        stop: n('b-stop') === null ? null : { type: 'atr', n: 14, mult: n('b-stop') }, execution: { fill: 'next-open', feeBps: n('b-fee'), slippageBps: n('b-slip') }, sizing: { type: 'fraction', pct: n('b-pct') } };
      var v = BT.validateRules(rules); if (!v.ok) { out.appendChild(h('div', { class: 'tis-note err', role: 'alert', text: 'Cannot run: ' + v.errors.join('; ') })); return; }
      var ppy = { '1h': 8760, '4h': 2190, '1d': 365, '1w': 52 }[tf];
      btn.disabled = true; cancel.hidden = false; out.appendChild(h('div', { class: 'tis-note', text: 'Running on ' + bars.length + ' closed ' + tf + ' bars…' }));
      runJob('backtest', { bars: bars, rules: rules, opts: { periodsPerYear: ppy, seed: 42 } }, 20000).then(function (r) { renderBacktest(out, r.result, tf, bars); })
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
  function tabNotBuilt(p) { p.appendChild(h('div', { class: 'tis-note', text: (st.tab === 'events' ? 'News, events and fundamentals' : 'Trade journal and autopsy') + ' are not available in this build yet. They will only be switched on when they are implemented and verified.' })); }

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
      var inst = { id: id, source: 'csv', name: id + ' (imported)' };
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
    $('tis-refresh').addEventListener('click', function () { if (st.current && st.current.source === 'coinbase') loadCoinbase(st.current); });
    window.addEventListener('online', function () { renderFreshness(); if (st.current && st.current.source === 'coinbase') loadCoinbase(st.current); });
    window.addEventListener('offline', renderFreshness);
    setInterval(renderFreshness, 15000);
    renderTab();
    loadWatchlist().then(function () {
      renderWatchlist();
      setState('empty', 'Choose an instrument from the watchlist, add a Coinbase product id, or import a CSV file. Nothing loads until you choose.');
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof self !== 'undefined' ? self : this);
