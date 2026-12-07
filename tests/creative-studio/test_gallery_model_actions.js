'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const origin = process.env.STUDIO_ORIGIN || 'http://localhost:3000';
const output = process.env.STUDIO_MODEL_OUTPUT || '/tmp/studio-model-actions';
const fixture = path.join(__dirname,'fixtures','test_character.glb');

async function save(page,selector,filename) {
  const [download] = await Promise.all([
    page.waitForEvent('download',{timeout:180000}),page.locator(selector).click()
  ]);
  await download.saveAs(path.join(output,filename));
}

async function frame(page,position) {
  await page.locator('#cs-timeline-scrubber').evaluate((input,value)=>{
    input.value = value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
  },position);
  return page.locator('#cs-canvas').evaluate(canvas=>canvas.toDataURL());
}

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(origin+'/creative-studio/');
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator('[data-intent=feature]').click();
    const panel = page.locator('#cs-shot-gallery-editor');
    await panel.locator('[data-slot]').first().setInputFiles(fixture);
    const action = panel.getByRole('combobox',{name:'Model action'});
    await action.locator('option').filter({hasText:'SpinWave'}).waitFor({state:'attached'});
    await panel.getByLabel('I own publishing rights to this media',{exact:true}).check();
    await panel.getByLabel('I reviewed the source license and restrictions',{exact:true}).check();
    await action.selectOption({label:'SpinWave'});
    await page.waitForFunction(()=>StudioShotComposition.mediaNodes(app.project).some(node=>node.modelAction===0));
    const first = await frame(page,0);
    const later = await frame(page,15);
    assert.notEqual(later,first);
    assert.equal(await frame(page,0),first);
    assert.equal(await frame(page,15),later);
    await save(page,'#cs-btn-save-project','model-action.acstudio');
    if (process.env.STUDIO_MODEL_OUTPUT) await save(page,'#cs-btn-export-video','model-action.webm');

    const context = await browser.newContext({viewport:{width:1440,height:900}});
    const reopened = await context.newPage();
    await reopened.goto(origin+'/creative-studio/');
    await reopened.waitForFunction(()=>window.app);
    await context.setOffline(true);
    await reopened.locator('#cs-file-input').setInputFiles(path.join(output,'model-action.acstudio'));
    await reopened.waitForFunction(()=>app.lastOpenedUnpack && StudioShotComposition.mediaNodes(app.project).some(
      node=>node.modelAction===0 && StudioShotComposition.hasImage(node)));
    assert.equal(await frame(reopened,15),later);
    await reopened.locator('#cs-storyboard-open').click();
    const storyboard = reopened.locator('#cs-storyboard');
    await storyboard.getByRole('button',{name:'Add shot',exact:true}).click();
    const transfer = storyboard.getByText('VisualRecipe JSON',{exact:true});
    await transfer.click();
    const prop = storyboard.getByRole('combobox',{name:'Local GLB prop for Blender'});
    await prop.selectOption({label:'test_character.glb'});
    await storyboard.getByRole('combobox',{name:'Blender prop action'}).selectOption({label:'SpinWave'});
    await storyboard.getByRole('button',{name:'Review Blender shot plan',exact:true}).click();
    const [plan] = await Promise.all([
      reopened.waitForEvent('download'),
      storyboard.getByRole('button',{name:'Approve and download Blender shot plan',exact:true}).click()
    ]);
    await plan.saveAs(path.join(output,'animated-prop.blender-shot-plan.json'));
    const settings = JSON.parse(await fs.readFile(await plan.path(),'utf8'));
    assert.equal(settings.version,5);
    assert.equal(settings.propAction,'SpinWave');
    const [model] = await Promise.all([
      reopened.waitForEvent('download'),
      storyboard.getByRole('button',{name:'Download verified GLB prop',exact:true}).click()
    ]);
    await model.saveAs(path.join(output,model.suggestedFilename()));
    console.log('PASS approved Blender v5 plan and verified local action asset');
    console.log('PASS named GLB action, deterministic seeking, and fresh offline archive recovery');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
