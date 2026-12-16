/**
 * Explanation graphics drawn over the picture (flow, cycle and comparison
 * diagrams) and cut-outs of single objects for characters to pick up.
 * Everything depends only on its arguments, so frames are repeatable.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const TYPES = ['flow', 'cycle', 'compare', 'growth', 'counter', 'line', 'donut', 'timeline', 'equation'];
  const ADDED = ['counter', 'line', 'donut', 'timeline', 'equation'];
  const DATA = ['growth', 'counter', 'line', 'donut', 'timeline', 'equation'];
  const SLICE = ['#f2b327', '#5bc0eb', '#9bc53d', '#fa7921', '#e55934', '#c3b1e1'];
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => { const k = clamp(v); return k * k * (3 - 2 * k); };

  /**
   * Removes the plain background around an object, working in from the edges.
   * If that would leave almost everything or nothing, returns a round crop.
   */
  function cutout(image) {
    const scale = Math.min(1, 384 / Math.max(image.width, image.height));
    const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height);
    const data = pixels.data;
    const corner = [data[0], data[1], data[2]];
    const plain = at => Math.abs(data[at] - corner[0]) + Math.abs(data[at + 1] - corner[1]) + Math.abs(data[at + 2] - corner[2]) < 48;
    const seen = new Uint8Array(width * height);
    const queue = [];
    const visit = i => { if (!seen[i] && plain(i * 4)) { seen[i] = 1; queue.push(i); } };
    for (let x = 0; x < width; x++) { visit(x); visit((height - 1) * width + x); }
    for (let y = 0; y < height; y++) { visit(y * width); visit(y * width + width - 1); }
    while (queue.length) {
      const i = queue.pop(), x = i % width;
      if (x > 0) visit(i - 1);
      if (x < width - 1) visit(i + 1);
      if (i >= width) visit(i - width);
      if (i < width * (height - 1)) visit(i + width);
    }
    let left = width, top = height, right = 0, bottom = 0, kept = 0;
    for (let i = 0; i < seen.length; i++) {
      if (seen[i]) { data[i * 4 + 3] = 0; continue; }
      const x = i % width, y = (i - x) / width;
      kept++;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    const out = document.createElement('canvas');
    const share = kept / seen.length;
    if (share < 0.03 || share > 0.92) {
      out.width = out.height = Math.min(width, height);
      const round = out.getContext('2d');
      round.beginPath();
      round.arc(out.width / 2, out.height / 2, out.width / 2, 0, TAU);
      round.clip();
      round.drawImage(canvas, (out.width - width) / 2, (out.height - height) / 2);
      return out;
    }
    ctx.putImageData(pixels, 0, 0);
    out.width = right - left + 1;
    out.height = bottom - top + 1;
    out.getContext('2d').drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  function text(ctx, value, x, y, size, maxWidth, color = '#ffffff') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    do { ctx.font = `900 ${size}px "Arial Black", "Arial", sans-serif`; size -= 3; }
    while (ctx.measureText(value).width > maxWidth && size > 24);
    ctx.lineWidth = size * 0.22;
    ctx.strokeStyle = '#120c14';
    ctx.strokeText(value, x, y);
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
    ctx.restore();
  }

  /** One step: its picture in a circle, or its number if there is no picture. */
  function node(ctx, x, y, radius, picture, number, appear) {
    if (appear <= 0) return;
    const r = radius * (0.6 + 0.4 * ease(appear));
    ctx.save();
    ctx.globalAlpha = ease(appear);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = '#fff6e0';
    ctx.fill();
    ctx.clip();
    if (picture) {
      const fit = Math.max(r * 2 / picture.width, r * 2 / picture.height);
      ctx.drawImage(picture, x - picture.width * fit / 2, y - picture.height * fit / 2, picture.width * fit, picture.height * fit);
    } else {
      text(ctx, String(number), x, y, Math.round(r), r * 1.6, '#f2b327');
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = ease(appear);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#f2b327';
    ctx.stroke();
    ctx.restore();
  }

  /** An arrow along a curve, drawn as far as "reach", with a dot travelling it. */
  function arrow(ctx, from, bend, to, reach, travel) {
    if (reach <= 0) return;
    const at = k => ({
      x: (1 - k) * (1 - k) * from.x + 2 * (1 - k) * k * bend.x + k * k * to.x,
      y: (1 - k) * (1 - k) * from.y + 2 * (1 - k) * k * bend.y + k * k * to.y
    });
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    const end = ease(reach);
    for (let i = 1; i <= 24; i++) { const p = at(end * i / 24); ctx.lineTo(p.x, p.y); }
    ctx.stroke();
    if (end > 0.95) {
      const tip = at(1), back = at(0.9);
      const angle = Math.atan2(tip.y - back.y, tip.x - back.x);
      ctx.beginPath();
      ctx.moveTo(tip.x - 34 * Math.cos(angle - 0.6), tip.y - 34 * Math.sin(angle - 0.6));
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(tip.x - 34 * Math.cos(angle + 0.6), tip.y - 34 * Math.sin(angle + 0.6));
      ctx.stroke();
      const dot = at(travel % 1);
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, 22, 0, TAU);
      ctx.fillStyle = '#f2b327';
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Money over time as pairs of bars. items: [{ label, value, plain }], where
   * value is with compounding and plain is without it.
   */
  function growth(ctx, items, progress, width, height, names) {
    const most = Math.max(...items.map(item => item.value));
    const base = height * 0.72, tall = height * 0.46, slot = width * 0.88 / items.length;
    const bar = slot * 0.36;
    // Cents are part of a figure: 1,610.51 must not appear as 1,611.
    const number = value => value.toLocaleString('en-US', {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2
    });
    items.forEach((item, i) => {
      const grown = ease((progress - i * 0.55 / items.length) * 4 + (i ? 0 : 0.5));
      const x = width * 0.06 + slot * (i + 0.5);
      for (const [value, offset, color] of [[item.plain, -bar / 2 - 4, '#8f93a8'], [item.value, bar / 2 + 4, '#f2b327']]) {
        if (!Number.isFinite(value) || grown <= 0) continue;
        const high = Math.max(10, tall * value / most * grown);
        ctx.fillStyle = color;
        ctx.fillRect(x + offset - bar / 2, base - high, bar, high);
        if (grown <= 0.9) continue;
        let at = base - high - (color === '#f2b327' ? 44 : 22);
        // The two numbers of a pair are wider than their bars, so they are never level.
        if (color === '#f2b327' && Number.isFinite(item.plain)) at = Math.min(at, base - Math.max(10, tall * item.plain / most * grown) - 72);
        text(ctx, number(value), x + offset, at, 44, bar * 1.7, color);
      }
      text(ctx, item.label, x, base + 56, 46, slot * 0.95);
    });
    // The two-colour key is only true when there is a second bar to compare.
    if (items.some(item => Number.isFinite(item.plain))) {
      text(ctx, names?.[0] || 'with compounding', width / 2, height * 0.8, 52, width * 0.9, '#f2b327');
      text(ctx, names?.[1] || 'without compounding', width / 2, height * 0.84, 52, width * 0.9, '#b9bdd0');
    }
  }


  const figure = value => value.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2
  });

  /** Big numbers that count up to their value, one row per figure. */
  function counter(ctx, items, progress, width, height) {
    const row = height * 0.62 / items.length;
    items.forEach((item, i) => {
      const k = ease((progress - i * 0.5 / items.length) * 3);
      if (k <= 0) return;
      const y = height * 0.2 + row * (i + 0.5);
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 2);
      text(ctx, item.label, width / 2, y - row * 0.28, 50, width * 0.9, '#ffffff');
      text(ctx, figure(k >= 1 ? item.value : Math.round(item.value * k * 100) / 100), width / 2, y + row * 0.16, 104, width * 0.9, '#f2b327');
      ctx.restore();
    });
  }

  /** A line through the values, drawn left to right with a dot on each point. */
  function line(ctx, items, progress, width, height) {
    const left = width * 0.16, right = width * 0.78, base = height * 0.7, tall = height * 0.42;
    const top = Math.max(...items.map(item => item.value)), n = items.length;
    const point = i => ({ x: left + (right - left) * (n === 1 ? 0.5 : i / (n - 1)), y: base - tall * items[i].value / top });
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(left, base); ctx.lineTo(right, base); ctx.stroke();
    const reach = ease(progress * 1.4) * (n - 1);
    ctx.strokeStyle = '#f2b327';
    ctx.lineWidth = 14;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p = point(i);
      if (i > reach + 1) break;
      if (i === 0) ctx.moveTo(p.x, p.y);
      else if (i <= reach) ctx.lineTo(p.x, p.y);
      else { const q = point(i - 1), f = reach - (i - 1); ctx.lineTo(q.x + (p.x - q.x) * f, q.y + (p.y - q.y) * f); }
    }
    ctx.stroke();
    ctx.restore();
    items.forEach((it, i) => {
      if (i > reach) return;
      const p = point(i);
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, TAU); ctx.fill();
      ctx.restore();
      text(ctx, figure(it.value), p.x, p.y - 56, 44, (right - left) / n * 1.4, '#f2b327');
      text(ctx, it.label, p.x, base + 56, 40, (right - left) / n * 1.4);
    });
  }

  /** Shares of a whole as a ring that sweeps round, with the shares written beside it. */
  function donut(ctx, items, progress, width, height) {
    const total = items.reduce((sum, it) => sum + it.value, 0);
    const cx = width / 2, cy = height * 0.4, outer = width * 0.3, inner = outer * 0.58;
    let from = -Math.PI / 2;
    const sweep = ease(progress * 1.6) * TAU;
    items.forEach((it, i) => {
      const span = TAU * it.value / total;
      const drawn = Math.max(0, Math.min(span, sweep - (from + Math.PI / 2)));
      if (drawn > 0) {
        ctx.save();
        ctx.fillStyle = SLICE[i % SLICE.length];
        ctx.beginPath();
        ctx.arc(cx, cy, outer, from, from + drawn);
        ctx.arc(cx, cy, inner, from + drawn, from, true);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      from += span;
    });
    const rows = items.length, step = height * 0.3 / rows;
    items.forEach((it, i) => {
      if (sweep < TAU * (i + 1) / rows * 0.5) return;
      const y = height * 0.66 + step * (i + 0.5);
      ctx.save();
      ctx.fillStyle = SLICE[i % SLICE.length];
      ctx.fillRect(width * 0.1, y - 22, 44, 44);
      ctx.restore();
      text(ctx, `${it.label}: ${figure(Math.round(it.value / total * 1000) / 10)}%`, width * 0.58, y, 52, width * 0.78);
    });
  }

  /** Events along a vertical line, each appearing in turn. The date is part of the label. */
  function timeline(ctx, items, progress, width, height) {
    const x = width * 0.2, top = height * 0.2, bottom = height * 0.82, n = items.length;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top + (bottom - top) * ease(progress * 1.5)); ctx.stroke();
    ctx.restore();
    items.forEach((it, i) => {
      const k = ease((progress - i * 0.6 / n) * 5 + 0.3);
      if (k <= 0) return;
      const y = top + (bottom - top) * (n === 1 ? 0.5 : i / (n - 1));
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = '#f2b327';
      ctx.beginPath(); ctx.arc(x, y, 24, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = k;
      text(ctx, it.label, width * 0.6, y, 54, width * 0.66);
      ctx.restore();
    });
  }

  /** Written steps, one under another; the newest is bright, earlier ones are dimmer. */
  function equation(ctx, items, progress, width, height) {
    const n = items.length, row = height * 0.6 / n;
    const now = Math.min(n - 1, Math.floor(progress * n * 1.15));
    items.forEach((it, i) => {
      if (i > now) return;
      ctx.save();
      ctx.globalAlpha = i === now ? 1 : 0.6;
      text(ctx, it.label, width / 2, height * 0.22 + row * (i + 0.5), 78, width * 0.9, i === now ? '#ffe36e' : '#ffffff');
      ctx.restore();
    });
  }

  /**
   * diagram: { type, title, items: [{ label }] }, 2 to 4 items. pictures: one per
   * item or null. progress: 0 to 1 through the line. time: seconds.
   */
  let kit = null;
  /** The designed explainer types (charts.js). Legacy flow, cycle and compare stay here; growth stays legacy unless a design is given. */
  const register = charts => {
    kit = { TYPES: { ...(kit?.TYPES || {}), ...charts.TYPES } };
    for (const name of charts.NAMES) if (!TYPES.includes(name)) TYPES.push(name);
  };
  const designed = diagram => Boolean(kit?.TYPES[diagram.type]) && (!['growth', 'flow', 'cycle', 'compare'].includes(diagram.type) || Boolean(diagram.design));

  function draw(ctx, diagram, pictures, progress, time, width, height) {
    if (designed(diagram)) {
      const K = root.StudioToonKit, T = K.tokens(diagram.design);
      K.setLanguage(diagram.lang);
      ctx.save();
      // In a template film the painted scene stays visible under the chart.
      if (diagram.backdrop) ctx.globalAlpha = 0.84;
      K.background(ctx, T, width, height);
      ctx.globalAlpha = 1;
      kit.TYPES[diagram.type].draw(ctx, diagram, T, Math.max(0, Math.min(1, progress)), time, width, height);
      ctx.restore();
      return;
    }
    // A growth chart has room for a starting value and five periods.
    const items = diagram.items.slice(0, DATA.includes(diagram.type) ? 6 : 4);
    const n = items.length;
    ctx.fillStyle = 'rgba(14,10,28,0.68)';
    ctx.fillRect(0, 0, width, height);
    if (diagram.title) text(ctx, diagram.title, width / 2, height * 0.1, 76, width * 0.9, '#ffe36e');
    // Steps arrive one after another during the first two thirds of the line.
    const appear = i => (progress - i * 0.6 / n) * 6 + (i ? 0 : 0.6);
    const travel = time * 0.8;

    if (diagram.type === 'growth') {
      growth(ctx, items, progress, width, height, diagram.names);
    } else if (diagram.type === 'counter') {
      counter(ctx, items, progress, width, height);
    } else if (diagram.type === 'line') {
      line(ctx, items, progress, width, height);
    } else if (diagram.type === 'donut') {
      donut(ctx, items, progress, width, height);
    } else if (diagram.type === 'timeline') {
      timeline(ctx, items, progress, width, height);
    } else if (diagram.type === 'equation') {
      equation(ctx, items, progress, width, height);
    } else if (diagram.type === 'flow') {
      const spots = items.map((item, i) => ({ x: width * 0.3, y: height * (n === 1 ? 0.5 : 0.22 + 0.58 * i / (n - 1)) }));
      const radius = n > 3 ? 120 : 150;
      spots.slice(1).forEach((to, i) => {
        const from = { x: spots[i].x, y: spots[i].y + radius + 14 };
        const end = { x: to.x, y: to.y - radius - 14 };
        arrow(ctx, from, { x: from.x, y: (from.y + end.y) / 2 }, end, appear(i + 1), travel);
      });
      spots.forEach((p, i) => {
        node(ctx, p.x, p.y, radius, pictures[i], i + 1, appear(i));
        if (appear(i) > 0.5) text(ctx, items[i].label, width * 0.71, p.y, 96, width * 0.5);
      });
    } else if (diagram.type === 'cycle') {
      const centre = { x: width / 2, y: height * 0.5 }, ring = width * 0.31;
      const angle = i => -Math.PI / 2 + TAU * i / n;
      const spot = i => ({ x: centre.x + ring * Math.cos(angle(i)), y: centre.y + ring * 1.35 * Math.sin(angle(i)) });
      const radius = n > 3 ? 118 : 140;
      items.forEach((item, i) => {
        const a = spot(i), b = spot(i + 1);
        const towards = (p, q, d) => {
          const length = Math.hypot(q.x - p.x, q.y - p.y);
          return { x: p.x + (q.x - p.x) * d / length, y: p.y + (q.y - p.y) * d / length };
        };
        const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const bend = { x: middle.x + (middle.x - centre.x) * 0.45, y: middle.y + (middle.y - centre.y) * 0.45 };
        arrow(ctx, towards(a, bend, radius + 16), bend, towards(b, bend, radius + 16), appear(i + 1), travel);
      });
      items.forEach((item, i) => {
        const p = spot(i);
        node(ctx, p.x, p.y, radius, pictures[i], i + 1, appear(i));
        if (appear(i) > 0.5) text(ctx, item.label, p.x, p.y + radius + 60, 78, width * 0.4);
      });
    } else {
      items.forEach((item, i) => {
        const x = width * (i % 2 ? 0.74 : 0.26);
        const y = height * (n > 2 ? (i < 2 ? 0.33 : 0.66) : 0.46);
        node(ctx, x, y, n > 2 ? 170 : 215, pictures[i], i + 1, appear(i));
        if (appear(i) > 0.5) text(ctx, item.label, x, y + (n > 2 ? 230 : 280), 62, width * 0.44);
      });
      if (n === 2 && progress > 0.3) text(ctx, 'VS', width / 2, height * 0.46, 88, width * 0.1, '#ffe36e');
    }
  }

  /** True when a line's diagram has what is needed to draw it. */
  const usable = diagram => (diagram && designed(diagram) ? Boolean(kit.TYPES[diagram.type].check(diagram)) : legacyUsable(diagram));
  const legacyUsable = diagram => Boolean(diagram && TYPES.includes(diagram.type) && Array.isArray(diagram.items)
    && diagram.items.length >= 2 && diagram.items.every(item => item && typeof item.label === 'string' && item.label
      && (!['growth', 'donut'].includes(diagram.type) || item.value > 0)
      && (!['counter', 'line'].includes(diagram.type) || (Number.isFinite(item.value) && item.value >= 0))
      && (diagram.type !== 'line' || diagram.items.some(entry => entry.value > 0))
      && (!ADDED.includes(diagram.type) || item.label.length <= 80))
    && (!ADDED.includes(diagram.type) || diagram.items.length <= 6));

  root.StudioToonOverlays = { TYPES, cutout, draw, usable, register };
})(globalThis);
