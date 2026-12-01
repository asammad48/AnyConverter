const fs=require('node:fs/promises');
const {chromium}=require('playwright-core');
const origin=process.env.STUDIO_TEST_ORIGIN;
const out=process.env.PHASE07_CAPTURE_ROOT||'/tmp/phase07-actions';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  await page.goto(origin+'/creative-studio/');
  await page.waitForFunction(()=>app?.initialized);
  const samples={'media-feature-9x16':[204,546],'parrot-1x1':[38,174,308],'library-16x9':[186,210],'inflation-9x16':[183]};
  for(const [film,frames] of Object.entries(samples)){
   await page.evaluate(()=>window.previousUnpack=app.lastOpenedUnpack);
   await page.locator('#cs-file-input').setInputFiles(out+'/final/'+film+'.acstudio');
   await page.waitForFunction(()=>app.lastOpenedUnpack && app.lastOpenedUnpack!==window.previousUnpack && app.project.shots.some(s=>s.customData?.gallery?.sceneActions));
   for(const frame of frames){
    await page.locator('#cs-timeline-scrubber').evaluate((el,frame)=>{el.value=frame;el.dispatchEvent(new Event('input',{bubbles:true}));},frame);
    await page.waitForFunction(frame=>app.currentFrame===frame && !app.pendingMediaPreview,frame);
    const uri=await page.locator('#cs-canvas').evaluate(el=>el.toDataURL());
    await fs.writeFile(out+'/'+film+'-'+frame+'-fresh.png',Buffer.from(uri.split(',')[1],'base64'));
   }
  }
  await fs.writeFile(out+'/action-parity-frames.json',JSON.stringify(samples,null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
