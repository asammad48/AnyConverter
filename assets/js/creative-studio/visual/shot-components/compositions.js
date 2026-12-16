(function (root) {
  'use strict';

  const directions = Object.freeze({
    explain: { names: ['Educational', 'Educativa', 'Undervisning'], colors: ['#f7efde','#e8dcc3','#f1e3ca','#172852','#234aa1','#3c4d6c'], family:'sans', motif:'grid', margin:6, pace:.13, stagger:.19 },
    product: { names: ['Premium product', 'Producto premium', 'Premiumprodukt'], colors: ['#0e1426','#202c48','#293859','#f7f3ec','#fcc887','#c5d1ec'], family:'display', motif:'light', margin:5, pace:.22, stagger:.14 },
    corporate: { names: ['Professional', 'Profesional', 'Professionel'], colors: ['#eaf0f7','#d5e1ee','#c7d8e8','#142b45','#185d67','#3b576f'], family:'sans', motif:'rules', margin:8, pace:.16, stagger:.12 },
    playful: { names: ['Playful character', 'Personaje lúdico', 'Legende figur'], colors: ['#302348','#493362','#563e6e','#fff2dd','#ffd180','#eee0ff'], family:'display', motif:'rings', margin:5, pace:.17, stagger:.17 },
    cinematic: { names: ['Cinematic suspense', 'Suspenso cinematográfico', 'Filmisk spænding'], colors: ['#11141b','#202634','#2b3445','#f5eee1','#f0bc79','#bdbecb'], family:'serif', motif:'light', margin:10, pace:.33, stagger:.23 },
    editorial: { names: ['Minimal editorial', 'Editorial minimalista', 'Minimalistisk redaktionel'], colors: ['#f3eee6','#e6dfd6','#ddd5c9','#292027','#853449','#554853'], family:'serif', motif:'rules', margin:11, pace:.1, stagger:.1 }
  });

  function directionBox(node, intent, aspect, profile) {
    const [x,y,w,h] = node.box;
    const m = profile.margin;
    const portrait = aspect === '9:16';
    if (node.id === 'caption') return [m, 86, 100-2*m, 11];
    if (node.id === 'visual' && intent === 'product') {
      return portrait ? [m,24,100-2*m,57] : [m+3,23,94-2*m,58];
    }
    if (intent === 'feature' && portrait) {
      const boxes = { title:[m,7,100-2*m,16], item0:[m,25,43,13], item1:[53,25,47-m,13],
        visual:[m,40,100-2*m,41] };
      return boxes[node.id] || node.box;
    }
    if (node.id === 'character' && ['reaction','freeze'].includes(intent)) {
      return portrait ? [8,28,84,52] : [20,23,60,57];
    }
    if (node.id === 'title' && x >= 0 && x+w <= 100 && w >= 80) return [m,y,100-2*m,h];
    return node.box;
  }

  function compose(pattern, mobile) {
    const nodes = [];
    const add = (id, type, box, options) => nodes.push({ id, type, box, ...options });
    const text = (id, box, size, color = 'ink', align = 'left') => add(id, 'text', box, { size, color, align });
    const shape = (id, box, glyph, color = 'accent', z = 0) => add(id, 'shape', box, { glyph, color, z });
    const media = (id, box, glyph, z = 1) => add(id, 'media', box, { glyph, color: 'accent', z });
    const line = (id, box) => shape(id, box, 'rule');
    const section = [7, 7, 86, 11];
    const title = [7, 17, 86, 15];
    const caption = [7, 86, 86, 12];
    const center = (id, box, size, color) => text(id, box, size, color, 'center');
    const side = mobile ? [15, 38, 70, 43] : [57, 13, 36, 69];

    if (pattern === 'spotlight') {
      const align = mobile ? 'center' : 'left';
      media('visual', mobile ? [14, 8, 72, 38] : [59, 13, 34, 62], 'rings');
      text('eyebrow', mobile ? [8, 48, 84, 6] : [7, 17, 48, 8], 26, 'accent', align);
      text('title', mobile ? [8, 55, 84, 29] : [7, 27, 49, 46], 76, 'ink', align);
      line('underline', mobile ? [42, 46.5, 16, .5] : [7, 76, 12, .9]);
    } else if (pattern === 'hero') {
      shape('orbit', mobile ? [17, 38, 66, 43] : [52, 8, 46, 76], 'orbit');
      text('eyebrow', section, 19, 'accent');
      text('title', mobile ? [7, 17, 86, 21] : [7, 24, 51, 42], 79);
      line('underline', [7, mobile ? 40 : 69, 19, .6]);
    } else if (pattern === 'statistic' || pattern === 'number') {
      const hook = pattern === 'number';
      text('title', section, 27);
      if (hook) shape('burst', [7, 12, 86, 52], 'rings', 'shade');
      else line('baseline', [7, mobile ? 56 : 60, 86, .55]);
      text('value', mobile ? [7, 20, 86, 35] : [7, 19, 86, 40], hook ? 205 : 174, 'accent', hook ? 'center' : 'left');
      text('unit', mobile ? [8, 58, 84, 9] : [8, 61, 84, 10], 34, 'ink', hook ? 'center' : 'left');
      text('source', mobile ? [8, 68, 84, 15] : [8, 72, 84, 11], mobile ? 33 : 29, 'muted', hook ? 'center' : 'left');
    } else if (pattern === 'process' || pattern === 'steps' || pattern === 'timeline') {
      const timeline = pattern === 'timeline';
      const steps = pattern === 'steps';
      text('title', [7, 7, 86, 15], 53);
      const vertical = mobile || steps;
      if (timeline) line('axis', vertical ? [7, 27, .5, 51] : [7, 58, 86, .6]);
      for (let i = 0; i < 3; i++) {
        const x = 7 + i * 30;
        const y = 27 + i * 18;
        if (vertical) {
          shape('panel' + i, [7 + (steps ? i * 6 : 0), y, 86 - (steps ? i * 6 : 0), 15], 'panel', 'surface');
          text('marker' + i, [10 + (steps ? i * 6 : 0), y, 13, 15], 28, 'accent');
          text('item' + i, [26 + (steps ? i * 6 : 0), y, 62 - (steps ? i * 6 : 0), 15], 35);
          if (i < 2 && !timeline && !steps) shape('join' + i, [48, y + 16, 4, .5], 'rule');
        } else {
          if (timeline) {
            shape('panel' + i, [x + 12, 56.5, 2, 3.5], 'dot');
            center('marker' + i, [x, 35, 26, 14], 27, 'accent');
            center('item' + i, [x + 1, 63, 24, 17], 36);
          } else {
            shape('panel' + i, [x, 34, 26, 39], 'panel', 'surface');
            center('marker' + i, [x, 34, 26, 12], 27, 'accent');
            center('item' + i, [x + 1, 48, 24, 19], 36);
            if (i < 2) shape('join' + i, [x + 25, 50, 7, 4], 'arrow');
          }
        }
      }
    } else if (pattern === 'feature' || pattern === 'product') {
      const feature = pattern === 'feature';
      media('visual', feature ? side : mobile ? [9, 31, 82, 51] : [21, 22, 58, 59], feature ? 'files' : 'device');
      text('title', feature ? (mobile ? [7, 8, 86, 15] : [7, 14, 48, 21]) : [7, 6, 86, 14], 58, 'ink', feature ? 'left' : 'center');
      if (feature) {
        text('item0', mobile ? [7, 22, 41, 14] : [7, 40, 48, 14], 32, 'accent');
        text('item1', mobile ? [53, 22, 40, 14] : [7, 58, 48, 14], 32);
      }
    } else if (pattern === 'before' || pattern === 'comparison') {
      const before = pattern === 'before';
      text('title', [7, 7, 86, 15], 56);
      for (let i = 0; i < 2; i++) {
        const x = mobile ? 7 : 7 + 45 * i;
        const y = mobile ? 26 + 29 * i : 27;
        const w = mobile ? 86 : 41;
        const h = mobile ? 25 : 54;
        shape('panel' + i, [x, y, w, h], 'panel', i ? 'surface' : 'shade');
        if (before) media('visual' + i, mobile ? [x + 3, y + 3, 23, h - 6] : [x + 9, y + 4, w - 18, 27], i ? 'device' : 'files');
        text('label' + i, mobile ? [x + (before ? 29 : 5), y + 2, 53, 7] : [x + 4, y + (before ? 31 : 8), w - 8, 9], 23, 'accent');
        text('item' + i, mobile ? [x + (before ? 29 : 5), y + 10, 53, 13] : [x + 4, y + (before ? 40 : 23), w - 8, 13], 35);
      }
    } else if (pattern === 'quote' || pattern === 'testimonial') {
      const profile = pattern === 'testimonial';
      if (profile) media('portrait', mobile ? [30, 9, 40, 26] : [7, 15, 31, 62], 'portrait');
      else shape('mark', [9, 9, 22, 23], 'quote');
      const copy = profile && !mobile ? [44, 23, 49, 43] : [9, 35, 82, 34];
      text('title', copy, profile ? 56 : 79);
      text('source', [copy[0], 71, copy[2], 10], 28, 'accent');
    } else if (pattern === 'diagram') {
      text('title', title, 54);
      shape('links', [13, 37, 74, 42], 'links');
      center('item0', [32, 35, 36, 13], 30, 'accent');
      center('item1', [8, 67, 36, 13], 31);
      center('item2', [56, 67, 36, 13], 31);
    } else if (pattern === 'cta') {
      shape('stamp', [38, 12, 24, 18], 'arrow');
      center('title', [7, 32, 86, 27], 81);
      shape('action-plate', [20, 64, 60, 15], 'panel', 'accent');
      center('action', [23, 65, 54, 13], 31, 'dark');
    } else if (pattern === 'corridor' || pattern === 'silhouette' || pattern === 'shadow') {
      shape('set', [0, 0, 100, 85], pattern === 'shadow' ? 'beam' : 'corridor');
      if (pattern !== 'corridor') media('character', [39, 15, 28, 68], 'silhouette', 2);
      if (pattern === 'shadow') media('prop', [62, 39, 29, 37], 'key', 3);
      text('title', [7, 8, 86, 15], 51);
    } else {
      const reaction = pattern === 'reaction';
      const reveal = pattern === 'reveal';
      const dialogue = pattern === 'dialogue';
      const freeze = pattern === 'freeze';
      shape('stage', [4, 6, 92, 78], freeze ? 'rings' : 'panel', 'surface');
      if (reveal) {
        media('prop', [25, 24, 50, 56], 'key', 2);
      } else {
        const character = dialogue ? [8, 25, 40, 53] : pattern === 'shoulder' ? [-16, 24, 60, 74] : [19, 25, 62, 56];
        media('character', character, freeze || reaction ? 'reaction' : 'parrot', pattern === 'shoulder' ? 3 : 2);
        if (dialogue) media('reply', [51, 30, 40, 48], 'reaction', 2);
        if (pattern === 'shoulder') media('prop', [49, 29, 37, 43], 'device', 2);
      }
      center('title', [8, 8, 84, 16], freeze ? 66 : 53);
    }

    text('caption', caption, 26, 'ink', 'center');
    return nodes;
  }

  root.StudioShotComponents = { compose, directions, directionBox };
  if (typeof module !== 'undefined') module.exports = root.StudioShotComponents;
})(typeof window === 'undefined' ? globalThis : window);
