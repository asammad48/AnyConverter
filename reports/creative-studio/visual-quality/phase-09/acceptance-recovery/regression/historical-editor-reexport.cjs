const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const { chromium } = require('playwright-core');

const origin = process.env.RECOVERY_ORIGIN || 'http://127.0.0.1:3000';
const historical = 'reports/creative-studio/visual-quality/phase-07';
const output = path.resolve(process.env.RECOVERY_MEDIA_OUTPUT || '/tmp/ac-recovery-production');
const names = process.argv.slice(2);
const variants = [
  ...['16x9', '9x16', '1x1'].map(aspect => [
    'phase06-' + aspect, 'final-acceptance-verification/phase06/exports/phase06-' + aspect
  ]),
  ...['16x9', '9x16', '1x1'].map(aspect => [
    'media-feature-' + aspect, 'final-editorial/exports/media-feature-' + aspect
  ]),
  ['password-safety', 'targeted-review/exports/password-safety'],
  ['parrot-1x1', 'final-editorial/exports/parrot-1x1']
];

async function editor(browser, errors) {
  const initStarted = performance.now();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ kind: 'page', message: error.message }));
  page.on('console', message => {
    if (message.type() === 'error') errors.push({ kind: 'console', message: message.text() });
  });
  page.on('dialog', async dialog => {
    errors.push({ kind: 'dialog', message: dialog.message() });
    await dialog.dismiss();
  });
  await page.goto(origin + '/creative-studio/');
  await page.waitForFunction(() => window.app?.initialized);
  await page.evaluate(() => {
    const adapter = app.renderAdapter;
    const render = adapter.render.bind(adapter);
    adapter.render = (project, options, onProgress) => render(project, options, progress => {
      window.recoveryExportProgress = progress;
      onProgress?.(progress);
    });
  });
  const readyMs = Math.round(performance.now() - initStarted);
  await context.setOffline(true);
  return { context, page, readyMs };
}

async function openProject(page, file) {
  const started = performance.now();
  await page.locator('#cs-file-input').setInputFiles(file);
  await page.waitForFunction(() => app.lastOpenedUnpack && app.totalFrames > 0);
  await page.waitForFunction(() => !app.pendingMediaPreview);
  const plan = await page.evaluate(() => ({
    frames: app.totalFrames,
    size: [app.project.canvas.width, app.project.canvas.height],
    rate: [app.project.canvas.fpsNumerator, app.project.canvas.fpsDenominator],
    shots: app.project.shots.map(shot => ({
      id: shot.id, start: shot.startFrame, duration: shot.durationFrames, title: shot.headline,
      galleryTitle: shot.customData?.gallery?.children?.find(node => node.id === 'title')?.value
    })),
    audioClips: app.project.audioClips?.length,
    assets: [...app.lastOpenedUnpack.assets.keys()].sort()
  }));
  return { plan, reopenMs: Math.round(performance.now() - started) };
}

function browserRssKiB(rootPid) {
  const rows = execFileSync('ps', ['-eo', 'pid=,ppid=,rss='], { encoding: 'utf8' })
    .trim().split('\n').map(line => line.trim().split(/\s+/).map(Number));
  const descendants = new Set([rootPid]);
  let changed = true;
  while (changed) {
    const previous = descendants.size;
    for (const [pid, parent] of rows) if (descendants.has(parent)) descendants.add(pid);
    changed = previous !== descendants.size;
  }
  return rows.reduce((sum, [pid, , rss]) => sum + (descendants.has(pid) ? rss : 0), 0);
}

async function download(page, selector, target) {
  const started = performance.now();
  const timeout = selector === '#cs-btn-export-video' ? Number(process.env.RECOVERY_EXPORT_TIMEOUT_MS || 180000) : 180000;
  const pending = page.waitForEvent('download', { timeout });
  await page.locator(selector).click();
  const download = await pending;
  assert.equal(await download.failure(), null);
  await download.saveAs(target);
  return Math.round(performance.now() - started);
}

async function exportMovie(page, target, pid) {
  const startingRssKiB = browserRssKiB(pid);
  let peakRssKiB = startingRssKiB;
  let finishingRssKiB;
  let badDialog;
  const rejected = new Promise((resolve, reject) => {
    badDialog = dialog => reject(new Error(dialog.message()));
    page.on('dialog', badDialog);
  });
  const poll = setInterval(() => {
    peakRssKiB = Math.max(peakRssKiB, browserRssKiB(pid));
  }, 1000);
  const reportProgress = setInterval(async () => {
    const progress = await page.evaluate(() => window.recoveryExportProgress).catch(() => null);
    console.log('Encoder progress', path.basename(target), progress?.frame, progress?.totalFrames,
      'peak process-tree RSS KiB', peakRssKiB);
  }, 15000);
  try {
    const durationMs = await Promise.race([download(page, '#cs-btn-export-video', target), rejected]);
    finishingRssKiB = browserRssKiB(pid);
    return { durationMs, startingRssKiB, peakRssKiB: Math.max(peakRssKiB, finishingRssKiB), finishingRssKiB };
  } finally {
    clearInterval(poll);
    clearInterval(reportProgress);
    page.off('dialog', badDialog);
  }
}

async function preview(page, name, frame) {
  await page.locator('#cs-timeline-scrubber').evaluate((slider, index) => {
    slider.value = index;
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }, frame);
  await page.waitForFunction(index => app.currentFrame === index && !app.pendingMediaPreview, frame);
  const image = await page.locator('#cs-canvas').evaluate(canvas => canvas.toDataURL());
  await fs.writeFile(path.join(output, name + '.png'), Buffer.from(image.split(',')[1], 'base64'));
}

async function recover(browser, name, historicalPath, pid) {
  const source = path.join(historical, historicalPath + '.acstudio');
  const errors = [];
  const first = await editor(browser, errors);
  const basePath = path.join(output, name);
  let recovered;
  let timings;
  let frame;
  let edited;
  let editKey;
  try {
    recovered = await openProject(first.page, source);
    const firstShot = recovered.plan.shots[0];
    frame = firstShot.start + Math.floor(firstShot.duration * 0.65);
    await preview(first.page, name + '-preview', frame);
    const saveMs = await download(first.page, '#cs-btn-save-project', basePath + '.acstudio');
    const firstExport = await exportMovie(first.page, basePath + '.webm', pid);
    console.log('Fresh export', name, firstExport);
    await first.page.locator('#cs-shot-select').selectOption('0');
    const gallery = first.page.locator('#cs-shot-gallery-editor');
    const galleryTitle = gallery.locator('[data-field="title"]');
    if (await galleryTitle.count()) {
      if (!await gallery.evaluate(details => details.open)) await gallery.locator(':scope > summary').click();
      editKey = 'galleryTitle';
      edited = (await galleryTitle.inputValue()) + ' ✓';
      await galleryTitle.fill(edited);
    } else {
      const headline = first.page.locator('#cs-shot-headline');
      editKey = 'title';
      edited = (await headline.inputValue()) + ' ✓';
      await headline.fill(edited);
    }
    const editedSaveMs = await download(first.page, '#cs-btn-save-project', basePath + '-edited.acstudio');
    timings = { readyMs: first.readyMs, reopenMs: recovered.reopenMs, saveMs, firstExport, editedSaveMs };
  } finally {
    await first.context.close();
  }
  const second = await editor(browser, errors);
  try {
    const reopened = await openProject(second.page, basePath + '-edited.acstudio');
    assert.equal(reopened.plan.shots[0][editKey], edited);
    const expected = structuredClone(recovered.plan);
    expected.shots[0][editKey] = edited;
    if (editKey === 'galleryTitle' && reopened.plan.shots[0].title === edited) expected.shots[0].title = edited;
    assert.deepEqual(reopened.plan, expected);
    await preview(second.page, name + '-edited-preview', frame);
    const reexport = await exportMovie(second.page, basePath + '-edited.webm', pid);
    assert.deepEqual(errors.filter(error => error.kind !== 'console'), []);
    return { browser: browser.version(), offlineAfterInitialization: true, source, media: historicalPath + '.webm',
      frame, editKey, edited, plan: reopened.plan, errors, timings: { ...timings, reexport,
        freshReadyMs: second.readyMs, freshReopenMs: reopened.reopenMs } };
  } finally {
    await second.context.close();
  }
}

async function main() {
  await fs.mkdir(output, { recursive: true });
  const server = await chromium.launchServer({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox']
  });
  const browser = await chromium.connect(server.wsEndpoint());
  const selected = names.length ? names.map(name => variants.find(variant => variant[0] === name)) : variants;
  try {
    assert(selected.every(Boolean), 'Unknown historical fixture');
    for (const [name, relative] of selected) {
      console.log('Starting', name);
      try {
        const result = await recover(browser, name, relative, server.process().pid);
        await fs.writeFile(path.join(output, name + '-editor.json'), JSON.stringify(result, null, 2) + '\n');
        console.log('Passed', name, result.timings);
      } catch (error) {
        process.exitCode = 1;
        console.error('Failed', name, error);
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
