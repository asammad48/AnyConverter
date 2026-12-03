const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright-core');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';
const out=process.env.PHASE08_OUTPUT||path.resolve('reports/creative-studio/visual-quality/phase-08/production');
const scenes=[
  {type:'flowchart',direction:'horizontal',title:'Sunlight reaches the panel',caption:'Incoming solar energy reaches photovoltaic cells.',duration:210,labels:['Sunlight','Incoming energy','Panel surface','PV cells','Absorbed energy'],symbols:['sunlight','energy-flow','solar-panel','pv-cell','charge']},
  {type:'process',direction:'vertical',title:'A cell separates charge',caption:'Light frees charge carriers. The junction’s electric field separates electrons and holes.',duration:270,labels:['Incoming light','PV material','Charge carriers','Internal field','Separated charge'],symbols:['sunlight','pv-cell','particle-field','energy-flow','charge']},
  {type:'process',direction:'horizontal',title:'Cells combine into DC output',caption:'Connected cells contribute to one direct-current path.',duration:240,labels:['Cell 1','Cell 2','Cell string','Conductor','DC output'],symbols:['pv-cell','pv-cell','solar-panel','conductor','dc-output']},
  {type:'comparison',direction:'horizontal',title:'The inverter changes DC to AC',caption:'DC keeps one direction; AC alternates direction for compatible loads.',duration:240,labels:['Direct current','DC waveform','Inverter','AC waveform','Alternating current'],symbols:['dc-output','conductor','inverter','ac-wave','energy-flow']},
  {type:'branch',direction:'horizontal',title:'Power serves a home or the grid',caption:'Actual connection arrangements vary; this is a simplified branching example.',duration:240,labels:['Solar array','Inverter','Branch point','Home loads','Grid connection'],symbols:['solar-panel','inverter','branch-flow','home-energy','power-grid'],branch:true}
];
async function insert(page,intent){await page.locator('#cs-shot-gallery-open').click();await page.locator(`[data-intent=${intent}]`).click();}
async function editShot(page,scene,index){
  const editor=page.locator('#cs-shot-gallery-editor');
  await editor.locator('[data-field=title]').fill(scene.title);await editor.locator('[data-field=caption]').fill(scene.caption);
  await editor.getByText('Animated diagram',{exact:true}).first().click();await editor.getByRole('button',{name:'Animated diagram',exact:true}).click();await editor.getByText('Animated diagram',{exact:true}).first().click();
  await editor.getByLabel('Diagram type').selectOption(scene.type);await editor.getByLabel('Layout direction').selectOption(scene.direction);
  const rows=editor.locator('[data-phase08-diagram] .cs-phase08-rows .cs-gallery-controls');
  for(let i=0;i<5;i++){await rows.nth(i).locator('input').fill(scene.labels[i]);await rows.nth(i).locator('select').selectOption(scene.symbols[i]);}
  if (scene.branch) {
    const finalRelationship=editor.locator('[data-phase08-diagram] .cs-phase08-relationships .cs-gallery-controls').last();
    await finalRelationship.locator('select').first().selectOption('step-3');
  }
  await page.locator('#cs-shot-duration').fill(String(scene.duration));await page.locator('#cs-shot-duration').press('Tab');
}
async function save(page,name,selector){const pending=page.waitForEvent('download',{timeout:180000});await page.locator(selector).click();const file=await pending;const target=path.join(out,name);await file.saveAs(target);return target;}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1500,height:1000},acceptDownloads:true});const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.context().tracing.start({screenshots:true,snapshots:true});
  await page.goto(origin+'/creative-studio/');await page.waitForFunction(()=>window.studioApp?.initialized);await page.locator('#cs-project-title').fill('How Solar Panels Generate Electricity');
  for(let i=0;i<scenes.length;i++){await insert(page,i?'diagram':'process');await editShot(page,scenes[i],i);}
  await insert(page,'statistic');
  const editor=page.locator('#cs-shot-gallery-editor');await editor.locator('[data-field=title]').fill('Global solar electricity generation');await editor.locator('[data-field=caption]').fill('Documented annual generation rose from 1,053.99 to 2,778.64 TWh, 2021–2025.');
  await editor.getByText('Animated chart',{exact:true}).first().click();await editor.getByRole('button',{name:'Animated chart',exact:true}).click();await editor.getByText('Animated chart',{exact:true}).first().click();
  await editor.getByLabel('Chart title').fill('World solar electricity generation');await editor.getByLabel('Categories (comma separated)').fill('2021, 2022, 2023, 2024, 2025');
  await editor.getByLabel('X-axis type').selectOption('numeric');
  await editor.getByLabel('Series name').fill('Solar electricity');
  await editor.getByLabel('Unit',{exact:true}).fill('TWh');await editor.getByLabel('Axis minimum').fill('0');await editor.getByLabel('Axis maximum').fill('3000');await editor.getByLabel('Values (comma separated; blank is missing)').fill('1053.99, 1333.12, 1664.14, 2142.65, 2778.64');
  await editor.getByLabel('Data source').fill('Ember via Our World in Data · 2026 vintage');await editor.getByLabel('Dataset classification').selectOption('documented');
  await editor.getByLabel('Source URL').fill('https://ourworldindata.org/grapher/solar-energy-consumption');await editor.getByLabel('Retrieval date').fill('2026-12-02');await editor.getByLabel('License / usage basis').fill('Ember CC BY 4.0; World solar subset via OWID, 2026-06-30 vintage');
  await page.locator('#cs-shot-duration').fill('300');await page.locator('#cs-shot-duration').press('Tab');
  const audio=editor.getByLabel('Instrumental backing');if(!(await audio.isChecked()))await audio.check();
  const authored=await page.evaluate(()=>({frames:app.totalFrames,shots:app.project.shots.map(shot=>({id:shot.id,startFrame:shot.startFrame,durationFrames:shot.durationFrames,title:shot.headline,diagram:shot.customData.gallery.diagram,chart:shot.customData.gallery.chart})),audio:app.project.audioClips.map(({pcmData,...descriptor})=>descriptor)}));
  const timelineLabel=await page.locator('#cs-frame-display').textContent();
  if (!timelineLabel.includes('/ 1500 ')) throw new Error('Timeline label is stale: '+timelineLabel);
  authored.timelineLabel=timelineLabel;
  if(authored.frames!==1500)throw new Error('Expected 1500 frames, received '+authored.frames);
  await fs.writeFile(path.join(out,'solar-authoring-model.json'),JSON.stringify(authored,null,2));
  const aspects=[['16:9','solar-16x9'],['9:16','solar-9x16'],['1:1','solar-1x1']];
  if (process.env.PHASE08_AUTHOR_ONLY==='1') {
    await page.screenshot({path:path.join(out,'solar-final-timeline.png')});
  }
  for(const [ratio,prefix] of process.env.PHASE08_AUTHOR_ONLY==='1'?[]:aspects){
    await editor.getByLabel('Aspect ratio').selectOption(ratio);await page.waitForTimeout(250);
    await save(page,prefix+'.acstudio','#cs-btn-save-project');
    await save(page,prefix+'.webm','#cs-btn-export-video');
    await page.screenshot({path:path.join(out,prefix+'-editor.png'),fullPage:false});
  }
  await fs.writeFile(path.join(out,'browser-authoring.json'),JSON.stringify({errors,frames:authored.frames,shots:authored.shots.length,audioClips:authored.audio.length},null,2));
  if(errors.length)throw new Error(errors.join('\n'));
  await page.context().tracing.stop({path:path.join(out,'localhost-trace.zip')});
  await browser.close();console.log('Phase 08 solar production complete');
})().catch(error=>{console.error(error);process.exitCode=1;});
