const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');

const base = process.env.PHASE08_ORIGIN || 'http://127.0.0.1:3011';
const archive = process.env.PHASE08_ARCHIVE;
const output = process.env.PHASE08_OUTPUT || '/tmp/phase08-release-gate-exports';
const repeats = Number(process.env.PHASE08_REPEATS || 3);
const expectedFrames = Number(process.env.PHASE08_EXPECTED_FRAMES || 1500);
(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const results = [];
  try {
    for (let i = 0; i < repeats; i++) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
      const page = await context.newPage();
      await page.goto(base + '/creative-studio/');
      await page.waitForFunction(() => window.app?.initialized, null, { timeout: 120000 });
      await page.locator('#cs-file-input').setInputFiles(archive);
      await page.waitForFunction(expected => app.lastOpenedUnpack && app.totalFrames === expected, expectedFrames, { timeout: 120000 });
      const started = Date.now();
      const pending = page.waitForEvent('download', { timeout: 240000 });
      await page.locator('#cs-btn-export-video').click();
      const download = await pending;
      const target = path.join(output, `solar-repeat-${i + 1}.webm`);
      await download.saveAs(target);
      const result = await page.evaluate(() => ({ frames: app.totalFrames, export: app.lastExportResult && { success: app.lastExportResult.success, frameAccurate: app.lastExportResult.frameAccurate, mimeType: app.lastExportResult.mimeType } }));
      results.push({ repeat: i + 1, elapsedMs: Date.now() - started, bytes: (await fs.stat(target)).size, ...result });
      await context.close();
    }
  } finally { await browser.close(); }
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ repeats, results }, null, 2) + '\n');
})().catch(error => { console.error(error); process.exitCode = 1; });
