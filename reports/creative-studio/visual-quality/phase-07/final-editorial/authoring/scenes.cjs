const baseline = require('../../precision-quality/checks/scenes.cjs');
const clone = value => JSON.parse(JSON.stringify(value));
const scene = (objective,objects,links=[],extra={})=>({
  version:1,objective,intent:'Editorial revision',replaceVisual:true,objects,links,...extra
});
const node = (id,kind,x,y,w,h,options={})=>({id,kind,x,y,w,h,...options});
const card = (id,x,y,label,options={})=>node(id,'card',x,y,.40,.13,{label,tone:'surface',...options});
const text = (id,x,y,label,options={})=>node(id,'text',x,y,.6,.12,{label,...options});
const reveal = at=>[{frame:0,opacity:0},{frame:at,opacity:0},{frame:at+8,opacity:1}];
const scale = value=>[{frame:0,scale:value}];
const arrow = (from,to,start,end,options={})=>({
  from,to,start,end,fromAnchor:'bottom',toAnchor:'top',...options
});
const close = (objective,eyebrow,action,steps,tone='accent')=>scene(objective,[
  text('identity',.50,.20,eyebrow,{w:.84,h:.1}),
  card('action',.50,.48,action,{tone,w:.82,h:.22,keys:reveal(8)}),
  text('steps',.50,.75,steps,{w:.87,h:.18,keys:reveal(29)})
]);

const opening = clone(baseline.parrot[2].scene);
const door = opening.objects.find(item=>item.id==='door');
const hinge = opening.objects.find(item=>item.id==='hinge');
door.parent='assembly';
door.w=.35;
delete door.keys;
hinge.parent='assembly';
opening.objects.unshift(
  node('jamb','card',.72,.52,.39,.82,{tone:'shade',overlap:true}),
  node('assembly','group',0,0,0,0,{keys:[{frame:65,x:0},{frame:94,x:.103}]}));
opening.objects.splice(3,0,
  node('rail','card',.61,.385,.042,.36,{parent:'assembly',tone:'muted',overlap:true}),
  node('rail-bottom','dot',.61,.54,.06,.06,{parent:'assembly',tone:'shade',overlap:true}));
opening.objects.find(item=>item.id==='phase').label='Latch clears · door slides';

function aisle(phase) {
  const layout=clone(baseline.library[Math.min(phase,1)].scene);
  const room=layout.objects;
  const lamp=room.find(item=>item.id==='light');
  const door=room.find(item=>item.id==='doorway');
  const near=room.findIndex(item=>item.id==='shelf-0');
  room.splice(near,0,
    node('near-floor','card',.5,.88,.70,.22,{tone:'shade',overlap:true}),
    node('seam-left','card',.41,.72,.008,.47,{tone:'muted',overlap:true,keys:[{frame:0,angle:19}]}),
    node('seam-right','card',.59,.72,.008,.47,{tone:'muted',overlap:true,keys:[{frame:0,angle:-19}]}),
    node('lamp-halo','dot',.50,.14,.34,.32,{tone:'gold',overlap:true,keys:phase===1?
      [{frame:0,opacity:.19},{frame:36,opacity:.19},{frame:42,opacity:.035},{frame:53,opacity:.15}]:[{frame:0,opacity:.15}]}));
  room.push(
    node('near-case-left','card',.045,.49,.088,1,{tone:'shade',overlap:true}),
    node('near-case-right','card',.955,.49,.088,1,{tone:'shade',overlap:true}),
    node('door-shadow','card',.505,.701,.22,.043,{tone:'shade',overlap:true}));
  if (phase===1) {
    lamp.keys=[{frame:0,opacity:1},{frame:36,opacity:1},{frame:40,opacity:.19},{frame:47,opacity:.75},{frame:54,opacity:.49},{frame:74,opacity:.85}];
    door.keys=[{frame:0,x:.5},{frame:37,x:.5},{frame:41,x:.506},{frame:48,x:.5}];
    room.push(node('focus','group',.5,.48,0,0,{keys:[{frame:36,x:.5},{frame:42,x:.521},{frame:53,x:.495},{frame:69,x:.5}]}));
    layout.camera={target:'focus',start:36,end:86,scale:1.27};
  } else if(phase===2) {
    delete layout.cues;
    lamp.keys=[{frame:0,opacity:.85}];
    delete layout.camera;
    layout.objective='Stay with the same door framing after the tap';
    for (const item of room) if (!item.parent) item.parent='view';
    room.unshift(node('view','group',-.135,-.1096,0,0,{keys:[
      {frame:0,scale:1.27},{frame:24,scale:1.27},{frame:66,x:-.164,y:-.138,scale:1.33}
    ]}));
    room.push(text('silence',.50,.82,'No second tap',{w:.43,h:.08,keys:reveal(46)}));
  } else {
    layout.camera={target:'doorway',start:13,end:116,scale:1.12};
  }
  return layout;
}

function productComparison(aspect) {
  const layout=clone(baseline['media-feature'][3].scene);
  for (const label of layout.objects.filter(item=>item.kind==='text')) {
    label.y=aspect==='9x16'?.735:aspect==='1x1'?.845:.91;
    label.h=.09;
  }
  return layout;
}

const data=baseline.phase06;
function resultTable(aspect) {
  const portrait=aspect==='9x16';
  const square=aspect==='1x1';
  const screenshotY=portrait?.22:square?.25:.31;
  const screenshotH=portrait?.22:square?.27:.34;
  return scene('Read the complete real result and magnify its exact values',[
    node('result','media',.50,screenshotY,.96,screenshotH,{slot:'visual'}),
    text('evidence',.50,screenshotY+screenshotH*.62,'ACTUAL SCREENSHOT',{w:.78,h:.055}),
    text('magnification',.50,portrait?.48:square?.51:.58,'EDITORIAL MAGNIFICATION',{w:.78,h:.065,keys:reveal(32)}),
    card('name-head',.27,portrait?.59:square?.61:.69,'name',{w:.43,h:.10,tone:'blue',keys:reveal(42)}),
    card('qty-head',.73,portrait?.59:square?.61:.69,'qty',{w:.43,h:.10,tone:'gold',keys:reveal(42)}),
    card('tea',.27,portrait?.72:square?.74:.81,'tea',{w:.43,h:.10,keys:reveal(61)}),
    card('tea-qty',.73,portrait?.72:square?.74:.81,'2',{w:.43,h:.10,keys:reveal(61)}),
    card('coffee',.27,portrait?.85:square?.87:.93,'coffee',{w:.43,h:.10,keys:reveal(82)}),
    card('coffee-qty',.73,portrait?.85:square?.87:.93,'1',{w:.43,h:.10,keys:reveal(82)})
  ]);
}

function jsonRecords(aspect) {
  const compact=aspect!=='16x9';
  return scene('Present the two actual objects as distinct lines of JSON',[
    text('open',compact?.09:.12,.14,'[',{w:.17,h:.12,keys:scale(1.37)}),
    card('tea',.50,.34,'{"name":"tea", "qty":"2"},',{w:compact?.94:.78,h:compact?.15:.13,keys:[{frame:0,scale:compact?1.17:1.28},...reveal(15).slice(1)]}),
    card('coffee',.50,.62,'{"name":"coffee", "qty":"1"}',{w:compact?.94:.78,h:compact?.15:.13,keys:[{frame:0,opacity:0,scale:compact?1.17:1.28},...reveal(52).slice(1)]}),
    text('end',compact?.91:.88,.82,']',{w:.17,h:.12,keys:reveal(70)})
  ]);
}

function countComparison(aspect) {
  const compact=aspect!=='16x9';
  return scene('Compare the exact source and output counts side by side',[
    text('source',.25,.22,'CSV rows',{w:compact?.44:.36,h:.14}),
    text('result',.75,.22,'JSON objects',{w:compact?.48:.36,h:.14}),
    text('before',.25,.51,'2',{w:.18,h:.18,keys:scale(compact?3.4:2.8)}),
    text('equals',.50,.51,'=',{w:.16,h:.18,keys:[{frame:0,opacity:0,scale:compact?2.5:2},...reveal(61).slice(1)]}),
    text('after',.75,.51,'2',{w:.18,h:.18,keys:[{frame:0,opacity:0,scale:compact?3.4:2.8},...reveal(38).slice(1)]}),
    card('match',.50,.82,'2 source rows = 2 JSON objects',{w:compact?.90:.68,h:.13,keys:reveal(76)})
  ]);
}

const phase06={
  0:{duration:125,title:'Start with this CSV file',caption:'Two real inventory rows. Follow each through the export.',
    scene:clone(data[0].scene)},
  1:{duration:140,title:'Headers become property names',caption:'The CSV headers name the fields in each JSON object.',
    scene:scene('Map each header to its corresponding JSON key',[
      card('csv-name',.26,.22,'name',{w:.36,tone:'blue'}),
      card('csv-qty',.74,.22,'qty',{w:.36,tone:'gold'}),
      card('json-name',.26,.69,'"name"',{w:.35,keys:[...reveal(30),{frame:120,scale:1.12}]}),
      card('json-qty',.74,.69,'"qty"',{w:.35,keys:[...reveal(51),{frame:120,scale:1.12}]})
    ],[arrow('csv-name','json-name',16,42,{tone:'blue'}),arrow('csv-qty','json-qty',36,64,{tone:'gold'})])},
  2:{duration:180,title:'Verify the rows in the result table',caption:'The actual result lists tea with 2 and coffee with 1.',
    sceneForAspect:resultTable},
  3:{duration:165,title:'Read the two exported objects',caption:'Read the exact export. Both quantities are quoted strings.',
    sceneForAspect:jsonRecords},
  4:{duration:150,title:'Verify that both rows survived',caption:'Two data rows in the CSV. Two objects in the JSON.',
    sceneForAspect:countComparison},
  5:{duration:150,title:'Kea verifies the coffee row',caption:'Kea checks coffee and its quantity against the source.',
    scene:scene('Connect Kea’s point, checkmark and response to row verification',[
      card('tea',.73,.29,'Tea · "2"',{w:.37}),
      card('coffee',.73,.58,'Coffee · "1"',{w:.37}),
      node('bird','actor',.28,.62,.43,.65,{pose:'calm',
        contact:{target:'coffee',anchor:'left',start:53,end:77},
        keys:[{frame:15,x:.28,y:.64},{frame:53,x:.45,y:.65},
          {frame:77,x:.45,y:.65},{frame:89,x:.35,y:.62,state:'complete'}]}),
      text('verified',.74,.80,'✓ Row verified',{w:.39,h:.11,keys:reveal(72)})
    ],[],{cues:[{frame:72,kind:'tap'}]})},
  6:{duration:150,title:'Quotes tell you the value type',caption:'The export contains strings. Convert them if your app expects numbers.',
    scene:scene('Use the exact quoted quantity to explain string type',[
      card('literal',.48,.34,'"qty": "2"',{w:.64,h:.18,keys:scale(1.18)}),
      text('explain',.50,.70,'Quoted "2" is a string',{w:.82,h:.12,keys:reveal(65)})
    ],[],{camera:{target:'literal',start:25,end:72,scale:1.13}})},
  7:{duration:140,title:'Export and validate your JSON',caption:'Open the download and confirm both objects before you import.',
    scene:close('Close on the verification workflow','ANYCONVERTER · CSV QUERY','Export JSON','Open the download · check both objects','blue')}
};
module.exports={
  parrot:{2:{scene:opening,caption:'The latch clears. Kea releases the handle and the door slides.'}},
  library:{
    0:{scene:aisle(0),caption:'The shelves recede toward the closed door.'},
    1:{scene:aisle(1),title:'The tap comes from ahead',caption:'The light dips as the view turns toward the door.'},
    2:{scene:aisle(2),title:'Wait by the door',caption:'The aisle stays empty. The sound does not repeat.'}
  },
  'media-feature':{
    3:{sceneForAspect:productComparison},
    4:{title:'Check the copy before sharing',caption:'Keep the original and preview the output at the size you need.',
      scene:close('Close on the actual image workflow','ANYCONVERTER · IMAGE CONVERTER','Preview your copy','Keep the original · choose the format · check detail')}
  },
  'selected-icon':{
    4:{title:'Start with your email account',caption:'Set a unique passphrase and enable a second sign-in factor.',
      scene:close('Turn the explanation into two practical steps','ANYCONVERTER · SAFETY GUIDE','Secure your email','Unique passphrase · second sign-in factor','blue')}
  },
  phase06
};
