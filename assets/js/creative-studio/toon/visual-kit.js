/**
 * Shared drawing helpers for the explainer primitives: design tokens (validated, so a bundle
 * cannot inject anything but colours and bounded numbers), text without heavy outlines, cards,
 * number formatting and a small mathematical typesetter. Pure functions of their arguments, so
 * preview and export draw the same frame.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const ease = v => { const k = clamp(v); return k * k * (3 - 2 * k); };
  const lerp = (a, b, k) => a + (b - a) * k;

  const FONT = '"Segoe UI", "Helvetica Neue", Roboto, Arial, sans-serif';
  const SERIF = '"Cambria Math", "STIX Two Math", "Times New Roman", Georgia, serif';
  const MONO = 'Consolas, "SF Mono", Menlo, "Courier New", monospace';

  /** What a design may set. Anything else, or any out-of-range value, falls back to the default. */
  const DEFAULT = {
    mode: 'dark', bgTop: '#0f1c2e', bgBottom: '#0a1220', surface: '#17283f', ink: '#f4f7fb', muted: '#9fb0c6',
    primary: '#4cc9a7', secondary: '#7aa2ff', accent: '#f5b942', good: '#3ccf91', bad: '#ff6b6b', grid: 'rgba(255,255,255,0.12)',
    radius: 28, titleSize: 76, serifTitles: false
  };
  const COLOUR = /^#[0-9a-fA-F]{6}$/;

  function tokens(design) {
    const out = { ...DEFAULT };
    if (design && typeof design === 'object') {
      for (const key of ['bgTop', 'bgBottom', 'surface', 'ink', 'muted', 'primary', 'secondary', 'accent', 'good', 'bad']) {
        if (typeof design[key] === 'string' && COLOUR.test(design[key])) out[key] = design[key];
      }
      if (design.mode === 'light' || design.mode === 'dark') out.mode = design.mode;
      if (Number.isFinite(design.radius)) out.radius = clamp(design.radius, 0, 60);
      if (Number.isFinite(design.titleSize)) out.titleSize = clamp(design.titleSize, 52, 96);
      out.serifTitles = design.serifTitles === true;
    }
    out.grid = out.mode === 'light' ? 'rgba(20,30,50,0.14)' : 'rgba(255,255,255,0.12)';
    return out;
  }

  /** Content area of a 1080 x 1920 frame: clear of the caption band at the bottom and the phone UI at the top. */
  const area = (W, H) => ({ x: W * 0.075, y: H * 0.085, w: W * 0.85, h: H * 0.72, right: W * 0.925, bottom: H * 0.805 });

  function background(ctx, T, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, T.bgTop);
    g.addColorStop(1, T.bgBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /** Text that shrinks to fit. No stroke: contrast comes from the palette. */
  function label(ctx, value, x, y, o = {}) {
    const { size = 40, weight = 600, color = '#fff', align = 'left', max = 1e9, font = FONT, baseline = 'alphabetic', alpha = 1, italic = false } = o;
    let s = size;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillStyle = color;
    do { ctx.font = `${italic ? 'italic ' : ''}${weight} ${s}px ${font}`; s -= 2; } while (ctx.measureText(value).width > max && s > 18);
    ctx.fillText(value, x, y);
    const width = ctx.measureText(value).width;
    ctx.restore();
    return width;
  }

  /** Words wrapped to a width; returns the lines it drew. */
  function paragraph(ctx, value, x, y, o = {}) {
    const { size = 36, lineHeight = 1.3, max = 600, weight = 500, color = '#fff', align = 'left', alpha = 1, lines = 4 } = o;
    ctx.save();
    ctx.font = `${weight} ${size}px ${FONT}`;
    const rows = [];
    let row = '';
    for (const word of String(value).split(/\s+/)) {
      const test = row ? `${row} ${word}` : word;
      if (ctx.measureText(test).width > max && row) { rows.push(row); row = word; } else row = test;
    }
    if (row) rows.push(row);
    ctx.restore();
    rows.slice(0, lines).forEach((r, i) => label(ctx, r, x, y + i * size * lineHeight, { size, weight, color, align, alpha, max: max * 1.02 }));
    return Math.min(rows.length, lines);
  }

  function roundRect(ctx, x, y, w, h, r) {
    const k = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + k, y);
    ctx.arcTo(x + w, y, x + w, y + h, k);
    ctx.arcTo(x + w, y + h, x, y + h, k);
    ctx.arcTo(x, y + h, x, y, k);
    ctx.arcTo(x, y, x + w, y, k);
    ctx.closePath();
  }

  function card(ctx, T, x, y, w, h, o = {}) {
    const { fill = T.surface, alpha = 1, border = null } = o;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.shadowColor = T.mode === 'light' ? 'rgba(20,30,50,0.16)' : 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    roundRect(ctx, x, y, w, h, T.radius);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    if (border) { ctx.lineWidth = 3; ctx.strokeStyle = border; ctx.stroke(); }
    ctx.restore();
  }

  /** Heading block at the top left: a short accent bar, the title, an optional subtitle. */
  function heading(ctx, T, d, p, W, H) {
    const a = area(W, H);
    const k = ease(p * 8);
    if (d.title) {
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = T.accent;
      roundRect(ctx, a.x, a.y, 84 * k + 4, 10, 5);
      ctx.fill();
      ctx.restore();
      label(ctx, d.title, a.x, a.y + 86, { size: T.titleSize, weight: 800, color: T.ink, max: a.w, alpha: k, font: T.serifTitles ? SERIF : FONT });
    }
    if (d.subtitle) label(ctx, d.subtitle, a.x, a.y + 144, { size: 36, weight: 500, color: T.muted, max: a.w, alpha: ease(p * 6 - 0.3) });
    return a.y + (d.subtitle ? 190 : d.title ? 140 : 0);
  }

  /** Same decimals for every number of a set, so a column never mixes 1,611 and 1,610.51. */
  function decimalsFor(values) { return values.some(v => Math.abs(v - Math.round(v)) > 1e-9) ? 2 : 0; }
  const CURRENCY = { USD: '$', EUR: '€', GBP: '£', DKK: 'kr ', JPY: '¥' };
  // The language of the figures on screen: set per drawing from the diagram, so a frame depends only on its data.
  const LOCALES = { en: 'en-US', es: 'es-ES', da: 'da-DK' };
  let locale = 'en-US';
  const setLanguage = lang => { locale = LOCALES[lang] || 'en-US'; };
  function number(value, decimals = 0, o = {}) {
    const { currency = '', suffix = '', locale: own = locale } = o;
    const symbol = CURRENCY[currency] || '';
    const body = Math.abs(value).toLocaleString(own, { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: true });
    const sign = value < 0 ? '-' : '';
    // Spanish and Danish put the symbol after the figure, with a space.
    if (!own.startsWith('en') && symbol) return `${sign}${body}\u00a0${symbol.trim()}${suffix}`;
    return `${sign}${symbol}${body}${suffix}`;
  }
  /** Short axis numbers: 1.5k, 2M. */
  function compact(v) {
    const a = Math.abs(v), dot = n => (locale.startsWith('en') ? String(n) : String(n).replace('.', ','));
    if (a >= 1e9) return `${dot(+(v / 1e9).toFixed(1))}B`;
    if (a >= 1e6) return `${dot(+(v / 1e6).toFixed(1))}M`;
    if (a >= 1e4) return `${dot(+(v / 1e3).toFixed(1))}k`;
    return (+v.toFixed(2)).toLocaleString(locale);
  }
  /** A tidy axis: [step, max] so the top of the scale is a round number above the data. */
  function niceScale(max, ticks = 5) {
    const raw = max / ticks, mag = 10 ** Math.floor(Math.log10(raw || 1)), n = raw / mag;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
    return { step, max: Math.ceil(max / step) * step };
  }

  /* ---------- Mathematical typesetting: a small, safe subset of TeX drawn on the canvas ---------- */
  const GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', omega: 'ω', Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω' };
  const SYMBOL = { times: '×', cdot: '·', div: '÷', pm: '±', leq: '≤', geq: '≥', neq: '≠', approx: '≈', infty: '∞', to: '→', Rightarrow: '⇒', sum: '∑', int: '∫', degree: '°' };

  /** Parses to a tree. Unknown commands make the whole expression invalid rather than drawing something unintended. */
  function parseMath(src) {
    let i = 0;
    const s = String(src);
    const fail = () => { throw new Error('math'); };
    function group() {
      if (s[i] !== '{') fail();
      i++;
      const seq = sequence('}');
      if (s[i] !== '}') fail();
      i++;
      return seq;
    }
    function atom() {
      const c = s[i];
      if (c === '{') return { k: 'seq', items: group() };
      if (c === '\\') {
        i++;
        let name = '';
        while (/[A-Za-z]/.test(s[i] || '')) name += s[i++];
        if (name === 'text') { if (s[i] !== '{') fail(); i++; let raw = ''; while (i < s.length && s[i] !== '}') raw += s[i++]; if (s[i] !== '}') fail(); i++; return { k: 'ch', v: raw }; }
        if (name === 'quad' || name === 'qquad') return { k: 'op', v: ' ', wide: true };
        if (name === 'frac') { const n = group(), d = group(); return { k: 'frac', n, d }; }
        if (name === 'sqrt') return { k: 'sqrt', body: group() };
        if (GREEK[name]) return { k: 'ch', v: GREEK[name], ital: true };
        if (SYMBOL[name]) return { k: 'op', v: SYMBOL[name] };
        return fail();
      }
      i++;
      if (c === ' ') return { k: 'op', v: ' ' };
      return /[A-Za-z]/.test(c) ? { k: 'ch', v: c, ital: true } : /[0-9.,]/.test(c) ? { k: 'ch', v: c } : { k: 'op', v: c };
    }
    function sequence(stop) {
      const items = [];
      while (i < s.length && s[i] !== stop) {
        let node = atom();
        while (s[i] === '^' || s[i] === '_') {
          const up = s[i] === '^';
          i++;
          const arg = s[i] === '{' ? group() : [atom()];
          node = { k: up ? 'sup' : 'sub', base: node, arg };
        }
        items.push(node);
      }
      return items;
    }
    const out = sequence();
    if (i < s.length) fail();
    return out;
  }

  function measure(ctx, items, size) {
    const nodes = items.map(n => box(ctx, n, size));
    const w = nodes.reduce((a, n) => a + n.w, 0);
    return { w, a: Math.max(size * 0.72, ...nodes.map(n => n.a)), d: Math.max(size * 0.22, ...nodes.map(n => n.d)), nodes };
  }

  function box(ctx, n, size) {
    const text = (v, ital) => {
      ctx.font = `${ital ? 'italic ' : ''}500 ${size}px ${SERIF}`;
      return ctx.measureText(v).width;
    };
    if (n.k === 'ch') { const w = text(n.v, n.ital); return { w, a: size * 0.72, d: size * 0.2, draw: (x, y) => { ctx.font = `${n.ital ? 'italic ' : ''}500 ${size}px ${SERIF}`; ctx.fillText(n.v, x, y); } }; }
    if (n.k === 'op') {
      const pad = /[=+\-×÷±≤≥≠≈→⇒<>]/.test(n.v) ? size * 0.28 : size * 0.04;
      const sign = n.v === '-' ? '−' : n.v;
      const w = text(sign) + pad * 2;
      return { w, a: size * 0.72, d: size * 0.2, draw: (x, y) => { ctx.font = `500 ${size}px ${SERIF}`; ctx.fillText(sign, x + pad, y); } };
    }
    if (n.k === 'seq') { const m = measure(ctx, n.items, size); return { ...m, draw: (x, y) => { let at = x; for (const c of m.nodes) { c.draw(at, y); at += c.w; } } }; }
    if (n.k === 'sup' || n.k === 'sub') {
      const base = box(ctx, n.base, size), small = measure(ctx, n.arg, size * 0.64);
      const shift = n.k === 'sup' ? -size * 0.38 : size * 0.2;
      return {
        w: base.w + small.w + 2, a: Math.max(base.a, n.k === 'sup' ? small.a - shift : 0), d: Math.max(base.d, n.k === 'sub' ? small.d + shift : 0),
        draw: (x, y) => { base.draw(x, y); let at = x + base.w + 2; for (const c of small.nodes) { c.draw(at, y + shift); at += c.w; } }
      };
    }
    if (n.k === 'frac') {
      const top = measure(ctx, n.n, size * 0.82), bottom = measure(ctx, n.d, size * 0.82);
      const w = Math.max(top.w, bottom.w) + size * 0.3, axis = size * 0.28;
      return {
        w: w + size * 0.1, a: axis + top.a + top.d + size * 0.14, d: bottom.a + bottom.d - axis + size * 0.14,
        draw: (x, y) => {
          const bar = y - axis;
          ctx.fillRect(x + size * 0.05, bar - 2, w, 4);
          let at = x + size * 0.05 + (w - top.w) / 2;
          for (const c of top.nodes) { c.draw(at, bar - top.d - size * 0.14); at += c.w; }
          at = x + size * 0.05 + (w - bottom.w) / 2;
          for (const c of bottom.nodes) { c.draw(at, bar + bottom.a + size * 0.14); at += c.w; }
        }
      };
    }
    if (n.k === 'sqrt') {
      const body = measure(ctx, n.body, size), hook = size * 0.5;
      return {
        w: body.w + hook + size * 0.2, a: body.a + size * 0.22, d: body.d,
        draw: (x, y) => {
          ctx.save();
          ctx.lineWidth = Math.max(3, size * 0.07);
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y - size * 0.22);
          ctx.lineTo(x + hook * 0.35, y - size * 0.3);
          ctx.lineTo(x + hook * 0.65, y + body.d);
          ctx.lineTo(x + hook, y - body.a - size * 0.1);
          ctx.lineTo(x + hook + body.w + size * 0.1, y - body.a - size * 0.1);
          ctx.strokeStyle = ctx.fillStyle;
          ctx.stroke();
          ctx.restore();
          let at = x + hook + size * 0.05;
          for (const c of body.nodes) { c.draw(at, y); at += c.w; }
        }
      };
    }
    return { w: 0, a: 0, d: 0, draw() {} };
  }

  /** True when the expression is in the supported subset. Used to validate bundles before drawing. */
  function mathOk(src) {
    if (typeof src !== 'string' || !src || src.length > 120) return false;
    try { parseMath(src); return true; } catch { return false; }
  }

  /** Draws a typeset expression; returns its width. align: left | center. */
  function math(ctx, src, x, baseline, o = {}) {
    const { size = 72, color = '#fff', align = 'left', max = 1e9, alpha = 1 } = o;
    let tree;
    try { tree = parseMath(src); } catch { return label(ctx, String(src), x, baseline, { size, color, align, max, alpha }); }
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha *= alpha;
    let s = size, m = measure(ctx, tree, s);
    while (m.w > max && s > 24) { s -= 4; m = measure(ctx, tree, s); }
    let at = align === 'center' ? x - m.w / 2 : x;
    ctx.fillStyle = color;
    for (const n of m.nodes) { n.draw(at, baseline); at += n.w; }
    ctx.restore();
    return m.w;
  }

  /** Height a typeset expression needs above and below its baseline. */
  function mathHeight(ctx, src, size) {
    try { const m = measure(ctx, parseMath(src), size); return { a: m.a, d: m.d }; } catch { return { a: size * 0.72, d: size * 0.2 }; }
  }

  root.StudioToonKit = {
    TAU, clamp, ease, lerp, FONT, SERIF, MONO, DEFAULT, tokens, area, background, label, paragraph, roundRect, card, heading,
    decimalsFor, number, compact, setLanguage, niceScale, CURRENCY, parseMath, mathOk, math, mathHeight
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudioToonKit;
})(globalThis);
