(function (root) {
  'use strict';

  function rectangle(ctx, box, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, radius);
    ctx.fill();
  }

  function draw(ctx, box, device, color, sourceAspect = 1.6, adaptiveFrame = false) {
    if (device === 'none') return box;
    const { x, y, width, height } = box;
    const unit = Math.min(width, height);
    if (device === 'laptop') {
      const lidRatio = .92;
      const bezelRatio = .018;
      const deckRatio = .035;
      const screenRatio = lidRatio - 2 * bezelRatio;
      const screenAspect = adaptiveFrame ? Math.max(1.45, Math.min(2.5, sourceAspect)) : 1.6;
      const heightRatio = screenRatio / screenAspect + 2 * bezelRatio + deckRatio;
      const base = Math.min(width, height / heightRatio);
      const lid = base * lidRatio;
      const bezel = base * bezelRatio;
      const screen = { width: base * screenRatio, height: base * screenRatio / screenAspect };
      const lidHeight = screen.height + bezel * 2;
      const deck = base * deckRatio;
      const left = x + (width - lid) / 2;
      const top = y + (height - lidHeight - deck) / 2;
      rectangle(ctx, { x: left, y: top, width: lid, height: lidHeight }, bezel * .65, color);
      rectangle(ctx, { x: x + (width - base) / 2, y: top + lidHeight,
        width: base, height: deck }, deck * .38, '#78868d');
      rectangle(ctx, { x: x + width / 2 - base * .07, y: top + lidHeight,
        width: base * .14, height: deck * .31 }, deck * .13, '#4c5962');
      return { x: left + bezel, y: top + bezel, ...screen };
    }
    const browser = device === 'browser';
    const bezel = unit * (browser ? .014 : .035);
    const header = browser ? unit * .072 : bezel;
    const aspect = Math.max(.7,Math.min(2.8,sourceAspect));
    const available = height - header - bezel;
    const innerWidth = browser ? Math.min(width - 2 * bezel, available * aspect) : Math.min(width, height * .51) - 2 * bezel;
    const innerHeight = browser ? innerWidth / aspect : available;
    const frameWidth = innerWidth + 2 * bezel;
    const frameHeight = innerHeight + header + bezel;
    const left = x + (width - frameWidth) / 2;
    const top = y + (height - frameHeight) / 2;
    rectangle(ctx, { x: left, y: top, width: frameWidth, height: frameHeight },
      unit * (browser ? .025 : .065), color);
    if (browser) {
      for (let index = 0; index < 3; index++) {
        ctx.fillStyle = ['#f1958a', '#f2bf73', '#83c7a3'][index];
        ctx.beginPath();
        ctx.arc(left + unit * (.027 + index * .025), top + header / 2, unit * .007, 0, 2 * Math.PI);
        ctx.fill();
      }
      rectangle(ctx, { x: left + frameWidth * .25, y: top + header * .27,
        width: frameWidth * .53, height: header * .46 }, header * .2, '#ffffff30');
    }
    return { x: left + bezel, y: top + header, width: innerWidth, height: innerHeight };
  }

  root.StudioMockups = { draw };
})(window);
