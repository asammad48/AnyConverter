(function (root) {
  'use strict';
  const registry = root.StudioShotRegistry;
  const images = new WeakMap();
  const validated = new WeakMap();
  const layouts = new Map();
  const { draw } = root.StudioShotIllustrations;

  function dataFor(shot) {
    const data = shot?.customData?.gallery;
    if (!data || typeof data !== 'object') return null;
    if (!validated.has(data)) validated.set(data, registry.read(data));
    return validated.get(data);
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
      return layout;
    });
    const palette = { ...data.palette, dark: '#101c17' };
    const unit = aspect === '9:16' ? width / 870 : Math.min(width / 1280, height / 720);
    const actual = frame / Math.max(1, shot.durationFrames - 1);
    ctx.save();
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, width, height);
    nodes.sort((a, b) => (a.type === 'text' ? 10 : a.z) - (b.type === 'text' ? 10 : b.z));
    for (const node of nodes) {
      const isCaption = node.id === 'caption';
      if (options.hideText && node.type === 'text') continue;
      const index = Number(node.id.at(-1));
      const delay = entry.entrance === 'sequence' && Number.isInteger(index) ? index * .075 :
        entry.entrance === 'reveal' && node.id === 'prop' ? .17 : entry.entrance === 'snap' ? .045 : 0;
      const entrance = Math.max(0, Math.min(1, (actual - delay) / (entry.entrance === 'snap' ? .07 : .18)));
      const idle = options.reducedMotionPreview || isCaption || entry.entrance === 'hold';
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
      const x = width * (bx + (moving ? actual * 1.6 : 0)) / 100;
      const y = height * (by + (1 - tween) * 3) / 100;
      ctx.save();
      if (!isCaption) {
        ctx.beginPath();
        ctx.rect(0, 0, width, height * .85);
        ctx.clip();
      }
      ctx.globalAlpha = entry.entrance === 'reveal' && node.id === 'prop' ? tween : .38 + .62 * tween;
      const color = palette[node.color];
      if (node.type === 'text') {
        if (isCaption && node.value) {
          ctx.fillStyle = '#0d1918';
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, Math.min(10 * unit, h / 4));
          ctx.fill();
        }
        root.StudioLayoutComposition.text(ctx, node.value, { x: x + 6 * unit, y, width: w - 12 * unit, height: h },
          node.size, node.size >= 45 ? 800 : 600, color, unit, node.align);
      } else if (node.type === 'media') {
        const scale = node.scale * (moving ? 1 + actual * .055 : 1)
          * (1 + .075 * recoil + (speaking ? .034 * Math.sin(actual * 44) ** 2 : 0));
        const mw = w * scale;
        const mh = h * scale;
        const mx = x + (w - mw) / 2 + width * node.x / 100;
        const my = y + (h - mh) / 2 + height * node.y / 100;
        const image = node.image;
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
      ctx.restore();
    }
    ctx.restore();
    return null;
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
