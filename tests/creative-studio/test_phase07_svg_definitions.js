const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright-core');

const fixture = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="24" viewBox="0 0 32 24">
  <defs>
    <linearGradient id="paint"><stop stop-color="#ff0000"/><stop offset="100%" stop-color="#0000ff"/></linearGradient>
    <clipPath id="clip"><path d="M 0 0 H 30 V 24 H 0 Z"/></clipPath>
    <mask id="mask" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="24">
      <rect width="32" height="20" fill="#fff"/>
    </mask>
  </defs>
  <g transform="translate(1 0)" clip-path="url(#clip)" mask="url(#mask)">
    <svg width="32" height="24" viewBox="0 0 32 24">
      <rect width="32" height="24" fill="url(#paint)"/>
    </svg>
  </g>
</svg>`;

async function main() {
  const origin = process.env.PHASE07_ORIGIN || 'http://localhost:3000';
  const output = process.env.PHASE07_OUTPUT || '/tmp/phase07-svg-definitions';
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox'] });
  try {
    const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 960 } });
    const page = await context.newPage();
    const errors = [];
    const dialogs = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => { dialogs.push(dialog.message()); dialog.dismiss(); });
    await page.goto(origin + '/creative-studio/');
    await page.waitForFunction(() => window.app?.initialized);
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator('[data-intent=feature]').click();
    const panel = page.locator('#cs-shot-gallery-editor');
    const file = panel.locator('[data-slot]').first();
    const status = panel.locator('fieldset > span[role=status]').first();
    const bytes = Buffer.from(fixture);
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    await file.setInputFiles({ name: 'local-definitions.svg', mimeType: 'image/svg+xml', buffer: bytes });
    await status.getByText('local-definitions.svg', { exact: false }).waitFor({ timeout: 6000 })
      .catch(async error => { throw new Error(await status.textContent(), { cause: error }); });
    const inspect = () => page.evaluate(() => {
      const node = StudioShotComposition.mediaNodes(app.project).find(item => item.assetId);
      const vector = StudioShotComposition.bitmapFor(node);
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(vector, 0, 0, 640, 480);
      const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
      return { id: node.assetId, vector: vector instanceof HTMLImageElement,
        red: at(60, 80), blue: at(560, 80), clipped: at(630, 80), masked: at(60, 450) };
    });
    const before = await inspect();
    assert.equal(before.id, 'sha256:' + sha256);
    assert.equal(before.vector, true);
    assert.ok(before.red[0] > 200 && before.red[2] < 60 && before.red[3] === 255, String(before.red));
    assert.ok(before.blue[2] > 200 && before.blue[0] < 60 && before.blue[3] === 255, String(before.blue));
    assert.equal(before.clipped[3], 0);
    assert.equal(before.masked[3], 0);
    const denied = {
      external: fixture.replace('url(#paint)', 'url(https://example.invalid/icon.svg#paint)'),
      missing: fixture.replace('url(#paint)', 'url(#missing)'),
      wrongTarget: fixture.replace('url(#paint)', 'url(#mask)'),
      nestedReference: fixture.replace('fill="#fff"', 'fill="#fff" mask="url(#mask)"'),
      duplicate: fixture.replace('id="clip"', 'id="paint"'),
      linkedGradient: fixture.replace('id="paint"', 'id="paint" href="#other"'),
      badViewBox: fixture.replace('viewBox="0 0 32 24"', 'viewBox="0 0 0 24"')
    };
    for (const [name, markup] of Object.entries(denied)) {
      await file.setInputFiles({ name: name + '.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(markup) });
      await status.getByText('Choose a PNG', { exact: false }).waitFor();
      assert.deepEqual(await inspect(), before);
    }
    await panel.getByLabel('I own publishing rights to this media', { exact: true }).check();
    await panel.getByLabel('I reviewed the source license and restrictions', { exact: true }).check();
    await page.locator('#cs-shot-duration').fill('30');
    await page.locator('#cs-shot-duration').blur();
    const archive = path.join(output, 'local-svg-definitions.acstudio');
    const download = page.waitForEvent('download');
    await page.locator('#cs-btn-save-project').click();
    await (await download).saveAs(archive);
    await context.setOffline(true);
    await page.locator('#cs-file-input').setInputFiles(archive);
    await page.waitForFunction(id => app.lastOpenedUnpack?.assets.has(id), before.id);
    assert.deepEqual(await inspect(), before);
    const reopenedHash = await page.evaluate(async id => [...new Uint8Array(await crypto.subtle.digest(
      'SHA-256', app.lastOpenedUnpack.assets.get(id)))].map(byte => byte.toString(16).padStart(2, '0')).join(''), before.id);
    assert.equal(reopenedHash, sha256);
    const film = page.waitForEvent('download', { timeout: 15000 });
    await page.locator('#cs-btn-export-video').click();
    const video = await film.catch(error => { throw new Error(dialogs.join('\n'), { cause: error }); });
    assert.equal(await video.failure(), null);
    await video.saveAs(path.join(output, 'local-svg-definitions.webm'));
    await fs.writeFile(path.join(output, 'local-svg-definitions.svg'), bytes);
    const result = { version: browser.version(), before, reopenedHash, rejected: Object.keys(denied), errors };
    assert.deepEqual(errors, []);
    await fs.writeFile(path.join(output, 'svg-definitions.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result));
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
