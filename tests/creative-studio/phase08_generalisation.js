const fs=require('node:fs/promises');const path=require('node:path');const {chromium}=require('playwright-core');
const origin=process.env.PHASE08_ORIGIN||'http://127.0.0.1:3000';const out=process.env.PHASE08_OUTPUT||path.resolve('reports/creative-studio/visual-quality/phase-08/generalisation');
const projects=[
  {id:'supply-chain',ratio:'9:16',type:'branch',title:'From order to fulfilment',caption:'Branches separate stock checks, packing and carrier handoff.',labels:['Order','Validate','Stock check','Reserve','Pick','Pack','Label','Carrier','Route','Track','Deliver','Confirm']},
  {id:'milestones',ratio:'16:9',type:'timeline',title:'A project reaches launch',caption:'Each milestone reveals only after its dependency is complete.',labels:['Brief','Prototype','Test','Release','Review']},
  {id:'water-cycle',ratio:'9:16',type:'concept-map',title:'Water moves through a cycle',caption:'Energy drives evaporation; cooling leads to condensation and precipitation.',labels:['Sun energy','Evaporation','Condensation','Precipitation','Collection'],symbols:['sunlight','energy-flow','particle-field','branch-flow','home-energy']},
  {id:'urban-heat',ratio:'1:1',type:'comparison',title:'Cooling an urban heat island',caption:'Shade and reflective surfaces reduce absorbed heat in this simplified comparison.',labels:['Dark roof','Absorbed heat','Shade trees','Reflective roof','Lower surface heat'],symbols:['home-energy','sunlight','branch-flow','home-energy','energy-flow']}
];
async function insert(page,intent){await page.locator('#cs-shot-gallery-open').click();await page.locator(`[data-intent=${intent}]`).click();}
async function save(page,name,selector){const pending=page.waitForEvent('download',{timeout:120000});await page.locator(selector).click();await (await pending).saveAs(path.join(out,name));}
async function diagramProject(browser,p){const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});await page.goto(origin+'/creative-studio/');await page.waitForFunction(()=>studioApp?.initialized);await page.locator('#cs-project-title').fill(p.title);await insert(page,'diagram');const editor=page.locator('#cs-shot-gallery-editor');await editor.locator('[data-field=title]').fill(p.title);await editor.locator('[data-field=caption]').fill(p.caption);await editor.getByText('Animated diagram',{exact:true}).first().click();await editor.getByRole('button',{name:'Animated diagram',exact:true}).click();
  for(let n=5;n<p.labels.length;n++){await editor.getByText('Animated diagram',{exact:true}).first().click();await editor.getByRole('button',{name:'Add step'}).click();}
  await editor.getByText('Animated diagram',{exact:true}).first().click();await editor.getByLabel('Diagram type').selectOption(p.type);await editor.getByLabel('Layout direction').selectOption(p.ratio==='9:16'?'vertical':'horizontal');
  const rows=editor.locator('[data-phase08-diagram] .cs-phase08-rows .cs-gallery-controls');for(let i=0;i<p.labels.length;i++){await rows.nth(i).locator('input').fill(p.labels[i]);if(p.symbols?.[i])await rows.nth(i).locator('select').first().selectOption(p.symbols[i]);}
  const relationships=editor.locator('[data-phase08-diagram] .cs-phase08-relationships .cs-gallery-controls');
  if (p.id==='supply-chain') {
    await editor.getByLabel('Group names (comma separated)').fill('Stock, Carrier');
    await editor.getByLabel('Group names (comma separated)').press('Tab');
    for (const index of [2,3,4,5]) await rows.nth(index).getByLabel('Node group').selectOption({label:'Stock'});
    for (const index of [7,8,9,10]) await rows.nth(index).getByLabel('Node group').selectOption({label:'Carrier'});
    await relationships.nth(6).locator('select').first().selectOption('step-2');
  }
  if (p.id==='water-cycle') {
    await editor.getByRole('button',{name:'Add relationship'}).click();
    await editor.getByText('Animated diagram',{exact:true}).first().click();
    const back=relationships.last();
    await back.locator('select').nth(1).selectOption('step-2');
    await back.locator('select').first().selectOption('step-5');
    await back.getByLabel('Relationship route').selectOption('direct');
    const anchors=[['right','top'],['bottom','right'],['left','right'],['top','bottom'],['right','left']];
    for (const [index,[from,to]] of anchors.entries()) {
      await relationships.nth(index).getByLabel('Start anchor').selectOption(from);
      await relationships.nth(index).getByLabel('End anchor').selectOption(to);
    }
    await relationships.nth(2).getByLabel('Relationship route').selectOption('direct');
  }
  await page.locator('#cs-shot-duration').fill('240');await page.locator('#cs-shot-duration').press('Tab');await editor.getByLabel('Aspect ratio').selectOption(p.ratio);await save(page,p.id+'.acstudio','#cs-btn-save-project');await save(page,p.id+'.webm','#cs-btn-export-video');await page.screenshot({path:path.join(out,p.id+'-editor.png')});await page.close();}
async function chartProject(browser){const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});await page.goto(origin+'/creative-studio/');await page.waitForFunction(()=>studioApp?.initialized);await page.locator('#cs-project-title').fill('Revenue and expenses');await insert(page,'statistic');const editor=page.locator('#cs-shot-gallery-editor');await editor.locator('[data-field=title]').fill('Revenue and expenses');await editor.locator('[data-field=caption]').fill('Negative values remain below the zero baseline; missing observations stay missing.');await editor.getByText('Animated chart',{exact:true}).first().click();await editor.getByRole('button',{name:'Animated chart',exact:true}).click();await editor.getByText('Animated chart',{exact:true}).first().click();await editor.getByLabel('Chart title').fill('Quarterly revenue and cash flow');await editor.getByLabel('Categories (comma separated)').fill('Q1, Q2, Q3, Q4');await editor.getByLabel('Values (comma separated; blank is missing)').fill('24, -8, , 31');await editor.getByLabel('Unit',{exact:true}).fill('USD thousands');await editor.getByLabel('Axis minimum').fill('-20');await editor.getByLabel('Axis maximum').fill('40');await editor.getByLabel('Data source').fill('Illustrative accounting example');
  await editor.getByLabel('Series name').fill('Net cash flow');
  await editor.getByRole('button',{name:'Add series'}).click();
  await editor.getByText('Animated chart',{exact:true}).first().click();
  await editor.getByLabel('Series name').last().fill('Revenue');
  await editor.getByLabel('Series pattern').last().selectOption('stripe');
  await editor.getByLabel('Values (comma separated; blank is missing)').last().fill('31, 18, 26, 38');
  await editor.getByLabel('Aspect ratio').selectOption('1:1');await page.locator('#cs-shot-duration').fill('240');await page.locator('#cs-shot-duration').press('Tab');await save(page,'revenue-expenses.acstudio','#cs-btn-save-project');await save(page,'revenue-expenses.webm','#cs-btn-export-video');await page.screenshot({path:path.join(out,'revenue-expenses-editor.png')});await page.close();}
(async()=>{await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const chosen=process.env.PHASE08_GENERALISATION_PROJECTS?.split(',');for(const project of projects)if(!chosen||chosen.includes(project.id))await diagramProject(browser,project);if(!chosen||chosen.includes('revenue-expenses'))await chartProject(browser);await browser.close();console.log('Phase 08 generalisation projects complete');})().catch(error=>{console.error(error);process.exitCode=1;});
