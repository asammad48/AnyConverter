const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium,firefox,webkit}=require('playwright-core');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';
const fixture=path.resolve('reports/creative-studio/visual-quality/phase-08/creative-production-correction/generalisation/financial.acstudio');
const cases=[
  ['chromium',chromium,{executablePath:'/usr/bin/chromium',args:['--no-sandbox']},'/creative-studio/','Chart data and source','Missing'],
  ['firefox',firefox,{env:{...process.env,MOZ_DISABLE_CONTENT_SANDBOX:'1'},firefoxUserPrefs:{'security.sandbox.content.level':0}},'/es/creative-studio/','Datos y fuente','Ausente'],
  ['webkit',webkit,process.env.PHASE08_WEBKIT_PATH?{executablePath:process.env.PHASE08_WEBKIT_PATH}:{},'/da/creative-studio/','Diagramdata og kilde','Mangler']
];
async function openDetails(page,selector){
  const details=page.locator(selector);
  if(await details.evaluate(element=>element.open)) return;
  await details.locator(':scope > summary').focus();
  await page.keyboard.press('Enter');
  assert.ok(await details.evaluate(element=>element.open));
}
(async()=>{
  const results=[];
  for (const [engine,launcher,options,route,summary,missing] of cases) {
    const browser=await launcher.launch(options);
    try {
      const page=await browser.newPage({viewport:{width:1400,height:950}});
      await page.goto(origin+route);
      await page.waitForFunction(()=>app?.initialized);
      await page.locator('#cs-file-input').setInputFiles(fixture);
      await page.waitForFunction(()=>app.lastOpenedUnpack&&app.project.shots[0].customData.gallery.chart);
      await openDetails(page,'#cs-shot-gallery-editor');
      await openDetails(page,'[data-phase08-chart]');
      const control=page.locator('[data-phase08-chart] details summary',{hasText:summary});
      assert.equal(await control.count(),1);
      await control.focus();
      await page.keyboard.press('Enter');
      const table=page.locator('[data-phase08-chart]').getByRole('table');
      assert.ok(await table.isVisible());
      assert.equal(await table.getByRole('columnheader').count(),7);
      assert.equal(await table.getByRole('rowheader').count(),4);
      assert.equal(await table.getByRole('cell',{name:missing,exact:true}).count(),1);
      const text=await control.locator('..').textContent();
      assert.match(text,/USD thousands/);
      assert.match(text,/Synthetic example/);
      const title=page.locator('[data-phase08-chart] input').first();
      await title.focus();
      await page.keyboard.press('End');
      await page.keyboard.type(' 2026');
      assert.match(await page.evaluate(()=>app.project.shots[0].customData.gallery.chart.title),/2026$/);
      await page.keyboard.press('Tab');
      const nextType=await page.evaluate(()=>document.activeElement.tagName);
      assert.equal(nextType,'SELECT');
      results.push({engine,version:browser.version(),route,keyboardTitleEdit:true,nextType,tableHeaders:7,observationRows:4,missing});
    }finally{await browser.close();}
  }
  await fs.writeFile(process.argv[2],JSON.stringify(results,null,2)+'\n');
  console.log(results.length+' keyboard and semantic table workflows passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
