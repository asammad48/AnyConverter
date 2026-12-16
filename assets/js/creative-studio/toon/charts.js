/**
 * Explainer primitives drawn on the existing canvas. Each type validates its own data (bundles are
 * untrusted) and draws a frame that depends only on (data, progress, time). Registered into
 * StudioToonOverlays, which keeps the original flow / cycle / compare / growth types.
 */
(function (root) {
  'use strict';

  const K = root.StudioToonKit;
  const { ease, clamp, lerp, label, card, number, compact, niceScale, decimalsFor, math, TAU } = K;

  const num = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e12;
  const text = (v, n = 80) => typeof v === 'string' && v.length > 0 && v.length <= n;
  const optText = (v, n = 120) => v === undefined || v === null || v === '' || text(v, n);
  const list = (v, lo, hi) => Array.isArray(v) && v.length >= lo && v.length <= hi;
  const CUR = ['', 'USD', 'EUR', 'GBP', 'DKK', 'JPY'];
  const currencyOk = d => d.currency === undefined || CUR.includes(d.currency);
  const money = (d, v, dec) => number(v, dec, { currency: d.currency || '' });
  const at = (p, i, n, span = 0.5) => ease((p - (i * span) / Math.max(1, n)) * 5);

  /* ---- small pictograms (an allowlist; nothing is drawn from bundle-supplied paths) ---- */
  const ICONS = ['coin', 'book', 'gear', 'flag', 'star', 'document', 'building', 'flask', 'bulb', 'clock'];
  function icon(ctx, name, x, y, r, color, bg) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = r * 0.14; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const s = r * 0.5;
    if (name === 'coin') { ctx.beginPath(); ctx.ellipse(0, s * 0.3, s, s * 0.4, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -s * 0.15, s, s * 0.4, 0, 0, TAU); ctx.fill(); }
    else if (name === 'book') { ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(0, s * 0.8); ctx.moveTo(0, -s * 0.7); ctx.quadraticCurveTo(-s * 0.8, -s, -s * 1.1, -s * 0.5); ctx.lineTo(-s * 1.1, s * 0.6); ctx.quadraticCurveTo(-s * 0.8, s * 0.3, 0, s * 0.8); ctx.quadraticCurveTo(s * 0.8, s * 0.3, s * 1.1, s * 0.6); ctx.lineTo(s * 1.1, -s * 0.5); ctx.quadraticCurveTo(s * 0.8, -s, 0, -s * 0.7); ctx.stroke(); }
    else if (name === 'gear') { for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * TAU / 8); ctx.fillRect(-s * 0.16, -s * 1.05, s * 0.32, s * 0.4); ctx.restore(); } ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.stroke(); }
    else if (name === 'flag') { ctx.beginPath(); ctx.moveTo(-s * 0.6, s); ctx.lineTo(-s * 0.6, -s); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * 0.6, -s); ctx.lineTo(s * 0.9, -s * 0.5); ctx.lineTo(-s * 0.6, 0); ctx.fill(); }
    else if (name === 'star') { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s * 0.5 : s * 1.1; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
    else if (name === 'document') { ctx.strokeRect(-s * 0.7, -s, s * 1.4, s * 2); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.4, i * s * 0.5); ctx.lineTo(s * 0.4, i * s * 0.5); ctx.stroke(); } }
    else if (name === 'building') { ctx.strokeRect(-s * 0.8, -s * 0.9, s * 1.6, s * 1.9); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ctx.fillRect(-s * 0.5 + j * s * 0.6, -s * 0.6 + i * s * 0.55, s * 0.3, s * 0.3); }
    else if (name === 'flask') { ctx.beginPath(); ctx.moveTo(-s * 0.3, -s); ctx.lineTo(-s * 0.3, -s * 0.2); ctx.lineTo(-s * 0.9, s * 0.9); ctx.lineTo(s * 0.9, s * 0.9); ctx.lineTo(s * 0.3, -s * 0.2); ctx.lineTo(s * 0.3, -s); ctx.closePath(); ctx.stroke(); }
    else if (name === 'bulb') { ctx.beginPath(); ctx.arc(0, -s * 0.25, s * 0.75, 0, TAU); ctx.stroke(); ctx.fillRect(-s * 0.35, s * 0.55, s * 0.7, s * 0.2); ctx.fillRect(-s * 0.25, s * 0.85, s * 0.5, s * 0.15); }
    else { ctx.beginPath(); ctx.arc(0, 0, s * 1.05, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(0, 0); ctx.lineTo(s * 0.55, s * 0.3); ctx.stroke(); }
    ctx.restore();
  }

  /** A little stack of coins whose height follows "level" 1..5. */
  function coins(ctx, x, y, level, T, k) {
    for (let i = 0; i < level; i++) {
      const yy = y - i * 14 * k;
      ctx.fillStyle = T.mode === 'light' ? '#c98a12' : '#d9a21f';
      ctx.beginPath(); ctx.ellipse(x, yy + 8 * k, 46 * k, 15 * k, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = T.accent;
      ctx.beginPath(); ctx.ellipse(x, yy, 46 * k, 15 * k, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(x - 12 * k, yy - 3 * k, 14 * k, 4 * k, 0, 0, TAU); ctx.fill();
    }
  }

  const noteLine = (ctx, T, d, a, p, y) => {
    const text2 = d.assumption || d.note;
    if (text2) K.paragraph(ctx, text2, a.x, y, { size: 30, max: a.w, color: T.muted, alpha: ease(p * 4 - 1.6), lines: 2 });
  };

  /* ---------------------------------- numeric types ---------------------------------- */
  const TYPES = {};

  TYPES.counter = {
    check: d => list(d.items, 2, 4) && currencyOk(d) && d.items.every(i => text(i.label, 48) && num(i.value) && optText(i.note, 90)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20;
      const dec = decimalsFor(d.items.map(i => i.value)), n = d.items.length;
      const gap = 28, h = Math.min(330, (a.bottom - top - 90 - gap * (n - 1)) / n);
      d.items.forEach((item, i) => {
        const k = at(p, i, n, 0.45), y = top + i * (h + gap) + (1 - k) * 40;
        ctx.save(); ctx.globalAlpha = k;
        card(ctx, T, a.x, y, a.w, h, {});
        coins(ctx, a.x + 110, y + h * 0.66, Math.min(5, 1 + Math.round(4 * Math.abs(item.value) / Math.max(...d.items.map(v => Math.abs(v.value)) || [1]))), T, 1);
        label(ctx, item.label, a.x + 210, y + h * 0.3, { size: 36, weight: 600, color: T.muted, max: a.w - 240 });
        const shown = item.value * ease(k * 1.1);
        label(ctx, money(d, k >= 1 ? item.value : shown, dec), a.x + 210, y + h * 0.68, { size: Math.min(112, h * 0.42), weight: 800, color: i === n - 1 ? T.accent : T.ink, max: a.w - 240 });
        if (item.note) label(ctx, item.note, a.x + 210, y + h * 0.88, { size: 30, color: T.muted, max: a.w - 240 });
        ctx.restore();
      });
      noteLine(ctx, T, d, a, p, a.bottom - 34);
    }
  };

  /** Axis frame shared by bar/line/area. Returns the plot rectangle and a value->y mapper. */
  function axes(ctx, T, d, a, top, max, p, dec, reserve = 190) {
    const sc = niceScale(max, 4), plot = { x: a.x + 130, y: top + 40, w: a.w - 150, h: a.bottom - top - reserve };
    const y = v => plot.y + plot.h - (v / sc.max) * plot.h;
    ctx.save();
    ctx.lineWidth = 2;
    for (let v = 0; v <= sc.max + 1e-9; v += sc.step) {
      ctx.strokeStyle = v === 0 ? T.muted : T.grid;
      ctx.beginPath(); ctx.moveTo(plot.x, y(v)); ctx.lineTo(plot.x + plot.w, y(v)); ctx.stroke();
      label(ctx, `${d.currency ? K.CURRENCY[d.currency] : ''}${compact(v)}`, plot.x - 16, y(v) + 11, { size: 30, color: T.muted, align: 'right', weight: 500 });
    }
    ctx.restore();
    if (d.unit) label(ctx, d.unit, plot.x - 110, plot.y - 22, { size: 28, color: T.muted, weight: 600 });
    return { plot, y, sc };
  }

  TYPES.growth = {
    check: d => list(d.items, 2, 6) && currencyOk(d) && d.items.every(i => text(i.label, 24) && num(i.value) && i.value > 0 && (i.plain === undefined || (num(i.plain) && i.plain > 0)))
      && (d.items.some(i => i.plain !== undefined) ? d.items.every(i => i.plain !== undefined) && list(d.names, 2, 2) && d.names.every(n => text(n, 30)) : true),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 10;
      const paired = d.items[0].plain !== undefined, all = d.items.flatMap(i => (paired ? [i.value, i.plain] : [i.value]));
      const dec = decimalsFor(all), { plot, y } = axes(ctx, T, d, a, top + (paired ? 70 : 0), Math.max(...all), p, dec, paired ? 330 : 190);
      if (paired) {
        [[d.names[0], T.accent], [d.names[1], T.secondary]].forEach(([name, color], i) => {
          const x = a.x + i * (a.w / 2);
          ctx.fillStyle = color; K.roundRect(ctx, x, top + 6, 30, 30, 8); ctx.fill();
          label(ctx, name, x + 44, top + 33, { size: 32, color: T.ink, max: a.w / 2 - 60 });
        });
      }
      const slot = plot.w / d.items.length, bw = slot * (paired ? 0.32 : 0.5);
      d.items.forEach((item, i) => {
        const k = at(p, i, d.items.length, 0.55), cx = plot.x + slot * (i + 0.5);
        const bars = paired ? [[item.plain, T.secondary, -bw / 2 - 4], [item.value, T.accent, bw / 2 + 4]] : [[item.value, T.accent, 0]];
        for (const [v, color, off] of bars) {
          const h = (plot.y + plot.h - y(v)) * k;
          ctx.fillStyle = color; K.roundRect(ctx, cx + off - bw / 2, plot.y + plot.h - h, bw, Math.max(h, 1), 10); ctx.fill();
          // Only the last group carries value labels: every bar labelled makes the chart unreadable.
          if (i === d.items.length - 1 && k > 0.95) {
            // Right-aligned at each bar's edge, so the lower bar's label extends into empty space, not under its neighbour.
            label(ctx, money(d, v, dec), cx + off + bw / 2, plot.y + plot.h - h - 16, { size: 30, weight: 700, color: T.ink, align: 'right', max: 260 });
          }
        }
        label(ctx, item.label, cx, plot.y + plot.h + 46, { size: 32, color: T.muted, align: 'center', max: slot * 0.95 });
      });
      if (paired && p > 0.7) {
        const last = d.items[d.items.length - 1], diff = last.value - last.plain;
        const w = a.w, yy = plot.y + plot.h + 80;
        card(ctx, T, a.x, yy, w, 104, { alpha: ease((p - 0.7) * 6), fill: T.surface });
        label(ctx, `${d.names[0]} is ${money(d, diff, decimalsFor([diff]))} more than ${d.names[1]}`, a.x + w / 2, yy + 66, { size: 38, weight: 700, color: T.accent, align: 'center', max: w - 50, alpha: ease((p - 0.7) * 6) });
      }
      noteLine(ctx, T, d, a, p, a.bottom + 36);
    }
  };

  const series = d => (d.series || [{ name: '', values: d.items.map(i => i.value) }]);
  const labelsOf = d => d.labels || d.items.map(i => i.label);
  const seriesOk = d => {
    if (d.series !== undefined) return list(d.series, 1, 4) && list(d.labels, 2, 12) && d.labels.every(l => text(l, 16)) && d.series.every(s => text(s.name, 30) && list(s.values, d.labels.length, d.labels.length) && s.values.every(num));
    return list(d.items, 2, 12) && d.items.every(i => text(i.label, 16) && num(i.value));
  };
  const COLORS = T => [T.accent, T.secondary, T.primary, T.bad];

  function linear(ctx, d, T, p, W, H, fill) {
    const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 10, ss = series(d), labels = labelsOf(d);
    const all = ss.flatMap(s => s.values), dec = decimalsFor(all);
    const hasLegend = ss.length > 1 || ss[0].name;
    const { plot, y } = axes(ctx, T, d, a, top + (hasLegend ? 60 : 0), Math.max(...all, 0), p, dec);
    const n = labels.length, px = i => plot.x + (plot.w * i) / (n - 1), colors = COLORS(T), reach = ease(p * 1.5) * (n - 1);
    if (hasLegend) ss.forEach((s, i) => { const x = a.x + i * (a.w / ss.length); ctx.fillStyle = colors[i]; K.roundRect(ctx, x, top + 6, 30, 30, 8); ctx.fill(); label(ctx, s.name, x + 44, top + 33, { size: 32, color: T.ink, max: a.w / ss.length - 60 }); });
    ss.forEach((s, si) => {
      const trace = () => { ctx.beginPath(); for (let i = 0; i < n && i <= reach + 1; i++) { const f = Math.min(1, reach - i + 1); if (i === 0) ctx.moveTo(px(0), y(s.values[0])); else { const x0 = px(i - 1), y0 = y(s.values[i - 1]); ctx.lineTo(x0 + (px(i) - x0) * f, y0 + (y(s.values[i]) - y0) * f); } if (f < 1) break; } };
      ctx.save();
      if (fill) { trace(); const end = Math.min(n - 1, reach); ctx.lineTo(px(0) + (px(n - 1) - px(0)) * (end / (n - 1)), plot.y + plot.h); ctx.lineTo(px(0), plot.y + plot.h); ctx.closePath(); ctx.globalAlpha = 0.22; ctx.fillStyle = colors[si]; ctx.fill(); ctx.globalAlpha = 1; }
      trace(); ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = colors[si]; ctx.stroke();
      ctx.restore();
      s.values.forEach((v, i) => {
        if (i > reach) return;
        ctx.fillStyle = T.bgTop; ctx.strokeStyle = colors[si]; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(px(i), y(v), 11, 0, TAU); ctx.fill(); ctx.stroke();
      });
      // The end value is labelled; labelling every point crowds the chart.
      if (reach >= n - 1.01) label(ctx, money(d, s.values[n - 1], dec), px(n - 1) + 8, y(s.values[n - 1]) + (si === 0 ? -28 : 96), { size: 34, weight: 700, color: colors[si], align: 'right', max: 300 });
    });
    labels.forEach((l, i) => { if (n <= 6 || i % 2 === 0 || i === n - 1) label(ctx, l, px(i), plot.y + plot.h + 46, { size: 30, color: T.muted, align: 'center', max: plot.w / n * 1.8 }); });
    if (d.xLabel) label(ctx, d.xLabel, plot.x + plot.w / 2, plot.y + plot.h + 96, { size: 28, color: T.muted, align: 'center' });
    noteLine(ctx, T, d, a, p, a.bottom + 10);
  }
  TYPES.line = { check: d => seriesOk(d) && currencyOk(d) && optText(d.unit, 20) && optText(d.xLabel, 30), draw: (ctx, d, T, p, time, W, H) => linear(ctx, d, T, p, W, H, false) };
  TYPES.area = { check: TYPES.line.check, draw: (ctx, d, T, p, time, W, H) => linear(ctx, d, T, p, W, H, true) };

  TYPES.bars = {
    check: d => d.series !== undefined && seriesOk(d) && currencyOk(d) && d.series.every(s => s.values.every(v => v >= 0)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 10, labels = d.labels, n = labels.length, colors = COLORS(T);
      const totals = labels.map((l, i) => d.series.reduce((s, x) => s + x.values[i], 0));
      const { plot, y } = axes(ctx, T, d, a, top + 70, Math.max(...totals), p, 0);
      d.series.forEach((s, i) => { const x = a.x + i * (a.w / d.series.length); ctx.fillStyle = colors[i]; K.roundRect(ctx, x, top + 6, 30, 30, 8); ctx.fill(); label(ctx, s.name, x + 44, top + 33, { size: 30, color: T.ink, max: a.w / d.series.length - 60 }); });
      const slot = plot.w / n, bw = slot * 0.5;
      labels.forEach((l, i) => {
        const k = at(p, i, n, 0.5); let base = plot.y + plot.h;
        d.series.forEach((s, si) => { const h = (plot.y + plot.h - y(s.values[i])) * k; ctx.fillStyle = colors[si]; ctx.fillRect(plot.x + slot * (i + 0.5) - bw / 2, base - h, bw, h); base -= h; });
        label(ctx, l, plot.x + slot * (i + 0.5), plot.y + plot.h + 46, { size: 30, color: T.muted, align: 'center', max: slot });
        if (k > 0.95) label(ctx, money(d, totals[i], decimalsFor(totals)), plot.x + slot * (i + 0.5), base - 14, { size: 30, weight: 700, color: T.ink, align: 'center', max: slot });
      });
      noteLine(ctx, T, d, a, p, a.bottom + 10);
    }
  };

  TYPES.donut = {
    check: d => list(d.items, 2, 6) && d.items.every(i => text(i.label, 28) && num(i.value) && i.value > 0) && optText(d.centre, 24) && currencyOk(d),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H), total = d.items.reduce((s, i) => s + i.value, 0);
      const cx = W / 2, cy = top + 330, outer = 290, inner = 180, colors = [T.accent, T.secondary, T.primary, T.bad, T.good, T.muted];
      let from = -Math.PI / 2; const sweep = ease(p * 1.6) * TAU;
      d.items.forEach((item, i) => {
        const span = TAU * item.value / total, drawn = clamp(sweep - (from + Math.PI / 2), 0, span);
        if (drawn > 0) { ctx.fillStyle = colors[i % colors.length]; ctx.beginPath(); ctx.arc(cx, cy, outer, from, from + drawn); ctx.arc(cx, cy, inner, from + drawn, from, true); ctx.closePath(); ctx.fill(); }
        from += span;
      });
      label(ctx, d.centre || money(d, total, decimalsFor([total])), cx, cy + 22, { size: 64, weight: 800, color: T.ink, align: 'center', max: inner * 1.6 });
      const dec = decimalsFor(d.items.map(i => i.value / total * 100 * 10));
      d.items.forEach((item, i) => {
        const y = top + 720 + i * 84, k = ease(p * 5 - 1.5 - i * 0.3);
        ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = colors[i % colors.length]; K.roundRect(ctx, a.x, y - 30, 36, 36, 10); ctx.fill();
        label(ctx, item.label, a.x + 60, y, { size: 38, color: T.ink, max: a.w * 0.5 });
        label(ctx, `${(item.value / total * 100).toFixed(dec ? 1 : 0)}%`, a.right, y, { size: 40, weight: 800, color: T.ink, align: 'right' });
        ctx.restore();
      });
      noteLine(ctx, T, d, a, p, a.bottom + 10);
    }
  };

  TYPES.waterfall = {
    check: d => list(d.items, 3, 8) && currencyOk(d) && d.items.every(i => text(i.label, 20) && num(i.value) && ['total', 'delta'].includes(i.kind)) && d.items[0].kind === 'total',
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 10;
      let run = 0; const bars = d.items.map(i => { const from = i.kind === 'total' ? 0 : run; run = i.kind === 'total' ? i.value : run + i.value; return { ...i, from, to: run }; });
      const peak = Math.max(...bars.flatMap(b => [b.from, b.to]));
      const { plot, y } = axes(ctx, T, d, a, top, peak, p, 0), n = bars.length, slot = plot.w / n, bw = slot * 0.62, dec = decimalsFor(bars.flatMap(b => [b.from, b.to]));
      bars.forEach((b, i) => {
        const k = at(p, i, n, 0.7), hi = Math.max(b.from, b.to), lo = Math.min(b.from, b.to), x = plot.x + slot * (i + 0.5) - bw / 2;
        const yy = y(hi) + (y(lo) - y(hi)) * (1 - k) * 0.0, h = (y(lo) - y(hi)) * k;
        ctx.fillStyle = b.kind === 'total' ? T.secondary : b.value >= 0 ? T.good : T.bad; K.roundRect(ctx, x, yy, bw, Math.max(h, 2), 8); ctx.fill();
        if (k > 0.9) label(ctx, `${b.kind === 'delta' && b.value > 0 ? '+' : ''}${money(d, b.value, dec)}`, x + bw / 2, yy - 14, { size: 30, weight: 700, color: T.ink, align: 'center', max: slot });
        label(ctx, b.label, x + bw / 2, plot.y + plot.h + 46, { size: 28, color: T.muted, align: 'center', max: slot * 1.05 });
        if (i < n - 1 && k > 0.9) { ctx.strokeStyle = T.muted; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(x + bw, y(b.to)); ctx.lineTo(x + slot, y(b.to)); ctx.stroke(); ctx.setLineDash([]); }
      });
      noteLine(ctx, T, d, a, p, a.bottom + 10);
    }
  };

  TYPES.table = {
    check: d => list(d.columns, 2, 4) && d.columns.every(c => text(c, 20)) && list(d.rows, 1, 7) && d.rows.every(r => list(r, d.columns.length, d.columns.length) && r.every(c => text(c, 28)))
      && (d.highlight === undefined || (Number.isInteger(d.highlight) && d.highlight >= 0 && d.highlight < d.rows.length)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, cols = d.columns.length, cw = a.w / cols, rh = 108;
      card(ctx, T, a.x, top, a.w, rh * (d.rows.length + 1) + 20, {});
      d.columns.forEach((c, i) => label(ctx, c, a.x + cw * i + (i ? cw - 28 : 28), top + 70, { size: 32, weight: 700, color: T.muted, align: i ? 'right' : 'left', max: cw - 40 }));
      d.rows.forEach((r, ri) => {
        const k = at(p, ri, d.rows.length, 0.6), y = top + rh * (ri + 1) + 10;
        ctx.save(); ctx.globalAlpha = k;
        if (d.highlight === ri) { ctx.fillStyle = T.mode === 'light' ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'; ctx.fillRect(a.x + 8, y, a.w - 16, rh); }
        ctx.strokeStyle = T.grid; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x + 24, y); ctx.lineTo(a.right - 24, y); ctx.stroke();
        r.forEach((c, i) => label(ctx, c, a.x + cw * i + (i ? cw - 28 : 28), y + 68, { size: 36, weight: i ? 700 : 500, color: d.highlight === ri && i ? T.accent : T.ink, align: i ? 'right' : 'left', max: cw - 40 }));
        ctx.restore();
      });
      noteLine(ctx, T, d, a, p, top + rh * (d.rows.length + 1) + 90);
    }
  };

  TYPES.dashboard = {
    check: d => list(d.kpis, 2, 4) && d.kpis.every(k => text(k.label, 24) && text(k.value, 16) && optText(k.delta, 14)) && list(d.labels, 3, 10) && list(d.values, d.labels.length, d.labels.length) && d.values.every(num) && d.labels.every(l => text(l, 12)) && optText(d.chartTitle, 40) && currencyOk(d),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 10, n = d.kpis.length, gap = 20, kw = (a.w - gap * (n - 1)) / n;
      d.kpis.forEach((k, i) => {
        const e = at(p, i, n, 0.3), x = a.x + i * (kw + gap);
        ctx.save(); ctx.globalAlpha = e; card(ctx, T, x, top, kw, 250, {});
        label(ctx, k.label, x + 24, top + 60, { size: 28, color: T.muted, max: kw - 40 });
        label(ctx, k.value, x + 24, top + 150, { size: n > 3 ? 48 : 58, weight: 800, color: T.ink, max: kw - 40 });
        if (k.delta) label(ctx, k.delta, x + 24, top + 212, { size: 30, weight: 700, color: /^-/.test(k.delta) ? T.bad : T.good, max: kw - 40 });
        ctx.restore();
      });
      const cy = top + 290, ch = a.bottom - cy - 90, e = ease(p * 3 - 0.8);
      ctx.save(); ctx.globalAlpha = e; card(ctx, T, a.x, cy, a.w, ch, {}); ctx.restore();
      if (d.chartTitle) label(ctx, d.chartTitle, a.x + 34, cy + 64, { size: 34, weight: 700, color: T.ink, alpha: e, max: a.w - 68 });
      const px = a.x + 90, pw = a.w - 140, py = cy + 110, ph = ch - 190, sc = niceScale(Math.max(...d.values), 3);
      const sy = v => py + ph - v / sc.max * ph, m = d.labels.length, reach = ease(p * 1.3 - 0.2) * (m - 1);
      ctx.save(); ctx.globalAlpha = e; ctx.strokeStyle = T.grid; ctx.lineWidth = 2;
      for (let v = 0; v <= sc.max + 1e-9; v += sc.step) { ctx.beginPath(); ctx.moveTo(px, sy(v)); ctx.lineTo(px + pw, sy(v)); ctx.stroke(); label(ctx, compact(v), px - 12, sy(v) + 10, { size: 26, color: T.muted, align: 'right' }); }
      ctx.restore();
      ctx.save(); ctx.beginPath();
      d.values.forEach((v, i) => { if (i > reach + 1) return; const f = Math.min(1, reach - i + 1); const x = px + pw * i / (m - 1); if (!i) ctx.moveTo(x, sy(v)); else { const x0 = px + pw * (i - 1) / (m - 1), y0 = sy(d.values[i - 1]); ctx.lineTo(x0 + (x - x0) * f, y0 + (sy(v) - y0) * f); } });
      ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.strokeStyle = T.accent; ctx.stroke(); ctx.restore();
      d.labels.forEach((l, i) => { if (m <= 6 || i % 2 === 0) label(ctx, l, px + pw * i / (m - 1), py + ph + 44, { size: 26, color: T.muted, align: 'center', alpha: e, max: pw / m * 1.8 }); });
      noteLine(ctx, T, d, a, p, a.bottom + 10);
    }
  };

  TYPES.moneyflow = {
    check: d => list(d.items, 2, 5) && currencyOk(d) && d.items.every(i => text(i.label, 30) && num(i.value) && optText(i.note, 60)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, n = d.items.length, dec = decimalsFor(d.items.map(i => i.value));
      const h = 200, gap = (a.bottom - top - 90 - n * h) / Math.max(1, n - 1), cx = a.x + 110;
      d.items.forEach((item, i) => {
        const k = at(p, i, n, 0.6), y = top + i * (h + gap);
        if (i < n - 1) {
          const y1 = y + h, y2 = y + h + gap, link = ease(p * 5 - (i + 0.6) * 0.9);
          ctx.strokeStyle = T.grid; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx, y1); ctx.lineTo(cx, y2); ctx.stroke();
          if (link > 0) { ctx.strokeStyle = T.accent; ctx.beginPath(); ctx.moveTo(cx, y1); ctx.lineTo(cx, y1 + gap * link); ctx.stroke(); const c = (time * 0.7 + i * 0.3) % 1; if (link > 0.98) { ctx.fillStyle = T.accent; ctx.beginPath(); ctx.arc(cx, y1 + gap * c, 14, 0, TAU); ctx.fill(); } }
        }
        ctx.save(); ctx.globalAlpha = k;
        card(ctx, T, a.x, y, a.w, h, {});
        coins(ctx, cx, y + h * 0.66, Math.min(5, i + 1), T, 0.9);
        label(ctx, item.label, a.x + 210, y + 76, { size: 36, color: T.muted, max: a.w - 240 });
        label(ctx, `${item.sign === 'plus' ? '+' : ''}${money(d, item.value, dec)}`, a.x + 210, y + 156, { size: 74, weight: 800, color: i === n - 1 ? T.accent : T.ink, max: a.w - 240 });
        ctx.restore();
      });
      noteLine(ctx, T, d, a, p, a.bottom + 10);
    }
  };

  TYPES.split = {
    check: d => ['left', 'right'].every(s => d[s] && text(d[s].title, 30) && list(d[s].items, 1, 6) && d[s].items.every(i => text(i.label, 16) && num(i.value))) && d.left.items.length === d.right.items.length && currencyOk(d) && optText(d.leftTag, 20) && optText(d.rightTag, 20),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, gap = 24, w = (a.w - gap) / 2, n = d.left.items.length;
      const dec = decimalsFor([...d.left.items, ...d.right.items].map(i => i.value)), rowH = Math.min(150, (a.bottom - top - 220) / n);
      [['left', a.x, T.secondary], ['right', a.x + w + gap, T.accent]].forEach(([side, x, color]) => {
        const col = d[side];
        card(ctx, T, x, top, w, 120 + rowH * n + 40, {});
        ctx.fillStyle = color; K.roundRect(ctx, x + 24, top + 28, 14, 64, 7); ctx.fill();
        label(ctx, col.title, x + 56, top + 76, { size: 40, weight: 800, color: T.ink, max: w - 80 });
        col.items.forEach((item, i) => {
          const k = at(p, i, n, 0.7), y = top + 120 + i * rowH;
          ctx.save(); ctx.globalAlpha = k;
          ctx.strokeStyle = T.grid; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 24, y); ctx.lineTo(x + w - 24, y); ctx.stroke();
          label(ctx, item.label, x + 28, y + rowH * 0.42, { size: 28, color: T.muted, max: w - 56 });
          label(ctx, money(d, item.value, dec), x + 28, y + rowH * 0.82, { size: 44, weight: 800, color: i === n - 1 ? color : T.ink, max: w - 56 });
          ctx.restore();
        });
      });
      const last = n - 1, diff = d.right.items[last].value - d.left.items[last].value;
      if (p > 0.75) { const e = ease((p - 0.75) * 5), y = top + 120 + rowH * n + 70; ctx.save(); ctx.globalAlpha = e; card(ctx, T, a.x, y, a.w, 100, {}); label(ctx, `${d.right.title} ends ${money(d, Math.abs(diff), decimalsFor([diff]))} ${diff >= 0 ? 'ahead' : 'behind'}`, a.x + a.w / 2, y + 64, { size: 38, weight: 700, color: T.accent, align: 'center', max: a.w - 50 }); ctx.restore(); }
      noteLine(ctx, T, d, a, p, a.bottom + 10);
    }
  };

  /* --------------------------------- timeline, source cards --------------------------------- */
  const yearOf = i => (Number.isFinite(i.year) ? i.year : (String(i.label).match(/\b(-?\d{1,4})\b/) || [])[1] * 1);
  TYPES.timeline = {
    check: d => list(d.items, 2, 6) && d.items.every(i => text(i.label, 70) && optText(i.note, 90) && (i.icon === undefined || ICONS.includes(i.icon)) && (i.year === undefined || num(i.year))) && (d.scale === undefined || ['even', 'proportional'].includes(d.scale)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 30, n = d.items.length;
      const years = d.items.map(yearOf), prop = d.scale === 'proportional' && years.every(Number.isFinite) && new Set(years).size === n;
      const rowH = Math.min(270, (a.bottom - top - 90) / n), ch = rowH - 26, rulerH = rowH * n - 26, rx = a.x + 14, cx0 = a.x + 130;
      // The ruler on the left is true to time; the cards beside it are evenly spaced so each can be read.
      const ry = i => top + (prop ? (rulerH * (years[i] - years[0])) / (years[n - 1] - years[0]) : (rulerH * i) / Math.max(1, n - 1));
      ctx.strokeStyle = T.grid; ctx.lineWidth = 6; ctx.lineCap = 'round';
      if (prop) { ctx.beginPath(); ctx.moveTo(rx, top); ctx.lineTo(rx, top + rulerH * ease(p * 2)); ctx.stroke(); }
      d.items.forEach((item, i) => {
        const k = at(p, i, n, 0.7), cy = top + i * rowH + ch / 2, ty = ry(i);
        ctx.save(); ctx.globalAlpha = k;
        if (prop) {
          ctx.strokeStyle = T.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(rx, ty); ctx.bezierCurveTo(rx + 60, ty, cx0 - 70, cy, cx0, cy); ctx.stroke();
          ctx.fillStyle = T.accent; ctx.beginPath(); ctx.arc(rx, ty, 11, 0, TAU); ctx.fill();
        }
        card(ctx, T, cx0, cy - ch / 2, a.right - cx0, ch, {});
        icon(ctx, item.icon || ICONS[i % ICONS.length], cx0 + 62, cy, 38, T.bgTop, T.accent);
        const tx = cx0 + 128, tw = a.right - tx - 24, head = Number.isFinite(years[i]);
        if (head) label(ctx, String(years[i]), tx, cy - ch / 2 + 58, { size: 46, weight: 800, color: T.accent });
        const t = String(item.label).replace(/^-?\d{1,4}\s*[:\-\u2013]?\s*/, '') || item.label;
        K.paragraph(ctx, t, tx, cy - ch / 2 + (head ? 112 : 70), { size: 36, weight: 600, color: T.ink, max: tw, lines: 2, lineHeight: 1.2 });
        if (item.note) label(ctx, item.note, tx, cy + ch / 2 - 22, { size: 28, color: T.muted, max: tw });
        ctx.restore();
      });
      label(ctx, prop ? 'Left ruler is to scale. Cards are evenly spaced.' : 'Milestones, not to scale.', a.x, top + rowH * n + 30, { size: 26, color: T.muted, alpha: ease(p * 4 - 1) });
    }
  };

  TYPES.source = {
    check: d => list(d.cards, 1, 3) && d.cards.every(c => text(c.title, 60) && text(c.source, 60) && optText(c.note, 140) && ['source', 'evidence', 'claim'].includes(c.kind) && (c.year === undefined || num(c.year))),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, n = d.cards.length, h = Math.min(420, (a.bottom - top - 40) / n - 24);
      d.cards.forEach((c, i) => {
        const k = at(p, i, n, 0.6), y = top + i * (h + 24) + (1 - k) * 30, color = c.kind === 'evidence' ? T.good : c.kind === 'claim' ? T.bad : T.secondary;
        ctx.save(); ctx.globalAlpha = k; card(ctx, T, a.x, y, a.w, h, {});
        ctx.fillStyle = color; K.roundRect(ctx, a.x + 30, y + 30, 150, 46, 23); ctx.fill();
        label(ctx, c.kind.toUpperCase(), a.x + 105, y + 63, { size: 24, weight: 800, color: T.bgBottom, align: 'center' });
        K.paragraph(ctx, c.title, a.x + 30, y + 140, { size: 44, weight: 700, color: T.ink, max: a.w - 60, lines: 3 });
        label(ctx, `${c.source}${Number.isFinite(c.year) ? `, ${c.year}` : ''}`, a.x + 30, y + h - 76, { size: 30, color: T.muted, max: a.w - 60 });
        if (c.note) label(ctx, c.note, a.x + 30, y + h - 30, { size: 28, color: T.muted, max: a.w - 60 });
        ctx.restore();
      });
    }
  };

  /* ----------------------------------- mathematics ----------------------------------- */
  TYPES.equation = {
    check: d => list(d.steps, 2, 5) && d.steps.every(s => K.mathOk(s.math) && optText(s.note, 70)) && (d.check === undefined || (K.mathOk(d.check.math) && optText(d.check.note, 70))),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 30, n = d.steps.length + (d.check ? 1 : 0);
      const rowH = Math.min(300, (a.bottom - top - 40) / n), now = Math.min(n - 1, Math.floor(p * n * 1.1));
      const rows = [...d.steps, ...(d.check ? [{ ...d.check, check: true }] : [])];
      rows.forEach((s, i) => {
        if (i > now) return;
        const y = top + i * rowH, cur = i === now, k = ease((p * n * 1.1 - i) * 3);
        ctx.save(); ctx.globalAlpha = cur ? k : 0.8;
        card(ctx, T, a.x, y, a.w, rowH - 24, { fill: cur ? T.surface : 'transparent', border: cur ? (s.check ? T.good : T.accent) : null });
        math(ctx, s.math, a.x + a.w / 2, y + (rowH - 24) * (s.note ? 0.55 : 0.64), { size: 84, color: cur ? (s.check ? T.good : T.ink) : T.ink, align: 'center', max: a.w - 80 });
        if (s.note) label(ctx, s.note, a.x + a.w / 2, y + rowH - 66, { size: 32, color: T.muted, align: 'center', max: a.w - 80 });
        if (s.check) label(ctx, 'CHECK', a.x + 34, y + 54, { size: 24, weight: 800, color: T.good });
        ctx.restore();
      });
    }
  };

  /** Allowlisted functions only: the curve is computed here from parameters, never from model-written code. */
  const FUNCS = {
    quadratic: { n: 3, f: (q, x) => q[0] * x * x + q[1] * x + q[2], tex: q => `y = ${q[0] === 1 ? '' : q[0]}x^{2} ${q[1] < 0 ? '-' : '+'} ${Math.abs(q[1])}x ${q[2] < 0 ? '-' : '+'} ${Math.abs(q[2])}` },
    linear: { n: 2, f: (q, x) => q[0] * x + q[1], tex: q => `y = ${q[0]}x ${q[1] < 0 ? '-' : '+'} ${Math.abs(q[1])}` },
    exp: { n: 2, f: (q, x) => q[0] * Math.pow(q[1], x), tex: q => `y = ${q[0]} \\cdot ${q[1]}^{x}` }
  };
  TYPES.plot = {
    check: d => FUNCS[d.fn] && Array.isArray(d.params) && d.params.length === FUNCS[d.fn].n && d.params.every(num) && list(d.range, 2, 2) && d.range.every(num) && d.range[0] < d.range[1] && d.range[1] - d.range[0] <= 40
      && (d.points === undefined || (list(d.points, 0, 4) && d.points.every(pt => num(pt.x) && text(pt.label, 18)))) && optText(d.title, 60),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, F = FUNCS[d.fn], f = x => F.f(d.params, x);
      const box = { x: a.x, y: top + 40, w: a.w, h: Math.min(a.w, a.bottom - top - 260) }, [x0, x1] = d.range;
      const ys = Array.from({ length: 80 }, (_, i) => f(x0 + (x1 - x0) * i / 79)), y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys) || 1;
      const pad = (y1 - y0) * 0.08, lo = y0 - pad, hi = y1 + pad, sx = x => box.x + (x - x0) / (x1 - x0) * box.w, sy = y => box.y + box.h - (y - lo) / (hi - lo) * box.h;
      card(ctx, T, box.x - 12, box.y - 12, box.w + 24, box.h + 24, {});
      ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
      ctx.strokeStyle = T.grid; ctx.lineWidth = 2;
      for (let x = Math.ceil(x0); x <= x1; x++) { ctx.beginPath(); ctx.moveTo(sx(x), box.y); ctx.lineTo(sx(x), box.y + box.h); ctx.stroke(); }
      const stepY = niceScale(hi - lo, 6).step;
      for (let y = Math.ceil(lo / stepY) * stepY; y <= hi; y += stepY) { ctx.beginPath(); ctx.moveTo(box.x, sy(y)); ctx.lineTo(box.x + box.w, sy(y)); ctx.stroke(); }
      ctx.strokeStyle = T.muted; ctx.lineWidth = 4;
      if (lo <= 0 && hi >= 0) { ctx.beginPath(); ctx.moveTo(box.x, sy(0)); ctx.lineTo(box.x + box.w, sy(0)); ctx.stroke(); }
      if (x0 <= 0 && x1 >= 0) { ctx.beginPath(); ctx.moveTo(sx(0), box.y); ctx.lineTo(sx(0), box.y + box.h); ctx.stroke(); }
      ctx.beginPath(); const reach = ease(p * 1.6);
      for (let i = 0; i <= 160 * reach; i++) { const x = x0 + (x1 - x0) * i / 160; i ? ctx.lineTo(sx(x), sy(f(x))) : ctx.moveTo(sx(x), sy(f(x))); }
      ctx.lineWidth = 8; ctx.strokeStyle = T.accent; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
      for (let x = Math.ceil(x0); x <= x1; x += Math.max(1, Math.round((x1 - x0) / 8))) label(ctx, String(x), sx(x), box.y + box.h + 46, { size: 26, color: T.muted, align: 'center' });
      (d.points || []).forEach((pt, i) => { const k = ease(p * 4 - 2 - i * 0.2); if (k <= 0) return; ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = T.good; ctx.beginPath(); ctx.arc(sx(pt.x), sy(f(pt.x)), 15, 0, TAU); ctx.fill(); label(ctx, pt.label, sx(pt.x), sy(f(pt.x)) - 30, { size: 30, weight: 700, color: T.ink, align: 'center' }); ctx.restore(); });
      math(ctx, F.tex(d.params), a.x + a.w / 2, box.y + box.h + 130, { size: 60, color: T.ink, align: 'center', max: a.w });
    }
  };

  /* ----------------------------------- computer science ----------------------------------- */
  TYPES.code = {
    check: d => list(d.lines, 2, 14) && d.lines.every(l => typeof l === 'string' && l.length <= 56) && list(d.trace, 1, 8) && d.trace.every(s => Number.isInteger(s.line) && s.line >= 0 && s.line < d.lines.length && optText(s.note, 80) && s.vars && Object.keys(s.vars).length <= 5 && Object.entries(s.vars).every(([k, v]) => /^[A-Za-z_]\w{0,12}$/.test(k) && (num(v) || (typeof v === 'string' && v.length <= 14)))),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, n = d.trace.length, now = Math.min(n - 1, Math.floor(p * n * 1.05)), step = d.trace[now];
      const lh = Math.min(64, 560 / d.lines.length), ch = lh * d.lines.length + 50;
      card(ctx, T, a.x, top, a.w, ch, { fill: T.mode === 'light' ? '#eef2f7' : '#0b1626' });
      d.lines.forEach((l, i) => {
        const y = top + 25 + i * lh;
        if (i === step.line) { ctx.fillStyle = 'rgba(245,185,66,0.22)'; ctx.fillRect(a.x + 8, y, a.w - 16, lh); ctx.fillStyle = T.accent; ctx.fillRect(a.x + 8, y, 8, lh); }
        label(ctx, String(i + 1), a.x + 56, y + lh * 0.7, { size: lh * 0.5, color: T.muted, align: 'right', font: K.MONO });
        label(ctx, l, a.x + 84, y + lh * 0.7, { size: lh * 0.56, color: i === step.line ? T.ink : T.muted, font: K.MONO, weight: i === step.line ? 700 : 500, max: a.w - 110 });
      });
      const vy = top + ch + 30, vars = Object.entries(step.vars), vw = (a.w - 20 * (vars.length - 1)) / Math.max(1, vars.length);
      vars.forEach(([k, v], i) => { const x = a.x + i * (vw + 20); card(ctx, T, x, vy, vw, 160, {}); label(ctx, k, x + 22, vy + 52, { size: 30, color: T.muted, font: K.MONO, max: vw - 40 }); label(ctx, String(v), x + 22, vy + 130, { size: 64, weight: 800, color: T.accent, font: K.MONO, max: vw - 40 }); });
      if (step.note) K.paragraph(ctx, step.note, a.x, vy + 230, { size: 36, color: T.ink, max: a.w, lines: 3 });
    }
  };

  TYPES.array = {
    check: d => list(d.array, 3, 16) && d.array.every(num) && num(d.target) && list(d.steps, 1, 6) && d.steps.every(s => [s.lo, s.hi, s.mid].every(v => Number.isInteger(v) && v >= -1 && v <= d.array.length) && optText(s.note, 80)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 40, n = d.array.length, now = Math.min(d.steps.length - 1, Math.floor(p * d.steps.length * 1.05)), s = d.steps[now];
      const cols = n > 8 ? 8 : n, rows = Math.ceil(n / cols), cw = Math.min(110, (a.w - 12 * (cols - 1)) / cols);
      const x0 = a.x + (a.w - (cw * cols + 12 * (cols - 1))) / 2;
      label(ctx, `target = ${d.target}`, a.x + a.w / 2, top + 30, { size: 56, weight: 800, color: T.accent, align: 'center', font: K.MONO });
      d.array.forEach((v, i) => {
        const r = Math.floor(i / cols), c = i % cols, x = x0 + c * (cw + 12), y = top + 90 + r * (cw + 70), out = i < s.lo || i > s.hi, mid = i === s.mid;
        ctx.save(); ctx.globalAlpha = out ? 0.28 : 1;
        card(ctx, T, x, y, cw, cw, { fill: mid ? T.accent : T.surface });
        label(ctx, String(v), x + cw / 2, y + cw * 0.64, { size: cw * 0.42, weight: 800, color: mid ? T.bgBottom : T.ink, align: 'center', font: K.MONO, max: cw - 12 });
        ctx.restore();
        label(ctx, String(i), x + cw / 2, y + cw + 34, { size: 24, color: T.muted, align: 'center', font: K.MONO });
        if (mid) label(ctx, 'mid', x + cw / 2, y - 14, { size: 28, weight: 700, color: T.accent, align: 'center' });
        if (i === s.lo && !out) label(ctx, 'lo', x + cw / 2, y + cw + 66, { size: 26, color: T.secondary, align: 'center', weight: 700 });
        if (i === s.hi && !out) label(ctx, 'hi', x + cw / 2, y + cw + 66, { size: 26, color: T.secondary, align: 'center', weight: 700 });
      });
      if (s.note) K.paragraph(ctx, s.note, a.x, top + 90 + rows * (cw + 70) + 60, { size: 38, color: T.ink, max: a.w, lines: 3 });
    }
  };

  const LAYER = { client: 0, gateway: 1, service: 2, queue: 2, cache: 3, database: 3 };
  TYPES.network = {
    check: d => list(d.nodes, 2, 8) && d.nodes.every(n => /^[a-z]\w{0,9}$/.test(n.id) && text(n.label, 20) && n.kind in LAYER) && new Set(d.nodes.map(n => n.id)).size === d.nodes.length
      && list(d.edges, 1, 12) && d.edges.every(e => d.nodes.some(n => n.id === e.from) && d.nodes.some(n => n.id === e.to)) && list(d.packets, 0, 4) && d.packets.every(pk => text(pk.label, 18) && list(pk.path, 2, 6) && pk.path.every(id => d.nodes.some(n => n.id === id))),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 60, layers = [...new Set(d.nodes.map(n => LAYER[n.kind]))].sort(), pos = {};
      const lh = Math.min(300, (a.bottom - top - 120) / Math.max(1, layers.length - 1 || 1));
      layers.forEach((L, li) => { const row = d.nodes.filter(n => LAYER[n.kind] === L); row.forEach((n, i) => { pos[n.id] = { x: a.x + a.w * (i + 1) / (row.length + 1), y: top + 80 + li * lh }; }); });
      ctx.lineWidth = 5; ctx.strokeStyle = T.grid;
      d.edges.forEach(e => { ctx.beginPath(); ctx.moveTo(pos[e.from].x, pos[e.from].y); ctx.lineTo(pos[e.to].x, pos[e.to].y); ctx.stroke(); });
      d.nodes.forEach((n, i) => {
        const k = at(p, i, d.nodes.length, 0.4), P = pos[n.id], w = 230, h = 120;
        ctx.save(); ctx.globalAlpha = k; card(ctx, T, P.x - w / 2, P.y - h / 2, w, h, {});
        label(ctx, n.label, P.x, P.y + 12, { size: 34, weight: 700, color: T.ink, align: 'center', max: w - 24 });
        label(ctx, n.kind, P.x, P.y - h / 2 - 12, { size: 22, color: T.muted, align: 'center' });
        ctx.restore();
      });
      d.packets.forEach((pk, pi) => {
        const t = ((p * 2.2 + pi * 0.25) % 1) * (pk.path.length - 1), i = Math.min(pk.path.length - 2, Math.floor(t)), f = t - i;
        const A = pos[pk.path[i]], B = pos[pk.path[i + 1]], x = lerp(A.x, B.x, ease(f)), y = lerp(A.y, B.y, ease(f));
        ctx.fillStyle = [T.accent, T.good, T.secondary, T.bad][pi]; ctx.beginPath(); ctx.arc(x, y, 20, 0, TAU); ctx.fill();
        label(ctx, pk.label, x + 30, y + 10, { size: 28, weight: 700, color: T.ink });
      });
    }
  };

  TYPES.title = {
    check: d => list(d.lines, 1, 4) && d.lines.every(l => text(l, 40)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), n = d.lines.length;
      d.lines.forEach((l, i) => {
        const k = ease(p * 4 - i * 0.7), size = i === 0 ? 124 : 96;
        label(ctx, l, a.x, H * 0.36 + i * 150 + (1 - k) * 60, { size, weight: 900, color: i === n - 1 ? T.accent : T.ink, alpha: k, max: a.w, font: T.serifTitles ? K.SERIF : K.FONT });
      });
      ctx.fillStyle = T.accent; K.roundRect(ctx, a.x, H * 0.36 - 150, 160 * ease(p * 3), 12, 6); ctx.fill();
      if (d.subtitle) label(ctx, d.subtitle, a.x, H * 0.36 + n * 150 + 20, { size: 40, color: T.muted, alpha: ease(p * 4 - 2), max: a.w });
    }
  };

  const NAMES = Object.keys(TYPES);
  root.StudioToonCharts = { TYPES, NAMES, ICONS, FUNCS };
  if (root.StudioToonOverlays?.register) root.StudioToonOverlays.register(root.StudioToonCharts);
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudioToonCharts;
})(globalThis);
