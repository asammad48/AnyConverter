'use strict';

// Authored compositions consumed by the production Scene actions editor.
const rectangle=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
const item=(id,kind,x,y,w,h,extra={})=>({id,kind,x,y,w,h,...extra});
const vector=(id,x,y,w,h,tone,points=rectangle,fill=true,extra={})=>
  item(id,'vector',x,y,w,h,{tone,geometry:{points,fill},...extra});
const label=(id,text,x,y,w=.35)=>item(id,'text',x,y,w,.09,{label:text,overlap:true});
const pin=(id,x,y,portrait)=>item(id,'dot',x,y,.015,.018,{
  tone:'ink',overlap:true,...(portrait?{responsive:{portrait:{x:portrait[0],y:portrait[1]}}}:{})
});
const connect=(from,to,tone,start=8,flow,foreground=false)=>({
  from,to,start,end:start+24,tone,route:'direct',overlap:true,foreground,...(flow?{flow:{count:flow,period:60}}:{})
});
const scene=(title,caption,duration,objects,links)=>({title,caption,duration,actions:{
  version:1,objective:caption,intent:title,stageMode:'illustration',replaceVisual:true,objects,links
}});
const frame=[[-.48,.48],[-.27,-.48],[.48,-.48],[.24,.48]];
function panel(id,x,y,w,h) {
  const carrier=item(id,'group',x,y,w,h);
  const pieces=[carrier,vector(id+'-rim',0,0,w,h,'ink',frame,true,{parent:id,overlap:true}),
    vector(id+'-glass',0,0,w*.94,h*.91,'blue',frame,true,{parent:id,overlap:true})];
  for (const offset of [-.27,0,.27]) {
    const column=pieces.length;
    pieces.push(vector(id+'-rail-'+column,0,0,w*.94,h*.91,'surface',
      [[offset-.12,.46],[offset+.12,-.46]],false,{parent:id,overlap:true}));
  }
  for (const offset of [-.18,.13]) {
    pieces.push(vector(id+'-bus-'+pieces.length,0,0,w*.94,h*.91,'ink',
      [[-.37-offset*.21,offset],[.36-offset*.21,offset]],false,{parent:id,overlap:true}));
  }
  return pieces;
}

function radiation() {
  const objects=[
    item('sun','symbol',.15,.19,.2,.24,{symbol:'sun',tone:'gold',responsive:{portrait:{x:.21,y:.15},square:{x:.17,y:.15,w:.23}}}),
    ...panel('collector',.58,.65,.68,.48),
    label('radiation','Incoming sunlight',.55,.18,.45),
    label('collector-label','Photovoltaic modules',.59,.97,.62)
  ];
  const links=[];
  for (let i=0;i<4;i++) {
    objects.push(pin('ray-'+i,.25+i*.12,.31),pin('surface-'+i,.37+i*.13,.58+i*.045));
    links.push(connect('ray-'+i,'surface-'+i,'gold',8+i*5,3,true));
  }
  return scene('Light strikes the panel','Photovoltaic cells absorb energy from incoming sunlight.',210,objects,links);
}

function separation() {
  const objects=[
    label('source','Incoming photon',.5,.08,.65),
    vector('upper-layer',.5,.36,.84,.17,'blue',rectangle,true,{overlap:true}),
    vector('junction',.5,.49,.84,.09,'shade',rectangle,true,{overlap:true}),
    vector('lower-layer',.5,.63,.84,.18,'red',rectangle,true,{overlap:true}),
    label('n-label','n-type silicon',.31,.36,.4),label('j-label','Junction',.28,.49,.34),
    label('p-label','p-type silicon',.31,.63,.4),
    label('electron','− Electrons',.73,.24,.31),label('hole','+ Holes',.72,.76,.28),
    pin('photon',.52,.15),pin('pair',.6,.49),pin('negative-contact',.76,.33),pin('positive-contact',.75,.66),
    label('field-label','Junction field separates mobile charge',.5,.91,.91)
  ];
  return scene('Inside a photovoltaic cell','Absorbed light can free an electron and leave a hole.',270,objects,[
    connect('photon','pair','gold',8,3,true),connect('pair','negative-contact','ink',58,2,true),
    connect('pair','positive-contact','ink',72,2,true)]);
}

function circuit() {
  const objects=[label('circuit-label','ONE SERIES PATH',.48,.12,.65)];
  const links=[];
  for (let i=0;i<3;i++) {
    const x=.17+i*.3;
    const layers=panel('cell-'+i,x,.47,.24,.4);
    const portrait=[.36,.29+i*.23];
    layers[0].responsive={portrait:{x:portrait[0],y:portrait[1]}};
    for (const layer of layers.slice(1)) layer.responsive={portrait:{h:layer.h*.47,w:layer.w*1.13}};
    objects.push(...layers);
    objects.push(pin('input-'+i,x-.11,.47,[.23,portrait[1]]),pin('output-'+i,x+.11,.47,[.49,portrait[1]]));
    links.push(connect('input-'+i,'output-'+i,'ink',18+i*15,2,true));
    if (i) links.push(connect('output-'+(i-1),'input-'+i,'accent',19+i*15,2,true));
  }
  const output=label('dc-label','DC load',.55,.94,.28);
  output.responsive={portrait:{x:.77,y:.95,w:.31}};
  const load=vector('load',.55,.80,.12,.12,'gold',[[-.5,0],[-.33,-.4],[-.16,.4],[0,-.4],[.16,.4],[.33,-.4],[.5,0]],false,
    {responsive:{portrait:{x:.78,y:.60,w:.18,h:.12}}});
  objects.push(output,load,pin('return-right',.87,.80,[.78,.85]),pin('return-left',.07,.80,[.78,.29]));
  links.push(connect('output-2','return-right','accent',63,2,true),
    {...connect('return-right','load','accent',70,2,true),toAnchor:'right'},
    {...connect('load','return-left','accent',80,3,true),fromAnchor:'left'},
    {...connect('return-left','input-0','accent',93,2,true),route:'orthogonal',
      fromAnchor:'top',toAnchor:'left'});
  return scene('Cells make a circuit','Connecting cells in series adds their voltages along one current path.',240,objects,links);
}

function inverter() {
  const wave=(id,x,y,tone,offset,amplitude,portrait)=>item(id,'waveform',x,y,.33,.42,{
    tone,geometry:{cycles:2,offset,amplitude,start:62,end:128},
    responsive:{portrait:{x:.5,y:portrait,w:.82,h:.24},square:{x:.5,y:portrait,w:.72,h:.22}}
  });
  const left=label('dc-key','DC · one polarity',.22,.75,.35);
  left.responsive={portrait:{x:.5,y:.07,w:.82},square:{x:.5,y:.07,w:.68}};
  const right=label('ac-key','AC · reverses polarity',.78,.75,.42);
  right.responsive={portrait:{x:.5,y:.91,w:.85},square:{x:.5,y:.91,w:.68}};
  return scene('The inverter changes the waveform','The AC output alternates polarity at the intended frequency.',240,[
    wave('direct-wave',.22,.46,'gold',.25,0,.23),wave('alternating-wave',.78,.46,'accent',0,.39,.72),
    item('converter','symbol',.5,.46,.15,.38,{symbol:'inverter',tone:'ink',responsive:{portrait:{x:.5,y:.48,w:.22,h:.18},square:{x:.5,y:.48,w:.18,h:.17}}}),
    left,right
  ],[]);
}

function distribution() {
  const house=[[-.5,.5],[-.5,-.03],[0,-.5],[.5,-.03],[.5,.5]];
  const composition=scene('One supply, separate destinations','A grid-tied inverter can serve home loads or export through the grid connection.',240,[
    ...panel('array',.19,.52,.24,.36),
    item('inverter','symbol',.44,.52,.14,.25,{symbol:'inverter',tone:'ink'}),
    vector('home',.81,.27,.24,.35,'blue',house,true),
    vector('door',.81,.35,.06,.17,'ink'),
    item('pylon','symbol',.81,.76,.25,.35,{symbol:'power-grid',tone:'ink'}),
    label('home-key','Home loads',.81,.06,.33),label('grid-key','Grid connection',.8,.98,.38),
    label('array-key','Solar array',.19,.82,.35),label('inv-key','Inverter',.44,.81,.23),
    pin('array-out',.30,.52),pin('inv-in',.37,.52),pin('inv-out',.51,.52),
    pin('junction',.62,.52),pin('house-in',.69,.28),pin('grid-in',.69,.74)
  ],[connect('array-out','inv-in','gold',4,2),connect('inv-out','junction','accent',28,2),
    connect('junction','house-in','accent',50,3),connect('junction','grid-in','accent',64,3)]);
  const portrait={
    array:[.31,.25],inverter:[.61,.42],home:[.20,.76],door:[.20,.80],pylon:[.77,.75],
    'home-key':[.19,.965],'grid-key':[.76,.965],'array-key':[.31,.48],'inv-key':[.82,.42],
    'array-out':[.43,.28],'inv-in':[.55,.36],'inv-out':[.61,.52],junction:[.61,.59],
    'house-in':[.26,.65],'grid-in':[.73,.65]
  };
  for (const item of composition.actions.objects) {
    if (!portrait[item.id]) continue;
    const [x,y]=portrait[item.id];
    item.responsive={portrait:{x,y},square:{x:.5+(x-.5)*.93,y:.5+(y-.5)*.92}};
  }
  return composition;
}
module.exports=[radiation(),separation(),circuit(),inverter(),distribution()];
