/**
 * Diagram primitives that need a library: maps (Natural Earth, public domain), a schematic body,
 * exploded and cutaway views of two machines, schematic exercise poses, and designed versions of the
 * flow / cycle / compare scenes. A bundle can only name things from these libraries (ids, place and
 * country names); it never supplies coordinates, paths or labels, so nothing here can be invented by a model.
 * Anatomy and poses are SIMPLIFIED SCHEMATICS and say so on screen; they have not been clinically reviewed.
 */
(function (root) {
  'use strict';

  const K = root.StudioToonKit;
  const { ease, clamp, lerp, label, TAU } = K;
  const text = (v, n = 80) => typeof v === 'string' && v.length > 0 && v.length <= n;
  const list = (v, lo, hi) => Array.isArray(v) && v.length >= lo && v.length <= hi;
  const ids = (v, allowed, lo, hi) => list(v, lo, hi) && v.every(x => allowed.includes(x));
  const optIds = (v, allowed, hi) => v === undefined || ids(v, allowed, 0, hi);
  const L = d => (['es', 'da'].includes(d.lang) ? d.lang : 'en');

  /* ------------------------------------ libraries ------------------------------------ */
  const ORGANS = {
    brain: { en: 'Brain', es: 'Cerebro', da: 'Hjerne', at: [50, 20] },
    lungs: { en: 'Lungs', es: 'Pulmones', da: 'Lunger', at: [50, 68] },
    heart: { en: 'Heart', es: 'Corazón', da: 'Hjerte', at: [54, 76] },
    liver: { en: 'Liver', es: 'Hígado', da: 'Lever', at: [41, 92] },
    stomach: { en: 'Stomach', es: 'Estómago', da: 'Mave', at: [59, 91] },
    kidneys: { en: 'Kidneys', es: 'Riñones', da: 'Nyrer', at: [50, 101] },
    'small-intestine': { en: 'Small intestine', es: 'Intestino delgado', da: 'Tyndtarm', at: [50, 109] },
    'large-intestine': { en: 'Large intestine', es: 'Intestino grueso', da: 'Tyktarm', at: [50, 109] },
    bladder: { en: 'Bladder', es: 'Vejiga', da: 'Blære', at: [50, 124] }
  };
  const FLOWS = {
    digestion: ['stomach', 'small-intestine', 'large-intestine'],
    circulation: ['heart', 'lungs', 'heart', 'brain'],
    breathing: ['lungs', 'heart']
  };
  const SCHEMATIC = { en: 'Simplified schematic', es: 'Esquema simplificado', da: 'Forenklet skema' };
  const ASSEMBLIES = {
    piston: {
      name: { en: 'Piston engine cylinder', es: 'Cilindro de motor', da: 'Motorcylinder' },
      parts: {
        'spark-plug': { en: 'Spark plug', es: 'Bujía', da: 'Tændrør', lift: [0, -70] },
        head: { en: 'Cylinder head', es: 'Culata', da: 'Topstykke', lift: [0, -46] },
        walls: { en: 'Cylinder block', es: 'Bloque', da: 'Cylinderblok', lift: [0, 0] },
        piston: { en: 'Piston', es: 'Pistón', da: 'Stempel', lift: [0, 22] },
        rod: { en: 'Connecting rod', es: 'Biela', da: 'Plejlstang', lift: [0, 46] },
        crank: { en: 'Crankshaft', es: 'Cigüeñal', da: 'Krumtap', lift: [0, 74] }
      }
    },
    gears: {
      name: { en: 'Gear train', es: 'Tren de engranajes', da: 'Tandhjulsgear' },
      parts: {
        housing: { en: 'Housing', es: 'Carcasa', da: 'Hus', lift: [0, 62] },
        'input-gear': { en: 'Input gear', es: 'Engranaje de entrada', da: 'Indgangshjul', lift: [-36, -14] },
        'output-gear': { en: 'Output gear', es: 'Engranaje de salida', da: 'Udgangshjul', lift: [36, -14] },
        'input-shaft': { en: 'Input shaft', es: 'Eje de entrada', da: 'Indgangsaksel', lift: [-52, 14] },
        'output-shaft': { en: 'Output shaft', es: 'Eje de salida', da: 'Udgangsaksel', lift: [52, 14] }
      }
    }
  };
  const POSES = {
    stand: { en: 'Standing', es: 'De pie', da: 'Stående', j: { head: [50, 12], neck: [50, 22], shoulder: [50, 27], elbow: [50, 45], wrist: [50, 62], hip: [50, 56], knee: [50, 74], ankle: [50, 90], toe: [59, 90] } },
    squat: { en: 'Squat', es: 'Sentadilla', da: 'Squat', j: { head: [54, 22], neck: [52, 31], shoulder: [50, 36], elbow: [62, 42], wrist: [72, 40], hip: [34, 64], knee: [60, 70], ankle: [48, 90], toe: [58, 90] } },
    reach: { en: 'Arms overhead', es: 'Brazos arriba', da: 'Arme over hovedet', j: { head: [50, 14], neck: [50, 24], shoulder: [50, 29], elbow: [52, 14], wrist: [52, 1], hip: [50, 56], knee: [50, 74], ankle: [50, 90], toe: [59, 90] } },
    plank: { en: 'Plank', es: 'Plancha', da: 'Planke', j: { head: [86, 60], neck: [79, 63], shoulder: [72, 66], elbow: [72, 80], wrist: [72, 90], hip: [46, 74], knee: [28, 81], ankle: [10, 87], toe: [6, 90] } },
    'push-up-low': { en: 'Push-up, lower', es: 'Flexión, abajo', da: 'Armbøjning, nede', j: { head: [86, 74], neck: [79, 76], shoulder: [72, 78], elbow: [62, 84], wrist: [72, 90], hip: [46, 82], knee: [28, 86], ankle: [10, 89], toe: [6, 90] } }
  };
  const JOINTS = { head: 'Head', neck: 'Neck', shoulder: 'Shoulder', elbow: 'Elbow', wrist: 'Wrist', hip: 'Hip', knee: 'Knee', ankle: 'Ankle', toe: 'Foot' };
  const JOINT_NAMES = {
    head: { es: 'Cabeza', da: 'Hoved' }, neck: { es: 'Cuello', da: 'Nakke' }, shoulder: { es: 'Hombro', da: 'Skulder' }, elbow: { es: 'Codo', da: 'Albue' },
    wrist: { es: 'Muñeca', da: 'Håndled' }, hip: { es: 'Cadera', da: 'Hofte' }, knee: { es: 'Rodilla', da: 'Knæ' }, ankle: { es: 'Tobillo', da: 'Ankel' }, toe: { es: 'Pie', da: 'Fod' }
  };
  const BONES = [['head', 'neck'], ['neck', 'shoulder'], ['shoulder', 'hip'], ['shoulder', 'elbow'], ['elbow', 'wrist'], ['hip', 'knee'], ['knee', 'ankle'], ['ankle', 'toe']];
  const jointName = (id, lang) => (lang === 'en' ? JOINTS[id] : JOINT_NAMES[id][lang]);
  const SAFETY = { en: 'Schematic only. Ask a qualified trainer to check your form.', es: 'Solo un esquema. Pide a un entrenador cualificado que revise tu técnica.', da: 'Kun et skema. Få en uddannet træner til at se din teknik.' };

  const LIBRARY = {
    organs: Object.keys(ORGANS), flows: Object.keys(FLOWS), assemblies: Object.fromEntries(Object.entries(ASSEMBLIES).map(([k, v]) => [k, Object.keys(v.parts)])),
    poses: Object.keys(POSES), joints: Object.keys(JOINTS)
  };

  const geo = () => root.StudioToonGeo;
  const countryByName = name => geo()?.countries.find(c => c.name === name);
  const placeByName = name => geo()?.places.find(p => p.name === name);

  const TYPES = {};
  const hexAlpha = (c, a) => { const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16); return `rgba(${r},${g},${b},${a})`; };

  /* ------------------------------------- map ------------------------------------- */
  TYPES.map = {
    check: d => geo() && optIds(d.highlight, geo().countries.map(c => c.name), 8) && optIds(d.route, geo().places.map(p => p.name), 6)
      && optIds(d.markers, geo().places.map(p => p.name), 8) && (d.highlight || d.route || d.markers || d.view === 'world') && (d.title === undefined || text(d.title, 70)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20;
      const hl = (d.highlight || []).map(countryByName), pts = [...(d.route || []), ...(d.markers || [])].map(placeByName);
      let lon0 = -180, lon1 = 180, lat0 = -58, lat1 = 84;
      if ((hl.length || pts.length) && d.view !== 'world') {
        const xs = [], ys = [];
        for (const c of hl) for (const ring of c.rings) for (const [x, y] of ring) { xs.push(x); ys.push(y); }
        for (const q of pts) { xs.push(q.lon); ys.push(q.lat); }
        // A country that wraps the date line (Russia, Fiji) would stretch the view over the whole world.
        const spanX = Math.max(...xs) - Math.min(...xs);
        if (spanX < 200) { lon0 = Math.min(...xs); lon1 = Math.max(...xs); lat0 = Math.min(...ys); lat1 = Math.max(...ys); }
        const padX = Math.max(8, (lon1 - lon0) * 0.12), padY = Math.max(6, (lat1 - lat0) * 0.12);
        lon0 -= padX; lon1 += padX; lat0 -= padY; lat1 += padY;
      }
      const box = { x: a.x, y: top, w: a.w, h: Math.min(a.bottom - top - 90, a.w * 1.15) };
      const kx = Math.cos(((lat0 + lat1) / 2) * Math.PI / 180);
      const scale = Math.min(box.w / ((lon1 - lon0) * kx), box.h / (lat1 - lat0));
      const mw = (lon1 - lon0) * kx * scale, mh = (lat1 - lat0) * scale, ox = box.x + (box.w - mw) / 2, oy = box.y + (box.h - mh) / 2;
      const px = lon => ox + (lon - lon0) * kx * scale, py = lat => oy + (lat1 - lat) * scale;
      ctx.save();
      ctx.fillStyle = T.mode === 'light' ? '#cfe3ef' : hexAlpha(T.secondary, 0.14);
      K.roundRect(ctx, box.x, box.y, box.w, box.h, 28); ctx.fill(); ctx.clip();
      const marked = new Set((d.highlight || []));
      for (const c of geo().countries) {
        const on = marked.has(c.name);
        ctx.fillStyle = on ? T.primary : (T.mode === 'light' ? '#f4f1e8' : T.surface);
        ctx.strokeStyle = T.mode === 'light' ? '#b9b4a4' : hexAlpha(T.ink, 0.25); ctx.lineWidth = on ? 2.5 : 1.2;
        ctx.globalAlpha = on ? 0.55 + 0.45 * ease(p * 3) : 1;
        for (const ring of c.rings) { ctx.beginPath(); ring.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y)))); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      const route = (d.route || []).map(placeByName);
      if (route.length > 1) {
        const t = clamp((p - 0.15) / 0.7), total = route.length - 1, at = t * total;
        ctx.strokeStyle = T.accent; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.setLineDash([22, 16]);
        ctx.beginPath(); ctx.moveTo(px(route[0].lon), py(route[0].lat));
        let head = null;
        for (let i = 1; i <= total; i++) {
          const f = clamp(at - (i - 1)), q = route[i - 1], r = route[i];
          if (f <= 0) break;
          head = [lerp(px(q.lon), px(r.lon), f), lerp(py(q.lat), py(r.lat), f)];
          ctx.lineTo(head[0], head[1]);
        }
        ctx.stroke(); ctx.setLineDash([]);
        if (head) { ctx.fillStyle = T.accent; ctx.beginPath(); ctx.arc(head[0], head[1], 17, 0, TAU); ctx.fill(); }
      }
      ctx.restore();
      const named = [...new Set([...(d.route || []), ...(d.markers || [])])];
      named.forEach((name, i) => {
        const q = placeByName(name), k = ease(p * 4 - i * 0.35);
        if (k <= 0) return;
        const x = px(q.lon), y = py(q.lat);
        ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = T.accent; ctx.strokeStyle = T.bgTop; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
        label(ctx, name, clamp(x, box.x + 20, box.x + box.w - 20), i % 2 ? y + 52 : y - 30, { size: 34, weight: 700, color: T.ink, align: x > box.x + box.w * 0.7 ? 'right' : x < box.x + box.w * 0.3 ? 'left' : 'center', alpha: k, max: 330 });
      });
      const names = (d.highlight || []).join(', ');
      if (names) label(ctx, names, a.x, box.y + box.h + 56, { size: 36, weight: 700, color: T.primary, max: a.w, alpha: ease(p * 4 - 1) });
      label(ctx, 'Map: Natural Earth (public domain), simplified', a.x, box.y + box.h + (names ? 104 : 56), { size: 26, color: T.muted, max: a.w, alpha: ease(p * 4 - 1.5) });
    }
  };

  /* ----------------------------------- anatomy ----------------------------------- */
  function organShape(ctx, id) {
    const e = (x, y, rx, ry, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); };
    if (id === 'brain') { e(50, 19, 11, 9); }
    else if (id === 'lungs') { e(39, 68, 9.5, 17, 0.08); ctx.fill(); ctx.stroke(); e(61, 68, 9.5, 17, -0.08); }
    else if (id === 'heart') { ctx.beginPath(); ctx.moveTo(54, 88); ctx.bezierCurveTo(43, 80, 45, 68, 53, 72); ctx.bezierCurveTo(59, 67, 66, 74, 54, 88); ctx.closePath(); }
    else if (id === 'liver') { ctx.beginPath(); ctx.moveTo(30, 88); ctx.bezierCurveTo(36, 82, 50, 84, 54, 90); ctx.bezierCurveTo(50, 98, 38, 99, 30, 94); ctx.closePath(); }
    else if (id === 'stomach') { e(60, 91, 8, 5.5, 0.5); }
    else if (id === 'kidneys') { e(38, 101, 3.2, 6); ctx.fill(); ctx.stroke(); e(62, 101, 3.2, 6); }
    else if (id === 'small-intestine') {
      ctx.beginPath(); ctx.moveTo(40, 104);
      for (let i = 0; i < 6; i++) ctx.bezierCurveTo(44 + i * 3, 100 + (i % 2) * 14, 46 + i * 3, 108 - (i % 2) * 8, 42 + (i + 1) * 3, 104 + ((i + 1) % 2) * 10);
    }
    else if (id === 'large-intestine') { ctx.beginPath(); ctx.moveTo(36, 118); ctx.lineTo(36, 100); ctx.lineTo(64, 100); ctx.lineTo(64, 118); ctx.lineTo(56, 118); }
    else if (id === 'bladder') { e(50, 124, 4.5, 4.5); }
  }
  const THIN = ['small-intestine', 'large-intestine'];

  TYPES.anatomy = {
    check: d => (d.system === undefined || d.system === 'torso') && optIds(d.highlight, LIBRARY.organs, 4) && (d.flow === undefined || LIBRARY.flows.includes(d.flow))
      && (d.magnify === undefined || LIBRARY.organs.includes(d.magnify)) && optIds(d.show, LIBRARY.organs, 9) && (d.title === undefined || text(d.title, 70)) && (d.highlight || d.flow || d.magnify),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 10, lang = L(d);
      const show = d.show || LIBRARY.organs, flow = d.flow ? FLOWS[d.flow] : [];
      const mag = d.magnify, side = mag ? 0.5 : 0.6;
      const s = Math.min((a.bottom - top - 80) / 140, (a.w * side) / 70) * 1.0, bx = a.x + (mag ? a.w * 0.02 : a.w * 0.04), by = top - 6 * s;
      ctx.save(); ctx.translate(bx, by); ctx.scale(s, s);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // body outline: head, neck and trunk
      ctx.fillStyle = T.mode === 'light' ? '#f1e5da' : hexAlpha(T.ink, 0.08); ctx.strokeStyle = T.mode === 'light' ? '#c9b8a8' : hexAlpha(T.ink, 0.35); ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.ellipse(50, 20, 13, 15, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(44, 33); ctx.lineTo(44, 42); ctx.quadraticCurveTo(26, 44, 26, 58); ctx.lineTo(28, 108); ctx.quadraticCurveTo(30, 134, 42, 134); ctx.lineTo(58, 134); ctx.quadraticCurveTo(70, 134, 72, 108); ctx.lineTo(74, 58); ctx.quadraticCurveTo(74, 44, 56, 42); ctx.lineTo(56, 33); ctx.closePath(); ctx.fill(); ctx.stroke();
      const hi = new Set(d.highlight || []);
      for (const id of show) {
        const on = hi.has(id) || id === mag, dim = (hi.size || mag) && !on;
        const col = on ? T.accent : T.primary;
        ctx.save();
        ctx.globalAlpha = dim ? 0.28 : 0.9; ctx.fillStyle = hexAlpha(col, THIN.includes(id) ? 0 : 0.78); ctx.strokeStyle = col; ctx.lineWidth = THIN.includes(id) ? 2.2 : 1.1;
        organShape(ctx, id);
        if (!THIN.includes(id)) ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // a flow: a dot travels organ to organ
      if (flow.length > 1) {
        const t = clamp((p - 0.12) / 0.78) * (flow.length - 1), i = Math.min(flow.length - 2, Math.floor(t)), f = t - i;
        const q = ORGANS[flow[i]].at, r = ORGANS[flow[i + 1]].at;
        ctx.strokeStyle = T.accent; ctx.lineWidth = 1.4; ctx.setLineDash([3, 2.4]);
        ctx.beginPath(); flow.forEach((o, n) => (n ? ctx.lineTo(...ORGANS[o].at) : ctx.moveTo(...ORGANS[o].at))); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = T.accent; ctx.beginPath(); ctx.arc(lerp(q[0], r[0], f), lerp(q[1], r[1], f), 3, 0, TAU); ctx.fill();
      }
      ctx.restore();
      const labelled = [...new Set([...(d.highlight || []), ...flow, ...(mag ? [mag] : [])])].sort((x, y) => ORGANS[x].at[1] - ORGANS[y].at[1]);
      let lastY = -1e9;
      labelled.forEach((id, i) => {
        const k = ease(p * 4 - i * 0.3), at = ORGANS[id].at;
        if (k <= 0) return;
        const x = bx + at[0] * s, y0 = by + at[1] * s, y = Math.max(y0, lastY + 56), lx = bx + 92 * s;
        lastY = y;
        ctx.save(); ctx.globalAlpha = k; ctx.strokeStyle = T.muted; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(lx - 10, y - 12); ctx.stroke(); ctx.restore();
        label(ctx, ORGANS[id][lang], lx, y, { size: 38, weight: 700, color: T.ink, alpha: k, max: a.x + a.w - lx });
      });
      if (mag) {
        const cx = a.x + a.w * 0.8, cy = top + 330, r = a.w * 0.17, k = ease(p * 3 - 0.4);
        ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = T.surface; ctx.strokeStyle = T.accent; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.clip();
        const [ox, oy] = ORGANS[mag].at, z = (r * 1.5) / 22;
        ctx.translate(cx - ox * z, cy - oy * z); ctx.scale(z, z); ctx.lineJoin = 'round';
        ctx.fillStyle = hexAlpha(T.accent, 0.8); ctx.strokeStyle = T.accent; ctx.lineWidth = 1.6; organShape(ctx, mag); if (!THIN.includes(mag)) ctx.fill(); ctx.stroke();
        ctx.restore();
        label(ctx, ORGANS[mag][lang], cx, cy + r + 52, { size: 34, weight: 700, color: T.ink, align: 'center', alpha: k, max: a.w * 0.34 });
      }
      label(ctx, SCHEMATIC[lang] + ' — not for diagnosis', a.x, a.bottom - 6, { size: 28, color: T.muted, max: a.w, alpha: ease(p * 4 - 1) });
    }
  };

  /* ------------------------- exploded and cutaway machines ------------------------- */
  /** Draws the parts of an assembly at (0..100, 0..160) after the offset of each part. */
  function machine(ctx, name, T, off, lit, cut) {
    const part = (id, fn) => { const o = off(id); ctx.save(); ctx.translate(o[0], o[1]); const on = lit.size === 0 || lit.has(id); ctx.globalAlpha = on ? 1 : 0.35; fn(on); ctx.restore(); };
    const fill = (on, c) => { ctx.fillStyle = on && lit.size ? T.accent : c; };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (name === 'piston') {
      part('crank', on => { fill(on, T.secondary); ctx.beginPath(); ctx.arc(50, 120, 10, 0, TAU); ctx.fill(); ctx.fillStyle = T.bgBottom; ctx.beginPath(); ctx.arc(50, 120, 3, 0, TAU); ctx.fill(); });
      part('rod', on => { ctx.strokeStyle = on && lit.size ? T.accent : T.muted; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(50, 64); ctx.lineTo(50, 114); ctx.stroke(); });
      part('piston', on => { fill(on, T.primary); K.roundRect(ctx, 38, 46, 24, 18, 3); ctx.fill(); ctx.strokeStyle = T.bgBottom; ctx.lineWidth = 1.4; for (const y of [51, 56]) { ctx.beginPath(); ctx.moveTo(38, y); ctx.lineTo(62, y); ctx.stroke(); } });
      part('walls', on => {
        fill(on, T.surface); ctx.strokeStyle = T.muted; ctx.lineWidth = 1.2;
        K.roundRect(ctx, 30, 26, 7, 80, 2); ctx.fill(); ctx.stroke();
        if (!cut) { K.roundRect(ctx, 63, 26, 7, 80, 2); ctx.fill(); ctx.stroke(); } else { ctx.save(); ctx.setLineDash([3, 2]); K.roundRect(ctx, 63, 26, 7, 80, 2); ctx.stroke(); ctx.restore(); }
      });
      part('head', on => { fill(on, T.secondary); K.roundRect(ctx, 28, 12, 44, 14, 4); ctx.fill(); });
      part('spark-plug', on => { fill(on, T.ink); K.roundRect(ctx, 47, 0, 6, 12, 2); ctx.fill(); ctx.fillRect(45, 8, 10, 3); });
    } else {
      part('housing', on => { fill(on, T.surface); ctx.strokeStyle = T.muted; ctx.lineWidth = 1.4; K.roundRect(ctx, 4, 20, 92, 70, 8); ctx.fill(); ctx.stroke(); });
      const gear = (cx, cy, r, teeth, rot, on, c) => {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); fill(on, c);
        for (let i = 0; i < teeth; i++) { ctx.save(); ctx.rotate((i * TAU) / teeth); ctx.fillRect(-1.8, -r - 3, 3.6, 5); ctx.restore(); }
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = T.bgBottom; ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill(); ctx.restore();
      };
      const turn = cut ? cut : 0;
      part('input-shaft', on => { fill(on, T.muted); ctx.fillRect(0, 52, 36, 5); });
      part('output-shaft', on => { fill(on, T.muted); ctx.fillRect(64, 52, 36, 5); });
      part('input-gear', on => gear(32, 55, 18, 12, turn, on, T.primary));
      part('output-gear', on => gear(68, 55, 12, 8, -turn * 1.5, on, T.secondary));
    }
  }

  const assemblyOk = d => ASSEMBLIES[d.assembly] && optIds(d.highlight, Object.keys(ASSEMBLIES[d.assembly].parts), 3) && (d.title === undefined || text(d.title, 70));
  function drawMachine(ctx, d, T, p, time, W, H, exploded) {
    const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, lang = L(d), asm = ASSEMBLIES[d.assembly];
    const tall = d.assembly === 'piston', ext = tall ? 285 : 110, s = Math.min(a.w * 0.6 / 100, (a.bottom - top - (tall ? 90 : 260)) / ext), bx = a.x + (a.w * 0.62 - 100 * s) / 2 + 10, by = top + 30 + (tall ? 72 * s : 0);
    const spread = exploded ? ease(p * 2.4 - 0.4) : 0, lit = new Set(d.highlight || []);
    ctx.save(); ctx.translate(bx, by); ctx.scale(s, s);
    // The assembled view is shown first; the parts then move apart (exploded) or the section opens (cutaway).
    machine(ctx, d.assembly, T, id => [asm.parts[id].lift[0] * spread, asm.parts[id].lift[1] * spread * (d.assembly === 'piston' ? 1 : 0.4)], lit, exploded ? 0 : (d.assembly === 'gears' ? time * 1.4 : 0.001));
    if (!exploded) {
      // section plane
      ctx.strokeStyle = T.accent; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(66, d.assembly === 'piston' ? 8 : 14); ctx.lineTo(66, d.assembly === 'piston' ? 110 : 96); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    const keys = Object.keys(asm.parts);
    keys.forEach((id, i) => {
      const k = ease(p * 4 - 1 - i * 0.2);
      if (k <= 0) return;
      const o = exploded ? asm.parts[id].lift : [0, 0], y = by + (({ 'spark-plug': 6, head: 19, walls: 66, piston: 55, rod: 90, crank: 120, housing: 80, 'input-gear': 55, 'output-gear': 55, 'input-shaft': 54, 'output-shaft': 54 })[id] + o[1] * (d.assembly === 'piston' ? spread : spread * 0.4)) * s;
      const ly = d.assembly === 'gears' ? by + (110 + i * 0) * s : y;
      const lx = bx + 108 * s + (d.assembly === 'gears' ? 0 : 0);
      ctx.save(); ctx.globalAlpha = k * (lit.size && !lit.has(id) ? 0.4 : 1); ctx.strokeStyle = T.muted; ctx.lineWidth = 2.5;
      if (d.assembly === 'piston') { ctx.beginPath(); ctx.moveTo(bx + 76 * s, y); ctx.lineTo(lx + 24, y); ctx.stroke(); }
      ctx.restore();
      label(ctx, asm.parts[id][lang], d.assembly === 'piston' ? lx + 32 : a.x + (i % 2 ? a.w * 0.52 : 0), d.assembly === 'piston' ? y + 12 : by + 100 * s + 70 + Math.floor(i / 2) * 52, { size: 34, weight: lit.has(id) ? 800 : 600, color: lit.has(id) ? T.accent : T.ink, alpha: k, max: a.w * 0.34 });
    });
    label(ctx, `${asm.name[lang]} — ${exploded ? 'exploded view' : 'cutaway'}, ${SCHEMATIC[lang].toLowerCase()}`, a.x, a.bottom - 6, { size: 28, color: T.muted, max: a.w, alpha: ease(p * 4 - 1) });
  }
  TYPES.exploded = { check: assemblyOk, draw: (...args) => drawMachine(...args, true) };
  TYPES.cutaway = { check: assemblyOk, draw: (...args) => drawMachine(...args, false) };

  /* -------------------------------------- pose -------------------------------------- */
  TYPES.pose = {
    check: d => ids(d.sequence, LIBRARY.poses, 1, 3) && optIds(d.highlight, LIBRARY.joints, 4) && (d.title === undefined || text(d.title, 70)),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, lang = L(d), seq = d.sequence;
      const size = Math.min(a.w, a.bottom - top - 190), bx = a.x + (a.w - size) / 2, by = top + 10, s = size / 100;
      const t = seq.length > 1 ? clamp((p - 0.1) / 0.8) * (seq.length - 1) : 0, i = Math.min(seq.length - 2, Math.floor(t)), f = ease(t - i);
      const j = Object.fromEntries(Object.keys(JOINTS).map(id => {
        const A = POSES[seq[Math.max(0, i)]].j[id], B = POSES[seq[Math.min(seq.length - 1, Math.max(0, i) + 1)]].j[id];
        return [id, [lerp(A[0], B[0], seq.length > 1 ? f : 0), lerp(A[1], B[1], seq.length > 1 ? f : 0)]];
      }));
      ctx.save(); ctx.translate(bx, by); ctx.scale(s, s);
      ctx.strokeStyle = T.muted; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, 91.5); ctx.lineTo(100, 91.5); ctx.stroke();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = T.ink; ctx.lineWidth = 3.4;
      for (const [x, y] of BONES) { ctx.beginPath(); ctx.moveTo(...j[x]); ctx.lineTo(...j[y]); ctx.stroke(); }
      ctx.fillStyle = T.bgTop; ctx.beginPath(); ctx.arc(j.head[0], j.head[1], 6.5, 0, TAU); ctx.fill(); ctx.stroke();
      const hi = new Set(d.highlight || []);
      for (const id of Object.keys(JOINTS)) {
        if (id === 'head') continue;
        const on = hi.has(id);
        ctx.fillStyle = on ? T.accent : T.primary; ctx.beginPath(); ctx.arc(...j[id], on ? 3.6 : 2.2, 0, TAU); ctx.fill();
      }
      ctx.restore();
      const names = (d.highlight || []).map(id => jointName(id, lang)).join(', ');
      if (names) label(ctx, names, a.x, by + size + 34, { size: 40, weight: 800, color: T.accent, max: a.w, alpha: ease(p * 4 - 0.5) });
      label(ctx, seq.map(id => POSES[id][lang]).join('  →  '), a.x, by + size + (names ? 86 : 40), { size: 36, weight: 600, color: T.ink, max: a.w });
      label(ctx, SAFETY[lang], a.x, a.bottom - 6, { size: 26, color: T.muted, max: a.w, alpha: ease(p * 4 - 1) });
    }
  };

  /* ------------------- designed flow, cycle and compare (used when a design is given) ------------------- */
  const stepsOk = (d, lo, hi) => list(d.items, lo, hi) && d.items.every(i => i && text(i.label, 40) && (i.note === undefined || text(i.note, 90))) && (d.title === undefined || text(d.title, 70));
  TYPES.flow = {
    check: d => stepsOk(d, 2, 5),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 20, n = d.items.length, rowH = Math.min(260, (a.bottom - top - 20) / n);
      d.items.forEach((it, i) => {
        const k = ease(p * 5 - i * 0.7), y = top + i * rowH + (1 - k) * 40;
        ctx.save(); ctx.globalAlpha = k;
        if (i < n - 1) { ctx.strokeStyle = T.muted; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a.x + 60, y + 150); ctx.lineTo(a.x + 60, y + rowH + 20); ctx.stroke(); }
        K.card(ctx, T, a.x + 130, y, a.w - 130, rowH - 40, {});
        ctx.fillStyle = T.primary; ctx.beginPath(); ctx.arc(a.x + 60, y + (rowH - 40) / 2, 46, 0, TAU); ctx.fill();
        label(ctx, String(i + 1), a.x + 60, y + (rowH - 40) / 2 + 18, { size: 52, weight: 800, color: T.bgBottom, align: 'center', max: 80 });
        label(ctx, it.label, a.x + 170, y + (rowH - 40) / 2 + (it.note ? -6 : 14), { size: 50, weight: 700, color: T.ink, max: a.w - 230 });
        if (it.note) label(ctx, it.note, a.x + 170, y + (rowH - 40) / 2 + 44, { size: 32, color: T.muted, max: a.w - 230 });
        ctx.restore();
      });
    }
  };
  TYPES.cycle = {
    check: d => stepsOk(d, 3, 6),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 40, n = d.items.length, r = Math.min(a.w * 0.26, (a.bottom - top) * 0.3), cx = a.x + a.w / 2, cy = top + r + 90;
      ctx.save(); ctx.strokeStyle = hexAlpha(T.muted, 0.5); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); ctx.restore();
      const turn = (time * 0.5) % TAU; ctx.fillStyle = T.accent; ctx.beginPath(); ctx.arc(cx + Math.cos(turn - Math.PI / 2) * r, cy + Math.sin(turn - Math.PI / 2) * r, 14, 0, TAU); ctx.fill();
      d.items.forEach((it, i) => {
        const ang = -Math.PI / 2 + (i * TAU) / n, x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r, k = ease(p * 5 - i * 0.6);
        ctx.save(); ctx.globalAlpha = k; ctx.fillStyle = T.primary; ctx.beginPath(); ctx.arc(x, y, 44, 0, TAU); ctx.fill(); ctx.restore();
        label(ctx, String(i + 1), x, y + 16, { size: 46, weight: 800, color: T.bgBottom, align: 'center', alpha: k, max: 70 });
        const lx = cx + Math.cos(ang) * (r + 80), ly = cy + Math.sin(ang) * (r + 80) + 14;
        label(ctx, it.label, lx, ly, { size: 38, weight: 700, color: T.ink, align: Math.cos(ang) > 0.3 ? 'left' : Math.cos(ang) < -0.3 ? 'right' : 'center', alpha: k, max: a.w * 0.3 });
      });
    }
  };
  TYPES.compare = {
    check: d => stepsOk(d, 2, 2),
    draw(ctx, d, T, p, time, W, H) {
      const a = K.area(W, H), top = K.heading(ctx, T, d, p, W, H) + 30, w = (a.w - 40) / 2, h = Math.min(520, a.bottom - top - 40);
      d.items.forEach((it, i) => {
        const k = ease(p * 4 - i * 0.6), x = a.x + i * (w + 40);
        ctx.save(); ctx.globalAlpha = k; K.card(ctx, T, x, top + (1 - k) * 30, w, h, {});
        ctx.fillStyle = i ? T.secondary : T.primary; K.roundRect(ctx, x, top + (1 - k) * 30, w, 16, 8); ctx.fill(); ctx.restore();
        K.paragraph(ctx, it.label, x + 30, top + 130 + (1 - k) * 30, { size: 56, weight: 800, max: w - 60, color: T.ink, alpha: k, lines: 3 });
        if (it.note) K.paragraph(ctx, it.note, x + 30, top + 360, { size: 34, max: w - 60, color: T.muted, alpha: k, lines: 4 });
      });
    }
  };

  const NAMES = Object.keys(TYPES);
  root.StudioToonDiagrams = { TYPES, NAMES, LIBRARY, ORGANS, FLOWS, ASSEMBLIES, POSES, JOINTS };
  if (root.StudioToonOverlays?.register) root.StudioToonOverlays.register(root.StudioToonDiagrams);
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudioToonDiagrams;
})(globalThis);
