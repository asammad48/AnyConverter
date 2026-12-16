'use strict';

// Real narration (Kokoro) and a real export in Chrome for registry-template fixture bundles, then the
// files are decoded with ffmpeg and checked. The job's result is a fixture bundle, NOT Kaggle output.
//   node test_template_fixture_export.js <out dir> <webm|mp4> <cpu|gpu> <template id prefix, e.g. 02A> [more ids...]
// With the id "all", every template that is not blocked is exported.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawn, spawnSync } = require('node:child_process');
const { chromium } = require('playwright-core');
const ffmpeg = require('ffmpeg-static');
const ffprobe = require('ffprobe-static').path;
const { ROOT, RELAY, serve, fakeRelay } = require('./topic_video_fixture');
const { REGISTRY, bundleFor, scenesFor } = require('./template_fixtures');

const [outArg, format = 'webm', device = 'cpu', ...wanted] = process.argv.slice(2);
const out = path.resolve(outArg);
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const grades = JSON.parse(fs.readFileSync(path.join(out, 'grades.json'), 'utf8'));
const templates = wanted.includes('all') ? REGISTRY.templates.filter(t => t.status !== 'blocked')
  : wanted.map(id => REGISTRY.templates.find(t => t.id.startsWith(id)) || assert.fail(`no template ${id}`));

/** Mean absolute difference between two sample frames, 0 to 255. */
const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;

function samples(file, perSecond) {
  const raw = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-an', '-vf', `fps=${perSecond},scale=36:64,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 256 * 1024 * 1024 });
  const size = 36 * 64, frames = [];
  for (let at = 0; at + size <= raw.length; at += size) frames.push(raw.subarray(at, at + size));
  return frames;
}

async function exportOne(context, origin, template, format) {
  const started = Date.now();
  const state = { requests: [], status: 'none', result: () => bundleFor(template, grades) };
  await fakeRelay(context, state);
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  const problems = [];
  page.on('pageerror', error => problems.push(String(error.stack).split('\n').slice(0, 3).join(' / ')));
  page.on('response', response => { if (response.status() === 404) problems.push(`404 ${response.url().slice(0, 160)}`); });
  page.on('console', message => { if (message.type() === 'error' && !/googletagmanager|status of 404/.test(message.text())) problems.push(message.text().slice(0, 300)); });
  await page.goto(`${origin}/creative-studio/`);
  await page.evaluate(() => localStorage.clear());
  await page.screenshot({ path: path.join(out, 'debug-start.png') }).catch(() => {});
  await page.locator('#cs-btn-topic').click();
  await page.locator('#cs-topic-create > summary').click();
  await page.waitForFunction(() => document.querySelector('#cs-topic-style optgroup')).catch(async error => {
    throw new Error(`style list missing: ${problems.join(' | ').slice(0, 400)} options=${await page.evaluate(() => document.querySelectorAll('#cs-topic-style option').length)}`);
  });
  await page.locator('#cs-topic-subject').fill(template.name.en);
  await page.locator('#cs-topic-style').selectOption(template.id);
  await page.locator('#cs-topic-length').selectOption('0');
  await page.locator('#cs-topic-user').fill('tester');
  await page.locator('#cs-topic-key').fill('abcdef0123456789abcdef0123456789');
  await page.locator('#cs-topic-relay').fill(RELAY);
  await page.waitForFunction(() => document.querySelector('#cs-topic-format option[value="mp4"]'));
  await page.locator('#cs-topic-format').selectOption(format);
  await page.locator('#cs-topic-create-start').click();
  await page.waitForFunction(() => /queued/.test(document.getElementById('cs-topic-create-status').textContent));
  state.status = 'complete';
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await page.waitForFunction(() => document.querySelector('#cs-topic-stages [data-stage="done"]')?.dataset.state === 'done'
    || /could not be made/.test(document.getElementById('cs-topic-create-status').textContent), null, { timeout: 900000, polling: 3000 }).catch(async error => {
    const text = await page.evaluate(() => `${document.getElementById('cs-topic-status')?.textContent} | ${document.getElementById('cs-topic-create-status')?.textContent}`).catch(() => '?');
    throw new Error(`${error.message.split('\n')[0]} [page says: ${text.slice(0, 300)}] ${problems.slice(0, 3).join(' ')}`);
  });
  const link = page.locator(`#cs-topic-dialog a[download$=".${format}"]`);
  const size = await link.evaluate(async a => (window.finished = await (await fetch(a.href)).blob()).size);
  const file = path.join(out, `${template.id}.${format}`);
  fs.writeFileSync(file, '');
  for (let at = 0; at < size; at += 4194304) {
    const piece = await page.evaluate(start => new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
      reader.readAsDataURL(window.finished.slice(start, start + 4194304));
    }), at);
    fs.appendFileSync(file, Buffer.from(piece, 'base64'));
  }
  const srt = await page.locator('#cs-topic-dialog a[download="captions.srt"]').evaluate(a => fetch(a.href).then(r => r.text())).catch(() => '');
  fs.writeFileSync(path.join(out, `${template.id}.srt`), srt);
  const posted = state.requests.find(r => r.path === '/kaggle/topic' && r.method === 'POST');
  await page.close();
  await context.unroute(`${RELAY}/**`);
  // Favicons and analytics are not part of the studio; any other missing file is a real problem.
  const real = problems.filter(p => !/^404 .*(favicon|fake-relay\.workers\.dev\/kaggle\/status|googletagmanager|google-analytics|adsbygoogle|pagead|fonts\.g)/.test(p));
  return { file, srt, problems: real, seconds: Math.round((Date.now() - started) / 1000), requests: state.requests.length, posted: Boolean(posted) };
}

function inspect(template, made, format) {
  const file = made.file;
  const info = JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-show_format', '-show_streams', '-count_frames', '-of', 'json', file]));
  const video = info.streams.find(s => s.codec_type === 'video'), audio = info.streams.find(s => s.codec_type === 'audio');
  const duration = Number(info.format.duration);
  const decode = spawnSync(ffmpeg, ['-v', 'error', '-i', file, '-f', 'null', '-'], { encoding: 'utf8' });
  const sound = spawnSync(ffmpeg, ['-hide_banner', '-i', file, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const frames = samples(file, 2);
  const steps = frames.slice(1).map((f, i) => difference(f, frames[i]));
  const bundle = bundleFor(template, grades), beats = bundle.stories[0].beats;
  const delivered = [...new Set(beats.filter(b => b.diagram).map(b => b.diagram.type))];
  const missing = template.requires.filter(r => !delivered.includes(r));
  const sheet = path.join(out, `${template.id}-sheet.png`);
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', file, '-vf', `fps=1/${Math.max(1, Math.round(duration / 12))},scale=216:384,tile=6x2`, '-frames:v', '1', sheet]);
  const report = {
    id: template.id, fixture: true, format, durationSeconds: Number(duration.toFixed(2)), bytes: fs.statSync(file).size,
    video: video && `${video.codec_name} ${video.width}x${video.height} ${video.r_frame_rate}`, frames: Number(video?.nb_read_frames),
    audio: audio && `${audio.codec_name} ${audio.sample_rate} Hz ${audio.channels} ch`, meanVolume: sound.match(/mean_volume: (.*)/)?.[1], maxVolume: sound.match(/max_volume: (.*)/)?.[1],
    decodeErrors: decode.stderr.trim().slice(0, 300), sampledSteps: steps.length, stillSteps: steps.filter(d => d < 0.05).length, meanChange: Number((steps.reduce((a, b) => a + b, 0) / Math.max(1, steps.length)).toFixed(2)),
    captionCues: (made.srt.match(/-->/g) || []).length, requiredScenes: template.requires, deliveredScenes: delivered, missingScenes: missing,
    sceneBeats: beats.filter(b => b.diagram).length, gradeMoods: [...new Set(beats.map(b => b.look.mood))], makeSeconds: made.seconds, pageProblems: made.problems, contactSheet: path.basename(sheet)
  };
  const failures = [];
  if (!video || !audio) failures.push('video or audio stream missing');
  if (report.decodeErrors) failures.push('decode errors');
  if (!(video && video.width === 1080 && video.height === 1920)) failures.push('not 1080x1920');
  if (Math.abs(report.frames - duration * 30) > 3) failures.push('frame count does not match duration');
  if (report.meanVolume && Number.parseFloat(report.meanVolume) < -60) failures.push('audio is silent');
  if (report.stillSteps > report.sampledSteps * 0.5) failures.push('most half-second steps are identical: no frame progression');
  if (report.captionCues < 3) failures.push('too few caption cues');
  if (missing.length) failures.push(`missing required scenes: ${missing.join(', ')}`);
  if (made.problems.length) failures.push('page errors');
  report.pass = !failures.length;
  report.failures = failures;
  fs.writeFileSync(path.join(out, `${template.id}.json`), JSON.stringify(report, null, 2));
  return report;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const { server, origin } = await serve();
  const port = 9400 + Math.floor(Math.random() * 400);
  const profile = path.join(out, `.profile-${device}-${process.pid}`);
  const chrome = spawn(CHROME, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank']);
  let browser;
  for (let i = 0; i < 100 && !browser; i++) {
    await new Promise(resolve => setTimeout(resolve, 300));
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { noDefaults: true }).catch(() => null);
  }
  const context = browser.contexts()[0];
  if (device === 'cpu') await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }));
  const results = [];
  for (const template of templates) {
    try {
      // A renderer crash or a stalled page under memory pressure is retried once; a repeat is reported.
      const made = await exportOne(context, origin, template, format).catch(async first => {
        console.log(`retry ${template.id}: ${String(first.message).slice(0, 120)}`);
        await context.unroute(`${RELAY}/**`).catch(() => {});
        return exportOne(context, origin, template, format);
      });
      const report = inspect(template, made, format);
      results.push(report);
      console.log(`${report.pass ? 'PASS' : 'FAIL'} ${template.id} ${report.durationSeconds}s ${report.video} ${report.failures.join('; ')}`);
    } catch (error) {
      results.push({ id: template.id, pass: false, failures: [String(error.message).slice(0, 300)] });
      console.log(`FAIL ${template.id} ${String(error.message).slice(0, 200)}`);
    }
  }
  await browser.close().catch(() => {});
  chrome.kill();
  server.close();
  fs.writeFileSync(path.join(out, `summary-${format}-${process.pid}.json`), JSON.stringify(results, null, 2));
  process.exit(results.every(r => r.pass) ? 0 : 1);
})();
