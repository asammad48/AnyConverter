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
const circulation=example('circulation','Two circulation loops','The right heart sends blood to the lungs. The left heart sends it to the body.',
  [tile('lungs','Lungs',.5,.12),tile('right','Right heart',.22,.48),tile('left','Left heart',.77,.48),tile('body','Body',.5,.86)],
  [link('right','lungs','blue'),link('lungs','left','red',33),link('left','body','red',60),link('body','right','blue',85)].map(
    (edge,i)=>({...edge,route:'direct',fromAnchor:i<2?'top':'bottom',toAnchor:i<2?'bottom':'top'})));
const winding=Array.from({length:25},(_,i)=>{
  const angle=2*Math.PI*i/24;
  return [.46*Math.cos(angle),.44*Math.sin(angle)];
});
const coil=Array.from({length:4},(_,i)=>node('coil-turn-'+i,'vector',.57+i*.043,.45,.10,.35,{
  tone:'ink',geometry:{points:winding,weight:1.4},overlap:true
}));
const induction=example('induction','Changing flux induces voltage','A moving magnet changes magnetic flux through the coil. Reversing the motion reverses the induced voltage.',
  [polygon('north',.2,.35,.19,.2,'red',rect,[{frame:0,x:.20},{frame:66,x:.43},{frame:132,x:.20}]),
    polygon('south',.2,.55,.19,.2,'blue',rect,[{frame:0,x:.20},{frame:66,x:.43},{frame:132,x:.20}]),
    ...coil,label('coil-key','Pickup coil',.66,.77),label('magnet-key','Moving magnet',.28,.77),
    mark('field-start',.26,.45,[{frame:0,x:.26},{frame:66,x:.49},{frame:132,x:.26}]),mark('field-end',.76,.45)],
  [{...link('field-start','field-end','gold'),route:'direct',fromAnchor:'center',toAnchor:'center',arrow:false,overlap:true,foreground:true}]);
const network=example('network','Services behind a gateway','The gateway routes requests to separate services. Both services share the data store.',
  [tile('client','Client',.16,.49),tile('gateway','Gateway',.42,.49),tile('search','Search',.69,.24),tile('files','Files',.69,.75),
    tile('store','Data',.89,.49)],[
    link('client','gateway'),link('gateway','search','blue',30),link('gateway','files','gold',42),
    link('search','store','blue',66),link('files','store','gold',78)]);
const logistics={
  id:'warehouse',title:'Two flows converge at dispatch',caption:'Packed orders and stock transfers join a single outbound handoff.',duration:180,
  diagram:{version:1,type:'merge',direction:'horizontal',style:'technical',overviewFocus:true,
    nodes:[['orders','Orders'],['stock','Stock'],['pack','Packing'],['check','Stock check'],['dispatch','Dispatch']].map(([id,label])=>({id,label})),
    edges:[['orders','pack'],['stock','check'],['pack','dispatch'],['check','dispatch']].map(([from,to],i)=>({id:'edge-'+i,from,to}))}
};
const financial={id:'financial',title:'Quarterly financial performance',caption:'The cross denotes missing observations. The baseline is zero.',duration:180,
  chart:{version:1,type:'bar',title:'Illustrative quarterly outcomes',units:'USD thousands',categories:['Q1','Q2','Q3','Q4'],
    range:{min:-20,max:50},source:{label:'Synthetic example',classification:'illustrative'},reveal:'category',
    series:[{id:'revenue',label:'Revenue',pattern:'stripe',values:[32,35,37,44]},{id:'cash',label:'Net cash',pattern:'dot',values:[12,-7,null,18]},
      {id:'operating',label:'Operating',pattern:'horizontal',values:[21,20,18,24]},
      {id:'capital',label:'Capital',pattern:'vertical',values:[-8,-11,-9,-6]},
      {id:'debt',label:'Debt service',pattern:'cross',values:[-4,-4,-5,-5]},
      {id:'other',label:'Other',pattern:'solid',values:[5,5,6,6]}]}};
const assembly=example('assembly','Exploded pump assembly','A gasket seals the joint between the two housing halves before the fasteners are tightened.',[
  polygon('left-cover',.20,.43,.23,.44,'blue',rect,[{frame:0,x:.20},{frame:130,x:.39}]),
  polygon('gasket',.50,.43,.06,.44,'gold',rect),
  polygon('right-cover',.80,.43,.23,.44,'shade',rect,[{frame:0,x:.80},{frame:130,x:.61}]),
  label('cover-a','Housing',.20,.78),node('seal','callout',.5,.86,.19,.10,{label:'Gasket',geometry:{target:'gasket'}}),
  label('cover-b','Housing',.80,.78),node('parts','counter',.5,.94,.35,.08,{geometry:{from:0,to:3,start:10,end:120,suffix:' parts'}})
],[]);
const joint=(id,x,y,targetX,targetY)=>mark(id,x,y,[{frame:48,x,y},{frame:112,x:targetX,y:targetY}]);
const limb=(from,to)=>({from,to,start:0,end:1,route:'direct',tone:'ink',weight:3,arrow:false,foreground:true,overlap:true});
const suspense=example('last-light','The Last Light','A hesitant reach closes the contact. The lamp restores a small pool of light.',[
  polygon('floor',.5,.86,.96,.22,'shade',rect),
  node('halo','light',.69,.38,.80,.84,{tone:'gold',geometry:{falloff:1},overlap:true,keys:[{frame:0,opacity:0},{frame:112,opacity:0},{frame:127,opacity:.75}]}),
  polygon('cast-shadow',.33,.81,.38,.065,'surface',[[-.5,.5],[.1,-.5],[.5,-.1],[.44,.48]],
    [{frame:0,opacity:0,scale:.55},{frame:112,opacity:0,scale:.55},{frame:145,opacity:.85,scale:1.2}]),
  tile('switch','',.645,.42),node('head','dot',.46,.27,.09,.13,{tone:'ink',keys:[{frame:48,x:.46},{frame:112,x:.51}],overlap:true}),
  joint('neck',.46,.34,.51,.34),joint('hip',.45,.58,.47,.58),joint('elbow',.52,.49,.60,.46),
  joint('hand',.47,.59,.645,.42),joint('rear-elbow',.39,.50,.41,.49),joint('rear-hand',.40,.62,.43,.63),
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
