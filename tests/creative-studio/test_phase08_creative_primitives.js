const {test}=require('node:test');
const assert=require('node:assert/strict');
const actions=require('../../assets/js/creative-studio/visual/shot-components/scene-actions');
const charts=require('../../assets/js/creative-studio/visual/chart-components');
const {AcStudioArchive}=require('../../assets/js/creative-studio/archive');
const scenes=require('./phase08-scientific-scenes');

test('scientific compositions validate and survive archive packaging',()=>{
  const archive=new AcStudioArchive();
  const project={projectId:'science',revisionId:'first',assets:[],scenes};
  assert.deepEqual(archive.unpackage(archive.package(project)).project,project);
  assert.ok(scenes.every(scene=>actions.validate(scene.actions,[],scene.duration)));
});
test('responsive overrides resolve from the frame aspect and remain deterministic',()=>{
  const scene=scenes[3].actions;
  const wide=actions.stageBox(1280,720,scene);
  const tall=actions.stageBox(720,1280,scene);
  const resolve=box=>actions.resolve(scene,90,box.width/box.height);
  assert.notEqual(resolve(wide).get('alternating-wave').y,resolve(tall).get('alternating-wave').y);
  assert.deepEqual(resolve(tall),resolve(tall));
});
test('bounded geometry rejects out-of-range points, non-finite values and excessive particles',()=>{
  const scene=scenes[0].actions;
  const replace=(id,patch)=>({...scene,objects:scene.objects.map(item=>item.id===id?{...item,...patch}:item)});
  for(const points of [[[0,0],[9,0]],[[0,0],[NaN,0]],Array.from({length:33},()=>[0,0]),[[0,0]]]){
    assert.equal(actions.validate(replace('collector-rim',{geometry:{points,fill:true}})),false);
  }
  assert.equal(actions.validate(replace('sun',{responsive:{portrait:{w:2}}})),false);
  assert.equal(actions.validate({...scene,links:[{...scene.links[0],flow:{count:13,period:30}}]}),false);
});
test('obstacle-aware auto routes clear an intervening card',()=>{
  const items=new Map([['start',.12],['obstacle',.5],['finish',.88]].map(([id,x])=>
    [id,{id,kind:'card',x,y:.5,w:.14,h:.20,scale:1,angle:0,opacity:1}]));
  const link={from:'start',to:'finish',fromAnchor:'right',toAnchor:'left',start:1,end:10,route:'auto'};
  const route=actions.pathFor(link,items,{width:960,height:540},10);
  assert.ok(route.segments.slice(0,-2).some(([a,b])=>a[1]===b[1]&&Math.abs(a[1]-.5)>.1));
});
test('area charts require disclosure when zero is outside the domain',()=>{
  const model={version:1,type:'area',title:'Output',categories:['A','B'],units:'units',
    series:[{id:'main',label:'Output',values:[2,3]}],range:{min:1,max:4},
    source:{label:'Example',classification:'illustrative'}};
  assert.ok(charts.validation(model).includes('chart.nonzeroBaselineUndisclosed'));
  assert.ok(charts.validate({...model,range:{...model.range,justification:'Detail above 1 unit'}}));
});

test('series remain distinguishable when authors choose the same pattern',()=>{
  const model={...require('./phase08-creative-examples').examples.find(x=>x.chart).chart};
  model.series=model.series.map(series=>({...series,pattern:'solid'}));
  const geometry=charts.geometry(model,1280,720);
  assert.ok(geometry.ok);
  assert.equal(new Set(geometry.series.map(series=>series.pattern)).size,6);
});
test('inverse kinematics maintains segment lengths and reaches the authored switch',()=>{
  const {suspense}=require('./phase08-creative-examples');
  const scene=suspense.actions;
  assert.ok(actions.validate(scene,[],suspense.duration));
  const stage=actions.stageBox(1280,720,scene);
  const aspect=stage.width/stage.height;
  const distance=(a,b)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
  for (let frame=0;frame<180;frame++) {
    const objects=actions.resolve(scene,frame,aspect);
    for (const rig of scene.rigs) {
      const root=objects.get(rig.root),joint=objects.get(rig.joint),tip=objects.get(rig.tip);
      assert.ok(Math.abs(distance(root,joint)-rig.upper)<1e-8);
      assert.ok(Math.abs(distance(joint,tip)-rig.lower)<1e-8);
    }
  }
  const contact=actions.resolve(scene,112,aspect);
  assert.ok(distance(contact.get('hand'),contact.get('switch'))<1e-8);
});

test('narrow chart annotations fit through textual shortening rather than squeezing glyphs',()=>{
  const ctx={measureText:value=>({width:Array.from(String(value)).length*9})};
  for(const input of ['Línea base y generación eléctrica','Afkortet grundlinje og energiforbrug','Solar generation']) {
    const visible=charts.fitText(ctx,input,72);
    assert.match(visible,/…$/);
    assert.ok(ctx.measureText(visible).width<=72);
  }
});
test('maximum-density graph with long localized labels fits its normalized stage',()=>{
  const diagrams=require('../../assets/js/creative-studio/visual/diagram-layout');
  const nodes=Array.from({length:32},(_,i)=>({id:'node-'+i,label:'Energiforsyningsnetværk / investigación científica '+i}));
  const edges=nodes.slice(1).map((node,i)=>({id:'edge-'+i,from:nodes[i].id,to:node.id,route:'auto'}));
  const model={version:1,type:'process',direction:'horizontal',nodes,edges};
  for(const aspect of [16/9,9/16,1]){
    const {scene}=diagrams.toScene(model,aspect,420);
    assert.ok(actions.validate(scene,[],420));
    assert.ok(scene.objects.every(item=>item.x-item.w/2>=0&&item.x+item.w/2<=1&&item.y-item.h/2>=0&&item.y+item.h/2<=1));
  }
});

test('diagnostics report crossing routes with separate endpoints',()=>{
  const objects=[
    ['a',.2,.2],['b',.8,.8],['c',.8,.2],['d',.2,.8]
  ].map(([id,x,y])=>({id,kind:'dot',x,y,w:.03,h:.03}));
  const links=[['a','b'],['c','d']].map(([from,to])=>({from,to,start:0,end:1,route:'direct'}));
  const scene={version:1,objective:'Recognize crossing seat paths',intent:'Diagnostics',objects,links};
  assert.ok(actions.diagnostics(scene,{x:0,y:0,width:540,height:540},30).some(warning=>
    warning.roles.includes('a → b')&&warning.roles.includes('c → d')));
});
