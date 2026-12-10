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

  function drawDirection(ctx, profile, palette, width, height) {
    if (profile.motif === 'light') {
      const glow = ctx.createRadialGradient(width*.62,height*.4,0,width*.62,height*.4,Math.max(width,height)*.65);
      glow.addColorStop(0, palette.surface);
      glow.addColorStop(1, palette.background);
      ctx.fillStyle = glow;
      ctx.fillRect(0,0,width,height);
      return;
    }
    ctx.save();
    ctx.globalAlpha = .23;
    ctx.strokeStyle = palette.shade;
    ctx.lineWidth = Math.max(1,width / 900);
    ctx.beginPath();
    if (profile.motif === 'rings') {
      for (const radius of [.22,.34,.46]) ctx.ellipse(width*.54,height*.47,width*radius,height*radius,0,0,Math.PI*2);
    } else {
      const spacing = profile.motif === 'rules' ? height / 5 : height / 15;
      for (let y = spacing; y < height*.85; y += spacing) {
        ctx.moveTo(width*.05,y);
        ctx.lineTo(width*.95,y);
      }
      if (profile.motif === 'grid') {
        for (let x = width*.1; x < width; x += width*.1) {
          ctx.moveTo(x, height*.05);
          ctx.lineTo(x, height*.85);
        }
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function focusAt(variant,frame) {
    const track = variant?.focalTrack;
    if (!track?.length) return variant;
    const right = track.findIndex(point=>point.frame>=frame);
    const end = track[right<0 ? track.length-1 : right];
    if (right<=0) return {focalX:end.x,focalY:end.y};
    const start = track[right-1];
    const progress = (frame-start.frame)/(end.frame-start.frame);
    return {focalX:start.x+(end.x-start.x)*progress,focalY:start.y+(end.y-start.y)*progress};
  }

  function footageTime(sourceFrame,node,fps) {
    return (sourceFrame+(node.sourceStartFrame ?? 0))/fps;
  }

  // Layered, slowly drifting backdrop for spotlight shots. Frame-deterministic.
  function drawBackdrop(ctx, palette, width, height, time, seed) {
    const base = ctx.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, palette.background);
    base.addColorStop(1, palette.shade);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    const unit = Math.max(width, height);
    [[.78, .30, .46, '3d'], [.12, .90, .38, '26']].forEach(([px, py, size, alpha], index) => {
      const angle = time * 1.4 + seed + index * 2.6;
      const x = width * px + Math.cos(angle) * width * .04;
      const y = height * py + Math.sin(angle) * height * .05;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, unit * size);
      glow.addColorStop(0, palette.accent + alpha);
      glow.addColorStop(1, palette.accent + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    });
    const gap = unit / 34;
    ctx.save();
    ctx.globalAlpha = .12;
    ctx.fillStyle = palette.ink;
    for (let y = gap / 2; y < height; y += gap) {
      for (let x = gap / 2 + (time * gap) % gap; x < width; x += gap) ctx.fillRect(x, y, unit / 900, unit / 900);
    }
    ctx.restore();
  }

  // Topic icon on a disc with orbiting accents; the strokes draw themselves in.
  function drawEmblem(ctx, node, box, palette, progress, time, seed) {
    const radius = Math.min(box.width, box.height) * .46;
    const reveal = 1 - (1 - Math.min(1, progress / .45)) ** 3;
    ctx.save();
    ctx.translate(box.x + box.width / 2, box.y + box.height / 2 + Math.sin(time * 4) * radius * .025);
    const disc = ctx.createLinearGradient(-radius, -radius, radius, radius);
    disc.addColorStop(0, palette.surface);
    disc.addColorStop(1, palette.background);
    ctx.shadowColor = '#00000055';
    ctx.shadowBlur = radius * .25;
    ctx.shadowOffsetY = radius * .1;
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(0, 0, radius * .82, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = palette.accent;
    ctx.lineCap = 'round';
    ctx.lineWidth = radius * .022;
    ctx.beginPath();
    ctx.arc(0, 0, radius * .94, -Math.PI / 2 + time, -Math.PI / 2 + time + Math.PI * 1.5 * reveal);
    ctx.stroke();
    ctx.fillStyle = palette.accent;
    for (const [speed, offset, size] of [[1.9, 0, .05], [-1.2, 2.4, .03]]) {
      const angle = time * speed + offset;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * radius * 1.04, Math.sin(angle) * radius * 1.04, radius * size, 0, Math.PI * 2);
      ctx.fill();
    }
    if (node.visual && root.StudioProceduralCatalog.valid(node.visual)) {
      if (reveal < 1) ctx.setLineDash([reveal * 420 + .01, 420]);
      const half = radius * .5;
      root.StudioProceduralCatalog.draw(ctx, node.visual, { x: -half, y: -half, width: half * 2, height: half * 2 }, palette.accent);
    } else {
      ctx.lineWidth = radius * .028;
      for (let ring = 0; ring < 3; ring++) {
        const start = time * (ring % 2 ? -2 : 1.4) + ring * (2 + seed * .6) + seed;
        ctx.globalAlpha = 1 - ring * .27;
        ctx.beginPath();
        ctx.arc(0, 0, radius * (.2 + ring * .18), start, start + Math.PI * (1.45 - ring * .25) * reveal);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Full-frame footage or artwork with a slow push-in and a scrim that keeps text readable.
  function drawFootage(ctx, image, width, height, progress) {
    const source = image.bitmap;
    const sw = source.videoWidth || source.naturalWidth || source.width;
    const sh = source.videoHeight || source.naturalHeight || source.height;
    if (!sw || !sh) return;
    const scale = Math.max(width / sw, height / sh) * (1 + .08 * progress);
    ctx.drawImage(source, (width - sw * scale) / 2, (height - sh * scale) / 2, sw * scale, sh * scale);
    const scrim = width > height ? ctx.createLinearGradient(0, 0, width, 0) : ctx.createLinearGradient(0, height, 0, height * .25);
    scrim.addColorStop(0, '#05080ee0');
    scrim.addColorStop(.55, '#05080e99');
    scrim.addColorStop(1, '#05080e1a');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }

  function render(ctx, shot, data, localFrame, width, height, options = {}) {
    const window = shot.customData.motionWindow;
    const duration = window?.duration ?? shot.durationFrames;
    const offset = window?.offset ?? 0;
    const frame = localFrame + offset;
    const aspect = aspectFor(width, height);
    const key = data.intent + ':' + aspect;
    if (!layouts.has(key)) layouts.set(key, registry.layout(data.intent, aspect));
    const entry = registry.get(data.intent);
    const direction = registry.directions[data.direction];
    const nodes = layouts.get(key).map((layout, index) => {
      const child = data.children[index];
      if (direction) layout = { ...layout, box: registry.directionBox(layout, data.intent, aspect, direction) };
      if (layout.type === 'text') return { ...layout, value: child.value };
      if (layout.type === 'media') {
        const { assetId, x, y, scale, z, treatment, atlas, visual, requiredMedia, sourceStartFrame } = child;
        return { ...layout, assetId, x, y, scale, z, treatment, atlas, visual, requiredMedia, sourceStartFrame, image: images.get(child) };
      }
      return { ...layout, fill: child.fill };
    });
    const spotlight = data.intent === 'spotlight';
    const footage = spotlight ? nodes.find(node => node.id === 'visual' && node.image && node.image.id === node.assetId) : null;
    const lightDirection = footage ? false : shot.customData.brandPalette ? data.palette.ink==='#000000' :
      direction && ['explain','corporate','editorial'].includes(data.direction);
    const palette = { ...data.palette, ...(footage ? { ink: '#ffffff', accent: '#ffd27a' } : {}),
      dark: lightDirection ? '#ffffff' : '#101c17' };
    const unit = aspect === '9:16' ? width / 870 : Math.min(width / 1280, height / 720);
    const actual = frame / Math.max(1, duration - 1);
    const resolved = { ...root.StudioLayoutSolver.geometry(width, height), warnings: [], textMetrics: [] };
    if (registry.formatMismatch(data)) resolved.warnings.push({ type: 'formatMismatch', roles: ['title'] });
    const motionFrame = shot.customData.continuousSplit ? frame : localFrame;
    const motionDuration = shot.customData.continuousSplit ? duration : shot.durationFrames;
    const states = root.StudioMotionGraph.evaluate(shot.customData.motion, motionFrame, motionDuration, {
      reduced: options.reducedMotionPreview, absoluteFrame: options.absoluteFrame
    });
    const compositionClip = { x: 0, y: 0, width, height: height * .85 };
    const captionClip = { ...compositionClip, y: height * .85, height: height * .15 };
    states.scope = { active: new Set(), geometry: new Map(), clips: [], safe: resolved.safe };
    Object.assign(resolved, { motion: states, motionGeometry: states.scope.geometry, gallery: true });
    ctx.save();
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, width, height);
    const time = options.reducedMotionPreview ? 0 : frame / (options.fps || 30) / 4;
    const seed = spotlight ? Array.from(shot.headline || '').reduce((sum, char) => sum + char.charCodeAt(0), 0) % 7 : 0;
    if (footage) {
      if (footage.image.ready && !footage.image.ready(footageTime(frame, footage, options.fps || 30))) {
        resolved.warnings.push({ type: 'preparingMedia', roles: ['visual'] });
      } else drawFootage(ctx, footage.image, width, height, options.reducedMotionPreview ? 0 : actual);
    } else if (spotlight) drawBackdrop(ctx, palette, width, height, time, seed);
    else if (direction) drawDirection(ctx, direction, palette, width, height);
    const generatedDiagram = data.diagram ? root.StudioDiagramLayout?.toScene(data.diagram, width / height, duration) : null;
    if (generatedDiagram && !generatedDiagram.ok) resolved.warnings.push(...generatedDiagram.errors.map(type=>({type,roles:['diagram']})));
    const scene = generatedDiagram?.scene || data.sceneActions;
    if (scene) {
      const stage = root.StudioSceneActions.stageBox(width,height,scene);
      if (options.mode !== 'production' || options.inspectorShotId) {
        resolved.warnings.push(...root.StudioSceneActions.diagnostics(scene,stage,
          options.reducedMotionPreview?18000:frame,captionClip.y));
      }
      root.StudioSceneActions.paint(ctx,scene,stage,frame,palette,(surface,slot,box)=>{
        const media = nodes.find(item=>item.id===slot);
        if (!media?.image || media.image.id!==media.assetId) {
          resolved.warnings.push({ type:'missing', roles:[slot] });
          return;
        }
        if (media.image.ready && !media.image.ready(footageTime(frame,media,options.fps||30))) return;
        root.StudioMediaPresenter.draw(surface,media.image.bitmap,box,
          { ...media.treatment, device:'none' },actual,options.reducedMotionPreview,undefined,Boolean(media.image.seek),media.image.vector);
      },options.reducedMotionPreview);
    }
    if (data.chart) {
      const stage = root.StudioSceneActions.stageBox(width,height,data.chart);
      const progress = Math.max(0,Math.min(1,frame/Math.max(1,duration*.72)));
      const result = root.StudioChartComponents?.paint(ctx,data.chart,stage,progress,palette,options.reducedMotionPreview,options.locale);
      if (result && !result.ok) resolved.warnings.push(...result.errors.map(type=>({type,roles:['chart']})));
    }
    const replacesVisual = Boolean(scene?.replaceVisual || data.chart);
    nodes.sort((a, b) => (a.type === 'text' ? 10 : a.z) - (b.type === 'text' ? 10 : b.z));
    const variant = shot.customData.aspectLayout;
    const focal = focusAt(variant,frame);
    for (const node of nodes) {
      const isCaption = node.id === 'caption';
      const beat = node.id==='title' && Number.isInteger(shot.customData.titleBeatFrame) ? shot.customData.titleBeatFrame : null;
      if (beat!==null && localFrame<beat) continue;
      const progress = beat===null ? actual : (localFrame-beat)/Math.max(1,duration-1);
      if (replacesVisual && node.id !== 'title' && !isCaption) continue;
      if (replacesVisual && node.id === 'title') node.box = [6,5,88,15];
      if (node.id === 'prop' && !node.assetId && node.visual === undefined && root.StudioChoreography.replacesProp(shot)) continue;
      if (options.hideText && node.type === 'text') continue;
      if (footage && node.id === 'visual') continue;
      const index = Number(node.id.at(-1));
      const progressive = direction && data.intent === 'diagram' && (node.id === 'links' || Number.isInteger(index));
      const delay = spotlight ? ({ title: .025, underline: .05, visual: .02 })[node.id] ?? 0 : progressive ? (node.id === 'links' ? direction.stagger : index ? direction.stagger * (index + 1) : 0) : entry.entrance === 'sequence' && Number.isInteger(index) ? index * .075 :
        entry.entrance === 'reveal' && node.id === 'prop' ? .17 : entry.entrance === 'snap' ? .045 : 0;
      const entrance = Math.max(0, Math.min(1, (progress - delay) / (entry.entrance === 'snap' ? .07 : direction?.pace || .18)));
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
      const drift = direction ? Math.min(travel * 1.2, Math.max(0, 100 - bx - bw)) : travel * 2.4;
      const drop = direction && !isCaption ? Math.min((1 - tween) * 1.4, Math.max(0, 85 - by - bh)) : (1 - tween) * 3;
      const x = width * (bx + drift) / 100;
      const lane = isCaption ? captionClip : compositionClip;
      const offset = node.id==='title' ? variant?.titleOffset : isCaption ? variant?.captionOffset : undefined;
      const baseY = height * (by + drop) / 100;
      const y = Number.isFinite(offset) ? Math.max(lane.y,Math.min(lane.y+lane.height-h,baseY+height*offset/100)) : baseY;
      ctx.save();
      ctx.beginPath();
      ctx.rect(lane.x, lane.y, lane.width, lane.height);
      ctx.clip();
      const bounds = { x, y, width: w, height: h };
      root.StudioLayoutComposition.drawMotionLayer(ctx, states, node.id, bounds, () => {
        ctx.globalAlpha *= progressive || spotlight && !isCaption ? tween : entry.entrance === 'reveal' && node.id === 'prop' ? tween : .38 + .62 * tween;
        const color = state?.color || node.fill || palette[node.color];
        if (node.type === 'text') {
          const track = isCaption ? 'caption' : node.id === 'action' ? 'cta' : 'title';
          const type = shot.customData.typography?.[node.id] || (track === 'cta' ? shot.customData.typography?.cta : undefined);
          const typeScale = unit * 720 / 1080 * (direction && aspect === '9:16' ? 1.14 : 1);
          const captionLocal = isCaption && !type;
          const textFrame = captionLocal ? localFrame : frame;
          const cue = { ...root.StudioKineticType.cue(type, track, captionLocal ? shot.durationFrames : duration, 310), content: node.value, singleLine: node.id === 'value', preserveWords: aspect === '9:16' && node.id === 'title' };
          const segments = captionLocal ? shot.customData.captionSegments : null;
          const segment = segments?.find(item=>localFrame>=item.startFrame && localFrame<item.endFrame);
          if (segments) cue.content = segment?.text ?? '';
          const authoredWindow = captionLocal ? segment ?? shot.customData.captionWindow : null;
          if (Number.isInteger(authoredWindow?.startFrame) && Number.isInteger(authoredWindow?.endFrame)) {
            cue.startFrame = Math.max(0,Math.min(shot.durationFrames-1,authoredWindow.startFrame));
            cue.endFrame = Math.max(cue.startFrame+1,Math.min(shot.durationFrames,authoredWindow.endFrame));
          }
          const emphasis = captionLocal && shot.customData.captionEmphasis?.find(item=>
            localFrame>=item.startFrame && localFrame<item.endFrame);
          if (emphasis) {
            cue.phrase = emphasis.text;
            cue.spanStyle = emphasis.style ?? 'underline';
            if (emphasis.occurrence!==undefined) {
              const offsets = root.StudioVisualRecipe.captionPhraseOffsets(cue.content,cue.phrase);
              const offset = offsets[emphasis.occurrence-1];
              if (offset!==undefined) {
                const normalizedLength = end=>cue.content.slice(0,end).trimStart().replace(/\s+/gu,' ').length;
                cue.spanRange = [normalizedLength(offset),normalizedLength(offset+cue.phrase.length)];
              } else cue.phrase = '';
            }
          }
          if (captionLocal && shot.customData.captionStyle === 'outline') cue.contrast = 'outline';
          if (captionLocal && shot.customData.captionStyle === 'pattern') cue.backdrop = 'pattern';
          if (!type) Object.assign(cue, { size: Math.max(22, node.size) * 1.5, weight: node.size >= 45 ? 700 : 400, lineHeight: 1.12 });
          if (scene?.stageMode==='illustration'&&node.id==='title'&&!type) cue.size=Math.min(cue.size,52);
          if (!type && !isCaption) cue.family = shot.customData.brandFont ?? direction?.family ?? cue.family;
          if (options.reducedMotionPreview) cue.effect = 'none';
          const box = { x: x + 6 * unit, y, width: w - 12 * unit, height: h };
          const on = textFrame >= cue.startFrame && textFrame < cue.endFrame && cue.content.trim();
          const dark = lightDirection ? palette.surface : '#0d1918';
          if (isCaption && on && cue.contrast === 'panel') {
            if (cue.backdrop === 'pattern') root.StudioLayoutComposition.drawCaptionPattern(ctx, bounds, lightDirection ? [dark, palette.shade, palette.background] : [dark, '#172c29', '#203b37'], unit);
            else {
              ctx.fillStyle = dark;
              ctx.beginPath();
              ctx.roundRect(x, y, w, h, Math.min(10 * unit, h / 4));
              ctx.fill();
            }
          }
          const geometry = root.StudioTextLayout.layout(ctx, cue, box, typeScale, node.align);
          if (cue.content.trim()) {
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
            const timing = root.StudioLayoutComposition.captionTiming(cue.content, cue.endFrame - cue.startFrame, options.fps || 30, options.locale || 'en');
            if (timing.available < timing.recommended) resolved.warnings.push({ type: 'timing', roles: [node.id], ...timing });
          }
          root.StudioTextLayout.draw(ctx, cue, box, typeScale, node.align, textFrame,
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
          const rig = shot.customData.motion?.puppet === 'parrot' && ['parrot', 'reaction'].includes(node.glyph) && !node.assetId && node.visual === undefined;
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
          if (spotlight && !node.assetId) {
            drawEmblem(ctx, node, rigBox, palette, idle ? 1 : actual, time, seed);
            return;
          }
          if (node.visual !== undefined) {
            if (node.visual && root.StudioProceduralCatalog.valid(node.visual)) {
              root.StudioProceduralCatalog.draw(ctx, node.visual, rigBox, palette.accent);
            } else if (node.visual) resolved.warnings.push({ type:'missing', roles:[node.id] });
            return;
          }
          if (image?.ready && !image.ready(footageTime(frame,node,options.fps||30))) {
            resolved.warnings.push({ type: 'preparingMedia', roles: [node.id] });
            return;
          }
          if (image && image.id === node.assetId) {
            if (lightDirection && image.vector && !node.treatment?.device?.match(/^(browser|laptop|phone)$/)) {
              ctx.fillStyle = palette.ink;
              ctx.beginPath();
              ctx.roundRect(mx, my, mw, mh, Math.min(mw,mh)*.045);
              ctx.fill();
            }
            if (node.atlas && !root.StudioPoseAtlas.fits(node.atlas,image.bitmap)) {
              resolved.warnings.push({ type:'atlasGrid', roles:[node.id] });
            }
            const hasFocal = Number.isFinite(focal?.focalX) || Number.isFinite(focal?.focalY);
            const treatment = hasFocal && !node.atlas ? {
              ...node.treatment,fit:'cover',
              focalX:Math.max(0,Math.min(1,focal.focalX ?? .5)),
              focalY:Math.max(0,Math.min(1,focal.focalY ?? .5))
            } : node.treatment;
            if (treatment || node.atlas) {
              const role = reaction && actual >= .22 ? 'react' : speaking ? 'talk' : 'idle';
              const { source, pivot } = root.StudioPoseAtlas.resolve(ctx, image.seek ? undefined : node.atlas, image.bitmap, role, actual);
              const scale = root.StudioMediaPresenter.draw(ctx, source, rigBox, treatment, actual, options.reducedMotionPreview, pivot, Boolean(image.seek), image.vector, Boolean(direction));
              if (!image.vector && scale > 1.05) resolved.warnings.push({ type: 'upscale', roles: [node.id] });
            } else {
              const crop = root.StudioFocalCrop.fit(image.bitmap.width, image.bitmap.height, rigBox, 'contain');
              ctx.drawImage(image.bitmap, crop.x, crop.y, crop.width, crop.height);
              if (!image.vector && crop.scale > 1.05) resolved.warnings.push({ type: 'upscale', roles: [node.id] });
            }
          } else {
            if (node.assetId || node.requiredMedia) resolved.warnings.push({ type: 'missing', roles: [node.id] });
            if (node.requiredMedia) return;
            const ratio = ['parrot', 'reaction', 'key', 'silhouette', 'portrait'].includes(node.glyph) ? 1 : 1.42;
            const fw = Math.min(mw, mh * ratio);
            const fh = Math.min(mh, mw / ratio);
            draw(ctx, node.glyph, mx + (mw - fw) / 2, my + (mh - fh) / 2, fw, fh, color, palette, {
              mirror: node.id === 'reply',
              startled: !reaction || actual >= .22 || idle
            });
          }
        } else {
          if (progressive && node.id === 'links') {
            ctx.beginPath();
            ctx.rect(x, y, w, h * tween);
            ctx.clip();
          }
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

  function rasterDimensions(bytes, mime) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tag = (offset,n) => String.fromCharCode(...bytes.subarray(offset,offset+n));
    if (mime === 'image/png' && bytes.length >= 33 &&
      [137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n) && tag(12,4)==='IHDR') {
      return [view.getUint32(16),view.getUint32(20)];
    }
    if (mime === 'image/jpeg' && view.byteLength >= 4 && view.getUint16(0)===0xffd8) {
      for (let offset=2; offset+3<bytes.length;) {
        if (bytes[offset++]!==0xff) break;
        while (bytes[offset]===0xff) offset++;
        const marker=bytes[offset++];
        if (marker===0xda || marker===0xd9 || offset+2>bytes.length) break;
        const length=view.getUint16(offset);
        if (length<2 || offset+length>bytes.length) break;
        if (marker>=0xc0 && marker<=0xcf && ![0xc4,0xc8,0xcc].includes(marker) && length>=7) {
          return [view.getUint16(offset+5),view.getUint16(offset+3)];
        }
        offset+=length;
      }
    }
    if (mime==='image/webp' && tag(0,4)==='RIFF' && tag(8,4)==='WEBP' && view.byteLength>=30) {
      const kind=tag(12,4);
      const length=view.getUint32(16,true);
      if (length+20<=bytes.length) {
        if (kind==='VP8X' && length>=10) {
          const u24=i=>bytes[i]+256*bytes[i+1]+65536*bytes[i+2];
          return [1+u24(24),1+u24(27)];
        }
        if (kind==='VP8 ' && length>=10 && bytes[23]===0x9d && bytes[24]===1 && bytes[25]===0x2a) {
          return [view.getUint16(26,true)&0x3fff,view.getUint16(28,true)&0x3fff];
        }
        if (kind==='VP8L' && length>=5 && bytes[20]===0x2f) {
          const bits=view.getUint32(21,true);
          return [1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];
        }
      }
    }
    throw new TypeError('Raster format and file header differ');
  }

  async function decode(bytes, mime) {
    if (mime === 'image/svg+xml') return root.StudioLocalMedia.svgImage(bytes);
    const [width,height] = rasterDimensions(bytes,mime);
    if (!width || !height || width*height>24e6) throw new Error('Image dimensions exceed limits');
    // Decode a still bitmap so animated raster containers cannot advance on wall-clock time.
    const bitmap = await createImageBitmap(new Blob([bytes], { type: mime }));
    if (bitmap.width * bitmap.height > 24e6) {
      bitmap.close();
      throw new Error('Image too large');
    }
    return bitmap;
  }

  function mediaNodes(project) {
    return (project.shots || []).flatMap(shot => (dataFor(shot)?.children || []).filter(node => node.type === 'media'));
  }

  const decodedPixelBudget = 64000000;

  function canAttach(project, node, media) {
    const nodes = mediaNodes(project);
    if (media.modelMotion && nodes.filter(candidate=>candidate!==node && images.get(candidate)?.modelMotion).length>=2) {
      return false;
    }
    const pixels = nodes.reduce((sum, candidate) => {
      const bitmap = images.get(candidate)?.bitmap;
      return candidate !== node && bitmap ? sum + bitmap.width * bitmap.height : sum;
    }, media.bitmap.width * media.bitmap.height);
    return pixels <= decodedPixelBudget;
  }

  const brandLogos = new WeakMap();

  function drawBrandLogo(ctx,project,width,height) {
    const logo = brandLogos.get(project);
    if (!logo || project.brandMode==='unbranded') return;
    const unit = Math.min(width,height);
    const scale = Math.min(unit*.13/logo.width,unit*.065/logo.height);
    const logoWidth = logo.width*scale;
    const logoHeight = logo.height*scale;
    const inset = unit*.045;
    const pad = unit*.009;
    const x = width-inset-logoWidth;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x-pad,inset-pad,logoWidth+pad*2,logoHeight+pad*2);
    ctx.drawImage(logo,x,inset,logoWidth,logoHeight);
    ctx.restore();
  }

  async function restore(project, blobs) {
    const logoId = project.brandLogoAssetId;
    if (logoId) {
      const asset = (project.assets || []).find(item=>item.id===logoId);
      const source = blobs.get(logoId);
      if (!source || source.byteLength>2*1024*1024 || asset?.mimeType!=='image/png' ||
        root.StudioAssetRegistry?.rightsStatus(asset.rights)!=='recorded') {
        throw new Error('NEEDS_LOGO_ASSET');
      }
      const bitmap = await decode(source,asset.mimeType);
      if (bitmap.width>2048 || bitmap.height>2048) {
        bitmap.close();
        throw new Error('LOGO_SIZE_LIMIT');
      }
      brandLogos.get(project)?.close();
      brandLogos.set(project,bitmap);
    }
    const assets = new Map((project.assets || []).map(asset => [asset.id, asset]));
    for (const node of mediaNodes(project)) {
      const id = node.assetId;
      const bytes = blobs.get(id);
      const asset = assets.get(id);
      if (!bytes || !root.StudioLocalMedia.types.test(asset?.mimeType)) continue;
      try {
        const media = await load(bytes, asset.mimeType, node.modelStage, node.modelLight, node.modelRoughness, node.modelAction, node.modelMaterialOverrides, node.modelScene);
        if (node.assetId === id && canAttach(project, node, media)) setImage(node, media);
        else media.close();
      } catch {
        // The missing-media notice remains actionable when replacement media cannot be decoded.
      }
    }
  }

  async function load(bytes, mime, modelStage, modelLight, modelRoughness, modelAction, modelMaterialOverrides, modelScene) {
    const video = mime.startsWith('video/');
    if (bytes.length > (video ? 48 : 15) * 1024 * 1024) throw new Error('Media exceeds its size limit');
    if (video) {
      const source = await root.StudioLocalMedia.videoSource(bytes, mime);
      return { bitmap: source.frame, seek: source.seek, ready: source.ready, duration: source.duration, close: source.close };
    }
    if (mime === 'image/svg+xml') {
      const { image, width, height } = await root.StudioLocalMedia.svgSource(bytes);
      return { bitmap: image, width, height, vector: true, close: () => image.removeAttribute('src') };
    }
    if (mime.startsWith('model/')) return root.StudioModelPoster.load(bytes,mime,modelStage,modelLight,modelRoughness,modelAction,modelMaterialOverrides,modelScene);
    const bitmap = await decode(bytes,mime);
    return { bitmap, close: () => bitmap.close() };
  }

  function frameTasks(project,frame,fps,reducedMotionPreview=false) {
    const tasks = [];
    for (const shot of project.shots || []) {
      const local = frame - shot.startFrame;
      if (local < 0 || local >= shot.durationFrames) continue;
      for (const node of dataFor(shot)?.children || []) {
        const media = images.get(node);
        if (media?.seek && media.id === node.assetId) {
          const time = Number.isFinite(media.duration)
            ? footageTime(local+(shot.customData.motionWindow?.offset ?? 0),node,fps)
            : local/fps;
          const task = media.seek(time,{reducedMotionPreview,duration:(shot.durationFrames-1)/fps});
          if (task) tasks.push(task);
        }
      }
    }
    return tasks.length ? Promise.all(tasks) : null;
  }

  function clearImage(node) {
    images.get(node)?.close();
    images.delete(node);
  }

  function setImage(node, media) {
    clearImage(node);
    const source = media.bitmap ? media : { bitmap: media, close: () => media.close() };
    images.set(node, { ...source, id: node.assetId });
  }

  root.StudioShotComposition = { dataFor, aspectFor, render, restore, decode, load, frameTasks, clearImage, setImage, canAttach, mediaNodes,drawBrandLogo,
    release: project => {
      mediaNodes(project).forEach(clearImage);
      brandLogos.get(project)?.close();
      brandLogos.delete(project);
    },
    bitmapFor: node => images.get(node)?.bitmap,
    modelMaterials: node => images.get(node)?.materials ?? [],
    modelActions: node => images.get(node)?.actions ?? [],
    footageDuration: node => images.get(node)?.duration,
    hasImage: node => images.get(node)?.id === node.assetId };
})(window);
