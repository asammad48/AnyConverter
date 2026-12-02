const {chromium,firefox,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const root=process.cwd();
const out=process.env.PHASE07_OUTPUT || '/tmp/phase07-actions';
const origin=process.env.STUDIO_TEST_ORIGIN || 'http://127.0.0.1:3347';
async function main() {
 const mode=process.argv[2];
 const reconstruction=mode==='phase06';
 const source=reconstruction
  ? path.join(out,'phase06/candidate.acstudio')
  : path.join(out,'final/parrot-1x1.acstudio');
 const browsers={};
 for(const [name,type,options,locale] of [
  ['chromium',chromium,{executablePath:'/usr/bin/chromium',args:['--no-sandbox']},'en'],
  ['firefox',firefox,{},'es'],['webkit',webkit,{executablePath:process.env.WEBKIT_PATH},'da']
 ]){
  try{
   const browser=await type.launch(options);
   try{
    const context=await browser.newContext({acceptDownloads:true});
    const page=await context.newPage();
    await page.goto(origin+(locale==='en'?'':'/'+locale)+'/creative-studio/');
    await page.waitForFunction(()=>app?.initialized);
    await context.setOffline(true);
    await page.locator('#cs-file-input').setInputFiles(source);
    await page.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.some(s=>s.customData?.gallery));
    const audit=await page.evaluate(reconstruction=>{
     return {frames:app.totalFrames,contractCount:app.project.shots.filter(s=>s.customData.gallery.sceneActions).length,
      cues:app.project.audioClips.map(({clipId,startSample,durationSamples,pcmData})=>[clipId,startSample,durationSamples,pcmData?.length||0]),
      tag:document.documentElement.lang,available:typeof VideoEncoder==='function',mode:reconstruction?'reconstruction':'actions'};
    },reconstruction);
    assert.equal(audit.frames,reconstruction?1200:375);
    assert.equal(audit.contractCount,reconstruction?0:3);
    if(!reconstruction)assert(audit.cues.some(([id,start,,decoded])=>id==='gallery-scene-tap'&&start===60800&&decoded>0));
    const rejection=await page.evaluate(async()=>{
      const shot=app.project.shots[0];
      const model=shot.customData.gallery.sceneActions;
      const lever=model.objects.find(item=>item.id==='lever');
      const old=lever.x;
      lever.x=1.4;
      const result=await app.exportVideo({silent:true,durationSeconds:2});
      lever.x=old;
      return {blocked:result?.blocked===true,message:result?.error};
    });
    assert(rejection.blocked && rejection.message);
    audit.unreachableRejected=rejection.blocked;
    const job=page.waitForEvent('download',{timeout:60000});
    const result=await page.evaluate(async()=>{const result=await app.exportVideo({silent:true,durationSeconds:2});return {success:Boolean(result?.blob||result?.success),error:result?.error};});
    if(result?.success){
     const download=await job;
     await download.saveAs(path.join(out,mode+'-'+name+'.webm'));
     audit.export='2-second WebM';
    }else{
     job.catch(()=>{});
     audit.export=result?.error||'Encoder unavailable';
    }
    browsers[name]={version:browser.version(),...audit};
   }finally{await browser.close();}
  }catch(error){browsers[name]={error:error.message};}
 }
 await fs.writeFile(path.join(out,'browsers-'+mode+'.json'),JSON.stringify(browsers,null,2));
 if(Object.values(browsers).some(value=>value.error))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
