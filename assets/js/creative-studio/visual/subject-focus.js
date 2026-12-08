(function (root) {
  'use strict';

  const radius = 4;
  const side = radius * 2 + 1;
  const area = side * side;

  function patch(pixels,width,x,y,values) {
    let sum = 0;
    for (let row = -radius, index = 0; row <= radius; row++) {
      for (let col = -radius; col <= radius; col++, index++) {
        const source = ((y+row)*width+x+col)*4;
        const value = .299*pixels[source]+.587*pixels[source+1]+.114*pixels[source+2];
        values[index] = value;
        sum += value;
      }
    }
    const mean = sum/area;
    let energy = 0;
    for (let i = 0; i < area; i++) {
      values[i] -= mean;
      energy += values[i]*values[i];
    }
    return Math.sqrt(energy/area);
  }

  function similarity(reference,sample,contrast) {
    let dot = 0;
    for (let i = 0; i < area; i++) dot += reference[i]*sample[i];
    return dot/(area*contrast);
  }

  async function suggest(media,{first,last,sourceStart=0,x,y,active}) {
    const source = media.bitmap;
    const scale = Math.min(96/source.width,96/source.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(source.width*scale);
    canvas.height = Math.round(source.height*scale);
    const {width,height} = canvas;
    if (Math.min(width,height)<side*2 || last<=first) return null;
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    ctx.filter = 'blur(0.65px)';
    ctx.globalCompositeOperation = 'copy';
    const capture = async frame=>{
      await media.seek((frame+sourceStart)/30);
      if (!active()) return null;
      ctx.drawImage(source,0,0,width,height);
      return ctx.getImageData(0,0,width,height).data;
    };
    let px = Math.max(radius,Math.min(width-1-radius,Math.round(x*(width-1))));
    let py = Math.max(radius,Math.min(height-1-radius,Math.round(y*(height-1))));
    const reference = new Float64Array(area);
    const trial = new Float64Array(area);
    const firstImage = await capture(first);
    if (!firstImage) return null;
    const referenceContrast = patch(firstImage,width,px,py,reference);
    if (referenceContrast<8) return null;
    for (let i = 0; i < area; i++) reference[i] /= referenceContrast;
    const points = [];
    const point = frame=>({frame,x:px/(width-1),y:py/(height-1)});
    const sections = Math.min(11,last-first);
    const frames = Array.from({length:sections+1},(_,i)=>Math.round(first+(last-first)*i/sections));
    points.push(point(first));
    let vx = 0, vy = 0;
    let consecutiveMissed = 0;
    let trackedSections = 0;
    const scanWindow = (pixels, centerX, centerY, searchRadius, stride = 1, minScore = .68, margin = .045) => {
      let best = null;
      const scores = [];
      const minY = Math.max(radius, centerY - searchRadius);
      const maxY = Math.min(height - 1 - radius, centerY + searchRadius);
      const minX = Math.max(radius, centerX - searchRadius);
      const maxX = Math.min(width - 1 - radius, centerX + searchRadius);
      for (let cy = minY; cy <= maxY; cy += stride) {
        for (let cx = minX; cx <= maxX; cx += stride) {
          const contrast = patch(pixels, width, cx, cy, trial);
          if (contrast < 7) continue;
          const score = similarity(reference, trial, contrast);
          scores.push({ cx, cy, score });
          if (!best || score > best.score) best = scores[scores.length - 1];
        }
      }
      if (!best || best.score < minScore || scores.some(candidate =>
        candidate.score > best.score - margin && Math.hypot(candidate.cx - best.cx, candidate.cy - best.cy) > radius)) {
        return null;
      }
      return best;
    };
    for (let i = 1; i < frames.length; i++) {
      const target = frames[i];
      const from = frames[i-1];
      const steps = Math.min(4,Math.ceil((target-from)/5));
      let sectionTracked = false;
      for (let step = 1; step <= steps; step++) {
        const pixels = await capture(Math.round(from+(target-from)*step/steps));
        if (!pixels) return null;
        const predX = Math.max(radius, Math.min(width - 1 - radius, Math.round(px + vx)));
        const predY = Math.max(radius, Math.min(height - 1 - radius, Math.round(py + vy)));
        let best = scanWindow(pixels, px, py, 12, 1, .68, .045);
        if (!best && (vx || vy)) best = scanWindow(pixels, predX, predY, 16, 1, .68, .045);
        if (!best) best = scanWindow(pixels, predX, predY, 28, 1, .70, .05);
        if (!best) {
          const coarse = scanWindow(pixels, Math.floor(width / 2), Math.floor(height / 2), Math.max(width, height), 2, .74, .06);
          if (coarse) best = scanWindow(pixels, coarse.cx, coarse.cy, 3, 1, .72, .05);
        }
        if (best) {
          vx = (best.cx - px) * 0.6 + vx * 0.4;
          vy = (best.cy - py) * 0.6 + vy * 0.4;
          px = best.cx;
          py = best.cy;
          sectionTracked = true;
        } else {
          px = predX;
          py = predY;
        }
      }
      if (sectionTracked) {
        consecutiveMissed = 0;
        trackedSections++;
      } else if (++consecutiveMissed > 3) {
        return null;
      }
      points.push(point(target));
    }
    if (trackedSections < Math.ceil(sections / 2)) return null;
    return points;
  }

  root.StudioSubjectFocus = {suggest};
})(window);
