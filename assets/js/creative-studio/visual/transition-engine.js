(function (root) {
  'use strict';

  const compatibility = {
    cut: [], fade: ['ease', 'clearText'], wipe: ['direction', 'ease', 'clearText'], shape: ['mask', 'ease', 'clearText'],
    match: [], occlusion: ['direction', 'ease', 'clearText'], smear: ['direction', 'ease', 'clearText'],
    silhouette: [], shared: ['ease', 'owner']
  };
  const supports = (join, property) => compatibility[join?.type]?.includes(property) === true;
  const types = ['cut', 'fade', 'wipe', 'shape', 'match', 'occlusion', 'smear', 'silhouette', 'shared'];
  const integer = (n, max) => Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));
  const records = project => Array.isArray(project.transitions) ? project.transitions : [];
  const between = (project, a, b) => records(project).find(item => item?.from === a?.id && item?.to === b?.id);
  const pools = new WeakMap();

  function schedule(project) {
    let end = 0;
    let previousOverlap = 0;
    for (const [index, shot] of project.shots.entries()) {
      const previous = project.shots[index - 1];
      const join = previous && between(project, previous, shot);
      const overlap = join && types.includes(join.type) && join.type !== 'cut'
        ? integer(join.overlap, Math.max(0, Math.min(previous.durationFrames - previousOverlap - 1, shot.durationFrames - 1))) : 0;
      shot.startFrame = end - overlap;
      end = shot.startFrame + shot.durationFrames;
      previousOverlap = overlap;
    }
    for (const clip of project.audioClips || []) {
      if (!clip.shotId || !Number.isInteger(clip.offsetFrames)) continue;
      const shot = project.shots.find(item => item.id === clip.shotId);
      if (shot) clip.startSample = Math.round((shot.startFrame + clip.offsetFrames) * 48000 / (project.fps || 30));
    }
    project.totalFrames = end;
    project.durationSeconds = end / (project.fps || 30);
    if (project.scenes?.[0]) project.scenes[0].durationFrames = end;
    return end;
  }

  function at(project, frame) {
    const shots = project.shots;
    let index = shots.findIndex((shot, i) => frame >= shot.startFrame &&
      (i === shots.length - 1 || shots[i + 1].startFrame > frame));
    if (index < 0) index = 0;
    const incoming = shots[index];
    const outgoing = shots[index - 1];
    const join = outgoing && between(project, outgoing, incoming);
    const overlap = outgoing ? outgoing.startFrame + outgoing.durationFrames - incoming.startFrame : 0;
    if (!join || !types.includes(join.type) || join.type === 'cut' || overlap <= 0 || frame >= incoming.startFrame + overlap) {
      return { incoming, index, frame };
    }
    const pre = integer(join.pre, overlap - 1);
    const post = join.type === 'silhouette' ? 0 : integer(join.post, overlap - pre - 1);
    const duration = Math.max(1, integer(join.duration || overlap, overlap - pre - post));
    const elapsed = frame - incoming.startFrame - pre;
    const raw = duration === 1 || join.type === 'silhouette' ? Number(elapsed >= 0) : Math.max(0, Math.min(1, elapsed / (duration - 1)));
    const progress = supports(join, 'ease')
      ? Math.max(0, Math.min(1, root.StudioEasings.evaluate(join.ease, raw))) : raw;
    return { incoming, outgoing, index, join, progress, clock: raw, overlap, frame };
  }

  function surfaces(ctx, width, height) {
    let pair = pools.get(ctx);
    if (!pair) {
      const create = () => ctx.canvas.ownerDocument?.createElement('canvas') ??
        (typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, height) : document.createElement('canvas'));
      pair = [create(), create(), create()];
      pools.set(ctx, pair);
    }
    for (const canvas of pair) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    }
    return pair;
  }

  function render(ctx, state, width, height, draw, inspectorShotId) {
    const { incoming, outgoing, join, progress: p, frame, reduced } = state;
    const choreography = root.StudioChoreography;
    ctx.clearRect(0, 0, width, height);
    const incomingItems = choreography.elements(incoming, frame, reduced);
    const drawItems = (surface, items) => {
      for (const item of items) choreography.draw(surface, item, width, height);
    };
    const matteMissing = join && root.StudioMaskEngine.requiresImage(join) && !root.StudioMaskEngine.hasImage(join);
    if (!outgoing || reduced || matteMissing) {
      const shot = outgoing && (matteMissing || state.clock < .5) ? outgoing : incoming;
      const result = draw(ctx, shot);
      drawItems(ctx, (shot === incoming ? incomingItems : choreography.elements(shot, frame, reduced)).values());
      return result;
    }

    const outgoingItems = choreography.elements(outgoing, frame, reduced);
    const shared = choreography.handoff(outgoingItems, incomingItems, state);
    const [a, b, matte] = surfaces(ctx, width, height);
    const drawScene = (canvas, shot, items) => {
      const surface = canvas.getContext('2d');
      surface.clearRect(0, 0, width, height);
      const result = draw(surface, shot);
      drawItems(surface, items.values());
      return result;
    };
    const previous = drawScene(a, outgoing, outgoingItems);
    const next = drawScene(b, incoming, incomingItems);
    const matches = join.type === 'match' || join.type === 'silhouette' || join.type === 'shared';
    ctx.save();
    ctx.drawImage(p >= 1 || (matches && p >= .5) ? b : a, 0, 0);
    if (p > 0 && p < 1 && !matches) {
      if (join.type === 'fade') {
        ctx.globalAlpha = p;
        ctx.drawImage(b, 0, 0);
      } else {
        root.StudioMaskEngine.reveal(ctx, b, matte, join, p, width, height);
      }
    }
    ctx.globalAlpha = 1;
    drawItems(ctx, shared);
    ctx.restore();
    if (inspectorShotId === outgoing.id) return previous;
    if (inspectorShotId === incoming.id) return next;
    return p < .5 ? previous : next;
  }

  const api = { compatibility, supports, types, between, schedule, at, render };
  root.StudioTransitionEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
