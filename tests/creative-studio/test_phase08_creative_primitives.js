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

test('shared anchors allow a point join but report overlapping segments',()=>{
  const objects=[
    ['a',.15,.40],['b',.82,.40],['c',.60,.40],['d',.45,.76]
  ].map(([id,x,y])=>({id,kind:'dot',x,y,w:0,h:0}));
  const box={x:0,y:0,width:960,height:960};
  const check=(to)=>actions.diagnostics({objects,links:[
    {from:'a',to:'b',start:0,end:1,route:'direct'},
    {from:'a',to,start:0,end:1,route:'direct'}
  ]},box,3);
  assert.ok(check('c').some(warning=>warning.roles.includes('a → b')&&warning.roles.includes('a → c')));
  assert.ok(!check('d').some(warning=>warning.roles.includes('a → b')&&warning.roles.includes('a → d')));
});

test('horizontal and vertical routes report intersection in three aspects',()=>{
  const objects=[
    ['a',.15,.48],['b',.84,.48],['c',.50,.15],['d',.50,.86]
  ].map(([id,x,y])=>({id,kind:'dot',x,y,w:0,h:0}));
  const links=[['a','b'],['c','d']].map(([from,to])=>({from,to,start:0,end:1,route:'direct'}));
  for (const width of [540,960,1280]) {
    const warnings=actions.diagnostics({objects,links},{x:0,y:0,width,height:960},10);
    assert.ok(warnings.some(warning=>warning.roles.includes('a → b')&&warning.roles.includes('c → d')));
  }
});

test('cross-route labels, group labels and caption intersections are reported',()=>{
  const objects=[
    ...[['a',.15,.48],['b',.84,.48],['c',.50,.15],['d',.50,.86]]
      .map(([id,x,y])=>({id,kind:'dot',x,y,w:.01,h:.01})),
    {id:'group',kind:'group',x:.5,y:.6,w:.3,h:.3,label:'Group',appearance:'cards'}
  ];
  const links=[
    {from:'a',to:'b',start:0,end:1,route:'direct',label:'Route A'},
    {from:'c',to:'d',start:0,end:1,route:'direct'}
  ];
  const warnings=actions.diagnostics({objects,links},{x:0,y:0,width:960,height:960},10,720);
  for (const roles of [['Route A','c → d'],['group','c → d'],['c → d','caption']]) {
    assert.ok(warnings.some(warning=>roles.every(role=>warning.roles.includes(role))));
  }
});

test('induction display is zero at rest and reverses polarity with motion',()=>{
  const {examples}=require('./phase08-creative-examples');
  const {actions:scene}=examples.find(example=>example.id==='induction');
  const sample=frame=>actions.resolve(scene,frame,16/9).get('voltage').y;
  for(const frame of [0,20,90,160,179]) assert.equal(sample(frame),.79);
  assert.ok(sample(50)<.79);
  assert.ok(sample(125)>.79);
});

test('auto routing finds a narrow channel between fixed routing lanes',()=>{
  const objects=[
    {id:'a',kind:'card',x:.15,y:.5,w:.06,h:.06},
    {id:'b',kind:'card',x:.85,y:.5,w:.06,h:.06},
    {id:'upper',kind:'card',x:.5,y:.13,w:.12,h:.27},
    {id:'lower',kind:'card',x:.5,y:.675,w:.12,h:.7}
  ];
  const links=[{from:'a',to:'b',fromAnchor:'right',toAnchor:'left',start:0,end:1,route:'auto'}];
  const scene={objects,links};
  for (const width of [540,960,1280]) {
    const box={x:0,y:0,width,height:960};
    const path=actions.pathFor(links[0],actions.resolve(scene,2,width/960),box,2);
    assert.ok(path.legs.some(([a,b])=>a[0]<.44&&b[0]>.56&&a[1]>.277&&a[1]<.313&&a[1]===b[1]));
    assert.deepEqual(actions.diagnostics(scene,box,2),[]);
  }
});

test('timeline layout catches temporary connector collisions with a clear final frame',()=>{
  const objects=[
    {id:'a',kind:'card',x:.15,y:.5,w:.06,h:.06},
    {id:'b',kind:'card',x:.85,y:.5,w:.06,h:.06},
    {id:'moving',kind:'card',x:.5,y:.2,w:.12,h:.12,keys:[{frame:3,y:.5},{frame:6,y:.2}]}
  ];
  const links=[{from:'a',to:'b',fromAnchor:'right',toAnchor:'left',start:0,end:1,route:'direct'}];
  const scene={objects,links};
  const box={x:0,y:0,width:960,height:960};
  assert.deepEqual(actions.diagnostics(scene,box,6),[]);
  const frames=[...actions.timelineDiagnostics(scene,box,100)];
  assert.deepEqual(frames.map(({frame})=>frame),[0,1,2,3,4,5,6,99]);
  assert.deepEqual(frames.filter(({warnings})=>warnings.length).map(({frame})=>frame),[3]);
});

test('coincident visible link anchors produce an explicit diagnostic',()=>{
  const objects=['a','b'].map(id=>({id,kind:'dot',x:.5,y:.5,w:0,h:0}));
  const links=[{from:'a',to:'b',start:0,end:1,route:'direct'}];
  assert.deepEqual(actions.diagnostics({objects,links},{x:0,y:0,width:960,height:960},2),[
    {type:'unroutable',roles:['a → b']}
  ]);
});

test('readability includes cramped relationship and group labels',()=>{
  const scene={
    objects:[{kind:'group',appearance:'cards',label:'Group with a long name',w:.07,h:.07}],
    links:[{label:'Energiforsyningsnetværksdriftsinstruktion'}]
  };
  const ctx={measureText(text){return {width:text.length*Number(this.font.match(/([\d.]+)px/)[1])/2};}};
  assert.deepEqual(actions.labelReadability(scene,{width:320,height:180},ctx),[
    'Group with a long name','Energiforsyningsnetværksdriftsinstruktion'
  ]);
});
