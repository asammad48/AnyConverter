const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');
const origin = process.env.PHASE08_ORIGIN || 'http://127.0.0.1:3015';
const archive = process.env.PHASE08_ARCHIVE;
const output = process.env.PHASE08_OUTPUT;
function rss() { try { return Number(require('node:child_process').execFileSync('ps', ['-C', 'chromium', '-o', 'rss=', '--no-headers'], { encoding: 'utf8' }).split(/\s+/).filter(Boolean).reduce((a, b) => a + Number(b), 0)); } catch { return null; } }
async function exportOnce(browser, mode, index) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(origin + '/creative-studio/');
  await page.waitForFunction(() => app?.initialized);
  await page.locator('#cs-file-input').setInputFiles(archive);
  await page.waitForFunction(() => app.lastOpenedUnpack && app.totalFrames === 1800);
  const before = rss();
  const pending = page.waitForEvent('download', { timeout: 180000 });
  const started = Date.now();
  await page.locator('#cs-btn-export-video').click();
  const download = await pending;
  const file = path.join(output, `${mode}-${index}.webm`);
  await download.saveAs(file);
  const after = rss();
  const result = { mode, index, elapsedMs: Date.now() - started, bytes: (await fs.stat(file)).size, beforeRssKiB: before, afterRssKiB: after, frames: await page.evaluate(() => app.totalFrames), export: await page.evaluate(() => app.lastExportResult && ({ success: app.lastExportResult.success, frameAccurate: app.lastExportResult.frameAccurate })), consoleErrors: errors };
  return { context, result };
}
(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const sameSession = [];
  const shared = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
  const sharedPage = await shared.newPage();
  const sharedErrors = [];
  sharedPage.on('pageerror', error => sharedErrors.push(error.message));
  sharedPage.on('console', message => { if (message.type() === 'error') sharedErrors.push(message.text()); });
  await sharedPage.goto(origin + '/creative-studio/');
  await sharedPage.waitForFunction(() => app?.initialized);
  await sharedPage.locator('#cs-file-input').setInputFiles(archive);
  await sharedPage.waitForFunction(() => app.lastOpenedUnpack && app.totalFrames === 1800);
  for (const index of [1, 2]) {
    const before = rss();
    const started = Date.now();
    const pending = sharedPage.waitForEvent('download', { timeout: 180000 });
    await sharedPage.locator('#cs-btn-export-video').click();
    const download = await pending;
    const file = path.join(output, `same-session-${index}.webm`);
    await download.saveAs(file);
    sameSession.push({ mode: 'same-session', index, elapsedMs: Date.now() - started, bytes: (await fs.stat(file)).size, beforeRssKiB: before, afterRssKiB: rss(), frames: await sharedPage.evaluate(() => app.totalFrames), export: await sharedPage.evaluate(() => app.lastExportResult && ({ success: app.lastExportResult.success, frameAccurate: app.lastExportResult.frameAccurate })), consoleErrors: [...sharedErrors] });
  }
  await shared.close();
  const freshContexts = [];
  const third = await exportOnce(browser, 'fresh-context', 1);
  freshContexts.push(third.result);
  await third.context.close();
  const fourth = await exportOnce(browser, 'fresh-context', 2);
  freshContexts.push(fourth.result);
  await fourth.context.close();
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ sameSession, freshContexts }, null, 2) + '\n');
})().catch(error => { console.error(error); process.exitCode = 1; });
