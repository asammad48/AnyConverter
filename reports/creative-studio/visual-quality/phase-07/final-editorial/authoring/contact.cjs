const fs=require('node:fs');
const assert=require('node:assert/strict');
const dir=process.env.PHASE07_CAPTURE_ROOT||'/tmp/phase07-editorial';
const baseline=require('../../precision-quality/checks/scenes.cjs');
const editorial=require('./scenes.cjs');
const scenes={parrot:{...baseline.parrot,...editorial.parrot},sky:baseline.sky};
const root=process.cwd();
require(root+'/assets/js/creative-studio/visual/puppet');
const a=require(root+'/assets/js/creative-studio/visual/shot-components/scene-actions');
const plan=JSON.parse(fs.readFileSync(dir+'/final/parrot-1x1.json')).plan;
const poses={};
for(const [width,height] of [[1280,720],[720,1280],[960,960]]){
 const cases=[];
 plan.timeline.forEach((shot,index)=>{
  const {scene}=scenes.parrot[index];
  const box=a.stageBox(width,height,scene);
  assert.equal(a.firstUnreachable(scene,box),null);
  for(let frame=0;frame<shot.duration;frame++){
   const items=a.resolve(scene,frame,box.width/box.height);
   const bird=items.get('actor');
   const point=a.contactAt(bird,items,box,frame,a.projection(scene,box,items,frame));
   if(point)assert(point.reachable&&point.distance<1e-7);
   cases.push({frame:shot.start+frame,seconds:(shot.start+frame)/30,shot:index,localFrame:frame,contact:point});
  }
 });
 poses[width+'x'+height]=cases;
}
const sky={};
for(const [index,{scene}] of Object.entries(scenes.sky)){
 const box=a.stageBox(720,1280,scene);
 const overlaps=Array.from({length:149},(_,frame)=>a.diagnostics(scene,box,frame,1088)).flat();
 assert.equal(overlaps.length,0);
 sky[index]={sampledFrames:149,overlaps};
}
fs.writeFileSync(dir+'/contact-math.json',JSON.stringify({poses,sky},null,2)+'\n');
