'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const playwright=require('playwright-core');
const [root,out,wav]=process.argv.slice(2);
const origin=process.env.PHASE09_ORIGIN || 'http://127.0.0.1:3031';
const frames=[140,365,590,815,1040,1265];

async function run(engine) {
  const launch=engine==='chromium'?{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}:
    engine==='firefox'?{env:{...process.env,MOZ_DISABLE_CONTENT_SANDBOX:'1'},firefoxUserPrefs:{'security.sandbox.content.level':0}}:
    {executablePath:process.env.PHASE08_WEBKIT_PATH};
  const browser=await playwright[engine].launch(launch);
  const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:980}});
  const page=await context.newPage();
  const report={engine,version:browser.version(),pageErrors:[],consoleErrors:[]};
  page.on('pageerror',e=>report.pageErrors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text());});
  async function initialize(target) {
    await target.goto(origin+'/creative-studio/');
    await target.waitForFunction(()=>window.app?.initialized);
  }
  async function download(target,selector,file) {
    const pending=target.waitForEvent('download',{timeout:180000});
    await target.locator(selector).click();
    const item=await pending;
    assert.equal(await item.failure(),null);
    await item.saveAs(path.join(out,file));
  }
  async function openStoryboard() {
    await page.locator('#cs-storyboard-open').click();
    if (!await page.locator('#cs-storyboard details').evaluate(el=>el.open)) await page.locator('#cs-storyboard details summary').click();
  }
  async function stage(recipe) {
    await page.getByLabel('Recipe JSON').fill(JSON.stringify(recipe));
    await page.getByRole('button',{name:'Validate and stage JSON'}).click();
    const actual=await page.evaluate(()=>app.storyboardEditor.recipe);
    assert.deepEqual(actual,recipe);
  }
  async function apply() {
    await page.getByRole('button',{name:'Replace timeline with storyboard'}).click();
    await page.locator('#cs-storyboard').waitFor({state:'hidden'});
  }
  async function capture(stem) {
    for (const frame of frames) {
      const data=await page.evaluate(frame=>{
        app.seekFrame(frame);
        return document.querySelector('#cs-canvas').toDataURL().split(',')[1];
      },frame);
      await fs.writeFile(path.join(out,`${stem}-f${frame}-preview.png`),Buffer.from(data,'base64'));
    }
  }
  try {
    await initialize(page);
    report.capabilities=await page.evaluate(()=>app.renderAdapter.checkCapabilities());
    const recipe=JSON.parse(await fs.readFile(path.join(root,'recipes/hand-edited.visualrecipe.json')));
    if (engine!=='chromium') {
      recipe.shots.forEach(shot=>{shot.durationFrames=30;});
      recipe.durationFrames=180;
      await openStoryboard();
      await stage(recipe);
      await apply();
      const archive=engine+'.acstudio';
      await download(page,'#cs-btn-save-project',archive);
      const reopened=await context.newPage();
      await initialize(reopened);
      await context.setOffline(true);
      await reopened.locator('#cs-file-input').setInputFiles(path.join(out,archive));
      await reopened.waitForFunction(()=>app.lastOpenedUnpack && app.project.visualRecipe);
      const preview=await reopened.evaluate(()=>{
        app.seekFrame(90);
        return document.querySelector('#cs-canvas').toDataURL().split(',')[1];
      });
      await fs.writeFile(path.join(out,engine+'-f90-preview.png'),Buffer.from(preview,'base64'));
      const result=await reopened.evaluate(async()=>{
        const res=await app.exportVideo({silent:true});
        return {success:res?.success,engine:res?.engine,error:res?.error,type:res?.mimeType,frames:res?.totalFrames};
      });
      report.reopened=true;
      report.export=result;
      if (result.success) {
        const pending=reopened.waitForEvent('download',{timeout:180000});
        await reopened.locator('#cs-btn-export-video').click();
        const artifact=await pending;
        assert.equal(await artifact.failure(),null);
        await artifact.saveAs(path.join(out,engine+(result.type.includes('mp4')?'.mp4':'.webm')));
      } else assert.ok(result.error);
      if (process.env.PHASE09_AUTHORED_CROSS_BROWSER && reopened) {
        await reopened.locator('#cs-file-input').setInputFiles(path.join(out,'landscape-audible.acstudio'));
        await reopened.waitForFunction(()=>app.project.audioClips[0]?.pcmData?.length===2160000);
        await reopened.waitForFunction(()=>!app.exportInProgress && !app.renderAdapter.isRendering);
        report.authoredAudio=await reopened.evaluate(async()=>{
          const outcome=await app.exportVideo({silent:true,durationSeconds:2});
          return {success:outcome?.success,error:outcome?.error,engine:outcome?.engine,busy:outcome?.busy,aborted:outcome?.aborted};
        });
        if (!report.authoredAudio.success) assert.match(report.authoredAudio.error,/cannot export the project’s audio/);
      }
      return;
    }

    await openStoryboard();
    await stage(recipe);
    await apply();
    await capture('regeneration-original');
    let downloads=0;
    page.on('download',()=>{downloads++;});
    await page.locator('#cs-btn-export-video').click();
    await page.waitForFunction(()=>app.renderAdapter.isRendering);
    await page.getByRole('button',{name:'Cancel export',exact:true}).press('Enter');
    await page.waitForFunction(()=>!app.exportInProgress && !app.renderAdapter.isRendering);
    assert.equal(downloads,0);
    assert.ok(await page.getByRole('button',{name:'Cancel export',exact:true}).isHidden());
    report.cancelled=true;
    await download(page,'#cs-btn-export-video','regeneration-original.webm');
    const priorUrl=await page.evaluate(()=>app.lastExportResult.videoUrl);

    await openStoryboard();
    const applyButton=page.locator('[data-shot="shot-5"]').getByRole('button',{name:'Try another treatment'});
    await applyButton.click();
    const regenerated=await page.evaluate(()=>app.storyboardEditor.recipe);
    assert.deepEqual(regenerated.shots.filter(s=>s.id!=='shot-5'),recipe.shots.filter(s=>s.id!=='shot-5'));
    assert.notDeepEqual(regenerated.shots[4],recipe.shots[4]);
    const recalc=await page.evaluate(value=>{
      const changed=structuredClone(value);
      changed.shots[0].durationFrames+=15;
      changed.durationFrames+=15;
      return StudioVisualRecipe.compile(changed).project.shots.map(s=>s.startFrame);
    },regenerated);
    assert.deepEqual(recalc,[0,240,465,690,915,1140]);
    report.durationBoundaryCheck=recalc;
    await page.getByLabel('I own the rights to the selected audio').check();
    await page.getByLabel('Local 48 kHz PCM WAV').setInputFiles(wav);
    await page.getByRole('status').filter({hasText:'Use this local audio ID'}).waitFor();
    const id='sha256:'+createHash('sha256').update(await fs.readFile(wav)).digest('hex');
    regenerated.audio={version:1,clips:[{id:'storyboard-cues',assetId:id,startSample:0,trimSample:0,
      durationSamples:2160000,volume:.72,fadeInSamples:480,fadeOutSamples:480}]};
    await stage(regenerated);
    await download(page,'#cs-storyboard button:text-is("Download recipe")','landscape-audible.visualrecipe.json');
    await apply();
    const roundTrip=await page.evaluate(()=>StudioVisualRecipe.fromProject(app.project).audio);
    assert.deepEqual(roundTrip,regenerated.audio);
    await capture('landscape-audible');
    await download(page,'#cs-btn-save-project','landscape-audible.acstudio');
    await download(page,'#cs-btn-export-video','landscape-audible.webm');
    assert.equal(await page.evaluate(async url=>fetch(url).then(()=>true,()=>false),priorUrl),false);
    report.replacedUrlRevoked=true;
    const reopened=await context.newPage();
    await initialize(reopened);
    await context.setOffline(true);
    await reopened.locator('#cs-file-input').setInputFiles(path.join(out,'landscape-audible.acstudio'));
    await reopened.waitForFunction(()=>app.lastOpenedUnpack && app.project.audioClips[0]?.pcmData?.length===2160000);
    assert.deepEqual(await reopened.evaluate(()=>StudioVisualRecipe.fromProject(app.project).audio),regenerated.audio);
    await download(reopened,'#cs-btn-export-video','landscape-offline.webm');
    report.offlineAudio=true;
    await context.setOffline(false);
    await reopened.close();
    for (const [aspect,stem] of [['9:16','portrait'],['1:1','square']]) {
      const variant={...recipe,aspect};
      await openStoryboard();
      await stage(variant);
      await download(page,'#cs-storyboard button:text-is("Download recipe")',stem+'.visualrecipe.json');
      await apply();
      await capture(stem);
      await download(page,'#cs-btn-save-project',stem+'.acstudio');
      await download(page,'#cs-btn-export-video',stem+'.webm');
    }
    assert.deepEqual(report.pageErrors,[]);
  } catch (error) {
    report.failure=error.message;
    throw error;
  } finally {
    await fs.writeFile(path.join(out,engine+'.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
}
(async()=>{
  for(const engine of (process.env.PHASE09_ENGINES || 'chromium,firefox,webkit').split(',')) {
    await run(engine).catch(error=>{console.error(engine,error);process.exitCode=1;});
  }
})();
