(function (root) {
  'use strict';

  // Coordinates are stage-relative. Time is measured in shot frames.
  const idPattern = /^[a-z][a-z0-9-]{0,35}$/;
  const kinds = ['group', 'card', 'dot', 'text', 'line', 'actor', 'media', 'quantity', 'bar', 'symbol'];
  const symbols = ['snack','book','sun','molecule','hinge','lever','door','sunlight','solar-panel','pv-cell','charge','conductor','dc-output','ac-wave','inverter','home-energy','power-grid','energy-flow','particle-field','branch-flow','merge-flow'];
  const tones = ['ink', 'accent', 'muted', 'surface', 'shade', 'warning', 'blue', 'red', 'gold'];
  const states = ['normal', 'warning', 'complete', 'hidden'];
  const fields = ['x', 'y', 'angle', 'scale', 'opacity', 'state', 'count'];
  const anchors = { center:[0,0], top:[0,-.5], bottom:[0,.5], left:[-.5,0], right:[.5,0], reach:[.30,-.12], grip:[-.33,0] };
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
    if (!keys(scene,['version','objective','intent','replaceVisual','objects','links','camera','focusSequence','silent','provenance','cues','budget','stageAspect']) ||
      scene.version !== 1 || !text(scene.objective,180) || !scene.objective.trim() || !text(scene.intent,100) ||
      (scene.replaceVisual !== undefined && typeof scene.replaceVisual !== 'boolean') ||
      (scene.stageAspect !== undefined && !bounded(scene.stageAspect,.4,3)) ||
      (scene.silent !== undefined && typeof scene.silent !== 'boolean') ||
      (scene.provenance !== undefined && !text(scene.provenance,240)) ||
      !Array.isArray(scene.objects) || !scene.objects.length || scene.objects.length > 60 ||
      !Array.isArray(scene.links) || scene.links.length > 60) return false;
    const known = new Map();
    for (const item of scene.objects) {
      if (!keys(item,['id','kind','parent','x','y','w','h','label','tone','slot','value','max','pose','keys','contact','symbol','overlap','appearance']) ||
        !text(item.id,36) || !idPattern.test(item.id) || known.has(item.id) || !kinds.includes(item.kind) ||
        (item.parent !== undefined && (!known.has(item.parent) || known.get(item.parent)>=4)) ||
        !bounded(item.x,-1.5,1.5) || !bounded(item.y,-1.5,1.5) ||
        !bounded(item.w,0,1) || !bounded(item.h,0,1) ||
        (item.label !== undefined && !text(item.label,140)) ||
        (item.tone !== undefined && !tones.includes(item.tone)) ||
        (item.symbol !== undefined && !symbols.includes(item.symbol) && !(item.appearance && root.StudioProceduralCatalog?.get(item.symbol))) ||
        (item.kind === 'symbol' && !item.symbol) ||
        (item.appearance !== undefined && !['cards','minimal','technical'].includes(item.appearance)) ||
        (item.overlap !== undefined && typeof item.overlap !== 'boolean') ||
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
        !keys(contact,['target','anchor','start','end','required']) || !known.has(contact.target) || contact.target===item.id ||
        (contact.required !== undefined && typeof contact.required !== 'boolean') ||
        (contact.required && contact.end>=shotFrames) || !Object.hasOwn(anchors,contact.anchor) || !Number.isInteger(contact.start) ||
        !Number.isInteger(contact.end) || !bounded(contact.start,0,duration) ||
        !bounded(contact.end,contact.start+1,duration))) return false;
    }
    for (const link of scene.links) {
      if (!keys(link,['from','to','start','end','tone','fromAnchor','toAnchor','label','overlap','route']) ||
        !known.has(link.from) || !known.has(link.to) || link.from === link.to ||
        !Number.isInteger(link.start) || !Number.isInteger(link.end) || !bounded(link.start,0,duration) || !bounded(link.end,link.start+1,duration) ||
        (link.tone !== undefined && !tones.includes(link.tone)) ||
        [link.fromAnchor,link.toAnchor].some(a=>a !== undefined && !Object.hasOwn(anchors,a)) ||
        (link.route !== undefined && !['auto','direct','orthogonal'].includes(link.route)) ||
        (link.overlap !== undefined && typeof link.overlap !== 'boolean') ||
        (link.label !== undefined && !text(link.label,70))) return false;
    }
    if (scene.camera !== undefined && (!keys(scene.camera,['target','start','end','scale']) ||
      !known.has(scene.camera.target) || !bounded(scene.camera.start,0,duration) ||
      !bounded(scene.camera.end,scene.camera.start+1,duration) || !bounded(scene.camera.scale,1,2))) return false;
    if (scene.focusSequence !== undefined) {
      const focus=scene.focusSequence;
      if (!keys(focus,['start','end','targets']) || !bounded(focus.start,0,duration) ||
        !bounded(focus.end,focus.start+1,duration) || !Array.isArray(focus.targets) ||
        !focus.targets.length || focus.targets.length>4 || !focus.targets.every(id=>known.has(id))) return false;
    }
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

  function stageBox(width,height,scene) {
    const w=width*.88,h=height*.60,aspect=scene?.stageAspect;
    const fittedWidth=aspect?Math.min(w,h*aspect):w;
    const fittedHeight=aspect?Math.min(h,w/aspect):h;
    return {x:width*.5-fittedWidth/2,y:height*.52-fittedHeight/2,width:fittedWidth,height:fittedHeight};
  }
  const poseFor = item => item.state==='warning'?'shock':item.state==='complete'?'excited':item.pose||'calm';

  function projection(scene,box,items,time) {
    const sequence=scene.focusSequence;
    let camera=scene.camera;
    let focusAmount;
    if (sequence && time>=sequence.start && time<sequence.end) {
      const position=progress(time,sequence.start,sequence.end)*sequence.targets.length;
      const index=Math.floor(position);
      const beat=position-index;
      focusAmount=Math.min(1,beat*5,(1-beat)*5);
      camera={target:sequence.targets[index],scale:1.55};
    }
    const focus=camera && items.get(camera.target);
    const t=focus?(focusAmount??progress(time,camera.start,camera.end)):0;
    const zoom=1+(focus?(camera.scale-1)*t:0);
    const cx=.5+(focus?(focus.x-.5)*t:0);
    const cy=.5+(focus?(focus.y-.5)*t:0);
    return {zoom,cx,cy,point:([x,y])=>[box.x+box.width*(.5+(x-cx)*zoom),box.y+box.height*(.5+(y-cy)*zoom)]};
  }

  function contactAt(item,items,box,time,project) {
    const contact=item.contact;
    if (!contact || time<contact.start || time>contact.end) return null;
    const target=items.get(contact.target);
    if (!target?.opacity || !item.opacity) return {reachable:false,distance:null};
    const aspect=box.width/box.height;
    const [tx,ty]=anchor(target,contact.anchor,aspect);
    const dx=(tx-item.x)*box.width/item.scale, dy=(ty-item.y)*box.height/item.scale;
    const angle=item.angle*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
    const reachPoint=[dx*c+dy*s,dy*c-dx*s];
    const w=item.w*box.width,h=item.h*box.height;
    const rigBox={x:-w/2,y:-h/2,width:w,height:h};
    const wing=root.StudioPuppet.wingGeometry(rigBox,{reachPoint},poseFor(item));
    const [x,y]=wing.visible;
    const visible=project.point([item.x+(x*c-y*s)*item.scale/box.width,item.y+(x*s+y*c)*item.scale/box.height]);
    const targetPoint=project.point([tx,ty]);
    const distance=Math.hypot(visible[0]-targetPoint[0],visible[1]-targetPoint[1]);
    const visibleTarget=targetPoint[0]>=box.x && targetPoint[0]<=box.x+box.width &&
      targetPoint[1]>=box.y && targetPoint[1]<=box.y+box.height;
    return {reachPoint,visible,target:targetPoint,distance,reachable:wing.reachable===true && visibleTarget};
  }

  function firstUnreachable(scene,box) {
    const required=scene.objects.filter(item=>item.contact?.required);
    if (!required.length) return null;
    const frames=new Set();
    for (const {contact} of required) for(let frame=contact.start;frame<=contact.end;frame++) frames.add(frame);
    for (const frame of frames) {
      const items=resolve(scene,frame,box.width/box.height);
      const project=projection(scene,box,items,frame);
      for (const {id} of required) {
        const result=contactAt(items.get(id),items,box,frame,project);
        if (result && !result.reachable) return {id,frame,...result};
      }
    }
    return null;
  }

  function pathFor(link,items,box,frame) {
    const from=items.get(link.from),to=items.get(link.to);
    if (frame<link.start || !from.opacity || !to.opacity) return null;
    const aspect=box.width/box.height;
    const a=anchor(from,link.fromAnchor,aspect), b=anchor(to,link.toAnchor,aspect);
    const t=progress(frame,link.start,link.end);
    const distance=([a,b])=>Math.hypot((b[0]-a[0])*box.width,(b[1]-a[1])*box.height);
    const axis=name=>['left','right'].includes(name)?0:['top','bottom'].includes(name)?1:null;
    const axisA=axis(link.fromAnchor),axisB=axis(link.toAnchor);
    const bent=link.route==='orthogonal'||link.route==='auto'&&axisA!==null;
    const primary=axisA??0;
    const mid=(a[primary]+b[primary])/2;
    const first=[...a],last=[...b];
    if (axisB!==null&&axisB!==primary) {
      first[primary]=b[primary];
    } else {
      first[primary]=mid;
      last[primary]=mid;
    }
    const points=bent?(axisB!==null&&axisB!==primary?[a,first,b]:[a,first,last,b]):[a,b];
    const legs=points.slice(1).map((point,index)=>[points[index],point]).filter(leg=>distance(leg)>.001);
    if (!legs.length) return null;
    let remaining=legs.reduce((sum,leg)=>sum+distance(leg),0)*t;
    const segments=[];
    for (const [start,stop] of legs) {
      const length=distance([start,stop]);
      const fraction=Math.min(1,remaining/length);
      const end=start.map((value,index)=>value+(stop[index]-value)*fraction);
      segments.push([start,end]);
      remaining-=length;
      if (remaining<=0) break;
    }
    const [start,end]=segments.at(-1);
    const angle=Math.atan2((end[1]-start[1])*box.height,(end[0]-start[0])*box.width);
    const tip=Math.min(box.width,box.height)*.018*Math.min(1,t*8);
    const head=[-.52,.52].map(side=>[end[0]-tip*Math.cos(angle+side)/box.width,end[1]-tip*Math.sin(angle+side)/box.height]);
    const labelLeg=legs.reduce((best,leg)=>distance(leg)>distance(best)?leg:best);
    const labelPoint=labelLeg[0].map((value,index)=>(value+labelLeg[1][index])/2);
    return {segments:[...segments,[end,head[0]],[end,head[1]]],t,labelPoint};
  }

  function intersects([a,b],r) {
    let enter=0,exit=1;
    for(let axis=0;axis<2;axis++){
      const delta=b[axis]-a[axis];
      if (!delta) {
        if(a[axis]<r[axis] || a[axis]>r[axis+2]) return false;
      } else {
        const x=(r[axis]-a[axis])/delta,y=(r[axis+2]-a[axis])/delta;
        enter=Math.max(enter,Math.min(x,y));
        exit=Math.min(exit,Math.max(x,y));
      }
    }
    return enter<=exit;
  }

  function diagnostics(scene,box,frame,captionTop=Infinity) {
    const aspect=box.width/box.height;
    const items=resolve(scene,frame,aspect);
    const project=projection(scene,box,items,frame);
    const occupied=[];
    const warnings=[];
    const add=(type,roles)=>warnings.push({type,roles});
    for(const item of items.values()){
      const contact=contactAt(item,items,box,frame,project);
      if(contact && !contact.reachable) add('contact',[item.id,item.contact.target]);
      if(!item.opacity || item.kind==='group' || item.overlap) continue;
      const theta=item.angle*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
      const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([u,v])=>{
        const x=u*item.w*item.scale/2;
        const y=(v>0 && item.kind==='symbol' && item.label && !item.appearance ? .68 : v/2)*item.h*item.scale;
        return project.point([item.x+x*c-y*s/aspect,item.y+x*s*aspect+y*c]);
      });
      const r=[Math.min(...corners.map(p=>p[0])),Math.min(...corners.map(p=>p[1])),
        Math.max(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[1]))];
      if(r[3]>captionTop && r[1]<captionTop) add('collision',[item.id,'caption']);
      occupied.push({item,r});
    }
    const isText=item=>item.kind==='text'||Boolean(item.label);
    for(let i=0;i<occupied.length;i++) for(const b of occupied.slice(i+1)){
      const a=occupied[i];
      if(a.item.parent===b.item.id||b.item.parent===a.item.id) continue;
      if(!isText(a.item)&&!isText(b.item)&&a.item.kind!=='media'&&b.item.kind!=='media') continue;
      if(a.r[0]<b.r[2]&&b.r[0]<a.r[2]&&a.r[1]<b.r[3]&&b.r[1]<a.r[3]) add('collision',[a.item.id,b.item.id]);
    }
    for(const link of scene.links){
      if(link.overlap) continue;
      const path=pathFor(link,items,box,frame);
      if(!path) continue;
      const lines=path.segments.map(segment=>segment.map(project.point));
      if(lines.some(segment=>segment.some(point=>point[1]>captionTop))) add('collision',[link.from+' → '+link.to,'caption']);
      if(link.label && path.t===1){
        const unit=Math.min(box.width,box.height);
        const center=project.point([path.labelPoint[0],path.labelPoint[1]-unit*.03/box.height]);
        const [x,y]=center, w=unit*.2*project.zoom,h=unit*.03*project.zoom;
        for(const {item,r} of occupied){
          if(x-w<r[2]&&r[0]<x+w&&y-h<r[3]&&r[1]<y+h) add('collision',[link.label,item.id]);
        }
        if(y+h>captionTop) add('collision',[link.label,'caption']);
      }
      for(const {item,r} of occupied){
        if(item.id===link.from||item.id===link.to) continue;
        const pad=project.zoom*Math.max(2,Math.min(box.width,box.height)*.006)/2;
        const expanded=[r[0]-pad,r[1]-pad,r[2]+pad,r[3]+pad];
        if(lines.some(segment=>intersects(segment,expanded))) add('collision',[item.id,link.from+' → '+link.to]);
      }
    }
    return warnings;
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

  function drawSymbol(ctx,kind,w,h,ink) {
    if (!w || !h) return;
    ctx.save();
    ctx.scale(w/100,h/100);
    ctx.translate(-50,-50);
    const shape=(color,x,y,width,height,radius)=>{
      ctx.fillStyle=color;
      ctx.beginPath();ctx.roundRect(x,y,width,height,radius);ctx.fill();
    };
    const disc=(color,x,y,radius)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
    };
    if (kind==='snack') {
      shape('#b97130',10,8,80,86,19);
      shape('#f4c970',10,4,80,83,19);
      ctx.fillStyle='#834923';
      for (const [x,y,r] of [[29,24,5],[56,18,4],[68,38,7],[33,45,7],[51,68,5],[72,67,4],[25,68,3]]) disc('#834923',x,y,r);
    } else if (kind==='sun') {
      ctx.strokeStyle='#d28d25';ctx.lineWidth=4;
      ctx.beginPath();
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4,c=Math.cos(angle),s=Math.sin(angle);
        ctx.moveTo(50+33*c,50+33*s);ctx.lineTo(50+47*c,50+47*s);
      }
      ctx.stroke();disc('#f4bf4e',50,50,27);disc('#ffe498',42,42,11);
    } else if (kind==='molecule') {
      ctx.strokeStyle='#657d9c';ctx.lineWidth=11;
      ctx.beginPath();ctx.moveTo(23,27);ctx.lineTo(52,53);ctx.lineTo(80,31);ctx.stroke();
      disc('#699ee5',23,27,19);disc('#284e84',52,53,24);disc('#8cbcf3',80,31,17);
      disc('#d1e7ff',17,22,5);disc('#8eb1e1',46,47,7);
    } else if (kind==='book') {
      shape('#251d27',9,4,82,94,8);
      shape(ink,8,1,77,93,7);
      shape('#e0bf90',17,12,10,71,2);
      shape('#f1d9a7',33,14,42,10,2);
      shape('#f1d9a7',34,71,36,4,1);
    } else if (kind==='door') {
      shape('#241e24',0,0,100,100,8);
      shape('#695064',6,3,88,95,4);
      shape('#44334a',14,9,71,39,4);
      shape('#846075',14,53,71,37,4);
      disc('#ecc18b',82,55,4);
    } else if (kind==='hinge') {
      disc('#4b3230',50,50,44);
      disc('#e6ab6c',50,50,35);
      disc('#76534f',50,50,14);
      disc('#ffdfa7',45,43,8);
    } else if (kind==='lever') {
      shape('#523a36',2,20,96,65,18);
      shape('#edc188',2,12,96,61,17);
      shape('#fff0b4',13,19,72,13,5);
    }
    ctx.restore();
  }

  function paint(ctx,scene,box,frame,palette,media,reduced=false) {
    const time = reduced ? duration : frame;
    const aspect = box.width/box.height;
    const items = resolve(scene,time,aspect);
    const unit = Math.min(box.width,box.height);
    const marks = { warning:'#e36d55', blue:'#3a79d8', red:'#bb4135', gold:'#c68b26' };
    const color = tone => marks[tone] || palette[tone] || palette.accent;
    const project=projection(scene,box,items,time);
    const xx = v=>box.x+box.width*v;
    const yy = v=>box.y+box.height*v;
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x,box.y,box.width,box.height);
    ctx.clip();
    if (project.zoom>1) {
      ctx.translate(xx(.5),yy(.5));
      ctx.scale(project.zoom,project.zoom);
      ctx.translate(-xx(project.cx),-yy(project.cy));
    }
    for (const item of items.values()) {
      if (item.kind!=='group'||!item.appearance||!item.opacity) continue;
      const w=box.width*item.w,h=box.height*item.h;
      ctx.save();
      ctx.strokeStyle=palette.muted;
      ctx.setLineDash([5,4]);
      ctx.strokeRect(xx(item.x)-w/2,yy(item.y)-h/2,w,h);
      ctx.translate(xx(item.x),yy(item.y)-h/2-unit*.012);
      ctx.font=`650 ${Math.max(10,unit*.027)}px "DejaVu Sans",sans-serif`;
      ctx.textBaseline='middle';
      ctx.textAlign='center';
      const labelWidth=Math.min(w,ctx.measureText(item.label).width+unit*.03);
      ctx.fillStyle=palette.background;
      ctx.fillRect(-labelWidth/2,-unit*.016,labelWidth,unit*.032);
      ctx.fillStyle=palette.ink;
      ctx.fillText(item.label,0,0,Math.max(1,labelWidth-unit*.018));
      ctx.restore();
    }
    for (const link of scene.links) {
      const path=pathFor(link,items,box,time);
      if(!path) continue;
      ctx.strokeStyle=color(link.tone);
      ctx.lineWidth=Math.max(2,unit*.006);
      ctx.beginPath();
      for(const [a,b] of path.segments) {
        ctx.moveTo(xx(a[0]),yy(a[1]));
        ctx.lineTo(xx(b[0]),yy(b[1]));
      }
      ctx.stroke();
      if(link.label && path.t===1) {
        ctx.save();
        ctx.translate(xx(path.labelPoint[0]),yy(path.labelPoint[1])-unit*.03);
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
        const contact=contactAt(item,items,box,time,project);
        const pointing=item.pose==='point'||contact?.reachPoint;
        root.StudioPuppet?.draw(ctx,{x:-w/2,y:-h/2,width:w,height:h},
          {armPose:pointing?'point':undefined,eyeDirection:pointing?1:0,reachPoint:contact?.reachPoint},poseFor(item));
      } else if (item.kind==='media') {
        media(ctx,item.slot,{x:-w/2,y:-h/2,width:w,height:h});
      } else if (item.kind==='text') {
        label(ctx,item.label,w,h,palette.ink,unit);
      } else if (item.kind==='symbol') {
        const entry=root.StudioProceduralCatalog?.get(item.symbol);
        const reference=entry&&{id:entry.id,version:entry.version,...(entry.parameter?{count:entry.parameter[3]}:{})};
        const symbolInk=item.appearance?palette.ink:ink;
        const symbolHeight=item.appearance&&item.label?h*.68:h;
        if (entry) root.StudioProceduralCatalog.draw(ctx,reference,{x:-w/2,y:-h/2,width:w,height:symbolHeight},symbolInk);
        else drawSymbol(ctx,item.symbol,w,symbolHeight,symbolInk);
        if(item.label) {
          ctx.translate(0,h*(item.appearance?.30:.52));
          label(ctx,item.label,w,h*.34,palette.ink,unit);
        }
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
          const x=(i-(count-1)/2)*radius*2.6;
          if(item.symbol) {
            ctx.save();ctx.translate(x,0);
            drawSymbol(ctx,item.symbol,radius*2,radius*2,ink);
            ctx.restore();
          } else {
            ctx.beginPath();ctx.arc(x,0,radius,0,Math.PI*2);ctx.fill();
          }
        }
      } else {
        const width = item.kind==='bar' ? w*item.value/item.max : w;
        ctx.beginPath();
        ctx.roundRect(-w/2,-h/2,width,h,Math.min(width,h)*.15);
        if (item.appearance==='technical') {
          ctx.strokeStyle=palette.ink;
          ctx.setLineDash([4,3]);
          ctx.stroke();
        } else if (item.appearance!=='minimal') ctx.fill();
        label(ctx,item.label,w,h,item.appearance&&item.appearance!=='cards'?palette.ink:item.tone==='surface'||item.tone==='shade'?palette.ink:palette.background,unit);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  root.StudioSceneActions = { validate, resolve, anchor, stageBox, projection, contactAt, firstUnreachable, diagnostics, pathFor, paint };
  if (typeof module!=='undefined') module.exports = root.StudioSceneActions;
})(typeof window==='undefined'?globalThis:window);
