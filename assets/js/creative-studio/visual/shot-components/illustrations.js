(function (root) {
  'use strict';

  // SVG path data for the architectural planes and blocked silhouette.
  const suspensePaths = new Map(Object.entries({
    floor: 'M0 100 L35 58 L63 58 L100 100',
    leftWall: 'M0 0 L35 40 L35 58 L0 100',
    rightWall: 'M100 0 L63 40 L63 58 L100 100',
    beam: 'M21 0 L33 0 L82 93 L19 93',
    beamCore: 'M29 0 L31 0 L67 93 L40 93',
    figure: 'M35 45 L63 45 L78 65 L84 98 L18 98 L21 65'
  }).map(([key, data]) => [key, new Path2D(data)]));

  function draw(ctx, glyph, x, y, width, height, color, palette, state = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width / 100, height / 100);
    if (state.mirror) {
      ctx.translate(100, 0);
      ctx.scale(-1, 1);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const path = (points, fill, stroke, weight = 1) => {
      ctx.beginPath();
      points.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
    };
    const paintPath = (key, fill, stroke) => {
      const outline = suspensePaths.get(key);
      ctx.fillStyle = fill;
      ctx.fill(outline);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.stroke(outline);
      }
    };
    const circle = (cx, cy, rx, ry, fill, stroke) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    };
    const rect = (px, py, w, h, fill, radius = 0) => {
      ctx.beginPath();
      ctx.roundRect(px, py, w, h, radius);
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const { background, surface, shade, ink, muted } = palette;
    switch (glyph) {
      case 'panel': rect(0, 0, 100, 100, color, 4); break;
      case 'rule': rect(0, 0, 100, 100, color); break;
      case 'arrow':
        path([[12, 50], [85, 50], [57, 23], [85, 50], [57, 77]], null, color, 7);
        break;
      case 'dot': circle(50, 50, 49, 49, color); break;
      case 'rings':
        [27, 37, 46].forEach(radius => circle(50, 50, radius, radius, null, color));
        break;
      case 'orbit':
        circle(50, 50, 44, 46, null, shade);
        circle(50, 50, 35, 37, null, muted);
        circle(50, 50, 23, 24, surface, color);
        path([[5, 50], [95, 50]], null, shade);
        path([[50, 4], [50, 96]], null, shade);
        path([[38, 53], [47, 64], [66, 38]], null, color, 4);
        circle(80, 30, 4, 4, color);
        break;
      case 'files':
        [0, 1, 2].forEach(i => {
          const left = 9 + i * 21;
          const top = [26, 12, 35][i];
          path([[left, top], [left + 24, top], [left + 34, top + 12], [left + 34, top + 57], [left, top + 57], [left, top]], shade, color, 1.6);
          for (let row = 0; row < 3; row++) rect(left + 6, top + 23 + row * 8, 19 - row * 3, 2, i === 2 ? color : muted);
        });
        break;
      case 'device':
        rect(2, 6, 96, 88, shade, 7);
        rect(6, 11, 88, 77, background, 4);
        rect(6, 11, 88, 13, surface, 4);
        [12, 18, 24].forEach(px => circle(px, 17, 1.3, 1.7, color));
        rect(10, 29, 24, 53, surface, 2);
        rect(39, 31, 50, 30, surface, 2);
        path([[44, 55], [53, 46], [64, 51], [80, 38]], null, color, 2.5);
        rect(40, 68, 41, 3, muted);
        rect(40, 76, 26, 3, color);
        break;
      case 'quote':
        path([[12, 65], [12, 37], [35, 16], [44, 27], [30, 42], [43, 42], [43, 65]], color);
        path([[52, 65], [52, 37], [75, 16], [84, 27], [70, 42], [83, 42], [83, 65]], color);
        break;
      case 'links':
        path([[50, 28], [50, 56], [22, 56], [22, 70]], null, color, 1.6);
        path([[50, 56], [78, 56], [78, 70]], null, color, 1.6);
        [22, 78].forEach(px => circle(px, 70, 2.6, 3.5, color));
        break;
      case 'portrait':
        circle(50, 48, 43, 45, surface, color);
        circle(50, 36, 18, 20, muted);
        path([[16, 72], [26, 59], [42, 53], [58, 53], [74, 59], [84, 72], [69, 88], [30, 88]], color);
        break;
      case 'reaction':
      case 'parrot': {
        const startled = glyph === 'reaction' && state.startled !== false;
        path([[22, 66], [14, 92], [29, 99], [50, 83], [56, 59]], '#19816d');
        circle(49, 68, 31, 25, '#53a87a');
        circle(41, 72, 15, 13, '#286d67');
        circle(53, 42, 28, 34, '#e9a348');
        path([[29, 29], [32, 13], [42, 20], [49, 7], [54, 21], [69, 14], [65, 31]], '#ce6241');
        circle(61, 43, startled ? 16 : 13, startled ? 16 : 12, '#f9e9cd');
        circle(startled ? 64 : 65, 44, 5, 6, '#201f25');
        circle(66, 42, 1.8, 1.9, ink);
        path([[76, 43], [93, 48], [99, 60], [89, 68], [77, 56]], '#f4cb66', '#292630', 2);
        if (startled) path([[75, 61], [91, 72], [79, 77]], '#352936');
        break;
      }
      case 'corridor':
        paintPath('floor', shade);
        paintPath('leftWall', surface);
        paintPath('rightWall', surface);
        rect(44, 32, 13, 34, color);
        rect(45, 34, 10, 31, background);
        rect(54, 35, 2, 31, color);
        for (let i = 0; i < 3; i++) {
          const edge = 4 + 11 * i;
          path([[edge, edge], [edge, 95 - edge]], null, shade, .7);
          path([[100 - edge, edge], [100 - edge, 95 - edge]], null, shade, .7);
        }
        break;
      case 'beam':
        paintPath('beam', surface);
        paintPath('beamCore', shade);
        path([[0, 93], [100, 93]], null, color, .65);
        break;
      case 'silhouette':
        circle(49, 29, 16, 18, background);
        paintPath('figure', background, muted);
        break;
      case 'key':
        circle(35, 40, 20, 23, null, color);
        path([[50, 50], [82, 79], [76, 86], [66, 77], [59, 83]], null, color, 5);
        break;
    }
    ctx.restore();
  }

  root.StudioShotIllustrations = { draw };
  if (typeof module !== 'undefined') module.exports = root.StudioShotIllustrations;
})(typeof window === 'undefined' ? globalThis : window);
