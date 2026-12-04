const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const origin = process.env.RECOVERY_ORIGIN || 'http://127.0.0.1:3000';
const output = path.resolve(process.argv[2]);
const original = path.resolve(process.argv[3]);
const errors = [];
const consoleErrors = [];

async function editor(browser, archive) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', async dialog => {
    errors.push(dialog.message());
    await dialog.dismiss();
  });
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  await page.goto(origin + '/creative-studio/');
  await page.waitForFunction(() => window.app?.initialized);
  await page.context().setOffline(true);
  await page.locator('#cs-file-input').setInputFiles(archive);
  await page.waitForFunction(() => app.lastOpenedUnpack && app.project.shots[0].customData.gallery.chart);
  return page;
}

async function download(page, button, target) {
  const started = performance.now();
  const pending = page.waitForEvent('download', { timeout: 180000 });
  await page.locator(button).click();
  const result = await pending;
  assert.equal(await result.failure(), null);
  await result.saveAs(target);
  return Math.round(performance.now() - started);
}

async function capture(page, frame, file) {
  await page.locator('#cs-timeline-scrubber').evaluate((slider, value) => {
    slider.value = value;
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }, frame);
  await page.waitForFunction(value => app.currentFrame === value && !app.pendingMediaPreview, frame);
  const url = await page.locator('#cs-canvas').evaluate(canvas => canvas.toDataURL());
  await fs.writeFile(file, Buffer.from(url.split(',')[1], 'base64'));
}

async function openDetails(details) {
  if (!await details.evaluate(element => element.open)) await details.locator(':scope > summary').click();
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const first = await editor(browser, original);
    const project = await first.evaluate(() => ({
      chart: app.project.shots[0].customData.gallery.chart,
      frame: app.project.shots[0].durationFrames - 1,
      totalFrames: app.totalFrames
    }));
    await capture(first, project.frame, path.join(output, 'financial-recovery-preview.png'));
    const gallery = first.locator('#cs-shot-gallery-editor');
    await openDetails(gallery);
    const controls = gallery.locator('[data-phase08-chart]');
    await openDetails(controls);
    const series = project.chart.series[0];
    const editedValue = (series.values[0] + project.chart.range.max) / 2;
    assert.notEqual(editedValue, series.values[0]);
    await controls.getByLabel('Values (comma separated; blank is missing)').first().fill(
      [editedValue, ...series.values.slice(1)].map(value => value ?? '').join(', ')
    );
    const description = 'Synthetic comparison of positive and negative quantities across four periods.';
    await controls.getByLabel('Chart description').fill(description);
    const editableProject = path.join(output, 'financial-recovery-edited.acstudio');
    const saveMs = await download(first, '#cs-btn-save-project', editableProject);
    await first.context().close();
    const second = await editor(browser, editableProject);
    const reopened = await second.evaluate(() => app.project.shots[0].customData.gallery.chart);
    const expected = structuredClone(project.chart);
    expected.series[0].values[0] = editedValue;
    expected.accessibilityDescription = description;
    assert.deepEqual(reopened, expected);
    assert.equal(await second.evaluate(() => app.totalFrames), project.totalFrames);
    await capture(second, project.frame, path.join(output, 'financial-recovery-edited-preview.png'));
    const reexportMs = await download(second, '#cs-btn-export-video', path.join(output, 'financial-recovery-edited.webm'));
    const exportStatus = await second.evaluate(() => ({
      success: app.lastExportResult.success, frameAccurate: app.lastExportResult.frameAccurate
    }));
    assert.deepEqual(exportStatus, { success: true, frameAccurate: true });
    assert.deepEqual(errors, []);
    await second.context().close();
    await fs.writeFile(path.join(output, 'financial-recovery-reopen.json'), JSON.stringify({
      browser: browser.version(), offlineAfterInitialization: true, frame: project.frame, frames: project.totalFrames,
      before: series.values[0], after: editedValue, description, saveMs, reexportMs, exportStatus, errors, consoleErrors
    }, null, 2) + '\n');
    console.log('Financial chart archive reopened offline and re-exported with exact edited value and description.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
