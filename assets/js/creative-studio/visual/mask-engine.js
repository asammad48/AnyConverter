(function (root) {
  'use strict';

  const images = new WeakMap();
  function setImage(join, image) {
    images.set(join, image);
  }

  function reveal(ctx, incoming, matte, join, progress, w, h) {
    const mask = matte.getContext('2d');
    mask.clearRect(0, 0, w, h);
    const vertical = join.direction === 'up' || join.direction === 'down';
    const reverse = join.direction === 'left' || join.direction === 'up';
    const span = vertical ? h : w;
    const edge = progress * span;
    mask.fillStyle = '#fff';
    mask.save();
    if (join.type === 'shape' || join.type === 'occlusion') {
      const image = images.get(join);
      if (join.mask === 'image' && image) {
        const scale = Math.max(w / image.width, h / image.height) * progress * 2.2;
        mask.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2,
          image.width * scale, image.height * scale);
      } else if (join.mask === 'gradient') {
        const radius = Math.hypot(w, h) * progress;
        const gradient = mask.createRadialGradient(w / 2, h / 2, radius * .77, w / 2, h / 2, radius);
        gradient.addColorStop(0, '#fff');
        gradient.addColorStop(1, '#fff0');
        mask.fillStyle = gradient;
        mask.fillRect(0, 0, w, h);
      } else {
        const cx = join.type === 'occlusion' ? (reverse ? 1 - progress : progress) * w : w / 2;
        mask.beginPath();
        mask.roundRect(cx - w * progress, h * (.5 - progress), w * progress * 2, h * progress * 2, Math.min(w, h) * .1);
        mask.fill();
      }
    } else {
      if (reverse) {
        mask.translate(vertical ? 0 : w, vertical ? h : 0);
        mask.scale(vertical ? 1 : -1, vertical ? -1 : 1);
      }
      const soft = join.type === 'smear' ? Math.min(48, span * .05) : 0;
      if (soft) {
        const gradient = mask.createLinearGradient(vertical ? 0 : edge - soft, vertical ? edge - soft : 0,
          vertical ? 0 : edge + soft, vertical ? edge + soft : 0);
        gradient.addColorStop(0, '#fff');
        gradient.addColorStop(.45, '#fffc');
        gradient.addColorStop(.72, '#fff5');
        gradient.addColorStop(1, '#fff0');
        mask.fillStyle = gradient;
      }
      mask.fillRect(0, 0, vertical ? w : edge + soft, vertical ? edge + soft : h);
    }
    mask.restore();
    mask.save();
    mask.globalCompositeOperation = 'source-in';
    mask.drawImage(incoming, 0, 0);
    mask.restore();
    ctx.drawImage(matte, 0, 0);
  }

  root.StudioMaskEngine = { reveal, setImage, hasImage: join => images.has(join), copyImage: (from, to) => images.set(to, images.get(from)) };
})(typeof window === 'undefined' ? globalThis : window);
