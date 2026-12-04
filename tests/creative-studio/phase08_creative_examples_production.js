const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright-core');
const {examples,suspense}=require('./phase08-creative-examples');

const root=path.resolve(process.env.PHASE08_OUTPUT||'reports/creative-studio/visual-quality/phase-08/creative-production-correction');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';

async function save(page,selector,target) {
  const download=page.waitForEvent('download',{timeout:180000});
  await page.locator(selector).click();
  await (await download).saveAs(target);
}
async function chartEditor(editor,model) {
  const area=editor.locator('[data-phase08-chart]');
  await area.locator(':scope > summary').click();
  await area.getByRole('button',{name:'Animated chart'}).click();
  await area.locator(':scope > summary').click();
  await area.getByLabel('Chart title').fill(model.title);
  await area.getByLabel('Categories (comma separated)').fill(model.categories.join(', '));
  await area.getByLabel('Unit',{exact:true}).fill(model.units);
  await area.getByLabel('Axis minimum').fill(String(model.range.min));
  await area.getByLabel('Axis maximum').fill(String(model.range.max));
  await area.getByLabel('Data source').fill(model.source.label);
  for (const [index,series] of model.series.entries()) {
    if (index) {
      await area.getByRole('button',{name:'Add series'}).click();
      await area.locator(':scope > summary').click();
    }
    await area.getByLabel('Series name').nth(index).fill(series.label);
    await area.getByLabel('Values (comma separated; blank is missing)').nth(index).fill(series.values.join(', '));
    await area.getByLabel('Series pattern').nth(index).selectOption(series.pattern);
  }
}
async function mergeEditor(editor,model) {
  const area=editor.locator('[data-phase08-diagram]');
  await area.locator(':scope > summary').click();
  await area.getByRole('button',{name:'Animated diagram'}).click();
  await area.locator(':scope > summary').click();
  await area.getByLabel('Diagram type').selectOption(model.type);
  await area.getByLabel('Diagram style').selectOption(model.style);
  for (const [index,node] of model.nodes.entries()) await area.locator('.cs-phase08-rows input').nth(index).fill(node.label);
  const stepIds=new Map(model.nodes.map((node,index)=>[node.id,'step-'+(index+1)]));
  for (const [index,edge] of model.edges.entries()) {
    const row=area.locator('.cs-phase08-relationships .cs-gallery-controls').nth(index);
    await row.getByLabel('Source node').selectOption(stepIds.get(edge.from));
    await row.getByLabel('Destination node').selectOption(stepIds.get(edge.to));
    await row.getByLabel('Relationship route').selectOption(edge.route);
  }
}
async function render(browser,example) {
  const folder=path.join(root,example===suspense?'suspense':'generalisation');
  await fs.mkdir(folder,{recursive:true});
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:1000}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try {
    await page.goto(origin+'/creative-studio/');
    await page.waitForFunction(()=>window.studioApp?.initialized);
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator(example.chart?'[data-intent=statistic]':'[data-intent=diagram]').click();
    const editor=page.locator('#cs-shot-gallery-editor');
    await editor.locator('[data-field=title]').fill(example.title);
    await editor.locator('[data-field=caption]').fill(example.caption);
    await page.locator('#cs-shot-duration').fill(String(example.duration));
    await page.locator('#cs-shot-duration').press('Tab');
    if (example.actions) {
      await editor.getByText('Scene actions',{exact:true}).click();
      await editor.locator('[data-scene-actions]').fill(JSON.stringify(example.actions,null,2));
      await editor.locator('[data-apply-scene-actions]').click();
      await editor.getByText('Scene actions applied.',{exact:true}).waitFor();
    } else if(example.diagram) await mergeEditor(editor,example.diagram);
    else await chartEditor(editor,example.chart);
    const valid=await page.evaluate(()=>{
      const gallery=app.project.shots[0].customData.gallery;
      if (gallery.chart) return StudioChartComponents.validate(gallery.chart);
      if (gallery.diagram) return StudioDiagramLayout.validate(gallery.diagram);
      return StudioSceneActions.validate(gallery.sceneActions,[],app.totalFrames);
    });
    if (!valid||errors.length) throw new Error(JSON.stringify({valid,errors}));
    await save(page,'#cs-btn-save-project',path.join(folder,example.id+'.acstudio'));
    await save(page,'#cs-btn-export-video',path.join(folder,example.id+'.webm'));
    console.log(example.id+' completed');
  } finally {await page.close();}
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    const ids=process.env.PHASE08_EXAMPLES?.split(',');
    for (const example of [...examples,suspense]) {
      if (!ids||ids.includes(example.id)) await render(browser,example);
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
