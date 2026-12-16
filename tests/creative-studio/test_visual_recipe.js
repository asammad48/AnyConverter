'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
for (const module of ['shot-registry','diagram-layout','chart-components','transition-engine','shot-components/scene-actions']) {
  require('../../assets/js/creative-studio/visual/' + module);
}
globalThis.window = globalThis;
require('../../assets/js/creative-studio/visual/assets/asset-registry');
delete globalThis.window;
const api = require('../../assets/js/creative-studio/visual/visual-recipe');
const brief = {
  intent:'launch',locale:'en',aspect:'16:9',styleId:'product',topic:'Creative Studio',
  purpose:'Build and export an editable storyboard',audience:'First-time creators',
  facts:'Enter a clear goal\nArrange six scenes\nSave the editable project\nExport the finished film'
};
const recipe = () => api.generate(brief);

test('generation and compilation are deterministic and fill exactly 45 seconds',()=>{
  const a = recipe(), b = recipe();
  assert.deepEqual(a,b);
  assert.deepEqual(api.compile(a),api.compile(b));
  const {project,warnings} = api.compile(a);
  assert.equal(project.totalFrames,1350);
  assert.deepEqual(project.shots.map(shot=>shot.startFrame),[0,225,450,675,900,1125]);
  assert.equal(new Set(project.shots.map(shot=>shot.id)).size,6);
  assert.equal(warnings.length,0);
  assert.deepEqual(api.parse(JSON.stringify(a)),a);
});

test('only the selected native shot changes during regeneration',()=>{
  const before = recipe(), after = api.regenerate(before,'shot-3');
  assert.notDeepEqual(before.shots[2],after.shots[2]);
  assert.deepEqual(before.shots.filter((_,i)=>i!==2),after.shots.filter((_,i)=>i!==2));
  assert.equal(before.shots[2].id,after.shots[2].id);
  assert.equal(api.compile(after).project.totalFrames,1350);
});

test('domains differ and business observations require supplied numbers',()=>{
  const compositions = api.intents.map(intent=>api.generate({...brief,intent}).shots.map(shot=>shot.componentId).join(','));
  assert.equal(new Set(compositions).size,api.intents.length);
  const noData=api.compile(api.generate({...brief,intent:'business'}));
  assert.equal(noData.warnings[0].code,'NEEDS_OBSERVATIONS');
  const withData=api.compile(api.generate({...brief,intent:'business',facts:'Revenue: 20\nExpenses: 12\nProfit: 8'}));
  assert.deepEqual(withData.project.shots[3].customData.gallery.chart.series[0].values,[20,12,8]);
  assert.equal(withData.warnings.length,0);
  const network=api.compile(api.generate({...brief,intent:'technology',facts:'Router -> Switch\nSwitch -> Workstation\nWorkstation receives a connection'}));
  assert.equal(network.project.shots[2].customData.gallery.diagram.edges.length,2);
  assert.ok(api.compile(api.generate({...brief,intent:'technology'})).warnings.some(w=>w.code==='NEEDS_RELATIONSHIPS'));
});

for (const [code,modify] of [
  ['UNSUPPORTED_VERSION',r=>r.schemaVersion=2],['UNKNOWN_FIELD',r=>r.extra=true],
  ['UNSUPPORTED_COMPONENT',r=>r.shots[0].componentId='not-a-component'],
  ['INVALID_ID',r=>r.shots[1].id=r.shots[0].id],['INVALID_TIMING',r=>r.shots[0].durationFrames=-1],
  ['INVALID_TRANSITION',r=>r.shots.at(-1).transitionOut={type:'fade',overlap:12}],
  ['UNSAFE_TEXT',r=>r.shots[0].payload.content.title='<svg onload=x()>'],
  ['UNSAFE_TEXT',r=>r.shots[0].payload.content.title='javascript:alert(0)'],
  ['UNSAFE_KEY',r=>Object.defineProperty(r,'__proto__',{enumerable:true,value:{}})],
  ['INVALID_NUMBER',r=>r.shots[0].durationFrames=Infinity],
  ['INVALID_FRAME_BOUNDARIES',r=>r.durationFrames=99],
  ['INVALID_COPY',r=>r.shots[0].payload.content.title='x'.repeat(121)],
  ['UNKNOWN_FIELD',r=>r.shots[0].payload.content.execute='do something']
]) test(`fails closed with ${code}`,()=>{
  const r=recipe();
  modify(r);
  assert.throws(()=>api.validate(r),{code});
});

test('bounded import, local asset diagnostics and fade scheduling',()=>{
  assert.throws(()=>api.parse('{'),{code:'INVALID_JSON'});
  assert.throws(()=>api.parse(' '.repeat(api.limits.bytes+1)),{code:'SIZE_LIMIT'});
  const r=recipe();
  r.shots[3].assetRefs.visual='sha256:'+'a'.repeat(64);
  r.shots[0].transitionOut={type:'fade',overlap:12};
  r.durationFrames=1338;
  const {project,warnings}=api.compile(r);
  assert.equal(project.shots[1].startFrame,213);
  assert.equal(project.totalFrames,1338);
  assert.equal(warnings[0].code,'NEEDS_ASSET');
  assert.equal(project.visualRecipe.draftOnly,true);
});

test('licensed local media resolve through native gallery slots',()=>{
  const input=recipe();
  input.shots[3]=api.changeComponent(input.shots[3],'product',input.aspect);
  const id='sha256:'+'a'.repeat(64);
  input.shots[3].assetRefs.visual=id;
  const record={id,mimeType:'image/png',rights:{userOwned:true,confirmed:true}};
  const valid=api.compile(input,new Map([[id,record]]));
  assert.equal(valid.project.visualRecipe.draftOnly,false);
  assert.deepEqual(valid.project.assets,[record]);
  assert.ok(valid.project.shots[3].customData.gallery.children.some(child=>child.assetId===id));
  const restricted={...record,rights:{licenseId:'CC-BY-NC-4.0',confirmed:true}};
  assert.equal(api.compile(input,new Map([[id,restricted]])).project.visualRecipe.draftOnly,true);
});

test('native reverse exchange preserves shot identities and rejects silent audio loss',()=>{
  const {project}=api.compile(recipe());
  assert.deepEqual(api.fromProject(project).shots.map(shot=>shot.id),project.shots.map(shot=>shot.id));
  project.audioClips=[{id:'audio-01'}];
  assert.throws(()=>api.fromProject(project),{code:'INCOMPATIBLE_TIMELINE'});
});

test('rejects nested hostile or invalid native payloads before compilation',()=>{
  const chart = () => api.generate({...brief,intent:'business',facts:'A: 0\nB: -12\nC: 3'});
  const executable = chart();
  executable.shots[3].payload.chart.source.url='data:text/html,unsafe';
  assert.throws(()=>api.parse(JSON.stringify(executable)),{code:'UNSAFE_TEXT'});
  const invalid = chart();
  invalid.shots[3].payload.chart.series[0].values.push(15);
  assert.throws(()=>api.compile(invalid),{code:'INVALID_NATIVE_PAYLOAD'});
  const nested=chart();
  let parent=nested.shots[3].payload.chart;
  for (let level=0;level<16;level++) { parent.extra={}; parent=parent.extra; }
  assert.throws(()=>api.parse(JSON.stringify(nested)),{code:'COMPLEXITY_LIMIT'});
  const sparse=recipe();
  delete sparse.shots[3];
  assert.throws(()=>api.compile(sparse),{code:'INVALID_VALUE'});
});

test('bounded local WAV descriptors compile, restore and round-trip without loss',()=>{
  const input=recipe();
  const id='sha256:'+'a'.repeat(64);
  const clip={id:'local-cue',assetId:id,startSample:1600,trimSample:1,durationSamples:2,volume:.5,fadeInSamples:0,fadeOutSamples:1};
  input.audio={version:1,clips:[clip]};
  const assets=new Map([[id,{id,mimeType:'audio/wav',rights:{userOwned:true,confirmed:true}}]]);
  assert.throws(()=>api.compile(input),{code:'NEEDS_AUDIO_ASSET'});
  const {project}=api.compile(input,assets);
  const wav=Buffer.alloc(50);
  wav.write('RIFF'); wav.writeUInt32LE(42,4); wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(48000,24); wav.writeUInt32LE(96000,28); wav.writeUInt16LE(2,32);
  wav.writeUInt16LE(16,34); wav.write('data',36); wav.writeUInt32LE(6,40);
  wav.writeInt16LE(16384,46); wav.writeInt16LE(-16384,48);
  assert.equal(api.wavSamples(wav),3);
  api.restoreAudio(project,new Map([[id,wav]]));
  assert.deepEqual([...project.audioClips[0].pcmData],[.5,-.5]);
  assert.deepEqual(api.fromProject(project).audio,input.audio);
  assert.throws(()=>api.restoreAudio(project,new Map([[id,wav.subarray(0,44)]])),{code:'INVALID_AUDIO_WAV'});
  clip.fadeInSamples=3;
  assert.throws(()=>api.validate(input),{code:'INVALID_AUDIO_TIMING'});
});

test('a shot explicitly pinned to the project look stays pinned across archive interchange',()=>{
  const input = recipe();
  input.shots[0].payload.styleId = input.styleId;
  const { project } = api.compile(input);
  const restored = api.fromProject(project);
  assert.equal(restored.shots[0].payload.styleId,input.styleId);
  assert.equal(restored.shots[1].payload.styleId,undefined);
  restored.styleId = Object.keys(StudioShotRegistry.directions).find(id=>id!==input.styleId);
  const changed = api.compile(restored).project;
  assert.equal(changed.shots[0].customData.gallery.direction,input.styleId);
  assert.equal(changed.shots[1].customData.gallery.direction,restored.styleId);
});

test('compact chains get wider vertical cards without changing landscape',()=>{
  const model={version:1,type:'process',direction:'horizontal',
    nodes:['Inspect the equipment','Confirm the destination','Record verification'].map((label,index)=>({id:'node-'+index,label})),
    edges:[{id:'a',from:'node-0',to:'node-1',route:'auto'},{id:'b',from:'node-1',to:'node-2',route:'auto'}]};
  const square=StudioDiagramLayout.layout(model,1);
  const landscape=StudioDiagramLayout.layout(model,16/9);
  assert.equal(square.direction,'vertical');
  assert.equal(landscape.direction,'horizontal');
  assert.ok(square.nodes.every((node,i)=>node.w>landscape.nodes[i].w));
});

test('chapter headings survive native exchange and require unique existing shot anchors',()=>{
  const input = recipe();
  input.chapters = [{shotId:input.shots[0].id,title:'Opening'},{shotId:input.shots[2].id,title:'Explanation'}];
  const { project } = api.compile(input);
  assert.deepEqual(api.fromProject(project).chapters,input.chapters);
  input.chapters[1].shotId = input.chapters[0].shotId;
  assert.throws(()=>api.validate(input),{code:'INVALID_CHAPTER'});
  input.chapters[1].shotId = 'missing-shot';
  assert.throws(()=>api.validate(input),{code:'INVALID_CHAPTER'});
});

test('shot-local caption windows use exclusive end frames and survive native exchange',()=>{
  const input=recipe();
  const first=input.shots[0];
  first.payload.captionWindow={startFrame:30,endFrame:60};
  const project=api.compile(input).project;
  assert.deepEqual(project.shots[0].customData.captionWindow,{startFrame:30,endFrame:60});
  assert.deepEqual(api.fromProject(project).shots[0].payload.captionWindow,first.payload.captionWindow);
  first.payload.captionWindow.endFrame=first.durationFrames+1;
  assert.throws(()=>api.validate(input),{code:'INVALID_CAPTION_WINDOW'});
});

test('brand and per-format layout survive native interchange and leave other formats inherited',()=>{
  const input = recipe();
  input.brand = {background:'#f0e8dc',accent:'#eadacc'};
  input.shots[0].payload.variants = {'9:16':{titleOffset:6,focalX:.2}};
  input.aspect = '9:16';
  const portrait = api.compile(input).project;
  assert.deepEqual(portrait.shots[0].customData.aspectLayout,{titleOffset:6,focalX:.2});
  assert.equal(portrait.shots[0].customData.gallery.palette.ink,'#000000');
  assert.notEqual(portrait.shots[0].customData.gallery.palette.accent,input.brand.accent);
  const reopened=api.fromProject(portrait);
  assert.deepEqual(reopened.brand,input.brand);
  assert.deepEqual(reopened.shots[0].payload.variants,input.shots[0].payload.variants);
  reopened.aspect='16:9';
  assert.equal(api.compile(reopened).project.shots[0].customData.aspectLayout,undefined);
  input.shots[0].payload.variants['9:16'].titleOffset=11;
  assert.throws(()=>api.compile(input),{code:'INVALID_VARIANT'});
});

test('a title beat follows its declared audio clip start and rejects a dangling or out-of-shot link',()=>{
  const input=recipe();
  const assetId='sha256:'+'a'.repeat(64);
  input.audio={version:1,clips:[{id:'cue',assetId,startSample:15999,trimSample:0,
    durationSamples:1000,volume:.5,fadeInSamples:0,fadeOutSamples:0}]};
  input.shots[0].payload.beatClipId='cue';
  const assets=new Map([[assetId,{id:assetId,mimeType:'audio/wav',rights:{userOwned:true,confirmed:true}}]]);
  const compiled=api.compile(input,assets).project;
  assert.equal(compiled.shots[0].customData.titleBeatFrame,10);
  assert.equal(api.fromProject(compiled).shots[0].payload.beatClipId,'cue');
  input.audio.clips[0].startSample=input.shots[0].durationFrames*1600;
  assert.throws(()=>api.compile(input,assets),{code:'INVALID_BEAT_LINK'});
});

test('music ducks at narration overlap and returns smoothly to the original gain',()=>{
  const { NativeCanvasRenderAdapter } = require('../../assets/js/creative-studio/render-adapter');
  const adapter = new NativeCanvasRenderAdapter();
  const clips = [
    {role:'music',ducking:.75,startSample:0,durationSamples:450,pcmData:new Float32Array(450).fill(.4)},
    {role:'narration',startSample:100,durationSamples:100,pcmData:new Float32Array(100).fill(.1)}
  ];
  const left = new Float32Array(450), right = new Float32Array(450);
  adapter._mixProjectAudio(clips,left,right,0,450,1000);
  assert.deepEqual(left,right);
  for (const [sample,amplitude] of [[0,.4],[60,.25],[120,.2],[290,.25],[400,.4]]) {
    assert.ok(Math.abs(left[sample]-amplitude)<.00001);
  }
  const sliced = new Float32Array(80);
  adapter._mixProjectAudio(clips,sliced,new Float32Array(80),80,80,1000);
  assert.deepEqual(sliced,left.slice(80,160));
});

test('high-resolution layouts round-trip all three canvas sizes and preserve legacy defaults',()=>{
  for (const [aspect,width,height] of [['16:9',1920,1080],['9:16',1080,1920],['1:1',1080,1080]]) {
    const standard = {...recipe(),aspect};
    const full = {...standard,resolution:'full-hd'};
    const {project} = api.compile(full);
    assert.deepEqual([project.canvas.width,project.canvas.height],[width,height]);
    assert.equal(api.fromProject(project).resolution,'full-hd');
    assert.equal(api.fromProject(api.compile(standard).project).resolution,undefined);
  }
  assert.throws(()=>api.compile({...recipe(),resolution:'4k'}),/UNSUPPORTED_OPTION/);
});

test('motion windows and caption appearance survive native recipe round trips',()=>{
  const original = recipe();
  const shot = original.shots[0];
  shot.payload.motionWindow = {offset:90,duration:350};
  shot.payload.captionStyle = 'pattern';
  shot.payload.storyBeat = 'setup';
  shot.payload.continuityNote = 'Keep the same apron.';
  const { project } = api.compile(original);
  assert.equal(project.shots[0].customData.gallery.durationFrames,350);
  assert.deepEqual(api.fromProject(project).shots[0].payload,shot.payload);
  shot.payload.motionWindow.offset = 126;
  assert.throws(()=>api.compile(original),{code:'INVALID_MOTION_WINDOW'});
  shot.payload.motionWindow.offset = 90;
  shot.payload.captionStyle = 'arbitrary';
  assert.throws(()=>api.compile(original),{code:'INVALID_CAPTION_STYLE'});
});

test('caption segments survive the native round trip and reject overlaps',()=>{
  const input = recipe();
  input.shots[0].payload.captionSegments = [
    {startFrame:1,endFrame:10,text:'First cue'},
    {startFrame:10,endFrame:20,text:'Second cue'}
  ];
  input.shots[0].payload.captionEmphasis = [{startFrame:10,endFrame:15,text:'Second'}];
  const {project} = api.compile(input);
  const restored = api.fromProject(project).shots[0].payload;
  assert.deepEqual(restored.captionSegments,input.shots[0].payload.captionSegments);
  assert.deepEqual(restored.captionEmphasis,input.shots[0].payload.captionEmphasis);
  input.shots[0].payload.captionEmphasis[0].text = 'missing';
  assert.throws(()=>api.compile(input),{code:'INVALID_CAPTION_EMPHASIS'});
  input.shots[0].payload.captionEmphasis[0].text = 'Second';
  input.shots[0].payload.captionSegments[1].startFrame = 9;
  assert.throws(()=>api.compile(input),{code:'INVALID_CAPTION_SEGMENTS'});
});

test('focus tracks are scoped by aspect and require increasing frame positions',()=>{
  const input = recipe();
  const index = input.shots.findIndex(item=>item.purpose==='demonstration');
  const shot = input.shots[index] = api.changeComponent(input.shots[index],'product',input.aspect);
  shot.payload.variants = {'9:16':{focalTrack:[{frame:0,x:0,y:.5},{frame:80,x:1,y:.5}]}};
  assert.equal(api.compile(input).project.shots.find(item=>item.id===shot.id).customData.aspectLayout,undefined);
  input.aspect = '9:16';
  const {project} = api.compile(input);
  assert.deepEqual(project.shots.find(item=>item.id===shot.id).customData.aspectLayout,shot.payload.variants['9:16']);
  assert.deepEqual(api.fromProject(project).shots.find(item=>item.id===shot.id).payload.variants,shot.payload.variants);
  shot.payload.variants['9:16'].focalTrack[1].frame = 0;
  assert.throws(()=>api.compile(input),{code:'INVALID_FOCAL_TRACK'});
});

test('character continuity and expanded beats round-trip through native shots',()=>{
  const value = recipe();
  const record = {character:'Ada',role:'Guide',appearance:'Dark hair',voice:'Soft delivery',
    pose:'Open hand',costume:'Blue jacket',prop:'Closed box',position:'Left of the bench',
    look:'right',sceneSecond:0,intentional:true};
  Object.assign(value.shots[0].payload,{characterContinuity:record,storyBeat:'escalation'});
  const project = api.compile(api.parse(JSON.stringify(value))).project;
  assert.deepEqual(project.shots[0].customData.characterContinuity,record);
  assert.deepEqual(api.fromProject(project),value);
  for (const extra of [{look:'up'},{sceneSecond:-1},{assetSlot:'missing'},{intentional:'yes'},{character:' '}]) {
    Object.assign(value.shots[0].payload,{characterContinuity:{...record,...extra}});
    assert.throws(()=>api.validate(value),error=>error.code==='INVALID_CHARACTER_CONTINUITY');
  }
});

test('multiple character records preserve legacy shots and reject duplicate normalized names',()=>{
  const value = recipe();
  const single = {character:'Ada',role:'Guide'};
  const multiple = [{character:'Ada',look:'left'}, {character:'Bo',prop:'Closed box'}];
  value.shots[0].payload.characterContinuity = single;
  value.shots[1].payload.characterContinuity = multiple;
  const project = api.compile(api.parse(JSON.stringify(value))).project;
  assert.deepEqual(api.fromProject(project),value);
  for (const bad of [[],[{...single},{character:'  aDA '}],Array.from({length:9},(_,i)=>({character:'Person '+i}))]) {
    value.shots[1].payload.characterContinuity = bad;
    assert.throws(()=>api.validate(value),error=>error.code==='INVALID_CHARACTER_CONTINUITY');
  }
});

test('content review flags a temporary title and empty structured shot without blocking compilation',()=>{
  const value = recipe();
  const shot = value.shots[0];
  const empty = {
    ...shot,
    purpose:'demonstration',
    componentId:'feature',
    payload:{content:{title:'Nueva toma',caption:'',item0:'',item1:''}},
    assetRefs:{}
  };
  value.shots[0] = empty;
  assert.deepEqual(api.compile(value).warnings.filter(item=>item.id===shot.id).map(item=>item.code),
    ['NEEDS_SHOT_TITLE','NEEDS_SHOT_BODY']);
  empty.payload.content.title = 'Review the finished fixture';
  empty.payload.content.item0 = 'Check the clamp';
  assert.deepEqual(api.compile(value).warnings.filter(item=>item.id===shot.id),[]);
});

test('per-phrase caption styling survives the native round trip and rejects unknown styles',()=>{
  const value = recipe();
  const {payload} = value.shots[0];
  payload.content.caption = 'Follow the marker carefully.';
  payload.captionEmphasis = [
    {startFrame:0,endFrame:30,text:'marker',style:'highlight'},
    {startFrame:30,endFrame:60,text:'carefully',style:'bold'}
  ];
  assert.deepEqual(api.fromProject(api.compile(api.parse(JSON.stringify(value))).project),value);
  payload.captionEmphasis[1].style = 'unknown';
  assert.throws(()=>api.validate(value),error=>error.code==='INVALID_CAPTION_EMPHASIS');
});

test('timed emphasis can select one repeated phrase while legacy cues still require a unique match',()=>{
  const value = recipe();
  const {payload} = value.shots[0];
  payload.content.caption = 'Look left and then look right and look up.';
  const tick = {startFrame:0,endFrame:30,text:'look',occurrence:2,style:'highlight'};
  payload.captionEmphasis = [tick];
  assert.deepEqual(api.fromProject(api.compile(api.parse(JSON.stringify(value))).project),value);
  payload.captionEmphasis = [{...tick,occurrence:3}];
  assert.throws(()=>api.validate(value),error=>error.code==='INVALID_CAPTION_EMPHASIS');
  payload.captionEmphasis = [{startFrame:0,endFrame:30,text:'look'}];
  assert.throws(()=>api.validate(value),error=>error.code==='INVALID_CAPTION_EMPHASIS');
});
