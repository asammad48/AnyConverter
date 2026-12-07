'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const origin = process.env.STUDIO_ORIGIN || 'http://localhost:3000';
const output = process.env.STUDIO_MODEL_OUTPUT || '/tmp/studio-model-actions';
const fixture = process.env.STUDIO_MODEL_FIXTURE || path.join(__dirname,'fixtures','test_character.glb');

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
    await panel.getByLabel('Material base colour',{exact:true}).fill('#eb37bc');
    await page.waitForFunction(()=>StudioShotComposition.mediaNodes(app.project).some(
      node=>node.modelMaterialOverrides?.[0]?.color==='#eb37bc'));
    const finish = panel.getByLabel('Material roughness',{exact:true});
    if (await finish.isVisible()) {
      await finish.fill('0.18');
      await finish.press('Tab');
      await page.waitForFunction(()=>StudioShotComposition.mediaNodes(app.project).some(
        node=>node.modelMaterialOverrides?.[0]?.roughness===.18));
    }
    const recoloured = await frame(page,15);
    assert.notEqual(recoloured,later);
    await fs.writeFile(path.join(output,'material-recoloured-preview.png'),Buffer.from(recoloured.split(',')[1],'base64'));
    await panel.getByText('Custom lighting and camera',{exact:true}).click();
    await panel.getByLabel('Ambient light',{exact:true}).fill('2.4');
    await panel.getByLabel('Camera path',{exact:true}).fill('0 | -40 | 15 | 1.4\n100 | 65 | 25 | 1.8');
    await panel.getByRole('button',{name:'Apply lighting and camera'}).click();
    await page.waitForFunction(()=>StudioShotComposition.mediaNodes(app.project).some(
      node=>node.modelScene?.camera?.length===2));
    const reframed = await frame(page,15);
    assert.notEqual(reframed,recoloured);
    await fs.writeFile(path.join(output,'model-camera-preview.png'),Buffer.from(reframed.split(',')[1],'base64'));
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
    assert.equal(await frame(reopened,15),reframed);
    assert.equal(await reopened.getByLabel('Ambient light',{exact:true}).inputValue(),'2.4');
    assert.equal(await reopened.getByLabel('Material base colour',{exact:true}).inputValue(),'#eb37bc');
    await reopened.locator('#cs-storyboard-open').click();
    const storyboard = reopened.locator('#cs-storyboard');
    const addShot = storyboard.getByRole('button',{name:'Add shot',exact:true});
    await addShot.click();
    await addShot.click();
    const title = storyboard.locator('.cs-storyboard-shot').nth(1).locator('[data-restore-focus$="-title"]');
    await title.fill('A second view');
    await title.press('Tab');
    const transfer = storyboard.getByText('VisualRecipe JSON',{exact:true});
    await transfer.click();
    const prop = storyboard.getByRole('combobox',{name:'Local GLB prop for Blender'});
    await prop.selectOption({label:path.basename(fixture)});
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
    assert.equal(settings.durationFrames,600);
    assert.equal(settings.shots[1].startFrame,300);
    const [model] = await Promise.all([
      reopened.waitForEvent('download'),
      storyboard.getByRole('button',{name:'Download verified GLB prop',exact:true}).click()
    ]);
    await model.saveAs(path.join(output,model.suggestedFilename()));
    console.log('PASS approved Blender v5 plan and verified local action asset');
    console.log('PASS named GLB action, material and camera edits, and fresh offline archive recovery');
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
