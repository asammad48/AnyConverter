(function (root) {
  'use strict';

  function prop(shot, frame) {
    const data = shot.customData?.sharedProp;
    if (!data || typeof data.sharedId !== 'string' || !data.sharedId.trim()) return null;
    const bounded = (value, fallback, min, max) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
    const entrance = data.entrance;
    if (entrance && frame < shot.startFrame + entrance.start) return null;
    const x = bounded(data.x, .72, .15, .85);
    const travel = entrance ? Math.max(0, Math.min(1, (frame - shot.startFrame - entrance.start) / Math.max(1, entrance.end - entrance.start))) : 1;
    return {
      sharedId: data.sharedId,
      x: x + (.88 - x) * (1 - travel) ** 2,
      y: bounded(data.y, .48, .15, .85),
      scale: bounded(data.scale, .13, .04, .28),
      angle: bounded(data.angle, 0, -180, 180),
      brightness: bounded(data.brightness, 1, .35, 1.5),
      color: /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : '#ffc780'
    };
  }

  function link(a, b, frame) {
    const outgoing = prop(a, frame);
    const incoming = prop(b, frame);
    return outgoing && incoming && outgoing.sharedId === incoming.sharedId ? [outgoing, incoming] : null;
  }

  function interpolate([a, b], p, join) {
    const owner = join.owner === 'incoming' || (join.owner !== 'outgoing' && p >= .5) ? b : a;
    const mix = key => a[key] + (b[key] - a[key]) * p;
    const delta = (b.angle - a.angle + 540) % 360 - 180;
    return { ...owner, x: mix('x'), y: mix('y'), scale: mix('scale'), angle: a.angle + delta * p, brightness: mix('brightness') };
  }

  function draw(ctx, item, width, height) {
    if (!item) return;
    const size = Math.min(width, height) * item.scale;
    const { safe } = root.StudioLayoutSolver.geometry(width, height);
    const radius = Math.hypot(.54, .37) * size;
    const x = Math.max(safe.x + radius, Math.min(safe.x + safe.width - radius, item.x * width));
    const y = Math.max(safe.y + radius, Math.min(safe.y + safe.height - radius, item.y * height));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(item.angle * Math.PI / 180);
    const channels = item.color.slice(1).match(/../g).map(channel => Math.min(255, Math.round(parseInt(channel, 16) * item.brightness)));
    ctx.fillStyle = 'rgb(' + channels.join(',') + ')';
    ctx.beginPath();
    ctx.roundRect(-size * .54, -size * .37, size * 1.08, size * .74, size * .10);
    ctx.fill();
    ctx.strokeStyle = '#563d3e';
    ctx.lineWidth = size * .052;
    ctx.beginPath();
    ctx.moveTo(-size * .46, -size * .27);
    ctx.lineTo(0, size * .065);
    ctx.lineTo(size * .46, -size * .27);
    ctx.stroke();
    ctx.restore();
  }

  root.StudioChoreography = { prop, link, interpolate, draw };
})(typeof window === 'undefined' ? globalThis : window);
