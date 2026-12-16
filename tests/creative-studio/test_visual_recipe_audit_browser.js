'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright-core');

const output=process.argv[2];
const origin=process.env.PHASE09_ORIGIN || 'http://127.0.0.1:3031';

async function main() {
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  const observations={browser:browser.version(),errors:[],memory:[],exports:[]};
  const cdp=await browser.newBrowserCDPSession();
  async function memory(label) {
    const {processInfo}=await cdp.send('SystemInfo.getProcessInfo');
    let rssKiB=0;
    let processes=0;
    for (const process of processInfo) {
      const status=await fs.readFile('/proc/'+process.id+'/status','utf8').catch(()=> '');
      const found=/^VmRSS:\s+(\d+) kB/m.exec(status);
      if (found) { processes++; rssKiB+=Number(found[1]); }
    }
    observations.memory.push({label,rssKiB,processes});
  }
  async function download(page,selector,name) {
    const started=performance.now();
    const pending=page.waitForEvent('download');
    await page.locator(selector).click();
    const item=await pending;
    assert.equal(await item.failure(),null);
    await item.saveAs(path.join(output,name));
    return performance.now()-started;
  }
  try {
    const page=await browser.newPage({acceptDownloads:true});
    page.on('pageerror',error=>observations.errors.push(error.message));
    await page.goto(origin+'/creative-studio/');
    await page.waitForFunction(()=>window.app?.initialized);
    await memory('initialized');
    const launch=page.locator('#cs-storyboard-open');
    await launch.press('Enter');
    const dialog=page.locator('#cs-storyboard');
    const fields={topic:'Temperature control',purpose:'Explain the change',audience:'Workshop team',
      facts:'Cause: Door opens\nEffect: Cooler air enters\nClose the door to limit air exchange'};
    for (const [key,value] of Object.entries(fields)) await dialog.locator('[name='+key+']').fill(value);
    await dialog.locator('[name=intent]').selectOption('auto');
    const generate=dialog.locator('button[type=submit]');
    await generate.click();
    assert.equal(await dialog.getByRole('img').count(),6);
    await dialog.locator('[data-shot=shot-3]').getByRole('img').screenshot({path:path.join(output,'cause-effect-thumbnail.png')});
    const inspect=()=>page.evaluate(()=>JSON.parse(JSON.stringify(app.storyboardEditor.recipe)));
    const startRepeat=performance.now();
    for (let i=0;i<12;i++) await generate.click();
    observations.twelveUiGenerationsMs=performance.now()-startRepeat;
    const repeat=await page.evaluate(()=>{
      const recipe=app.storyboardEditor.recipe;
      const start=performance.now();
      for (let i=0;i<100;i++) StudioVisualRecipe.compile(recipe);
      return performance.now()-start;
    });
    observations.hundredCompilationsMs=repeat;
    await memory('after-repeat');
    let shot=dialog.locator('[data-shot=shot-2]');
    await shot.getByLabel('Headline').fill('Review the room conditions');
    await shot.getByLabel('Headline').press('Tab');
    await shot.getByLabel('Composition').selectOption('before');
    for (const field of await dialog.getByLabel('Duration in frames').all()) {
      await field.fill('50');
      await field.press('Tab');
    }
    await shot.getByRole('button',{name:'Move earlier'}).click();
    const before=await inspect();
    assert.equal(before.shots[0].id,'shot-2');
    assert.equal(before.durationFrames,300);
    const thumbnails=()=>dialog.locator('canvas').evaluateAll(canvases=>canvases.map(canvas=>canvas.toDataURL()));
    const previewsBefore=await thumbnails();
    await shot.getByRole('button',{name:'Try another treatment'}).click();
    const after=await inspect();
    assert.notDeepEqual(after.shots[0],before.shots[0]);
    assert.deepEqual(after.shots.slice(1),before.shots.slice(1));
    const previewsAfter=await thumbnails();
    assert.notEqual(previewsBefore[0],previewsAfter[0]);
    assert.deepEqual(previewsBefore.slice(1),previewsAfter.slice(1));
    for (const [state,preview] of [['before',previewsBefore[0]],['after',previewsAfter[0]]]) {
      await fs.writeFile(path.join(output,'regeneration-'+state+'.png'),Buffer.from(preview.split(',')[1],'base64'));
    }
    await dialog.locator('summary').click();
    await download(page,'#cs-storyboard button:text-is("Download recipe")','ui-export.visualrecipe.json');
    const recipe=JSON.parse(await fs.readFile(path.join(output,'ui-export.visualrecipe.json')));
    const json=dialog.getByLabel('Recipe JSON');
    await json.fill('{"constructor":{"prototype":{"polluted":true}}}');
    await dialog.getByRole('button',{name:'Validate and stage JSON'}).click();
    await dialog.getByRole('status').filter({hasText:'UNSAFE_KEY'}).waitFor();
    assert.equal(await page.evaluate(()=>app.project.visualRecipe),undefined);
    recipe.shots[0].payload.styleId='editorial';
    await json.fill(JSON.stringify(recipe));
    await dialog.getByRole('button',{name:'Validate and stage JSON'}).click();
    await dialog.getByRole('button',{name:'Replace timeline with storyboard'}).click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>app.project.shots[0].customData.gallery.direction),'editorial');
    await page.locator('#cs-btn-play-pause').click();
    await page.waitForFunction(()=>app.currentFrame >= app.totalFrames - 2,{},{timeout:20000});
    await page.locator('#cs-btn-play-pause').click();
    observations.playedCompleteTimeline=true;
    const cancelled=await page.evaluate(async()=>{
      const engine=app.renderAdapter;
      const rendering=engine.render(app.project,{width:640,height:360,fps:30,durationSeconds:10},()=>engine.cancel());
      const result=await rendering;
      return {aborted:result.aborted,busy:engine.isRendering,blob:Boolean(result.blob)};
    });
    assert.deepEqual(cancelled,{aborted:true,busy:false,blob:false});
    observations.cancellationViaAdapter=cancelled;
    await memory('after-cancel');
    const sampler=setInterval(()=>void memory('rendering').catch(()=>{}),250);
    try {
      for (let i=0;i<2;i++) observations.exports.push(await download(page,'#cs-btn-export-video','repeat-'+(i+1)+'.webm'));
    } finally {
      clearInterval(sampler);
    }
    await memory('after-repeat-export');
    observations.archiveSaveMs=await download(page,'#cs-btn-save-project','audit-ui.acstudio');
    const fresh=await browser.newContext({acceptDownloads:true});
    const reopened=await fresh.newPage();
    await reopened.goto(origin+'/creative-studio/');
    await reopened.waitForFunction(()=>window.app?.initialized);
    await fresh.setOffline(true);
    const openStarted=performance.now();
    await reopened.locator('#cs-file-input').setInputFiles(path.join(output,'audit-ui.acstudio'));
    await reopened.waitForFunction(()=>app.lastOpenedUnpack && app.project.visualRecipe);
    observations.archiveReopenMs=performance.now()-openStarted;
    await reopened.locator('#cs-shot-headline').fill('Offline native change');
    await reopened.locator('#cs-shot-headline').press('Tab');
    assert.equal(await reopened.evaluate(()=>app.project.shots[app.activeShotIndex].headline),'Offline native change');
    observations.offlineExportMs=await download(reopened,'#cs-btn-export-video','offline-edit.webm');
    await fresh.close();
    assert.deepEqual(observations.errors,[]);
  } finally {
    await fs.writeFile(path.join(output,'ui-resource-audit.json'),JSON.stringify(observations,null,2)+'\n');
    await browser.close();
  }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });
