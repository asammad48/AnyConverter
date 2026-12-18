/* Trading Intelligence Studio - candlestick chart on canvas.
 * Up = hollow body, down = solid body, provisional (forming) bar = dashed outline. Missing volume is drawn as "n/a", never as 0.
 * Pointer, touch and keyboard (←/→, Home/End) move a cursor; the readout shows the exact source values in UTC. */
(function (root) {
  'use strict';
  function css(el, name, fb) { var v = getComputedStyle(el).getPropertyValue(name).trim(); return v || fb; }
  function fmt(x, d) { if (x === null || x === undefined || !isFinite(x)) return 'n/a'; var a = Math.abs(x); d = d != null ? d : a >= 1000 ? 2 : a >= 1 ? 4 : 6; return x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function utc(iso) { return iso.slice(0, 16).replace('T', ' ') + ' UTC'; }

  function create(canvas, readout, opts) {
    opts = opts || {};
    var state = { bars: [], overlays: [], gaps: [], cursor: -1, view: 160 }, ctx = canvas.getContext('2d');
    var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null;
    if (ro) ro.observe(canvas);
    function visible() { var n = state.bars.length, from = Math.max(0, n - state.view); return { from: from, to: n }; }
    function layout() {
      var dpr = root.devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: w, h: h, padL: 6, padR: 70, padT: 10, padB: 22, volH: Math.round(h * 0.18) };
    }
    function draw() {
      var L = layout(), w = L.w, h = L.h; ctx.clearRect(0, 0, w, h);
      var col = { text: css(canvas, '--color-text-2', '#555'), grid: css(canvas, '--tis-grid', '#eee'), bull: css(canvas, '--tis-bull', '#0F766E'),
        bear: css(canvas, '--tis-bear', '#C2410C'), surface: css(canvas, '--color-surface', '#fff'), info: css(canvas, '--tis-info', '#2563EB'),
        s1: css(canvas, '--tis-s1', '#2563EB'), s2: css(canvas, '--tis-s2', '#A86A12'), bullBg: css(canvas, '--tis-bull-bg', '#E6F4F2'), cursor: css(canvas, '--color-text-3', '#888') };
      var v = visible(), bars = state.bars.slice(v.from, v.to);
      if (!bars.length) return;
      var priceH = h - L.padT - L.padB - L.volH - 8, mn = Infinity, mx = -Infinity;
      bars.forEach(function (b) { mn = Math.min(mn, b.low); mx = Math.max(mx, b.high); });
      state.overlays.forEach(function (o) { for (var i = v.from; i < v.to; i++) { var y = o.values[i]; if (y !== null && isFinite(y)) { mn = Math.min(mn, y); mx = Math.max(mx, y); } } });
      var pad = (mx - mn) * 0.05 || mx * 0.01 || 1; mn -= pad; mx += pad;
      var cw = (w - L.padL - L.padR) / bars.length;
      function Y(p) { return L.padT + (mx - p) / (mx - mn) * priceH; }
      function X(i) { return L.padL + cw * i + cw / 2; }
      ctx.font = '11px ' + css(canvas, '--tis-mono', 'monospace'); ctx.textBaseline = 'middle';
      for (var g = 0; g <= 4; g++) {
        var gy = L.padT + priceH * g / 4; ctx.strokeStyle = col.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L.padL, gy); ctx.lineTo(w - L.padR, gy); ctx.stroke();
        ctx.fillStyle = col.text; ctx.fillText(fmt(mx - (mx - mn) * g / 4), w - L.padR + 6, gy);
      }
      var vols = bars.map(function (b) { return b.volume; }), haveVol = vols.some(function (x) { return x !== null; });
      var maxV = Math.max.apply(null, vols.filter(function (x) { return x !== null; }).concat([1]));
      var volTop = h - L.padB - L.volH;
      bars.forEach(function (b, i) {
        var up = b.close >= b.open, c = up ? col.bull : col.bear, x = X(i), bw = Math.max(1, cw * 0.62);
        var top = Y(Math.max(b.open, b.close)), bh = Math.max(1, Y(Math.min(b.open, b.close)) - top);
        ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, Y(b.high)); ctx.lineTo(Math.round(x) + 0.5, Y(b.low)); ctx.stroke();
        if (b.status === 'provisional') ctx.setLineDash([3, 2]);
        if (up) { ctx.fillStyle = col.surface; ctx.fillRect(x - bw / 2, top, bw, bh); ctx.strokeRect(x - bw / 2 + 0.5, top + 0.5, Math.max(0, bw - 1), Math.max(0, bh - 1)); }
        else { ctx.fillStyle = b.status === 'provisional' ? col.surface : c; ctx.fillRect(x - bw / 2, top, bw, bh); if (b.status === 'provisional') ctx.strokeRect(x - bw / 2 + 0.5, top + 0.5, bw - 1, bh - 1); }
        ctx.setLineDash([]);
        if (b.volume !== null) {
          var vh = b.volume / maxV * L.volH;
          ctx.globalAlpha = up ? 1 : 0.5; ctx.fillStyle = up ? col.bullBg : c; ctx.fillRect(x - bw / 2, h - L.padB - vh, bw, vh);
          if (up) { ctx.strokeStyle = c; ctx.strokeRect(x - bw / 2 + 0.5, h - L.padB - vh + 0.5, Math.max(0, bw - 1), Math.max(0, vh - 1)); }
          ctx.globalAlpha = 1;
        }
      });
      if (!haveVol) { ctx.fillStyle = col.text; ctx.fillText('Volume n/a for this source', L.padL + 4, volTop + L.volH / 2); }
      state.overlays.forEach(function (o) {
        ctx.strokeStyle = col[o.color] || o.color; ctx.lineWidth = 1.6; ctx.setLineDash(o.dash || []); ctx.beginPath(); var st = false;
        for (var i = v.from; i < v.to; i++) { var y = o.values[i]; if (y === null || !isFinite(y)) { st = false; continue; } var px = X(i - v.from), py = Y(y); if (st) ctx.lineTo(px, py); else { ctx.moveTo(px, py); st = true; } }
        ctx.stroke(); ctx.setLineDash([]);
      });
      state.gaps.forEach(function (gp) {
        var idx = state.bars.findIndex(function (b) { return b.openTimeUtc === gp.beforeUtc; }) - v.from;
        if (idx < 0 || idx >= bars.length) return;
        var gx = X(idx) - cw / 2; ctx.strokeStyle = col.cursor; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(gx, L.padT); ctx.lineTo(gx, h - L.padB); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = col.text; ctx.fillText('gap ' + gp.missingBars, gx + 3, L.padT + 8);
      });
      (state.markers || []).forEach(function (mk, n) {
        var idx = state.bars.findIndex(function (b) { return b.openTimeUtc === mk.openTimeUtc; }) - v.from;
        if (idx < 0 || idx >= bars.length) return;
        var mx2 = X(idx), my = Y(bars[idx].high) - 14;
        ctx.fillStyle = col.info; ctx.beginPath(); ctx.moveTo(mx2 - 6, my - 6); ctx.lineTo(mx2 + 6, my - 6); ctx.lineTo(mx2, my + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = col.text; ctx.fillText(String(mk.label || n + 1).slice(0, 3), mx2 + 8, my - 4);
      });
      var last = bars[bars.length - 1], ly = Y(last.close);
      ctx.fillStyle = col.info; ctx.fillRect(w - L.padR + 2, ly - 9, L.padR - 4, 18); ctx.fillStyle = '#fff'; ctx.fillText(fmt(last.close), w - L.padR + 6, ly);
      ctx.fillStyle = col.text; ctx.textBaseline = 'alphabetic';
      // Time-axis labels: as many as fit the plot width (2 to 5), never overlapping; daily and longer bars show dates only.
      var tfx = bars[0].timeframe, dateOnly = tfx === '1d' || tfx === '1w' || tfx === '1M';
      var lab = function (s) { return tfx === '1M' ? s.slice(0, 7) : s.slice(5, 10) + (dateOnly ? '' : ' ' + s.slice(11, 16)); };
      var nLab = Math.max(2, Math.min(5, Math.floor((w - L.padL - L.padR) / (dateOnly ? 70 : 100)) + 1)), lastRight = -Infinity;
      for (var t = 0; t < nLab; t++) {
        var ti = Math.floor((bars.length - 1) * t / (nLab - 1)), txt = lab(bars[ti].openTimeUtc), tw = ctx.measureText(txt).width;
        var lx = Math.max(L.padL, Math.min(X(ti) - tw / 2, w - L.padR - tw));
        if (lx < lastRight + 8) continue;
        ctx.fillText(txt, lx, h - 6); lastRight = lx + tw;
      }
      if (state.cursor >= v.from && state.cursor < v.to) {
        var cx = X(state.cursor - v.from); ctx.strokeStyle = col.cursor; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.moveTo(cx, L.padT); ctx.lineTo(cx, h - L.padB); ctx.stroke(); ctx.setLineDash([]);
      }
      state.geom = { from: v.from, cw: cw, padL: L.padL, n: bars.length };
    }
    function describe(i) {
      var b = state.bars[i]; if (!b) return '';
      var s = utc(b.openTimeUtc) + ' · O ' + fmt(b.open) + ' H ' + fmt(b.high) + ' L ' + fmt(b.low) + ' C ' + fmt(b.close) + ' · Vol ' + (b.volume === null ? 'n/a' : fmt(b.volume, 2));
      state.overlays.forEach(function (o) { s += ' · ' + o.label + ' ' + fmt(o.values[i]); });
      (state.markers || []).forEach(function (mk) { if (mk.openTimeUtc === b.openTimeUtc) s += ' · Note: ' + mk.text; });
      return s + ' · ' + (b.status === 'provisional' ? 'PROVISIONAL (bar still forming)' : 'closed');
    }
    function setCursor(i) {
      if (!state.bars.length) return;
      state.cursor = Math.max(0, Math.min(state.bars.length - 1, i));
      if (readout) readout.textContent = describe(state.cursor);
      draw();
      if (opts.onCursor) opts.onCursor(state.cursor);
    }
    function pick(clientX) { var r = canvas.getBoundingClientRect(), gm = state.geom; if (!gm) return -1; return gm.from + Math.floor((clientX - r.left - gm.padL) / gm.cw); }
    canvas.addEventListener('pointermove', function (e) { var i = pick(e.clientX); if (i >= 0) setCursor(i); });
    canvas.addEventListener('pointerdown', function (e) { var i = pick(e.clientX); if (i >= 0) setCursor(i); });
    canvas.addEventListener('keydown', function (e) {
      var k = e.key, i = state.cursor < 0 ? state.bars.length - 1 : state.cursor;
      if (k === 'ArrowLeft') setCursor(i - 1); else if (k === 'ArrowRight') setCursor(i + 1);
      else if (k === 'Home') setCursor(visible().from); else if (k === 'End') setCursor(state.bars.length - 1);
      else if (k === '+' || k === '=') { state.view = Math.max(30, state.view - 20); draw(); } else if (k === '-') { state.view = Math.min(1000, state.view + 20); draw(); }
      else return;
      e.preventDefault();
    });
    canvas.addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); state.view = Math.max(30, Math.min(1000, state.view + (e.deltaY > 0 ? 20 : -20))); draw(); }, { passive: false });
    return {
      cursorBar: function () { return state.bars[state.cursor] || null; },
      setMarkers: function (m) { state.markers = m || []; if (readout && state.cursor >= 0) readout.textContent = describe(state.cursor); draw(); },
      setData: function (bars, overlays, gaps) { state.bars = bars; state.overlays = overlays || []; state.gaps = gaps || []; state.cursor = bars.length - 1; if (readout) readout.textContent = describe(state.cursor); draw(); },
      redraw: draw, describe: describe, setCursor: setCursor, destroy: function () { if (ro) ro.disconnect(); }
    };
  }
  root.TIS = root.TIS || {};
  root.TIS.chart = { create: create, fmt: fmt, utc: utc };
})(typeof self !== 'undefined' ? self : this);
