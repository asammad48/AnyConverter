const fs = require('node:fs/promises');
const pw = require('playwright-core');
const out = (process.env.PHASE07_OUTPUT || '/tmp/phase07-targeted') + '/';
async function run(engine) {
  const result = { engine, errors: [], dialogs: [] };
  let browser;
  try {
    browser = await pw[engine].launch(engine === 'chromium' ? {executablePath:'/usr/bin/chromium',args:['--no-sandbox']} : engine === "webkit" ? { executablePath:process.env.PHASE07_WEBKIT, timeout:20000 } : { timeout:20000 });
    result.version = browser.version();
    const page = await browser.newPage({ viewport: {width:1440,height:960}, acceptDownloads:true });
    page.on('pageerror', error => result.errors.push(error.message));
    page.on('dialog', async dialog => { result.dialogs.push(dialog.message()); await dialog.dismiss(); });
    await page.goto((process.env.PHASE07_ORIGIN || 'http://localhost:3000') + '/creative-studio/');
    await page.waitForFunction(() => window.studioApp?.initialized);
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator('[data-intent=feature]').click();
    const scope = page.locator('#cs-shot-gallery-editor');
    const source=process.env.PHASE07_FOOTAGE || '/tmp/phase07-media/footage.webm';
    await scope.locator('[data-slot]').first().setInputFiles(source);
    await scope.getByText('footage.webm', {exact:false}).waitFor({timeout:12000});
    await scope.getByText('Media treatment', {exact:true}).click();
    await scope.getByLabel('Device frame').selectOption('phone');
    result.authoring = true;
    await scope.getByLabel('I own publishing rights to this media',{exact:true}).check();
    await scope.getByLabel('I reviewed the source license and restrictions',{exact:true}).check();
    const saving=page.waitForEvent('download');
    await page.locator('#cs-btn-save-project').click();
    const archive=out+engine+'.acstudio';
    await (await saving).saveAs(archive);
    await page.locator('#cs-file-input').setInputFiles(archive);
    await page.waitForFunction(() => app.lastOpenedUnpack && document.querySelector('#cs-shot-gallery-editor [data-slot]'));
    const treatment = await page.evaluate(() => {
      const node=app.project.shots[0].customData.gallery.children.find(n=>n.assetId);
      return { loaded:StudioShotComposition.hasImage(node), treatment:node.treatment, fps:app.fps };
    });
    result.recovered = treatment;
    await page.locator('#cs-timeline-scrubber').evaluate(el => {
      el.value = '61';
      el.dispatchEvent(new Event('input', {bubbles:true}));
    });
    await page.waitForFunction(() => app.currentFrame === 61 && !app.pendingMediaPreview);
    result.capabilities = await page.evaluate(() => ({
      videoEncoder: typeof VideoEncoder, mediaRecorder: typeof MediaRecorder, audioEncoder: typeof AudioEncoder
    }));
    const outcome = Promise.race([
      page.waitForEvent('download', {timeout:110000}),
      page.waitForEvent('dialog', {timeout:110000}).then(() => null)
    ]);
    await page.locator('#cs-btn-export-video').click();
    const file = await outcome;
    if (file) {
      result.exportFile = engine + '-' + file.suggestedFilename();
      await file.saveAs(out + result.exportFile);
      result.render = await page.evaluate(() => {
        const { success, mimeType, frameAccurate } = app.lastExportResult;
        return { success, mimeType, frameAccurate };
      });
    } else result.render = { success: false, message: result.dialogs.at(-1) || 'No native export' };
  } catch(error) {
    result.failure = error.message.slice(0,1800);
  } finally {
    await browser?.close();
  }
  await fs.writeFile(out+engine+'.json', JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
  if (!result.render?.success) process.exitCode=1;
}
Promise.all((process.env.PHASE07_ENGINES || "chromium,firefox,webkit").split(",").map(run)).catch(error => { console.error(error); process.exitCode=1; });
