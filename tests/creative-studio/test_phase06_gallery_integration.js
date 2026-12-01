const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium, firefox, webkit } = require('playwright');
const { PNG } = require('pngjs');
const {
  output, enter, insert, edit, seek, still, download, reopen, select, panel, typography, motion, measure
} = require('./test_phase06_gallery_browser');

const viewport = { width: 1440, height: 960 };
const browserOptions = { executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] };
const matte = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="144"><rect width="256" height="144" fill="black"/><ellipse cx="128" cy="72" rx="75" ry="54" fill="white"/></svg>');
const shotStarts = page => page.evaluate(() => app.project.shots.map(shot => shot.startFrame));

async function metrics(page) {
  return page.evaluate(() => ({
    motion: [...window.galleryMeasurement.motion],
    geometry: [...window.galleryMeasurement.motionGeometry],
    nodeText: window.galleryMeasurement.textMetrics
  }));
}

async function confirmFixtureRights(page, slot) {
  const media = page.locator('[data-slot="' + slot + '"]').locator('xpath=ancestor::fieldset[1]');
  await media.getByLabel('I own publishing rights to this media', { exact:true }).check();
  await media.getByLabel('I reviewed the source license and restrictions', { exact:true }).check();
}

async function characterComposition(browser) {
  const page = await browser.newPage({ viewport, acceptDownloads: true });
  await enter(page);
  await measure(page);
  const scenes = [
    ['reaction', 'Where does this book go?', 'The book needs a shelf. Its spine holds the clue.', 'shocked'],
    ['dialogue', '“Which shelf?”', '“Start with the letters on the spine.”', 'talk'],
    ['shoulder', 'Read the spine label', 'QK means botany. Then look for 47.', 'point'],
    ['freeze', 'Botany, shelf 47', 'Match the spine to the shelf marker.', 'excited']
  ];
  for (const [id, title, caption, action] of scenes) {
    await insert(page, id);
    await edit(page, 'title', title);
    await edit(page, 'caption', caption);
    await motion(page, 'character', 'scale-pop');
    await motion(page, 'character', null, action);
    await page.locator('#cs-shot-duration').fill('90');
    if (id === 'reaction') await page.getByLabel('Reaction chirp').check();
    if (id === 'dialogue') await motion(page, 'reply', null, 'blink');
    if (id === 'shoulder') {
      await page.locator('[data-slot=prop]').setInputFiles(path.join(output, 'library-spine.png'));
      await page.waitForFunction(() => app.project.shots[app.activeShotIndex].customData.gallery.children.some(node => node.id === 'prop' && node.assetId));
      await confirmFixtureRights(page, 'prop');
    }
  }
  if (process.env.PHASE06_EVIDENCE) {
    await insert(page, 'before', 'proof');
    await edit(page, 'title', 'Match the spine to the shelf');
    await edit(page, 'label0', 'Book spine');
    await edit(page, 'label1', 'Shelf marker');
    await edit(page, 'item0', 'QK 47');
    await edit(page, 'item1', 'QK 40–49');
    await edit(page, 'caption', 'QK 47 belongs in this Botany section.');
    for (const [slot, file] of [['visual0', 'library-spine.png'], ['visual1', 'library-shelf.png']]) {
      await page.locator('[data-slot=' + slot + ']').setInputFiles(path.join(output, file));
      await page.waitForFunction(slot => app.project.shots[app.activeShotIndex].customData.gallery.children.some(node => node.id === slot && node.assetId), slot);
      await confirmFixtureRights(page, slot);
    }
    await page.locator('#cs-shot-duration').fill('90');
    await seek(page, (await shotStarts(page)).at(-1) + 48);
    await still(page, 'library-shelf-payoff.png');
  }
  await page.locator('#cs-project-title').fill('The Library Return');
  const frames = (await shotStarts(page)).map(start => start + 14);
  const proof = [];
  for (const [index, [id, , , action]] of scenes.entries()) {
    await seek(page, frames[index]);
    const result = await metrics(page);
    const character = result.motion.find(([name]) => name === 'character');
    assert.equal(character[1].action, action);
    assert.ok(result.geometry.find(([name]) => name === 'character')[1].anchor.every(Number.isFinite));
    proof.push({ id, frame: frames[index], action, result });
    await still(page, 'rig-' + id + '.png');
  }
  await download(page, '#cs-btn-save-project', 'library-return.acstudio');
  await download(page, '#cs-btn-export-video', 'library-return.webm');
  await page.close();

  const fresh = await browser.newPage({ viewport, acceptDownloads: true });
  await enter(fresh);
  await measure(fresh);
  await reopen(fresh, 'library-return.acstudio');
  await fresh.evaluate(() => StudioPuppet.prepare(app.assetBlobs.get(StudioPuppet.asset.id)));
  for (const item of proof) {
    await seek(fresh, item.frame);
    assert.deepEqual(await metrics(fresh), item.result);
    assert.deepEqual(await still(fresh, 'rig-reopened-' + item.id + '.png'), await fs.readFile(path.join(output, 'rig-' + item.id + '.png')));
  }
  await select(fresh, 2);
  await panel(fresh, '#cs-motion-editor');
  await fresh.locator('#cs-motion-layer').selectOption('character');
  await fresh.locator('#cs-motion-property').selectOption('eyeDirection');
  await fresh.locator('#cs-motion-add-track').click();
  await fresh.locator('#cs-motion-value').fill('0.8');
  await fresh.locator('#cs-motion-value').press('Tab');
  await seek(fresh, frames[2]);
  const gaze = await still(fresh, 'rig-gaze-edited.png');
  const originalGaze = await fs.readFile(path.join(output, 'rig-shoulder.png'));
  assert.notDeepEqual(PNG.sync.read(gaze).data, PNG.sync.read(originalGaze).data);
  await download(fresh, '#cs-btn-export-video', 'library-return-edited.webm');
  const asset = await fresh.evaluate(() => app.project.assets.find(item => item.id === StudioPuppet.asset.id));
  assert.ok(asset);
  await fs.writeFile(path.join(output, 'rig-identity.json'), JSON.stringify({ asset, proof }, null, 2));

  // Import a fixture with an unsupported external child property through the native file control.
  const invalid = await fresh.evaluate(() => {
    const shot = app.project.shots[0];
    const data = shot.customData.gallery;
    const invalidChild = { ...data.children[0], remoteScript: 'unsupported' };
    const invalidShot = { ...shot, customData: { ...shot.customData, gallery: { ...data, children: [invalidChild, ...data.children.slice(1)] } } };
    const invalidDocument = { ...app.project, shots: [invalidShot, ...app.project.shots.slice(1)] };
    return Array.from(app.archive.package(invalidDocument, app.assetBlobs));
  });
  await fs.writeFile(path.join(output, 'invalid-gallery-field.acstudio'), Buffer.from(invalid));
  await reopen(fresh, 'invalid-gallery-field.acstudio');
  assert.match(await fresh.locator('#cs-shot-gallery-editor').textContent(), /unsupported|damaged/i);
  await fresh.close();
}

async function mixedTransitions(browser) {
  const page = await browser.newPage({ viewport, acceptDownloads: true });
  await enter(page);
  const existing = await page.evaluate(() => app.project.shots.length);
  await page.locator('#cs-shot-gallery-open').click();
  await page.locator('#cs-gallery-target').selectOption('append');
  await page.locator('[data-intent=reveal]').click();
  await motion(page, 'prop', 'scale-pop');
  await typography(page, 'caption', { startFrame: 3, endFrame: 65 });
  await page.getByLabel('Reveal cue').check();
  await panel(page, '#cs-transition-editor');
  await page.locator('#cs-transition-join').selectOption(String(existing));
  const assertions = {};
  for (const [name, type, mask] of [['hard-cut','cut'], ['fade','fade'], ['wipe','wipe'],
    ['rounded-matte','shape','rounded'], ['image-matte','shape','image'], ['shared','shared']]) {
    await page.locator('#cs-transition-type').selectOption(type);
    if (name === 'wipe') await page.locator('#cs-transition-direction').selectOption('up');
    if (mask) await page.locator('#cs-transition-mask').selectOption(mask);
    if (mask === 'image') {
      await page.locator('#cs-transition-image').setInputFiles({ name:'audit-matte.svg', mimeType:'image/svg+xml', buffer:matte });
      await page.waitForFunction(() => app.project.transitions.some(join => join.matteId && StudioMaskEngine.hasImage(join)));
    }
    if (type === 'shared') {
      for (const side of ['from','to']) {
        const id = page.locator('#cs-transition-' + side + '-sharedId');
        await id.fill('shared-library-marker');
        await id.press('Tab');
      }
    }
    const start = (await shotStarts(page))[existing];
    await seek(page, start + (type === 'cut' ? 0 : 8));
    await still(page, 'mixed-' + name + '.png');
    assertions[name] = await page.evaluate(() => ({
      time: app.currentFrame, frames: app.totalFrames,
      transition: StudioTransitionEngine.at(app.project, app.currentFrame).join?.type || 'cut',
      cue: app.project.audioClips.find(clip => clip.clipId === 'gallery-reveal')?.startSample
    }));
    assert.equal(assertions[name].transition, type);
  }
  await seek(page, (await shotStarts(page))[existing] + 12);
  const normal = await still(page, 'mixed-motion-normal.png');
  await panel(page, '#cs-motion-editor');
  await page.locator('#cs-motion-reduced').check();
  await seek(page, (await shotStarts(page))[existing] + 12);
  assert.notDeepEqual(await still(page, 'mixed-motion-reduced.png'), normal);
  await download(page, '#cs-btn-save-project', 'mixed-transitions.acstudio');
  await download(page, '#cs-btn-export-video', 'mixed-transitions.webm');
  await fs.writeFile(path.join(output, 'mixed-transitions.json'), JSON.stringify(assertions, null, 2));
  await page.close();
}

async function browserCoverage(name, type, options) {
  let browser;
  try {
    browser = await type.launch(options);
  } catch (error) {
    return { launch: 'blocked', reason: error.message.split('\n').slice(0, 12).join('\n') };
  }
  const result = { version: browser.version(), checks: {} };
  try {
    const page = await browser.newPage({ viewport, acceptDownloads: true });
    page.on('dialog', async dialog => {
      result.exportDialog = dialog.message();
      await dialog.dismiss();
    });
    await enter(page);
    await insert(page, 'feature');
    await edit(page, 'title', 'Ærø y Málaga');
    await page.locator('[data-slot=visual]').setInputFiles(path.join(output, 'feature-screen.png'));
    await page.waitForFunction(() => app.project.shots[0].customData.gallery.children.some(node => node.assetId));
    await confirmFixtureRights(page, 'visual');
    await typography(page, 'title', { family:'serif', effect:'word' });
    await motion(page, 'visual', 'focus-zoom');
    await page.locator('#cs-shot-duration').fill('60');
    await seek(page, 24);
    result.checks.authoring = 'media, typography, motion';
    const original = await still(page, 'browser-' + name + '.png');
    await download(page, '#cs-btn-save-project', 'browser-' + name + '.acstudio');
    const fresh = await browser.newPage({ viewport, acceptDownloads: true });
    fresh.on('dialog', async dialog => {
      result.exportDialog = dialog.message();
      await dialog.dismiss();
    });
    await enter(fresh);
    await reopen(fresh, 'browser-' + name + '.acstudio');
    await seek(fresh, 24);
    const recovered = await still(fresh, 'browser-' + name + '-reopened.png');
    assert.deepEqual(PNG.sync.read(recovered).data, PNG.sync.read(original).data);
    result.checks.recovery = 'pixel-identical';
    const capability = await fresh.evaluate(() => ({ VideoEncoder: typeof VideoEncoder, AudioEncoder: typeof AudioEncoder, MediaRecorder: typeof MediaRecorder }));
    result.native = capability;
    const pending = fresh.waitForEvent('download', { timeout: 15000 });
    await fresh.locator('#cs-btn-export-video').click();
    try {
      const exportFile = await pending;
      const extension = path.extname(exportFile.suggestedFilename());
      await exportFile.saveAs(path.join(output, 'browser-' + name + extension));
      result.checks.export = 'downloaded ' + extension;
    } catch (error) {
      result.checks.export = 'blocked: ' + (result.exportDialog || error.message.split('\n').slice(0, 12).join('\n'));
    }
  } catch (error) {
    result.failure = error.message.slice(0, 1200);
  } finally {
    await browser.close();
  }
  return result;
}

async function main() {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch(browserOptions);
  await characterComposition(browser);
  if (process.env.PHASE06_CHARACTER_ONLY) {
    await browser.close();
    return;
  }
  await mixedTransitions(browser);
  await browser.close();
  const matrix = {};
  for (const [name, type] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]]) {
    const options = name === 'chromium' ? browserOptions : {};
    if (name === 'webkit' && process.env.WEBKIT_PATH) options.executablePath = process.env.WEBKIT_PATH;
    matrix[name] = await browserCoverage(name, type, options);
  }
  await fs.writeFile(path.join(output, 'browser-compatibility.json'), JSON.stringify(matrix, null, 2));
  assert.ok(matrix.chromium?.checks?.export?.startsWith('downloaded'));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
