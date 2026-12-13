'use strict';

// Real narration (Kokoro, downloaded from its host) and real export in Chrome,
// with the window minimised throughout. The job's result is the hand-written
// fixture, not Kaggle output. The files are then checked with ffprobe and ffmpeg.
//   node test_topic_video_export.js <name> <mp4|webm> <cpu|gpu> [repeat]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFile, execFileSync, spawn, spawnSync } = require('node:child_process');
const { chromium } = require('playwright-core');
const ffmpeg = require('ffmpeg-static');
const ffprobe = require('ffprobe-static').path;
const { ROOT, RELAY, serve, bundle, fakeRelay } = require('./topic_video_fixture');

const [name = 'short', format = 'mp4', device = 'cpu', repeat = '1'] = process.argv.slice(2);
const OUT = process.env.TOPIC_OUTPUT || path.join(ROOT, 'output', 'topic-video');
const PROFILE = path.join(OUT, `.profile-${device}`);
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

/** Working set of the test browser's own processes, in MB. */
function memory(pids) {
  return new Promise(resolve => execFile('powershell.exe', ['-NoProfile', '-Command',
    `(Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum`],
  (error, out) => resolve(Math.round(Number(out) / 1048576) || 0)));
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { server, origin } = await serve();
  // A plain Chrome, joined without Playwright's overrides: with them a minimised
  // page still says it is visible, and background throttling is switched off.
  const port = 9400 + Math.floor(Math.random() * 400);
  const chrome = spawn(CHROME, [`--remote-debugging-port=${port}`, `--user-data-dir=${PROFILE}`, '--no-first-run',
    '--no-default-browser-check', 'about:blank']);
  let browser;
  for (let i = 0; i < 100 && !browser; i++) {
    await new Promise(resolve => setTimeout(resolve, 300));
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { noDefaults: true }).catch(() => null);
  }
  const context = browser.contexts()[0];
  const state = { requests: [], status: 'none', result: () => bundle({ repeat: Number(repeat) }) };
  await fakeRelay(context, state);
  if (device === 'cpu') {
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }));
  }
  const page = context.pages()[0] || await context.newPage();
  await page.setViewportSize({ width: 1280, height: 900 });
  const problems = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !/googletagmanager/.test(message.text())) problems.push(message.text().slice(0, 300));
  });
  page.on('response', response => {
    if (response.status() === 404) console.log('404:', response.url().slice(0, 200));
  });
  await page.goto(`${origin}/creative-studio/`);
  await page.evaluate(() => localStorage.clear());
  await page.locator('#cs-btn-topic').click();
  await page.locator('#cs-topic-create > summary').click();
  await page.locator('#cs-topic-subject').fill('understanding compound interest');
  await page.locator('#cs-topic-length').selectOption(Number(repeat) > 1 ? '3' : '0');
  await page.locator('#cs-topic-user').fill('tester');
  await page.locator('#cs-topic-key').fill('abcdef0123456789abcdef0123456789');
  await page.locator('#cs-topic-relay').fill(RELAY);
  await page.waitForFunction(() => document.querySelector('#cs-topic-format option[value="mp4"]'));
  await page.locator('#cs-topic-format').selectOption(format);
  await page.locator('#cs-topic-create-start').click();
  await page.waitForFunction(() => /queued/.test(document.getElementById('cs-topic-create-status').textContent));

  const session = await context.newCDPSession(page);
  const { windowId } = await session.send('Browser.getWindowForTarget');
  await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } });
  const browserSession = await browser.newBrowserCDPSession();

  let peak = 0, sampling = true;
  const sampler = (async () => {
    while (sampling) {
      const info = await browserSession.send('SystemInfo.getProcessInfo').catch(() => null);
      if (info) peak = Math.max(peak, await memory(info.processInfo.map(p => p.id)));
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  })();

  const started = Date.now();
  state.status = 'complete';
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  let last = '';
  const watch = setInterval(async () => {
    const now = await page.evaluate(() => `${document.visibilityState} | ${document.getElementById('cs-topic-status').textContent}`
      + ` | ${document.getElementById('cs-topic-create-status').textContent}`).catch(() => last);
    if (now !== last) console.log(`[${Math.round((Date.now() - started) / 1000)} s] ${last = now}`);
  }, 15000);
  const hidden = await page.evaluate(() => document.visibilityState);
  await page.waitForFunction(() => document.querySelector('#cs-topic-stages [data-stage="done"]')?.dataset.state === 'done'
    || /could not be made/.test(document.getElementById('cs-topic-create-status').textContent), null, { timeout: 3600000, polling: 5000 });
  const visibilityAtEnd = await page.evaluate(() => document.visibilityState);
  const seconds = Math.round((Date.now() - started) / 1000);
  clearInterval(watch);
  sampling = false;
  await sampler;
  const file = path.join(OUT, `${name}.${format}`);
  // The finished video is read back from the page in pieces, to the file.
  const link = page.locator(`#cs-topic-dialog a[download$=".${format}"]`);
  const size = await link.evaluate(async a => (window.finished = await (await fetch(a.href)).blob()).size);
  fs.writeFileSync(file, '');
  for (let at = 0; at < size; at += 4194304) {
    const piece = await page.evaluate(start => new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
      reader.readAsDataURL(window.finished.slice(start, start + 4194304));
    }), at);
    fs.appendFileSync(file, Buffer.from(piece, 'base64'));
  }
  const captions = await page.locator('#cs-topic-dialog a[download="captions.srt"]').evaluate(a => fetch(a.href).then(r => r.text()));
  fs.writeFileSync(path.join(OUT, `${name}.srt`), captions);
  await browser.close().catch(() => {});
  chrome.kill();
  server.close();

  const info = JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-show_format', '-show_streams', '-count_frames', '-of', 'json', file]));
  const video = info.streams.find(s => s.codec_type === 'video');
  const audio = info.streams.find(s => s.codec_type === 'audio');
  const run = args => spawnSync(ffmpeg, ['-hide_banner', '-i', file, ...args, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const decode = spawnSync(ffmpeg, ['-v', 'error', '-i', file, '-f', 'null', '-'], { encoding: 'utf8' });
  const picture = run(['-an', '-vf', 'blackdetect=d=0.2,freezedetect=n=-60dB:d=2']).stderr;
  const sound = run(['-vn', '-af', 'volumedetect,silencedetect=n=-50dB:d=3']).stderr;
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', file, '-vf',
    `fps=1/${Math.max(1, Math.round(Number(info.format.duration) / 8))},scale=270:480,tile=4x2`, '-frames:v', '1', path.join(OUT, `${name}-frames.png`)]);

  const report = {
    name, format, device, visibilityDuringWork: hidden, visibilityAtEnd, makeSeconds: seconds, peakBrowserMB: peak,
    bytes: fs.statSync(file).size, duration: Number(info.format.duration),
    video: `${video.codec_name} ${video.width}x${video.height} ${video.r_frame_rate}`, frames: Number(video.nb_read_frames),
    audio: audio && `${audio.codec_name} ${audio.sample_rate} Hz ${audio.channels} ch ${Number(audio.duration || info.format.duration).toFixed(2)} s`,
    decodeErrors: decode.stderr.trim().slice(0, 400),
    black: (picture.match(/black_start/g) || []).length, frozen: (picture.match(/freeze_start/g) || []).length,
    longSilences: (sound.match(/silence_start/g) || []).length,
    meanVolume: sound.match(/mean_volume: (.*)/)?.[1], maxVolume: sound.match(/max_volume: (.*)/)?.[1],
    pageProblems: problems
  };
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  assert.equal(hidden, 'hidden', 'the window must really be hidden while the video is made');
  assert.ok(video && audio, 'video and audio streams');
  assert.equal(decode.stderr.trim(), '', 'the file decodes without errors');
  assert.ok(Math.abs(report.frames - report.duration * 30) <= 3, 'no missing frames');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
