const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium, firefox, webkit } = require('playwright');
const { PNG } = require('pngjs');
const output = path.resolve(process.env.PHASE06_EVIDENCE || path.join(os.tmpdir(), 'phase06-gallery-' + process.pid));
const historical = path.resolve(__dirname, '../../reports/creative-studio/visual-quality');
const productFixtures = path.join(historical, 'phase-06/evidence');
const comparisonFixtures = path.join(historical, 'phase-08/creative-production-correction/verification/phase06-gallery');
const characterFixtures = path.join(historical, 'phase-07/svg-review/final-verification/fixtures');
const fixtureDirectories = new Map([
  ['feature-screen.png', productFixtures], ['json-key.png', productFixtures],
  ['csv-row.png', comparisonFixtures], ['json-record.png', comparisonFixtures],
  ['library-spine.png', characterFixtures], ['library-shelf.png', characterFixtures]
]);

function fixture(filename) {
  const directory = process.env.PHASE06_FIXTURES || fixtureDirectories.get(filename);
  assert(directory, 'Unknown historical fixture: ' + filename);
  return path.resolve(directory, filename);
}
const base = process.env.STUDIO_TEST_ORIGIN || 'http://localhost:3000';
const open = '#cs-shot-gallery-open';
const fields = '#cs-shot-gallery-editor';
const canvas = '#cs-canvas';
const browserOptions = { executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] };
const requests = new Map();
const errors = new Set();
const events = [];
const samples = {};
function track(page) {
  page.on('pageerror', error => errors.add('Page: ' + error.message));
  page.on('console', msg => { if (['error','warning'].includes(msg.type())) errors.add(msg.type() + ': ' + msg.text()); });
  page.on('response', response => {
    const req = response.request();
    const key = req.method() + ' ' + response.status() + ' ' + response.url().split('?')[0];
    requests.set(key, (requests.get(key) || 0) + 1);
  });
  page.on('requestfailed', req => {
    const key = req.method() + ' ' + req.failure()?.errorText + ' ' + req.url().split('?')[0];
    requests.set(key, (requests.get(key) || 0) + 1);
  });
}
async function enter(page, prefix = '') {
  track(page);
  await page.goto(base + prefix + '/creative-studio/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.studioApp?.initialized);
}
async function insert(page, intent, purpose = 'all', keyboard = false) {
  await page.locator(open).click();
  await page.locator('#cs-gallery-search').fill(intent);
  await page.locator('#cs-gallery-purpose').selectOption(purpose);
  const card = page.locator('[data-intent="' + intent + '"]');
  if (keyboard) {
    await card.focus();
    await page.keyboard.press('Enter');
  } else await card.click();
  if (['reaction', 'dialogue', 'shoulder', 'freeze'].includes(intent)) {
    await page.evaluate(() => StudioPuppet.prepare());
  }
  events.push({ kind: 'insert', intent, purpose, keyboard });
}
async function edit(page, key, value) {
  await page.locator(fields + ' [data-field="' + key + '"]').fill(value);
  events.push({ kind: 'edit', key, value });
}
async function seek(page, frame) {
  // Use the real timeline input, including its normal event path.
  await page.locator('#cs-timeline-scrubber').evaluate((input, frame) => {
    input.value = frame;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, frame);
}
async function still(page, filename) {
  const uri = await page.locator(canvas).evaluate(canvas => canvas.toDataURL('image/png'));
  const bytes = Buffer.from(uri.split(',')[1], 'base64');
  await fs.writeFile(path.join(output, filename), bytes);
  return bytes;
}
async function download(page, selector, filename) {
  const start = Date.now();
  const pending = page.waitForEvent('download', { timeout: 360000 });
  await page.locator(selector).click();
  const file = await pending;
  await file.saveAs(path.join(output, filename));
  events.push({ kind: 'download', filename, elapsedMs: Date.now() - start, suggested: file.suggestedFilename() });
}
async function reopen(page, filename) {
  const previous = await page.evaluateHandle(() => window.app.project);
  await page.locator('#cs-file-input').setInputFiles(path.join(output, filename));
  await page.waitForFunction(previous => previous !== window.app.project && window.app.lastOpenedUnpack?.project === window.app.project && window.app.project.visualDirection === 'shot-gallery', previous);
  await previous.dispose();
  await page.waitForFunction(() => document.querySelector('#cs-shot-select').options.length === window.app.project.shots.length);
}
async function select(page, index) {
  await page.locator('#cs-shots-list .cs-shot-item').nth(index).locator('[data-shot-title]').click();
  const editor = page.locator(fields);
  if (!await editor.evaluate(el => el.open)) await editor.locator(':scope > summary').click();
}
async function panel(page, selector) {
  const details = page.locator(selector);
  if (!await details.evaluate(el => el.open)) await details.locator(':scope > summary').click();
}

async function typography(page, target, values) {
  await panel(page, '#cs-typography-editor');
  await page.locator('#cs-type-track').selectOption(target);
  for (const [key, value] of Object.entries(values)) {
    const control = page.locator('#cs-type-' + key);
    if (await control.evaluate(el => el.tagName === 'SELECT')) await control.selectOption(String(value));
    else {
      await control.fill(String(value));
      await control.press('Tab');
    }
  }
}

async function motion(page, target, preset, action) {
  await panel(page, '#cs-motion-editor');
  await page.locator('#cs-motion-layer').selectOption(target);
  await page.locator('#cs-motion-start').fill('0');
  await page.locator('#cs-motion-duration').fill('26');
  if (action) {
    await page.locator('#cs-motion-action').selectOption(action);
    await page.locator('#cs-motion-apply-action').click();
    await page.evaluate(() => window.StudioPuppet.prepare());
  } else {
    await page.locator('#cs-motion-preset').selectOption(preset);
    await page.locator('#cs-motion-apply').click();
  }
}

async function measure(page) {
  await page.evaluate(() => {
    const editor = app.layoutEditor;
    if (!editor.receivingGalleryMetrics) {
      const original = editor.afterRender;
      editor.afterRender = function (result) {
        window.galleryMeasurement = result;
        return original.call(this, result);
      };
      editor.receivingGalleryMetrics = true;
    }
  });
}

function comparableMetrics(result) {
  const { textMetrics, warnings } = result;
  const overlaps = [];
  const rows = textMetrics.flatMap(item => item.rows.map(row => ({ id: item.id, ...row })));
  for (const [i, a] of rows.entries()) {
    for (const b of rows.slice(i + 1)) {
      if (a.id !== b.id && Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 &&
          Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1) overlaps.push([a.id, b.id]);
    }
  }
  return { textMetrics, warnings, overlaps };
}

async function confirmFixtureRights(page,slot) {
  const field=page.locator('fieldset').filter({has:page.locator('[data-slot='+slot+']')});
  await field.getByLabel('License identifier',{exact:true}).fill('AnyConverter regression fixture');
  await field.getByLabel('I own publishing rights to this media',{exact:true}).check();
  await field.getByLabel('I reviewed the source license and restrictions',{exact:true}).check();
}

async function main() {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch(browserOptions);
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
  await context.tracing.start({ screenshots: false, snapshots: true, sources: false });
  const page = await context.newPage();
  page.on('dialog', async dialog => {
    errors.add('Dialog: ' + dialog.message());
    console.error('Production editor dialog:', dialog.message());
    await dialog.dismiss();
  });
  await enter(page);
  await page.locator(open).click();
  await page.locator('#cs-gallery-purpose').selectOption('proof');
  await page.locator('[data-intent=statistic]').focus();
  await page.keyboard.press('ArrowRight');
  assert.notEqual(await page.evaluate(() => document.activeElement.dataset.intent), 'statistic');
  await page.keyboard.press('Home');
  await page.waitForFunction(() => document.querySelector('.cs-gallery-thumbnail')?.getContext('2d').getImageData(4,4,1,1).data[3]);
  await page.screenshot({ path: path.join(output, 'gallery-filter.png') });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator(open).evaluate(el => document.activeElement === el), true);
  if (process.env.PHASE06_EVIDENCE) {
    for (const theme of ['light', 'dark']) {
      const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      if (dark !== (theme === 'dark')) await page.locator('#theme-toggle-btn').click();
      await page.locator(open).click();
      await page.locator('#cs-gallery-purpose').selectOption('all');
      const colors = await page.locator('.cs-gallery-card').first().evaluate(el => {
        const text = getComputedStyle(el.querySelector('span')).color;
        return { foreground: text, background: getComputedStyle(el).backgroundColor };
      });
      const luminance = color => color.match(/\d+/g).slice(0, 3).map(Number).map(value => {
        const linear = value / 255;
        return linear <= .04045 ? linear / 12.92 : ((linear + .055) / 1.055) ** 2.4;
      }).reduce((total, value, i) => total + value * [.2126, .7152, .0722][i], 0);
      const levels = Object.values(colors).map(luminance).sort((a, b) => b - a);
      const contrast = (levels[0] + .05) / (levels[1] + .05);
      assert.ok(contrast >= 4.5, theme + ' contrast ' + contrast);
      const lazy = await page.locator('.cs-gallery-thumbnail').evaluateAll(nodes => nodes.filter(node =>
        node.getContext('2d').getImageData(0, 0, 1, 1).data[3]).length);
      events.push({ kind: 'theme-and-lazy-gallery', theme, contrast, drawnAtSample: lazy, galleryCount: 22 });
      await page.screenshot({ path: path.join(output, 'gallery-' + theme + '.png') });
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement.id === 'cs-shot-gallery-open');
    }
  }

  await insert(page, 'hero', 'hook', true);
  await page.locator('#cs-project-title').fill('From CSV to JSON');
  await edit(page, 'eyebrow', 'THE CSV → JSON WORKFLOW');
  await edit(page, 'title', 'From a CSV row to a JSON record');
  await edit(page, 'caption', 'Turn a spreadsheet export into records your app can use.');
  await page.locator('#cs-shot-duration').fill('150');
  await seek(page, 12);
  const untouched = await still(page, 'typography-original.png');
  await typography(page, 'title', { family: 'serif', phrase: 'JSON', spanStyle: 'highlight', effect: 'word', length: 26 });
  await typography(page, 'caption', { startFrame: 12, endFrame: 145, backdrop: 'pattern' });
  await motion(page, 'title', 'fade-rise');
  await seek(page, 12);
  assert.notDeepEqual(await still(page, 'typography-authored.png'), untouched);
  await insert(page, 'feature', 'explain');
  await edit(page, 'title', 'Check the preview');
  await edit(page, 'item0', 'Select JSON');
  await edit(page, 'item1', 'Review the fields');
  await edit(page, 'caption', 'Find the source row for Notebook and keep its ID in view.');
  await seek(page, 230);
  await still(page, 'feature-before-replacement.png');
  await page.locator('[data-slot=visual]').setInputFiles(fixture('feature-screen.png'));
  await page.waitForFunction(() => window.app.project.shots[1].customData.gallery.children.some(node => node.assetId));
  await confirmFixtureRights(page,'visual');
  await still(page, 'feature-after-replacement.png');
  await motion(page, 'visual', 'focus-zoom');

  await insert(page, 'process', 'explain');
  await edit(page, 'title', 'Three steps to a preview');
  await edit(page, 'item0', 'Open your CSV');
  await edit(page, 'item1', 'Select JSON');
  await edit(page, 'item2', 'Check the preview');
  await edit(page, 'caption', 'Start with the CSV export from your spreadsheet.');
  await page.locator('#cs-btn-shot-move-up').click();

  await insert(page, 'before', 'proof');
  await edit(page, 'title', 'Same data, new structure');
  await edit(page, 'item0', 'CSV rows');
  await edit(page, 'item1', 'JSON objects');
  await edit(page, 'caption', 'Notebook keeps the same ID in both formats.');
  if (process.env.PHASE06_EVIDENCE) {
    for (const [slot, filename] of [['visual0', 'csv-row.png'], ['visual1', 'json-record.png']]) {
      await page.locator('[data-slot=' + slot + ']').setInputFiles(fixture(filename));
      await page.waitForFunction(slot => app.project.shots[3].customData.gallery.children.some(node => node.id === slot && node.assetId), slot);
      await confirmFixtureRights(page,slot);
    }
    await motion(page, 'visual0', 'slide');
    await panel(page, '#cs-motion-editor');
    await page.locator('#cs-motion-parent').selectOption('group');
    await page.locator('#cs-motion-layer').selectOption('visual1');
    await page.locator('#cs-motion-parent').selectOption('group');
    await motion(page, 'group', 'focus-zoom');
    await page.locator('#cs-motion-layer').selectOption('visual1');
    await page.locator('#cs-motion-start').fill('48');
    await page.locator('#cs-motion-duration').fill('22');
    await page.locator('#cs-motion-preset').selectOption('reveal');
    await page.locator('#cs-motion-apply').click();
  }

  await insert(page, 'statistic', 'proof');
  await edit(page, 'title', 'A sample inventory');
  await edit(page, 'value', '24');
  await edit(page, 'unit', 'inventory records');
  await edit(page, 'source', 'Source: sample inventory CSV');
  await typography(page, 'value', { effect: 'counter', length: 52 });
  await edit(page, 'caption', 'Twenty-four CSV rows become twenty-four JSON objects.');

  await insert(page, 'reaction', 'story');
  await edit(page, 'title', 'Every row made it');
  await edit(page, 'caption', 'The count matches. Check one ID before saving.');
  await page.locator('[data-blocking=scale]').focus();
  await page.keyboard.press('ArrowRight');

  await motion(page, 'character', null, 'shocked');
  await page.getByLabel('Reaction chirp').check();

  await insert(page, 'shadow', 'suspense');
  await edit(page, 'title', 'The ID still matches');
  await edit(page, 'caption', 'The Notebook record still has item_id I001.');
  await page.locator('[data-slot=prop]').setInputFiles(fixture('json-key.png'));
  await page.waitForFunction(() => app.project.shots[6].customData.gallery.children.some(node => node.id === 'prop' && node.assetId));
  await confirmFixtureRights(page,'prop');
  await motion(page, 'prop', 'reveal');
  await page.getByLabel('Reveal cue').check();
  await page.locator('fieldset').filter({ has: page.locator('[data-slot=prop]') }).locator('[data-blocking=x]').focus();
  await page.keyboard.press('ArrowLeft');

  await insert(page, 'cta', 'payoff');
  await edit(page, 'title', 'Your JSON is ready');
  await edit(page, 'action', 'Download JSON');
  await edit(page, 'caption', 'Save the JSON file and open it in your app.');
  await page.getByLabel('Instrumental backing').check();
  const master = await page.evaluate(() => ({
    title: document.getElementById('cs-project-title').value,
    total: app.totalFrames, fps: app.fps,
    shots: app.project.shots.map(shot => [shot.customData.gallery.intent, shot.startFrame, shot.durationFrames]),
    captions: document.querySelector('#cs-motion-caption-track').childElementCount,
    audio: app.project.audioClips.map(({ clipId, startSample, durationSamples }) => ({ clipId, startSample, durationSamples }))
  }));
  assert.equal(master.total, 1200);
  assert.equal(master.captions, 8);
  assert.equal(master.audio.length, 3);
  assert.equal(await page.locator('.cs-gallery-audio-cue').count(), 2);
  assert.equal(master.shots[1][0], 'process');
  for (const [intent, start, duration] of master.shots) {
    const frame = start + Math.floor(duration / 2);
    samples[intent] = frame;
    await seek(page, frame);
    await still(page, 'master-' + intent + '.png');
  }
  await seek(page, samples.feature);
  await page.screenshot({ path: path.join(output,'production-editor.png') });
  const bounds = await page.locator(canvas).boundingBox();
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 960, JSON.stringify(bounds));
  await download(page, '#cs-btn-save-project', 'product-explainer.acstudio');
  await download(page, '#cs-btn-export-video', 'product-explainer.webm');
  await still(page, 'motion-preview-normal.png');
  await panel(page, '#cs-motion-editor');
  await seek(page, 342);
  const movingPreview = await still(page, 'motion-normal-frame342.png');
  await page.locator('#cs-motion-reduced').check();
  await seek(page, 342);
  assert.notDeepEqual(await still(page, 'motion-reduced-frame342.png'), movingPreview);
  await download(page, '#cs-btn-export-video', 'product-explainer-repeat.webm');
  await context.tracing.stop({ path: path.join(output, 'localhost-trace.zip') });
  await context.close();

  const fresh = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
  const again = await fresh.newPage();
  await enter(again);
  await reopen(again, 'product-explainer.acstudio');
  await seek(again, samples.feature);
  const originalFeature = await fs.readFile(path.join(output, 'master-feature.png'));
  const recoveredFeature = await still(again, 'reopened-feature.png');
  assert.deepEqual(PNG.sync.read(originalFeature).data, PNG.sync.read(recoveredFeature).data);
  await seek(again, 12);
  const originalTypography = await fs.readFile(path.join(output, 'typography-authored.png'));
  assert.deepEqual(PNG.sync.read(await still(again, 'typography-reopened.png')).data, PNG.sync.read(originalTypography).data);
  const randomFrames = [1177, 342, 16, 940, 684, 1177, 342, 16, 940, 684];
  const seekHashes = new Map();
  for (const frame of randomFrames) {
    await seek(again, frame);
    const png = await again.locator(canvas).evaluate(el => el.toDataURL());
    const hash = require('node:crypto').createHash('sha256').update(png).digest('hex');
    if (seekHashes.has(frame)) assert.equal(hash, seekHashes.get(frame));
    seekHashes.set(frame, hash);
  }
  await fs.writeFile(path.join(output, 'random-seek.json'), JSON.stringify(Object.fromEntries(seekHashes), null, 2));
  await select(again, 4);
  assert.equal(await again.locator('[data-field=value]').inputValue(), '24');
  await edit(again, 'title', 'Inventory conversion check');
  await edit(again, 'source', 'Source: sample inventory, revision two');
  await seek(again, samples.statistic);
  await still(again, 'reopened-statistic-edit.png');
  await download(again, '#cs-btn-save-project', 'product-explainer-reopened.acstudio');
  await download(again, '#cs-btn-export-video', 'product-explainer-reopened.webm');
  const broken = await again.evaluate(() => {
    const binary = new Map(app.assetBlobs);
    const visual = app.project.shots[2].customData.gallery.children.find(node => node.id === 'visual');
    binary.delete(visual.assetId);
    const project = { ...app.project,
      audioClips: app.project.audioClips.map(({ pcmData, ...descriptor }) => descriptor) };
    return Array.from(app.archive.package(project, binary));
  });
  await fs.writeFile(path.join(output, 'optional-media-missing.acstudio'), Buffer.from(broken));
  await reopen(again, 'optional-media-missing.acstudio');
  await select(again, 2);
  assert.match(await again.locator('fieldset [role="status"]').textContent(), /Media missing/);
  await seek(again, samples.feature);
  await still(again, 'optional-media-fallback.png');
  await fresh.close();

  const library = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
  const previews = await library.newPage();
  await enter(previews);
  const entries = await previews.evaluate(() => window.StudioShotRegistry.entries.map(({id,purpose}) => ({id,purpose})));
  const exported = new Set(['hero','statistic','process','feature','before','comparison','quote','diagram','product','timeline','testimonial','cta','reaction','shadow']);
  const libshots = [];
  for (const { id, purpose } of entries) {
    await insert(previews, id, purpose);
    await previews.locator('#cs-shot-duration').fill('60');
    const frame = libshots.length * 60 + 30;
    libshots.push({ id, frame });
    await seek(previews, frame);
    await still(previews, 'shot-' + id + '.png');
    if (exported.has(id)) {
      // Export each clip via the normal UI in its own project.
      const clip = await library.newPage();
      await enter(clip);
      await insert(clip, id, purpose);
      await clip.locator('#cs-shot-duration').fill('60');
      await download(clip, '#cs-btn-export-video', 'shot-' + id + '.webm');
      await clip.close();
    }
  }
  await download(previews, '#cs-btn-save-project', 'shot-library.acstudio');
  const libFresh = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const recovered = await libFresh.newPage();
  await enter(recovered);
  await reopen(recovered, 'shot-library.acstudio');
  for (const { id, frame } of libshots) {
    await seek(recovered, frame);
    const bytes = await recovered.locator(canvas).evaluate(canvas => canvas.toDataURL());
    assert.deepEqual(PNG.sync.read(Buffer.from(bytes.split(',')[1], 'base64')).data, PNG.sync.read(await fs.readFile(path.join(output,'shot-' + id + '.png'))).data);
  }
  await measure(recovered);
  const layout = [];
  const longTitle = 'Una revisión más útil: reúna la información y revise la conversión. Ærø, København og blåbær kræver tydelige navne.';
  const fieldsToStress = {
    caption: 'Revisa la información, las fechas y los datos antes de entregar el documento. Gennemgå oplysningerne på Ærø, og gem den færdige fil.',
    source: 'Kilde / fuente: reunión del equipo de revisión en Ærø, København y Málaga, 2026.',
    value: '987654321000', unit: 'registros revisados i København',
    label0: 'Dato original en el archivo', label1: 'Konverteret til det nye format',
    item0: 'Comprueba los números de matrícula y los nombres en blåbær.',
    item1: 'Revisa información de Málaga y København antes de entregar.',
    item2: 'Envíalo al equipo de Ærø para la próxima revisión.'
  };
  for (const ratio of ['16:9','9:16','1:1']) {
    for (const [index, { id, frame }] of libshots.entries()) {
      await select(recovered, index);
      await recovered.getByLabel('Aspect ratio').selectOption(ratio);
      await edit(recovered, 'title', longTitle);
      for (const [field, value] of Object.entries(fieldsToStress)) {
        if (await recovered.locator(fields + ' [data-field="' + field + '"]').count()) await edit(recovered, field, value);
      }
      const mediaControls = await recovered.locator('[data-blocking]').all();
      for (const control of mediaControls) {
        await control.focus();
        await recovered.keyboard.press('End');
      }
      await seek(recovered, frame);
      const dimensions = await recovered.locator(canvas).evaluate(canvas => [canvas.width,canvas.height]);
      const metrics = comparableMetrics(await recovered.evaluate(() => ({
        textMetrics: galleryMeasurement.textMetrics, warnings: galleryMeasurement.warnings
      })));
      layout.push({ ratio,id,dimensions,...metrics });
      if (['feature','comparison','shadow','statistic'].includes(id)) await still(recovered, ratio.replace(':','x') + '-long-' + id + '.png');
    }
  }
  await libFresh.close();
  for (const ratio of ['9:16', '1:1']) {
    const ratioPage = await library.newPage();
    await enter(ratioPage);
    await insert(ratioPage, ratio === '9:16' ? 'statistic' : 'shadow');
    await ratioPage.getByLabel('Aspect ratio').selectOption(ratio);
    await ratioPage.locator('#cs-shot-duration').fill('60');
    await seek(ratioPage, 30);
    await still(ratioPage, 'ratio-' + ratio.replace(':','x') + '.png');
    await download(ratioPage, '#cs-btn-export-video', 'ratio-' + ratio.replace(':','x') + '.webm');
    await ratioPage.close();
  }
  await library.close();
  const phone = await browser.newContext({viewport:{width:375,height:812}, isMobile:true, deviceScaleFactor:1, hasTouch:true});
  const mobile = await phone.newPage();
  await enter(mobile);
  await mobile.locator('#cs-shot-gallery-mobile').tap();
  await mobile.keyboard.press('Escape');
  await mobile.waitForFunction(() => document.activeElement.id === 'cs-shot-gallery-mobile');
  await mobile.locator('#cs-shot-gallery-mobile').tap();
  await mobile.locator('#cs-gallery-search').fill('reaction');
  await mobile.locator('[data-intent=reaction]').tap();
  await mobile.locator(fields + ' [data-field=title]').fill('A readable mobile reaction');
  await mobile.getByLabel('Aspect ratio').selectOption('9:16');
  await mobile.locator('#cs-btn-close-inspector').tap();
  await seek(mobile, 70);
  await mobile.screenshot({path:path.join(output, 'mobile-375.png')});
  await phone.close();

  const baseline = await browser.newPage({ viewport: {width:1440,height:960} });
  await baseline.goto('http://localhost:3001/creative-studio/', { waitUntil: 'domcontentloaded' });
  await baseline.waitForFunction(() => window.app?.initialized);
  assert.equal(await baseline.locator(open).count(), 0);
  await seek(baseline, 60);
  await still(baseline, 'phase05-before.png');
  await baseline.screenshot({ path: path.join(output, 'phase05-editor.png') });
  await baseline.close();

  async function crossCheck(engine, instance) {
    const result = { version: instance.version(), locales: {} };
    for (const [language, name, search] of [['en','Shot gallery','Search shots'],['es','Galería de planos','Buscar planos'],['da','Klipgalleri','Søg efter klip']]) {
      const context = await instance.newContext({viewport:{width:1440,height:960}});
      const localePage = await context.newPage();
      await enter(localePage, language === 'en' ? '' : '/' + language);
      assert.equal(await localePage.locator(open).textContent(), name);
      await localePage.locator(open).click();
      assert.equal(await localePage.getByLabel(search).count(), 1);
      await localePage.getByLabel(search).fill({en:'measured result',es:'dato con medida',da:'maaling'}[language].replace('maaling','måling'));
      await localePage.locator('[data-intent=statistic]').click();
      const [label] = { en:['Value'], es:['Valor'], da:['Værdi'] }[language];
      assert.equal(await localePage.locator('[data-field=value]').inputValue(), '3');
      result.locales[language] = 'gallery search, insertion, value field';
      if (engine === 'chromium' && language !== 'en') await localePage.screenshot({path:path.join(output, 'locale-' + language + '.png')});
      await context.close();
    }
    return result;
  }
  const checked = async (name, instance) => {
    try { return await crossCheck(name, instance); }
    catch (error) { return { failure: error.message }; }
  };
  const browsers = { chromium: await checked('chromium', browser) };
  for (const [name, type] of [['firefox',firefox],['webkit',webkit]]) {
    let instance;
    const options=name==='firefox'&&process.env.PHASE08_FIREFOX_DISABLE_CONTENT_SANDBOX==='1'
      ? {env:{...process.env,MOZ_DISABLE_CONTENT_SANDBOX:'1'},firefoxUserPrefs:{'security.sandbox.content.level':0}}:{};
    try { instance = await type.launch(options); }
    catch (error) { browsers[name] = { unavailable: error.message.split('\n').slice(0, 12).join('\n') }; continue; }
    try { browsers[name] = await checked(name, instance); }
    finally { await instance.close(); }
  }
  await fs.writeFile(path.join(output,'journey.json'), JSON.stringify({
    master, samples, libshots, layout, browsers, events, console: [...errors],
    network: Object.fromEntries(requests)
  }, null, 2));
  await browser.close();
  assert.ok(browsers.chromium.locales, JSON.stringify(browsers.chromium));
}
if (require.main === module) main().catch(error => { console.error(error); process.exit(1); });
module.exports = { output, fixture, enter, insert, edit, seek, still, download, reopen, select, panel, typography, motion, measure };
