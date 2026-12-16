'use strict';

const node=(id,kind,x,y,w,h,extra={})=>({id,kind,x,y,w,h,...extra});
const label=(id,copy,x,y,w=.32)=>node(id,'text',x,y,w,.1,{label:copy,overlap:true});
const mark=(id,x,y,keys)=>node(id,'dot',x,y,.025,.03,{tone:'ink',overlap:true,keys});
const tile=(id,copy,x,y,tone='surface')=>node(id,'card',x,y,.23,.16,{label:copy,tone});
const link=(from,to,tone='accent',start=10)=>({from,to,start,end:start+22,route:'auto',fromAnchor:'right',toAnchor:'left',tone,flow:{count:3,period:75}});
const polygon=(id,x,y,w,h,tone,points,keys)=>node(id,'vector',x,y,w,h,{tone,geometry:{points,fill:true},overlap:true,keys});
const rect=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
function example(id,title,caption,objects,links,duration=180,cues){
  return {id,title,caption,duration,actions:{version:1,objective:caption,intent:title,stageMode:'illustration',
    replaceVisual:true,objects,links,...(cues?{cues}:{})}};
}
const organ=[[-.49,-.09],[-.35,-.42],[0,-.26],[.35,-.42],[.49,-.09],[.36,.12],[0,.49],[-.36,.12]];
const lung=[[-.48,.40],[-.44,-.05],[-.18,-.45],[.25,-.48],[.40,-.16],[.46,.36]];
const circulation=example('circulation','Pulmonary and systemic loops','The right heart pumps oxygen-poor blood to the lungs. The left heart pumps oxygen-rich blood to the body.',
  [polygon('lung-left',.46,.18,.11,.20,'shade',lung),polygon('lung-right',.55,.18,.11,.20,'shade',lung),
    polygon('right',.24,.49,.23,.24,'blue',organ),polygon('left',.76,.49,.23,.24,'red',organ),
    tile('body','Body tissues',.5,.86),label('lungs-key','Lungs',.5,.035),
    label('right-key','Right heart',.23,.67),label('left-key','Left heart',.77,.67),
    label('low','Oxygen-poor',.15,.21,.26),label('high','Oxygen-rich',.85,.21,.26),
    mark('lung-in',.43,.26),mark('lung-out',.57,.26)],
  [link('right','lung-in','blue'),link('lung-out','left','red',33),link('left','body','red',60),link('body','right','blue',85)].map(
    (edge,i)=>({...edge,route:'direct',fromAnchor:i<2?'top':'bottom',toAnchor:i<2?'bottom':'top',overlap:true})));
const winding=Array.from({length:25},(_,i)=>{
  const angle=2*Math.PI*i/24;
  return [.46*Math.cos(angle),.44*Math.sin(angle)];
});
const coil=Array.from({length:4},(_,i)=>node('coil-turn-'+i,'vector',.57+i*.043,.45,.10,.35,{
  tone:'ink',geometry:{points:winding,weight:1.4},overlap:true
}));
// A qualitative signed response. Stationary holds are aligned with zero indication.
const motionKeys=(left)=>[{frame:0,x:left},{frame:27,x:left},{frame:75,x:left+.23},{frame:104,x:left+.23},
  {frame:147,x:left},{frame:179,x:left}];
const voltage=[{frame:0,y:.79},{frame:27,y:.79},{frame:34,y:.695},{frame:68,y:.695},{frame:75,y:.79},
  {frame:104,y:.79},{frame:111,y:.885},{frame:140,y:.885},{frame:147,y:.79},{frame:179,y:.79}];
const induction=example('induction','Changing flux induces voltage','The same coil terminals register opposite signs when motion reverses. The indicator returns to zero during stationary holds.',
  [polygon('north',.2,.24,.19,.13,'red',rect,motionKeys(.20)),
    polygon('south',.2,.37,.19,.13,'blue',rect,motionKeys(.20)),
    ...coil.map(turn=>({...turn,y:.30,h:.28})),
    label('coil-key','Pickup coil',.66,.51),label('magnet-key','Moving magnet',.26,.51),
    mark('field-start',.26,.30,motionKeys(.26)),mark('field-end',.76,.30),
    node('zero-axis','waveform',.59,.79,.63,.22,{tone:'muted',geometry:{cycles:1,amplitude:0,offset:0,start:0,end:1}}),
    label('voltage-key','Induced voltage · qualitative',.58,.61,.62),
    label('positive','+',.20,.695,.08),label('zero','0',.20,.79,.08),label('negative','−',.20,.885,.08),
    mark('voltage',.59,.79,voltage)],
  [{...link('field-start','field-end','gold'),route:'direct',fromAnchor:'center',toAnchor:'center',arrow:false,overlap:true,foreground:true}]);
const network=example('network','Services behind a gateway','The gateway routes requests to separate services. Both services share the data store.',
  [tile('client','Client',.16,.49),tile('gateway','Gateway',.42,.49),tile('search','Search',.69,.24),tile('files','Files',.69,.75),
    tile('store','Data',.89,.49)],[
    link('client','gateway'),{...link('gateway','search','blue',30),route:'direct'},
    {...link('gateway','files','gold',42),route:'direct'},
    {...link('search','store','blue',66),route:'direct',fromAnchor:'bottom'},
    {...link('files','store','gold',78),route:'direct',fromAnchor:'top'}]);
const logistics={
  id:'warehouse',title:'Two flows converge at dispatch',caption:'Packed orders and stock transfers join a single outbound handoff.',duration:180,
  diagram:{version:1,type:'merge',direction:'horizontal',style:'technical',overviewFocus:true,
    nodes:[['orders','Orders'],['stock','Stock'],['pack','Packing'],['check','Stock check'],['dispatch','Dispatch']].map(([id,label])=>({id,label})),
    edges:[['orders','pack'],['stock','check'],['pack','dispatch'],['check','dispatch']].map(([from,to],i)=>
      ({id:'edge-'+i,from,to,route:to==='dispatch'?'direct':'auto'}))}
};
const financial={id:'financial',title:'Quarterly financial performance',caption:'The cross denotes missing observations. The baseline is zero.',duration:180,
  chart:{version:1,type:'bar',title:'Illustrative quarterly outcomes',units:'USD thousands',categories:['Q1','Q2','Q3','Q4'],
    range:{min:-20,max:50},source:{label:'Synthetic example',classification:'illustrative'},reveal:'category',
    series:[{id:'revenue',label:'Revenue',pattern:'stripe',values:[32,35,37,44]},{id:'cash',label:'Net cash',pattern:'dot',values:[12,-7,null,18]},
      {id:'operating',label:'Operating',pattern:'horizontal',values:[21,20,18,24]},
      {id:'capital',label:'Capital',pattern:'vertical',values:[-8,-11,-9,-6]},
      {id:'debt',label:'Debt service',pattern:'cross',values:[-4,-4,-5,-5]},
      {id:'other',label:'Other',pattern:'solid',values:[5,5,6,6]}]}};
const housing=[[-.5,.43],[-.5,-.18],[-.30,-.43],[-.10,-.43],[-.10,-.5],[.21,-.5],[.21,-.34],[.5,-.20],[.5,.43]];
const assembly=example('assembly','Exploded pump assembly','The gasket fits between mating faces. This schematic omits fasteners, dimensions and the full engineering assembly.',[
  polygon('left-cover',.20,.43,.23,.44,'blue',housing,[{frame:0,x:.20},{frame:130,x:.39}]),
  polygon('gasket',.50,.43,.045,.39,'gold',rect),
  polygon('right-cover',.80,.43,.23,.44,'shade',housing.map(([x,y])=>[-x,y]),[{frame:0,x:.80},{frame:130,x:.61}]),
  node('shaft','vector',.5,.43,.8,.05,{tone:'muted',geometry:{points:[[-.5,0],[.5,0]],weight:1.3},overlap:true}),
  label('cover-a','Pump casing',.20,.78),node('seal','callout',.5,.86,.19,.10,{label:'Gasket',geometry:{target:'gasket'}}),
  label('cover-b','Cover housing',.80,.78),node('parts','counter',.5,.94,.35,.08,{geometry:{from:3,to:3,start:0,end:1,suffix:' parts'}})
],[]);
const joint=(id,x,y,targetX,targetY)=>mark(id,x,y,[{frame:48,x,y},{frame:112,x:targetX,y:targetY}]);
const limb=(from,to)=>({from,to,start:0,end:1,route:'direct',tone:'ink',weight:3,arrow:false,foreground:true,overlap:true});
const suspense=example('last-light','The Last Light','A hesitant reach, a click, then a small pool of light.',[
  polygon('wall',.5,.42,.94,.80,'surface',rect),
  polygon('door-inset',.69,.46,.31,.67,'shade',rect),
  polygon('floor',.5,.86,.96,.22,'shade',rect),
  node('halo','light',.69,.38,.80,.84,{tone:'gold',geometry:{falloff:1},overlap:true,keys:[{frame:0,opacity:0},{frame:112,opacity:0},{frame:127,opacity:.75}]}),
  polygon('cast-shadow',.33,.81,.38,.065,'surface',[[-.5,.5],[.1,-.5],[.5,-.1],[.44,.48]],
    [{frame:0,opacity:0,scale:.55},{frame:112,opacity:0,scale:.55},{frame:145,opacity:.85,scale:1.2}]),
  node('switch-plate','card',.645,.42,.075,.15,{tone:'muted',overlap:true}),
  node('switch','dot',.645,.42,.023,.042,{tone:'ink',overlap:true}),
  polygon('jacket',.47,.48,.09,.22,'blue',[[-.43,-.46],[.38,-.46],[.49,.48],[-.40,.48]],
    [{frame:48,x:.47},{frame:112,x:.50}]),
  node('head','dot',.46,.27,.09,.13,{tone:'ink',keys:[{frame:48,x:.46},{frame:112,x:.51},{frame:124,x:.51},{frame:150,x:.49,y:.24}],overlap:true}),
  joint('neck',.46,.34,.51,.34),joint('hip',.45,.58,.47,.58),joint('elbow',.52,.49,.60,.46),
  mark('hand',.47,.59,[
    {frame:48,x:.47,y:.59},{frame:83,x:.57,y:.45},{frame:99,x:.57,y:.45},
    {frame:112,x:.645,y:.42},{frame:119,x:.645,y:.42},{frame:152,x:.53,y:.58}
  ]),joint('rear-elbow',.39,.50,.41,.49),joint('rear-hand',.40,.62,.43,.63),
  joint('left-knee',.39,.68,.41,.69),mark('left-foot',.37,.79),
  joint('right-knee',.53,.68,.54,.69),mark('right-foot',.56,.79)
],[
  limb('neck','hip'),limb('neck','elbow'),limb('elbow','hand'),limb('neck','rear-elbow'),limb('rear-elbow','rear-hand'),
  limb('hip','left-knee'),limb('left-knee','left-foot'),limb('hip','right-knee'),limb('right-knee','right-foot')
],180,[{frame:112,kind:'tap'}]);
suspense.actions.camera={target:"hip",start:58,end:120,scale:1.16};
suspense.actions.rigs=[
  {root:'neck',joint:'elbow',tip:'hand',upper:.19,lower:.19,bend:1},
  {root:'neck',joint:'rear-elbow',tip:'rear-hand',upper:.19,lower:.18,bend:1},
  {root:'hip',joint:'left-knee',tip:'left-foot',upper:.15,lower:.16,bend:1},
  {root:'hip',joint:'right-knee',tip:'right-foot',upper:.15,lower:.16,bend:-1},
];
module.exports={examples:[circulation,induction,network,logistics,financial,assembly],suspense};
