const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');

async function main() {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(),'studio-offline-'));
  const options = { executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', args:['--no-sandbox'],acceptDownloads:true };
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, options);
    const page = await context.newPage();
    const url = (process.env.PHASE07_ORIGIN || 'http://localhost:3000') + '/creative-studio/';
    await page.goto(url);
    await page.waitForFunction(()=>window.app?.initialized);
    await page.locator('[data-studio-offline]').click();
    await page.getByText('Editor saved for offline use.',{exact:false}).waitFor();
    await context.close();
    context = await chromium.launchPersistentContext(profile, {...options,offline:true});
    const reopened = await context.newPage();
    await reopened.goto(url);
    await reopened.waitForFunction(()=>window.app?.initialized);
    assert(await reopened.evaluate(()=>!!navigator.serviceWorker.controller));
    const archive = path.resolve(process.argv[2] || 'reports/creative-studio/visual-quality/phase-07/final-review/exports/selected-icon.acstudio');
    await reopened.locator('#cs-file-input').setInputFiles(archive);
    await reopened.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length===5);
    assert(await reopened.evaluate(()=>StudioShotComposition.mediaNodes(app.project).some(node=>
      node.assetId && StudioShotComposition.hasImage(node))));
    const pending = reopened.waitForEvent('download', {timeout:90000});
    await reopened.locator('#cs-btn-export-video').click();
    const video = await pending;
    if (process.env.PHASE07_OUTPUT) await video.saveAs(path.join(process.env.PHASE07_OUTPUT,'offline-restart.webm'));
    console.log('Offline route restart and portable provider asset recovery and export passed.');
  } finally {
    await context?.close();
    await fs.rm(profile,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
