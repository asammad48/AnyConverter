'use strict';

// Shared by the Topic Video browser checks: the studio served with the security
// headers of _headers, and a hand-written video in the shape a Kaggle job returns.
// The script below is NOT AI output, and the pictures are flat placeholders.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { PNG } = require('pngjs');

const ROOT = path.resolve(__dirname, '..', '..');
const RELAY = 'https://fake-relay.workers.dev';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2'
};

/** The policy Cloudflare would send for this path, read from _headers. */
function policy(urlPath) {
  const rules = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split(/\r?\n\r?\n/);
  const studio = rules.find(rule => rule.startsWith(urlPath.replace(/index\.html$/, '').replace(/\/$/, '') + '/*'));
  return studio?.match(/^ {2}Content-Security-Policy: (.*)$/m)?.[1];
}

function serve() {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    let file = path.join(ROOT, urlPath);
    if (urlPath.endsWith('/')) file = path.join(file, 'index.html');
    if (!path.resolve(file).startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404);
      return res.end();
    }
    const headers = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' };
    const csp = policy(urlPath);
    if (csp) headers['Content-Security-Policy'] = csp;
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () =>
    resolve({ server, origin: `http://127.0.0.1:${server.address().port}` })));
}

function picture(sky, ground) {
  const png = new PNG({ width: 384, height: 672 });
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4;
      const colour = y < png.height * 0.66 ? sky : ground;
      const shade = ((x >> 5) + (y >> 5)) % 2 ? 12 : 0;
      for (let c = 0; c < 3; c++) png.data[i + c] = Math.min(255, colour[c] + shade);
      png.data[i + 3] = 255;
    }
  }
  return PNG.sync.write(png).toString('base64');
}

const BALANCES = [['Start', 1000], ['Year 1', 1100], ['Year 2', 1210], ['Year 3', 1331], ['Year 4', 1464.1], ['Year 5', 1610.51]];

const LINES = [
  ['Adam', 'Dad, what does compound interest really mean?', 'living'],
  ['Dad', 'It means you earn interest on your money and on earlier interest.', 'living'],
  ['Teacher', 'Imagine Adam deposits 1,000 dollars at 10 percent a year.', 'class'],
  ['Adam', 'So after one year I would have 1,100 dollars?', 'class'],
  ['Teacher', 'Yes, and after two years the balance is 1,210 dollars.', 'class'],
  ['Teacher', 'After five years it is about 1,610.51 dollars.', 'class', 'chart'],
  ['Dad', 'That is about 610.51 dollars of interest in total.', 'gate'],
  ['Adam', 'Real returns are not guaranteed, but now I understand the idea.', 'gate']
];

/** repeat: how many times the talk is told, to make a longer video. */
function bundle({ repeat = 1, topic = 'understanding compound interest' } = {}) {
  const beats = [];
  for (let round = 0; round < repeat; round++) {
    for (const [speaker, line, place, chart] of LINES) {
      beats.push({
        speaker, line: round ? `Once more, part ${round + 1}. ${line}` : line, scene: place, image: `${place}.png`,
        ...(chart && {
          kind: 'diagram',
          diagram: { type: 'growth', title: '1,000 at 10% a year', items: BALANCES.map(([label, value]) => ({ label, value })) }
        })
      });
    }
  }
  return {
    stories: [{
      topic, title: 'Understanding compound interest', long: true, steady: true, ambience: 'indoor',
      cast: [
        { name: 'Adam', voice: 'male', voiceName: 'am_puck', hat: 'cap', coat: 'yellow', child: true },
        { name: 'Dad', voice: 'male', hat: 'none', coat: 'blue', moustache: true },
        { name: 'Teacher', voice: 'female', hat: 'none', coat: 'purple', glasses: true }
      ],
      beats
    }],
    files: {
      'living.png': picture([214, 170, 120], [120, 82, 60]),
      'class.png': picture([120, 160, 150], [90, 70, 55]),
      'gate.png': picture([130, 180, 225], [80, 140, 80])
    }
  };
}

/**
 * A stand-in relay. state.status is what Kaggle would report; every request is
 * recorded so a test can count the jobs that were started.
 */
async function fakeRelay(context, state) {
  await context.route(`${RELAY}/**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    state.requests.push({ method: request.method(), path: url.pathname, url: request.url() });
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    const json = (status, body) => route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (state.offline) return route.abort('internetdisconnected');
    if (url.pathname === '/health') return json(200, { ok: true, service: 'anyconverter-kaggle-proxy', templates: { schema: 2, version: 2, count: 60, available: 48, visual: true } });
    if (url.pathname === '/kaggle/status') {
      if (state.status === 'none') return json(404, { error: 'No such job' });
      return json(200, { ok: true, status: state.status });
    }
    if (url.pathname === '/kaggle/topic' && request.method() === 'POST') {
      if (state.refuse) return json(state.refuse, { error: 'Kaggle did not accept the job: quota' });
      state.status = 'queued';
      return json(200, { ok: true });
    }
    if (url.pathname === '/kaggle/topic/result') {
      const result = state.result();
      return result === null ? json(404, { error: 'The job left no result' }) : json(200, result);
    }
    return json(404, { error: 'Not found' });
  });
}

module.exports = { ROOT, RELAY, BALANCES, serve, bundle, fakeRelay };
