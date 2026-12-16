/**
 * Mabel, the signal keeper: an original flat cartoon character drawn in code.
 * Thick ink outline, big round head, small detailed coat, stick limbs.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const WIDTH = 1200;
  const HEIGHT = 1400;
  const ORIGIN = { x: 600, y: 1310 };
  const INK = '#2a1c22';
  const EXPRESSIONS = ['calm', 'shocked', 'determined', 'happy', 'curious'];

  function path(ctx, fill, build, line = 20) {
    ctx.beginPath();
    build(ctx);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.stroke(); }
  }

  const circle = (ctx, x, y, r, fill, line) => path(ctx, fill, c => c.arc(x, y, r, 0, TAU), line);

  /** Two equal segments from a to b, bending to the given side. */
  function limb(ctx, a, b, length, bend, width) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const half = Math.max(length, d) / 2;
    const out = Math.sqrt(Math.max(0, half * half - (d / 2) * (d / 2)));
    const joint = { x: (a.x + b.x) / 2 - dy / d * out * bend, y: (a.y + b.y) / 2 + dx / d * out * bend };
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(joint.x, joint.y, b.x, b.y);
    ctx.strokeStyle = INK;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function leg(ctx, hip, foot, side) {
    const knee = { x: (hip.x + foot.x) / 2 + side * 34, y: (hip.y + foot.y) / 2 };
    ctx.beginPath();
    ctx.moveTo(hip.x, hip.y);
    ctx.quadraticCurveTo(knee.x, knee.y, foot.x, foot.y - 18);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 34;
    ctx.stroke();
    path(ctx, '#7a3b2b', c => {
      c.moveTo(foot.x - side * 24, foot.y - 46);
      c.quadraticCurveTo(foot.x + side * 70, foot.y - 52, foot.x + side * 72, foot.y - 8);
      c.quadraticCurveTo(foot.x + side * 70, foot.y + 4, foot.x - side * 22, foot.y);
      c.closePath();
    }, 17);
  }

  function lantern(ctx, hand, angle) {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(angle);
    path(ctx, null, c => c.arc(0, 46, 40, Math.PI, 0), 16);
    path(ctx, '#c4342f', c => c.roundRect(-52, 46, 104, 30, 12), 15);
    path(ctx, '#ffd45a', c => c.roundRect(-44, 76, 88, 112, 26), 16);
    ctx.fillStyle = '#fff6c4';
    ctx.beginPath();
    ctx.ellipse(0, 134, 24, 40, 0, 0, TAU);
    ctx.fill();
    path(ctx, null, c => { c.moveTo(-17, 80); c.lineTo(-17, 184); c.moveTo(17, 80); c.lineTo(17, 184); }, 8);
    path(ctx, '#c4342f', c => c.roundRect(-56, 186, 112, 34, 12), 15);
    ctx.restore();
  }

  function coat(ctx, color = '#f2b327') {
    path(ctx, color, c => {
      c.moveTo(-92, -255);
      c.bezierCurveTo(-142, -90, -150, 30, -138, 62);
      c.quadraticCurveTo(0, 100, 138, 62);
      c.bezierCurveTo(150, 30, 142, -90, 92, -255);
      c.quadraticCurveTo(0, -290, -92, -255);
    }, 22);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(160,82,10,0.28)';
    ctx.beginPath();
    ctx.ellipse(120, -80, 76, 210, 0.12, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,170,0.5)';
    ctx.beginPath();
    ctx.ellipse(-88, -150, 22, 90, 0.22, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Front seam, toggles, belt and pockets.
    path(ctx, null, c => { c.moveTo(6, -230); c.lineTo(8, 78); }, 11);
    for (const y of [-170, -108]) {
      path(ctx, '#fbe7b0', c => c.roundRect(-34, y, 62, 24, 12), 10);
      circle(ctx, -22, y + 12, 7, INK, 0);
    }
    path(ctx, '#6b3a2c', c => {
      c.moveTo(-132, -38);
      c.quadraticCurveTo(0, -12, 132, -38);
      c.lineTo(138, 6);
      c.quadraticCurveTo(0, 34, -138, 6);
      c.closePath();
    }, 15);
    path(ctx, '#ffd76a', c => c.roundRect(-22, -26, 54, 44, 8), 11);
    for (const x of [-108, 44]) {
      path(ctx, null, c => c.roundRect(x, 24, 62, 30, 8), 9);
    }
    circle(ctx, 66, -150, 19, '#e8e4da', 9);
    path(ctx, null, c => { c.moveTo(66, -160); c.lineTo(66, -150); c.lineTo(74, -146); }, 5);
  }

  function scarf(ctx, flutter) {
    path(ctx, '#d63b36', c => {
      c.moveTo(70, -258);
      c.quadraticCurveTo(160, -240 + flutter * 30, 214, -178 + flutter * 46);
      c.lineTo(160, -168 + flutter * 40);
      c.quadraticCurveTo(122, -222 + flutter * 20, 62, -226);
      c.closePath();
    }, 15);
    path(ctx, '#e4483f', c => {
      c.moveTo(-104, -272);
      c.quadraticCurveTo(0, -214, 104, -272);
      c.quadraticCurveTo(88, -208, 12, -184);
      c.quadraticCurveTo(-72, -202, -104, -272);
    }, 16);
    for (const [x, y] of [[-48, -230], [0, -212], [48, -234]]) circle(ctx, x, y, 8, '#fbe7b0', 0);
  }

  function hat(ctx) {
    // Wide bottle-green rain hat with a brass lamp badge.
    path(ctx, '#2f7d62', c => {
      c.moveTo(-232, -118);
      c.bezierCurveTo(-210, -340, 150, -380, 218, -156);
      c.quadraticCurveTo(0, -238, -232, -118);
    }, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.ellipse(-96, -246, 62, 24, -0.5, 0, TAU);
    ctx.fill();
    path(ctx, '#256650', c => {
      c.moveTo(-300, -92);
      c.bezierCurveTo(-190, -214, 160, -262, 282, -150);
      c.quadraticCurveTo(300, -118, 262, -112);
      c.bezierCurveTo(90, -196, -140, -152, -268, -66);
      c.quadraticCurveTo(-312, -50, -300, -92);
    }, 20);
    circle(ctx, -12, -240, 34, '#ffd76a', 12);
    path(ctx, '#2a1c22', c => c.roundRect(-24, -254, 24, 30, 6), 0);
  }

  /** Hats for other costumes; the keeper's rain hat is drawn by hat(). */
  function otherHat(ctx, type, color) {
    if (type === 'cap') {
      path(ctx, color, c => { c.moveTo(-206, -104); c.bezierCurveTo(-200, -330, 190, -330, 200, -104); c.quadraticCurveTo(0, -170, -206, -104); }, 22);
      path(ctx, color, c => { c.moveTo(60, -150); c.quadraticCurveTo(300, -168, 318, -96); c.quadraticCurveTo(200, -118, 70, -108); c.closePath(); }, 20);
      circle(ctx, -4, -268, 20, '#ffffff', 11);
    } else if (type === 'explorer') {
      path(ctx, '#c9a46a', c => { c.moveTo(-176, -126); c.bezierCurveTo(-170, -360, 170, -360, 176, -126); c.closePath(); }, 22);
      path(ctx, '#6b3a2c', c => { c.moveTo(-170, -166); c.quadraticCurveTo(0, -196, 170, -166); c.lineTo(176, -128); c.quadraticCurveTo(0, -160, -176, -128); c.closePath(); }, 12);
      path(ctx, '#b8915a', c => c.ellipse(0, -122, 300, 40, 0, 0, TAU), 20);
    } else if (type === 'chef') {
      for (const [x, y, r] of [[-104, -262, 82], [104, -262, 82], [0, -306, 100]]) circle(ctx, x, y, r, '#ffffff', 20);
      path(ctx, '#ffffff', c => c.roundRect(-152, -228, 304, 112, 18), 20);
    }
  }

  function eyes(ctx, expression, look, blink) {
    const spots = [-62, 74];
    if (expression === 'shocked') {
      for (const x of spots) {
        circle(ctx, x + 6, 14, 46, '#fff', 13);
        circle(ctx, x + 6 + look, 18, 15, INK, 0);
        path(ctx, null, c => { c.moveTo(x - 34, -78); c.quadraticCurveTo(x + 6, -104, x + 46, -78); }, 18);
      }
      return;
    }
    const mad = expression === 'determined';
    const open = expression === 'happy' || expression === 'curious';
    for (let i = 0; i < 2; i++) {
      const x = spots[i], side = i ? 1 : -1;
      if (blink) {
        path(ctx, null, c => { c.moveTo(x - 30, 14); c.quadraticCurveTo(x, 30, x + 30, 14); }, 16);
      } else if (open) {
        path(ctx, INK, c => c.ellipse(x + look, 14, 27, 36, 0, 0, TAU), 0);
        circle(ctx, x + look + 9, 2, 10, '#fff', 0);
      } else {
        // Eye with a heavy upper lid; the lid slopes when determined.
        ctx.save();
        ctx.beginPath();
        const lid = mad ? 7 : 2;
        ctx.moveTo(x - 50, -2 + (side < 0 ? -lid : lid));
        ctx.lineTo(x + 50, -2 + (side < 0 ? lid : -lid));
        ctx.lineTo(x + 50, 70);
        ctx.lineTo(x - 50, 70);
        ctx.clip();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(x + look, 14, 25, 34, 0, 0, TAU);
        ctx.fill();
        circle(ctx, x + look + 9, 16, 8, '#fff', 0);
        ctx.restore();
        path(ctx, null, c => {
          c.moveTo(x - 36, -2 + (side < 0 ? -lid : lid) * 0.72);
          c.lineTo(x + 36, -2 + (side < 0 ? lid : -lid) * 0.72);
        }, 16);
      }
      const inner = mad ? 13 : -4;
      // Raised brows look friendly; one raised higher looks like a question.
      const raise = expression === 'happy' ? -16 : expression === 'curious' ? (side > 0 ? -30 : -4) : 0;
      path(ctx, null, c => {
        c.moveTo(x - 42, -52 + raise + (side > 0 ? inner : 0));
        c.quadraticCurveTo(x, -66 + raise + (mad ? 6 : 0), x + 42, -52 + raise + (side < 0 ? inner : 0));
      }, mad ? 23 : 20);
    }
  }

  function mouth(ctx, expression, talk = 0, shape = 'open') {
    if (talk > 0.18 && expression !== 'shocked') {
      // Spread for hissing and "ee" sounds, round for "oo" and "o", open otherwise.
      const [width, height] = shape === 'wide' ? [40 + talk * 8, 6 + talk * 14]
        : shape === 'round' ? [15 + talk * 6, 13 + talk * 22] : [28 + talk * 10, 8 + talk * 30];
      path(ctx, '#5c1f2b', c => c.ellipse(18, 112, width, height, 0, 0, TAU), 13);
    } else if (expression === 'shocked') {
      path(ctx, '#5c1f2b', c => c.ellipse(16, 112, 33, 44, 0, 0, TAU), 14);
      path(ctx, '#e06a6f', c => c.ellipse(16, 136, 20, 14, 0, 0, TAU), 0);
    } else if (expression === 'determined') {
      path(ctx, null, c => { c.moveTo(-14, 114); c.quadraticCurveTo(20, 120, 54, 108); }, 16);
    } else if (expression === 'happy') {
      path(ctx, '#5c1f2b', c => { c.moveTo(-28, 98); c.quadraticCurveTo(18, 112, 62, 96); c.quadraticCurveTo(44, 152, 14, 150); c.quadraticCurveTo(-16, 148, -28, 98); }, 13);
    } else if (expression === 'curious') {
      path(ctx, '#5c1f2b', c => c.ellipse(22, 114, 15, 17, 0, 0, TAU), 12);
    } else {
      path(ctx, null, c => { c.moveTo(-14, 108); c.quadraticCurveTo(20, 128, 54, 100); }, 15);
    }
  }

  function head(ctx, expression, look, blink, costume, talk, shape) {
    const hair = costume?.hair || '#a4482a';
    // Hair bunches sit behind the head.
    for (const x of costume?.short ? [] : [-208, 208]) {
      circle(ctx, x, 76, 66, hair, 20);
      circle(ctx, x - 16, 56, 17, 'rgba(255,190,140,0.55)', 0);
    }
    circle(ctx, 0, 0, 222, '#fffdf8', 26);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 208, 0, TAU);
    ctx.clip();
    ctx.fillStyle = '#e6dcea';
    ctx.beginPath();
    ctx.arc(0, 0, 208, 0, TAU);
    ctx.arc(-34, -38, 222, 0, TAU, true);
    ctx.fill();
    ctx.fillStyle = 'rgba(30,20,50,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, -176, 250, 92, -0.16, 0, TAU);
    ctx.fill();
    ctx.restore();
    // Fringe.
    path(ctx, hair, c => {
      c.moveTo(-212, -64);
      c.quadraticCurveTo(-110, -190, 40, -168);
      c.quadraticCurveTo(-4, -140, -22, -112);
      c.quadraticCurveTo(-66, -140, -104, -108);
      c.quadraticCurveTo(-128, -118, -152, -76);
      c.quadraticCurveTo(-170, -96, -212, -64);
    }, 15);
    for (const x of [-142, 158]) {
      ctx.fillStyle = 'rgba(238,112,112,0.42)';
      ctx.beginPath();
      ctx.ellipse(x, 74, 38, 22, 0, 0, TAU);
      ctx.fill();
    }
    eyes(ctx, expression, look, blink);
    mouth(ctx, expression, talk, shape);
    if (costume?.moustache) {
      path(ctx, hair, c => {
        c.moveTo(18, 74);
        c.quadraticCurveTo(-30, 62, -58, 100);
        c.quadraticCurveTo(-14, 100, 18, 88);
        c.quadraticCurveTo(50, 100, 94, 100);
        c.quadraticCurveTo(66, 62, 18, 74);
      }, 10);
    }
    if (costume?.glasses) {
      for (const x of [-62, 74]) path(ctx, 'rgba(190,225,255,0.18)', c => c.arc(x + 4, 16, 56, 0, TAU), 14);
      path(ctx, null, c => { c.moveTo(-2, 6); c.quadraticCurveTo(6, -6, 22, 6); }, 14);
    }
    if (!costume || costume.hat === 'rain') hat(ctx);
    else otherHat(ctx, costume.hat, costume.coat);
  }

  /**
   * options: { pose, expression, time, look (pixels), facing (1 or -1) }
   * The caller supplies a WIDTH x HEIGHT context.
   */
  function draw(ctx, { pose, expression = 'calm', time = 0, look = 0, facing = 1, costume, talk = 0, shape }) {
    if (!EXPRESSIONS.includes(expression)) throw new Error(`Unknown expression "${expression}". Available: ${EXPRESSIONS.join(', ')}`);
    ctx.save();
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.translate(ORIGIN.x, ORIGIN.y);
    ctx.scale(facing, 1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const { hip, lean } = pose;
    // Torso-local points rotate around the hip.
    const at = (x, y) => ({
      x: hip.x + x * Math.cos(lean) - y * pose.squash * Math.sin(lean),
      y: hip.y + x * Math.sin(lean) + y * pose.squash * Math.cos(lean)
    });
    const shoulderL = at(-106, -200), shoulderR = at(106, -200);

    leg(ctx, at(-58, 55), pose.footL, -1);
    leg(ctx, at(58, 55), pose.footR, 1);

    ctx.save();
    ctx.translate(hip.x, hip.y);
    ctx.rotate(lean);
    ctx.scale(1, pose.squash);
    coat(ctx, costume?.coat);
    ctx.restore();

    const headAt = at(0, -462 + pose.headDrop);
    ctx.save();
    ctx.translate(headAt.x, headAt.y);
    ctx.rotate(lean * 0.6 + pose.headTilt);
    head(ctx, expression, look, expression !== 'shocked' && (time % 3.7) > 3.58, costume, talk, shape);
    ctx.restore();

    ctx.save();
    ctx.translate(hip.x, hip.y);
    ctx.rotate(lean);
    ctx.scale(1, pose.squash);
    scarf(ctx, Math.sin(time * 7));
    ctx.restore();

    // Arms in front, so raised hands read clearly against the head.
    limb(ctx, shoulderL, pose.handL, 270, pose.elbowL, 33);
    limb(ctx, shoulderR, pose.handR, 270, pose.elbowR, 33);
    if (pose.lantern) lantern(ctx, pose.handR, pose.lantern.angle);
    circle(ctx, pose.handL.x, pose.handL.y, 33, '#fffdf8', 18);
    circle(ctx, pose.handR.x, pose.handR.y, 33, '#fffdf8', 18);
    ctx.restore();
  }

  /** Where the lantern glass is, in canvas pixels, for the glow effect. */
  function lanternPoint(pose, facing = 1) {
    if (!pose.lantern) return null;
    const a = pose.lantern.angle;
    return {
      x: ORIGIN.x + facing * (pose.handR.x - Math.sin(a) * 134),
      y: ORIGIN.y + pose.handR.y + Math.cos(a) * 134
    };
  }

  root.StudioToonCharacter = { EXPRESSIONS, WIDTH, HEIGHT, ORIGIN, draw, lanternPoint };
})(globalThis);
