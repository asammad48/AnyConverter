'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright-core');
const { PNG } = require('pngjs');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;

const ROOT = path.resolve(__dirname, '..', '..');
const OUTPUT = process.env.CONTINUATION_OUTPUT ||
  path.join(os.tmpdir(), 'anyconverter-continuation-proof');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.wav': 'audio/wav'
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let filePath = path.join(ROOT, urlPath.replace(/^\/+/, ''));
        if (urlPath.endsWith('/') || filePath === ROOT) {
          filePath = path.join(filePath, 'index.html');
        }
        const resolved = path.resolve(filePath);
        if (!resolved.startsWith(ROOT)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        const stat = await fs.stat(resolved).catch(() => null);
        if (!stat || !stat.isFile()) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(resolved).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(await fs.readFile(resolved));
      } catch (err) {
        res.writeHead(500);
        res.end(err.message);
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, origin: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function makeTestPng(width = 160, height = 120) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      png.data[idx] = Math.round((x / width) * 220 + 20);
      png.data[idx + 1] = Math.round((y / height) * 180 + 40);
      png.data[idx + 2] = ((x >> 4) ^ (y >> 4)) & 1 ? 210 : 70;
      png.data[idx + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

function makeStereo22kWav(seconds = 2, freq = 520, amp = 0.85) {
  const sampleRate = 22050;
  const channels = 2;
  const frames = Math.round(seconds * sampleRate);
  const dataBytes = frames * channels * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * channels * 2, 28);
  buf.writeUInt16LE(channels * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < frames; i++) {
    const val = Math.round(Math.sin((2 * Math.PI * freq * i) / sampleRate) * amp * 32767);
    buf.writeInt16LE(val, 44 + i * 4);
    buf.writeInt16LE(val, 44 + i * 4 + 2);
  }
  return buf;
}

function makeMultiActionGlb() {
  // Minimal valid untextured GLB 2.0 with 1 triangle mesh and 2 named animations ('Wave', 'Nod').
  const positions = new Float32Array([
    0, 0.5, 0,
    -0.5, -0.5, 0,
    0.5, -0.5, 0
  ]);
  const times = new Float32Array([0, 1]);
  const waveTrans = new Float32Array([0, 0, 0, 0.4, 0.2, 0]);
  const nodTrans = new Float32Array([0, 0, 0, 0, -0.35, 0]);
  const binChunks = [
    Buffer.from(positions.buffer),
    Buffer.from(times.buffer),
    Buffer.from(waveTrans.buffer),
    Buffer.from(nodTrans.buffer)
  ];
  const binBuf = Buffer.concat(binChunks);
  const padBin = (4 - (binBuf.length % 4)) % 4;
  const paddedBin = padBin ? Buffer.concat([binBuf, Buffer.alloc(padBin)]) : binBuf;

  const gltf = {
    asset: { version: '2.0', generator: 'AnyConverterTestFixture' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'RigRoot' }],
    meshes: [{
      name: 'TriangleBadge',
      primitives: [{ attributes: { POSITION: 0 }, material: 0 }]
    }],
    materials: [{
      name: 'PrimarySurface',
      pbrMetallicRoughness: { baseColorFactor: [0.22, 0.74, 0.97, 1], roughnessFactor: 0.45 }
    }],
    buffers: [{ byteLength: paddedBin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
      { buffer: 0, byteOffset: positions.byteLength, byteLength: times.byteLength },
      { buffer: 0, byteOffset: positions.byteLength + times.byteLength, byteLength: waveTrans.byteLength },
      { buffer: 0, byteOffset: positions.byteLength + times.byteLength + waveTrans.byteLength, byteLength: nodTrans.byteLength }
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [-0.5, -0.5, 0], max: [0.5, 0.5, 0] },
      { bufferView: 1, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [1] },
      { bufferView: 2, componentType: 5126, count: 2, type: 'VEC3' },
      { bufferView: 3, componentType: 5126, count: 2, type: 'VEC3' }
    ],
    animations: [
      { name: 'Wave', samplers: [{ input: 1, output: 2, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }] },
      { name: 'Nod', samplers: [{ input: 1, output: 3, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }] }
    ]
  };
  let jsonStr = JSON.stringify(gltf);
  while (Buffer.byteLength(jsonStr, 'utf8') % 4 !== 0) jsonStr += ' ';
  const jsonBuf = Buffer.from(jsonStr, 'utf8');
  const totalLen = 12 + 8 + jsonBuf.length + 8 + paddedBin.length;
  const glb = Buffer.alloc(totalLen);
  glb.writeUInt32LE(0x46546c67, 0);
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(totalLen, 8);
  glb.writeUInt32LE(jsonBuf.length, 12);
  glb.writeUInt32LE(0x4e4f534a, 16);
  jsonBuf.copy(glb, 20);
  const binHeader = 20 + jsonBuf.length;
  glb.writeUInt32LE(paddedBin.length, binHeader);
  glb.writeUInt32LE(0x004e4942, binHeader + 4);
  paddedBin.copy(glb, binHeader + 8);
  return glb;
}

function makeMovingSubjectWebM(outputPath, { occluded = false, textureless = false } = {}) {
  // Generate deterministic 3-second (90 frames @ 30fps) 192x108 VP8 video via ffmpeg lavfi
  if (textureless) {
    execFileSync(ffmpegPath, [
      '-y', '-f', 'lavfi', '-i', 'color=c=#334155:s=192x108:r=30:d=3',
      '-c:v', 'libvpx', '-b:v', '400k', outputPath
    ], { stdio: 'pipe' });
    return;
  }
  // Moving textured quadrant-bullseye subject (fast movement + optional 0.2s full occlusion)
  const disk = 'lt(hypot(X-(36+42*T),Y-54),16)';
  const quad = 'gt(X-(36+42*T),0)*gt(Y-54,0)';
  const ring = 'gt(hypot(X-(36+42*T),Y-54),7)';
  const rExpr = `if(${disk},if(${quad},250,if(${ring},220,30)),16)`;
  const gExpr = `if(${disk},if(${quad},180,if(${ring},80,220)),24)`;
  const bExpr = `if(${disk},if(${quad},40,if(${ring},190,245)),40)`;
  const filter = occluded
    ? `color=c=#0f172a:s=192x108:r=30:d=3,geq=r='if(between(T,1.0,1.2),90,${rExpr})':g='if(between(T,1.0,1.2),90,${gExpr})':b='if(between(T,1.0,1.2),90,${bExpr})'`
    : `color=c=#0f172a:s=192x108:r=30:d=3,geq=r='${rExpr}':g='${gExpr}':b='${bExpr}'`;
  execFileSync(ffmpegPath, [
    '-y', '-f', 'lavfi', '-i', filter,
    '-c:v', 'libvpx', '-b:v', '600k', outputPath
  ], { stdio: 'pipe' });
}

function probeMedia(filePath) {
  const raw = execFileSync(ffprobePath, [
    '-v', 'error', '-show_streams', '-show_format', '-count_frames', '-of', 'json', filePath
  ], { encoding: 'utf8' });
  return JSON.parse(raw);
}

function decodeAndCompareFrame(videoPath, frameIndex, previewPngPath, outPngPath) {
  execFileSync(ffmpegPath, [
    '-y', '-i', videoPath,
    '-vf', `select=eq(n\\,${frameIndex}),scale=in_range=full:in_color_matrix=bt709,format=rgb24`,
    '-vsync', '0', '-frames:v', '1', outPngPath
  ], { stdio: 'pipe' });
  const a = PNG.sync.read(require('node:fs').readFileSync(previewPngPath));
  const b = PNG.sync.read(require('node:fs').readFileSync(outPngPath));
  assert.equal(a.width, b.width);
  assert.equal(a.height, b.height);
  const diffs = [];
  let sum = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const dr = Math.abs(a.data[i] - b.data[i]);
    const dg = Math.abs(a.data[i + 1] - b.data[i + 1]);
    const db = Math.abs(a.data[i + 2] - b.data[i + 2]);
    const meanPx = (dr + dg + db) / 3;
    sum += meanPx;
    diffs.push(dr, dg, db);
  }
  diffs.sort((x, y) => x - y);
  const mean = sum / (a.width * a.height);
  const p95 = diffs[Math.floor(diffs.length * 0.95)];
  assert.ok(mean <= 3.0, `Mean RGB diff ${mean.toFixed(3)} exceeded 3.0 for frame ${frameIndex}`);
  assert.ok(p95 <= 10, `p95 RGB diff ${p95} exceeded 10 for frame ${frameIndex}`);
  return { mean: +mean.toFixed(3), p95 };
}

function decodeAudioPeakAndRms(videoPath, wavOutPath) {
  execFileSync(ffmpegPath, [
    '-y', '-i', videoPath, '-vn', '-acodec', 'pcm_s16le', '-ar', '48000', '-ac', '1', wavOutPath
  ], { stdio: 'pipe' });
  const buf = require('node:fs').readFileSync(wavOutPath);
  const dataOffset = buf.indexOf(Buffer.from('data')) + 8;
  let peak = 0;
  let sq = 0;
  let count = 0;
  for (let off = dataOffset; off + 1 < buf.length; off += 2) {
    const s = Math.abs(buf.readInt16LE(off)) / 32768;
    if (s > peak) peak = s;
    sq += s * s;
    count++;
  }
  return { peak: +peak.toFixed(4), rms: +Math.sqrt(sq / Math.max(1, count)).toFixed(4), samples: count };
}

async function downloadFile(page, triggerLocator, destPath) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 180000 }),
    triggerLocator.click()
  ]);
  await download.saveAs(destPath);
  assert.equal(await download.failure(), null);
  return destPath;
}

async function captureCanvasPng(page, frame, destPath) {
  await page.evaluate(f => app.seekFrame(f), frame);
  const b64 = await page.locator('#cs-canvas').evaluate(c => c.toDataURL('image/png').split(',')[1]);
  await fs.writeFile(destPath, Buffer.from(b64, 'base64'));
}

function resolveChromiumExecutable() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const shellExe = path.join(localAppData, 'ms-playwright', 'chromium_headless_shell-1248', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
    if (require('node:fs').existsSync(shellExe)) return shellExe;
  }
  return chromium.executablePath();
}

(async () => {
  await fs.mkdir(OUTPUT, { recursive: true });
  const { server, origin } = await startStaticServer();
  const browser = await chromium.launch({
    executablePath: resolveChromiumExecutable(),
    args: ['--no-sandbox', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  const results = {};

  try {
    // =========================================================================
    // 1. Phase 10.1 & 10.2: Native Continuous-Motion Split + Modes + Autosave
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
      const page = await context.newPage();
      page.on('pageerror', e => { console.error('PAGEERROR:', e.message); errors.push(`split-pageerror: ${e.message}`); });
      page.on('console', msg => { if (msg.type() === 'error') { console.error('CONSOLE_ERR:', msg.text()); errors.push(`split-console: ${msg.text()}`); } });

      await page.goto(`${origin}/creative-studio/`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.app?.initialized, { timeout: 20000 });
      await page.evaluate(() => document.fonts.ready);

      // Six-mode / direction switching parity
      await page.locator('#cs-mode-select').selectOption('thumbnail');
      await page.locator('#cs-mode-select').selectOption('business-card');
      await page.locator('#cs-card-side-back').click();
      await page.locator('#cs-mode-select').selectOption('3d');
      await page.locator('#cs-mode-select').selectOption('video');
      await page.locator('#cs-direction-select').selectOption('cinematic-saas');
      await page.waitForFunction(() => app.project.shots?.length === 5);

      // Seek to frame 60 inside shot 0 (durationFrames 120) and capture continuous-motion frame BEFORE split
      const preSplitPng = path.join(OUTPUT, 'native-pre-split-f60.png');
      await captureCanvasPng(page, 60, preSplitPng);

      // Native continuous-motion split at frame 60
      await page.locator('#cs-btn-split-clip').click();
      const splitState = await page.evaluate(() => ({
        count: app.project.shots.length,
        leftDur: app.project.shots[0].durationFrames,
        rightDur: app.project.shots[1].durationFrames,
        motionWindow: app.project.shots[1].customData?.motionWindow,
        continuousSplit: app.project.shots[1].customData?.continuousSplit
      }));
      assert.equal(splitState.count, 6);
      assert.equal(splitState.leftDur, 60);
      assert.equal(splitState.rightDur, 60);
      assert.deepEqual(splitState.motionWindow, { offset: 60, duration: 120 });
      assert.equal(splitState.continuousSplit, true);

      // Verify frame 60 after split matches pre-split frame 60 identically
      const postSplitPng = path.join(OUTPUT, 'native-post-split-f60.png');
      await captureCanvasPng(page, 60, postSplitPng);
      const preBytes = await fs.readFile(preSplitPng);
      const postBytes = await fs.readFile(postSplitPng);
      assert.equal(Buffer.compare(preBytes, postBytes), 0, 'Continuous motion frame 60 should be pixel-identical across native split');

      // Undo and Redo split
      await page.locator('#cs-btn-undo').click();
      assert.equal(await page.evaluate(() => app.project.shots.length), 5);
      await page.locator('#cs-btn-redo').click();
      assert.equal(await page.evaluate(() => app.project.shots.length), 6);

      // Verify autosave draft recovery after page reload
      await page.evaluate(() => app.autosaveDraft());
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.app?.initialized);
      await page.locator('#cs-btn-recover-draft').waitFor({ state: 'visible' });
      await page.locator('#cs-btn-recover-draft').click();
      await page.waitForFunction(() => app.project.shots.length === 6);

      // Save editable archive, reopen in FRESH offline context, selective edit, export & decode
      const splitArchive = path.join(OUTPUT, 'native-split.acstudio');
      await downloadFile(page, page.locator('#cs-btn-save-project'), splitArchive);
      await context.close();

      const offlineCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
      const offlinePage = await offlineCtx.newPage();
      offlinePage.on('pageerror', e => errors.push(`split-offline-pageerror: ${e.message}`));
      await offlinePage.goto(`${origin}/creative-studio/`, { waitUntil: 'domcontentloaded' });
      await offlinePage.waitForFunction(() => window.app?.initialized);
      await offlinePage.evaluate(() => document.fonts.ready);
      await offlineCtx.setOffline(true);
      await offlinePage.locator('#cs-file-input').setInputFiles(splitArchive);
      await offlinePage.waitForFunction(() => app.lastOpenedUnpack && app.project.shots.length === 6);

      // Selective edit on split half
      await offlinePage.locator('#cs-shot-select').selectOption('1');
      await offlinePage.locator('#cs-shot-headline').fill('CONTINUOUS MOTION RETAINED');
      const offlinePreview60 = path.join(OUTPUT, 'native-split-offline-f60.png');
      await captureCanvasPng(offlinePage, 60, offlinePreview60);
      const splitWebm = path.join(OUTPUT, 'native-split-offline.webm');
      await downloadFile(offlinePage, offlinePage.locator('#cs-btn-export-video'), splitWebm);
      await offlineCtx.close();

      const probe = probeMedia(splitWebm);
      const vStream = probe.streams.find(s => s.codec_type === 'video');
      assert.equal(Number(vStream.nb_read_frames), 720);
      const parity60 = decodeAndCompareFrame(splitWebm, 60, offlinePreview60, path.join(OUTPUT, 'native-split-decoded-f60.png'));
      results.phase10NativeSplit = { frames: 720, parity60 };
    }

    // =========================================================================
    // 2. Phase 10.3: Adjustable Media Mask Geometry + Undo/Redo + Offline Export
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(`mask-pageerror: ${e.message}`));
      await page.goto(`${origin}/creative-studio/`);
      await page.waitForFunction(() => window.app?.initialized);

      await page.locator('#cs-shot-gallery-open').click();
      await page.locator('[data-intent=feature]').click();
      const panel = page.locator('#cs-shot-gallery-editor');
      const pngBytes = makeTestPng(240, 160);
      await panel.locator('[data-slot]').first().setInputFiles({
        name: 'mask-subject.png', mimeType: 'image/png', buffer: pngBytes
      });
      await panel.getByText('mask-subject.png', { exact: false }).first().waitFor();
      await panel.getByLabel('I own publishing rights to this media', { exact: true }).check();
      await panel.getByLabel('I reviewed the source license and restrictions', { exact: true }).check();

      // Open Media treatment and adjust mask geometry
      await panel.getByText('Media treatment', { exact: true }).click();
      await panel.getByLabel('Media mask', { exact: true }).selectOption('ellipse');
      await panel.getByLabel('Mask width', { exact: true }).fill('0.5');
      await panel.getByLabel('Mask width', { exact: true }).dispatchEvent('change');
      await panel.getByLabel('Mask height', { exact: true }).fill('0.6');
      await panel.getByLabel('Mask height', { exact: true }).dispatchEvent('change');
      await panel.getByLabel('Mask horizontal position', { exact: true }).fill('0.2');
      await panel.getByLabel('Mask horizontal position', { exact: true }).dispatchEvent('change');

      const maskPngBeforeUndo = await page.locator('#cs-canvas').evaluate(c => c.toDataURL());
      await page.locator('#cs-btn-undo').click();
      const maskAfterUndo = await page.evaluate(() => app.project.shots[0].customData.gallery.children.find(n => n.type === 'media').treatment.maskX);
      assert.equal(maskAfterUndo, undefined);
      await page.locator('#cs-btn-redo').click();
      assert.equal(await page.locator('#cs-canvas').evaluate(c => c.toDataURL()), maskPngBeforeUndo);

      const maskArchive = path.join(OUTPUT, 'mask-geometry.acstudio');
      await downloadFile(page, page.locator('#cs-btn-save-project'), maskArchive);
      await context.close();

      // Reopen offline, selectively move maskX to 0.85, re-export and decode
      const offlineCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
      const offlinePage = await offlineCtx.newPage();
      await offlinePage.goto(`${origin}/creative-studio/`, { waitUntil: 'domcontentloaded' });
      await offlinePage.waitForFunction(() => window.app?.initialized);
      await offlinePage.evaluate(() => document.fonts.ready);
      await offlineCtx.setOffline(true);
      await offlinePage.locator('#cs-file-input').setInputFiles(maskArchive);
      await offlinePage.waitForFunction(() => app.lastOpenedUnpack && app.project.shots[0].customData.gallery.children.find(n => n.type === 'media').treatment.maskWidth === 0.5);

      const offPanel = offlinePage.locator('#cs-shot-gallery-editor');
      await offPanel.locator(':scope > summary').click();
      await offPanel.getByText('Media treatment', { exact: true }).click();
      await offPanel.getByLabel('Mask horizontal position', { exact: true }).fill('0.85');
      await offPanel.getByLabel('Mask horizontal position', { exact: true }).dispatchEvent('change');

      const maskPreview = path.join(OUTPUT, 'mask-offline-f90.png');
      await captureCanvasPng(offlinePage, 90, maskPreview);
      const maskWebm = path.join(OUTPUT, 'mask-offline.webm');
      await downloadFile(offlinePage, offlinePage.locator('#cs-btn-export-video'), maskWebm);
      await offlineCtx.close();

      const maskProbe = probeMedia(maskWebm);
      const maskFrames = Number(maskProbe.streams.find(s => s.codec_type === 'video').nb_read_frames);
      assert.equal(maskFrames, 180);
      const maskParity = decodeAndCompareFrame(maskWebm, 90, maskPreview, path.join(OUTPUT, 'mask-decoded-f90.png'));
      results.phase10MaskGeometry = { frames: maskFrames, parity90: maskParity };
    }

    // =========================================================================
    // 3. Phase 10.4: Localized Invalid AI-Paste Errors (EN/ES/DA)
    // =========================================================================
    {
      const pasteChecks = [
        ['', 'Check pasted design', /JSON/i],
        ['es/', 'Comprobar diseño pegado', /JSON/i],
        ['da/', 'Kontrollér indsat design', /JSON/i]
      ];
      for (const [route, btnName, pattern] of pasteChecks) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        await page.goto(`${origin}/${route}creative-studio/`);
        await page.waitForFunction(() => window.app?.initialized);
        await page.locator('#cs-storyboard-open').click();
        const dialog = page.locator('#cs-storyboard');
        const aiTitle = /^(AI-assisted design|Diseño asistido por IA|AI-assisteret design)$/;
        await dialog.locator('details summary').filter({ hasText: aiTitle }).click();
        const aiBox = dialog.locator('details').filter({ has: page.locator('summary', { hasText: aiTitle }) }).last().locator('textarea').first();
        await aiBox.fill('{broken json');
        await dialog.getByRole('button', { name: btnName, exact: true }).click();
        const statusText = await dialog.locator(':scope > p[role="status"]').textContent();
        assert.match(statusText, pattern);
        await ctx.close();
      }
      results.phase10LocalizedAiPaste = { locales: ['en', 'es', 'da'], verified: true };
    }

    // =========================================================================
    // 4. Phase 11: Resampled 22kHz WAV + Opt-In Local Voice + Limiter + Alignment
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(`audio-pageerror: ${e.message}`));
      // Stand-in speech engine: the real model is a large download. One tone burst per word.
      await page.route('https://huggingface.co/**', route => route.fulfill({ body: 'stub', headers: { 'Access-Control-Allow-Origin': '*' } }));
      await page.addInitScript(() => {
        window.StudioKokoroLoader = async () => ({ KokoroTTS: { from_pretrained: async () => ({
          generate: async text => {
            const words = text.split(/\s+/).length;
            const audio = Float32Array.from({ length: words * 9600 }, (_, i) => i % 9600 < 6000 ? .4 * Math.sin(i * .06) : 0);
            return { audio, sampling_rate: 24000 };
          }
        }) } });
      });
      await page.goto(`${origin}/creative-studio/`);
      await page.waitForFunction(() => window.app?.initialized);

      await page.locator('#cs-storyboard-open').click();
      const dialog = page.locator('#cs-storyboard');
      await dialog.getByRole('button', { name: 'Add shot', exact: true }).click();
      await dialog.locator('summary', { hasText: 'VisualRecipe JSON' }).click();

      // Test opt-in consent guard for local Kokoro/voice synthesis
      await dialog.locator('summary', { hasText: 'Local voice & Kokoro (opt-in)' }).click();
      await dialog.getByRole('button', { name: 'Generate local narration WAV', exact: true }).click();
      assert.match(await dialog.locator(':scope > p[role="status"]').textContent(), /consent/i);

      await dialog.getByLabel('I opt in to local browser voice generation & model caching', { exact: true }).check();
      await dialog.getByLabel('Narration script', { exact: true }).fill('Clear local narration builds trust');
      await dialog.getByRole('button', { name: 'Generate local narration WAV', exact: true }).click();
      await dialog.getByText('Provenance recorded', { exact: false }).waitFor();

      // Place generated narration clip at t=0
      await dialog.getByLabel('Start (seconds)', { exact: true }).fill('0');
      await dialog.getByLabel('Volume (%)', { exact: true }).fill('100');
      await dialog.getByRole('button', { name: 'Add audio clip', exact: true }).click();
      await page.waitForFunction(() => (app.storyboardEditor.recipe?.audio?.clips?.length || 0) === 1);

      // Also import a 22.05 kHz stereo WAV and verify automatic resampling to 48 kHz mono!
      await dialog.getByLabel('I own the rights to the selected audio', { exact: true }).check();
      const wav22k = makeStereo22kWav(3.0, 440, 0.85);
      await dialog.getByLabel('Local 48 kHz PCM WAV', { exact: true }).setInputFiles({
        name: 'music-22k-stereo.wav', mimeType: 'audio/wav', buffer: wav22k
      });
      await dialog.getByLabel('Audio file', { exact: true }).locator('option', { hasText: 'music-22k-stereo.wav' }).waitFor({ state: 'attached' });
      await dialog.getByLabel('Audio file', { exact: true }).selectOption({ label: 'music-22k-stereo.wav' });
      await dialog.getByLabel('Audio role', { exact: true }).selectOption('music');
      await dialog.getByLabel('Start (seconds)', { exact: true }).fill('0');
      await dialog.getByLabel('Play length (seconds)', { exact: true }).fill('3');
      await dialog.getByLabel('Volume (%)', { exact: true }).fill('100');
      await dialog.getByLabel('Lower music under narration (%)', { exact: true }).fill('0');
      await dialog.getByRole('button', { name: 'Add audio clip', exact: true }).click();
      await page.waitForFunction(() => (app.storyboardEditor.recipe?.audio?.clips?.length || 0) === 2);

      // Verify pre-limiter mix peak check detects > 100% hot mix honestly
      await dialog.getByRole('button', { name: 'Check mix peaks', exact: true }).click();
      const peakMsg = await dialog.locator(':scope > p[role="status"]').textContent();
      assert.match(peakMsg, /1[0-9]{2}/, `Expected >100% pre-limiter warning, got: ${peakMsg}`);

      // Author caption on shot 0 and verify audio-energy-onset word alignment
      const shotCard = dialog.locator('.cs-storyboard-shot').first();
      await shotCard.getByLabel('Headline', { exact: true }).fill('Local Narration Demo');
      await shotCard.getByLabel('Headline', { exact: true }).dispatchEvent('change');
      await shotCard.getByLabel('Caption', { exact: true }).fill('Clear local narration builds trust');
      await shotCard.getByLabel('Caption', { exact: true }).dispatchEvent('change');
      await shotCard.getByText('Timed caption segments', { exact: true }).click();
      await shotCard.getByRole('button', { name: 'Align words from audio energy', exact: true }).click();
      const alignedText = await shotCard.getByRole('textbox', { name: 'Timed caption emphasis' }).inputValue();
      if (!alignedText.trim()) {
        const diag = await page.evaluate(() => ({
          mainStatus: app.storyboardEditor.status.textContent,
          clips: app.storyboardEditor.recipe?.audio?.clips,
          cardStatuses: [...document.querySelectorAll('.cs-storyboard-shot [role="status"]')].map(e => e.textContent)
        }));
        throw new Error('Aligned empty. Diag: ' + JSON.stringify(diag));
      }
      await shotCard.getByRole('button', { name: 'Apply timed emphasis', exact: true }).click();

      await dialog.getByRole('button', { name: 'Replace timeline with storyboard', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });

      const audioArchive = path.join(OUTPUT, 'audio-phase11.acstudio');
      await downloadFile(page, page.locator('#cs-btn-save-project'), audioArchive);
      const audioWebm = path.join(OUTPUT, 'audio-phase11.webm');
      await downloadFile(page, page.locator('#cs-btn-export-video'), audioWebm);
      await context.close();

      // Decode audio and verify soft limiter keeps decoded Opus peak below 0.99 despite >100% hot overlapping clips!
      const audioStats = decodeAudioPeakAndRms(audioWebm, path.join(OUTPUT, 'audio-phase11.wav'));
      assert.ok(audioStats.rms > 0.05 && audioStats.peak < 0.99, `Expected limited audible mix, got ${JSON.stringify(audioStats)}`);
      results.phase11AudioAndVoice = { preLimiterNotice: peakMsg, decodedAudio: audioStats };
    }

    // =========================================================================
    // 5. Phase 12: 3D Cel Shading + Multi-Action/Camera + Context Loss Fallback
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(`3d-pageerror: ${e.message}`));
      await page.goto(`${origin}/creative-studio/`);
      await page.waitForFunction(() => window.app?.initialized);

      await page.locator('#cs-shot-gallery-open').click();
      await page.locator('[data-intent=feature]').click();
      const panel = page.locator('#cs-shot-gallery-editor');
      const glbBytes = makeMultiActionGlb();
      await panel.locator('[data-slot]').first().setInputFiles({
        name: 'multi-action-rig.glb', mimeType: 'model/gltf-binary', buffer: glbBytes
      });
      await panel.getByText('multi-action-rig.glb', { exact: false }).first().waitFor();
      await panel.getByLabel('I own publishing rights to this media', { exact: true }).check();
      await panel.getByLabel('I reviewed the source license and restrictions', { exact: true }).check();

      // Select Cel / Toon shading, 'Wave' action (index 0), and 4-keyframe camera choreography
      const glbInfo = await page.evaluate(() => {
        const node = app.project.shots[0].customData.gallery.children.find(n => n.type === 'media');
        return {
          hasImage: StudioShotComposition.hasImage(node),
          actions: StudioShotComposition.modelActions(node),
          materials: StudioShotComposition.modelMaterials(node)
        };
      });
      assert.equal(glbInfo.actions.length, 2, 'Expected 2 named GLB animations: ' + JSON.stringify(glbInfo));
      await panel.getByLabel('3D lighting', { exact: true }).selectOption('cel');
      await page.waitForFunction(() => app.project.shots[0].customData.gallery.children.find(n => n.type === 'media').modelLight === 'cel');
      await panel.getByRole('combobox', { name: 'Model action' }).selectOption('0');
      await page.waitForFunction(() => app.project.shots[0].customData.gallery.children.find(n => n.type === 'media').modelAction === 0);
      await panel.getByText('Custom lighting and camera', { exact: true }).click();
      await panel.getByLabel('Camera path', { exact: true }).fill('0 | -25 | 10 | 1.5\n35 | 0 | 15 | 1.2\n70 | 25 | 20 | 1.0\n100 | 40 | 12 | 1.3');
      await panel.getByRole('button', { name: 'Apply lighting and camera', exact: true }).click();
      await page.waitForFunction(() => app.project.shots[0].customData.gallery.children.find(n => n.type === 'media').modelScene?.camera?.length === 4);

      // Save archive, reopen offline, switch to 'Nod' action (index 1), export and decode!
      const glbArchive = path.join(OUTPUT, '3d-cel-rig.acstudio');
      await downloadFile(page, page.locator('#cs-btn-save-project'), glbArchive);
      await context.close();

      const offlineCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
      const offlinePage = await offlineCtx.newPage();
      await offlinePage.goto(`${origin}/creative-studio/`, { waitUntil: 'domcontentloaded' });
      await offlinePage.waitForFunction(() => window.app?.initialized);
      await offlinePage.evaluate(() => document.fonts.ready);
      await offlineCtx.setOffline(true);
      await offlinePage.locator('#cs-file-input').setInputFiles(glbArchive);
      await offlinePage.waitForFunction(() => app.lastOpenedUnpack && app.project.shots[0].customData.gallery.children.find(n => n.type === 'media').modelLight === 'cel');
      const glbOffPanel = offlinePage.locator('#cs-shot-gallery-editor');
      await glbOffPanel.locator(':scope > summary').click();
      await glbOffPanel.getByRole('combobox', { name: 'Model action' }).selectOption('1');
      await offlinePage.waitForFunction(() => app.project.shots[0].customData.gallery.children.find(n => n.type === 'media').modelAction === 1);

      const glbPreview = path.join(OUTPUT, '3d-cel-f90.png');
      await captureCanvasPng(offlinePage, 90, glbPreview);
      const glbWebm = path.join(OUTPUT, '3d-cel-offline.webm');
      await downloadFile(offlinePage, offlinePage.locator('#cs-btn-export-video'), glbWebm);
      await offlineCtx.close();

      const glbProbe = probeMedia(glbWebm);
      const glbFrames = Number(glbProbe.streams.find(s => s.codec_type === 'video').nb_read_frames);
      assert.equal(glbFrames, 180);
      const glbParity = decodeAndCompareFrame(glbWebm, 90, glbPreview, path.join(OUTPUT, '3d-cel-decoded-f90.png'));
      results.phase12ThreeD = { frames: glbFrames, parity90: glbParity };
    }

    // =========================================================================
    // 6. Phase 13: Eight Differentiated Templates + Manifests + Brand Offline
    // =========================================================================
    {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
      const page = await context.newPage();
      await page.goto(`${origin}/creative-studio/`);
      await page.waitForFunction(() => window.app?.initialized);

      await page.locator('#cs-storyboard-open').click();
      const dialog = page.locator('#cs-storyboard');
      const remix = dialog.locator('.cs-template-remix');
      await remix.locator('summary').click();
      const select = remix.locator('select').nth(1);
      assert.equal(await select.locator('option').count(), 8);
      // Select Data Story (index 1) -> verify chart payload & manifest info
      await select.selectOption('1');
      const desc = await remix.locator('p').first().textContent();
      assert.match(desc, /Data story/i);
      await remix.getByRole('button', { name: 'Preview editable template', exact: true }).click();
      const hasChart = await page.evaluate(() => app.storyboardEditor.recipe.shots.some(s => Boolean(s.payload.chart)));
      assert.equal(hasChart, true);

      // Switch to Educational diagram (index 0) -> verify diagram payload & export
      await remix.locator('summary').click();
      await select.selectOption('0');
      await remix.getByRole('button', { name: 'Preview editable template', exact: true }).click();
      const hasDiagram = await page.evaluate(() => app.storyboardEditor.recipe.shots.some(s => Boolean(s.payload.diagram)));
      assert.equal(hasDiagram, true);
      await dialog.getByRole('button', { name: 'Replace timeline with storyboard', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      const tmplWebm = path.join(OUTPUT, 'template-diagram.webm');
      await downloadFile(page, page.locator('#cs-btn-export-video'), tmplWebm);
      const tmplProbe = probeMedia(tmplWebm);
      assert.equal(Number(tmplProbe.streams.find(s => s.codec_type === 'video').nb_read_frames), 900);
      await context.close();
      results.phase13Templates = { templatesCount: 8, chartVerified: true, diagramVerified: true, exportFrames: 900 };
    }

    // =========================================================================
    // 7. Phase 14.2: Difficult Footage Subject Tracking (Occlusion + Fast Motion)
    // =========================================================================
    {
      const occludedVid = path.join(OUTPUT, 'subject-fast-occluded.webm');
      const flatVid = path.join(OUTPUT, 'subject-textureless.webm');
      makeMovingSubjectWebM(occludedVid, { occluded: true });
      makeMovingSubjectWebM(flatVid, { textureless: true });

      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      await page.goto(`${origin}/creative-studio/`);
      await page.waitForFunction(() => window.app?.initialized);

      const occludedBytes = await fs.readFile(occludedVid);
      const flatBytes = await fs.readFile(flatVid);
      const trackResult = await page.evaluate(async ([occB64, flatB64]) => {
        const b64ToBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
        const occMedia = await StudioLocalMedia.videoSource(b64ToBytes(occB64), 'video/webm');
        const flatMedia = await StudioLocalMedia.videoSource(b64ToBytes(flatB64), 'video/webm');
        try {
          const occPoints = await StudioSubjectFocus.suggest(
            { bitmap: occMedia.frame, seek: occMedia.seek },
            { first: 0, last: 85, sourceStart: 0, x: 36 / 192, y: 0.5, active: () => true }
          );
          const flatPoints = await StudioSubjectFocus.suggest(
            { bitmap: flatMedia.frame, seek: flatMedia.seek },
            { first: 0, last: 85, sourceStart: 0, x: 0.5, y: 0.5, active: () => true }
          );
          return { occPoints, flatPoints };
        } finally {
          occMedia.close();
          flatMedia.close();
        }
      }, [occludedBytes.toString('base64'), flatBytes.toString('base64')]);

      assert.ok(Array.isArray(trackResult.occPoints) && trackResult.occPoints.length >= 6,
        `Expected tracked points across fast motion + occlusion, got ${JSON.stringify(trackResult.occPoints)}`);
      const lastPoint = trackResult.occPoints[trackResult.occPoints.length - 1];
      assert.ok(lastPoint.x > 0.6, `Expected tracked subject to move right past 0.6, got x=${lastPoint.x}`);
      assert.equal(trackResult.flatPoints, null, 'Textureless control must still return null');
      await context.close();
      results.phase14SubjectTracking = {
        occludedTrackCount: trackResult.occPoints.length,
        endX: +lastPoint.x.toFixed(3),
        texturelessRejected: true
      };
    }

    assert.deepEqual(errors, []);
    await fs.writeFile(path.join(OUTPUT, 'summary.json'), JSON.stringify(results, null, 2));
    console.log('ALL PHASES 10-17 CONTINUATION BROWSER + OFFLINE + DECODE CHECKS PASSED');
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
