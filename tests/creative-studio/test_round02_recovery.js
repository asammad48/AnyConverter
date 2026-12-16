'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

const origin = process.env.PHASE08_ORIGIN || 'http://127.0.0.1:3000';
const archive = 'reports/creative-studio/visual-quality/phase-09/acceptance-recovery/' +
  'editable-projects/phase-07/local-svg-definitions.acstudio';
const locales = [
  ['', 'Frame', 'Could not open this project.', 'The illustration in shot'],
  ['es/', 'Fotograma', 'No se pudo abrir el proyecto.', 'La ilustración de la toma'],
  ['da/', 'Billede', 'Projektet kunne ikke åbnes.', 'Illustrationen i scene']
];

async function main() {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const results = [];
    for (const [prefix, frameLabel, openError, mismatchLabel] of locales) {
      const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, acceptDownloads: true });
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(`${origin}/${prefix}creative-studio/`);
      await page.waitForFunction(() => window.app?.initialized);
      await page.evaluate(() => app.updateFrameDisplay());
      assert.ok((await page.locator('#cs-frame-display').textContent()).startsWith(frameLabel));
      const dialog = page.waitForEvent('dialog').then(async event => {
        const message = event.message();
        await event.dismiss();
        return message;
      });
      await page.locator('#cs-file-input').setInputFiles({
        name: 'invalid.acstudio', mimeType: 'application/zip', buffer: Buffer.from('invalid archive')
      });
      assert.ok((await dialog).startsWith(openError));
      await page.locator('#cs-file-input').setInputFiles(archive);
      await page.waitForFunction(() => app.lastOpenedUnpack && app.totalFrames > 0);
      const mismatch = await page.evaluate(() => {
        const index = app.activeShotIndex;
        const original = app.project.shots[index];
        try {
          app.project.shots[index] = { ...original, headline: 'password', motif: 'data-chaos', artDirection: 'cinematic-saas' };
          app.checkActiveShotSuitability();
          return app.dom.shotSuitabilityMsg.textContent;
        } finally {
          app.project.shots[index] = original;
          app.checkActiveShotSuitability();
        }
      });
      assert.ok(mismatch.startsWith(mismatchLabel));
      const title = await page.evaluate(() => app.project.title);
      const urls = [];
      for (let pass = 0; pass < 2; pass++) {
        const download = page.waitForEvent('download');
        await page.locator('#cs-btn-export-video').click();
        assert.equal(await (await download).failure(), null);
        urls.push(await page.evaluate(() => app.lastExportResult.videoUrl));
      }
      const after = await page.evaluate(async ([oldUrl, latestUrl]) => ({
        old: await fetch(oldUrl).then(response => response.ok, () => false),
        latest: await fetch(latestUrl).then(response => response.ok, () => false),
        title: app.project.title,
        rendering: app.renderAdapter.isRendering
      }), urls);
      assert.deepEqual(after, { old: false, latest: true, title, rendering: false });

      const cancelled = await page.evaluate(async () => {
        const adapter = app.renderAdapter;
        const render = adapter.render;
        adapter.render = function (project, options, progress) {
          return render.call(this, project, options, data => {
            progress?.(data);
            if (data.frame >= 16) this.cancel();
          });
        };
        try {
          const result = await app.exportVideo({ durationSeconds: 3, silent: true, requirePublishable: false });
          return { aborted: result.aborted, blob: Boolean(result.blob), rendering: adapter.isRendering };
        } finally {
          adapter.render = render;
        }
      });
      assert.deepEqual(cancelled, { aborted: true, blob: false, rendering: false });
      assert.deepEqual(pageErrors, []);
      results.push({ locale: prefix.slice(0, 2) || 'en', localizedArchiveError: true, localizedMismatch: true,
        authoredTitlePreserved: true, replacedUrlReleased: true, exports: 2, cancelled, pageErrors });
      await page.close();
    }
    console.log(JSON.stringify({ browser: browser.version(), results }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
