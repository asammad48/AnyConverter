const {chromium,firefox,webkit}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const origin=process.env.STUDIO_TEST_ORIGIN;
const directory=process.env.PHASE07_OUTPUT;
(async()=>{
 const results={};
 for(const [name,type,opt] of [['chromium',chromium,{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}],['firefox',firefox,{}],['webkit',webkit,{executablePath:process.env.WEBKIT_PATH}]]){
  const browser=await type.launch(opt);
  try{
   const record={version:browser.version(),checks:[]};
   for(const [locale,project,direction] of [['en','selected-icon','explain'],['es','media-feature','product'],['da','selected-icon','explain']]){
    const url=origin+(locale==='en'?'':'/'+locale)+'/creative-studio/';
    const context=await browser.newContext({viewport:{width:1180,height:860}});
    const page=await context.newPage();
    await page.goto(url);
    await page.waitForFunction(()=>app?.initialized);
    await context.setOffline(true);
    await page.locator('#cs-file-input').setInputFiles(directory+'/'+project+'-16x9.acstudio');
    await page.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length===5);
    const state=await page.evaluate(async()=>{
     const shot=app.project.shots[0];
     await StudioShotComposition.frameTasks(app.project,60,app.fps);
     const canvas=document.createElement('canvas');
     canvas.width=1280;canvas.height=720;
     CreativeDirector.renderFrame(canvas.getContext('2d'),app.project,60,app.totalFrames,1280,720);
     const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canvas.toDataURL()));
     return {direction:shot.customData.gallery.direction,digest:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),length:app.totalFrames};
    });
    assert.equal(state.direction,direction);
    record.checks.push({locale,project,offline:true,...state});
    await context.close();
   }
   results[name]=record;
  }finally{await browser.close();}
 }
 await fs.writeFile(directory+'/reopened-browsers.json',JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
