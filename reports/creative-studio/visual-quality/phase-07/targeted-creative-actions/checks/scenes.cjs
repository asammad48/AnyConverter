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

 item('old','quantity',.5,.48,.7,.17,{value:4,tone:'accent'}),

 item('new','quantity',.5,.78,.7,.17,{value:3,tone:'accent',keys:reveal(40)}),
 item('removed','dot',.82,.78,.10,.16,{tone:'warning',keys:[{frame:0,opacity:0},{frame:48,opacity:0},{frame:53,opacity:1},{frame:83,x:.95,opacity:0}]})
],[],{budget:{total:12,rows:[{object:'old',price:3},{object:'new',price:4}]}});
const csv=scene('Map the CSV header fields to two exact JSON records',[
 card('h-name',.24,.17,'name',{w:.36}),card('h-qty',.76,.17,'qty',{w:.36}),
 card('v-name',.24,.40,'tea · coffee',{w:.38}),card('v-qty',.76,.40,'"2" · "1"',{w:.38}),
 card('record-1',.5,.69,'{"name":"tea","qty":"2"}',{w:.82,keys:reveal(45)}),
 card('record-2',.5,.90,'{"name":"coffee","qty":"1"}',{w:.82,keys:reveal(67)})
],[link('h-name','v-name',8,25),link('h-qty','v-qty',8,25),link('v-name','record-1',36,53),link('v-qty','record-1',36,53)]);
const latch=(phase)=>scene(['Show an unsuccessful lift','Turn the latch around its hinge','Lift the latch and show the reaction'][phase],[
 item('door','card',.72,.52,.48,.78,{tone:'shade',keys:phase===2?[{frame:17,x:.72},{frame:74,x:.90}]:[]}),
 item('hinge','group',.61,.51,0,0,{keys:phase===1?[{frame:18,angle:0},{frame:87,angle:-75}]:phase===2?[{frame:0,angle:-75},{frame:16,y:.51},{frame:65,y:.27}]:[]}),
 item('pin','dot',0,0,.065,.065,{parent:'hinge',tone:'warning'}),
 item('lever','card',.13,0,.27,.095,{parent:'hinge',tone:'accent'}),
 item('actor','actor',.25,.57,.47,.75,{pose:'point',contact:{target:'lever',anchor:'left',start:24,end:[57,87,65][phase]},keys:phase===0?[{frame:12,x:.24},{frame:38,x:.40},{frame:57,x:.36,state:'warning'},{frame:86,x:.25}]:phase===1?[{frame:16,x:.26},{frame:53,x:.39},{frame:90,x:.40}]:[{frame:0,x:.40},{frame:63,y:.40},{frame:77,state:'complete'},{frame:105,x:.27,y:.54}]}),
 text('phase',.65,.95,['Latch stays shut','Rotate around the hinge','Latch lifts · door opens'][phase])
], [],
phase===0?{cues:[{frame:38,kind:'tap'}]}:{});
const shelves=(phase)=>scene('Use light and sound to investigate an empty library',[
 item('aisle','card',.5,.54,.34,.76,{tone:'shade'}),
 ...[.18,.82].flatMap((x,i)=>[
  item('shelf-'+i,'group',x,.50,0,0),
  item('case-'+i,'card',0,0,.29,.79,{parent:'shelf-'+i,tone:'surface'}),
  ...[-.25,-.07,.11,.29].flatMap((y,j)=>[
   item('board-'+i+'-'+j,'card',0,y,.25,.025,{parent:'shelf-'+i,tone:'accent'}),
   ...[-.09,-.045,.015,.07].map((sx,k)=>item('book-'+i+'-'+j+'-'+k,'card',sx,y-.062,.031,.095,{parent:'shelf-'+i,tone:k%2?'muted':'shade'}))
  ])
 ]),
 item('doorway','card',.5,.45,.18,.49,{tone:'surface'}),
 item('light','dot',.5,.18,.18,.17,{tone:'accent',keys:phase===1?[{frame:31,opacity:1},{frame:39,opacity:.15},{frame:46,opacity:1}]:[]}),
],[],phase===1?{camera:{target:'doorway',start:39,end:103,scale:1.24},cues:[{frame:37,kind:'tap'}]}:{});
const spectrum=scene('Separate two representative wavelengths in incoming sunlight',[
 card('sun',.5,.16,'Sunlight',{w:.5}),
 card('blue',.25,.53,'Shorter · blue',{w:.38,tone:'blue',keys:reveal(25)}),
 card('red',.75,.53,'Longer · red',{w:.38,tone:'red',keys:reveal(25)}),
 card('air',.5,.86,'Atmosphere',{w:.53,keys:reveal(55)})
],[
 link('sun','blue',12,39,{tone:'blue'}),link('sun','red',12,39,{tone:'red'}),
 link('blue','air',51,75,{tone:'blue'}),link('red','air',51,75,{tone:'red'})
]);
const sky=scene('Show different scattering strengths and an observer receiving scattered blue light',[
 card('sun',.24,.12,'Sunlight',{w:.36}),card('air',.52,.46,'Air molecules',{w:.34}),
 card('observer',.52,.89,'Observer',{w:.38}),
 item('blue-a','dot',.13,.63,.085,.085,{tone:'blue',keys:reveal(43)}),
 item('blue-b','dot',.88,.64,.085,.085,{tone:'blue',keys:reveal(45)}),
 item('red','dot',.86,.26,.095,.095,{tone:'red',keys:reveal(43)}),
 text('blue-label',.23,.69,'More short-wave scattering',{w:.4,keys:reveal(62)}),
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
 'selected-icon':{0:{scene:network(),caption:'A leaked shared credential can expose all three accounts. Silent edition.'},1:{scene:network(true),caption:'Unique credentials prevent one breach from unlocking every account.'},3:{scene:recovery},4:{action:'Change email password',caption:'Use your password manager to create a unique email passphrase.'}},
 'media-feature':{
  1:{scene:scene('Inspect the actual PNG conversion controls',[
    item('controls','media',.5,.45,.86,.59,{slot:'visual'}),
    card('format',.25,.81,'PNG selected',{w:.39}),
    card('size',.75,.81,'Check dimensions',{w:.43})
  ],[link('format','controls',14,50,{fromAnchor:'top',toAnchor:'bottom'}),link('size','controls',50,77,{fromAnchor:'top',toAnchor:'bottom'})],{camera:{target:'controls',start:45,end:92,scale:1.10}})},
  2:{format:'JPEG',title:'Switch to JPG for this comparison',caption:'This second recording switches to JPG. Compare the preview and downloaded result.'},
  3:{removeChirp:true,title:'Compare original and JPG detail',caption:'Same photo and crop. The smaller JPG softens the cloud edges.',upload:'earth-comparison.png',slot:'character',
    scene:scene('Compare matched crops of the original and smaller JPG',[
      item('comparison','media',.5,.48,.98,.77,{slot:'character'}),
      text('a',.25,.93,'ORIGINAL DETAIL',{w:.46}),text('b',.75,.93,'SMALLER JPG',{w:.46})
    ],[],{provenance:'Matched native-photo and reduced-JPG crops from the same NASA image.'})}
 },
 inflation:{1:{scene:budget,caption:'The $12 budget buys four at $3, or three at $4.'}},
 csv:{0:{scene:csv}},
 parrot:{0:{scene:latch(0),caption:'The lever meets resistance.'},1:{scene:latch(1),caption:'Kea examines the pivot.'},2:{scene:latch(2),caption:'Kea opens the latch.'}},
 library:{0:{scene:shelves(0)},1:{scene:shelves(1),caption:'A tap cuts through the silence. The aisle is empty.'}},
 sky:{0:{scene:spectrum,caption:'Sunlight contains a range of visible wavelengths.'},1:{scene:sky,caption:'Air molecules scatter shorter wavelengths more strongly.'}},
 productivity:{0:{scene:checklist},1:{scene:checklistProgress}}
};
