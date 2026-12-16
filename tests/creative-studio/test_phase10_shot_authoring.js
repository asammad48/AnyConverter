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
  await brand.locator(':scope > summary').click();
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

async function testTemplatePreview(page, route) {
  const panel = page.locator('#cs-storyboard .cs-template-remix');
  await panel.locator('summary').click();
  const [filter,templates] = [panel.locator('select').first(),panel.locator('select').last()];
  assert.equal(await templates.locator('option').count(),8);
  const preview = panel.getByRole('img');
  const before = await preview.evaluate(canvas=>canvas.toDataURL());
  await filter.selectOption('history');
  assert.equal(await templates.locator('option').count(),2);
  assert.notEqual(await preview.evaluate(canvas=>canvas.toDataURL()),before);
  if (output) await panel.screenshot({path:path.join(output,`template-preview-${route.replace('/','') || 'en'}.png`)});
  await panel.locator('summary').click();
}

async function testFullResolutionExports(browser, page, dialog) {
  for (const [aspect,width,height] of [['16:9',1920,1080],['9:16',1080,1920],['1:1',1080,1080]]) {
    if (!await dialog.isVisible()) await page.locator('#cs-storyboard-open').click();
    await dialog.getByLabel('Storyboard format').selectOption(aspect);
    const resolution = dialog.getByLabel('Output resolution');
    await resolution.selectOption('full-hd');
    assert.match(await resolution.locator('option:checked').textContent(),new RegExp(`${width} × ${height}`));
    await dialog.getByRole('button',{name:'Replace timeline with storyboard',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    const canvas = page.locator('#cs-canvas');
    assert.deepEqual(await canvas.evaluate(node=>[node.width,node.height]),[width,height]);
    const prefix = 'full-' + aspect.replace(':','x');
    await captureFrames(page,prefix);
    await save(page,page.locator('#cs-btn-save-project'),prefix+'.acstudio');
    await save(page,page.locator('#cs-btn-export-video'),prefix+'.webm');
  }
  await page.locator('#cs-storyboard-open').click();
  await dialog.getByLabel('Storyboard format').selectOption('9:16');
  const transfer = dialog.locator('details').filter({has:page.getByText('VisualRecipe JSON',{exact:true})});
  if (await transfer.getAttribute('open')===null) await transfer.locator('summary').click();
  await transfer.getByRole('button',{name:'Review Blender shot plan',exact:true}).click();
  await save(page,transfer.getByRole('button',{name:'Approve and download Blender shot plan',exact:true}),'full-9x16.blender-shot-plan.json');
  const plan = JSON.parse(await fs.readFile(path.join(output,'full-9x16.blender-shot-plan.json'),'utf8'));
  assert.deepEqual([plan.width,plan.height,plan.durationFrames],[1080,1920,900]);
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  const context = await browser.newContext({viewport:{width:1440,height:900}});
  try {
    const reopened = await context.newPage();
    await reopened.goto(origin+'/creative-studio/');
    await reopened.locator('#cs-storyboard-open').waitFor();
    await context.setOffline(true);
    await reopened.locator('#cs-file-input').setInputFiles(path.join(output,'full-9x16.acstudio'));
    await reopened.waitForFunction(()=>window.app?.lastOpenedUnpack && app.project.canvas.height===1920);
    await reopened.locator('#cs-storyboard-open').click();
    assert.equal(await reopened.getByLabel('Output resolution').inputValue(),'full-hd');
    assert.equal(await reopened.getByLabel('Storyboard format').inputValue(),'9:16');
  } finally {
    await context.close();
  }
  console.log('PASS all three high-resolution exports and offline portrait archive reopen');
}

async function testFormatAndPacing(page, dialog, shots, route) {
  if (!await dialog.isVisible()) await page.locator('#cs-storyboard-open').click();
  const comparison = dialog.locator('.cs-format-comparison');
  await comparison.locator('summary').click();
  const selected = comparison.locator('select').first();
  await selected.selectOption({index:1});
  const target = shots.nth(1).locator('[data-restore-focus$="-title"]');
  const previews = comparison.getByRole('img');
  assert.deepEqual(await previews.evaluateAll(items=>items.map(item=>item.getAttribute('aria-label'))),
    Array(3).fill(await target.inputValue()));
  const pixels = () => previews.evaluateAll(items=>items.map(item=>item.toDataURL()));
  const before = await pixels();
  const guides = comparison.locator('.cs-format-guide');
  const guide = comparison.locator('[data-profile]');
  assert.equal(await guide.isVisible(),false);
  await comparison.getByRole('checkbox').check();
  await comparison.locator('select').last().selectOption('reels');
  assert.equal(await guide.getAttribute('data-profile'),'reels');
  assert.equal(await guides.count(),3);
  assert.equal(await guide.isVisible(),true);
  assert.deepEqual(await pixels(),before);
  await comparison.locator('select').last().selectOption('custom');
  const bottom = comparison.getByRole('spinbutton',{name:/Bottom obstruction|Obstrucción inferior|Dækning nederst/});
  await bottom.fill('32');
  await bottom.press('Tab');
  assert.equal(await guide.evaluate(node=>node.style.bottom),'32%');
  assert.equal(await guide.locator('.cs-format-subtitle').isVisible(),true);
  assert.equal(await guide.locator('.cs-format-watermark').isVisible(),true);
  if (!route) {
    const top = comparison.getByRole('spinbutton',{name:'Top obstruction (%)'});
    await top.fill('40');
    await top.press('Tab');
    const warning = guide.locator('xpath=../..').locator('.cs-format-warning');
    await warning.waitFor();
    await comparison.getByRole('checkbox').uncheck();
    assert.equal(await warning.isVisible(),false);
    await comparison.getByRole('checkbox').check();
  }
  assert.deepEqual(await pixels(),before);
  await comparison.locator('select').last().selectOption('reels');
  assert.equal(await guide.evaluate(node=>node.style.bottom),'');
  if (output) await comparison.screenshot({path:path.join(output,`format-guides-${route.replace('/','') || 'en'}.png`)});
  await comparison.locator('summary').click();

  const chapter = shots.nth(1).locator('[data-chapter]');
  await chapter.fill('Serving');
  await chapter.press('Tab');
  const chapterJump = dialog.getByRole('button',{name:/^10 s · Serving$/});
  await chapterJump.click();
  assert.equal(await chapter.evaluate(node=>document.activeElement===node),true);
  const frames = shots.nth(1).locator('[data-restore-focus$="-frames"]');
  await frames.fill('301');
  await frames.press('Tab');
  const pacing = dialog.getByRole('list',{name:/Pacing review|Revisión del ritmo|Tempogennemgang/});
  await pacing.getByRole('button',{name:/^10 s · /}).click();
  assert.equal(await target.evaluate(node=>document.activeElement===node),true);
  await frames.fill('300');
  await frames.press('Tab');
  assert.equal(await pacing.isVisible(),false);
  const firstChapter = shots.first().locator('[data-chapter]');
  await firstChapter.fill('serving');
  await firstChapter.press('Tab');
  assert.equal(await pacing.getByRole('listitem').count(),2);
  await firstChapter.fill('');
  await firstChapter.press('Tab');
  assert.equal(await pacing.isVisible(),false);
  if (!route) {
    const beat = shots.nth(1).getByRole('combobox',{name:'Story beat'});
    await beat.selectOption('payoff');
    await pacing.getByText(/Review the payoff/).waitFor();
    const note = shots.nth(1).getByRole('textbox',{name:'Continuity note'});
    await note.fill('Keep the same apron.');
    await note.press('Tab');
    await pacing.getByText(/Keep the same apron/).waitFor();
    await beat.selectOption('');
    await note.fill('');
    await note.press('Tab');
    assert.equal(await pacing.isVisible(),false);
  }
}

async function testSplit(dialog,shots) {
  const first = shots.first();
  const caption = first.getByRole('textbox',{name:'Caption',exact:true});
  const previousCaption = await caption.inputValue();
  const start = first.getByLabel('Caption starts at frame');
  const end = first.getByLabel('Caption ends before frame');
  await caption.fill('An apple & a knife');
  await caption.press('Tab');
  await start.fill('90');
  await start.press('Tab');
  await end.fill('180');
  await end.press('Tab');
  const page = dialog.page();
  const transfer = dialog.locator('details').filter({has:page.getByText('VisualRecipe JSON',{exact:true})});
  const renderCutFrames = async () => {
    const recipe = JSON.parse(await transfer.locator('textarea').inputValue());
    return page.evaluate(value=>{
      const {project} = window.StudioVisualRecipe.compile(value);
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      return [0,29,89,119,120,130,179,180,200].map(frame=>{
        window.CreativeDirector.renderFrame(ctx,project,frame,project.totalFrames,640,360);
        return canvas.toDataURL();
      });
    },recipe);
  };
  const before = await renderCutFrames();
  const captionStyle = first.getByRole('combobox',{name:'Caption appearance'});
  await captionStyle.selectOption('outline');
  assert.notEqual((await renderCutFrames())[3],before[3]);
  await dialog.getByRole('button',{name:'Undo shot edit',exact:true}).click();
  assert.equal(await captionStyle.inputValue(),'');
  const split = first.getByText('Split shot',{exact:true});
  await split.click();
  await first.getByLabel('Cut after this many frames').fill('120');
  await first.getByRole('button',{name:'Create cut',exact:true}).click();
  assert.equal(await shots.count(),4);
  assert.equal(await first.locator('[data-restore-focus$="-frames"]').inputValue(),'120');
  assert.equal(await end.inputValue(),'120');
  assert.equal(await shots.nth(1).getByLabel('Caption starts at frame').inputValue(),'0');
  assert.equal(await shots.nth(1).getByLabel('Caption ends before frame').inputValue(),'60');
  assert.deepEqual(await renderCutFrames(),before);
  if (await transfer.getAttribute('open')===null) await transfer.locator('summary').click();
  const [captions] = await Promise.all([
    page.waitForEvent('download'),transfer.getByRole('button',{name:'Download captions (.vtt)',exact:true}).click()
  ]);
  const subtitles = await fs.readFile(await captions.path(),'utf8');
  assert.match(subtitles,/00:00:03\.000 --> 00:00:04\.000\nAn apple &amp; a knife/);
  assert.match(subtitles,/00:00:04\.000 --> 00:00:06\.000\nAn apple &amp; a knife/);
  if (output) await captions.saveAs(path.join(output,'storyboard.vtt'));
  const id = await shots.nth(1).getAttribute('data-shot');
  const undo = dialog.getByRole('button',{name:'Undo shot edit',exact:true});
  await undo.click();
  assert.equal(await shots.count(),3);
  await dialog.getByRole('button',{name:'Redo shot edit',exact:true}).click();
  assert.equal(await shots.nth(1).getAttribute('data-shot'),id);
  for (let index=0;index<4;index++) await undo.click();
  assert.equal(await caption.inputValue(),previousCaption);
  console.log('PASS undoable shot split preserves total duration and rebases caption windows');
}

function wav(samples,frequency,amplitude=6000) {
  const file = Buffer.alloc(44+2*samples);
  file.write('RIFF');
  file.writeUInt32LE(file.length-8,4);
  file.write('WAVEfmt ',8);
  file.writeUInt32LE(16,16);
  file.writeUInt16LE(1,20);
  file.writeUInt16LE(1,22);
  file.writeUInt32LE(48000,24);
  file.writeUInt32LE(96000,28);
  file.writeUInt16LE(2,32);
  file.writeUInt16LE(16,34);
  file.write('data',36);
  file.writeUInt32LE(2*samples,40);
  for (let i=0;i<samples;i++) file.writeInt16LE(Math.round(amplitude*Math.sin(i*frequency*2*Math.PI/48000)),44+2*i);
  return file;
}

async function testBrandTransfer(browser, page) {
  await page.locator('#cs-storyboard-open').click();
  const source = page.locator('#cs-storyboard');
  const brandPanel = source.locator('details').filter({has:page.getByText('Brand colours',{exact:true})});
  if (await brandPanel.getAttribute('open')===null) await brandPanel.locator(':scope > summary').click();
  const contrast = brandPanel.getByRole('status',{name:'Brand contrast'});
  for (const shade of ['#111111','#eeeeee']) {
    await brandPanel.getByLabel('Background colour').fill(shade);
    await brandPanel.getByLabel('Accent colour').fill(shade);
    const readout = await contrast.textContent();
    assert.match(readout,/renders the accent as #[0-9a-f]{6}/);
    const reported = [...readout.matchAll(/([\d.]+):1/g)].map(match=>Number(match[1]));
    assert.equal(reported.length,2);
    assert.ok(reported.every(ratio=>ratio>=4.5));
  }
  await brandPanel.getByLabel('I own publishing rights to this logo').check();
  const png = await page.evaluate(()=>{
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const context = canvas.getContext('2d');
    context.fillStyle = '#12668c';
    context.fillRect(0,0,16,16);
    return canvas.toDataURL().split(',')[1];
  });
  await brandPanel.getByLabel('Upload PNG logo').setInputFiles({
    name:'brand-fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')
  });
  await brandPanel.getByLabel('Logo',{exact:true}).locator('option').nth(1).waitFor({state:'attached'});
  await brandPanel.getByLabel('Heading font').selectOption('serif');
  await brandPanel.getByRole('button',{name:'Apply brand colours'}).click();
  const [kit] = await Promise.all([
    page.waitForEvent('download'),brandPanel.getByRole('button',{name:'Download brand kit',exact:true}).click()
  ]);
  assert.equal(kit.suggestedFilename(),'brand-kit.acbrand');
  if (output) await kit.saveAs(path.join(output,'brand-kit.acbrand'));
  await source.getByRole('button',{name:'Replace timeline with storyboard',exact:true}).click();
  await source.waitFor({state:'hidden'});
  const expected = await page.evaluate(()=>app.project.visualRecipe.original.brand);
  assert.match(expected.logoAssetId,/^sha256:/);
  const [download] = await Promise.all([
    page.waitForEvent('download'),page.locator('#cs-btn-save-project').click()
  ]);
  const context = await browser.newContext({viewport:{width:1440,height:900}});
  try {
    const target = await context.newPage();
    await target.goto(origin+'/creative-studio/');
    await target.locator('#cs-storyboard-open').waitFor();
    await context.setOffline(true);
    await target.locator('#cs-storyboard-open').click();
    const dialog = target.locator('#cs-storyboard');
    await dialog.getByRole('button',{name:'Add shot',exact:true}).click();
    const panel = dialog.locator('details').filter({has:target.getByText('Brand colours',{exact:true})});
    await panel.locator(':scope > summary').click();
    await panel.getByLabel('Import brand kit or project').setInputFiles({
      name:'brand-source.acstudio',mimeType:'application/zip',buffer:await fs.readFile(await download.path())
    });
    await panel.getByLabel('Logo',{exact:true}).locator('option').nth(1).waitFor({state:'attached'});
    await panel.getByRole('button',{name:'Use template colours',exact:true}).click();
    await panel.getByLabel('Import brand kit or project').setInputFiles({
      name:'brand-kit.acbrand',mimeType:'application/zip',buffer:await fs.readFile(await kit.path())
    });
    await target.waitForFunction(brand=>app.storyboardEditor.recipe.brand?.logoAssetId===brand.logoAssetId,expected);

    await dialog.getByRole('button',{name:'Replace timeline with storyboard',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    const reopened = await target.evaluate(()=>({
      brand:app.project.visualRecipe.original.brand,
      shots:app.project.shots.length,
      logoEmbedded:app.assetBlobs.has(app.project.brandLogoAssetId)
    }));
    assert.deepEqual(reopened,{brand:expected,shots:1,logoEmbedded:true});
    if (output) await save(target,target.locator('#cs-btn-save-project'),'transferred-brand.acstudio');
    await target.locator('#cs-storyboard-open').click();
    await panel.getByText('Local brand library',{exact:true}).click();
    const saved = panel.getByRole('combobox',{name:'Saved brand kits'});
    await panel.getByRole('textbox',{name:'Kit name'}).fill('Offline fixture');
    await panel.getByRole('button',{name:'Save or replace local kit'}).click();
    await saved.getByRole('option',{name:'Offline fixture'}).waitFor({state:'attached'});
    await context.setOffline(false);
    const libraryPage = await context.newPage();
    await libraryPage.goto(origin+'/creative-studio/');
    await libraryPage.locator('#cs-storyboard-open').waitFor();
    await context.setOffline(true);
    await libraryPage.locator('#cs-storyboard-open').click();
    await libraryPage.getByRole('button',{name:'Add shot',exact:true}).click();
    await libraryPage.getByText('Brand colours',{exact:true}).click();
    await libraryPage.getByText('Local brand library',{exact:true}).click();
    const library = libraryPage.getByRole('combobox',{name:'Saved brand kits'});
    await library.selectOption({label:'Offline fixture'});
    await libraryPage.getByRole('button',{name:'Apply saved kit'}).click();
    await libraryPage.waitForFunction(brand=>app.storyboardEditor.recipe.brand?.logoAssetId===brand.logoAssetId,expected);
    await libraryPage.getByRole('button',{name:'Remove saved kit'}).click();
    await library.getByRole('option',{name:'Offline fixture'}).waitFor({state:'detached'});

  } finally {
    await context.close();
  }
  console.log('PASS brand kit and project transfer of font and licensed PNG into a fresh offline draft');
}

async function testAudioReplacement(page) {
  await page.locator('#cs-storyboard-open').click();
  const dialog = page.locator('#cs-storyboard');
  const transfer = dialog.locator('details').filter({has:page.getByText('VisualRecipe JSON',{exact:true})});
  if (await transfer.getAttribute('open')===null) await transfer.locator('summary').click();
  await transfer.getByRole('checkbox',{name:'I own the rights to the selected audio'}).check();
  const input = transfer.getByLabel('Local 48 kHz PCM WAV');
  const files = [['original.wav',48000,440],['replacement.wav',48000,660],['short.wav',24000,880]];
  const asset = transfer.getByRole('combobox',{name:'Audio file',exact:true});
  for (const [index,[name,samples,frequency]] of files.entries()) {
    await input.setInputFiles({name,mimeType:'audio/wav',buffer:wav(samples,frequency)});
    await asset.locator('option').nth(index).waitFor({state:'attached'});
  }
  await asset.selectOption({label:'original.wav'});
  await transfer.getByRole('spinbutton',{name:'Start (seconds)',exact:true}).fill('1');
  await transfer.getByRole('spinbutton',{name:'Fade in (seconds)',exact:true}).fill('0.1');
  await transfer.getByRole('button',{name:'Add audio clip',exact:true}).click();
  await transfer.getByRole('button',{name:'Check mix peaks',exact:true}).click();
  assert.match(await dialog.getByRole('status',{name:'',exact:true}).textContent(),/Mix peak 14\.6%/);
  await input.setInputFiles({name:'overload.wav',mimeType:'audio/wav',buffer:wav(48000,440,30000)});
  await asset.selectOption({label:'overload.wav'});
  await transfer.getByLabel('Audio role').selectOption('music');
  const add = transfer.getByRole('button',{name:'Add audio clip',exact:true});
  await add.click();
  await add.click();
  const tracks = transfer.getByRole('list',{name:'Audio tracks',exact:true});
  assert.equal(await tracks.getByRole('list',{name:'Sound effects',exact:true}).getByRole('listitem').count(),1);
  assert.equal(await tracks.getByRole('list',{name:'Background music',exact:true}).getByRole('listitem').count(),2);
  const timing = tracks.getByRole('list',{name:'Sound effects',exact:true}).locator('.cs-audio-track-timing span');
  const [offset,length] = await timing.evaluate(span=>[span.style.insetInlineStart,span.style.inlineSize]);
  assert.equal(offset,length);
  assert.ok(parseFloat(length)>0);
  await transfer.getByRole('button',{name:'Check mix peaks',exact:true}).click();
  assert.match(await dialog.getByRole('status',{name:'',exact:true}).textContent(),/Lower overlapping clip volumes to avoid clipping/);
  const remove = tracks.getByRole('list',{name:'Background music',exact:true})
    .getByRole('button',{name:'Remove audio clip',exact:true});
  await remove.last().click();
  await remove.last().click();


  const cue = dialog.locator('.cs-storyboard-shot').first().getByRole('combobox',{name:'Reveal title on audio cue'});
  await cue.selectOption({index:1});
  const json = transfer.getByRole('textbox',{name:'Recipe JSON',exact:true});
  const original = JSON.parse(await json.inputValue());
  const source = transfer.getByRole('combobox',{name:'Audio source',exact:true});
  const replace = transfer.getByRole('button',{name:'Replace audio source',exact:true});
  await source.selectOption({label:'short.wav'});
  await replace.click();
  assert.match(await dialog.getByRole('status',{name:'',exact:true}).textContent(),/exceeds the audio file/);
  assert.deepEqual(JSON.parse(await json.inputValue()),original);
  await source.selectOption({label:'replacement.wav'});
  await replace.click();
  let revised = JSON.parse(await json.inputValue());
  assert.notEqual(revised.audio.clips[0].assetId,original.audio.clips[0].assetId);
  assert.deepEqual(revised.audio.clips[0],{...original.audio.clips[0],assetId:revised.audio.clips[0].assetId});
  assert.equal(revised.shots[0].payload.beatClipId,original.audio.clips[0].id);
  await transfer.getByText('Clip waveform',{exact:true}).click();
  assert.match(await transfer.getByText(/Peak after volume and fades/).textContent(),/14\.6484%/);
  const edit = transfer.getByRole('button',{name:'Edit audio clip',exact:true});
  const saveEdit = transfer.getByRole('button',{name:'Save audio edits',exact:true});
  const startTime = transfer.getByRole('spinbutton',{name:'Start (seconds)',exact:true});
  await edit.click();
  assert.equal(await startTime.inputValue(),'1');
  await startTime.fill('12');
  await saveEdit.click();
  assert.match(await dialog.getByRole('status',{name:'',exact:true}).textContent(),/INVALID_BEAT_LINK/);
  assert.deepEqual(JSON.parse(await json.inputValue()),revised);
  await transfer.getByRole('button',{name:'Cancel audio edits',exact:true}).click();
  assert.deepEqual(JSON.parse(await json.inputValue()),revised);
  await edit.click();
  assert.equal(await startTime.inputValue(),'1');
  await transfer.getByRole('spinbutton',{name:'Volume (%)',exact:true}).fill('65');
  await saveEdit.click();
  const edited = JSON.parse(await json.inputValue());
  assert.deepEqual(edited.audio.clips,[{...revised.audio.clips[0],volume:.65}]);
  assert.equal(edited.shots[0].payload.beatClipId,revised.shots[0].payload.beatClipId);
  const stop = transfer.getByRole('button',{name:'Stop audio preview',exact:true});
  await transfer.getByRole('button',{name:'Preview mix from here (10 s)',exact:true}).click();
  await stop.waitFor();
  await page.waitForFunction(()=>app.storyboardEditor.previewContext?.state==='running');
  await stop.click();
  await stop.waitFor({state:'hidden'});

  revised = edited;

  if (output) {
    await dialog.getByRole('button',{name:'Replace timeline with storyboard',exact:true}).click();
    await dialog.waitFor({state:'hidden'});
    await save(page,page.locator('#cs-btn-save-project'),'replaced-audio.acstudio');
    await save(page,page.locator('#cs-btn-export-video'),'replaced-audio.webm');
    const context = await page.context().browser().newContext({viewport:{width:1440,height:900}});
    try {
      const reopened = await context.newPage();
      await reopened.goto(origin+'/creative-studio/');
      await reopened.locator('#cs-storyboard-open').waitFor();
      await context.setOffline(true);
      await reopened.locator('#cs-file-input').setInputFiles(path.join(output,'replaced-audio.acstudio'));
      await reopened.waitForFunction(()=>window.app?.lastOpenedUnpack && app.project.audioClips?.length===1);
      const value = await reopened.evaluate(()=>StudioVisualRecipe.fromProject(app.project));
      assert.deepEqual(value.audio,revised.audio);
      assert.equal(value.shots[0].payload.beatClipId,revised.shots[0].payload.beatClipId);
      await save(reopened,reopened.locator('#cs-btn-export-video'),'replaced-audio-reopened.webm');
    } finally {
      await context.close();
    }
  }
  console.log('PASS audio source replacement, waveform, clip edits, cue validation and mix playback controls');
  if (!await dialog.isVisible()) await page.locator('#cs-storyboard-open').click();
  if (await transfer.getAttribute('open')===null) await transfer.locator('summary').click();
  const pacingRecipe = structuredClone(revised);
  const first = pacingRecipe.shots[0];
  first.payload.content.caption = '';
  delete first.payload.captionWindow;
  pacingRecipe.audio.clips[0].role = 'narration';
  await json.fill(JSON.stringify(pacingRecipe));
  await transfer.getByRole('button',{name:'Validate and stage JSON'}).click();
  const pacing = dialog.getByRole('list',{name:'Pacing review'});
  const firstNote = pacing.getByRole('listitem').filter({has:page.getByRole('button',{name:/^0 s · /})});
  assert.match(await firstNote.textContent(),/gap without narration or captions at 2 s –/);

  first.payload.content.caption = 'The next step';
  first.payload.captionWindow = {startFrame:60,endFrame:first.durationFrames};
  await json.fill(JSON.stringify(pacingRecipe));
  await transfer.getByRole('button',{name:'Validate and stage JSON'}).click();
  assert.equal(await firstNote.filter({hasText:'gap without narration or captions'}).count(),0);
  console.log('PASS pacing identifies the uncovered narration range and respects the caption window');
}

async function run() {
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    for (const [route,width,add,undo,redo,duplicate,remove] of routes) {
      const page = await browser.newPage({ viewport:{width,height:900},hasTouch:route==='da/',reducedMotion:route ? 'reduce' : 'no-preference' });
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
      if (route==='da/') {
        await button('Flyt senere',shots.first()).tap();
        assert.equal(await shots.first().getAttribute('data-shot'),ids[0]);
        await button('Flyt tidligere',shots.nth(1)).tap();
        assert.equal(await shots.first().getAttribute('data-shot'),ids[1]);
      }
      await button(duplicate,shots.first()).click();
      assert.equal(await shots.count(),4);
      if (!route) assert.equal(await dialog.getByText('The previous shot repeats this composition and visible copy.',{exact:false}).count(),1);

      await button(remove,shots.nth(1)).click();
      assert.equal(await shots.count(),3);
      const seconds = shots.first().locator('[data-restore-focus$="-frames"]');
      await seconds.fill('29');
      await seconds.press('Tab');
      assert.match(await dialog.getByRole('status',{name:'',exact:true}).textContent(),/INVALID_TIMING/);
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
        assert.match(await dialog.getByRole('status',{name:'',exact:true}).textContent(),/INVALID_JSON/);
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
      await testFormatAndPacing(page,dialog,shots,route);
      await testTemplatePreview(page,route);
      if (!route) await testSplit(dialog,shots);
      if (!route && output) await testFullResolutionExports(browser,page,dialog);
      await testQuickCreate(page,route);
      assert.deepEqual(errors,[]);
      console.log(`PASS ${route || 'en/'} ${width}px: Quick Create, blank title, Back, six shots, 30 seconds`);
      if (!route) {
        await testStoryboardHandoffs(page);
        await testAudioReplacement(page);
        if (await page.locator('#cs-storyboard').isVisible()) {
          await page.locator('#cs-storyboard').getByRole('button',{name:'Close',exact:true}).click();
        }
        await testBrandTransfer(browser,page);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch(error=>{ console.error(error); process.exitCode=1; });
