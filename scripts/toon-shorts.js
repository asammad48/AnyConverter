#!/usr/bin/env node
/**
 * Topic to finished video, unattended.
 *
 *   node scripts/toon-shorts.js "why the sky is blue" "how bees make honey"
 *   node scripts/toon-shorts.js --file topics.txt
 *   node scripts/toon-shorts.js --script-only "..."      write scripts, then stop
 *   node scripts/toon-shorts.js --paint <folder>         paint and render edited scripts
 *   node scripts/toon-shorts.js --render <folder>        render again from a finished job
 *   --no-music                                           leave the background music out
 *   --stems                                              also save dialogue, music and effects
 *   --minutes=3                                          a long video with three characters
 *   --brief=family.json                                  name the cast, places and figures
 *       { "topic", "cast": [{ name, role, voice, hat, coat, child, glasses, moustache }],
 *         "places": [{ name, picture }], "facts", "chart": { title, items: [{ label, value, plain }] } }
 *   node scripts/toon-shorts.js --notebook "..."         only write the Kaggle script, to run
 *       in Kaggle's own editor; download its files into a folder and use --render
 *
 * Kaggle writes and paints; this PC speaks and renders in installed Chrome.
 * The Kaggle token is read from KAGGLE_API_TOKEN or ~/.kaggle/access_token.
 */
'use strict';

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const API = 'https://www.kaggle.com/api/v1';
const KERNEL = 'anyconverter-shorts';
// Kaggle's own copy of the writer model, attached so the job need not download it.
const MODELS = ['qwen-lm/qwen2.5/transformers/14b-instruct/1'];

const say = text => process.stdout.write(`${text}\n`);

function token() {
  const file = path.join(os.homedir(), '.kaggle', 'access_token');
  const value = process.env.KAGGLE_API_TOKEN || (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  if (!value.trim()) throw new Error(`No Kaggle token. Save it in ${file}`);
  return value.trim();
}

async function kaggle(url, body) {
  let response;
  for (let attempt = 1; ; attempt++) {
    try {
      response = await fetch(`${API}/${url}`, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token()}`, ...(body && { 'Content-Type': 'application/json' }) },
        body: body && JSON.stringify(body)
      });
      break;
    } catch (error) {
      // Reads are safe to repeat through a network blip; a push is not, as it may have arrived.
      if (body || attempt >= 6) throw new Error(`Kaggle ${url.split('?')[0]}: ${error.message} (${error.cause?.code || 'network'})`);
      await new Promise(resolve => setTimeout(resolve, attempt * 10000));
    }
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) throw new Error(`Kaggle ${url.split('?')[0]}: ${data.error || data.message || response.status}`);
  return data;
}

async function userName() {
  if (process.env.KAGGLE_USERNAME) return process.env.KAGGLE_USERNAME;
  const [first] = await kaggle('kernels/list?group=profile&pageSize=1');
  if (!first) throw new Error('Set KAGGLE_USERNAME to your Kaggle user name');
  return String(first.ref).replace(/^\/?(code\/)?/, '').split('/')[0];
}

/**
 * --template=<id or prefix such as 02A>, --quality=draft|balanced|high, --intensity=low|normal|high, --no-mood.
 * The job carries the registry's own entry and bounds, as the relay would send them.
 */
function templateOptions(argv) {
  const value = name => argv.find(arg => arg.startsWith(`--${name}=`))?.split('=')[1];
  const wanted = value('template');
  if (!wanted) return {};
  const registry = JSON.parse(fs.readFileSync(path.join(REPO, 'assets', 'js', 'creative-studio', 'toon', 'templates.json'), 'utf8'));
  const found = registry.templates.find(entry => entry.id === wanted || entry.id.startsWith(`${wanted}-`));
  if (!found) throw new Error(`No template ${wanted}`);
  if (found.status === 'blocked') throw new Error(`${found.id} is blocked: it needs ${found.blockedBy.join(', ')}`);
  const options = {
    template: found,
    visual: { moods: registry.moods, profiles: registry.profiles, limits: registry.limits, gradeBounds: registry.gradeBounds, protectBounds: registry.protectBounds, libraries: registry.libraries, gazetteer: registry.gazetteer }
  };
  if (['draft', 'balanced', 'high'].includes(value('quality'))) options.quality = value('quality');
  if (['low', 'normal', 'high'].includes(value('intensity'))) options.intensity = value('intensity');
  if (argv.includes('--no-mood')) options.mood = false;
  return options;
}

/** The Python for one job, with the job written into it. */
function notebook(job, script = 'toon-kaggle.py') {
  return fs.readFileSync(path.join(__dirname, script), 'utf8').replace('__JOB__', () => JSON.stringify(JSON.stringify(job)));
}

/** Starts one GPU job and downloads what it made into the folder. */
async function runJob(job, folder, script = 'toon-kaggle.py', { kernel = KERNEL, title = 'AnyConverter Shorts', hours = 3 } = {}) {
  const user = await userName();
  const source = notebook(job, script);
  await kaggle('kernels/push', {
    slug: `${user}/${kernel}`, newTitle: title, text: source, language: 'python',
    kernelType: 'script', isPrivate: true, enableGpu: true, enableInternet: true,
    // Naming the GPU matters: a job that does not can wait in Kaggle's queue for an hour or more.
    machineShape: 'NvidiaTeslaT4', modelDataSources: MODELS
  });
  say('Kaggle job started.');
  await waitFor(`userName=${user}&kernelSlug=${kernel}`, folder, hours);
}

/** Waits for a job that is already on Kaggle and downloads what it made. */
async function waitFor(query, folder, hours) {
  // Time spent waiting in Kaggle's queue does not count against the run.
  const queueLimit = Date.now() + 6 * 60 * 60 * 1000;
  let started = 0;
  let last = '';
  for (;;) {
    await new Promise(resolve => setTimeout(resolve, 15000));
    const state = await kaggle(`kernels/status?${query}`).catch(error => ({ status: `unknown (${error.message})` }));
    const status = String(state.status).toLowerCase();
    if (status !== last) say(`Kaggle: ${status}`);
    last = status;
    if (status === 'complete') break;
    if (/error|cancel/.test(status)) {
      await download(query, folder).catch(() => {});
      throw new Error(`The Kaggle job failed: ${state.failureMessage || status}. See ${path.join(folder, 'kaggle.log')}`);
    }
    if (/running/.test(status)) started ||= Date.now();
    if (started && Date.now() - started > hours * 60 * 60 * 1000) throw new Error(`The Kaggle job did not finish in ${hours} hours`);
    if (!started && Date.now() > queueLimit) throw new Error('The Kaggle job stayed queued for 6 hours');
  }
  await download(query, folder);
}

async function download(query, folder) {
  let page = '';
  let log = '';
  do {
    const output = await kaggle(`kernels/output?${query}${page && `&pageToken=${encodeURIComponent(page)}`}`);
    log ||= String(output.log || '');
    for (const file of output.files || []) {
      const name = path.basename(file.fileName);
      if (!/^(stories\.json|story\d+-beat\d+(-item\d+|-prop)?\.jpg)$/.test(name)) continue;
      const response = await fetch(file.url);
      if (!response.ok) throw new Error(`Could not download ${name}`);
      fs.writeFileSync(path.join(folder, name), Buffer.from(await response.arrayBuffer()));
    }
    page = output.nextPageToken || '';
  } while (page);
  try { log = JSON.parse(log).map(entry => entry.data).join(''); } catch { /* plain text log */ }
  fs.writeFileSync(path.join(folder, 'kaggle.log'), log);
}

const PORT = 4179;

/** Serves the site with its production security headers, plus the run folder. */
function serve(folder) {
  const headers = {};
  let inside = false;
  for (const line of fs.readFileSync(path.join(REPO, '_headers'), 'utf8').split(/\r?\n/)) {
    if (/^\S/.test(line)) inside = line.trim() === '/creative-studio/*';
    else if (inside && line.includes(':')) {
      const at = line.indexOf(':');
      headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.jpg': 'image/jpeg' };
  const server = http.createServer((request, response) => {
    const url = decodeURIComponent(request.url.split('?')[0]);
    // The page hands finished sound files back; only plain WAV names are accepted.
    const saved = request.method === 'POST' && url.match(/^\/__save\/([a-z0-9-]+\.wav)$/);
    if (saved) {
      const file = fs.createWriteStream(path.join(folder, saved[1]));
      request.pipe(file);
      return file.on('finish', () => response.writeHead(200, headers).end());
    }
    const [base, rest] = url.startsWith('/__run/') ? [folder, url.slice(7)] : [REPO, url.slice(1)];
    let file = path.resolve(base, rest);
    if (!file.startsWith(base)) { response.writeHead(403); return response.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { response.writeHead(404); return response.end(); }
    response.writeHead(200, { ...headers, 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(response);
  });
  // A browser stores the voice model per address, so the same port is used each
  // time. Another is taken only while a second render is running.
  return new Promise((resolve, reject) => {
    let port = PORT;
    server.on('error', error => {
      if (error.code === 'EADDRINUSE' && port < PORT + 5) server.listen(++port, '127.0.0.1');
      else reject(error);
    });
    server.once('listening', () => resolve(server));
    server.listen(port, '127.0.0.1');
  });
}

/** An H.264 copy for sites that do not take WebM. Skipped if ffmpeg is not installed. */
function mp4(webm) {
  const target = webm.replace(/\.webm$/, '.mp4');
  try {
    require('child_process').execFileSync(require('ffmpeg-static'), ['-y', '-v', 'error', '-i', webm,
      '-vf', 'scale=in_range=tv:in_color_matrix=bt709:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-color_range', 'tv', '-colorspace', 'bt709',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', target]);
    say(`MP4 copy: ${target}`);
  } catch (error) {
    say(`No MP4 copy: ${error.message.split('\n')[0]}`);
  }
}

const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').split('-').slice(0, 7).join('-');

async function render(folder, { music = true, stems = false } = {}) {
  const stories = JSON.parse(fs.readFileSync(path.join(folder, 'stories.json'), 'utf8'));
  const { chromium } = require('playwright-core');
  const server = await serve(folder);
  // A kept profile means the voice model is downloaded only once.
  // Kept beside the videos, not on the system drive: the voice model and large downloads need room.
  const profile = path.join(REPO, 'output', 'shorts', '.chrome-profile');
  const downloadsPath = path.join(REPO, 'output', 'shorts', '.downloads');
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chrome', headless: true, downloadsPath, args: ['--use-angle=d3d11'], acceptDownloads: true, serviceWorkers: 'block'
  });
  const results = [];
  try {
    const page = context.pages()[0] || await context.newPage();
    for (const [number, story] of stories.entries()) {
      const started = Date.now();
      const result = { topic: story.topic, title: story.title };
      results.push(result);
      try {
        if (story.error) throw new Error(story.error);
        if (!music) story.music = false;
        await page.goto(`http://127.0.0.1:${server.address().port}/creative-studio/`, { waitUntil: 'load' });
        const file = `${slug(story.title || story.topic) || `story-${number}`}.webm`;
        const saving = page.waitForEvent('download', { timeout: 60 * 60 * 1000 });
        saving.catch(() => {});
        const made = await page.evaluate(async ({ story, file, stems }) => {
          const { images, extras } = await StudioToonPictureFilm.load(story, name => `/__run/${name}`);
          const timing = {};
          let mark = performance.now();
          const lap = name => { timing[name] = Math.round((performance.now() - mark) / 1000); mark = performance.now(); };
          lap('pictures');
          await StudioKokoroTTS.load({ device: 'webgpu' });
          const voices = [];
          for (const beat of story.beats) {
            voices.push(await StudioKokoroTTS.speak(beat.line, { voice: StudioToonPictureFilm.voiceFor(story, beat) }));
          }
          lap('voice');
          const film = StudioToonPictureFilm.createPictureFilm(story, voices, images, extras);
          lap('sound');
          const adapter = new NativeCanvasRenderAdapter();
          const video = await adapter.render({ canvas: { width: film.width, height: film.height }, shots: [], audioClips: [] }, {
            width: film.width, height: film.height, fps: film.fps, durationSeconds: film.seconds,
            // Keeps a long video to a size that is practical to upload.
            ...(film.seconds > 90 && { videoBitsPerSecond: 6000000 }),
            getAudioSamples: film.getAudioSamples,
            onRenderFrame: (g, frame) => g.drawImage(film.renderFrame(frame), 0, 0)
          });
          lap('video');
          if (!video.success || !video.frameAccurate) throw new Error('Chrome could not export frame-accurate video');
          if (stems) {
            for (const [name, [left, right]] of Object.entries(film.stems)) {
              const data = new DataView(new ArrayBuffer(44 + left.length * 4));
              const text = (at, value) => [...value].forEach((letter, i) => data.setUint8(at + i, letter.charCodeAt(0)));
              text(0, 'RIFF'); data.setUint32(4, 36 + left.length * 4, true); text(8, 'WAVEfmt ');
              data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 2, true);
              data.setUint32(24, 48000, true); data.setUint32(28, 192000, true);
              data.setUint16(32, 4, true); data.setUint16(34, 16, true);
              text(36, 'data'); data.setUint32(40, left.length * 4, true);
              const sample = value => Math.round(Math.max(-1, Math.min(1, value)) * 32767);
              for (let i = 0; i < left.length; i++) {
                data.setInt16(44 + i * 4, sample(left[i]), true);
                data.setInt16(46 + i * 4, sample(right[i]), true);
              }
              await fetch(`/__save/${file.replace('.webm', '')}-${name}.wav`, { method: 'POST', body: data.buffer });
            }
          }
          const link = Object.assign(document.createElement('a'), { href: video.videoUrl, download: file });
          document.body.append(link);
          link.click();
          return { timing, seconds: film.seconds, frames: video.totalFrames, captions: StudioToonPictureFilm.srt(film.beats) };
        }, { story, file, stems });
        const { captions, ...measured } = made;
        Object.assign(result, measured);
        const video = await saving;
        let target = path.join(folder, file);
        try {
          await video.saveAs(target);
        } catch (error) {
          // A player still holding the earlier video must not lose the new one.
          if (!/EBUSY|EPERM/.test(error.message)) throw error;
          target = target.replace(/\.webm$/, `-${Date.now()}.webm`);
          await video.saveAs(target);
        }
        result.file = target;
        fs.writeFileSync(target.replace(/\.webm$/, '.srt'), captions);
        const before = Date.now();
        mp4(target);
        result.timing.mp4 = Math.round((Date.now() - before) / 1000);
        result.took = Math.round((Date.now() - started) / 1000);
        say(`Rendered ${target} (${result.seconds.toFixed(1)} s video in ${result.took} s)`);
        say(`  seconds spent: ${Object.entries(result.timing).map(([name, s]) => `${name} ${s}`).join(', ')}`);
      } catch (error) {
        result.error = error.message.split('\n')[0];
        say(`Failed: ${story.topic}: ${result.error}`);
      }
    }
  } finally {
    await context.close();
    server.close();
  }
  return results;
}

function report(folder, results) {
  const lines = ['# Shorts run', '', 'Facts are written by an AI model, which checks them only against Wikipedia. Read each script before publishing.', ''];
  const stories = JSON.parse(fs.readFileSync(path.join(folder, 'stories.json'), 'utf8'));
  results.forEach((result, i) => {
    lines.push(`## ${result.title || result.topic}`, '', `Topic: ${result.topic}`,
      result.error ? `FAILED: ${result.error}` : `Video: ${path.basename(result.file)} (${result.seconds.toFixed(1)} s)`, '',
      ...(stories[i].beats || []).map(beat => `- ${beat.speaker ? `${beat.speaker}: ` : ''}${beat.line}`), '',
      ...(stories[i].corrections || []).map(change => `CHANGED: ${change}`),
      ...(stories[i].warnings || []).map(warning => `CHECK: ${warning}`),
      ...(stories[i].sources || []).map(source => `Source: ${source}`), '');
  });
  fs.writeFileSync(path.join(folder, 'report.md'), lines.join('\n'));
}

async function main(argv) {
  const flags = new Set(argv.filter(arg => arg.startsWith('--')));
  const values = argv.filter(arg => !arg.startsWith('--'));
  let folder;

  // Several template videos in one job: --batch=list.json, [{"template": "03C", "topic": "...", "minutes": 3}, ...].
  // If this computer lost the job half way, --attach <folder> waits for it again and renders it.
  const batchFile = argv.find(arg => arg.startsWith('--batch='))?.slice(8);
  // Kaggle runs two GPU jobs at once; --slot=2 uses a second notebook so two batches do not overwrite each other.
  const batchKernel = argv.includes('--slot=2')
    ? { kernel: 'anyconverter-shorts', title: 'AnyConverter Shorts', hours: 9 }
    : { kernel: 'anyconverter-genres', title: 'AnyConverter Genres', hours: 9 };
  if (flags.has('--attach')) {
    folder = path.resolve(values[0] || '');
    await waitFor(`userName=${await userName()}&kernelSlug=${batchKernel.kernel}`, folder, batchKernel.hours);
  } else if (batchFile) {
    const list = JSON.parse(fs.readFileSync(batchFile, 'utf8'));
    const jobs = list.map(item => ({ topics: [item.topic], seed: 7, seconds: Math.round((item.minutes || 3) * 60), ...templateOptions([`--template=${item.template}`]) }));
    const source = fs.readFileSync(path.join(__dirname, 'toon-kaggle.py'), 'utf8').replace(/\r\n/g, '\n');
    folder = path.join(REPO, 'output', 'shorts', `genres-${path.basename(batchFile, '.json')}`);
    fs.mkdirSync(folder, { recursive: true });
    say(`Folder: ${folder}`);
    await runJob({ jobs, source: Buffer.from(source).toString('base64') }, folder, 'toon-kaggle-batch.py', batchKernel);
  } else if (flags.has('--render') || flags.has('--paint')) {
    folder = path.resolve(values[0] || '');
    if (!fs.existsSync(path.join(folder, 'stories.json'))) throw new Error('Give the folder of an earlier run');
    if (flags.has('--paint')) {
      const stories = JSON.parse(fs.readFileSync(path.join(folder, 'stories.json'), 'utf8'));
      await runJob({ topics: [], stories, seed: 7 }, folder);
    }
  } else {
    const minutes = Number(argv.find(arg => arg.startsWith('--minutes='))?.split('=')[1]) || 0;
    if (minutes > 4) throw new Error('The longest video is 4 minutes');
    const briefFile = argv.find(arg => arg.startsWith('--brief='))?.slice(8);
    const brief = briefFile ? JSON.parse(fs.readFileSync(briefFile, 'utf8')) : {};
    if (briefFile && !minutes) throw new Error('A brief needs --minutes');
    if (brief.cast && brief.cast.length !== 3) throw new Error('A brief names exactly three characters');
    const { topic: briefTopic, ...direction } = brief;
    const length = { ...direction, ...(minutes && { seconds: Math.round(minutes * 60) }), ...templateOptions(argv) };
    const topics = flags.has('--file')
      ? fs.readFileSync(values[0], 'utf8').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
      : values.length ? values : [briefTopic].filter(Boolean);
    if (!topics.length || topics.length > 20) throw new Error('Give 1 to 20 topics');
    if (flags.has('--notebook')) {
      const target = path.join(REPO, 'output', 'shorts', 'kaggle-notebook.py');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, notebook({ topics, seed: 7, ...length }));
      say(`Paste ${target} into a Kaggle notebook (GPU T4 x2, internet on) and run it.`);
      return;
    }
    folder = path.join(REPO, 'output', 'shorts', new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19));
    fs.mkdirSync(folder, { recursive: true });
    await runJob({ topics, seed: 7, scriptOnly: flags.has('--script-only'), ...length }, folder);
    if (flags.has('--script-only')) {
      say(`Scripts written. Edit ${path.join(folder, 'stories.json')}, then run with --paint "${folder}"`);
      return;
    }
  }

  const results = await render(folder, { music: !flags.has('--no-music'), stems: flags.has('--stems') });
  report(folder, results);
  say(`Report: ${path.join(folder, 'report.md')}`);
  if (results.some(result => result.error)) process.exitCode = 1;
}

main(process.argv.slice(2)).catch(error => {
  say(`Error: ${error.message}`);
  process.exitCode = 1;
});
