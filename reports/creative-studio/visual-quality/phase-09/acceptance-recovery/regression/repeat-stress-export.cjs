'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

async function main() {
  const output = process.env.PHASE08_OUTPUT;
  const fixture = process.argv[2];
  const expectedFrames = Number(process.argv[3]);
  assert.ok(output && fixture && expectedFrames > 0);
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const started = performance.now();
    await page.goto((process.env.PHASE08_ORIGIN || 'http://127.0.0.1:3000') + '/creative-studio/');
    await page.waitForFunction(() => window.app?.initialized);
    const readyMs = performance.now() - started;
    await page.locator('#cs-file-input').setInputFiles(fixture);
    await page.waitForFunction(frames => app.lastOpenedUnpack && app.totalFrames === frames, expectedFrames);
    const openedMs = performance.now() - started;
    const runs = [];
    for (let pass = 1; pass <= 2; pass++) {
      const beginning = performance.now();
      const pending = page.waitForEvent('download', { timeout: 300000 });
      await page.locator('#cs-btn-export-video').click();
      const download = await pending;
      assert.equal(await download.failure(), null);
      const name = path.join(output, `repeat-${pass}.webm`);
      await download.saveAs(name);
      const metadata = await page.evaluate(() => {
        const { frameAccurate, totalFrames, success } = app.lastExportResult;
        return { frameAccurate, totalFrames, success, stillRendering: app.renderAdapter.isRendering };
      });
      assert.deepEqual(metadata, { frameAccurate: true, totalFrames: expectedFrames, success: true, stillRendering: false });
      runs.push({ pass, milliseconds: performance.now() - beginning, bytes: (await fs.stat(name)).size, metadata });
      console.log(JSON.stringify(runs.at(-1)));
    }
    await context.close();
    assert.deepEqual(errors, []);
    await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ browser: browser.version(), readyMs, openedMs, errors, runs }, null, 2) + '\n');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
