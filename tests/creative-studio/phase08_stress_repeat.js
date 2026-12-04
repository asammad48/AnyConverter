const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');
const origin = process.env.PHASE08_ORIGIN || 'http://127.0.0.1:3013';
const fixtures = process.env.PHASE08_FIXTURES;
const output = process.env.PHASE08_OUTPUT;
(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const results = [];
  try {
    for (const seconds of [60, 180, 300, 600]) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
      const page = await context.newPage();
      await page.goto(origin + '/creative-studio/');
      await page.waitForFunction(() => app?.initialized);
      await page.locator('#cs-file-input').setInputFiles(path.join(fixtures, `solar-stress-${seconds}s.acstudio`));
      await page.waitForFunction(expected => app.lastOpenedUnpack && app.totalFrames === expected * 30, seconds);
      const started = Date.now();
      const pending = page.waitForEvent('download', { timeout: Math.max(300000, seconds * 15000) });
      await page.locator('#cs-btn-export-video').click();
      const download = await pending;
      const target = path.join(output, `solar-stress-${seconds}s-repeat.webm`);
      await download.saveAs(target);
      results.push({ seconds, elapsedMs: Date.now() - started, bytes: (await fs.stat(target)).size, frames: await page.evaluate(() => app.totalFrames), export: await page.evaluate(() => app.lastExportResult && ({ success: app.lastExportResult.success, frameAccurate: app.lastExportResult.frameAccurate, mimeType: app.lastExportResult.mimeType })) });
      await context.close();
    }
  } finally { await browser.close(); }
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results }, null, 2) + '\n');
})().catch(error => { console.error(error); process.exitCode = 1; });
