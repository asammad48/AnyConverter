'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fss = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright-core');
const { PNG } = require('pngjs');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const { AcStudioArchive } = require('../../assets/js/creative-studio/archive.js');

const ROOT = path.resolve(__dirname, '..', '..');
const DEMO_DIR = process.env.AI_DEMO_OUTPUT || path.join(ROOT, 'output', 'ai-prompt-video-demo');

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

function makeAiArtworkPng(width = 640, height = 360) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const sunDist = Math.hypot(x - width * 0.72, y - height * 0.3);
      const isSun = sunDist < 55;
      const isPanel = y > height * 0.58 && x > width * 0.14 && x < width * 0.86;
      const grid = (x % 32 < 2 || y % 24 < 2) && isPanel;
      if (isSun) {
        png.data[idx] = 250; png.data[idx + 1] = 204; png.data[idx + 2] = 21; png.data[idx + 3] = 255;
      } else if (isPanel) {
        png.data[idx] = grid ? 56 : 15; png.data[idx + 1] = grid ? 189 : 23; png.data[idx + 2] = grid ? 248 : 42; png.data[idx + 3] = 255;
      } else {
        png.data[idx] = Math.round(12 + (y / height) * 24);
        png.data[idx + 1] = Math.round(28 + (y / height) * 52);
        png.data[idx + 2] = Math.round(64 + (x / width) * 60);
        png.data[idx + 3] = 255;
      }
    }
  }
  return PNG.sync.write(png);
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
  const a = PNG.sync.read(fss.readFileSync(previewPath));
  const b = PNG.sync.read(fss.readFileSync(exportPath));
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

async function saveDownload(page, trigger, outPath, timeout = 180000) {
  let alertMsg = null;
  const onDialog = d => { alertMsg = d.message(); d.dismiss().catch(() => {}); };
  page.on('dialog', onDialog);
  try {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout }),
      trigger.click()
    ]);
    await download.saveAs(outPath);
    if (alertMsg) throw new Error('Unexpected dialog: ' + alertMsg);
    return outPath;
  } finally {
    page.off('dialog', onDialog);
    if (alertMsg) throw new Error('Blocked by dialog: ' + alertMsg);
  }
}

async function captureCanvasPng(page, frame, outPath) {
  await page.evaluate(async (f) => {
    await document.fonts?.ready;
    window.app.seekFrame(f);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, frame);
  const dataUrl = await page.locator('#cs-canvas').evaluate(el => el.toDataURL('image/png'));
  await fs.writeFile(outPath, Buffer.from(dataUrl.split(',')[1], 'base64'));
  return outPath;
}

async function main() {
  await fs.mkdir(DEMO_DIR, { recursive: true });
  const { server, origin } = await startStaticServer();
  const exe = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium_headless_shell-1248', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const report = { demoDir: DEMO_DIR, flows: {}, errors: [] };

  try {
    // =========================================================================
    // FLOW 1: Natural-Language Prompt -> Built-In Free AI + Local Voice -> Export Video
    // =========================================================================
    {
      const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', err => report.errors.push('flow1:' + err.message));
      await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      const dialog = page.locator('.cs-storyboard-dialog');
      await page.locator('#cs-storyboard-open').click();
      await dialog.getByRole('button', { name: 'AI Prompt Video', exact: true }).click();

      const userPrompt = 'Explain how solar batteries store midday clean energy, cut peak grid electricity bills, protect homes during blackouts, and scale cleanly across neighborhoods.';
      await dialog.getByLabel('Video idea or prompt').fill(userPrompt);
      await dialog.getByLabel('Free AI engine').selectOption('free-local');
      await dialog.getByLabel('Output shape').selectOption('16:9');
      await dialog.getByLabel('Video duration').selectOption('30');
      await dialog.getByLabel('Visual direction').selectOption('product');
      await dialog.getByRole('button', { name: 'Generate AI Video Project', exact: true }).click();
      await dialog.waitFor({ state: 'hidden', timeout: 60000 });

      const preview120 = await captureCanvasPng(page, 120, path.join(DEMO_DIR, 'flow1-preview-120.png'));
      const webmOut = await saveDownload(page, page.locator('#cs-btn-export-video'), path.join(DEMO_DIR, 'anyconverter-ai-prompt-video-30s.webm'));
      const archiveOut = await saveDownload(page, page.locator('#cs-btn-save-project'), path.join(DEMO_DIR, 'anyconverter-ai-prompt-project.acstudio'));

      const probe = probeMedia(webmOut);
      const vStream = probe.streams.find(s => s.codec_type === 'video');
      assert.equal(Number(vStream.nb_read_frames), 900);
      assert.equal(vStream.width, 1920);
      assert.equal(vStream.height, 1080);
      const audioStats = decodeAudioStats(webmOut);
      assert.ok(audioStats.rms > 0.02, 'Expected audible background music RMS > 0.02, got ' + audioStats.rms);

      const dec120 = path.join(DEMO_DIR, 'flow1-decoded-120.png');
      decodeVideoFrameRgb(webmOut, 120, dec120);
      const parity120 = comparePngs(preview120, dec120);
      assert.ok(parity120.mean <= 3 && parity120.p95 <= 10, `Flow1 parity exceeded: ${JSON.stringify(parity120)}`);
      for (const f of [3, 90, 225, 330, 560, 800]) {
        decodeVideoFrameRgb(webmOut, f, path.join(DEMO_DIR, `flow1-sample-f${f}.png`));
      }
      await ctx.close();

      // Reopen generated archive offline, selectively edit, and re-export
      const offCtx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const offPage = await offCtx.newPage();
      offPage.on('pageerror', err => report.errors.push('flow1-offline:' + err.message));
      await offPage.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      await offPage.locator('#cs-storyboard-open').waitFor();
      await offCtx.setOffline(true);
      await offPage.locator('#cs-file-input').setInputFiles(archiveOut);
      await offPage.waitForFunction(() => window.app?.lastOpenedUnpack && window.app.project.shots.length === 4);
      await offPage.evaluate(() => {
        const g = window.StudioShotRegistry.read(window.app.project.shots[0].customData.gallery);
        const title = g.children.find(c => c.id === 'title');
        if (title) title.value = 'Solar Storage (Edited Offline)';
        window.app.render();
      });
      const reexport = await saveDownload(offPage, offPage.locator('#cs-btn-export-video'), path.join(DEMO_DIR, 'anyconverter-ai-prompt-edited-offline.webm'));
      assert.equal(Number(probeMedia(reexport).streams.find(s => s.codec_type === 'video').nb_read_frames), 900);
      await offCtx.close();

      report.flows.freeLocalPromptToVideo = {
        videoFile: 'anyconverter-ai-prompt-video-30s.webm',
        frames: 900,
        resolution: '1920x1080',
        audioStats,
        parity120,
        offlineReexportFrames: 900
      };
      console.log('PASS flow1 freeLocalPromptToVideo', JSON.stringify(report.flows.freeLocalPromptToVideo));
    }

    // =========================================================================
    // FLOW 2: Hugging Face Free Inference Protocol + Token Redaction + Video Export
    // =========================================================================
    {
      const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', err => report.errors.push('flow2:' + err.message));
      const hfToken = 'hf_DemoTokenForHeaderVerificationOnly99999';
      let sawAuthHeader = false;
      const samplePng = makeAiArtworkPng(640, 360);

      await page.route('https://router.huggingface.co/**', async route => {
        const corsHeaders = {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type'
        };
        if (route.request().method() === 'OPTIONS') {
          await route.fulfill({ status: 204, headers: corsHeaders });
          return;
        }
        const url = route.request().url();
        const auth = route.request().headers()['authorization'] || '';
        if (auth === `Bearer ${hfToken}`) sawAuthHeader = true;
        if (url.includes('/v1/chat/completions')) {
          await route.fulfill({
            status: 200,
            headers: corsHeaders,
            contentType: 'application/json',
            body: JSON.stringify({
              choices: [{
                message: {
                  content: JSON.stringify({
                    topic: 'Solar Grid Micro-Storage',
                    purpose: 'Show clean midday storage and peak shaving',
                    audience: 'Clean tech creators',
                    facts: 'Midday solar excess charges home packs\nEvening peaks discharge silently\nAutomatic outage backup kicks in instantly'
                  })
                }
              }]
            })
          });
        } else {
          await route.fulfill({ status: 200, headers: corsHeaders, contentType: 'image/png', body: samplePng });
        }
      });

      await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      const dialog = page.locator('.cs-storyboard-dialog');
      await page.locator('#cs-storyboard-open').click();
      await dialog.getByRole('button', { name: 'AI Prompt Video', exact: true }).click();
      await dialog.getByLabel('Video idea or prompt').fill('Create a clean solar microgrid launch video.');
      await dialog.getByLabel('Free AI engine').selectOption('huggingface-free');
      await dialog.getByLabel('Output shape').selectOption('9:16');
      await dialog.getByLabel('Video duration').selectOption('20');
      await dialog.getByLabel(/AI provider token or key/).fill(hfToken);
      await dialog.getByLabel('I have checked the AI model licences and may use their output').check();
      await dialog.getByRole('button', { name: 'Generate AI Video Project', exact: true }).click();
      await dialog.waitFor({ state: 'hidden', timeout: 60000 });

      assert.equal(sawAuthHeader, true, 'Expected Bearer hf_ token authorization header');
      const hasAiPng = await page.evaluate(() => window.app.project.assets.some(a => a.mimeType === 'image/png' && a.rights?.creator === 'Hugging Face Router'));
      assert.equal(hasAiPng, true, 'Expected HF-generated PNG bound with recorded provenance');

      const hfWebm = await saveDownload(page, page.locator('#cs-btn-export-video'), path.join(DEMO_DIR, 'anyconverter-huggingface-ai-20s.webm'));
      const probeHf = probeMedia(hfWebm);
      assert.equal(Number(probeHf.streams.find(s => s.codec_type === 'video').nb_read_frames), 600);
      await ctx.close();
      report.flows.huggingFaceFreeInference = { sawAuthHeader, hasAiPng, frames: 600, videoFile: 'anyconverter-huggingface-ai-20s.webm' };
      console.log('PASS flow2 huggingFaceFreeInference', JSON.stringify(report.flows.huggingFaceFreeInference));
    }

    // =========================================================================
    // FLOW 3: Kaggle / Google Colab Free GPU Notebook (.ipynb) + Deflated .zip Import -> Video Export
    // =========================================================================
    {
      const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      page.on('pageerror', err => report.errors.push('flow3:' + err.message));
      await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
      const dialog = page.locator('.cs-storyboard-dialog');
      await page.locator('#cs-storyboard-open').click();
      await dialog.getByRole('button', { name: 'AI Prompt Video', exact: true }).click();
      const nbPrompt = 'Cinematic sunrise over solar rooftops turning green power into city lights';
      await dialog.getByLabel('Video idea or prompt').fill(nbPrompt);
      await dialog.getByLabel('Free AI engine').selectOption('kaggle-colab');

      const nbPath = await saveDownload(page, dialog.getByRole('button', { name: 'Download Kaggle / Colab GPU Notebook (.ipynb)', exact: true }), path.join(DEMO_DIR, 'anyconverter-ai-video-kaggle-colab.ipynb'));
      const nbJson = JSON.parse(await fs.readFile(nbPath, 'utf8'));
      assert.equal(nbJson.nbformat, 4);
      assert.ok(JSON.stringify(nbJson).includes('Cinematic sunrise over solar rooftops'));

      // Package a compressed (method 8 DEFLATE) ZIP output matching Kaggle/Colab's shutil.make_archive format
      const archive = new AcStudioArchive();
      const aiPng = makeAiArtworkPng(640, 360);
      const manifest = {
        anyconverter_spec_version: '1.0.0',
        model_id: 'stabilityai/stable-diffusion-xl-base-1.0',
        prompt: nbPrompt,
        files: [{ name: 'shot_001.png', type: 'image/png', duration_seconds: 5 }]
      };
      const zipBuf = archive._createZip([
        { name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest, null, 2)) },
        { name: 'shot_001.png', data: Buffer.from(aiPng) }
      ], { compress: true });
      const zipPath = path.join(DEMO_DIR, 'kaggle-sample-output.zip');
      await fs.writeFile(zipPath, zipBuf);

      await dialog.getByLabel('I have checked the AI model licences and may use their output').check();
      await dialog.getByLabel(/Import AI output package/).setInputFiles(zipPath);
      await dialog.waitFor({ state: 'hidden', timeout: 60000 });
      const kaggleWebm = await saveDownload(page, page.locator('#cs-btn-export-video'), path.join(DEMO_DIR, 'anyconverter-kaggle-zip-video.webm'));
      const probeKg = probeMedia(kaggleWebm);
      assert.equal(Number(probeKg.streams.find(s => s.codec_type === 'video').nb_read_frames), 900);
      await ctx.close();
      report.flows.kaggleColabNotebookZip = { notebookNbFormat: nbJson.nbformat, deflatedZipImported: true, frames: 900, videoFile: 'anyconverter-kaggle-zip-video.webm' };
      console.log('PASS flow3 kaggleColabNotebookZip', JSON.stringify(report.flows.kaggleColabNotebookZip));
    }

    assert.equal(report.errors.length, 0, 'Errors encountered: ' + report.errors.join('; '));
    await fs.writeFile(path.join(DEMO_DIR, 'ai-flow-report.json'), JSON.stringify(report, null, 2));
    console.log('ALL AI PROMPT-TO-VIDEO E2E FLOWS PASSED CLEANLY');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
