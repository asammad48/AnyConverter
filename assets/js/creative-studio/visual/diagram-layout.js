(function (root) {
  'use strict';

  const TYPES = Object.freeze(['flowchart','process','comparison','concept-map','timeline','branch','merge','grouped']);
  const DIRECTIONS = Object.freeze(['horizontal','vertical']);
  const ROLES = Object.freeze(['source','step','decision','result','milestone','concept','group']);
  const ID = /^[a-z][a-z0-9-]{0,35}$/;
  const LIMITS = Object.freeze({nodes:32,edges:48,groups:8,label:96});
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const ANCHORS = Object.freeze(['center','top','bottom','left','right','reach','grip']);
  const ROUTES = Object.freeze(['auto','direct','orthogonal']);
  const isId = value => typeof value === 'string' && ID.test(value);
  const clean = (value, limit) => typeof value === 'string' && value.length > 0 && value.length <= limit;
  const only = (value, keys) => object(value) && Object.keys(value).every(key => keys.includes(key));

  function validation(model) {
    const errors=[];
    if (!only(model,['version','type','direction','nodes','edges','groups','revealOrder','accessibilityDescription','style','overviewFocus'])) return ['diagram.unsupportedFields'];
    if (model.version!==1) errors.push('diagram.unsupportedVersion');
    if (!TYPES.includes(model.type)) errors.push('diagram.unsupportedType');
    if (!DIRECTIONS.includes(model.direction)) errors.push('diagram.unsupportedDirection');
    if (!Array.isArray(model.nodes)||model.nodes.length<2||model.nodes.length>LIMITS.nodes) errors.push('diagram.nodeLimit');
    if (!Array.isArray(model.edges)||model.edges.length>LIMITS.edges) errors.push('diagram.edgeLimit');
    if (model.groups!==undefined&&(!Array.isArray(model.groups)||model.groups.length>LIMITS.groups)) errors.push('diagram.groupLimit');
    if (errors.length) return errors;
    const ids=new Set();
    const allIds=new Set();
    for(const node of model.nodes){
      if (!object(node)) { errors.push('diagram.invalidNode'); continue; }
      if(!only(node,['id','label','role','group','symbol','overlap'])||!isId(node.id)||ids.has(node.id)||
        !clean(node.label,LIMITS.label)||!ROLES.includes(node.role||'step')||
        (node.group!==undefined&&!isId(node.group))||(node.symbol!==undefined&&(!isId(node.symbol)||!root.StudioProceduralCatalog?.get(node.symbol)))||
        (node.overlap!==undefined&&typeof node.overlap!=='boolean')) errors.push(ids.has(node.id)?'diagram.duplicateId':'diagram.invalidNode');
      ids.add(node.id);
      allIds.add(node.id);
    }
    const groupIds=new Set();
    for(const group of model.groups||[]){
      if (!only(group,['id','label']) || !isId(group.id) || !clean(group.label,LIMITS.label)) { errors.push('diagram.invalidGroup'); continue; }
      if (allIds.has(group.id)) errors.push('diagram.duplicateId');
      groupIds.add(group.id);
      allIds.add(group.id);
    }
    for(const node of model.nodes||[]) if(node?.group&&!groupIds.has(node.group)) errors.push('diagram.missingGroup');
    const edgeIds=new Set();
    for(const edge of model.edges){
      if (!object(edge)) { errors.push('diagram.invalidEdge'); continue; }
      if (allIds.has(edge.id)) errors.push('diagram.duplicateId');
      if(!only(edge,['id','from','to','label','fromAnchor','toAnchor','route','overlap'])||!isId(edge.id)||edgeIds.has(edge.id)||
        !ids.has(edge.from)||!ids.has(edge.to)||edge.from===edge.to||
        (edge.label!==undefined&&!clean(edge.label,64))||
        (edge.route!==undefined&&!ROUTES.includes(edge.route))||
        [edge.fromAnchor,edge.toAnchor].some(anchor=>anchor!==undefined&&!ANCHORS.includes(anchor))||
        (edge.overlap!==undefined&&typeof edge.overlap!=='boolean')) errors.push(!ids.has(edge.from)||!ids.has(edge.to)?'diagram.missingTarget':'diagram.invalidEdge');
      edgeIds.add(edge.id);
      allIds.add(edge.id);
    }
    const reveal=model.revealOrder;
    if(reveal!==undefined&&(!Array.isArray(reveal)||reveal.length!==ids.size+edgeIds.size||
      new Set(reveal).size!==reveal.length||reveal.some(id=>!ids.has(id)&&!edgeIds.has(id)))) errors.push('diagram.invalidReveal');
    if(model.accessibilityDescription!==undefined&&!clean(model.accessibilityDescription,400)) errors.push('diagram.invalidDescription');
    if(model.style!==undefined&&!['cards','minimal','technical'].includes(model.style)) errors.push('diagram.unsupportedStyle');
    if(model.overviewFocus!==undefined&&typeof model.overviewFocus!=='boolean') errors.push('diagram.invalidOverview');
    return [...new Set(errors)];
  }
  const validate=model=>validation(model).length===0;

  function levels(model){
    const incoming=new Map(model.nodes.map(n=>[n.id,0]));
    model.edges.forEach(e=>incoming.set(e.to,(incoming.get(e.to)||0)+1));
    const level=new Map(model.nodes.map(n=>[n.id,0]));
    const queue=model.nodes.filter(n=>incoming.get(n.id)===0).map(n=>n.id);
    const seen=new Set();
    while(queue.length){
      const id=queue.shift(); if(seen.has(id)) continue; seen.add(id);
      for(const edge of model.edges.filter(e=>e.from===id)){
        level.set(edge.to,Math.max(level.get(edge.to)||0,(level.get(id)||0)+1));
        incoming.set(edge.to,incoming.get(edge.to)-1); if(incoming.get(edge.to)===0) queue.push(edge.to);
      }
    }
    model.nodes.filter(n=>!seen.has(n.id)).forEach((n,index)=>level.set(n.id,index));
    return level;
  }

  function layout(model,aspect=16/9){
    const errors=validation(model); if(errors.length) return {ok:false,errors};
    const portrait=aspect<.85;
    const compactChain=aspect<=1.12 && model.nodes.length>=3 && ['process','timeline'].includes(model.type);
    const direction=portrait||compactChain?'vertical':model.direction;
    const level=levels(model);
    if(model.type==='timeline') model.nodes.forEach((node,index)=>level.set(node.id,index));
    if(model.type==='comparison') model.nodes.forEach((node,index)=>level.set(node.id,index));
    const buckets=new Map();
    model.nodes.forEach(node=>{const key=level.get(node.id)||0;(buckets.get(key)||buckets.set(key,[]).get(key)).push(node);});
    const depth=Math.max(...buckets.keys(),0)+1;
    const geometry=[];
    const vertical=direction==='vertical';
    const stageAspect=vertical ? (portrait || compactChain ? 0.82 : 1.25) : (aspect>1.2 ? 2.6 : 1.12);
    const sizeNode=(node,x,y,width,height)=>{
      const w=Math.min(width,.92), h=Math.min(height,.84);
      return {...node,w,h,x:Math.max(.04+w/2,Math.min(.96-w/2,x)),y:Math.max(.07+h/2,Math.min(.91-h/2,y))};
    };
    if (model.type==='concept-map'&&model.nodes.length<=10) {
      model.nodes.forEach((node,index)=>{
        const angle=2*Math.PI*index/model.nodes.length-Math.PI/2;
        geometry.push(sizeNode(node,.5+.32*Math.cos(angle),.49+.31*Math.sin(angle),.17,.14));
      });
    } else {
      for(const [column,nodes] of [...buckets.entries()].sort((a,b)=>a[0]-b[0])){
        nodes.forEach((node,index)=>{
          const primary=.07+.86*(column+.5)/depth;
          const secondary=.08+.84*(index+.5)/nodes.length;
          const width=vertical?Math.min(.56,.7/nodes.length):Math.min(.22,.71/depth);
          const height=vertical?Math.min(.2,.66/depth):Math.min(.28,.66/nodes.length);
          geometry.push(sizeNode(node,vertical?secondary:primary,vertical?primary:secondary,width,height));
        });
      }
    }
    const groups=(model.groups||[]).flatMap(group=>{
      const members=geometry.filter(node=>node.group===group.id);
      if (!members.length) return [];
      const left=Math.max(.01,Math.min(...members.map(n=>n.x-n.w/2))-.02);
      const right=Math.min(.99,Math.max(...members.map(n=>n.x+n.w/2))+.02);
      const top=Math.max(.01,Math.min(...members.map(n=>n.y-n.h/2))-.018);
      const bottom=Math.min(.99,Math.max(...members.map(n=>n.y+n.h/2))+.024);
      return [{...group,x:(left+right)/2,y:(top+bottom)/2,w:right-left,h:bottom-top}];
    });
    const dense=model.nodes.length>10||model.edges.length>14;
    return {ok:true,direction,dense,stageAspect,overviewFocus:dense&&(model.overviewFocus!==false),nodes:geometry,
      edges:model.edges,groups,accessibilityDescription:model.accessibilityDescription||
        `${model.type} diagram with ${model.nodes.length} nodes and ${model.edges.length} relationships.`};
  }

  function toScene(model,aspect=16/9,durationFrames=150){
    const result=layout(model,aspect);
    if (!result.ok) return result;
    if (!Number.isInteger(durationFrames)||durationFrames<1||durationFrames>18000) return {ok:false,errors:['diagram.invalidDuration']};
    const order=model.revealOrder||[...model.nodes.map(n=>n.id),...model.edges.map(e=>e.id)];
    const hold=Math.min(durationFrames-1,Math.max(12,Math.floor(durationFrames*.24)));
    const settle=durationFrames-1-hold;
    const fade=Math.min(8,settle);
    const startFor=id=>Math.floor(Math.max(0,order.indexOf(id))*(settle-fade)/Math.max(1,order.length-1));
    const objects=result.groups.map(group=>({...group,kind:'group',appearance:model.style||'cards',overlap:true}));
    for (const node of result.nodes) {
      const start=startFor(node.id);
      const keys=fade?[{frame:0,opacity:0,scale:.92},{frame:start+fade,opacity:1,scale:1}]:undefined;
      if (start&&keys) keys.splice(1,0,{frame:start,opacity:0,scale:.92});
      objects.push({id:node.id,kind:node.symbol?'symbol':'card',x:node.x,y:node.y,w:node.w,h:node.h,
        label:node.label,symbol:node.symbol,tone:node.role==='result'?'accent':'surface',
        appearance:model.style||'cards',overlap:Boolean(node.overlap),keys});
    }
    const byId=new Map(result.nodes.map(node=>[node.id,node]));
    const links=result.edges.map(edge=>{
      const start=Math.min(Math.max(0,settle-1),Math.max(startFor(edge.id),startFor(edge.from),startFor(edge.to)));
      const from=byId.get(edge.from),to=byId.get(edge.to);
      const horizontal=result.direction==='horizontal';
      const forward=horizontal?from.x<=to.x:from.y<=to.y;
      return {from:edge.from,to:edge.to,start,end:Math.max(start+1,Math.min(settle,start+fade)),
        label:edge.label,overlap:Boolean(edge.overlap),route:edge.route||'auto',
        fromAnchor:edge.fromAnchor||(horizontal?(forward?'right':'left'):(forward?'bottom':'top')),
        toAnchor:edge.toAnchor||(horizontal?(forward?'left':'right'):(forward?'top':'bottom'))};
    }).filter(()=>durationFrames>1);
    const focus=result.overviewFocus&&settle>18?result.nodes.filter((_,index)=>index%Math.ceil(result.nodes.length/4)===0).map(node=>node.id):undefined;
    return {ok:true,scene:{version:1,objective:result.accessibilityDescription.slice(0,180),intent:model.type,
      replaceVisual:true,stepIndicator:true,objects,links,stageAspect:result.stageAspect,
      ...(focus?{focusSequence:{targets:focus,start:settle,end:durationFrames-1}}:{})}};
  }

  root.StudioDiagramLayout={TYPES,DIRECTIONS,ROLES,ANCHORS,ROUTES,LIMITS,validation,validate,layout,toScene};
  if(typeof module!=='undefined') module.exports=root.StudioDiagramLayout;
})(typeof window!=='undefined'?window:globalThis);
