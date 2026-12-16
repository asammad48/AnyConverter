(function (root) {
  'use strict';

  const ranges = {
    focalX: [0, 1, .5], focalY: [0, 1, .5], radius: [0, .3, 0],
    maskX: [0, 1, .5], maskY: [0, 1, .5], maskWidth: [.2, 1, 1], maskHeight: [.2, 1, 1],
    safe: [0, .2, 0], shadow: [0, 1, 0], glare: [0, .65, 0],
    parallax: [0, .18, 0], vignette: [0, .85, 0],
    grain: [0, .45, 0], separation: [0, .9, 0], overlayStart: [0, 1, 0], overlayEnd: [0, 1, 1], stroke: [0, .04, 0]
  };
  const choices = {
    fit: ['contain', 'cover'], mask: ['rectangle', 'ellipse'], device: ['none', 'laptop', 'phone', 'browser'],
    look: ['original', 'monochrome', 'warm', 'cool', 'contrast', 'duotone', 'toon']
  };
  const filters = {
    original: 'none', monochrome: 'grayscale(1)', warm: 'sepia(.5) saturate(1.25)',
    cool: 'sepia(.45) hue-rotate(155deg) saturate(1.15)', contrast: 'contrast(1.32) saturate(1.28)'
  };

  function valid(settings) {
    if (settings === undefined) return true;
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return false;
    return Object.entries(settings).every(([key, value]) => {
      if (Object.hasOwn(ranges, key)) return Number.isFinite(value) && value >= ranges[key][0] && value <= ranges[key][1];
      if (Object.hasOwn(choices, key)) return choices[key].includes(value);
      return key === 'frameColor' && typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
    });
  }

  const effectCache = new WeakMap();
  const effectCanvases = new WeakMap();
  const noisePatterns = new WeakMap();
  const vectorEffects = new WeakMap();

  function treatedPixels(ctx, source, settings, live, vectorSize) {
    if (!settings.separation && !['duotone', 'toon'].includes(settings.look)) return source;
    const vector = Boolean(vectorSize);
    const cached = vector ? vectorEffects.get(ctx) : effectCache.get(source);
    const width = vector ? vectorSize.width : source.width;
    const height = vector ? vectorSize.height : source.height;
    const scale = Math.min(1, (vector ? 4096 : live ? 1280 : 2560) / Math.max(width,height),
      vector ? Math.sqrt(4000000 / (width * height)) : 1);
    const w = Math.max(1,Math.round(width * scale));
    const h = Math.max(1,Math.round(height * scale));
    const key = `${settings.look}:${settings.separation}:${w}:${h}`;
    if (!live && cached?.key === key && (!vector || cached.source === source)) return cached.canvas;
    const canvas = vector && cached ? cached.canvas : live && effectCanvases.has(source)
      ? effectCanvases.get(source) : ctx.canvas.ownerDocument.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const brush = canvas.getContext('2d', { willReadFrequently: true });
    brush.drawImage(source, 0, 0, canvas.width, canvas.height);
    const pixels = brush.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = pixels;
    const [red, green, blue] = data;
    const threshold = settings.separation * 210;
    for (let index = 0; index < data.length; index += 4) {
      const r = data[index], g = data[index + 1], b = data[index + 2];
      if (threshold) {
        const distance = Math.abs(r - red) + Math.abs(g - green) + Math.abs(b - blue);
        data[index + 3] *= Math.max(0, Math.min(1, (distance - threshold * .55) / (threshold * .45)));
      }
      if (settings.look === 'duotone') {
        const light = (r * .2126 + g * .7152 + b * .0722) / 255;
        data[index] = 24 + light * 225;
        data[index + 1] = 43 + light * 187;
        data[index + 2] = 63 + light * 117;
      }
      if (settings.look === 'toon') {
        data[index] = Math.round(r / 51) * 51;
        data[index + 1] = Math.round(g / 51) * 51;
        data[index + 2] = Math.round(b / 51) * 51;
      }
    }
    brush.putImageData(pixels, 0, 0);
    if (vector) vectorEffects.set(ctx, { key, canvas, source });
    else if (live) effectCanvases.set(source, canvas);
    else effectCache.set(source, { key, canvas });
    return canvas;
  }

  function grain(ctx, box, amount) {
    if (!noisePatterns.has(ctx)) {
      const tile = ctx.canvas.ownerDocument.createElement('canvas');
      tile.width = tile.height = 64;
      const brush = tile.getContext('2d');
      const pixels = brush.createImageData(tile.width, tile.height);
      let seed = 307;
      for (let index = 0; index < pixels.data.length; index += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const shade = seed >>> 24;
        pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = shade;
        pixels.data[index + 3] = 160;
      }
      brush.putImageData(pixels, 0, 0);
      noisePatterns.set(ctx, ctx.createPattern(tile, 'repeat'));
    }
    ctx.save();
    ctx.globalAlpha *= amount;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = noisePatterns.get(ctx);
    ctx.fillRect(box.x, box.y, box.width, box.height);
    ctx.restore();
  }

  function draw(ctx, source, box, authored, progress, reduced, pivot, live = false, vector = false, adaptiveFrame = false) {
    const settings = Object.assign(Object.fromEntries(Object.entries(ranges).map(([key, range]) => [key, range[2]])),
      { fit: 'contain', device: 'none', look: 'original', frameColor: '#202b34' }, authored);
    const unit = Math.min(box.width, box.height);
    const active = progress >= settings.overlayStart && progress <= settings.overlayEnd;
    ctx.save();
    if (settings.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,' + settings.shadow * .66 + ')';
      ctx.shadowBlur = unit * .10;
      ctx.shadowOffsetY = unit * .05;
      ctx.fillStyle = settings.frameColor;
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.width, box.height, unit * settings.radius);
      ctx.fill();
      ctx.shadowColor = 'transparent';
    }
    const sourceWidth = source.videoWidth || source.width;
    const sourceHeight = source.videoHeight || source.height;
    const screen = root.StudioMockups.draw(ctx, box, active ? settings.device : 'none', settings.frameColor, sourceWidth / sourceHeight, adaptiveFrame);
    const inset = Math.min(screen.width, screen.height) * settings.safe;
    const target = { x: screen.x + inset, y: screen.y + inset, width: screen.width - 2 * inset, height: screen.height - 2 * inset };
    const motion = reduced || settings.fit !== 'cover' ? 0 : settings.parallax;
    const easing = (1 - Math.cos(Math.PI * progress)) / 2;
    const focalX = Math.max(0, Math.min(1, settings.focalX + (easing - .5) * motion));
    const crop = root.StudioFocalCrop.fit(sourceWidth, sourceHeight,
      target, settings.fit, pivot?.[0] ?? focalX, pivot?.[1] ?? settings.focalY, 1 + motion);
    if (pivot && settings.fit === 'contain') {
      crop.x = target.x + Math.max(0, Math.min(target.width - crop.width, target.width / 2 - pivot[0] * crop.width));
      crop.y = target.y + Math.max(0, Math.min(target.height - crop.height, target.height / 2 - pivot[1] * crop.height));
    }
    const maskW = target.width * settings.maskWidth;
    const maskH = target.height * settings.maskHeight;
    const maskX = target.x + Math.max(0, Math.min(target.width - maskW, (target.width - maskW) * settings.maskX));
    const maskY = target.y + Math.max(0, Math.min(target.height - maskH, (target.height - maskH) * settings.maskY));
    ctx.beginPath();
    if (settings.mask === 'ellipse') {
      ctx.ellipse(maskX + maskW / 2, maskY + maskH / 2,
        maskW / 2, maskH / 2, 0, 0, Math.PI * 2);
    } else {
      ctx.roundRect(maskX, maskY, maskW, maskH, Math.min(unit * settings.radius, maskW / 2, maskH / 2));
    }
    ctx.clip();
    ctx.filter = filters[settings.look] || 'none';
    const transform = vector && ctx.getTransform();
    const vectorSize = transform && {
      width: crop.width * Math.hypot(transform.a,transform.b),
      height: crop.height * Math.hypot(transform.c,transform.d)
    };
    ctx.drawImage(treatedPixels(ctx, source, settings, live, vectorSize), crop.x, crop.y, crop.width, crop.height);
    ctx.filter = 'none';
    if (settings.grain) grain(ctx, target, settings.grain);
    if (settings.vignette) {
      const cx = target.x + target.width / 2;
      const cy = target.y + target.height / 2;
      const edge = Math.hypot(target.width, target.height) / 2;
      const shade = ctx.createRadialGradient(cx, cy, edge * .25, cx, cy, edge);
      shade.addColorStop(0, 'transparent');
      shade.addColorStop(1, 'rgba(0,0,0,' + settings.vignette + ')');
      ctx.fillStyle = shade;
      ctx.fillRect(target.x, target.y, target.width, target.height);
    }
    if (active && settings.glare) {
      const gloss = ctx.createLinearGradient(target.x, target.y, target.x + target.width * .65, target.y + target.height);
      gloss.addColorStop(0, 'rgba(255,255,255,' + settings.glare + ')');
      gloss.addColorStop(.45, 'transparent');
      ctx.fillStyle = gloss;
      ctx.fillRect(target.x, target.y, target.width, target.height);
    }
    if (settings.stroke) {
      ctx.strokeStyle = settings.frameColor;
      ctx.lineWidth = unit * settings.stroke * 2;
      ctx.stroke();
    }
    ctx.restore();
    return crop.scale;
  }

  root.StudioMediaPresenter = { ranges, choices, valid, draw };
})(window);
