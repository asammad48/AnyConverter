const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');

const locales = {
  en:{ route:'/creative-studio/', saved:'Editor saved for offline use.' },
  es:{ route:'/es/creative-studio/', saved:'Editor disponible sin conexión.' },
  da:{ route:'/da/creative-studio/', saved:'Editoren er gemt til offlinebrug.' }
};

async function restart(locale, archive) {
  const { route, saved } = locales[locale];
  const profile = await fs.mkdtemp(path.join(os.tmpdir(),'studio-offline-'));
  const options = { executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', args:['--no-sandbox'],acceptDownloads:true };
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, options);
    const page = await context.newPage();
    const url = (process.env.PHASE07_ORIGIN || 'http://localhost:3000') + route;
    await page.goto(url);
    await page.waitForFunction(()=>window.app?.initialized);
    await page.locator('[data-studio-offline]').click();
    await page.getByText(saved,{exact:false}).waitFor();
    await context.close();
    context = await chromium.launchPersistentContext(profile, {...options,offline:true});
    const reopened = await context.newPage();
    await reopened.goto(url);
    await reopened.waitForFunction(()=>window.app?.initialized);
    assert(await reopened.evaluate(()=>!!navigator.serviceWorker.controller));
    assert.equal(await reopened.locator('html').getAttribute('lang'),locale);
    assert.equal(await reopened.evaluate(()=>navigator.onLine),false);
    await reopened.locator('#cs-file-input').setInputFiles(archive);
    await reopened.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.length===5);
    assert(await reopened.evaluate(()=>StudioShotComposition.mediaNodes(app.project).some(node=>
      node.assetId && StudioShotComposition.hasImage(node))));
    console.log(`${locale}: cached editor recovered the embedded provider asset while offline.`);
    const pending = reopened.waitForEvent('download', {timeout:90000});
    const exported = Promise.race([pending, reopened.waitForEvent('dialog',{timeout:90000}).then(async dialog => {
      const message = dialog.message();
      await dialog.dismiss();
      throw new Error(`Offline export dialog for ${locale}: ${message}`);
    })]);
    const [video] = await Promise.all([exported,reopened.locator('#cs-btn-export-video').click()]);
    if (process.env.PHASE07_OUTPUT) {
      const filename = locale === 'en' ? 'offline-restart.webm' : `offline-restart-${locale}.webm`;
      await video.saveAs(path.join(process.env.PHASE07_OUTPUT,filename));
    }
    assert.equal(await video.failure(),null);
    console.log(`${locale}: cold offline editor restart, portable provider asset recovery and export passed.`);
  } finally {
    await context?.close();
    await fs.rm(profile,{recursive:true,force:true});
  }
}

async function main() {
  const archive = path.resolve(process.argv[2] ||
    'reports/creative-studio/visual-quality/phase-07/targeted-review/exports/selected-icon.acstudio');
  const requested = process.env.PHASE07_OFFLINE_LOCALES?.split(',') || Object.keys(locales);
  for (const locale of requested) {
    assert.ok(locales[locale], `Unknown locale: ${locale}`);
    await restart(locale,archive);
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
