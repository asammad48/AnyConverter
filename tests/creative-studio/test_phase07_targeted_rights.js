const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:960}});
    const origin=process.env.PHASE07_ORIGIN || 'http://localhost:3000';
    const go=async route=>{
      await page.goto(origin+route);
      await page.waitForFunction(()=>app?.initialized);
    };
    await go('/creative-studio/');
    const exportResult=()=>page.evaluate(()=>app.exportVideo({requirePublishable:true,silent:true}));
    for (const archive of ['optional-media-missing','product-explainer']) {
      await go("/creative-studio/");
      await page.locator('#cs-file-input').setInputFiles('reports/creative-studio/visual-quality/phase-06/evidence/'+archive+'.acstudio');
      await page.waitForFunction(()=>app.lastOpenedUnpack && app.project.shots.some(shot=>shot.customData?.gallery));
      const result=await exportResult();
      assert.equal(result.blocked,true);
      assert.match(result.error,archive.includes('missing')?/Required media/:/asset rights/);
    }
    await go('/creative-studio/');
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator('[data-intent=feature]').click();
    const panel=page.locator('#cs-shot-gallery-editor');
    await panel.getByText('Media treatment',{exact:true}).click();
    const fit=panel.getByLabel('Fit',{exact:true});
    assert(await fit.isDisabled());
    const input=panel.locator('[data-slot]').first();
    await input.setInputFiles({name:'license-test.svg',mimeType:'image/svg+xml',
      buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#46a885"/></svg>')});
    await panel.getByText('license-test.svg',{exact:false}).waitFor();
    assert(await fit.isEnabled());
    assert(await panel.getByLabel('Parallax',{exact:true}).isDisabled());
    await fit.selectOption('cover');
    assert(await panel.getByLabel('Parallax',{exact:true}).isEnabled());
    const fill=async (label,value)=>{
      const control=panel.getByLabel(label,{exact:true});
      await control.fill(value);
      await control.blur();
    };
    await fill('License identifier','arbitrary notes');
    assert.equal((await exportResult()).blocked,true);
    await panel.getByLabel('I own publishing rights to this media',{exact:true}).check();
    await panel.getByLabel('I reviewed the source license and restrictions',{exact:true}).check();
    await fill('Attribution','Updated credit');
    await page.waitForFunction(async()=> (await StudioAssetRegistry.records()).some(record=>record.rights?.attribution==='Updated credit' &&
      StudioAssetRegistry.rightsStatus(record.rights)==='recorded'));
    assert.deepEqual(await page.evaluate(()=>[StudioAssetRegistry.rightsStatus({licenseId:'MIT',confirmed:true}),
      StudioAssetRegistry.rightsStatus({licenseId:'CC-BY-SA-4.0',attribution:'Author'})]),['unresolved','confirmation']);
    await go('/creative-studio/');
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator('[data-intent=feature]').click();
    const newPanel=page.locator('#cs-shot-gallery-editor');
    async function tray(){
      await newPanel.getByRole('button',{name:'Assets',exact:true}).first().click();
      return page.getByRole('dialog',{name:'Assets'});
    }
    let dialog=await tray();
    await dialog.getByRole('button',{name:'My uploads',exact:true}).click();
    await dialog.getByRole('searchbox').fill('license-test');
    await dialog.getByRole('button',{name:'Insert',exact:true}).click();
    await assertField('Attribution','Updated credit');
    async function assertField(label,value){
      assert.equal(await newPanel.getByLabel(label,{exact:true}).inputValue(),value);
    }
    await newPanel.getByText('Media treatment',{exact:true}).click();
    const newFit=newPanel.getByLabel('Fit',{exact:true});
    dialog=await tray();
    await dialog.getByRole('button',{name:'Built-in',exact:true}).first().click();
    await dialog.getByRole('searchbox').fill('padlock');
    await dialog.getByRole('button',{name:'Insert',exact:true}).click();
    assert(await newFit.isDisabled());
    dialog=await tray();
    await dialog.getByRole('button',{name:'Typography only',exact:true}).click();
    assert(await newFit.isDisabled());
    for (const file of [process.env.PHASE07_RASTER,process.env.PHASE07_FOOTAGE,process.env.PHASE07_STATIC_MODEL].filter(Boolean)) {
      await newPanel.locator('[data-slot]').first().setInputFiles(file);
      await newPanel.getByText(file.split('/').pop(),{exact:false}).waitFor();
      assert(await newFit.isEnabled());
      await newFit.selectOption('cover');
      assert(await newPanel.getByLabel('Horizontal focal point',{exact:true}).isEnabled());
      if (file.endsWith('.png')) {
        await newPanel.getByText('Pose atlas',{exact:true}).click();
        await newPanel.getByRole('button',{name:'Use grid',exact:true}).click();
        assert(await newPanel.getByLabel('Horizontal focal point',{exact:true}).isDisabled());
      }
    }
    for(const [route,query] of [['/es/creative-studio/','contraseña'],['/da/creative-studio/','adgangskode']]){
      await go(route);
      const count=await page.evaluate(query=>StudioProceduralCatalog.suggest(query,document.documentElement.lang==='es'?1:2).length,query);
      assert(count>=3);
    }
    console.log('Legacy missing-media and rights guards, rights cache edits, treatment dependencies and localized semantic matches passed.');
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
