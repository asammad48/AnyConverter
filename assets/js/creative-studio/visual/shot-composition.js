(function (root) {
  'use strict';
  const registry = root.StudioShotRegistry;
  const images = new WeakMap();
  const layouts = new Map();
  const { draw } = root.StudioShotIllustrations;

  function dataFor(shot) {
    const data = shot?.customData?.gallery;
    if (!data || typeof data !== 'object') return null;
    return registry.read(data);
  }

  function aspectFor(width, height) {
    return width / height > 1.2 ? '16:9' : height / width > 1.2 ? '9:16' : '1:1';
  }

  function render(ctx, shot, data, frame, width, height, options = {}) {
    const aspect = aspectFor(width, height);
    const key = data.intent + ':' + aspect;
    if (!layouts.has(key)) layouts.set(key, registry.layout(data.intent, aspect));
    const entry = registry.get(data.intent);
    const nodes = layouts.get(key).map((layout, index) => {
      const child = data.children[index];
      if (layout.type === 'text') return { ...layout, value: child.value };
      if (layout.type === 'media') {
        const { assetId, x, y, scale, z } = child;
        return { ...layout, assetId, x, y, scale, z, image: images.get(child) };
      }
      return { ...layout, fill: child.fill };
    });
    const palette = { ...data.palette, dark: '#101c17' };
    const unit = aspect === '9:16' ? width / 870 : Math.min(width / 1280, height / 720);
    const actual = frame / Math.max(1, shot.durationFrames - 1);
    const resolved = { ...root.StudioLayoutSolver.geometry(width, height), warnings: [], textMetrics: [] };
    const states = root.StudioMotionGraph.evaluate(shot.customData.motion, frame, shot.durationFrames, {
      reduced: options.reducedMotionPreview, absoluteFrame: options.absoluteFrame
    });
    const compositionClip = { x: 0, y: 0, width, height: height * .85 };
    const captionClip = { ...compositionClip, y: height * .85, height: height * .15 };
    states.scope = { active: new Set(), geometry: new Map(), clips: [], safe: resolved.safe };
    Object.assign(resolved, { motion: states, motionGeometry: states.scope.geometry, gallery: true });
    ctx.save();
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, width, height);
    nodes.sort((a, b) => (a.type === 'text' ? 10 : a.z) - (b.type === 'text' ? 10 : b.z));
    for (const node of nodes) {
      const isCaption = node.id === 'caption';
      if (node.id === 'prop' && !node.assetId && root.StudioChoreography.replacesProp(shot)) continue;
      if (options.hideText && node.type === 'text') continue;
      const index = Number(node.id.at(-1));
      const delay = entry.entrance === 'sequence' && Number.isInteger(index) ? index * .075 :
        entry.entrance === 'reveal' && node.id === 'prop' ? .17 : entry.entrance === 'snap' ? .045 : 0;
      const entrance = Math.max(0, Math.min(1, (actual - delay) / (entry.entrance === 'snap' ? .07 : .18)));
      const state = states.get(node.id);
      const authoredMotion = root.StudioMotionGraph.chain(states, node.id).some(item => item.animated.size || item.action);
      const idle = options.reducedMotionPreview || isCaption || entry.entrance === 'hold' || authoredMotion;
      const tween = idle ? 1 : 1 - (1 - entrance) ** 3;
      const reaction = data.intent === 'reaction' || data.intent === 'freeze';
      const afterBeat = Math.max(0, actual - .22);
      const recoil = reaction && !idle && afterBeat > 0 ? Math.sin(afterBeat * 47) * Math.exp(-afterBeat * 17) : 0;
      const speaking = data.intent === 'dialogue' && !idle &&
        ((node.id === 'character' && actual < .45) || (node.id === 'reply' && actual >= .45));
      const [bx, by, bw, bh] = node.box;
      const w = width * bw / 100;
      const h = height * bh / 100;
      const moving = entry.entrance === 'drift' && node.id === entry.focalNode && !idle;
      const travel = moving ? (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, actual)))) / 2 : 0;
      const x = width * (bx + travel * 2.4) / 100;
      const y = height * (by + (1 - tween) * 3) / 100;
      ctx.save();
      const lane = isCaption ? captionClip : compositionClip;
      ctx.beginPath();
      ctx.rect(lane.x, lane.y, lane.width, lane.height);
      ctx.clip();
      const bounds = { x, y, width: w, height: h };
      root.StudioLayoutComposition.drawMotionLayer(ctx, states, node.id, bounds, () => {
        ctx.globalAlpha *= entry.entrance === 'reveal' && node.id === 'prop' ? tween : .38 + .62 * tween;
        const color = state?.color || node.fill || palette[node.color];
        if (node.type === 'text') {
          const track = isCaption ? 'caption' : node.id === 'action' ? 'cta' : 'title';
          const type = shot.customData.typography?.[node.id] || (track === 'cta' ? shot.customData.typography?.cta : undefined);
          const typeScale = unit * 720 / 1080;
          const cue = { ...root.StudioKineticType.cue(type, track, shot.durationFrames, 310), content: node.value, singleLine: node.id === 'value' };
          if (!type) Object.assign(cue, { size: Math.max(22, node.size) * 1.5, weight: node.size >= 45 ? 700 : 400, lineHeight: 1.12 });
          if (options.reducedMotionPreview) cue.effect = 'none';
          const box = { x: x + 6 * unit, y, width: w - 12 * unit, height: h };
          const on = frame >= cue.startFrame && frame < cue.endFrame && node.value.trim();
          const dark = '#0d1918';
          if (isCaption && on && cue.contrast === 'panel') {
            if (cue.backdrop === 'pattern') root.StudioLayoutComposition.drawCaptionPattern(ctx, bounds, [dark, '#172c29', '#203b37'], unit);
            else {
              ctx.fillStyle = dark;
              ctx.beginPath();
              ctx.roundRect(x, y, w, h, Math.min(10 * unit, h / 4));
              ctx.fill();
            }
          }
          const geometry = root.StudioTextLayout.layout(ctx, cue, box, typeScale, node.align);
          if (node.value.trim()) {
            resolved.textMetrics.push({
              id: node.id, size: geometry.size, truncated: geometry.truncated, active: Boolean(on),
              rows: geometry.rows.map(row => ({
                x: row.x + row.left, y: row.baseline - row.ascent,
                width: row.width, height: row.ascent + row.descent
              }))
            });
            if (geometry.truncated) resolved.warnings.push({ type: 'text', roles: [node.id] });
          }
          if (isCaption) {
            const timing = root.StudioLayoutComposition.captionTiming(node.value, cue.endFrame - cue.startFrame, options.fps || 30, options.locale || 'en');
            if (timing.available < timing.recommended) resolved.warnings.push({ type: 'timing', roles: [node.id], ...timing });
          }
          root.StudioTextLayout.draw(ctx, cue, box, typeScale, node.align, frame,
            { ink: color, accent: palette.accent, background: dark, inheritOpacity: true }, options.locale || 'en');
        } else if (node.type === 'media') {
          const scale = node.scale * (1 + travel * .1)
            * (1 + .075 * recoil + (speaking ? .034 * Math.sin(actual * 44) ** 2 : 0));
          const mw = w * scale;
          const mh = h * scale;
          const mx = x + (w - mw) / 2 + width * node.x / 100;
          const my = y + (h - mh) / 2 + height * node.y / 100;
          if (node.x || node.y || node.scale !== 1) {
            if (mx < 0 || my < 0 || mx + mw > width || my + mh > compositionClip.height) {
              resolved.warnings.push({ type: 'outside', roles: [node.id] });
            }
          }
          const image = node.image;
          const rig = shot.customData.motion?.puppet === 'parrot' && ['parrot', 'reaction'].includes(node.glyph) && !node.assetId;
          const rigBox = { x: mx, y: my, width: mw, height: mh };
          let rigDrawn = false;
          if (rig) {
            ctx.save();
            if (node.id === 'reply') {
              ctx.translate(2 * mx + mw, 0);
              ctx.scale(-1, 1);
            }
            const transform = ctx.getTransform();
          const point = ([px, py]) => [transform.a * px + transform.c * py + transform.e, transform.b * px + transform.d * py + transform.f];
          const fallback = reaction && actual >= .22 ? 'shock' :
            speaking && actual % .14 < .07 ? 'talk' : 'calm';
          const gaze = shot.customData.continuityGaze;
          const rigState = !state?.animated.has('eyeDirection') && Number.isFinite(gaze)
            ? { ...state, eyeDirection: Math.max(-1, Math.min(1, gaze)) } : state;
          const geometry = root.StudioPuppet.geometry(rigBox, { ...rigState, poseId: rigState?.poseId || fallback });
          const existing = resolved.motionGeometry.get(node.id);
          resolved.motionGeometry.set(node.id, { ...existing, anchor: point(geometry.anchor), polygon: geometry.points.map(point) });
          rigDrawn = root.StudioPuppet.draw(ctx, rigBox, rigState, fallback);
            ctx.restore();
          }
          if (rigDrawn) return;
          if (image && image.id === node.assetId) {
            const fit = Math.min(mw / image.bitmap.width, mh / image.bitmap.height);
            const iw = image.bitmap.width * fit;
            const ih = image.bitmap.height * fit;
            ctx.drawImage(image.bitmap, mx + (mw - iw) / 2, my + (mh - ih) / 2, iw, ih);
          } else {
            const ratio = ['parrot', 'reaction', 'key', 'silhouette', 'portrait'].includes(node.glyph) ? 1 : 1.42;
            const fw = Math.min(mw, mh * ratio);
            const fh = Math.min(mh, mw / ratio);
            draw(ctx, node.glyph, mx + (mw - fw) / 2, my + (mh - fh) / 2, fw, fh, color, palette, {
              mirror: node.id === 'reply',
              startled: !reaction || actual >= .22 || idle
            });
          }
        } else {
          draw(ctx, node.glyph, x, y, w, h, color, palette);
        }
      }, null, isCaption ? captionClip : compositionClip);
      ctx.restore();
    }
    ctx.restore();
    for (const [id, geometry] of resolved.motionGeometry) {
      if (geometry.clipping === 'overflow') resolved.warnings.push({ type: 'outside', roles: [id] });
    }
    return resolved;
  }

  async function decode(bytes, mime) {
    const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte);
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp = String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP';
    if (!(mime === 'image/png' && png || mime === 'image/jpeg' && jpeg || mime === 'image/webp' && webp)) {
      throw new TypeError('Raster format and file signature differ');
    }
    // Decode a still bitmap so animated raster containers cannot advance on wall-clock time.
    const bitmap = await createImageBitmap(new Blob([bytes], { type: mime }));
    if (bitmap.width * bitmap.height > 24e6) {
      bitmap.close();
      throw new Error('Image too large');
    }
    return bitmap;
  }

  async function restore(project, blobs) {
    await Promise.all((project.shots || []).flatMap(shot => (dataFor(shot)?.children || []).map(async node => {
      const id = node.assetId;
      const bytes = blobs.get(id);
      const asset = project.assets?.find(asset => asset.id === id);
      if (!bytes || !/^image\/(png|jpeg|webp)$/.test(asset?.mimeType)) return;
      try {
        const bitmap = await decode(bytes, asset.mimeType);
        if (node.assetId === id) setImage(node, bitmap);
        else bitmap.close();
      } catch {
        // The original illustration remains available if replacement media cannot be decoded.
      }
    })));
  }

  function clearImage(node) {
    images.get(node)?.bitmap.close();
    images.delete(node);
  }

  function setImage(node, bitmap) {
    clearImage(node);
    images.set(node, { id: node.assetId, bitmap });
  }

  root.StudioShotComposition = { dataFor, aspectFor, render, restore, decode, clearImage, setImage,
    hasImage: node => images.get(node)?.id === node.assetId };
})(window);
