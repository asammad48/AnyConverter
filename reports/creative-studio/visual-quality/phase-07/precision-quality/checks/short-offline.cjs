const { chromium }=require('playwright-core');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const url=process.env.STUDIO_TEST_ORIGIN+'/creative-studio/';
(async()=>{
 const out=process.env.PHASE07_OUTPUT;
 const profile=await fs.mkdtemp('/tmp/phase07-actions-offline-');
 const options={executablePath:'/usr/bin/chromium',args:['--no-sandbox'],acceptDownloads:true};
 let context;
 try {
  context=await chromium.launchPersistentContext(profile,options);
  const page=await context.newPage();
  await page.goto(url);
  await page.waitForFunction(()=>app?.initialized);
  await page.locator('[data-studio-offline]').click();
  await page.getByText('Editor saved for offline use.',{exact:false}).waitFor();
  await context.close();
  context=await chromium.launchPersistentContext(profile,{...options,offline:true});
  const fresh=await context.newPage();
  await fresh.goto(url);
  await fresh.waitForFunction(()=>app?.initialized && !!navigator.serviceWorker.controller);
  await fresh.locator('#cs-file-input').setInputFiles(path.join(out,'final','selected-icon-16x9.acstudio'));
  await fresh.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length===5);
  const scene=await fresh.evaluate(async()=>{
   const node=StudioShotComposition.mediaNodes(app.project).find(node=>node.assetId);
   const bytes=app.lastOpenedUnpack.assets.get(node.assetId);
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('');
   return {contract:app.project.shots[0].customData.gallery.sceneActions.objective,hash,assetId:node.assetId,
    loadedImage:StudioShotComposition.hasImage(node)};
  });
  assert.equal(scene.assetId,'sha256:'+scene.hash);
  assert(scene.loadedImage && scene.contract);
  const job=fresh.waitForEvent('download',{timeout:90000});
  const status=await fresh.evaluate(async()=>{const result=await app.exportVideo({silent:true,durationSeconds:2});return {success:!!result?.blob,error:result?.error};});
  assert(status.success,status.error);
  await (await job).saveAs(path.join(out,'offline-actions.webm'));
  await fs.writeFile(path.join(out,'offline-actions.json'),JSON.stringify({coldRestart:true,offline:true,exportSeconds:2,...scene},null,2));
 }finally{
  await context?.close();
  await fs.rm(profile,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
