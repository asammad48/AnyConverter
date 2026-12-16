const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const playwright = require('playwright-core');

const colors = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0]];
const expected = [[0, 1, 2, 3], [1, 0, 3, 2], [3, 2, 1, 0], [2, 3, 0, 1],
  [0, 2, 1, 3], [2, 0, 3, 1], [3, 1, 2, 0], [1, 3, 0, 2]];
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function orientedJpeg(jpeg, orientation) {
  const littleEndian = orientation % 2 === 0;
  const app1 = Buffer.alloc(36);
  app1.writeUInt16BE(0xffe1, 0);
  app1.writeUInt16BE(app1.length - 2, 2);
  app1.write('Exif\0\0', 4, 'ascii');
  app1.write(littleEndian ? 'II' : 'MM', 10, 'ascii');
  const write16 = littleEndian ? app1.writeUInt16LE.bind(app1) : app1.writeUInt16BE.bind(app1);
  const write32 = littleEndian ? app1.writeUInt32LE.bind(app1) : app1.writeUInt32BE.bind(app1);
  write16(42, 12);
  write32(8, 14);
  write16(1, 18);
  write16(0x112, 20);
  write16(3, 22);
  write32(1, 24);
  write16(orientation, 28);
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]);
}

async function main() {
  const origin = process.env.PHASE07_ORIGIN || 'http://localhost:3000';
  const engine = process.env.PHASE07_ENGINE || 'chromium';
  const options = engine === 'chromium' ? {
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox']
  } : { executablePath: engine === 'webkit' ? process.env.PHASE07_WEBKIT : undefined };
  const browser = await playwright[engine].launch(options);
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.goto(origin + '/creative-studio/');
    await page.waitForFunction(() => window.app?.initialized);
    const jpegBase64 = await page.evaluate(colors => {
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      colors.forEach((rgb, index) => {
        ctx.fillStyle = 'rgb(' + rgb.join(',') + ')';
        ctx.fillRect(index % 2 * 48, Math.floor(index / 2) * 32, 48, 32);
      });
      return canvas.toDataURL('image/jpeg', 1).split(',')[1];
    }, colors);
    const jpeg = Buffer.from(jpegBase64, 'base64');
    await page.locator('#cs-shot-gallery-open').click();
    await page.locator('[data-intent=feature]').click();
    const panel = page.locator('#cs-shot-gallery-editor');
    const file = panel.locator('[data-slot]').first();
    const status = panel.locator('fieldset > span[role=status]').first();
    const strip = panel.getByLabel('Remove photo metadata on import', { exact: true });
    const findings = [];
    for (const [index, order] of expected.entries()) {
      const orientation = index + 1;
      const buffer = orientedJpeg(jpeg, orientation);
      const originalHash = sha256(buffer);
      const dimensions = orientation < 5 ? [96, 64] : [64, 96];
      const variants = [];
      for (const stripped of [false, true]) {
        await strip.setChecked(stripped);
        await file.setInputFiles({ name: 'orientation-' + orientation + '.jpg', mimeType: 'image/jpeg', buffer });
        const extension = stripped ? '.png' : '.jpg';
        await status.getByText('orientation-' + orientation + extension, { exact: false }).waitFor();
        const result = await page.evaluate(() => {
          const layer = StudioShotComposition.mediaNodes(app.project)[0];
          const asset = app.project.assets.find(item => layer.assetId === item.id);
          const bitmap = StudioShotComposition.bitmapFor(layer);
          const canvas = document.createElement('canvas');
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(bitmap, 0, 0);
          const { width, height } = canvas;
          const pixels = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([x, y]) =>
            [...ctx.getImageData(Math.floor(x * width), Math.floor(y * height), 1, 1).data]);
          const bytes = app.assetBlobs.get(asset.id);
          return {
            id: asset.id, dimensions: [width, height], metadataDimensions: [asset.width, asset.height], pixels,
            mime: asset.mimeType, method: asset.extractionMethod,
            hasExif: new TextDecoder('latin1').decode(bytes).includes(asset.mimeType === 'image/png' ? 'eXIf' : 'Exif\0\0')
          };
        });
        assert.deepEqual(result.dimensions, dimensions, 'orientation ' + orientation);
        assert.deepEqual(result.metadataDimensions, dimensions);
        assert.equal(result.mime, stripped ? 'image/png' : 'image/jpeg');
        assert.equal(result.method, stripped ? 'local-metadata-stripped' : 'local-file');
        assert.equal(result.hasExif, !stripped);
        if (!stripped) assert.equal(result.id, 'sha256:' + originalHash);
        for (const [corner, pixel] of result.pixels.entries()) {
          const target = [...colors[order[corner]], 255];
          assert(pixel.every((value, channel) => Math.abs(value - target[channel]) <= 4),
            'orientation ' + orientation + ', corner ' + corner + ': ' + pixel.join(','));
        }
        variants.push(result);
      }
      assert.deepEqual(variants[0].pixels, variants[1].pixels, 'the PNG must keep the oriented colors');
      findings.push({ orientation, originalHash, variants });
    }
    const results = { engine, browser: browser.version(), viewport: { width: 1440, height: 960 },
      fixtures: 'original four-color quadrants, synthetic EXIF', findings, pageErrors };
    assert.deepEqual(pageErrors, []);
    if (process.env.PHASE07_OUTPUT) {
      await fs.mkdir(process.env.PHASE07_OUTPUT, { recursive: true });
      await fs.writeFile(path.join(process.env.PHASE07_OUTPUT, 'exif-orientations.json'),
        JSON.stringify(results, null, 2) + '\n');
    }
    console.log('All eight EXIF orientations passed in ' + engine + ' ' + browser.version() + ', original and metadata-free (16 imports).');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
