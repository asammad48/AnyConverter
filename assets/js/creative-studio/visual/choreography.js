(function (root) {
  'use strict';

  const primitives = {
    envelope(ctx, s) {
      ctx.beginPath();
      ctx.roundRect(-.54*s, -.37*s, 1.08*s, .74*s, .10*s);
      ctx.fill();
      ctx.strokeStyle = '#563d3e';
      ctx.lineWidth = .052*s;
      ctx.beginPath();
      ctx.moveTo(-.46*s, -.27*s);
      ctx.lineTo(0, .065*s);
      ctx.lineTo(.46*s, -.27*s);
      ctx.stroke();
    },
    key(ctx, s) {
      ctx.beginPath();
      ctx.arc(-.24*s, 0, .23*s, 0, 2*Math.PI);
      ctx.moveTo(-.13*s, 0);
      ctx.arc(-.24*s, 0, .11*s, 0, 2*Math.PI);
      ctx.fill('evenodd');
      ctx.fillRect(-.05*s, -.065*s, .56*s, .13*s);
      ctx.fillRect(.32*s, 0, .09*s, .18*s);
      ctx.fillRect(.45*s, 0, .07*s, .13*s);
    },
    disc(ctx, s) {
      ctx.beginPath();
      ctx.arc(0, 0, .5*s, 0, 2*Math.PI);
      ctx.fill();
    },
    tile(ctx, s) {
      ctx.beginPath();
      ctx.roundRect(-.5*s, -.5*s, s, s, .16*s);
      ctx.fill();
    }
  };

  const bounded = (value, fallback, min, max) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
  const validId = id => typeof id === 'string' && id.trim() === id && id.length > 0 && id.length <= 64;
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const valid = item => validId(item?.sharedId) && Object.hasOwn(primitives, item.appearance?.primitive) &&
    record(item.transform) &&
    ['x', 'y', 'scale', 'angle', 'brightness', 'opacity'].every(key =>
      !Object.hasOwn(item.transform, key) || Number.isFinite(item.transform[key])) &&
    (item.appearance.color === undefined || /^#[0-9a-f]{6}$/i.test(item.appearance.color)) &&
    (item.entrance === undefined || (Number.isSafeInteger(item.entrance?.start) &&
      Number.isSafeInteger(item.entrance?.end) && item.entrance.start >= 0 && item.entrance.end > item.entrance.start));

  function descriptors(shot) {
    const data = shot.customData;
    const old = data?.sharedProp;
    const items = Array.isArray(data?.sharedElements) ? data.sharedElements : old ? [{
      sharedId: old.sharedId, appearance: { primitive: 'envelope', color: old.color },
      transform: old, entrance: old.entrance, replaces: 'prop'
    }] : [];
    const seen = new Set();
    return items.filter(item => {
      if (!valid(item) || seen.has(item.sharedId)) return false;
      seen.add(item.sharedId);
      return true;
    });
  }

  function replacesProp(shot) {
    return descriptors(shot).some(item => item.replaces === 'prop');
  }

  function elements(shot, frame, reduced = false) {
    const items = new Map();
    for (const data of descriptors(shot)) {
      const { transform = {}, entrance, appearance, sharedId } = data;
      const local = frame - shot.startFrame;
      const active = !entrance || local >= entrance.start;
      const x = bounded(transform.x, .72, .15, .85);
      const travel = entrance && !reduced ? Math.max(0, Math.min(1, (local - entrance.start) / Math.max(1, entrance.end - entrance.start))) : 1;
      items.set(sharedId, {
        sharedId, active, primitive: appearance.primitive,
        x: x + (.88 - x) * (1 - travel) ** 2,
        y: bounded(transform.y, .48, .15, .85),
        scale: bounded(transform.scale, .13, .04, .28),
        angle: bounded(transform.angle, 0, -180, 180),
        brightness: bounded(transform.brightness, 1, .35, 1.5),
        opacity: bounded(transform.opacity, 1, 0, 1),
        color: /^#[0-9a-f]{6}$/i.test(appearance.color) ? appearance.color : '#ffc780'
      });
    }
    return items;
  }

  function interpolate([a, b], p, join) {
    const owner = p <= 0 ? a : p >= 1 ? b :
      join.owner === 'incoming' || (join.owner !== 'outgoing' && p >= .5) ? b : a;
    const mix = key => a[key] + (b[key] - a[key]) * p;
    const delta = (b.angle - a.angle + 540) % 360 - 180;
    return { ...owner, x: mix('x'), y: mix('y'), scale: mix('scale'), angle: a.angle + delta * p,
      brightness: mix('brightness'), opacity: mix('opacity') };
  }

  function handoff(outgoing, incoming, state) {
    const { progress, clock, join, reduced } = state;
    const pairs = [];
    for (const [id, a] of outgoing) {
      const b = incoming.get(id);
      if (!b) continue;
      outgoing.delete(id);
      incoming.delete(id);
      const cut = (reduced ? clock : progress) < .5 ? a : b;
      if (reduced) {
        if (cut.active) pairs.push(cut);
      } else if (progress === 0 || progress === 1 || (!a.active && !b.active)) {
        const endpoint = progress === 0 ? a : b;
        if (endpoint.active) pairs.push(endpoint);
      } else if (!a.active || !b.active) {
        const ramp = b.active ? progress : 1 - progress;
        const visible = b.active ? b : a;
        pairs.push({ ...visible, opacity: visible.opacity * ramp });
      } else {
        pairs.push(join.type === 'shared' ? interpolate([a, b], progress, join) : cut);
      }
    }
    return pairs;
  }

  function draw(ctx, item, width, height) {
    if (!item?.active || item.opacity === 0) return;
    const size = Math.min(width, height) * item.scale;
    const { safe } = root.StudioLayoutSolver.geometry(width, height);
    const radius = Math.SQRT1_2 * size;
    const x = Math.max(safe.x + radius, Math.min(safe.x + safe.width - radius, item.x * width));
    const y = Math.max(safe.y + radius, Math.min(safe.y + safe.height - radius, item.y * height));
    ctx.save();
    ctx.globalAlpha *= item.opacity;
    ctx.translate(x, y);
    ctx.rotate(item.angle * Math.PI / 180);
    const channels = item.color.slice(1).match(/../g).map(channel => Math.min(255, Math.round(parseInt(channel, 16) * item.brightness)));
    ctx.fillStyle = 'rgb(' + channels.join(',') + ')';
    primitives[item.primitive](ctx, size);
    ctx.restore();
  }

  const prop = (shot, frame) => [...elements(shot, frame).values()].find(item => item.active) || null;
  function link(a, b, frame) {
    const outgoing = prop(a, frame);
    const incoming = prop(b, frame);
    return outgoing && incoming && outgoing.sharedId === incoming.sharedId ? [outgoing, incoming] : null;
  }

  root.StudioChoreography = { descriptors, replacesProp, elements, handoff, prop, link, interpolate, draw,
    primitives: Object.keys(primitives) };
})(typeof window === 'undefined' ? globalThis : window);
