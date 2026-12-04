const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright-core');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';
const out=process.env.PHASE08_OUTPUT||path.resolve('reports/creative-studio/visual-quality/phase-08/creative-production-correction/production');
const scenes=require('./phase08-scientific-scenes');
const historicalDataset = {
  label: 'Ember via Our World in Data · 2026 vintage',
  url: 'https://ourworldindata.org/grapher/solar-energy-consumption',
  retrieved: '2026-12-02',
  license: 'Ember CC BY 4.0; World solar subset via OWID, 2026-06-30 vintage',
  rows: ['1053.99', '1333.12', '1664.14', '2142.65', '2778.64'].map((valueTWh, index) => ({
    year: 2021 + index, valueTWh
  }))
};

async function insert(page,intent){await page.locator('#cs-shot-gallery-open').click();await page.locator(`[data-intent=${intent}]`).click();}
async function editShot(page,scene,index){
  const editor=page.locator('#cs-shot-gallery-editor');
  await editor.locator('[data-field=title]').fill(scene.title);await editor.locator('[data-field=caption]').fill(scene.caption);
  await page.locator('#cs-shot-duration').fill(String(scene.duration));
  await page.locator('#cs-shot-duration').press('Tab');
  const summary = editor.getByText('Scene actions', { exact: true });
  if (!await summary.evaluate(element => element.parentElement.open)) await summary.click();
  await editor.locator('[data-scene-actions]').fill(JSON.stringify(scene.actions,null,2));
  await editor.locator('[data-apply-scene-actions]').click();
  await editor.getByText('Scene actions applied.',{exact:true}).waitFor();
}
async function save(page,name,selector){const pending=page.waitForEvent('download',{timeout:180000});await page.locator(selector).click();const file=await pending;const target=path.join(out,name);await file.saveAs(target);return target;}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const datasetPath = process.env.PHASE08_DATASET;
  const dataset = datasetPath ? JSON.parse(await fs.readFile(datasetPath, 'utf8')) : historicalDataset;
  const readings = dataset.rows.map(row => Number(row.valueTWh));
  const years = dataset.rows.map(row => row.year);
  if (years.length !== 5 || years.some((year, index) => year !== 2021 + index) ||
      readings.some(value => !Number.isFinite(value) || value < 0 || value > 3000)) {
    throw new Error('Expected five World solar readings for 2021–2025 within the chart axis range.');
  }
  const decimal = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const caption = `Documented annual generation rose from ${decimal.format(readings[0])} to ${decimal.format(readings.at(-1))} TWh, 2021–2025.`;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const trace = process.env.PHASE08_TRACE !== '0';
    const page=await browser.newPage({viewport:{width:1500,height:1000},acceptDownloads:true});const errors=[];page.on('pageerror',error=>errors.push(error.message));
    if (trace) await page.context().tracing.start({screenshots:true,snapshots:true});
    await page.goto(origin+'/creative-studio/');await page.waitForFunction(()=>window.studioApp?.initialized);await page.locator('#cs-project-title').fill('How Solar Panels Generate Electricity');
    for(let i=0;i<scenes.length;i++){await insert(page,i?'diagram':'process');await editShot(page,scenes[i],i);}
    await insert(page,'statistic');
    const editor=page.locator('#cs-shot-gallery-editor');await editor.locator('[data-field=title]').fill('Global solar electricity generation');await editor.locator('[data-field=caption]').fill(caption);
    await editor.getByText('Animated chart',{exact:true}).first().click();await editor.getByRole('button',{name:'Animated chart',exact:true}).click();await editor.getByText('Animated chart',{exact:true}).first().click();
    await editor.getByLabel('Chart title').fill('World solar electricity generation');await editor.getByLabel('Categories (comma separated)').fill(years.join(', '));
    await editor.getByLabel('X-axis type').selectOption('numeric');
    await editor.getByLabel('Series name').fill('Solar electricity');
    await editor.getByLabel('Unit',{exact:true}).fill('TWh');await editor.getByLabel('Axis minimum').fill('0');await editor.getByLabel('Axis maximum').fill('3000');await editor.getByLabel('Values (comma separated; blank is missing)').fill(dataset.rows.map(row => row.valueTWh).join(', '));
    await editor.getByLabel('Data source').fill(dataset.label);await editor.getByLabel('Dataset classification').selectOption('documented');
    await editor.getByLabel('Source URL').fill(dataset.url);await editor.getByLabel('Retrieval date').fill(dataset.retrieved);await editor.getByLabel('License / usage basis').fill(dataset.license);
    await page.locator('#cs-shot-duration').fill('300');await page.locator('#cs-shot-duration').press('Tab');
    const audio=editor.getByLabel('Instrumental backing');if(!(await audio.isChecked()))await audio.check();
    const authored=await page.evaluate(()=>({frames:app.totalFrames,shots:app.project.shots.map(shot=>({id:shot.id,startFrame:shot.startFrame,durationFrames:shot.durationFrames,title:shot.headline,sceneActions:shot.customData.gallery.sceneActions,chart:shot.customData.gallery.chart})),audio:app.project.audioClips.map(({pcmData,...descriptor})=>descriptor)}));
    const chart = authored.shots.at(-1).chart;
    if (JSON.stringify(chart.series[0].values) !== JSON.stringify(readings) ||
        chart.source.url !== dataset.url || chart.source.retrievalDate !== dataset.retrieved) {
      throw new Error('The saved editor model does not match the selected dataset.');
    }
    const timelineLabel=await page.locator('#cs-frame-display').textContent();
    if (!timelineLabel.includes('/ 1500 ')) throw new Error('Timeline label is stale: '+timelineLabel);
    authored.timelineLabel=timelineLabel;
    if(authored.frames!==1500)throw new Error('Expected 1500 frames, received '+authored.frames);
    await fs.writeFile(path.join(out,'solar-authoring-model.json'),JSON.stringify(authored,null,2));
    const aspects=[['16:9','solar-16x9'],['9:16','solar-9x16'],['1:1','solar-1x1']];
    if (process.env.PHASE08_AUTHOR_ONLY==='1') {
      await page.screenshot({path:path.join(out,'solar-final-timeline.png')});
    }
    const exports=[];
    const requested=process.env.PHASE08_ASPECTS?.split(',');
    for(const [ratio,prefix] of process.env.PHASE08_AUTHOR_ONLY==='1'?[]:aspects){
      if (requested&&!requested.includes(ratio)) continue;
      await editor.getByLabel('Aspect ratio').selectOption(ratio);await page.waitForTimeout(250);
      await save(page,prefix+'.acstudio','#cs-btn-save-project');
      const start=performance.now();
      await save(page,prefix+'.webm','#cs-btn-export-video');
      exports.push({ratio,milliseconds:performance.now()-start});
      await page.screenshot({path:path.join(out,prefix+'-editor.png'),fullPage:false});
    }
    await fs.writeFile(path.join(out,'browser-authoring.json'),JSON.stringify({errors,frames:authored.frames,shots:authored.shots.length,audioClips:authored.audio.length,exports},null,2));
    if(errors.length)throw new Error(errors.join('\n'));
    if (trace) await page.context().tracing.stop({path:path.join(out,'localhost-trace.zip')});
    console.log('Phase 08 solar production complete');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
