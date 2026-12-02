const assert=require('node:assert/strict');
const diagrams=require('../../assets/js/creative-studio/visual/diagram-layout');
const charts=require('../../assets/js/creative-studio/visual/chart-components');

const process={version:1,type:'process',direction:'horizontal',style:'cards',overviewFocus:true,
  nodes:['order','check','pack','route','deliver'].map((id,index)=>({id,label:id[0].toUpperCase()+id.slice(1),role:index===0?'source':index===4?'result':'step'})),
  edges:[['order','check'],['check','pack'],['pack','route'],['route','deliver']].map(([from,to],index)=>({id:'edge-'+index,from,to,route:'orthogonal'})),
  revealOrder:['order','edge-0','check','edge-1','pack','edge-2','route','edge-3','deliver'],accessibilityDescription:'Order fulfilment from order to delivery.'};
assert.equal(diagrams.validate(process),true);
assert.deepEqual(diagrams.layout(process,16/9),diagrams.layout(structuredClone(process),16/9),'layout deterministic');
assert.equal(diagrams.layout(process,9/16).direction,'vertical','portrait reflows to a column');
assert.equal(diagrams.toScene(process,16/9,180).scene.objects.length,5);
assert.ok(diagrams.toScene(process,16/9,180).scene.objects.every(node=>node.keys.at(-1).frame<180));
assert.ok(diagrams.validation({...process,nodes:[...process.nodes,process.nodes[0]]}).includes('diagram.duplicateId'));
assert.ok(diagrams.validation({...process,edges:[{id:'bad',from:'order',to:'missing'}]}).includes('diagram.missingTarget'));
assert.ok(diagrams.validation({...process,nodes:Array.from({length:33},(_,i)=>({id:'n-'+i,label:'Node '+i,role:'step'}))}).includes('diagram.nodeLimit'));

const revenue={version:1,type:'bar',title:'Revenue and expenses',categories:['Q1','Q2','Q3'],
  series:[{id:'net',label:'Net result',values:[12,-5,null],pattern:'stripe'}],units:'USD thousands',range:{min:-10,max:20},
  source:{label:'Illustrative accounting example',classification:'illustrative'},style:'columns',reveal:'category'};
assert.equal(charts.validate(revenue),true);
const geometry=charts.geometry(revenue,1000,600);
assert.equal(geometry.ok,true);assert.equal(geometry.series[0].points[2].missing,true);assert.ok(geometry.series[0].points[0].y<geometry.zero);assert.ok(geometry.series[0].points[1].y>geometry.zero);
assert.deepEqual(charts.ticks(-10,20),[-10,0,10,20]);
assert.ok(charts.validation({...revenue,range:{min:1,max:20}}).includes('chart.nonzeroBaselineUndisclosed'));
assert.ok(charts.validation({...revenue,series:[{id:'net',label:'Net',values:[12,NaN,null]}]}).includes('chart.invalidSeries'));
assert.ok(charts.validation({...revenue,series:[{id:'net',label:'Net',values:[12,-5,0]}],range:{min:0,max:20}}).includes('chart.valueOutsideRange'));

const line={...revenue,type:'line',series:[{id:'a',label:'A',values:[0,null,10]}],range:{min:0,max:10},style:'lines'};
const lineGeometry=charts.geometry(line,1000,600);assert.equal(lineGeometry.series[0].points[1].missing,true,'missing line observation remains missing');
console.log('Phase 08 diagram/chart contract: 22 assertions passed');
