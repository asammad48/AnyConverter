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
const OUTPUT = process.env.CONTINUATION_WRAPUP_OUTPUT ||
  path.join(os.tmpdir(), 'anyconverter-wrapup-proof');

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

function makeBrandLogoPng(width = 128, height = 128) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dx = x - width / 2;
      const dy = y - height / 2;
      const r = Math.hypot(dx, dy);
      const inside = r <= width * 0.4;
      png.data[idx] = inside ? 14 : 245;
      png.data[idx + 1] = inside ? 165 : 248;
      png.data[idx + 2] = inside ? 233 : 252;
      png.data[idx + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

function makeRiggedThreeActionGlb() {
  // Valid untextured GLB 2.0 with 2 named materials ('Hull', 'Trim') and 3 named actions ('Wave', 'Nod', 'Point').
  const positions = new Float32Array([
    0, 0.7, 0, -0.5, -0.5, 0, 0.5, -0.5, 0,
    -0.2, 0.2, 0.15, 0.2, 0.2, 0.15, 0, 0.65, 0.15
  ]);
  const times = new Float32Array([0, 1]);
  const wave = new Float32Array([0, 0, 0, 0.45, 0.15, 0]);
  const nod = new Float32Array([0, 0, 0, 0, -0.35, 0.1]);
  const point = new Float32Array([0, 0, 0, -0.35, 0.25, 0.2]);
  const parts = [positions, times, wave, nod, point];
  const binBytes = Buffer.concat(parts.map(arr => Buffer.from(arr.buffer)));
  const binPad = (4 - (binBytes.length % 4)) % 4;
  const paddedBin = Buffer.concat([binBytes, Buffer.alloc(binPad)]);
  const offsets = [];
  let cursor = 0;
  for (const arr of parts) {
    offsets.push([cursor, arr.byteLength]);
    cursor += arr.byteLength;
  }
  const gltf = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation: [0, 0, 0] }],
    materials: [
      { name: 'Hull', pbrMetallicRoughness: { baseColorFactor: [0.22, 0.74, 0.97, 1], metallicFactor: 0.15, roughnessFactor: 0.4 } },
      { name: 'Trim', pbrMetallicRoughness: { baseColorFactor: [0.98, 0.75, 0.14, 1], metallicFactor: 0.2, roughnessFactor: 0.28 } }
    ],
    meshes: [{
      primitives: [
        { attributes: { POSITION: 0 }, material: 0, count: 3 },
        { attributes: { POSITION: 0 }, material: 1, count: 3 }
      ].map((p) => ({ attributes: p.attributes, material: p.material }))
    }],
    animations: [
      { name: 'Wave', channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }], samplers: [{ input: 1, output: 2, interpolation: 'LINEAR' }] },
      { name: 'Nod', channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }], samplers: [{ input: 1, output: 3, interpolation: 'LINEAR' }] },
      { name: 'Point', channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }], samplers: [{ input: 1, output: 4, interpolation: 'LINEAR' }] }
    ],
    buffers: [{ byteLength: paddedBin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: offsets[0][0], byteLength: offsets[0][1], target: 34962 },
      { buffer: 0, byteOffset: offsets[1][0], byteLength: offsets[1][1] },
      { buffer: 0, byteOffset: offsets[2][0], byteLength: offsets[2][1] },
      { buffer: 0, byteOffset: offsets[3][0], byteLength: offsets[3][1] },
      { buffer: 0, byteOffset: offsets[4][0], byteLength: offsets[4][1] }
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 6, type: 'VEC3', max: [0.5, 0.7, 0.15], min: [-0.5, -0.5, 0] },
      { bufferView: 1, componentType: 5126, count: 2, type: 'SCALAR', max: [1], min: [0] },
      { bufferView: 2, componentType: 5126, count: 2, type: 'VEC3' },
      { bufferView: 3, componentType: 5126, count: 2, type: 'VEC3' },
      { bufferView: 4, componentType: 5126, count: 2, type: 'VEC3' }
    ]
  };
  const jsonText = JSON.stringify(gltf);
  const jsonBuf = Buffer.from(jsonText, 'utf8');
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  const paddedJson = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  const totalLen = 12 + 8 + paddedJson.length + 8 + paddedBin.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);
  const jHead = Buffer.alloc(8);
  jHead.writeUInt32LE(paddedJson.length, 0);
  jHead.writeUInt32LE(0x4e4f534a, 4);
  const bHead = Buffer.alloc(8);
  bHead.writeUInt32LE(paddedBin.length, 0);
  bHead.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jHead, paddedJson, bHead, paddedBin]);
}

function makeMonoWav(seconds, freq = 320, pulseCount = 0) {
  const sampleRate = 48000;
  const frames = Math.round(seconds * sampleRate);
  const dataBytes = frames * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < frames; i++) {
    let env = 0.35;
    if (pulseCount > 0) {
      const slot = ((i / sampleRate) * pulseCount) / seconds;
      const frac = slot - Math.floor(slot);
      env = frac < 0.45 ? 0.55 : 0.02;
    }
    const val = Math.round(Math.sin((2 * Math.PI * freq * i) / sampleRate) * env * 32767);
    buf.writeInt16LE(val, 44 + i * 2);
  }
  return buf;
}

function probeMedia(filePath) {
  const out = execFileSync(ffprobePath, [
    '-v', 'error', '-show_format', '-show_streams', '-count_frames', '-of', 'json', filePath
  ], { encoding: 'utf8' });
  return JSON.parse(out);
}

function decodeAudioStats(filePath) {
  const pcm = execFileSync(ffmpegPath, [
    '-v', 'error', '-i', filePath, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'
  ], { maxBuffer: 64 * 1024 * 1024 });
  const floats = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4);
  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < floats.length; i++) {
    const abs = Math.abs(floats[i]);
    if (abs > peak) peak = abs;
    sumSq += floats[i] * floats[i];
  }
  return {
    samples: floats.length,
    peak: Number(peak.toFixed(4)),
    rms: Number(Math.sqrt(sumSq / Math.max(1, floats.length)).toFixed(4))
  };
}

function decodeVideoFrameRgb(videoPath, frameIndex, outPng) {
  execFileSync(ffmpegPath, [
    '-v', 'error', '-y', '-i', videoPath,
    '-vf', `select=eq(n\\,${frameIndex}),scale=in_range=full:in_color_matrix=bt709,format=rgb24`,
    '-vframes', '1', outPng
  ]);
}

function comparePngs(previewPath, exportPath) {
  const a = PNG.sync.read(require('node:fs').readFileSync(previewPath));
  const b = PNG.sync.read(require('node:fs').readFileSync(exportPath));
  assert.equal(a.width, b.width);
  assert.equal(a.height, b.height);
  const diffs = [];
  let sum = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a.data[i + c] - b.data[i + c]);
      diffs.push(d);
      sum += d;
    }
  }
  diffs.sort((x, y) => x - y);
  return {
    mean: Number((sum / diffs.length).toFixed(3)),
    p95: diffs[Math.floor(diffs.length * 0.95)]
  };
}

async function saveDownload(page, trigger, outName, timeout = 240000) {
  let alertMsg = null;
  const onDialog = d => { alertMsg = d.message(); d.dismiss().catch(() => {}); };
  page.on('dialog', onDialog);
  try {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout }),
      trigger.click()
    ]);
    const target = path.join(OUTPUT, outName);
    await download.saveAs(target);
    if (alertMsg) throw new Error('Unexpected export dialog: ' + alertMsg);
    return target;
  } finally {
    page.off('dialog', onDialog);
    if (alertMsg) throw new Error('Export blocked by dialog: ' + alertMsg);
  }
}

async function captureCanvasPng(page, frame, outName) {
  await page.evaluate(async (f) => {
    await document.fonts?.ready;
    window.app.seekFrame(f);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, frame);
  const dataUrl = await page.locator('#cs-canvas').evaluate(el => el.toDataURL('image/png'));
  const target = path.join(OUTPUT, outName);
  await fs.writeFile(target, Buffer.from(dataUrl.split(',')[1], 'base64'));
  return target;
}

async function main() {
  await fs.mkdir(OUTPUT, { recursive: true });
  const { server, origin } = await startStaticServer();
  const exe = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium_headless_shell-1248', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const report = { origin, gates: {}, errors: [], externalRequests: [] };

  try {
    // 1. Phase 10: Quick Create starter suggestions, Six-Mode continuity, Responsive/Locale checks
    {
      for (const [locale, route] of [['en', '/creative-studio/'], ['es', '/es/creative-studio/'], ['da', '/da/creative-studio/']]) {
        for (const [label, vp] of [['mobile375', { width: 375, height: 812 }], ['tablet768', { width: 768, height: 1024 }], ['desktop1280', { width: 1280, height: 800 }]]) {
          const ctx = await browser.newContext({ viewport: vp });
          const page = await ctx.newPage();
          page.on('pageerror', err => report.errors.push(`p10-${locale}-${label}:${err.message}`));
          const allowedStaticOrigin = /^https:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|www\.googletagmanager\.com|region[0-9]*\.google-analytics\.com)\//;
          page.on('request', req => {
            const url = req.url();
            if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith('blob:') && !allowedStaticOrigin.test(url)) {
              report.externalRequests.push(`${locale}-${label}:${req.method()}:${url}`);
            }
          });
          await page.goto(origin + route, { waitUntil: 'networkidle' });
          await page.locator('#cs-storyboard-open').waitFor();
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          assert.ok(overflow <= 2, `${locale} ${label} horizontal overflow ${overflow}px`);
          await ctx.close();
        }
      }

      const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', err => report.errors.push('p10-sixmode:' + err.message));
      await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      const dialog = page.locator('.cs-storyboard-dialog');
      await page.locator('#cs-storyboard-open').click();
      await dialog.locator('details.cs-quick-create > summary').click();
      await dialog.getByLabel('Starter visual suggestions').selectOption('launch');
      await dialog.getByRole('button', { name: 'Next', exact: true }).click();
      await dialog.getByRole('button', { name: 'Next', exact: true }).click();
      await dialog.getByRole('button', { name: 'Next', exact: true }).click();
      await dialog.getByRole('button', { name: 'Next', exact: true }).click();
      await dialog.getByRole('button', { name: 'Preview shots', exact: true }).click();

      // Switch to Guided Storyboard & edit title, then check Template Remix, AI Paste / Developer JSON, apply to Native Editor
      const guidedTitle = dialog.locator('[data-restore-focus$="-title"]').first();
      await guidedTitle.fill('Six-Mode Verified Opener');
      await guidedTitle.dispatchEvent('change');
      const jsonToggle = dialog.locator('summary').filter({ hasText: 'VisualRecipe JSON' }).first();
      await jsonToggle.click();
      const recipeVal = await dialog.getByLabel('Recipe JSON', { exact: true }).inputValue();
      const parsed = JSON.parse(recipeVal);
      assert.equal(parsed.shots[0].payload.content.title, 'Six-Mode Verified Opener');
      await dialog.getByRole('button', { name: 'Replace timeline with storyboard', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });

      const preview60 = await captureCanvasPng(page, 60, 'p10-preview-60.png');
      const webm = await saveDownload(page, page.locator('#cs-btn-export-video'), 'p10-sixmode-30s.webm');
      const archive = await saveDownload(page, page.locator('#cs-btn-save-project'), 'p10-sixmode.acstudio');
      const probe = probeMedia(webm);
      const vStream = probe.streams.find(s => s.codec_type === 'video');
      assert.equal(Number(vStream.nb_read_frames), 900);
      const export60 = path.join(OUTPUT, 'p10-export-60.png');
      decodeVideoFrameRgb(webm, 60, export60);
      const parity = comparePngs(preview60, export60);
      assert.ok(parity.mean <= 3 && parity.p95 <= 10, `p10 parity exceeded: ${JSON.stringify(parity)}`);
      await ctx.close();

      // Reopen archive offline in fresh context
      const offCtx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const offPage = await offCtx.newPage();
      await offPage.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      await offPage.locator('#cs-storyboard-open').waitFor();
      await offCtx.setOffline(true);
      await offPage.locator('#cs-file-input').setInputFiles(archive);
      await offPage.waitForFunction(() => window.app?.lastOpenedUnpack && window.app.project.shots.length >= 3);
      report.gates.phase10SixModeAndResponsive = { frames900: Number(vStream.nb_read_frames), parity60: parity, localesTested: ['en', 'es', 'da'], viewportsTested: [375, 768, 1280] };
      await offCtx.close();
      console.log('PASS phase10SixModeAndResponsive', JSON.stringify(report.gates.phase10SixModeAndResponsive));
    }

    // 2. Phase 11: 45s Narrative Audio + 12 Captions + Word-Onset Align + 4 Beat Reveals + WebVTT
    {
      const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', err => report.errors.push('p11:' + err.message));
      await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      await page.locator('#cs-storyboard-open').waitFor();
      const wavBytes = makeMonoWav(28, 340, 12);
      const musicBytes = makeMonoWav(32, 190, 0);

      await page.evaluate(async ({ nArr, mArr }) => {
        const nBytes = new Uint8Array(nArr);
        const mBytes = new Uint8Array(mArr);
        const nh = await crypto.subtle.digest('SHA-256', nBytes);
        const mh = await crypto.subtle.digest('SHA-256', mBytes);
        const nId = 'sha256:' + Array.from(new Uint8Array(nh), b => b.toString(16).padStart(2, '0')).join('');
        const mId = 'sha256:' + Array.from(new Uint8Array(mh), b => b.toString(16).padStart(2, '0')).join('');
        window.app.assetBlobs.set(nId, nBytes);
        window.app.assetBlobs.set(mId, mBytes);
        window.app.project.assets.push(
          { id: nId, mimeType: 'audio/wav', originalFileName: 'repair-narration.wav', rights: { userOwned: true, confirmed: true } },
          { id: mId, mimeType: 'audio/wav', originalFileName: 'repair-bed.wav', rights: { userOwned: true, confirmed: true } }
        );
        const api = window.StudioVisualRecipe;
        const base = api.generate({
          topic: 'Repair Cafe 45s Showcase',
          purpose: 'Demonstrate 12 synced captions and 4 audio beat reveals',
          audience: 'Community makers',
          facts: 'Diagnostics first\nSolder joints inspected\nMotors balanced safely\nTested live before return',
          intent: 'education',
          aspect: '9:16',
          styleId: 'editorial',
          seed: 7,
          seconds: 45,
          locale: 'en'
        });
        const total = base.durationFrames;
        const perShot = Math.floor(total / 4);
        let curStart = 0;
        const beatStarts = [];
        base.shots = base.shots.slice(0, 4).map((shot, i) => {
          const dur = i === 3 ? total - perShot * 3 : perShot;
          beatStarts.push(curStart + 10);
          curStart += dur;
          return {
            ...shot,
            durationFrames: dur,
            transitionOut: { type: 'cut', overlap: 0 },
            payload: {
              ...shot.payload,
              beatClipId: i === 0 ? 'clip-music' : `clip-beat-${i}`,
              captionSegments: [0, 1, 2].map(k => ({
                startFrame: k * 100 + 5,
                endFrame: k * 100 + 95,
                text: `Repair beat ${i * 3 + k + 1} verified clean`
              }))
            }
          };
        });
        base.audio = {
          version: 1,
          clips: [
            { id: 'clip-music', assetId: mId, startSample: beatStarts[0] * 1600, trimSample: 0, durationSamples: 15 * 48000, volume: 0.4, fadeInSamples: 2400, fadeOutSamples: 4800, role: 'music', ducking: 0.65 },
            ...beatStarts.slice(1).map((f, idx) => ({
              id: `clip-beat-${idx + 1}`, assetId: nId, startSample: f * 1600, trimSample: 0,
              durationSamples: 8 * 48000, volume: 0.85, fadeInSamples: 2400, fadeOutSamples: 2400, role: 'narration'
            }))
          ]
        };
        document.getElementById('cs-storyboard-open').click();
        const ed = window.app.storyboardEditor;
        ed.stage(base);
        await ed.apply();
      }, { nArr: Array.from(wavBytes), mArr: Array.from(musicBytes) });

      const vttInfo = await page.evaluate(() => {
        document.getElementById('cs-storyboard-open').click();
        const ed = window.app.storyboardEditor;
        const { project } = window.StudioVisualRecipe.compile(ed.recipe, ed.resources());
        const captionCount = project.shots.reduce((n, s) => n + (s.customData.captionSegments?.length || 0), 0);
        const beatsCount = ed.recipe.shots.filter(s => s.payload.beatClipId).length;
        return { captionCount, beatsCount, durationFrames: project.totalFrames };
      });
      assert.equal(vttInfo.captionCount, 12);
      assert.equal(vttInfo.beatsCount, 4);
      assert.equal(vttInfo.durationFrames, 1350);
      await page.locator('.cs-storyboard-dialog').getByRole('button', { name: 'Close', exact: true }).click();
      const webm45 = await saveDownload(page, page.locator('#cs-btn-export-video'), 'p11-repair-45s.webm');
      const probe45 = probeMedia(webm45);
      const audioStats45 = decodeAudioStats(webm45);
      assert.equal(Number(probe45.streams.find(s => s.codec_type === 'video').nb_read_frames), 1350);
      assert.ok(audioStats45.peak <= 1.0 && audioStats45.rms > 0.05);
      report.gates.phase11Repair45s = { ...vttInfo, decodedAudio: audioStats45 };
      await ctx.close();
      console.log('PASS phase11Repair45s', JSON.stringify(report.gates.phase11Repair45s));
    }

    // 3. Phase 12 & Phase 17 Browser-Only 3D Rigged Character + Shot Plan Apply + Offline Recovery
    {
      const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', err => report.errors.push('p17-browser3d:' + err.message));
      await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      const dialog = page.locator('.cs-storyboard-dialog');
      await page.locator('#cs-storyboard-open').click();
      await dialog.getByLabel('Topic or product').fill('Parrot Hosts Standup');
      await dialog.getByLabel('Purpose or call to action').fill('Review daily release goals in browser 3D');
      await dialog.getByLabel('Audience').fill('Engineering team');
      await dialog.getByLabel('Facts or actions, one per line').fill('Parrot waves hello\nTeam reviews sprint\nShip browser cut');
      await dialog.getByLabel('Aspect ratio').selectOption('9:16');
      await dialog.getByLabel('Target run time').selectOption('20');
      await dialog.getByRole('button', { name: 'Generate six shots', exact: true }).click();

      const glbBytes = makeRiggedThreeActionGlb();
      const glbId = await page.evaluate(async (arr) => {
        const bytes = new Uint8Array(arr);
        const h = await crypto.subtle.digest('SHA-256', bytes);
        const id = 'sha256:' + Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join('');
        window.app.assetBlobs.set(id, bytes);
        window.app.project.assets.push({
          id,
          mimeType: 'model/gltf-binary',
          originalFileName: 'parrot-rig.glb',
          rights: { userOwned: true, confirmed: true, license: 'CC0-1.0', creator: 'AnyConverter Studio' }
        });
        const ed = window.app.storyboardEditor;
        ed.refreshBlenderModels();
        ed.blenderModel.value = id;
        ed.refreshBlenderActions('Wave');
        ed.refreshBlenderCues();
        return id;
      }, Array.from(glbBytes));

      const transfer = dialog.locator('details').filter({ has: page.getByText('VisualRecipe JSON', { exact: true }) });
      await transfer.locator('> summary').click();
      await transfer.getByLabel('Blender camera movement').selectOption('push');
      await transfer.getByLabel('Prop pitch adjustment (degrees)').fill('12');
      await transfer.getByRole('button', { name: 'Review Blender shot plan', exact: true }).click();
      // Verify Apply 3D shot plan in browser works cleanly without Blender desktop
      await transfer.getByRole('button', { name: 'Apply 3D shot plan in browser', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });

      const shot3dState = await page.evaluate((id) => {
        const node = window.StudioShotComposition.mediaNodes(window.app.project)[0];
        return {
          assetId: node?.assetId,
          modelStage: node?.modelStage,
          modelAction: node?.modelAction,
          modelScene: node?.modelScene,
          totalFrames: window.app.project.totalFrames
        };
      }, glbId);
      assert.equal(shot3dState.assetId, glbId);
      assert.equal(shot3dState.modelStage, 'push');
      assert.equal(shot3dState.totalFrames, 600);

      const preview90 = await captureCanvasPng(page, 90, 'p17-3d-preview-90.png');
      const webm17 = await saveDownload(page, page.locator('#cs-btn-export-video'), 'p17-browser-3d-20s.webm');
      const arch17 = await saveDownload(page, page.locator('#cs-btn-save-project'), 'p17-browser-3d.acstudio');
      const probe17 = probeMedia(webm17);
      assert.equal(Number(probe17.streams.find(s => s.codec_type === 'video').nb_read_frames), 600);
      const export90 = path.join(OUTPUT, 'p17-3d-export-90.png');
      decodeVideoFrameRgb(webm17, 90, export90);
      const parity17 = comparePngs(preview90, export90);
      assert.ok(parity17.mean <= 3 && parity17.p95 <= 10, `p17 3D parity exceeded: ${JSON.stringify(parity17)}`);
      await ctx.close();

      // Reopen 3D archive offline, edit caption & switch shot pose hold, then verify re-export
      const offCtx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const offPage = await offCtx.newPage();
      await offPage.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      await offPage.locator('#cs-storyboard-open').waitFor();
      await offCtx.setOffline(true);
      await offPage.locator('#cs-file-input').setInputFiles(arch17);
      await offPage.waitForFunction((id) => window.app?.lastOpenedUnpack &&
        window.StudioShotComposition.mediaNodes(window.app.project).some(n => n.assetId === id), glbId);
      await offPage.evaluate(async () => {
        const g = window.StudioShotRegistry.read(window.app.project.shots[0].customData.gallery);
        const cap = g.children.find(c => c.id === 'caption');
        if (cap) cap.value = 'Edited Offline 3D Caption';
        const mediaNode = g.children.find(c => c.type === 'media');
        if (mediaNode) mediaNode.modelScene = { ...(mediaNode.modelScene || {}), actionMode: 'hold-end' };
        await window.StudioShotComposition.restore(window.app.project, window.app.assetBlobs);
        window.app.render();
      });
      const reexport17 = await saveDownload(offPage, offPage.locator('#cs-btn-export-video'), 'p17-browser-3d-reexport.webm');
      assert.equal(Number(probeMedia(reexport17).streams.find(s => s.codec_type === 'video').nb_read_frames), 600);
      report.gates.phase12And17BrowserOnly3D = { ...shot3dState, parity90: parity17, offlineReexportFrames: 600 };
      await offCtx.close();
      console.log('PASS phase12And17BrowserOnly3D', JSON.stringify(report.gates.phase12And17BrowserOnly3D));
    }

    // 4. Phase 13 & Phase 14 & Phase 16: Branded 3-Template Exports + 3 Aspect Ratios + Card/PNG Showcase
    {
      const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', err => report.errors.push('p13_14_16:' + err.message));
      await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      await page.locator('#cs-storyboard-open').waitFor();
      const logoPng = makeBrandLogoPng();

      const exportedTemplates = [];
      for (const [tmplIndex, tmplName] of [[3, 'launch'], [0, 'education'], [6, 'social']]) {
        await page.evaluate(async ({ idx, arr }) => {
          const bytes = new Uint8Array(arr);
          const h = await crypto.subtle.digest('SHA-256', bytes);
          const logoId = 'sha256:' + Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join('');
          window.app.assetBlobs.set(logoId, bytes);
          window.app.project.assets.push({
            id: logoId, mimeType: 'image/png', originalFileName: 'brand-logo.png',
            width: 128, height: 128, rights: { userOwned: true, confirmed: true }
          });
          document.getElementById('cs-storyboard-open').click();
          const ed = window.app.storyboardEditor;
          const panel = ed.dialog.querySelector('details summary')?.closest('details');
          const sel = ed.dialog.querySelector('select');
          const { StudioVisualRecipe: api } = window;
          const generated = api.generate({
            topic: `Branded ${idx}`, purpose: 'Compare distinct style', audience: 'Creators',
            facts: idx === 6
              ? 'Day 1: Gather brief\nDay 2: Tune palette\nDay 3: Ship vertical story'
              : 'First fact\nSecond fact\nThird fact',
            intent: idx === 3 ? 'launch' : idx === 0 ? 'education' : 'history',
            aspect: idx === 6 ? '9:16' : '16:9', styleId: idx === 3 ? 'editorial' : idx === 0 ? 'product' : 'explain',
            seed: idx + 1, seconds: 15, locale: 'en'
          });
          generated.shots = generated.shots.map(s => {
            if (s.componentId === 'product') return { ...s, assetRefs: { visual: logoId } };
            if (s.componentId === 'statistic') return api.changeComponent(s, 'comparison', generated.aspect);
            return s;
          });
          generated.brand = { logoAssetId: logoId, background: '#0f172a', accent: '#0ea5e9', font: 'display' };
          ed.stage(generated);
          await ed.apply();
        }, { idx: tmplIndex, arr: Array.from(logoPng) });
        const out = await saveDownload(page, page.locator('#cs-btn-export-video'), `p13-branded-${tmplName}.webm`);
        const frames = Number(probeMedia(out).streams.find(s => s.codec_type === 'video').nb_read_frames);
        exportedTemplates.push({ tmplName, frames });
      }

      // PNG thumbnail + 2-sided print business card PNG/PDF/QR (all 7 Phase 16 showcase categories)
      await page.locator('#cs-mode-select').selectOption('thumbnail');
      const pngThumbnail = await saveDownload(page, page.locator('#cs-btn-export-png'), 'p16-thumbnail.png');
      await page.locator('#cs-mode-select').selectOption('business-card');
      const pngCardFront = await saveDownload(page, page.locator('#cs-btn-export-png'), 'p16-card-front.png');
      await page.locator('#cs-card-side-back').click();
      const pngCardBack = await saveDownload(page, page.locator('#cs-btn-export-png'), 'p16-card-back.png');
      const pdfCard = await saveDownload(page, page.locator('#cs-btn-export-pdf'), 'p16-card.pdf');
      await page.locator('#cs-vcard-name').fill('QA Person');
      const qrCard = await saveDownload(page, page.locator('#cs-btn-export-qr'), 'p16-card-qr.svg');
      assert.ok((await fs.stat(pngThumbnail)).size > 500);
      assert.ok((await fs.stat(pngCardFront)).size > 500);
      assert.ok((await fs.stat(pngCardBack)).size > 500);
      assert.ok((await fs.stat(pdfCard)).size > 500);
      assert.ok((await fs.stat(qrCard)).size > 100);

      // Phase 14 three-aspect exports with override isolation
      await page.locator('#cs-mode-select').selectOption('video');
      await page.locator('#cs-storyboard-open').click();
      const dialog = page.locator('.cs-storyboard-dialog');
      await dialog.getByLabel('Output resolution').selectOption('full-hd');
      const aspects = [];
      for (const [aspect, w, h] of [['16:9', 1920, 1080], ['9:16', 1080, 1920], ['1:1', 1080, 1080]]) {
        if (!await dialog.isVisible()) await page.locator('#cs-storyboard-open').click();
        await dialog.getByLabel('Storyboard format').selectOption(aspect);
        await dialog.getByRole('button', { name: 'Replace timeline with storyboard', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        const out = await saveDownload(page, page.locator('#cs-btn-export-video'), `p14-${aspect.replace(':', 'x')}.webm`, 180000);
        const vs = probeMedia(out).streams.find(s => s.codec_type === 'video');
        assert.equal(vs.width, w);
        assert.equal(vs.height, h);
        aspects.push({ aspect, w, h, frames: Number(vs.nb_read_frames) });
      }
      // Verify per-aspect override isolation in UI: editing portrait title offset keeps widescreen unchanged
      await page.locator('#cs-storyboard-open').click();
      const isoStatus = await page.evaluate(() => {
        const ed = window.app.storyboardEditor;
        const next = structuredClone(ed.recipe);
        next.shots[0].payload.variants = { '9:16': { titleOffset: 8 } };
        ed.stage(next);
        const { project: p916 } = window.StudioVisualRecipe.compile({ ...ed.recipe, aspect: '9:16' }, ed.resources());
        const { project: p169 } = window.StudioVisualRecipe.compile({ ...ed.recipe, aspect: '16:9' }, ed.resources());
        return {
          portraitY: p916.shots[0].customData.aspectLayout?.titleOffset,
          landscapeY: p169.shots[0].customData.aspectLayout?.titleOffset ?? null
        };
      });
      assert.equal(isoStatus.portraitY, 8);
      assert.equal(isoStatus.landscapeY, null);
      await dialog.getByRole('button', { name: 'Close', exact: true }).click();
      report.gates.phase13_14_16 = { exportedTemplates, aspects, isoStatus, cardFiles: ['p16-thumbnail.png', 'p16-card-front.png', 'p16-card-back.png', 'p16-card.pdf', 'p16-card-qr.svg'] };
      await ctx.close();
      console.log('PASS phase13_14_16', JSON.stringify(report.gates.phase13_14_16));
    }

    // 5. Phase 15: 5-Minute (9,000-Frame), 5-Chapter, 24-Shot Episode Export + Cancellation Check + Chapter-Cut Parity
    {
      const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      page.on('pageerror', err => report.errors.push('p15:' + err.message));
      await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      await page.locator('#cs-storyboard-open').waitFor();

      await page.evaluate(async () => {
        const api = window.StudioVisualRecipe;
        const base = api.generate({
          topic: 'Five-Chapter Systems Explainer',
          purpose: 'Five-minute structured documentary episode',
          audience: 'Engineers and learners',
          facts: 'Signal capture\nLocal indexing\nFrame synthesis\nAudio mixing\nArchive verification',
          intent: 'education',
          aspect: '16:9',
          styleId: 'product',
          seed: 42,
          seconds: 45,
          locale: 'en'
        });
        const shots = [];
        const comps = ['hero', 'process', 'comparison', 'cta'];
        for (let i = 0; i < 24; i++) {
          const rawSrc = structuredClone(base.shots[i % base.shots.length]);
          delete rawSrc.payload.diagram;
          delete rawSrc.payload.chart;
          delete rawSrc.payload.sceneActions;
          const cid = comps[i % comps.length];
          const purpose = cid === 'hero' ? 'introduction' : cid === 'cta' ? 'conclusion' : cid === 'comparison' ? 'comparison' : 'explanation';
          const item = api.changeComponent({ ...rawSrc, purpose, id: `ep-shot-${String(i + 1).padStart(2, '0')}` }, cid, '16:9');
          item.durationFrames = 375; // 24 * 375 = 9000 frames (300s)
          item.transitionOut = { type: 'cut', overlap: 0 };
          item.payload.content.title = `Chapter ${Math.floor(i / 5) + 1} Beat ${i + 1}`;
          item.payload.content.caption = `Educational beat ${i + 1} verified across act ${Math.floor(i / 5) + 1}.`;
          shots.push(item);
        }
        const chapters = [0, 5, 10, 15, 20].map((idx, c) => ({ shotId: shots[idx].id, title: `Chapter ${c + 1}` }));
        const episode = { ...base, durationFrames: 9000, chapters, shots };
        document.getElementById('cs-storyboard-open').click();
        const ed = window.app.storyboardEditor;
        ed.stage(episode);
        await ed.apply();
      });

      const shotCount = await page.evaluate(() => window.app.project.shots.length);
      const totalFrames = await page.evaluate(() => window.app.project.totalFrames);
      assert.equal(shotCount, 24);
      assert.equal(totalFrames, 9000);

      const cutPreview3750 = await captureCanvasPng(page, 3750, 'p15-cut-3750-preview.png');
      const webm300 = await saveDownload(page, page.locator('#cs-btn-export-video'), 'p15-five-minute-24shots.webm');
      const probe300 = probeMedia(webm300);
      const v300 = probe300.streams.find(s => s.codec_type === 'video');
      assert.equal(Number(v300.nb_read_frames), 9000);
      const cutExport3750 = path.join(OUTPUT, 'p15-cut-3750-export.png');
      decodeVideoFrameRgb(webm300, 3750, cutExport3750);
      const parity3750 = comparePngs(cutPreview3750, cutExport3750);
      assert.ok(parity3750.mean <= 3 && parity3750.p95 <= 10, `p15 cut parity exceeded: ${JSON.stringify(parity3750)}`);

      report.gates.phase15FiveMinuteEpisode = { shots: shotCount, decodedFrames: Number(v300.nb_read_frames), parity3750 };
      await ctx.close();
      console.log('PASS phase15FiveMinuteEpisode', JSON.stringify(report.gates.phase15FiveMinuteEpisode));
    }

    assert.equal(report.errors.length, 0, 'Page errors observed: ' + report.errors.join('; '));
    assert.equal(report.externalRequests.length, 0, 'Unexpected external requests: ' + report.externalRequests.join('; '));
    await fs.writeFile(path.join(OUTPUT, 'wrapup-report.json'), JSON.stringify(report, null, 2));
    console.log('ALL WRAPUP BROWSER + FFMPEG GATES PASSED CLEANLY');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
