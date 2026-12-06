const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const origin = process.env.STUDIO_ORIGIN || 'http://127.0.0.1:4173';

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    for (const width of [900, 375]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: true });
      const page = await context.newPage();
      await page.goto(origin + '/creative-studio/');
      await page.locator('#cs-btn-mobile-inspector').click();
      await page.locator('#cs-layout-editor summary').click();
      await page.locator('#cs-layout-preset').selectOption('dialogue');
      await page.locator('#cs-layout-format').selectOption('1080x1920');
      await page.locator('#cs-btn-close-inspector').click();
      const canvas = page.locator('#cs-canvas');
      await canvas.scrollIntoViewIfNeeded();
      const rect = await canvas.boundingBox();
      const read = () => page.evaluate(() => studioApp.layoutEditor.resolved);
      const before = await read();
      const model = () => page.evaluate(() => studioApp.layoutEditor.layout());
      const original = await model();
      const history = () => page.evaluate(() => studioApp.commands.undoStack.length);
      const originalHistory = await history();
      const block = before.blocks.subject;
      const x = rect.x + (block.x + block.width / 2) * rect.width / 1080;
      const y = rect.y + (block.y + block.height / 2) * rect.height / 1920;
      const xEnd = x + (before.safe.x + 4 - block.x) * rect.width / 1080;
      const client = await context.newCDPSession(page);
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: xEnd, y }] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const after = await read();
      assert.ok(block.x > before.safe.x + 4);
      assert.equal(after.blocks.subject.x, before.safe.x);
      const edited = await model();
      assert.notDeepEqual(edited, original);
      assert.equal(await history(), originalHistory + 1);
      await page.locator('#cs-btn-undo').click();
      assert.deepEqual(await model(), original);
      await page.locator('#cs-btn-redo').click();
      assert.deepEqual(await model(), edited);
      const moved = after.blocks.subject;
      const movedX = rect.x + (moved.x + moved.width / 2) * rect.width / 1080;
      const movedY = rect.y + (moved.y + moved.height / 2) * rect.height / 1920;
      await client.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[{x:movedX,y:movedY}]});
      await client.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[{x:movedX + 30,y:movedY}]});
      assert.notDeepEqual(await model(), edited);
      await client.send('Input.dispatchTouchEvent', {type:'touchCancel',touchPoints:[]});
      assert.deepEqual(await model(), edited);
      assert.equal(await history(), originalHistory + 1);

      await page.locator('#cs-btn-mobile-inspector').click();
      await page.locator('#cs-layout-block').selectOption('subject');
      await page.getByRole('button',{name:'Move block right',exact:true}).press('Enter');
      const nudged = await model();
      assert.ok(nudged.blocks.subject.x > edited.blocks.subject.x);
      await page.locator('#cs-btn-close-inspector').click();
      await page.locator('#cs-btn-undo').click();
      assert.deepEqual(await model(), edited);
      await page.locator('#cs-btn-redo').click();
      assert.deepEqual(await model(), nudged);
      const [download] = await Promise.all([
        page.waitForEvent('download'), page.locator('#cs-btn-save-project').click()
      ]);
      const archive = await fs.readFile(await download.path());
      const fresh = await browser.newContext();
      try {
        const reopened = await fresh.newPage();
        await reopened.goto(origin + '/creative-studio/');
        await reopened.waitForFunction(() => window.studioApp?.initialized);
        await fresh.setOffline(true);
        await reopened.locator('#cs-file-input').setInputFiles({
          name: 'layout.acstudio', mimeType: 'application/zip', buffer: archive
        });
        await reopened.waitForFunction(() => studioApp.lastOpenedUnpack);
        assert.deepEqual(await reopened.evaluate(() => studioApp.layoutEditor.layout()), nudged);
      } finally {
        await fresh.close();
      }
      console.log(`PASS ${width}px: touch drag, cancel, keyboard move, undo/redo and offline archive recovery`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
