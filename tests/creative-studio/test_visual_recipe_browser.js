'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const origin = process.env.PHASE09_ORIGIN || 'http://127.0.0.1:3000';
const output = process.env.PHASE09_OUTPUT;
const brief = {
  topic:'AnyConverter Creative Studio',purpose:'Build videos from an editable storyboard',audience:'Independent video creators',
  facts:'Describe the video you want to make\nReview the suggested shot sequence\nAdjust the visual treatment\nExport a playable film\nKeep the editable project for later'
};

async function download(page,button,file) {
  const pending = page.waitForEvent('download',{timeout:180000});
  await page.locator(button).click();
  const artifact = await pending;
  assert.equal(await artifact.failure(),null);
  await artifact.saveAs(path.join(output,file));
  return path.join(output,file);
}

async function generate(page,values = brief,intent = 'launch') {
  await page.locator('#cs-storyboard-open').click();
  for (const [key,value] of Object.entries(values)) await page.locator(`#cs-storyboard [name="${key}"]`).fill(value);
  await page.locator('#cs-storyboard [name="intent"]').selectOption(intent);
  await page.locator('#cs-storyboard button[type=submit]').click();
  await page.locator('#cs-storyboard .cs-storyboard-shot').first().waitFor();
  assert.equal(await page.locator('#cs-storyboard .cs-storyboard-shot').count(),6);
}

async function demonstrate(page) {
  const dialog=page.locator('#cs-storyboard');
  const demonstrations = [
    ['education','Solar cells','Explain charge separation','Sunlight reaches a solar cell\nThe junction separates charge carriers\nA circuit carries direct current'],
    ['business','Operating accounts','Explain an illustrative quarter','Revenue: 20\nExpenses: 12\nProfit: 8'],
    ['technology','Local network','Show the devices and links','Router -> Switch\nSwitch -> Laptop\nThe router connects the local network'],
    ['operations','Warehouse delivery','Explain the route to dispatch','Receive -> Inspect\nInspect -> Pack\nPack -> Dispatch'],
    ['history','Release history','Summarize notable events','January: research began\nMarch: prototype shipped\nJune: field testing ended']
  ];
  const filter = (process.env.PHASE09_DEMONSTRATIONS || '').split(',').filter(Boolean);
  for (const [intent,topic,purpose,facts] of demonstrations) {
    if (filter.length && !filter.includes(intent)) continue;
    await generate(page,{topic,purpose,audience:'General audience',facts},intent);
    const value=await page.evaluate(()=>app.storyboardEditor.recipe);
    await fs.writeFile(path.join(output,'recipes',intent+'.visualrecipe.json'),JSON.stringify(value,null,2));
    if (intent==='education' || intent==='business') {
      await dialog.getByRole('button',{name:'Replace timeline with storyboard'}).click();
      await dialog.waitFor({state:'hidden'});
      if (filter.length) {
        for (const frame of [140,365,590,815,1040,1265]) {
          const png=await page.evaluate(frame=>{
            app.seekFrame(frame);
            return document.querySelector('#cs-canvas').toDataURL('image/png').split(',')[1];
          },frame);
          await fs.writeFile(path.join(output,'frames',intent+'-f'+frame+'-preview.png'),Buffer.from(png,'base64'));
        }
      }
      await download(page,'#cs-btn-save-project','projects/'+intent+'.acstudio');
      await download(page,'#cs-btn-export-video','media/'+intent+'.webm');
      console.log(intent+' exported');
    } else {
      await dialog.getByRole('button',{name:'Close'}).click();
    }
  }
}

async function run() {
  assert.ok(output);
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  const errors = [];
  const rows = [];
  const recordings = process.env.PHASE09_RECORD_VIDEO
    ? { recordVideo:{dir:path.join(output,'walkthrough'),size:{width:1440,height:1000}} }
    : {};
  try {
    const primary = await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true,...recordings});
    const page = await primary.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    const navigationStart = performance.now();
    await page.goto(origin+'/creative-studio/');
    await page.waitForFunction(()=>window.app?.initialized);
    const initializationMs = performance.now()-navigationStart;
    if (process.env.PHASE09_DEMONSTRATIONS) {
      await demonstrate(page);
      assert.deepEqual(errors,[]);
      return;
    }
    const begin = performance.now();
    await generate(page);
    const generationAndThumbnailsMs = performance.now()-begin;
    assert.equal(await page.locator('#cs-storyboard canvas').count(),6);
    const dialog = page.locator('#cs-storyboard');
    await dialog.screenshot({path:path.join(output,'logs','storyboard-editor.png')});
    const initial = await page.evaluate(()=>app.storyboardEditor.recipe);
    await fs.writeFile(path.join(output,'recipes','generated.visualrecipe.json'),JSON.stringify(initial,null,2));
    const shot = dialog.locator('.cs-storyboard-shot').nth(2);
    await shot.getByLabel('Headline').fill('Review each scene before exporting');
    await shot.getByLabel('Headline').press('Tab');
    await shot.getByRole('button',{name:'Try another treatment'}).click();
    const regenerated = await page.evaluate(()=>app.storyboardEditor.recipe);
    assert.deepEqual(regenerated.shots.filter((_,i)=>i!==2),initial.shots.filter((_,i)=>i!==2));
    await dialog.locator('details summary').click();
    const exportPath = await download(page,'#cs-storyboard button:text-is("Download recipe")','recipes/exported.visualrecipe.json');
    const exported = JSON.parse(await fs.readFile(exportPath,'utf8'));
    const json = dialog.getByLabel('Recipe JSON');
    await json.fill('{"schemaVersion":15}');
    await dialog.getByRole('button',{name:'Validate and stage JSON'}).click();
    assert.match(await dialog.getByRole('status').textContent(),/REQUIRED_FIELD/);
    assert.equal(await page.evaluate(()=>app.project.visualRecipe),undefined);
    exported.shots[0].payload.styleId='editorial';
    await fs.writeFile(path.join(output,'recipes','hand-edited.visualrecipe.json'),JSON.stringify(exported,null,2));
    for (const [aspect,stem] of [['16:9','landscape'],['9:16','portrait'],['1:1','square']]) {
      if (aspect!=='16:9') {
        await page.locator('#cs-storyboard-open').click();
        if (!await dialog.locator('details').evaluate(el=>el.open)) await dialog.locator('details summary').click();
      }
      const recipe={...exported,aspect};
      await json.fill(JSON.stringify(recipe));
      await dialog.getByRole('button',{name:'Validate and stage JSON'}).click();
      await dialog.getByRole('button',{name:'Replace timeline with storyboard'}).click();
      await dialog.waitFor({state:'hidden'});
      assert.equal(await page.evaluate(()=>app.totalFrames),1350);
      assert.equal(await page.evaluate(()=>app.project.shots[0].customData.gallery.direction),'editorial');
      const project = await page.evaluate(()=>app.project);
      await fs.writeFile(path.join(output,'projects',stem+'.json'),JSON.stringify(project,null,2));
      await download(page,'#cs-btn-save-project','projects/'+stem+'.acstudio');
      for (const frame of [140,365,590,815,1040,1265]) {
        const png = await page.evaluate(frame=>{
          app.seekFrame(frame);
          return document.querySelector('#cs-canvas').toDataURL('image/png').split(',')[1];
        },frame);
        await fs.writeFile(path.join(output,'frames',stem+'-f'+frame+'-preview.png'),Buffer.from(png,'base64'));
      }
      const start = performance.now();
      await download(page,'#cs-btn-export-video','media/'+stem+'.webm');
      rows.push({aspect,frames:1350,exportMs:performance.now()-start});
      console.log(stem+' exported');
    }
    const fresh = await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true,...recordings});
    const reopened = await fresh.newPage();
    reopened.on('pageerror',error=>errors.push(error.message));
    await reopened.goto(origin+'/creative-studio/');
    await reopened.waitForFunction(()=>window.app?.initialized);
    await fresh.setOffline(true);
    await reopened.locator('#cs-file-input').setInputFiles(path.join(output,'projects','landscape.acstudio'));
    await reopened.waitForFunction(()=>app.lastOpenedUnpack && app.project.visualRecipe?.original?.shots.length===6);
    const ids = await reopened.evaluate(()=>app.project.shots.map(shot=>shot.id));
    assert.deepEqual(ids,initial.shots.map(shot=>shot.id));
    await reopened.evaluate(()=>{app.selectShot(1);app.updateActiveShot('headline','A new edit after reopening');});
    await download(reopened,'#cs-btn-save-project','projects/landscape-edited.acstudio');
    await download(reopened,'#cs-btn-export-video','media/landscape-edited.webm');
    await reopened.locator('#cs-file-input').setInputFiles(path.join(output,'projects','landscape-edited.acstudio'));
    await reopened.waitForFunction(()=>app.project.shots[1].headline==='A new edit after reopening');
    await fresh.close();

    await demonstrate(page);
    await primary.close();
    if (recordings.recordVideo) {
      for (const [recordedPage,name] of [[page,'01-brief-through-export'],[reopened,'02-offline-reopen-edit-reexport']]) {
        const video = recordedPage.video();
        await fs.rename(await video.path(),path.join(output,'walkthrough',name+'.webm'));
      }
    }
    assert.deepEqual(errors,[]);
    await fs.writeFile(path.join(output,'logs','chromium-journey.json'),JSON.stringify({
      browser:browser.version(),initializationMs,generationAndThumbnailsMs,rows,offlineReopen:true,editedReexport:true,errors
    },null,2));
  } finally {
    await browser.close();
  }
}

run().catch(error=>{console.error(error);process.exitCode=1;});
