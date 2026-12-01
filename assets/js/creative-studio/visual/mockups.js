(function (root) {
  'use strict';

  function rectangle(ctx, box, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, radius);
    ctx.fill();
  }

  function draw(ctx, box, device, color) {
    if (device === 'none') return box;
    const { x, y, width, height } = box;
    const unit = Math.min(width, height);
    const narrow = device === 'phone' ? Math.min(width, height * .51) : width;
    const left = x + (width - narrow) / 2;
    const bezel = unit * (device === 'browser' ? .018 : .035);
    const header = device === 'browser' ? unit * .10 : bezel;
    const footer = device === 'laptop' ? unit * .095 : bezel;
    rectangle(ctx, { x: left, y, width: narrow, height }, unit * (device === 'phone' ? .065 : .035), color);
    if (device === 'browser') {
      for (let index = 0; index < 3; index++) {
        ctx.fillStyle = ['#f1958a', '#f2bf73', '#83c7a3'][index];
        ctx.beginPath();
        ctx.arc(left + unit * (.045 + index * .032), y + header / 2, unit * .009, 0, 2 * Math.PI);
        ctx.fill();
      }
      rectangle(ctx, { x: left + narrow * .25, y: y + header * .27, width: narrow * .53, height: header * .46 }, header * .2, '#ffffff30');
    }
    if (device === 'laptop') {
      rectangle(ctx, { x, y: y + height - footer * .57, width, height: footer * .57 }, footer * .25, '#78868d');
    }
    return { x: left + bezel, y: y + header, width: narrow - 2 * bezel, height: height - header - footer };
  }

  root.StudioMockups = { draw };
})(window);
