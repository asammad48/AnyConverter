const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { chromium, firefox, webkit } = require('playwright');
const { PNG } = require('pngjs');
const output = path.resolve('reports/creative-studio/visual-quality/phase-06/evidence');
const base = 'http://localhost:3000';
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
  const pending = page.waitForEvent('download', { timeout: 120000 });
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
  if (!await editor.evaluate(el => el.open)) await editor.locator('summary').click();
}
async function main() {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch(browserOptions);
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
  await context.tracing.start({ screenshots: false, snapshots: true, sources: false });
  const page = await context.newPage();
  page.on('dialog', async dialog => { errors.add('Dialog: ' + dialog.message()); await dialog.dismiss(); });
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

  await insert(page, 'hero', 'hook', true);
  await page.locator('#cs-project-title').fill('From CSV to JSON');
  await edit(page, 'eyebrow', 'THE CSV → JSON WORKFLOW');
  await edit(page, 'title', 'A better route for your data');
  await edit(page, 'caption', 'Turn a spreadsheet export into records your app can use.');
  await page.locator('#cs-shot-duration').fill('150');
  await insert(page, 'feature', 'explain');
  await edit(page, 'title', 'Check the preview');
  await edit(page, 'item0', 'Select JSON');
  await edit(page, 'item1', 'Review the fields');
  await edit(page, 'caption', 'Check the field names and structure before saving.');
  await seek(page, 230);
  await still(page, 'feature-before-replacement.png');
  await page.locator('[data-slot=visual]').setInputFiles(path.join(output, 'feature-screen.png'));
  await page.waitForFunction(() => window.app.project.shots[1].customData.gallery.children.some(node => node.assetId));
  await still(page, 'feature-after-replacement.png');

  await insert(page, 'process', 'explain');
  await edit(page, 'title', 'Choose, convert, save');
  await edit(page, 'item0', 'Open your CSV');
  await edit(page, 'item1', 'Select JSON');
  await edit(page, 'item2', 'Check the preview');
  await edit(page, 'caption', 'Start with the CSV export from your spreadsheet.');
  await page.locator('#cs-btn-shot-move-up').click();

  await insert(page, 'before', 'proof');
  await edit(page, 'title', 'Same data, new structure');
  await edit(page, 'item0', 'CSV rows');
  await edit(page, 'item1', 'JSON objects');
  await edit(page, 'caption', 'Each row becomes a JSON object with named fields.');

  await insert(page, 'statistic', 'proof');
  await edit(page, 'title', 'A sample inventory');
  await edit(page, 'value', '24');
  await edit(page, 'unit', 'inventory records');
  await edit(page, 'source', 'Source: 24-row demonstration file');
  await edit(page, 'caption', 'Twenty-four CSV rows become twenty-four JSON objects.');

  await insert(page, 'reaction', 'story');
  await edit(page, 'title', 'Did we keep every row?');
  await edit(page, 'caption', 'The parrot checks the count before handing it off.');
  await page.locator('[data-blocking=scale]').focus();
  await page.keyboard.press('ArrowRight');

  await page.getByLabel('Reaction chirp').check();

  await insert(page, 'shadow', 'suspense');
  await edit(page, 'title', 'Check the field names');
  await edit(page, 'caption', 'JSON keys are the labels you checked in the preview.');
  await page.locator('[data-slot=prop]').setInputFiles(path.join(output, 'json-key.png'));
  await page.waitForFunction(() => app.project.shots[6].customData.gallery.children.some(node => node.id === 'prop' && node.assetId));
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
  const layout = [];
  const longTitle = 'Reveal a more useful way to prepare and review structured information before handing the final document to another team.';
  for (const ratio of ['16:9','9:16','1:1']) {
    for (const [index, { id, frame }] of libshots.entries()) {
      await select(recovered, index);
      await recovered.getByLabel('Aspect ratio').selectOption(ratio);
      await edit(recovered, 'title', longTitle);
      await seek(recovered, frame);
      const dimensions = await recovered.locator(canvas).evaluate(canvas => [canvas.width,canvas.height]);
      layout.push({ ratio,id,dimensions });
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
      await localePage.getByLabel(search).fill('statistic');
      await localePage.locator('[data-intent=statistic]').click();
      const [label] = { en:['Value'], es:['Valor'], da:['Værdi'] }[language];
      assert.equal(await localePage.getByLabel(label, { exact:true }).inputValue(), '3');
      result.locales[language] = 'gallery search, insertion, value field';
      if (engine === 'chromium' && language !== 'en') await localePage.screenshot({path:path.join(output, 'locale-' + language + '.png')});
      await context.close();
    }
    return result;
  }
  const browsers = { chromium: await crossCheck('chromium', browser) };
  for (const [name, type] of [['firefox',firefox],['webkit',webkit]]) {
    let instance;
    try { instance = await type.launch(); }
    catch (error) { browsers[name] = { unavailable: error.message.split('\n')[0] }; continue; }
    try { browsers[name] = await crossCheck(name, instance); }
    finally { await instance.close(); }
  }
  await fs.writeFile(path.join(output,'journey.json'), JSON.stringify({
    master, samples, libshots, layout, browsers, events, console: [...errors],
    network: Object.fromEntries(requests)
  }, null, 2));
  await browser.close();
}
main().catch(error => { console.error(error); process.exit(1); });
