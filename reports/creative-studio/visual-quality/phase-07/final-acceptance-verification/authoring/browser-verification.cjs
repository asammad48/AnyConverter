const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,firefox,webkit}=require('playwright');

const origin=process.env.STUDIO_TEST_ORIGIN || 'http://127.0.0.1:3384';
const root=path.resolve(__dirname,'..');
const output=path.join(root,'phase06','checks');
const variants=[
  ['chromium',chromium,{executablePath:'/usr/bin/chromium',args:['--no-sandbox']},'en','16x9',[1280,720]],
  ['firefox',firefox,{},'es','9x16',[720,1280]],
  ['webkit',webkit,{executablePath:process.env.WEBKIT_PATH},'da','1x1',[960,960]]
];

async function main(){
  const results={};
  for(const [name,type,options,locale,aspect,size] of variants){
    const browser=await type.launch(options);
    try{
      const context=await browser.newContext({acceptDownloads:true});
      const page=await context.newPage();
      await page.goto(origin+(locale==='en'?'':'/'+locale)+'/creative-studio/');
      await page.waitForFunction(()=>app?.initialized);
      await context.setOffline(true);
      const project=path.join(root,'phase06','exports',`phase06-${aspect}.acstudio`);
      await page.locator('#cs-file-input').setInputFiles(project);
      await page.waitForFunction(()=>app.lastOpenedUnpack && app.totalFrames===1200);
      const audit=await page.evaluate(()=>({
        frames:app.totalFrames,
        width:app.project.canvas.width,
        height:app.project.canvas.height,
        actions:app.project.shots.filter(shot=>shot.customData?.gallery?.sceneActions).length,
        language:document.documentElement.lang,
        missing:app.project.shots.flatMap(shot=>shot.customData?.gallery?.children||[]).filter(node=>node.requiredMedia&&!node.assetId).length,
        videoEncoder:typeof VideoEncoder,
        audioEncoder:typeof AudioEncoder,
        mediaRecorder:typeof MediaRecorder
      }));
      assert.deepEqual([audit.width,audit.height],size);
      assert.equal(audit.actions,8);
      assert.equal(audit.missing,0);
      const pending=page.waitForEvent('download',{timeout:90000});
      const exportResult=await page.evaluate(async()=>{
        const result=await app.exportVideo({silent:true,durationSeconds:2});
        return {success:Boolean(result?.blob||result?.success),error:result?.error};
      });
      assert(exportResult.success,exportResult.error);
      const download=await pending;
      const exportPath=path.join(output,`recovery-${name}-${aspect}.webm`);
      await download.saveAs(exportPath);
      results[name]={version:browser.version(),locale,aspect,offline:true,...audit,export:'2-second WebM'};
    } finally {
      await browser.close();
    }
  }
  await fs.writeFile(path.join(output,'browser-recovery.json'),JSON.stringify(results,null,2)+'\n');
}

main().catch(error=>{console.error(error);process.exitCode=1;});
