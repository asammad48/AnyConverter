const path=require('node:path');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const root=process.cwd();
const inputs=path.join(root,'reports/creative-studio/visual-quality/phase-06/evidence');
const out='/tmp/phase07-actions/phase06';
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:960},acceptDownloads:true});
  await page.goto('http://127.0.0.1:3345/creative-studio/');
  await page.waitForFunction(()=>app?.initialized);
  async function open(name){
   const input=page.locator('#cs-file-input');
   await input.setInputFiles(path.join(inputs,name+'.acstudio'));
   await page.waitForFunction(name=>app.lastOpenedUnpack && app.project.shots.some(s=>s.customData?.gallery) &&
     (name==='shot-library'?app.project.shots.length>=20:app.project.shots.length===8),name);
  }
  async function download(selector,filename){
   const pending=page.waitForEvent('download',{timeout:300000});
   await page.locator(selector).click();
   await (await pending).saveAs(path.join(out,filename));
  }
  async function still(frame,filename){
   await page.locator('#cs-timeline-scrubber').evaluate((el,frame)=>{el.value=frame;el.dispatchEvent(new Event('input',{bubbles:true}));},frame);
   await page.waitForFunction(frame=>app.currentFrame===frame,frame);
   const uri=await page.locator('#cs-canvas').evaluate(el=>el.toDataURL());
   await fs.writeFile(path.join(out,filename),Buffer.from(uri.split(',')[1],'base64'));
  }
  await open('product-explainer');
  const plan=await page.evaluate(()=>({title:app.project.title,frames:app.totalFrames,fps:app.fps,shots:app.project.shots.map(s=>({start:s.startFrame,duration:s.durationFrames,title:s.headline}))}));
  assert.equal(plan.frames/plan.fps,40);
  for(const [i,s] of plan.shots.entries()) await still(s.start+Math.floor(s.duration*.58),'preview-'+i+'.png');
  await download('#cs-btn-save-project','candidate.acstudio');
  await download('#cs-btn-export-video','candidate.webm');
  await open('shot-library');
  await download('#cs-btn-save-project','gallery-library.acstudio');
  const geometry=[];
  for(const [aspect,width,height] of [['landscape',1280,720],['portrait',720,1280],['square',960,960]]){
   await page.evaluate(([width,height])=>{Object.assign(app.project.canvas,{width,height});app.render();},[width,height]);
   const samples=await page.evaluate(()=>app.project.shots.map(s=>({start:s.startFrame,duration:s.durationFrames,intent:s.customData.gallery.intent})));
   for(const s of samples.filter(s=>['feature','reaction','shadow','diagram'].includes(s.intent))){
    await still(s.start+Math.floor(s.duration*.6),aspect+'-'+s.intent+'.png');
   }
   geometry.push({aspect,width,height,examples:samples.length});
  }
  await fs.writeFile(path.join(out,'plan.json'),JSON.stringify({plan,geometry},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
