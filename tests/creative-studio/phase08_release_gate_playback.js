const fs = require('node:fs/promises');
const { chromium } = require('playwright-core');

const base = process.env.PHASE08_ORIGIN || 'http://127.0.0.1:3011';
const filmRoot = process.env.PHASE08_FILM_ROOT || '/creative-studio/';
const output = process.env.PHASE08_OUTPUT || 'reports/creative-studio/visual-quality/phase-08/final-defect-closure/verification/release-gate-playback.json';
const films = ['solar-16x9', 'solar-9x16', 'solar-1x1'];

async function measure(page, mode) {
  return page.evaluate(async ({ mode, films, filmRoot }) => {
    const quality = video => { const q = video.getVideoPlaybackQuality(); return { total: q.totalVideoFrames, dropped: q.droppedVideoFrames }; };
    const run = async video => {
      const before = quality(video);
      const started = performance.now();
      await video.play();
      await new Promise((resolve, reject) => {
        video.addEventListener('ended', resolve, { once: true });
        video.addEventListener('error', () => reject(new Error(video.id + ' playback error')), { once: true });
        setTimeout(() => reject(new Error(video.id + ' playback timeout')), 75000);
      });
      return { id: video.id, width: video.videoWidth, height: video.videoHeight, duration: video.duration, elapsedSeconds: (performance.now() - started) / 1000, before, after: quality(video) };
    };
    document.body.innerHTML = films.map(name => `<video id="${name}" muted playsinline preload="auto" src="${filmRoot}/production/${name}.webm"></video>`).join('');
    const videos = films.map(name => document.getElementById(name));
    for (const video of videos) await new Promise((resolve, reject) => {
      const check = () => video.readyState >= 2 ? resolve() : setTimeout(check, 100);
      video.addEventListener('error', () => reject(new Error(video.id + ' load error')), { once: true });
      check();
    });
    const results = [];
    if (mode === 'sequential') for (const video of videos) results.push(await run(video));
    else results.push(...await Promise.all(videos.map(run)));
    return { mode, results };
  }, { mode, films, filmRoot });
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(base + '/phase08-release-gate-playback', { waitUntil: 'domcontentloaded' }).catch(() => {});
    const sequential = await measure(page, 'sequential');
    const concurrent = await measure(page, 'concurrent');
    await fs.writeFile(output, JSON.stringify({ hardware: process.env.PHASE08_HARDWARE || 'Cloud VM', sequential, concurrent }, null, 2) + '\n');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
