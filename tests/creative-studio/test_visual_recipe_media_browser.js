'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright-core');
const root='reports/creative-studio/visual-quality/phase-09/acceptance-recovery/editable-projects/phase-07/';
const output=process.argv[2];
const origin=process.env.PHASE09_ORIGIN || 'http://127.0.0.1:3031';
async function main() {
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:960}});
  async function open(page) {
    await page.goto(origin+'/creative-studio/');
    await page.waitForFunction(()=>app?.initialized);
  }
  async function load(page,archive) {
    await page.locator('#cs-file-input').setInputFiles(archive);
    await page.waitForFunction(()=>app.lastOpenedUnpack);
  }
  async function download(page,selector,name) {
    const pending=page.waitForEvent('download');
    await page.locator(selector).click();
    const result=await pending;
    assert.equal(await result.failure(),null);
    await result.saveAs(path.join(output,name));
  }
  try {
    const page=await context.newPage();
    await open(page);
    await load(page,root+'media-feature-16x9.acstudio');
    const proof=await page.evaluate(async()=>{
      const records=app.project.assets.filter(a=>['earth.jpg','converter-controls.png'].includes(a.originalFileName));
      const details=[];
      for (const asset of records) {
        const bytes=app.assetBlobs.get(asset.id);
        const calculated='sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
        details.push({asset,calculated,rightsStatus:StudioAssetRegistry.rightsStatus(asset.rights)});
        // Rehydrate previously archived fixture bytes for the Asset Factory's My uploads tab.
        const bitmap=await createImageBitmap(new Blob([bytes],{type:asset.mimeType}));
        try { await StudioAssetRegistry.remember(asset,bytes,bitmap); } finally { bitmap.close(); }
      }
      return details;
    });
    assert.equal(proof.length,2);
    for (const row of proof) {
      assert.equal(row.calculated,row.asset.id);
      assert.equal(row.rightsStatus,'recorded');
    }
    const controls=proof.find(row=>row.asset.originalFileName==='converter-controls.png').asset;
    const earth=proof.find(row=>row.asset.originalFileName==='earth.jpg').asset;
    await page.locator('#cs-storyboard-open').click();
    const dialog=page.locator('#cs-storyboard');
    for (const [key,value] of Object.entries({topic:'Existing converter controls',purpose:'Explain the input controls',
      audience:'First-time users',facts:'Select a source\nReview the interface\nChoose the output'})) await dialog.locator('[name='+key+']').fill(value);
    await dialog.locator('[name=intent]').selectOption('launch');
    await dialog.locator('button[type=submit]').click();
    await dialog.locator('[data-shot=shot-4]').getByLabel('Composition').selectOption('product');
    for (const control of await dialog.getByLabel('Duration in frames').all()) {
      await control.fill('40');
      await control.press('Tab');
    }
    const media=dialog.locator('[data-shot=shot-4]').getByLabel('Local media');
    await media.selectOption(controls.id);
    const pendingRecipe=page.waitForEvent('download');
    await dialog.locator('summary').click();
    await dialog.getByRole('button',{name:'Download recipe'}).click();
    await (await pendingRecipe).saveAs(path.join(output,'licensed-media.visualrecipe.json'));
    await dialog.getByRole('button',{name:'Replace timeline with storyboard'}).click();
    await dialog.waitFor({state:'hidden'});
    const manifestAssets=await page.evaluate(()=>({records:app.project.assets.map(a=>a.id),bytes:[...app.assetBlobs.keys()]}));
    assert.deepEqual(manifestAssets,{records:[controls.id],bytes:[controls.id]});
    // This app has no recipe audio-authoring control. Use its existing native soundtrack for an archive/export fixture.
    await page.evaluate(()=>{
      app.project.audioClips=[{clipId:'audit-native-saas',startSample:48000,durationSamples:96000,volume:.55,
        theme:'saas',pcmData:CreativeDirector.synthesizeAudibleAudio(2,'saas',48000)}];
      app.seekFrame(140);
    });
    await page.locator('#cs-canvas').screenshot({path:path.join(output,'approved-asset-preview.png')});
    await download(page,'#cs-btn-save-project','licensed-media.acstudio');
    await download(page,'#cs-btn-export-video','licensed-media.webm');
    const reopening=await context.newPage();
    await open(reopening);
    await context.setOffline(true);
    await load(reopening,path.join(output,'licensed-media.acstudio'));
    const reopened=await reopening.evaluate(()=>{
      const {pcmData,...audio}=app.project.audioClips[0];
      return {assetIds:[...app.assetBlobs.keys()],audio,pcmSamples:pcmData.length};
    });
    assert.deepEqual(reopened.assetIds,[controls.id]);
    assert.equal(reopened.audio.startSample,48000);
    assert.equal(reopened.audio.durationSamples,96000);
    assert.equal(reopened.pcmSamples,96000);
    await reopening.locator('#cs-shot-select').selectOption({index:3});
    await reopening.locator('#cs-shot-gallery-editor > summary').click();
    const panel=reopening.locator('#cs-shot-gallery-editor');
    await panel.getByRole('button',{name:'Assets',exact:true}).first().click();
    const tray=reopening.getByRole('dialog',{name:'Assets'});
    await tray.getByRole('button',{name:'My uploads',exact:true}).click();
    await tray.getByRole('searchbox').fill('earth');
    await tray.getByRole('button',{name:'Insert',exact:true}).click();
    await reopening.waitForFunction(id=>StudioShotComposition.mediaNodes(app.project).some(node=>node.assetId===id),earth.id);
    await download(reopening,'#cs-btn-save-project','licensed-media-replaced.acstudio');
    await download(reopening,'#cs-btn-export-video','licensed-media-replaced.webm');
    await fs.writeFile(path.join(output,'licensed-media-audit.json'),JSON.stringify({proof,manifestAssets,reopened,replaced:earth.id,offline:true},null,2)+'\n');
  } finally { await browser.close(); }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });
