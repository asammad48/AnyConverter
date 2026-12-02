const item=(id,kind,x,y,w,h,opts={})=>({id,kind,x,y,w,h,...opts});
const card=(id,x,y,label,opts={})=>item(id,'card',x,y,.26,.15,{label,tone:'surface',...opts});
const text=(id,x,y,label,opts={})=>item(id,'text',x,y,.61,.12,{label,...opts});
const link=(from,to,start=0,end=8,opts={})=>({from,to,start,end,fromAnchor:'bottom',toAnchor:'top',...opts});
const reveal=frame=>[{frame:0,opacity:0},{frame,opacity:0},{frame:frame+8,opacity:1}];
const scene=(objective,objects,links=[],extra={})=>({version:1,objective,intent:'Show a visual action',replaceVisual:true,objects,links,...extra});
const network=(separate=false)=>scene(separate?'Show independent credentials':'Show propagation between linked accounts',[
 ...(separate?['Mail key','Store key','Bank key'].map((label,i)=>card('key-'+i,.18+i*.32,.25,label,{tone:'shade'})):[card('shared',.5,.23,'One exposed key',{w:.48,tone:'warning'})]),
 ...['Mail','Store','Bank'].map((label,i)=>card('account-'+i,.18+i*.32,.73,label,{keys:separate?[]:[{frame:36+i*13,state:'warning'}]})),
], [0,1,2].map(i=>link(separate?'key-'+i:'shared','account-'+i,16+i*13,36+i*13,{tone:separate?'accent':'warning'})),{silent:true});
const recovery=scene('Show independent ways to restore account access',[
 card('master',.5,.23,'Account recovery',{w:.39}),
 card('backup',.25,.72,'▤ Backup codes',{w:.42,keys:reveal(40)}),
 card('mail',.75,.72,'✉ Recovery email',{w:.42,keys:reveal(57)})
], [link('master','backup',35,55),link('master','mail',52,75)]);
const budget=scene('Compare purchasing power with a fixed twelve-dollar budget',[
 card('budget',.5,.13,'$12 budget',{w:.46}),

 item('old','quantity',.5,.48,.7,.17,{value:4,symbol:'snack',tone:'accent'}),

 item('new','quantity',.5,.78,.7,.17,{value:3,symbol:'snack',tone:'accent',keys:reveal(40)}),
 item('removed','symbol',.82,.78,.10,.16,{symbol:'snack',tone:'warning',keys:[{frame:0,opacity:0},{frame:48,opacity:0},{frame:53,opacity:1},{frame:83,x:.95,opacity:0}]})
],[],{budget:{total:12,rows:[{object:'old',price:3},{object:'new',price:4}]}});
const csv=scene('Map the CSV header fields to exact JSON properties and string values',[
 card('h-name',.24,.14,'CSV: name',{w:.36}),card('h-qty',.76,.14,'CSV: qty',{w:.36}),
 card('key-name',.24,.41,'"name"',{w:.30,keys:reveal(24)}),card('key-qty',.76,.41,'"qty"',{w:.30,keys:reveal(24)}),
 text('json',.50,.62,'JSON objects · string values',{w:.76,h:.10,keys:reveal(43)}),
 card('record-1',.50,.76,'{"name":"tea", "qty":"2"}',{w:.92,h:.115,keys:reveal(58)}),
 card('record-2',.50,.91,'{"name":"coffee", "qty":"1"}',{w:.92,h:.115,keys:reveal(76)})
],[link('h-name','key-name',12,35,{tone:'blue'}),link('h-qty','key-qty',12,35,{tone:'gold'})]);
const latch=(phase)=>scene(['Show an unsuccessful lift','Turn the latch around its hinge','Lift the latch and show the reaction'][phase],[
 item('door','symbol',.72,.52,.48,.78,{symbol:'door',overlap:true,keys:phase===2?[{frame:17,x:.72},{frame:74,x:.90}]:[]}),
 item('hinge','group',.61,.51,0,0,{keys:phase===1?[{frame:18,angle:0},{frame:87,angle:-75}]:phase===2?[{frame:0,angle:-75},{frame:16,y:.51},{frame:65,y:.27}]:[]}),
 item('pin','symbol',0,0,.085,.085,{parent:'hinge',symbol:'hinge',overlap:true}),
 item('lever','symbol',.13,0,.27,.10,{parent:'hinge',symbol:'lever',overlap:true}),
 item('actor','actor',.25,.57,.50,.72,{pose:'calm',contact:{target:'lever',anchor:'grip',start:[29,22,12][phase],end:[44,87,65][phase],required:true},
   keys:phase===0?[{frame:16,x:.25},{frame:29,x:.53,y:.61},{frame:44,x:.53,y:.61},{frame:56,x:.34,y:.66,state:'warning'},{frame:87,x:.25,y:.61}]:
   phase===1?[{frame:12,x:.36,y:.65},{frame:22,x:.50,y:.65},{frame:53,x:.49,y:.54},{frame:87,x:.44,y:.46},{frame:105,x:.32,y:.52}]:
   [{frame:0,x:.42,y:.51},{frame:12,x:.46,y:.46},{frame:35,x:.45,y:.36},{frame:65,x:.45,y:.21},{frame:81,x:.35,y:.36,state:'complete'},{frame:105,x:.27,y:.54}]}),
 text('phase',.62,.95,['Latch stays shut','Rotate around the hinge','Latch lifts · door opens'][phase])
], [],
{stageAspect:22/15,...(phase===0?{cues:[{frame:38,kind:'tap'}]}:{})});
const shelves=(phase)=>scene('Use light and sound to investigate an empty library',[
 item('back-wall','card',.50,.37,.84,.58,{tone:'shade',overlap:true}),
 item('aisle','card',.50,.75,.39,.50,{tone:'surface',overlap:true}),
 item('distant-left','symbol',.39,.39,.045,.16,{symbol:'book',tone:'shade'}),
 item('distant-right','symbol',.61,.39,.045,.16,{symbol:'book',tone:'gold'}),
 ...[.18,.82].flatMap((x,i)=>[
  item('shelf-'+i,'group',x,.50,0,0),
  item('case-'+i,'card',0,0,.29,.79,{parent:'shelf-'+i,tone:'surface',overlap:true}),
  ...[-.25,-.07,.11,.29].flatMap((y,j)=>[
   item('board-'+i+'-'+j,'card',0,y,.25,.025,{parent:'shelf-'+i,tone:'accent'}),
   ...[-.09,-.045,.015,.07].map((sx,k)=>item('book-'+i+'-'+j+'-'+k,'symbol',sx,y-.062,.034,.083+((i+j+k)%3)*.012,{parent:'shelf-'+i,symbol:'book',tone:['gold','red','blue','shade'][(i+j+k)%4]}))
  ])
 ]),
 item('doorway','symbol',.5,.45,.17,.49,{symbol:'door'}),
 item('light','dot',.5,.13,.105,.085,{tone:'gold',keys:phase===1?[{frame:31,opacity:1},{frame:39,opacity:.15},{frame:46,opacity:1}]:[]}),
],[],phase===1?{camera:{target:'doorway',start:39,end:103,scale:1.24},cues:[{frame:37,kind:'tap'}]}:{});
const spectrum=scene('Separate two representative wavelengths in incoming sunlight',[
 item('sun','symbol',.5,.15,.22,.23,{symbol:'sun',label:'Sunlight'}),
 card('blue',.25,.53,'Shorter · blue',{w:.38,tone:'blue',keys:reveal(25)}),
 card('red',.75,.53,'Longer · red',{w:.38,tone:'red',keys:reveal(25)}),
 item('air','symbol',.5,.79,.27,.21,{symbol:'molecule',label:'Atmosphere',keys:reveal(55)})
],[
 link('sun','blue',12,39,{tone:'blue'}),link('sun','red',12,39,{tone:'red'}),
 link('blue','air',51,75,{tone:'blue'}),link('red','air',51,75,{tone:'red'})
]);
const sky=scene('Show different scattering strengths and an observer receiving scattered blue light',[
 item('sun','symbol',.24,.14,.20,.22,{symbol:'sun',label:'Sunlight'}),item('air','symbol',.52,.43,.24,.20,{symbol:'molecule',label:'Air molecules'}),
 card('observer',.52,.89,'Observer',{w:.38}),
 item('blue-a','dot',.13,.63,.085,.085,{tone:'blue',keys:reveal(43)}),
 item('blue-b','dot',.88,.64,.085,.085,{tone:'blue',keys:reveal(45)}),
 item('red','dot',.86,.26,.095,.095,{tone:'red',keys:reveal(43)}),
 text('blue-label',.5,.66,'Blue scatters more',{w:.44,h:.075,keys:reveal(62)}),
],[
 link('sun','air',6,23,{tone:'gold'}),link('air','blue-a',35,58,{fromAnchor:'left',toAnchor:'center',tone:'blue'}),
 link('air','blue-b',35,58,{fromAnchor:'right',toAnchor:'center',tone:'blue'}),
 link('air','red',42,57,{tone:'red',fromAnchor:'right',toAnchor:'center'}),
 link('blue-a','observer',60,90,{fromAnchor:'center',toAnchor:'left',tone:'blue'}),
 link('blue-b','observer',60,90,{fromAnchor:'center',toAnchor:'right',tone:'blue'})
]);
const checklist=scene('Compare recreating a routine with reusing completed steps',[
 text('manual',.25,.15,'From scratch',{w:.47}),text('reuse',.75,.15,'Reuse template',{w:.47}),
 ...['Collect file','Check fields','Send result'].flatMap((label,i)=>[
  card('new-'+i,.25,.35+i*.23,label,{w:.41,keys:reveal(17+i*24)}),
  card('old-'+i,.75,.35+i*.23,'✓ '+label,{w:.41,tone:'shade',keys:reveal(29)})
 ])
]);
const checklistProgress=scene('Show progressive completion against an existing checklist',[
 ...['Collect file','Check fields','Send result'].flatMap((label,i)=>[
  card('task-'+i,.50,.23+i*.25,label,{w:.70,tone:'surface'}),
  text('done-'+i,.15,.23+i*.25,'✓',{w:.15,keys:reveal(18+i*22)}),
 ]),
 ...[1,2,3].map((value,i)=>item('progress-'+i,'bar',.50,.93,.72,.045,{
   value,max:3,tone:'blue',keys:reveal(18+i*22)
 }))
]);
module.exports={
 'selected-icon':{0:{scene:network(),caption:'A leaked shared credential can expose all three accounts. Silent edition.'},1:{scene:network(true),caption:'Unique passwords limit password-reuse attacks. Accounts can still be compromised in other ways.'},3:{scene:recovery},4:{action:'Change email password',caption:'Use your password manager to create a unique email passphrase.'}},
 'media-feature':{
  1:{scene:scene('Inspect the actual PNG conversion controls',[
    item('controls','media',.5,.45,.86,.59,{slot:'visual'}),
    card('format',.25,.81,'PNG selected',{w:.39}),
    card('size',.75,.81,'Check dimensions',{w:.43})
  ],[],{camera:{target:'controls',start:45,end:92,scale:1.10}})},
  2:{format:'JPEG',title:'Switch to JPG for this comparison',caption:'This second recording switches to JPG. Compare the preview and downloaded result.'},
  3:{removeChirp:true,title:'Separate example: resolution and detail',caption:'Both resizing and JPEG compression can change detail. The two crops show the same region.',upload:'earth-comparison.png',slot:'character',
    scene:scene('Compare matched crops of the original and smaller JPG',[
      item('comparison','media',.5,.48,.98,.77,{slot:'character'}),
      text('a',.25,.93,'1280 × 1280 ORIGINAL',{w:.46}),text('b',.75,.93,'192 × 192 JPEG',{w:.46})
    ],[],{provenance:'Matched native-photo and reduced-JPG crops from the same NASA image.'})}
 },
 inflation:{1:{scene:budget,caption:'The $12 budget buys four at $3, or three at $4.'}},
 csv:{0:{scene:csv}},
 parrot:{0:{scene:latch(0),caption:'The lever meets resistance.'},1:{scene:latch(1),caption:'Kea examines the pivot.'},2:{scene:latch(2),caption:'Kea opens the latch.'}},
 library:{0:{scene:shelves(0)},1:{scene:shelves(1),caption:'A tap cuts through the silence. The aisle is empty.'}},
 sky:{0:{scene:spectrum,caption:'Sunlight contains a range of visible wavelengths.'},1:{scene:sky,caption:'Air molecules scatter shorter wavelengths more strongly.'}},
 productivity:{0:{scene:checklist},1:{scene:checklistProgress}},
 phase06:{
  0:{title:'Turn this inventory into records',caption:'Follow two verified rows from a CSV file to editable JSON.',scene:scene('Introduce the actual two-row file',[
   card('csv',.50,.18,'inventory.csv',{w:.61}),card('header',.50,.39,'name,qty',{w:.66}),
   card('tea',.50,.63,'tea,2',{w:.63,keys:reveal(26)}),card('coffee',.50,.83,'coffee,1',{w:.63,keys:reveal(52)})
  ])},
  1:{title:'Headers become property names',caption:'Follow the name and qty fields from input to output.',scene:csv},
  2:{title:'Read the real result table',caption:'The recorded query shows tea and coffee, with quantities 2 and 1.',upload:'csv-query-results.png',slot:'visual',
   scene:scene('Check the actual query output',[item('result','media',.50,.49,.97,.86,{slot:'visual'})])},
  3:{title:'Two rows become two objects',caption:'The values remain strings in this recorded output.',scene:csv},
  4:{title:'Audit the record count',caption:'Count the two source records and the two result objects.',scene:scene('Compare source and result counts',[
   card('source',.25,.32,'CSV rows',{w:.38}),card('result',.75,.32,'JSON objects',{w:.40,keys:reveal(28)}),
   text('before',.25,.66,'2',{w:.26,h:.22}),text('after',.75,.66,'2',{w:.26,h:.22,keys:reveal(55)})
  ],[link('source','result',25,66,{fromAnchor:'right',toAnchor:'left',tone:'blue'})])},
  5:{removeChirp:true,title:'Kea checks the second row',caption:'Coffee and its quantity match the source. Both rows survived.',scene:scene('Connect the character reaction to verifying the two rows',[
   item('bird','actor',.28,.59,.44,.74,{pose:'point',keys:[{frame:45,x:.37},{frame:80,x:.30,state:'complete'}]}),
   card('tea',.73,.35,'✓ tea · "2"',{w:.42}),
   card('coffee',.73,.65,'✓ coffee · "1"',{w:.42,keys:reveal(44)})
  ],[],{cues:[{frame:75,kind:'tap'}]})},
  6:{title:'Check the quotes before importing',caption:'Here, "2" and "1" are strings. Convert them only if your schema needs numbers.',scene:scene('Inspect the distinction between quoted and numeric values',[
   card('literal',.50,.34,'"qty": "2"',{w:.66,h:.22}),
   text('type',.50,.70,'QUOTED VALUE = STRING',{w:.88,h:.12,keys:reveal(46)})
  ],[link('literal','type',41,74)],{camera:{target:'literal',start:29,end:58,scale:1.12}})},
  7:{title:'Download and validate your JSON',caption:'Export JSON, open the file, and check both objects before handing it off.',scene:scene('End with specific verification and download actions',[
   card('export',.50,.27,'Export JSON',{w:.65,h:.20,tone:'blue'}),
   card('check',.50,.71,'Open → Verify → Import',{w:.82,h:.20,keys:reveal(35)})
  ],[link('export','check',29,58)])}
 }
};
