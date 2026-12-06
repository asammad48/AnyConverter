'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const output = process.env.PHASE10_OUTPUT;
const origin = process.env.PHASE10_ORIGIN || 'http://localhost:3000';
const routes = [
  ['',1440,'Add shot','Undo shot edit','Redo shot edit','Duplicate shot','Delete shot'],
  ['es/',768,'Añadir toma','Deshacer edición','Rehacer edición','Duplicar toma','Eliminar toma'],
  ['da/',375,'Tilføj scene','Fortryd sceneskift','Gentag sceneskift','Duplikér scene','Slet scene']
];

async function save(page, control, filename) {
  const [download] = await Promise.all([
    page.waitForEvent('download',{timeout:180000}), control.click()
  ]);
  await download.saveAs(path.join(output,filename));
  assert.equal(await download.failure(),null);
}

async function captureFrames(page, prefix) {
  const scrubber = page.locator('#cs-timeline-scrubber');
  const samples = new Set();
  for (const [pages,steps] of [[0,0],[1,0],[3,29],[3,30],[5,0],[7,-31],[7,-30],[9,0]]) {
    await scrubber.press('Home');
    for (let movement = 0; movement < pages; movement++) await scrubber.press('PageUp');
    for (let movement = 0; movement < Math.abs(steps); movement++) {
      await scrubber.press(steps < 0 ? 'ArrowLeft' : 'ArrowRight');
    }
    const frame = Number(await scrubber.inputValue());
    assert.ok(!samples.has(frame),`Duplicate frame ${frame} from keyboard seeking`);
    samples.add(frame);
    const image = await page.locator('#cs-canvas').evaluate(canvas=>canvas.toDataURL().split(',')[1]);
    await fs.writeFile(path.join(output,`${prefix}-f${frame}-preview.png`),Buffer.from(image,'base64'));
  }
}

async function testQuickCreate(page, route) {
  const dialog = page.locator('#cs-storyboard');
  if (!await dialog.isVisible()) await page.locator('#cs-storyboard-open').click();
  const quick = dialog.locator('.cs-quick-create');
  await quick.locator('summary').click();
  const next = quick.locator('input[type=submit]');
  await next.click();
  await next.click();
  const message = quick.locator('fieldset:visible input');
  await next.click();
  assert.equal(await message.first().evaluate(field=>field.validity.valueMissing),true);
  await message.nth(0).fill('How sound travels');
  await message.nth(1).fill('Vibrations travel through air');
  await next.click();
  const story = quick.locator('fieldset:visible input');
  await story.nth(0).fill('A speaker cone moves');
  await story.nth(1).fill('The air moves in waves');
  await story.nth(2).fill('Your ear detects the vibrations');
  await next.click();
  await quick.locator('.cs-storyboard-actions button').click();
  assert.equal(await story.nth(1).inputValue(),'The air moves in waves');
  await next.click();
  await next.click();
  await dialog.locator('.cs-storyboard-shot').nth(5).waitFor();
  const staged = JSON.parse(await dialog.locator(':scope > details textarea').first().inputValue());
  assert.equal(staged.durationFrames,900);
  assert.equal(staged.locale,route ? route.slice(0,-1) : 'en');
  assert.equal(staged.aspect,'9:16');
  assert.equal(staged.shots.length,6);
  if (!route && output) {
    await dialog.screenshot({path:path.join(output,'quick-create-storyboard.png')});
    await dialog.getByRole('button',{name:'Replace timeline with storyboard',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    await save(page,page.locator('#cs-btn-save-project'),'quick-create.acstudio');
    await save(page,page.locator('#cs-btn-export-video'),'quick-create.webm');
  }
}

async function testStoryboardHandoffs(page) {
  const dialog = page.locator('#cs-storyboard');
  if (!await dialog.isVisible()) await page.locator('#cs-storyboard-open').click();
  await dialog.getByRole('button',{name:'Add shot',exact:true}).click();
  const cards = dialog.locator('.cs-storyboard-shot');
  const previous = await page.evaluate(()=>app.project);
  const workingTitle = await cards.last().getByRole('textbox',{name:'Headline',exact:true}).inputValue();
  await dialog.getByRole('button',{name:'Developer JSON',exact:true}).click();
  const json = dialog.getByRole('textbox',{name:'Recipe JSON',exact:true});
  const saved = await json.inputValue();
  const input = JSON.parse(saved);
  input.shots.at(-1).payload.content.title = 'A rejected edit';
  input.audio = {version:1,clips:[{id:'missing-cue',assetId:'sha256:'+'a'.repeat(64),
    startSample:0,trimSample:0,durationSamples:48000,volume:0.5,fadeInSamples:0,fadeOutSamples:0}]};
  await json.fill(JSON.stringify(input));
  await dialog.getByRole('button',{name:'Validate and stage JSON',exact:true}).click();
  assert.match(await dialog.locator('.cs-gallery-status').textContent(),/NEEDS_AUDIO_ASSET/);
  assert.equal(await cards.last().getByRole('textbox',{name:'Headline',exact:true}).inputValue(),workingTitle);

  await dialog.getByRole('button',{name:'AI Copy/Paste',exact:true}).click();
  const pasted = dialog.getByRole('textbox',{name:'Paste a design from your own AI chat',exact:true});
  await pasted.fill('{');
  await dialog.getByRole('button',{name:'Check pasted design',exact:true}).click();
  assert.match(await dialog.locator('.cs-gallery-status').textContent(),/INVALID_JSON/);
  await pasted.fill(saved);
  await dialog.getByRole('button',{name:'Check pasted design',exact:true}).click();
  assert.match(await dialog.locator('.cs-gallery-status').textContent(),/0 new or changed shots, 0 removed/);
  await dialog.getByRole('button',{name:'Preview pasted design',exact:true}).click();
  await dialog.getByRole('button',{name:'Advanced Visual Editor',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  await page.locator('#cs-storyboard-open').click();
  assert.equal(await cards.count(),input.shots.length);
  const brand = dialog.locator('details').filter({has:page.getByText('Brand colours',{exact:true})});
  await brand.locator('summary').click();
  await brand.getByLabel('Background colour').fill('#f0e8dc');
  await brand.getByLabel('Accent colour').fill('#eadacc');
  await brand.getByRole('button',{name:'Apply brand colours'}).click();
  const format = dialog.getByLabel('Storyboard format');
  await format.selectOption('9:16');
  await cards.first().getByText('Layout for 9:16',{exact:true}).click();
  const offset=cards.first().getByLabel('Title vertical offset (%)',{exact:true});
  await offset.fill('6');
  await offset.press('Tab');
  await format.selectOption('16:9');
  const branded = JSON.parse(await json.inputValue());
  assert.deepEqual(branded.brand,{background:'#f0e8dc',accent:'#eadacc'});
  assert.deepEqual(branded.shots[0].payload.variants,{'9:16':{titleOffset:6}});
  await dialog.getByRole('button',{name:'Replace timeline with storyboard',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  const title = page.locator('#cs-shot-headline');
  assert.equal(await title.inputValue(),input.shots[0].payload.content.title);
  assert.equal(await page.evaluate(()=>app.project.projectId),previous.projectId);
  await page.locator('#cs-btn-undo').click();
  assert.equal(await page.evaluate(()=>app.project.projectId),previous.projectId);
  assert.equal(await page.evaluate(()=>app.project.revisionId),previous.revisionId);
  await page.locator('#cs-btn-redo').click();
  assert.equal(await title.inputValue(),input.shots[0].payload.content.title);
  assert.notEqual(await page.evaluate(()=>app.project.revisionId),previous.revisionId);
  const restored = await page.evaluate(()=>StudioVisualRecipe.fromProject(app.project));
  assert.deepEqual(restored.brand,branded.brand);
  assert.deepEqual(restored.shots[0].payload.variants,branded.shots[0].payload.variants);
  console.log('PASS atomic import, six-workflow navigation, active timeline undo/redo, identity, branding and portrait overrides');
}

async function run() {
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    for (const [route,width,add,undo,redo,duplicate,remove] of routes) {
      const page = await browser.newPage({ viewport:{width,height:900},reducedMotion:route ? 'reduce' : 'no-preference' });
      const errors = [];
      page.on('pageerror',error=>errors.push(error.message));
      if (!route && output) await page.context().tracing.start({screenshots:true,snapshots:true});
      await page.goto(`${origin}/${route}creative-studio/`);
      const launcher = page.locator('#cs-storyboard-open');
      await launcher.click();
      const dialog = page.locator('#cs-storyboard');
      const button = (name,container = dialog) => container.getByRole('button',{name,exact:true});
      const shots = dialog.locator('.cs-storyboard-shot');
      const headlines = ['Select an apple','Cut it into slices','Serve the slices'];
      for (const headline of headlines) {
        await button(add).click();
        const input = shots.last().locator('[data-restore-focus$="-title"]');
        await input.fill(headline);
        await input.press('Tab');
      }
      assert.equal(await shots.count(),3);
      const ids = await shots.evaluateAll(items=>items.map(item=>item.dataset.shot));
      const rail = dialog.locator('.cs-storyboard-rail button');
      await rail.nth(1).dragTo(rail.first());
      assert.equal(await shots.first().getAttribute('data-shot'),ids[1]);
      await button(undo).click();
      assert.equal(await shots.first().getAttribute('data-shot'),ids[0]);
      await button(redo).click();
      assert.equal(await shots.first().getAttribute('data-shot'),ids[1]);
      await button(duplicate,shots.first()).click();
      assert.equal(await shots.count(),4);
      await button(remove,shots.nth(1)).click();
      assert.equal(await shots.count(),3);
      const seconds = shots.first().locator('[data-restore-focus$="-frames"]');
      await seconds.fill('29');
      await seconds.press('Tab');
      assert.match(await dialog.getByRole('status').textContent(),/INVALID_TIMING/);
      assert.equal(await shots.count(),3);
      await button(undo).click();
      assert.equal(await shots.count(),4);
      await button(redo).click();
      assert.equal(await shots.count(),3);
      assert.ok(await dialog.evaluate(node=>node.getBoundingClientRect().width <= innerWidth));
      assert.deepEqual(errors,[]);
      if (!route && output) {
        await fs.mkdir(output,{recursive:true});
        await rail.nth(1).dragTo(rail.first());
        await shots.nth(0).getByRole('textbox',{name:'Caption',exact:true}).fill('Pick a firm apple and wash it.');
        await shots.nth(1).getByRole('textbox',{name:'Caption',exact:true}).fill('Set it on a stable cutting board.');
        await shots.nth(2).getByRole('textbox',{name:'Caption',exact:true}).fill('Arrange the slices on a plate.');
        await shots.nth(2).getByRole('textbox',{name:'Caption',exact:true}).press('Tab');
        await shots.nth(1).getByRole('combobox',{name:'Purpose in the story'}).selectOption('explanation');
        for (const [number,text] of [[1,'Set a stable cutting board'],[2,'Cut around the core'],[3,'Slice each piece']]) {
          await shots.nth(1).getByRole('textbox',{name:`Point ${number}`,exact:true}).fill(text);
        }
        await shots.nth(1).getByRole('textbox',{name:'Point 3',exact:true}).press('Tab');
        await shots.nth(2).getByRole('combobox',{name:'Purpose in the story'}).selectOption('conclusion');
        await shots.nth(2).getByRole('combobox',{name:'Composition'}).selectOption('cta');
        await shots.nth(2).getByRole('textbox',{name:'Action',exact:true}).fill('Serve right away');
        await shots.nth(2).getByRole('textbox',{name:'Action',exact:true}).press('Tab');
        await dialog.screenshot({path:path.join(output,'storyboard.png')});
        await dialog.locator(':scope > details > summary').click();
        const json = dialog.getByRole('textbox',{name:'Recipe JSON',exact:true});
        const staged = await json.inputValue();
        await json.fill('{');
        await button('Validate and stage JSON').click();
        assert.match(await dialog.getByRole('status').textContent(),/INVALID_JSON/);
        assert.deepEqual(await shots.evaluateAll(items=>items.map(item=>item.dataset.shot)),ids);
        await json.fill(staged);
        await save(page,button('Download recipe'),'three-shots.visualrecipe.json');
        await button('Replace timeline with storyboard').click();
        await dialog.waitFor({state:'hidden'});
        await save(page,page.locator('#cs-btn-save-project'),'three-shots.acstudio');
        await captureFrames(page,'three-shots');
        await save(page,page.locator('#cs-btn-export-video'),'three-shots.webm');
        const recovered = await browser.newContext({viewport:{width:1440,height:900}});
        const reopened = await recovered.newPage();
        reopened.on('pageerror',error=>errors.push(error.message));
        await reopened.goto(origin+'/creative-studio/');
        await reopened.locator('#cs-storyboard-open').waitFor();
        await recovered.setOffline(true);
        await reopened.locator('#cs-file-input').setInputFiles(path.join(output,'three-shots.acstudio'));
        await reopened.waitForFunction(()=>window.app?.lastOpenedUnpack && app.project.shots?.length===3);
        await reopened.locator('#cs-storyboard-open').click();
        const reopenedDialog = reopened.locator('#cs-storyboard');
        const reopenedHeadline = reopenedDialog.locator('.cs-storyboard-shot').nth(1).locator('[data-restore-focus$="-title"]');
        assert.equal(await reopenedHeadline.inputValue(),'Cut it into slices');
        await reopenedHeadline.fill('Slice the apple');
        await reopenedHeadline.press('Tab');
        await button('Replace timeline with storyboard',reopenedDialog).click();
        await reopenedDialog.waitFor({state:'hidden'});
        await save(reopened,reopened.locator('#cs-btn-save-project'),'three-shots-reopened.acstudio');
        await captureFrames(reopened,'three-shots-reopened');
        await save(reopened,reopened.locator('#cs-btn-export-video'),'three-shots-reopened.webm');
        await recovered.close();
        await page.context().tracing.stop({path:path.join(output,'localhost-trace.zip')});
        assert.deepEqual(errors,[]);
      }
      console.log(`PASS ${route || 'en/'} ${width}px: add, author, drag, undo, redo, duplicate, delete, reject invalid duration`);
      await testQuickCreate(page,route);
      assert.deepEqual(errors,[]);
      console.log(`PASS ${route || 'en/'} ${width}px: Quick Create, blank title, Back, six shots, 30 seconds`);
      if (!route) await testStoryboardHandoffs(page);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch(error=>{ console.error(error); process.exitCode=1; });
