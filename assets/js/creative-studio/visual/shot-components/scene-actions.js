(function (root) {
  'use strict';

  // Coordinates are stage-relative. Time is measured in shot frames.
  const idPattern = /^[a-z][a-z0-9-]{0,35}$/;
  const kinds = ['group', 'card', 'dot', 'text', 'line', 'actor', 'media', 'quantity', 'bar'];
  const tones = ['ink', 'accent', 'muted', 'surface', 'shade', 'warning', 'blue', 'red', 'gold'];
  const states = ['normal', 'warning', 'complete', 'hidden'];
  const fields = ['x', 'y', 'angle', 'scale', 'opacity', 'state', 'count'];
  const anchors = { center:[0,0], top:[0,-.5], bottom:[0,.5], left:[-.5,0], right:[.5,0], reach:[.30,-.12] };
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const keys = (value, names) => object(value) && Object.keys(value).every(key => names.includes(key));
  const bounded = (n,min,max) => Number.isFinite(n) && n >= min && n <= max;
  const text = (v,limit) => typeof v === 'string' && v.length <= limit;
  const duration = 18000;
  const ranges = { x:[-1.5,1.5], y:[-1.5,1.5], angle:[-720,720], scale:[.05,4], opacity:[0,1], count:[0,30] };
  const validState = (field,value) => field === 'state' ? states.includes(value)
    : bounded(value,...ranges[field]) && (field !== 'count' || Number.isInteger(value));
  const defaults = { angle:0, scale:1, opacity:1, state:'normal', count:0 };

  function validate(scene, slots = [], shotFrames = duration) {
    if (!keys(scene,['version','objective','intent','replaceVisual','objects','links','camera','silent','provenance','cues','budget']) ||
      scene.version !== 1 || !text(scene.objective,180) || !scene.objective.trim() || !text(scene.intent,100) ||
      (scene.replaceVisual !== undefined && typeof scene.replaceVisual !== 'boolean') ||
      (scene.silent !== undefined && typeof scene.silent !== 'boolean') ||
      (scene.provenance !== undefined && !text(scene.provenance,240)) ||
      !Array.isArray(scene.objects) || !scene.objects.length || scene.objects.length > 60 ||
      !Array.isArray(scene.links) || scene.links.length > 60) return false;
    const known = new Map();
    for (const item of scene.objects) {
      if (!keys(item,['id','kind','parent','x','y','w','h','label','tone','slot','value','max','pose','keys','contact']) ||
        !text(item.id,36) || !idPattern.test(item.id) || known.has(item.id) || !kinds.includes(item.kind) ||
        (item.parent !== undefined && (!known.has(item.parent) || known.get(item.parent)>=4)) ||
        !bounded(item.x,-1.5,1.5) || !bounded(item.y,-1.5,1.5) ||
        !bounded(item.w,0,1) || !bounded(item.h,0,1) ||
        (item.label !== undefined && !text(item.label,140)) ||
        (item.tone !== undefined && !tones.includes(item.tone)) ||
        (item.kind === 'media' && !slots.includes(item.slot)) ||
        (item.kind === 'bar' && (!bounded(item.max,1,1000000) || !bounded(item.value,0,item.max))) ||
        (item.kind === 'quantity' && (!Number.isInteger(item.value) || !bounded(item.value,0,30))) ||
        (item.kind === 'actor' && item.pose !== undefined && !['calm','point','shock','talk','excited'].includes(item.pose))) return false;
      known.set(item.id,(known.get(item.parent) || 0)+1);
      if (item.keys === undefined) continue;
      if (!Array.isArray(item.keys) || item.keys.length > 24) return false;
      let previous = -1;
      for (const key of item.keys) {
        if (!keys(key,['frame',...fields]) || !Number.isInteger(key.frame) || key.frame <= previous || key.frame > duration ||
          !Object.entries(key).every(([field,value])=>field === 'frame' || validState(field,value))) return false;
        previous = key.frame;
      }
    }
    for (const item of scene.objects) {
      const contact = item.contact;
      if (contact !== undefined && (item.kind !== 'actor' ||
        !keys(contact,['target','anchor','start','end']) || !known.has(contact.target) || contact.target===item.id ||
        !Object.hasOwn(anchors,contact.anchor) || !Number.isInteger(contact.start) ||
        !Number.isInteger(contact.end) || !bounded(contact.start,0,duration) ||
        !bounded(contact.end,contact.start+1,duration))) return false;
    }
    for (const link of scene.links) {
      if (!keys(link,['from','to','start','end','tone','fromAnchor','toAnchor','label']) ||
        !known.has(link.from) || !known.has(link.to) || link.from === link.to ||
        !Number.isInteger(link.start) || !Number.isInteger(link.end) || !bounded(link.start,0,duration) || !bounded(link.end,link.start+1,duration) ||
        (link.tone !== undefined && !tones.includes(link.tone)) ||
        [link.fromAnchor,link.toAnchor].some(a=>a !== undefined && !Object.hasOwn(anchors,a)) ||
        (link.label !== undefined && !text(link.label,70))) return false;
    }
    if (scene.camera !== undefined && (!keys(scene.camera,['target','start','end','scale']) ||
      !known.has(scene.camera.target) || !bounded(scene.camera.start,0,duration) ||
      !bounded(scene.camera.end,scene.camera.start+1,duration) || !bounded(scene.camera.scale,1,2))) return false;
    if (scene.budget !== undefined) {
      const budget = scene.budget;
      if (!keys(budget,['total','rows']) || !bounded(budget.total,1,1000000) ||
        !Array.isArray(budget.rows) || !budget.rows.length || budget.rows.length > 8 ||
        !budget.rows.every(row=>keys(row,['object','price']) && bounded(row.price,1,budget.total) &&
          scene.objects.some(item=>item.id===row.object && item.kind==='quantity' && item.value===Math.floor(budget.total/row.price) &&
            !item.keys?.some(key=>key.count!==undefined)))) return false;
    }
    return scene.cues === undefined || (Array.isArray(scene.cues) && scene.cues.length<=1 && (!scene.silent || !scene.cues.length) && scene.cues.every(cue=>
      keys(cue,['frame','kind']) && Number.isInteger(cue.frame) && bounded(cue.frame,0,shotFrames-1) && cue.kind==='tap'));
  }

  const progress = (frame,start,end) => Math.max(0,Math.min(1,(frame-start)/(end-start)));
  function sample(item, frame) {
    const result = { x:item.x, y:item.y, ...defaults, count:item.value || 0 };
    if (!item.keys?.length) return result;
    for (const field of fields) {
      let last = {frame:0,[field]:result[field]};
      for (const next of item.keys) {
        if (!Object.hasOwn(next,field)) continue;
        if (next.frame > frame) {
          if (field !== 'state' && field !== 'count') {
            const t = progress(frame,last.frame,next.frame);
            result[field] = last[field]+(next[field]-last[field])*t;
          }
          break;
        }
        last = next;
        result[field] = next[field];
      }
    }
    return result;
  }

  function resolve(scene,frame,aspect=1) {
    const resolved = new Map();
    for (const item of scene.objects) {
      const state = sample(item,frame);
      const parent = resolved.get(item.parent);
      if (parent) {
        const theta = parent.angle*Math.PI/180;
        const { x,y } = state;
        state.x = parent.x+parent.scale*(x*Math.cos(theta)-y*Math.sin(theta)/aspect);
        state.y = parent.y+parent.scale*(x*Math.sin(theta)*aspect+y*Math.cos(theta));
        state.angle += parent.angle;
        state.scale *= parent.scale;
        state.opacity *= parent.opacity;
      }
      if (state.state === 'hidden') state.opacity = 0;
      resolved.set(item.id,{...item,...state});
    }
    return resolved;
  }

  function anchor(item,name,aspect=1) {
    const [sx,sy] = anchors[name || 'center'];
    const x = sx*item.w*item.scale;
    const y = sy*item.h*item.scale;
    const angle = item.angle*Math.PI/180;
    return [item.x+x*Math.cos(angle)-y*Math.sin(angle)/aspect,item.y+x*Math.sin(angle)*aspect+y*Math.cos(angle)];
  }

  function label(ctx,value,width,height,color,unit) {
    if (!value) return;
    ctx.font = `600 ${Math.min(height*.66,width*.18,unit*.043)}px "DejaVu Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    const words = value.split(' ');
    let line = '';
    const lines = [];
    for (const word of words) {
      const candidate = line ? line+' '+word : word;
      if (line && ctx.measureText(candidate).width>width*.9) {
        lines.push(line);
        line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    const spacing = Math.min(height/(lines.length+.25),unit*.056);
    lines.forEach((part,i)=>ctx.fillText(part,0,(i-(lines.length-1)/2)*spacing,width*.92));
  }

  function paint(ctx,scene,box,frame,palette,media,reduced=false) {
    const time = reduced ? duration : frame;
    const aspect = box.width/box.height;
    const items = resolve(scene,time,aspect);
    const unit = Math.min(box.width,box.height);
    const marks = { warning:'#e36d55', blue:'#3a79d8', red:'#bb4135', gold:'#c68b26' };
    const color = tone => marks[tone] || palette[tone] || palette.accent;
    const camera = scene.camera;
    const focus = camera && items.get(camera.target);
    const zoom = focus ? 1+(camera.scale-1)*progress(time,camera.start,camera.end) : 1;
    const xx = v=>box.x+box.width*v;
    const yy = v=>box.y+box.height*v;
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x,box.y,box.width,box.height);
    ctx.clip();
    if (focus && zoom>1) {
      ctx.translate(xx(.5),yy(.5));
      ctx.scale(zoom,zoom);
      ctx.translate(-xx(.5+(focus.x-.5)*(zoom-1)/(camera.scale-1 || 1)),-yy(.5+(focus.y-.5)*(zoom-1)/(camera.scale-1 || 1)));
    }
    for (const link of scene.links) {
      const from = items.get(link.from);
      const to = items.get(link.to);
      if (time<link.start || !from.opacity || !to.opacity) continue;
      const [fx,fy] = anchor(from,link.fromAnchor,aspect);
      const [tx,ty] = anchor(to,link.toAnchor,aspect);
      const t = progress(time,link.start,link.end);
      const ex = xx(fx+(tx-fx)*t);
      const ey = yy(fy+(ty-fy)*t);
      const angle = Math.atan2(yy(ty)-yy(fy),xx(tx)-xx(fx));
      const tip = unit*.018;
      ctx.strokeStyle = color(link.tone);
      ctx.lineWidth = Math.max(2,unit*.006);
      ctx.beginPath();
      ctx.moveTo(xx(fx),yy(fy));
      ctx.lineTo(ex,ey);
      ctx.lineTo(ex-tip*Math.cos(angle-.52),ey-tip*Math.sin(angle-.52));
      ctx.moveTo(ex,ey);
      ctx.lineTo(ex-tip*Math.cos(angle+.52),ey-tip*Math.sin(angle+.52));
      ctx.stroke();
      if (link.label && t===1) {
        ctx.save();
        ctx.translate(xx((fx+tx)/2),yy((fy+ty)/2)-unit*.03);
        label(ctx,link.label,unit*.4,unit*.06,palette.ink,unit);
        ctx.restore();
      }
    }
    for (const item of items.values()) {
      if (!item.opacity || item.kind==='group') continue;
      const w = box.width*item.w;
      const h = box.height*item.h;
      ctx.save();
      ctx.globalAlpha *= item.opacity;
      ctx.translate(xx(item.x),yy(item.y));
      ctx.scale(item.scale,item.scale);
      ctx.rotate(item.angle*Math.PI/180);
      const ink = item.state==='warning' ? color('warning') : color(item.tone);
      ctx.fillStyle = ink;
      if (item.kind==='actor') {
        const contact = item.contact;
        let reachOffset;
        if (contact && time>=contact.start && time<=contact.end) {
          const target = items.get(contact.target);
          if (target.opacity) {
            const [tx,ty] = anchor(target,contact.anchor,aspect);
            const dx = (tx-item.x)*box.width/item.scale;
            const dy = (ty-item.y)*box.height/item.scale;
            const angle = item.angle*Math.PI/180;
            reachOffset = [dx*Math.cos(angle)+dy*Math.sin(angle),dy*Math.cos(angle)-dx*Math.sin(angle)];
          }
        }
        const pointing = item.pose==='point' || reachOffset;
        root.StudioPuppet?.draw(ctx,{x:-w/2,y:-h/2,width:w,height:h},
          {armPose:pointing?'point':undefined,eyeDirection:pointing?1:0,reachOffset},
          item.state==='warning'?'shock':item.state==='complete'?'excited':item.pose||'calm');
      } else if (item.kind==='media') {
        media(ctx,item.slot,{x:-w/2,y:-h/2,width:w,height:h});
      } else if (item.kind==='text') {
        label(ctx,item.label,w,h,palette.ink,unit);
      } else if (item.kind==='dot' || item.kind==='quantity') {
        const count = item.kind==='dot' ? 1 : item.count;
        const radius = Math.min(h*.32,w/(Math.max(1,count)*2.75));
        const price = scene.budget?.rows.find(row=>row.object===item.id)?.price;
        if (price !== undefined) {
          ctx.save();
          ctx.translate(0,-h*.74);
          label(ctx,`$${price} each · ${count}`,w,h*.8,palette.ink,unit);
          ctx.restore();
        }
        for (let i=0;i<count;i++) {
          ctx.beginPath();
          ctx.arc((i-(count-1)/2)*radius*2.6,0,radius,0,Math.PI*2);
          ctx.fill();
        }
      } else {
        const width = item.kind==='bar' ? w*item.value/item.max : w;
        ctx.beginPath();
        ctx.roundRect(-w/2,-h/2,width,h,Math.min(width,h)*.15);
        ctx.fill();
        label(ctx,item.label,w,h,item.tone==='surface'||item.tone==='shade'?palette.ink:palette.background,unit);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  root.StudioSceneActions = { validate, resolve, anchor, paint };
  if (typeof module!=='undefined') module.exports = root.StudioSceneActions;
})(typeof window==='undefined'?globalThis:window);
