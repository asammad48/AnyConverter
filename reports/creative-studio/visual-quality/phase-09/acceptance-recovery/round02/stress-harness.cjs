const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright-core');

const origin = process.env.PHASE08_ORIGIN || 'http://127.0.0.1:3012';
const fixtureDir = process.env.PHASE08_FIXTURES;
const output = process.env.PHASE08_OUTPUT;
const durations = [300, 600];
function rssKiB() { try { return Number(execFileSync('ps', ['-C', 'chromium', '-o', 'rss=', '--no-headers'], { encoding: 'utf8' }).split(/\s+/).filter(Boolean).reduce((a, b) => a + Number(b), 0)); } catch { return null; } }

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const results = [];
  try {
    for (const seconds of durations) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
      const page = await context.newPage();
      const consoleErrors = [];
      await page.addInitScript(() => {
        window.codecStats = {};
        for (const [name, key] of [['VideoEncoder','video'], ['AudioEncoder','audio']]) {
          const codec = window[name];
          if (!codec) continue;
          const stats = window.codecStats[key] = { peakQueue:0, submissions:0, closed:0 };
          const encode = codec.prototype.encode;
          codec.prototype.encode = function (...args) {
            const result = encode.apply(this,args);
            stats.peakQueue = Math.max(stats.peakQueue,this.encodeQueueSize);
            if (++stats.submissions % 1800 === 0) console.log(key, stats.submissions);
            return result;
          };
          const close = codec.prototype.close;
          codec.prototype.close = function (...args) { stats.closed++; return close.apply(this,args); };
        }
      });
      page.on('console',message => { if (/^(video|audio) \d+$/.test(message.text())) console.log(seconds, message.text()); });
      page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
      page.on('pageerror', error => consoleErrors.push(error.message));
      const fixture = path.join(fixtureDir, `solar-stress-${seconds}s.acstudio`);
      const started = Date.now();
      await page.goto(origin + '/creative-studio/');
      const initializedMs = Date.now() - started;
      await page.waitForFunction(() => window.app?.initialized);
      await page.locator('#cs-file-input').setInputFiles(fixture);
      await page.waitForFunction(expected => app.lastOpenedUnpack && app.totalFrames === expected * 30, seconds);
      const openedMs = Date.now() - started;
      const seekStarted = Date.now();
      const seekSamples = [];
      for (const frame of [0, Math.floor(seconds * 15), Math.floor(seconds * 30) - 1]) {
        const sampleStarted = Date.now();
        await page.locator('#cs-timeline-scrubber').evaluate((input, value) => { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); }, frame);
        await page.evaluate(() => app.render());
        seekSamples.push({ frame, elapsedMs: Date.now() - sampleStarted });
      }
      const exportStarted = Date.now();
      const peak = { rssKiB: rssKiB() };
      const sampleTimer = setInterval(() => { const value = rssKiB(); if (value !== null) peak.rssKiB = Math.max(peak.rssKiB || 0, value); }, 500);
      let exportResult = null;
      let exportError = null;
      try {
        const pending = page.waitForEvent('download', { timeout: Math.max(300000, seconds * 15000) });
        await page.locator('#cs-btn-export-video').click();
        const download = await pending;
        const file = path.join(output, `solar-stress-${seconds}s.webm`);
        await download.saveAs(file);
        exportResult = { file, bytes: (await fs.stat(file)).size, elapsedMs: Date.now() - exportStarted, metadata: await page.evaluate(() => app.lastExportResult && ({ success: app.lastExportResult.success, frameAccurate: app.lastExportResult.frameAccurate, mimeType: app.lastExportResult.mimeType })) };
      } catch (error) { exportError = String(error); }
      clearInterval(sampleTimer);
      const codecStats = await page.evaluate(() => window.codecStats);
      const archiveReopen = Date.now();
      await page.locator('#cs-file-input').setInputFiles(fixture);
      await page.waitForFunction(expected => app.lastOpenedUnpack && app.totalFrames === expected * 30, seconds);
      await page.locator('#cs-shot-duration').fill('');
      await page.locator('#cs-shot-duration').fill('');
      results.push({ seconds, expectedFrames: seconds * 30, initializedMs, openedMs, seekMs: Date.now() - seekStarted, seekSamples, export: exportResult, exportError, archiveReopenMs: Date.now() - archiveReopen, peakBrowserRssKiB: peak.rssKiB, codecStats, consoleErrors });
      await context.close();
      await fs.writeFile(path.join(output,'results.json'), JSON.stringify({ hardware:'Cloud VM, sequential browsers', results },null,2));
      console.log(JSON.stringify(results.at(-1)));
    }
  } finally { await browser.close(); }
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ hardware: 'Cloud VM', results }, null, 2) + '\n');
})().catch(error => { console.error(error); process.exitCode = 1; });
