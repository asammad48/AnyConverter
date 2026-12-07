'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');

const origin = process.env.STUDIO_ORIGIN || 'http://localhost:3000';

function ownedTone() {
  const samples = 48000;
  const wav = Buffer.alloc(44+samples*2);
  wav.write('RIFF',0);
  wav.writeUInt32LE(wav.length-8,4);
  wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);
  wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(samples,24);
  wav.writeUInt32LE(samples*2,28);
  wav.writeUInt16LE(2,32);
  wav.writeUInt16LE(16,34);
  wav.write('data',36);
  wav.writeUInt32LE(samples*2,40);
  for (let sample=0;sample<samples;sample++) {
    wav.writeInt16LE(Math.round(Math.sin(2*Math.PI*440*sample/samples)*6000),44+sample*2);
  }
  return {name:'original-test-cue.wav',mimeType:'audio/wav',buffer:wav};
}

async function save(page,selector,filename) {
  const [download] = await Promise.all([
    page.waitForEvent('download',{timeout:180000}), page.locator(selector).click()
  ]);
  await download.saveAs(filename);
  assert.equal(await download.failure(),null);
}

async function captureBoundary(page,output,prefix,firstFrame) {
  const scrubber = page.locator('#cs-timeline-scrubber');
  await scrubber.press('Home');
  const pageStep = Math.floor(Number(await scrubber.getAttribute('max'))/10);
  while (Number(await scrubber.inputValue())+pageStep<firstFrame) {
    const before = await scrubber.inputValue();
    await scrubber.press('PageUp');
    if (Number(await scrubber.inputValue())>=firstFrame || before===await scrubber.inputValue()) break;
  }
  for (const frame of [firstFrame,firstFrame+1]) {
    let current = Number(await scrubber.inputValue());
    while (current!==frame) {
      await scrubber.press(current<frame ? 'ArrowRight' : 'ArrowLeft');
      const next = Number(await scrubber.inputValue());
      assert.notEqual(next,current);
      current = next;
    }
    const image = await page.locator('#cs-canvas').evaluate(canvas=>canvas.toDataURL().split(',')[1]);
    await fs.writeFile(path.join(output,`${prefix}-f${frame}-preview.png`),Buffer.from(image,'base64'));
  }
}

async function checkViewports(browser) {
  for (const [route,label,field,add,apply] of [
    ['', 'Trim and shift timeline', 'New length in frames', 'Add shot', 'Apply length change'],
    ['es/', 'Recortar y desplazar la línea de tiempo', 'Nueva duración en fotogramas', 'Añadir toma', 'Aplicar cambio de duración'],
    ['da/', 'Beskær og forskyd tidslinjen', 'Ny længde i billeder', 'Tilføj scene', 'Anvend ny længde']
  ]) {
    const page = await browser.newPage();
    try {
      await page.goto(origin+'/'+route+'creative-studio/');
      await page.locator('#cs-storyboard-open').click();
      const dialog = page.locator('#cs-storyboard');
      await dialog.getByRole('button',{name:add,exact:true}).click();
      await dialog.getByText(label,{exact:true}).click();
      const input = dialog.getByRole('spinbutton',{name:field,exact:true});
      const button = dialog.getByRole('button',{name:apply,exact:true});
      for (const [width,height] of [[320,568],[390,844],[768,1024],[1024,768],[1366,768],[1440,900],[1920,1080]]) {
        await page.setViewportSize({width,height});
        await input.scrollIntoViewIfNeeded();
        const [fieldBox,buttonBox,dialogBox] = await Promise.all([input.boundingBox(),button.boundingBox(),dialog.boundingBox()]);
        const headBoxes = await dialog.locator('.cs-storyboard-resize :is(input,button)').evaluateAll(items=>
          items.map(item=>({x:item.getBoundingClientRect().x,width:item.getBoundingClientRect().width})));
        for (const box of [fieldBox,buttonBox,...headBoxes]) {
          assert.ok(box.x>=dialogBox.x-1 && box.x+box.width<=dialogBox.x+dialogBox.width+1,`${route} ${width}px`);
        }
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      }
    } finally {
      await page.close();
    }
  }
}

async function testMediaMask(browser,output) {
  const context = await browser.newContext({viewport:{width:1440,height:900}});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/creative-studio/');
  await page.locator('#cs-shot-gallery-open').click();
  await page.locator('[data-intent=feature]').click();
  const panel = page.locator('#cs-shot-gallery-editor');
  await panel.locator('[data-slot]').first().setInputFiles({
    name:'original-mask-test.svg',mimeType:'image/svg+xml',
    buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#ecb443"/></svg>')
  });
  await panel.getByText('original-mask-test.svg',{exact:false}).first().waitFor();
  await panel.getByLabel('I own publishing rights to this media',{exact:true}).check();
  await panel.getByLabel('I reviewed the source license and restrictions',{exact:true}).check();
  await panel.getByText('Media treatment',{exact:true}).click();
  await panel.getByRole('combobox',{name:'Fit',exact:true}).selectOption('cover');
  const mask = panel.getByRole('combobox',{name:'Media mask',exact:true});
  await page.locator('#cs-timeline-scrubber').press('End');
  const still = p=>p.locator('#cs-canvas').evaluate(canvas=>canvas.toDataURL());
  const original = await still(page);
  await mask.selectOption('ellipse');
  const elliptical = await still(page);
  assert.notEqual(elliptical,original);
  const move = panel.getByRole('button',{name:'Move media on canvas',exact:true}).first();
  await move.click();
  const stage = page.locator('#cs-canvas');
  await stage.scrollIntoViewIfNeeded();
  const bounds = await stage.boundingBox();
  await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
  await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width*.57,bounds.y+bounds.height/2,{steps:3});
  await page.mouse.up();
  const readX = ()=>page.evaluate(()=>StudioShotComposition.mediaNodes(app.project).find(node=>node.assetId).x);
  assert.equal(await readX(),7);
  await stage.press('ArrowRight');
  assert.equal(await readX(),8);
  await stage.press('Escape');
  assert.equal(await move.getAttribute('aria-pressed'),'false');
  await page.locator('#cs-btn-undo').click();
  assert.equal(await readX(),7);
  await page.locator('#cs-btn-undo').click();
  assert.equal(await readX(),0);
  assert.equal(await still(page),elliptical);
  await page.locator('#cs-btn-undo').click();
  assert.equal(await mask.inputValue(),'rectangle');
  assert.equal(await still(page),original);
  await page.locator('#cs-btn-redo').click();
  assert.equal(await mask.inputValue(),'ellipse');
  assert.equal(await still(page),elliptical);
  const lastFrame = await page.locator('#cs-timeline-scrubber').inputValue();
  await fs.writeFile(path.join(output,`elliptical-mask-f${lastFrame}-preview.png`),Buffer.from(elliptical.split(',')[1],'base64'));
  const archive = path.join(output,'elliptical-mask.acstudio');
  await save(page,'#cs-btn-save-project',archive);
  await save(page,'#cs-btn-export-video',path.join(output,'elliptical-mask.webm'));
  await context.close();

  const recovered = await browser.newContext({viewport:{width:900,height:900}});
  const reopened = await recovered.newPage();
  reopened.on('pageerror',error=>errors.push(error.message));
  await reopened.goto(origin+'/creative-studio/');
  await reopened.locator('#cs-shot-gallery-open').waitFor();
  await recovered.setOffline(true);
  await reopened.locator('#cs-file-input').setInputFiles(archive);
  await reopened.waitForFunction(()=>window.app?.lastOpenedUnpack &&
    StudioShotComposition.mediaNodes(app.project).some(node=>node.treatment?.mask==='ellipse'));
  await reopened.locator('#cs-timeline-scrubber').press('End');
  assert.equal(await still(reopened),elliptical);
  const inspector = reopened.locator('#cs-btn-mobile-inspector');
  if (await inspector.isVisible() && await inspector.getAttribute('aria-expanded')==='false') await inspector.click();
  const recoveredPanel = reopened.locator('#cs-shot-gallery-editor');
  if (await recoveredPanel.getAttribute('open')===null) await recoveredPanel.locator(':scope > summary').click();
  await recoveredPanel.getByText('Media treatment',{exact:true}).click();
  const recoveredMask = recoveredPanel.getByRole('combobox',{name:'Media mask',exact:true});
  assert.equal(await recoveredMask.inputValue(),'ellipse');
  await recoveredMask.selectOption('rectangle');
  const rectangular = await still(reopened);
  assert.equal(rectangular,original);
  await fs.writeFile(path.join(output,`rectangle-mask-offline-f${lastFrame}-preview.png`),Buffer.from(rectangular.split(',')[1],'base64'));
  if (await inspector.isVisible() && await inspector.getAttribute('aria-expanded')==='true') await inspector.click();
  await save(reopened,'#cs-btn-save-project',path.join(output,'rectangle-mask-offline.acstudio'));
  await save(reopened,'#cs-btn-export-video',path.join(output,'rectangle-mask-offline.webm'));
  await recovered.close();
  assert.deepEqual(errors,[]);
  console.log('PASS editable gallery masks, undo/redo, offline pixel recovery and re-export');
}

async function run() {
  const output = process.env.STUDIO_RIPPLE_OUTPUT || await fs.mkdtemp(path.join(os.tmpdir(),'studio-ripple-'));
  await fs.mkdir(output,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
  const errors = [];
  try {
    if (process.env.STUDIO_TRIM_VIEWPORT_ONLY==='1') {
      await checkViewports(browser);
      console.log('PASS localized trim controls at seven viewport sizes');
      return;
    }
    const context = await browser.newContext({viewport:{width:1440,height:900}});
    await context.tracing.start({screenshots:true,snapshots:true});
    const page = await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+'/creative-studio/');
    await page.locator('#cs-storyboard-open').click();
    const dialog = page.locator('#cs-storyboard');
    const buttons = name=>dialog.getByRole('button',{name,exact:true});
    await buttons('Add shot').click();
    await buttons('Add shot').click();
    const shots = dialog.locator('.cs-storyboard-shot');
    const first = shots.first();
    const second = shots.nth(1);
    for (const [shot,title] of [[first,'Before the cue'],[second,'After the cut']]) {
      const headline = shot.locator('[data-restore-focus$="-title"]');
      await headline.fill(title);
      await headline.press('Tab');
    }
    await first.getByRole('textbox',{name:'Caption',exact:true}).fill('Listen for the next cue');
    await first.getByRole('textbox',{name:'Caption',exact:true}).press('Tab');
    await first.getByRole('spinbutton',{name:'Caption starts at frame',exact:true}).fill('210');
    await first.getByRole('spinbutton',{name:'Caption starts at frame',exact:true}).press('Tab');
    const transfer = dialog.getByText('VisualRecipe JSON',{exact:true});
    await transfer.click();
    const json = dialog.getByRole('textbox',{name:'Recipe JSON',exact:true});
    const draft = async () => JSON.parse(await json.inputValue());
    const review = buttons('Review Blender shot plan');
    const approval = buttons('Approve and download Blender shot plan');
    await review.click();
    const reviewPanel = dialog.getByRole('group',{name:'Blender shot plan',exact:true});
    assert.match(await reviewPanel.innerText(),/Before the cue/);
    assert.match(await reviewPanel.innerText(),/After the cut/);
    assert.match(await reviewPanel.innerText(),/Listen for the next cue/);
    await dialog.getByRole('combobox',{name:'Blender camera movement',exact:true}).selectOption('push');
    await approval.waitFor({state:'hidden'});
    await review.click();
    const [planFile] = await Promise.all([page.waitForEvent('download'),approval.click()]);
    const planPath = path.join(output,'approved.blender-shot-plan.json');
    await planFile.saveAs(planPath);
    const plan = JSON.parse(await fs.readFile(planPath,'utf8'));
    assert.equal(plan.durationFrames,600);
    assert.deepEqual(plan.shots.map(shot=>[shot.startFrame,shot.durationFrames,shot.cameraMove]),
      [[0,300,'push'],[300,300,'push']]);
    await dialog.getByRole('checkbox',{name:'I own the rights to the selected audio'}).check();
    await dialog.getByLabel('Local 48 kHz PCM WAV').setInputFiles(ownedTone());
    await dialog.getByRole('combobox',{name:'Audio file',exact:true}).selectOption({label:'original-test-cue.wav'});
    const start = dialog.getByRole('spinbutton',{name:'Start (seconds)',exact:true});
    await start.fill('9.5');
    await buttons('Add audio clip').click();
    await start.fill('11.005');
    await buttons('Add audio clip').click();
    await second.getByRole('combobox',{name:'Reveal title on audio cue'}).selectOption({index:1});
    const summary = first.getByText('Trim and shift timeline',{exact:true});
    const resize = async value => {
      await summary.press('Enter');
      await first.getByRole('spinbutton',{name:'New length in frames'}).fill(String(value));
      await first.getByRole('button',{name:'Apply length change'}).press('Enter');
    };
    const beforeBlocked = await draft();
    await resize(240);
    assert.match(await dialog.getByRole('status',{name:'',exact:true}).textContent(),/An audio clip crosses/);
    assert.deepEqual(await draft(),beforeBlocked);
    const effects = dialog.getByRole('list',{name:'Sound effects',exact:true});
    await effects.getByRole('button',{name:'Remove audio clip',exact:true}).first().click();
    const before = await draft();
    await resize(240);
    const trimmed = await draft();
    assert.equal(trimmed.durationFrames,540);
    assert.equal(trimmed.shots[0].durationFrames,240);
    assert.deepEqual(trimmed.shots[0].payload.captionWindow,{startFrame:210,endFrame:240});
    assert.deepEqual(trimmed.shots[1],before.shots[1]);
    assert.deepEqual(trimmed.audio.clips,[{...before.audio.clips[0],startSample:432240}]);
    assert.equal(await summary.evaluate(element=>element===document.activeElement),true);
    await buttons('Undo shot edit').click();
    assert.deepEqual(await draft(),before);
    await buttons('Redo shot edit').click();
    assert.deepEqual(await draft(),trimmed);
    const position = effects.getByRole('slider',{name:'Move audio clip by frame',exact:true});
    await position.press('Home');
    assert.match(await dialog.getByRole('status',{name:'',exact:true}).textContent(),/INVALID_BEAT_LINK/);
    assert.equal(await position.inputValue(),'271');
    assert.deepEqual(await draft(),trimmed);
    await position.press('ArrowRight');
    assert.equal(await position.evaluate(element=>element===document.activeElement),true);
    assert.deepEqual((await draft()).audio.clips,[{...trimmed.audio.clips[0],startSample:435200}]);
    await buttons('Undo shot edit').click();
    assert.deepEqual(await draft(),trimmed);
    await second.getByText('Timed caption segments',{exact:true}).click();
    const segments = second.getByRole('textbox',{name:'Caption segments by frame'});
    await segments.fill('0-45 | Listen for the tone.\n45-100 | Now the title is visible.');
    await second.getByRole('button',{name:'Apply caption segments'}).click();
    await second.getByText('Timed caption segments',{exact:true}).click();
    await second.getByRole('textbox',{name:'Timed caption emphasis'}).fill('50-70 | title');
    await second.getByRole('button',{name:'Apply timed emphasis'}).click();
    const beforeSplit = await draft();
    await second.getByText('Split shot',{exact:true}).click();
    await second.getByLabel('Cut after this many frames').fill('60');
    await second.getByRole('button',{name:'Create cut',exact:true}).click();
    const authored = await draft();
    assert.equal(authored.durationFrames,trimmed.durationFrames);
    assert.deepEqual(authored.audio,trimmed.audio);
    assert.deepEqual(authored.shots.slice(1).map(shot=>shot.payload.beatClipId),
      Array(2).fill(trimmed.shots[1].payload.beatClipId));
    assert.deepEqual(authored.shots[2].payload.captionSegments,[
      {startFrame:0,endFrame:40,text:'Now the title is visible.'}
    ]);
    assert.deepEqual(authored.shots[2].payload.captionEmphasis,[{startFrame:0,endFrame:10,text:'title'}]);
    const beforeAfter = await page.evaluate(([before,after])=>{
      const resources = app.storyboardEditor.resources();
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      return [before,after].map(recipe=>{
        const {project} = StudioVisualRecipe.compile(recipe,resources);
        return [269,270,271,284,299,300,339,340].map(frame=>{
          CreativeDirector.renderFrame(canvas.getContext('2d'),project,frame,project.totalFrames,640,360);
          return canvas.toDataURL();
        });
      });
    },[beforeSplit,authored]);
    assert.deepEqual(beforeAfter[0],beforeAfter[1]);
    const [vtt] = await Promise.all([page.waitForEvent('download'),buttons('Download captions (.vtt)').click()]);
    await vtt.saveAs(path.join(output,'linked-split.vtt'));
    assert.match(await fs.readFile(path.join(output,'linked-split.vtt'),'utf8'),
      /00:00:10\.000 --> 00:00:11\.333\nNow the title is visible/);
    await buttons('Replace timeline with storyboard').click();
    await dialog.waitFor({state:'hidden'});
    const archive = path.join(output,'trimmed.acstudio');
    await save(page,'#cs-btn-save-project',archive);
    await captureBoundary(page,output,'trimmed',239);
    await save(page,'#cs-btn-export-video',path.join(output,'trimmed.webm'));
    await context.tracing.stop({path:path.join(output,'authoring-trace.zip')});
    await context.close();

    const recovered = await browser.newContext({viewport:{width:900,height:900}});
    const reopened = await recovered.newPage();
    reopened.on('pageerror',error=>errors.push(error.message));
    await reopened.goto(origin+'/creative-studio/');
    await reopened.locator('#cs-storyboard-open').waitFor();
    await recovered.setOffline(true);
    await reopened.locator('#cs-file-input').setInputFiles(archive);
    await reopened.waitForFunction(()=>window.app?.lastOpenedUnpack && app.project.audioClips?.length===1);
    assert.deepEqual(await reopened.evaluate(()=>StudioVisualRecipe.fromProject(app.project)),authored);
    await reopened.locator('#cs-storyboard-open').click();
    const reopenedDialog = reopened.locator('#cs-storyboard');
    const edit = reopenedDialog.locator('.cs-storyboard-shot').first();
    await edit.getByText('Trim and shift timeline',{exact:true}).click();
    await edit.getByRole('spinbutton',{name:'New length in frames'}).fill('270');
    await edit.getByRole('button',{name:'Apply length change'}).click();
    await reopenedDialog.getByRole('button',{name:'Replace timeline with storyboard'}).click();
    await reopenedDialog.waitFor({state:'hidden'});
    const changed = await reopened.evaluate(()=>StudioVisualRecipe.fromProject(app.project));
    assert.equal(changed.durationFrames,570);
    assert.equal(changed.shots[0].durationFrames,270);
    assert.deepEqual(changed.shots.slice(1),authored.shots.slice(1));
    assert.deepEqual(changed.audio.clips,[{...trimmed.audio.clips[0],startSample:480240}]);
    await save(reopened,'#cs-btn-save-project',path.join(output,'extended-offline.acstudio'));
    await captureBoundary(reopened,output,'extended-offline',269);
    await save(reopened,'#cs-btn-export-video',path.join(output,'extended-offline.webm'));
    await reopened.locator('#cs-storyboard-open').click();
    const head = reopenedDialog.locator('.cs-storyboard-shot').nth(1);
    await head.getByText('Trim and shift timeline',{exact:true}).click();
    await head.getByRole('spinbutton',{name:'Frames to remove from the start'}).fill('20');
    await head.getByRole('button',{name:'Trim start and shift timeline'}).click();
    await reopenedDialog.getByRole('button',{name:'Replace timeline with storyboard'}).click();
    await reopenedDialog.waitFor({state:'hidden'});
    const headTrimmed = await reopened.evaluate(()=>StudioVisualRecipe.fromProject(app.project));
    assert.equal(headTrimmed.durationFrames,550);
    assert.deepEqual(headTrimmed.shots[1].payload.motionWindow,{offset:20,duration:300});
    assert.deepEqual(headTrimmed.shots[1].payload.captionSegments,[
      {startFrame:0,endFrame:25,text:'Listen for the tone.'},
      {startFrame:25,endFrame:40,text:'Now the title is visible.'}
    ]);
    assert.equal(headTrimmed.audio.clips[0].startSample,448240);
    assert.deepEqual(headTrimmed.shots[2],changed.shots[2]);
    await save(reopened,'#cs-btn-save-project',path.join(output,'start-trimmed-offline.acstudio'));
    await save(reopened,'#cs-btn-export-video',path.join(output,'start-trimmed-offline.webm'));

    assert.deepEqual(errors,[]);
    await recovered.close();
    await checkViewports(browser);
    await testMediaMask(browser,output);
    console.log('PASS keyboard ripple, atomic rejection, caption trim, exact audio sample shift, undo/redo and offline archive edit');
    console.log(output);
  } finally {
    await browser.close();
  }
}
run().catch(error=>{ console.error(error); process.exitCode=1; });
