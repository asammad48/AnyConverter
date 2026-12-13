'use strict';

// Kaggle Worker proxy: (A) HTTP contract tests against workers/kaggle-proxy/src/index.js,
// (B) real headless Chromium flow in /creative-studio/ with a mock Kaggle upstream and the live local Worker.
// All credentials used here are throwaway test values; nothing is read from or written to real accounts.

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fss = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const { PNG } = require('pngjs');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const { AcStudioArchive } = require('../../assets/js/creative-studio/archive.js');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = process.env.KAGGLE_E2E_OUTPUT || path.join(ROOT, 'output', 'kaggle-worker-e2e');
const WORKER_FILE = path.join(ROOT, 'workers', 'kaggle-proxy', 'src', 'index.js');
const LOCAL_DEV = path.join(ROOT, 'workers', 'kaggle-proxy', 'local-dev.js');

const TEST_PIN = 'test-pin-4821';
const TEST_USER = 'studio-tester';
const TEST_KEY = 'abcdef0123456789abcdef0123456789';
const PROMPT = 'Explain how rooftop solar panels charge home batteries at midday and power the evening.';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wav': 'audio/wav'
};

function listen(server) {
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function startStaticServer() {
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(ROOT, urlPath.replace(/^\/+/, ''));
      if (urlPath.endsWith('/')) filePath = path.join(filePath, 'index.html');
      const resolved = path.resolve(filePath);
      if (!resolved.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      const stat = await fs.stat(resolved).catch(() => null);
      if (!stat || !stat.isFile()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(resolved).toLowerCase()] || 'application/octet-stream' });
      res.end(await fs.readFile(resolved));
    } catch (err) { res.writeHead(500); res.end(err.message); }
  });
  return listen(server).then(port => ({ server, origin: `http://127.0.0.1:${port}` }));
}

function makeArtworkPng(width = 640, height = 360) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const sun = Math.hypot(x - width * 0.7, y - height * 0.3) < 55;
      const panel = y > height * 0.58 && x > width * 0.14 && x < width * 0.86;
      if (sun) { png.data[i] = 250; png.data[i + 1] = 204; png.data[i + 2] = 21; }
      else if (panel) { png.data[i] = 15; png.data[i + 1] = 90; png.data[i + 2] = 200; }
      else { png.data[i] = 20; png.data[i + 1] = Math.round(40 + y / height * 60); png.data[i + 2] = 110; }
      png.data[i + 3] = 255;
    }
  }
  return PNG.sync.write(png);
}

function makeWebmClip(seed) {
  const tmp = path.join(require('node:os').tmpdir(), `ac-kaggle-clip-${process.pid}-${seed}.webm`);
  execFileSync(ffmpegPath, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=640x360:rate=12:duration=2`,
    '-vf', `hue=h=${seed * 70}`, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '38', '-pix_fmt', 'yuv420p', tmp]);
  const data = fss.readFileSync(tmp);
  fss.unlinkSync(tmp);
  return data;
}

// Mirrors the Kaggle script output: VP9 WebM clips per scene + manifest.
function buildKaggleZip(prompt) {
  const names = ['shot_001.webm', 'shot_002.webm', 'shot_003.webm'];
  const clips = names.map((name, i) => ({ name, data: makeWebmClip(i + 1) }));
  const manifest = {
    anyconverter_spec_version: '1.2.0', model_id: 'mock/kaggle-model', prompt,
    files: clips.map((clip, i) => ({ name: clip.name, type: 'video/webm', duration_seconds: 2.08, scene: i + 1,
      sha256: require('node:crypto').createHash('sha256').update(clip.data).digest('hex') }))
  };
  return Buffer.from(new AcStudioArchive()._createZip([
    { name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest)) },
    ...clips
  ], { compress: true }));
}

// Mock Kaggle REST upstream. Records every request so tests can assert auth + no credential leakage.
function startMockKaggle(zipBuffer) {
  const state = { requests: [], pushBodies: [], statusCalls: 0 };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const bodyText = Buffer.concat(chunks).toString('utf8');
    state.requests.push({ method: req.method, url: req.url, headers: req.headers, body: bodyText });
    const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const expected = 'Basic ' + Buffer.from(`${TEST_USER}:${TEST_KEY}`).toString('base64');
    if (req.headers.authorization !== expected) return json(401, { message: 'bad credentials' });
    if (req.method === 'POST' && req.url === '/kernels/push') {
      const body = JSON.parse(bodyText);
      state.pushBodies.push(body);
      return json(200, { ref: `/${body.id}`, versionNumber: 1 });
    }
    if (req.method === 'GET' && req.url.startsWith('/kernels/status')) {
      state.statusCalls += 1;
      const status = state.statusCalls === 1 ? 'QUEUED' : state.statusCalls === 2 ? 'RUNNING' : 'COMPLETE';
      return json(200, { status, failureMessage: null });
    }
    if (req.method === 'GET' && req.url.startsWith('/kernels/output/download/')) {
      res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': zipBuffer.length });
      return res.end(zipBuffer);
    }
    return json(404, { message: 'not found' });
  });
  return listen(server).then(port => ({ server, state, base: `http://127.0.0.1:${port}` }));
}

function reqOf(url, init = {}, origin = 'http://127.0.0.1:3000') {
  return new Request(url, { ...init, headers: { Origin: origin, ...(init.headers || {}) } });
}

// ---------------------------------------------------------------------------
// Part A — Worker HTTP contract
// ---------------------------------------------------------------------------
async function workerContract(zipBuffer) {
  const { handleRequest } = await import(pathToFileURL(WORKER_FILE).href);
  const mock = await startMockKaggle(zipBuffer);
  const env = { KAGGLE_API_BASE: mock.base, STUDIO_ACCESS_PIN: TEST_PIN };
  const results = {};
  try {
    // CORS preflight
    let res = await handleRequest(reqOf('http://w/kaggle/start', { method: 'OPTIONS' }), env);
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://127.0.0.1:3000');
    for (const h of ['X-Studio-Pin', 'X-Kaggle-Username', 'X-Kaggle-Key']) {
      assert.ok(res.headers.get('access-control-allow-headers').includes(h), 'CORS allows ' + h);
    }
    res = await handleRequest(reqOf('http://w/health', {}, 'https://evil.example'), env);
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://anyconverter.io', 'unknown origin must not be echoed');
    results.cors = true;

    // /health is open and reports pinRequired
    res = await handleRequest(reqOf('http://w/health'), env);
    assert.equal(res.status, 200);
    const health = await res.json();
    assert.deepEqual(health, { ok: true, service: 'anyconverter-kaggle-proxy', mode: 'byok-relay', pinRequired: true });
    results.health = health;

    // 401 guards
    res = await handleRequest(reqOf('http://w/kaggle/status?slug=x-user/abc'), env);
    assert.equal(res.status, 401, 'missing PIN');
    res = await handleRequest(reqOf('http://w/kaggle/status?slug=x-user/abc', { headers: { 'X-Studio-Pin': 'wrong' } }), env);
    assert.equal(res.status, 401, 'wrong PIN');
    res = await handleRequest(reqOf('http://w/kaggle/start', {
      method: 'POST', body: '{"prompt":"x"}', headers: { 'X-Studio-Pin': TEST_PIN }
    }), env);
    assert.equal(res.status, 401, 'PIN ok but no Kaggle credentials');
    assert.equal(mock.state.requests.length, 0, 'guarded requests must never reach upstream');
    results.guards = true;

    // /kaggle/start: Basic auth + generated GPU Python script
    const creds = { 'X-Studio-Pin': TEST_PIN, 'X-Kaggle-Username': TEST_USER, 'X-Kaggle-Key': TEST_KEY };
    res = await handleRequest(reqOf('http://w/kaggle/start', {
      method: 'POST', headers: { ...creds, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'A "quoted" `tick` scene\nwith newline', aspect: '9:16', seconds: 20 })
    }), env);
    assert.equal(res.status, 200);
    const started = await res.json();
    assert.equal(started.ok, true);
    assert.equal(started.slug, `${TEST_USER}/anyconverter-studio-video-gen`);
    assert.equal(started.versionNumber, 1);
    const push = mock.state.pushBodies[0];
    assert.equal(push.enable_gpu, true);
    assert.equal(push.is_private, true);
    assert.equal(push.kernel_type, 'script');
    assert.match(push.text, /torch\.cuda\.is_available\(\)/);
    assert.match(push.text, /shutil\.make_archive\("anyconverter_ai_shot_package"/);
    assert.match(push.text, /WIDTH, HEIGHT, FPS, FRAMES = 576, 1024, 12, 25/, '9:16 dimensions');
    assert.match(push.text, /^SCENES = \[.*\]$/m, 'scene list embedded');
    assert.equal((push.text.match(/"[^"]*wide establishing shot[^"]*"/g) || []).length, 1, 'derived scene variety');
    assert.match(push.text, /libvpx-vp9/, 'WebM transcode for browser playback');
    assert.match(push.text, /for strength in \(110, 160\):/);
    assert.ok(!push.text.includes('"quoted"') && !push.text.includes('`'), 'prompt sanitized');
    const pushReq = mock.state.requests[0];
    assert.equal(pushReq.headers.authorization, 'Basic ' + Buffer.from(`${TEST_USER}:${TEST_KEY}`).toString('base64'));
    assert.ok(!JSON.stringify(mock.state.requests).includes(TEST_PIN), 'Studio PIN must not reach upstream');
    res = await handleRequest(reqOf('http://w/kaggle/start', { method: 'POST', body: 'not json', headers: creds }), env);
    assert.equal(res.status, 400);
    // 1:1 must use square SVD sizing; explicit scenes are used and blank slots fall back to variety.
    await handleRequest(reqOf('http://w/kaggle/start', {
      method: 'POST', headers: { ...creds, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Sunrise', aspect: '1:1', seconds: 30, scenes: ['Panels on a roof', '', 'Battery wall'] })
    }), env);
    const square = mock.state.pushBodies[1].text;
    assert.match(square, /WIDTH, HEIGHT, FPS, FRAMES = 768, 768, 12, 25/);
    assert.match(square, /Panels on a roof/);
    assert.match(square, /Sunrise, detailed close-up/);
    assert.match(square, /Battery wall/);
    assert.ok((JSON.parse(square.match(/^SCENES = (.*)$/m)[1])).length === 3, '30 s -> 3 scenes');
    results.start = { slug: started.slug, gpu: true };

    // /kaggle/status transitions (lowercased)
    mock.state.statusCalls = 0;
    const seen = [];
    for (let i = 0; i < 3; i++) {
      res = await handleRequest(reqOf(`http://w/kaggle/status?slug=${encodeURIComponent(started.slug)}`, { headers: creds }), env);
      seen.push((await res.json()).status);
    }
    assert.deepEqual(seen, ['queued', 'running', 'complete']);
    res = await handleRequest(reqOf('http://w/kaggle/status?slug=..%2F..%2Fetc', { headers: creds }), env);
    assert.equal(res.status, 400, 'invalid slug rejected');
    results.status = seen;

    // /kaggle/output: deflated ZIP stream, byte-identical
    res = await handleRequest(reqOf(`http://w/kaggle/output?slug=${encodeURIComponent(started.slug)}`, { headers: creds }), env);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/zip');
    const out = Buffer.from(await res.arrayBuffer());
    assert.ok(out.equals(zipBuffer));
    assert.equal(out.readUInt32LE(0), 0x04034b50, 'ZIP local header');
    const entries = await new AcStudioArchive().readZipEntriesAsync(new Uint8Array(out));
    assert.deepEqual(entries.map(e => e.name).sort(), ['manifest.json', 'shot_001.webm', 'shot_002.webm', 'shot_003.webm']);
    assert.equal(out.readUInt16LE(8), 8, 'first entry uses DEFLATE (method 8)');
    assert.ok(zlib.inflateRawSync(out.subarray(30 + out.readUInt16LE(26) + out.readUInt16LE(28), 30 + out.readUInt16LE(26) + out.readUInt16LE(28) + out.readUInt32LE(18))).length > 0);
    results.output = { bytes: out.length, entries: entries.length };

    res = await handleRequest(reqOf('http://w/nope', { headers: creds }), env);
    assert.equal(res.status, 404);

    // Username:key BYOK without a PIN requirement
    res = await handleRequest(reqOf('http://w/kaggle/status?slug=anyconverter-studio-video-gen', {
      headers: { 'X-Kaggle-Username': TEST_USER, 'X-Kaggle-Key': TEST_KEY }
    }), { KAGGLE_API_BASE: mock.base });
    assert.equal(res.status, 200);
  } finally {
    mock.server.close();
  }
  console.log('PASS worker contract', JSON.stringify(results));
  return results;
}

// ---------------------------------------------------------------------------
// Part B — Browser E2E
// ---------------------------------------------------------------------------
function probeMedia(file) {
  return JSON.parse(execFileSync(ffprobePath, ['-v', 'error', '-show_format', '-show_streams', '-count_frames', '-of', 'json', file], { encoding: 'utf8' }));
}

function audioStats(file) {
  const pcm = execFileSync(ffmpegPath, ['-v', 'error', '-i', file, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], { maxBuffer: 128 * 1024 * 1024 });
  const f = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 4));
  let sum = 0;
  for (let i = 0; i < f.length; i++) sum += f[i] * f[i];
  return { samples: f.length, rms: Number(Math.sqrt(sum / Math.max(1, f.length)).toFixed(4)) };
}

function verifyWebm(file, expectFrames) {
  const probe = probeMedia(file);
  const v = probe.streams.find(s => s.codec_type === 'video');
  assert.ok(v, 'video stream present');
  assert.equal(Number(v.nb_read_frames), expectFrames);
  const stats = audioStats(file);
  assert.ok(stats.rms > 0.02, 'audible narration, rms=' + stats.rms);
  // Decode a mid frame and ensure it is not blank.
  const png = path.join(OUT_DIR, 'frame-check.png');
  execFileSync(ffmpegPath, ['-v', 'error', '-y', '-i', file, '-vf', 'select=eq(n\\,120),format=rgb24', '-vframes', '1', png]);
  const img = PNG.sync.read(fss.readFileSync(png));
  const seen = new Set();
  for (let i = 0; i < img.data.length; i += 4 * 97) seen.add(`${img.data[i] >> 4},${img.data[i + 1] >> 4},${img.data[i + 2] >> 4}`);
  assert.ok(seen.size > 8, 'decoded frame has visual content');
  return { frames: Number(v.nb_read_frames), width: v.width, height: v.height, audio: stats };
}

async function saveDownload(page, trigger, outPath) {
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 180000 }), trigger.click()]);
  await download.saveAs(outPath);
  return outPath;
}

async function startWorkerProcess(upstreamBase) {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [LOCAL_DEV], {
    env: {
      ...process.env, PORT: String(port), KAGGLE_API_BASE: upstreamBase,
      KAGGLE_USERNAME: TEST_USER, KAGGLE_KEY: TEST_KEY, STUDIO_ACCESS_PIN: TEST_PIN,
      NODE_NO_WARNINGS: '1'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  child.stdout.on('data', d => { log += d; });
  child.stderr.on('data', d => { log += d; });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(base + '/health'); if (r.ok) return { child, base, getLog: () => log }; } catch { /* not yet */ }
    await new Promise(r => setTimeout(r, 100));
  }
  child.kill();
  throw new Error('Local Worker did not start: ' + log);
}

async function browserFlow(zipBuffer) {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const mock = await startMockKaggle(zipBuffer);
  const worker = await startWorkerProcess(mock.base);
  const { server, origin } = await startStaticServer();
  const exe = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium_headless_shell-1248', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const errors = [];
  const result = {};
  try {
    const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    const workerCalls = [];
    page.on('request', r => { if (r.url().startsWith(worker.base)) workerCalls.push(`${r.method()} ${new URL(r.url()).pathname}`); });
    await page.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
    const dialog = page.locator('.cs-storyboard-dialog');
    await page.locator('#cs-storyboard-open').click();
    await dialog.getByRole('button', { name: 'AI Prompt Video', exact: true }).click();

    const urlField = dialog.getByLabel('Kaggle Worker / Proxy URL (optional)');
    const pinField = dialog.getByLabel('Worker PIN or username:key (optional)');
    assert.equal(await urlField.isVisible(), false, 'worker fields hidden until Kaggle engine chosen');
    await dialog.getByLabel('Free AI engine').selectOption('kaggle-colab');
    assert.equal(await urlField.isVisible(), true);
    assert.equal(await pinField.getAttribute('type'), 'password');
    assert.equal(await pinField.getAttribute('autocomplete'), 'off');
    assert.equal(await urlField.getAttribute('type'), 'url');

    await dialog.getByLabel('Video idea or prompt').fill(PROMPT);
    await dialog.getByLabel('Output shape').selectOption('16:9');
    await dialog.getByLabel('Video duration').selectOption('30');
    await urlField.fill(worker.base);
    await dialog.getByLabel('I have checked the AI model licences and may use their output').check();
    await pinField.fill(TEST_PIN);
    await dialog.getByRole('button', { name: 'Generate AI Video Project', exact: true }).click();
    assert.equal(await pinField.inputValue(), '', 'PIN cleared immediately on submit');
    await dialog.waitFor({ state: 'hidden', timeout: 120000 });

    // Automated pipeline really ran: start -> polls -> output
    assert.equal(workerCalls.filter(c => c === 'POST /kaggle/start').length, 1);
    assert.ok(workerCalls.filter(c => c === 'GET /kaggle/status').length >= 3, 'polled status until complete');
    assert.equal(workerCalls.filter(c => c === 'GET /kaggle/output').length, 1);
    assert.equal(mock.state.pushBodies.length, 1);
    assert.ok(mock.state.pushBodies[0].text.includes('rooftop solar panels'), 'prompt reached the GPU script');
    assert.ok(!JSON.stringify(mock.state.requests).includes(TEST_PIN), 'PIN never reaches Kaggle upstream');

    // Imported media + narration + captions on timeline
    const state = await page.evaluate(() => ({
      shots: window.app.project.shots.length,
      png: window.app.project.assets.some(a => a.mimeType === 'video/webm' && a.rights?.creator === 'Kaggle / Colab GPU'),
      wav: window.app.project.assets.some(a => a.mimeType === 'audio/wav'),
      caption: (() => {
        const g = window.StudioShotRegistry.read(window.app.project.shots[0].customData.gallery);
        return g.children.map(c => String(c.value ?? '')).join(' ').trim().length;
      })()
    }));
    assert.equal(state.shots, 3, 'one scene per GPU clip');
    assert.equal(await page.evaluate(() => new Set(window.app.project.shots.map(shot =>
      window.StudioShotRegistry.read(shot.customData.gallery).children.find(c => c.id === 'visual').assetId)).size), 3, 'every GPU clip is used');
    assert.equal(state.png, true, 'Kaggle WebM clips imported with provenance');
    assert.equal(state.wav, true, 'local narration WAV attached');
    assert.ok(state.caption > 10, 'caption text present');

    const webm1 = await saveDownload(page, page.locator('#cs-btn-export-video'), path.join(OUT_DIR, 'kaggle-worker-video.webm'));
    result.export = verifyWebm(webm1, 900);
    const acs = await saveDownload(page, page.locator('#cs-btn-save-project'), path.join(OUT_DIR, 'kaggle-worker-project.acstudio'));
    const acsText = Buffer.from(await fs.readFile(acs)).toString('latin1');
    assert.ok(!acsText.includes(TEST_PIN) && !acsText.includes(TEST_KEY), 'no credentials in .acstudio');
    const ls = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)) + JSON.stringify(Object.entries(sessionStorage)));
    assert.ok(!ls.includes(TEST_PIN) && !ls.includes(TEST_KEY), 'no credentials in web storage');
    await ctx.close();

    // Fresh context, offline reopen & re-export
    const off = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
    const offPage = await off.newPage();
    offPage.on('pageerror', e => errors.push('offline:' + e.message));
    await offPage.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
    await offPage.locator('#cs-storyboard-open').waitFor();
    await off.setOffline(true);
    await offPage.locator('#cs-file-input').setInputFiles(acs);
    await offPage.waitForFunction(() => window.app?.lastOpenedUnpack && window.app.project.shots.length === 3);
    const webm2 = await saveDownload(offPage, offPage.locator('#cs-btn-export-video'), path.join(OUT_DIR, 'kaggle-worker-reopen.webm'));
    result.reexport = verifyWebm(webm2, 900);
    await off.close();

    // Failure path must not leak the PIN: wrong PIN -> 401 message without the secret.
    const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p3 = await ctx3.newPage();
    p3.on('pageerror', e => errors.push('bad-pin:' + e.message));
    await p3.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
    await p3.locator('#cs-storyboard-open').click();
    const d3 = p3.locator('.cs-storyboard-dialog');
    await d3.getByRole('button', { name: 'AI Prompt Video', exact: true }).click();
    await d3.getByLabel('Free AI engine').selectOption('kaggle-colab');
    await d3.getByLabel('Video idea or prompt').fill(PROMPT);
    await d3.getByLabel('Kaggle Worker / Proxy URL (optional)').fill(worker.base);
    const wrong = 'wrong-pin-SECRET-777';
    await d3.getByLabel('Worker PIN or username:key (optional)').fill(wrong);
    await d3.getByLabel('I have checked the AI model licences and may use their output').check();
    await d3.getByRole('button', { name: 'Generate AI Video Project', exact: true }).click();
    await p3.waitForFunction(() => /HTTP 401/.test(document.body.innerText), null, { timeout: 30000 });
    const bodyText = await p3.evaluate(() => document.body.innerText);
    assert.ok(!bodyText.includes(wrong), 'PIN not echoed in error UI');
    await ctx3.close();

    // Blank Worker URL keeps the legacy local-preview behaviour (no network to the Worker).
    const ctx4 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p4 = await ctx4.newPage();
    p4.on('pageerror', e => errors.push('blank-url:' + e.message));
    const hits = [];
    p4.on('request', r => { if (r.url().startsWith(worker.base)) hits.push(r.url()); });
    await p4.goto(origin + '/creative-studio/', { waitUntil: 'networkidle' });
    await p4.locator('#cs-storyboard-open').click();
    const d4 = p4.locator('.cs-storyboard-dialog');
    await d4.getByRole('button', { name: 'AI Prompt Video', exact: true }).click();
    await d4.getByLabel('Free AI engine').selectOption('kaggle-colab');
    await d4.getByLabel('Video idea or prompt').fill(PROMPT);
    await d4.getByRole('button', { name: 'Generate AI Video Project', exact: true }).click();
    await d4.waitFor({ state: 'hidden', timeout: 60000 });
    assert.equal(hits.length, 0, 'blank URL performs no Worker calls');
    assert.equal(await p4.evaluate(() => window.app.project.shots.length), 1);
    await ctx4.close();

    assert.deepEqual(errors, [], 'page errors: ' + errors.join('; '));
    result.workerCalls = workerCalls;
  } finally {
    await browser.close();
    server.close();
    worker.child.kill();
    mock.server.close();
  }
  console.log('PASS browser e2e', JSON.stringify(result));
  return result;
}

(async () => {
  const zipBuffer = buildKaggleZip(PROMPT);
  await workerContract(zipBuffer);
  await browserFlow(zipBuffer);
  console.log('ALL KAGGLE WORKER E2E CHECKS PASSED');
  process.exit(0);
})().catch(err => { console.error(err); process.exit(1); });
