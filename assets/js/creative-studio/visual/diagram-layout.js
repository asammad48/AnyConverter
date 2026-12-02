(function (root) {
  'use strict';

  const TYPES = Object.freeze(['flowchart','process','comparison','concept-map','timeline','branch','merge','grouped']);
  const DIRECTIONS = Object.freeze(['horizontal','vertical']);
  const ROLES = Object.freeze(['source','step','decision','result','milestone','concept','group']);
  const ID = /^[a-z][a-z0-9-]{0,35}$/;
  const LIMITS = Object.freeze({nodes:32,edges:48,groups:8,label:96});
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const finite = value => Number.isFinite(value);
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
    const ids=new Set();
    for(const node of model.nodes||[]){
      if(!only(node,['id','label','role','group','symbol','overlap'])||!ID.test(node.id||'')||ids.has(node.id)||
        !clean(node.label,LIMITS.label)||!ROLES.includes(node.role||'step')||
        (node.group!==undefined&&!ID.test(node.group))||(node.symbol!==undefined&&(!ID.test(node.symbol)||!root.StudioProceduralCatalog?.get(node.symbol)))||
        (node.overlap!==undefined&&typeof node.overlap!=='boolean')) errors.push(ids.has(node.id)?'diagram.duplicateId':'diagram.invalidNode');
      ids.add(node.id);
    }
    const groupIds=new Set();
    for(const group of model.groups||[]){
      if(!only(group,['id','label'])||!ID.test(group.id||'')||groupIds.has(group.id)||!clean(group.label,LIMITS.label)) errors.push('diagram.invalidGroup');
      groupIds.add(group.id);
    }
    for(const node of model.nodes||[]) if(node.group&&!groupIds.has(node.group)) errors.push('diagram.missingGroup');
    const edgeIds=new Set();
    for(const edge of model.edges||[]){
      if(!only(edge,['id','from','to','label','fromAnchor','toAnchor','route','overlap'])||!ID.test(edge.id||'')||edgeIds.has(edge.id)||
        !ids.has(edge.from)||!ids.has(edge.to)||edge.from===edge.to||
        (edge.label!==undefined&&!clean(edge.label,64))||
        (edge.route!==undefined&&!['auto','direct','orthogonal'].includes(edge.route))||
        (edge.overlap!==undefined&&typeof edge.overlap!=='boolean')) errors.push(!ids.has(edge.from)||!ids.has(edge.to)?'diagram.missingTarget':'diagram.invalidEdge');
      edgeIds.add(edge.id);
    }
    const reveal=model.revealOrder||[...(model.nodes||[]).map(n=>n.id),...(model.edges||[]).map(e=>e.id)];
    if(!Array.isArray(reveal)||new Set(reveal).size!==reveal.length||reveal.some(id=>!ids.has(id)&&!edgeIds.has(id))) errors.push('diagram.invalidReveal');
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
    const direction=portrait?'vertical':model.direction;
    const level=levels(model);
    if(model.type==='timeline') model.nodes.forEach((node,index)=>level.set(node.id,index));
    if(model.type==='comparison') model.nodes.forEach((node,index)=>level.set(node.id,index));
    const buckets=new Map();
    model.nodes.forEach(node=>{const key=level.get(node.id)||0;(buckets.get(key)||buckets.set(key,[]).get(key)).push(node);});
    const depth=Math.max(...buckets.keys(),0)+1;
    const geometry=[];
    for(const [column,nodes] of [...buckets.entries()].sort((a,b)=>a[0]-b[0])){
      nodes.sort((a,b)=>a.id.localeCompare(b.id));
      nodes.forEach((node,index)=>{
        const primary=(column+1)/(depth+1),secondary=(index+1)/(nodes.length+1);
        const x=direction==='horizontal'?primary:secondary;
        const y=direction==='horizontal'?secondary:primary;
        const vertical=direction==='vertical';
        const horizontalWidth=Math.min(.16,.74/Math.max(1,depth));
        geometry.push({...node,x,y,w:vertical?.48:horizontalWidth,h:vertical?.12:.22});
      });
    }
    const dense=model.nodes.length>10||model.edges.length>14;
    return {ok:true,direction,dense,overviewFocus:dense&&(model.overviewFocus!==false),nodes:geometry,
      edges:model.edges.map(edge=>({...edge})),groups:model.groups||[],accessibilityDescription:model.accessibilityDescription||
        `${model.type} diagram with ${model.nodes.length} nodes and ${model.edges.length} relationships.`};
  }

  function toScene(model,aspect=16/9,durationFrames=150){
    const result=layout(model,aspect); if(!result.ok) return result;
    const order=model.revealOrder||[...model.nodes.map(n=>n.id),...model.edges.map(e=>e.id)];
    const tick=Math.max(3,Math.floor((durationFrames-12)/Math.max(1,order.length)));
    const objects=result.nodes.map(node=>{const start=Math.max(0,order.indexOf(node.id))*tick;
      return {id:node.id,kind:node.symbol?'symbol':'card',x:node.x,y:node.y,w:node.w,h:node.h,label:node.label,symbol:node.symbol,tone:node.role==='result'?'accent':'surface',
        overlap:Boolean(node.overlap),keys:[{frame:0,opacity:0,scale:.92},{frame:start,opacity:0,scale:.92},{frame:Math.min(durationFrames-1,start+8),opacity:1,scale:1}]};});
    const links=result.edges.map(edge=>{const start=Math.max(0,order.indexOf(edge.id))*tick;
      return {from:edge.from,to:edge.to,start,end:Math.min(durationFrames-1,start+10),label:edge.label,overlap:Boolean(edge.overlap),
        fromAnchor:result.direction==='horizontal'?'right':'bottom',toAnchor:result.direction==='horizontal'?'left':'top'};});
    const stageAspect=result.direction==='vertical'?(aspect<.85?.82:1.25):(aspect>1.2?2.6:1.12);
    return {ok:true,scene:{version:1,objective:model.accessibilityDescription||'Explain semantic relationships',intent:model.type,
      replaceVisual:true,objects,links,stageAspect}};
  }

  root.StudioDiagramLayout={TYPES,DIRECTIONS,ROLES,LIMITS,validation,validate,layout,toScene};
  if(typeof module!=='undefined') module.exports=root.StudioDiagramLayout;
})(typeof window!=='undefined'?window:globalThis);
