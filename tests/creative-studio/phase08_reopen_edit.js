const fs=require('node:fs/promises');const path=require('node:path');const crypto=require('node:crypto');const {chromium}=require('playwright-core');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';const root=path.resolve(process.env.PHASE08_ROOT||'reports/creative-studio/visual-quality/phase-08');const archive=path.join(root,'production/solar-16x9.acstudio');const out=path.join(root,'reopen');
const sha=async file=>crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
(async()=>{await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/creative-studio/');await page.waitForFunction(()=>studioApp?.initialized);await context.setOffline(true);await page.locator('#cs-file-input').setInputFiles(archive);await page.waitForFunction(()=>app.lastOpenedUnpack&&app.project.shots.length===6);const before=await page.evaluate(()=>app.project.shots.map(shot=>JSON.stringify(shot.customData.gallery)));
  await page.locator('#cs-shot-select').selectOption('2');
  const editor=page.locator('#cs-shot-gallery-editor');
  await editor.locator(':scope > summary').click();
  if (JSON.parse(before[2]).sceneActions) {
    await editor.getByText('Scene actions',{exact:true}).click();
    const field=editor.locator('[data-scene-actions]');
    const scene=JSON.parse(await field.inputValue());
    scene.objects.find(item=>item.id==='dc-label').label='DC output to a load →';
    await field.fill(JSON.stringify(scene));
    await editor.locator('[data-apply-scene-actions]').click();
    await editor.getByText('Scene actions applied.',{exact:true}).waitFor();
  } else {
    await editor.getByText('Animated diagram',{exact:true}).first().click();
    await editor.locator('[data-phase08-diagram] .cs-phase08-rows input').first().fill('Cell A — edited after reopen');
  }
  const after=await page.evaluate(()=>app.project.shots.map(shot=>JSON.stringify(shot.customData.gallery)));if(before[2]===after[2])throw new Error('Scene 3 did not change');for(const index of [0,1,3,4,5])if(before[index]!==after[index])throw new Error('Unexpected scene mutation '+index);
  const pendingProject=page.waitForEvent('download');await page.locator('#cs-btn-save-project').click();const edited=path.join(out,'solar-scene3-edited.acstudio');await (await pendingProject).saveAs(edited);const pendingFilm=page.waitForEvent('download',{timeout:180000});await page.locator('#cs-btn-export-video').click();const film=path.join(out,'solar-scene3-edited.webm');await (await pendingFilm).saveAs(film);await context.setOffline(false);await browser.close();const result={offline:true,errors,sourceArchive:{path:archive,sha256:await sha(archive)},editedArchive:{path:edited,sha256:await sha(edited)},editedFilm:{path:film,sha256:await sha(film)},changedScene:3,unchangedScenes:[1,2,4,5,6]};await fs.writeFile(path.join(out,'result.json'),JSON.stringify(result,null,2));if(errors.length)throw new Error(errors.join('\n'));console.log('Phase 08 offline reopen/edit/re-export complete');})().catch(error=>{console.error(error);process.exitCode=1;});
