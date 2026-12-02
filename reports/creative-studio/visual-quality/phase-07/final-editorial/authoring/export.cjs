const path=require('node:path');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const definitions=require('./scenes.cjs');
const root=process.cwd();
const out=process.env.PHASE07_OUTPUT || '/tmp/phase07-editorial/final';
const origin=process.env.STUDIO_TEST_ORIGIN || 'http://127.0.0.1:3344';
const base=path.join(root,'reports/creative-studio/visual-quality/phase-07/precision-quality/exports');
const panel='#cs-shot-gallery-editor';
async function main() {
 const [name,aspect]=process.argv.slice(2);
 const key=name+'-'+aspect;
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',async d=>{console.error(d.message());errors.push(d.message());await d.dismiss();});
  await page.goto(origin+'/creative-studio/');
  await page.waitForFunction(()=>app?.initialized);
  const source=name==='phase06'?path.join(root,
    'reports/creative-studio/visual-quality/phase-07/precision-quality/phase06/exports/phase06-16x9.acstudio'):path.join(base,key+'.acstudio');
  await page.locator('#cs-file-input').setInputFiles(source);
  await page.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length>=3);
  const host=page.locator(panel);
  async function select(index) {
   await page.locator('#cs-shot-select').selectOption(String(index));
   if (!await host.evaluate(el=>el.open)) await host.locator(':scope > summary').click();
  }
  for(const [index,change] of Object.entries(definitions[name])){
   await select(index);
   if(change.duration)await page.locator('#cs-shot-duration').fill(String(change.duration));
   for(const field of ['title','caption','action']){
    if(change[field])await host.locator('[data-field="'+field+'"]').fill(change[field]);
   }
   if(change.scene||change.sceneForAspect){
    const model=change.sceneForAspect?change.sceneForAspect(aspect):change.scene;
    const disclosure=host.getByText('Scene actions',{exact:true});
    if(!await disclosure.evaluate(el=>el.parentElement.open)) await disclosure.click();
    await host.locator('[data-scene-actions]').fill(JSON.stringify(model));
    await host.locator('[data-apply-scene-actions]').click();
    await host.getByText('Scene actions applied.',{exact:true}).waitFor({timeout:5000});
   }
  }
  const plan=await page.evaluate(()=>({
   frames:app.totalFrames,
   timeline:app.project.shots.map(s=>({id:s.id,start:s.startFrame,duration:s.durationFrames,title:s.headline,contract:s.customData.gallery.sceneActions?.objective})),
   audio:app.project.audioClips.map(({clipId,theme,startSample,durationSamples,offsetFrames})=>({clipId,theme,startSample,durationSamples,offsetFrames}))
  }));
  async function download(selector,suffix){
   const pending=page.waitForEvent('download',{timeout:270000});
   await page.locator(selector).click();
   await (await pending).saveAs(path.join(out,key+suffix));
  }
  const picture=async frame=>{
   await page.locator('#cs-timeline-scrubber').evaluate((el,frame)=>{el.value=frame;el.dispatchEvent(new Event('input',{bubbles:true}));},frame);
   await page.waitForFunction(frame=>app.currentFrame===frame && !app.pendingMediaPreview,frame);
   return page.locator('#cs-canvas').evaluate(el=>el.toDataURL());
  };
  if(name==='phase06')assert.equal(plan.frames,1200);
  const primary=plan.timeline[name==='media-feature'?3:name==='parrot'?2:name==='library'?1:name==='phase06'?4:4];
  const frame=primary.start+Math.floor(primary.duration*.65);
  const image=await picture(frame);
  await fs.writeFile(path.join(out,key+'-preview.png'),Buffer.from(image.split(',')[1],'base64'));
  await download('#cs-btn-save-project','.acstudio');
  await download('#cs-btn-export-video','.webm');
  const fresh=await browser.newPage();
  await fresh.goto(origin+'/creative-studio/');
  await fresh.waitForFunction(()=>app?.initialized);
  await fresh.context().setOffline(true);
  await fresh.locator('#cs-file-input').setInputFiles(path.join(out,key+'.acstudio'));
  await fresh.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.some(s=>s.customData.gallery.sceneActions));
  const restore=await fresh.evaluate(()=>({total:app.totalFrames, actions:app.project.shots.filter(s=>s.customData.gallery.sceneActions).length}));
  assert.equal(restore.total,plan.frames);
  assert(restore.actions>=Object.values(definitions[name]).filter(change=>change.scene||change.sceneForAspect).length);
  assert.deepEqual(errors,[]);
  if(name==='phase06'){
   await select(0);
   for(const format of ['9:16','1:1']){
    await host.getByLabel('Aspect ratio',{exact:true}).selectOption(format);
    for(const [i,shot] of plan.timeline.entries()){
     const frame=shot.start+Math.floor(shot.duration*.68);
     const image=await picture(frame);
     await fs.writeFile(path.join(out,'phase06-'+format.replace(':','x')+'-shot'+(i+1)+'-f'+frame+'.png'),Buffer.from(image.split(',')[1],'base64'));
    }
    await download('#cs-btn-save-project','-responsive-'+format.replace(':','x')+'.acstudio');
   }
  }
  await fs.writeFile(path.join(out,key+'.json'),JSON.stringify({plan,previewFrame:frame,restore},null,2));
 } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
