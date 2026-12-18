#!/usr/bin/env node
/* Reliability, security and performance checks for /trading-studio/ (Chromium).
 * Needs a static server on BASE_URL (default http://127.0.0.1:8765). Provider responses are mocked. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const OUT = path.join(__dirname, '..', '..', 'docs', 'trading', 'phase-01', 'evidence');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tis-'));
let pass = 0, fail = 0; const lines = [];
function check(n, c, d) { (c ? pass++ : fail++); const l = (c ? '  ✓ ' : '  ✗ ') + n + (d ? ' — ' + d : ''); lines.push(l); console.log(l); }
function candles(g) { const now = Date.now(), end = Math.floor(now / (g * 1000)) * g, rows = []; let p = 100, s = g; for (let i = 0; i < 300; i++) { s = (s * 1664525 + 1013904223) >>> 0; const o = p, c = o * (1 + ((s / 4294967296) - 0.49) * 0.02); rows.push([end - i * g, Math.min(o, c) * 0.998, Math.max(o, c) * 1.002, o, c, 10]); p = c; } return rows; }
async function mock(page) {
  await page.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|clarity\.ms|googlesyndication/, r => r.abort());
  await page.route(/api\.exchange\.coinbase\.com/, r => { const g = +new URL(r.request().url()).searchParams.get('granularity'); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(candles(g)) }); });
}
function bigCsv(n) {
  let s = 7, p = 100; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; const L = ['time,open,high,low,close,volume'];
  for (let i = 0; i < n; i++) { const t = new Date(Date.UTC(2025, 0, 1) + i * 36e5).toISOString().replace('.000', ''); const o = p, c = o * (1 + (r() - 0.49) * 0.02); L.push([t, o.toFixed(4), (Math.max(o, c) * 1.003).toFixed(4), (Math.min(o, c) * 0.997).toFixed(4), c.toFixed(4), 1000].join(',')); p = c; }
  return L.join('\n') + '\n';
}

(async () => {
  const b = await pw.chromium.launch();
  require('./lib_enable_live.js')(b); // the public site keeps live data off; tests switch it on in their own browser

  // 1. Offline and reconnect
  {
    const ctx = await b.newContext(); const p = await ctx.newPage(); await mock(p);
    await p.goto(BASE + '/trading-studio/'); await p.click('#tis-watch-list button:has-text("BTC-USD")');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    await ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event('offline')));
    await p.waitForFunction(() => /Offline/.test(document.getElementById('tis-fresh').textContent));
    check('offline: chip says offline and the chart stays usable', await p.isVisible('#tis-canvas'));
    await ctx.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event('online')));
    await p.waitForFunction(() => /Polled/.test(document.getElementById('tis-fresh').textContent), null, { timeout: 15000 });
    check('reconnect: data reloads and the chip returns to polled', true);
    await ctx.close();
  }
  // 2. Cached data shown when the provider fails later
  {
    const ctx = await b.newContext(); const p = await ctx.newPage(); await mock(p);
    await p.goto(BASE + '/trading-studio/'); await p.click('#tis-watch-list button:has-text("BTC-USD")');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    await p.unroute(/api\.exchange\.coinbase\.com/); await p.route(/api\.exchange\.coinbase\.com/, r => r.abort('failed'));
    await p.reload(); await p.click('#tis-watch-list button:has-text("BTC-USD")');
    await p.waitForFunction(() => /earlier data|Cached/.test(document.getElementById('tis-app').textContent), null, { timeout: 30000 });
    check('provider down after a visit: cached bars shown and labelled as cached', /Cached ·/.test(await p.textContent('#tis-fresh')) || /marked as cached/.test(await p.textContent('#tis-app')));
    await ctx.close();
  }
  // 3. No IndexedDB (private mode / blocked storage): memory fallback
  {
    const ctx = await b.newContext(); await ctx.addInitScript(() => { try { Object.defineProperty(window, 'indexedDB', { value: undefined }); } catch (e) {} });
    const p = await ctx.newPage(); await mock(p); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '/trading-studio/'); await p.click('#tis-watch-list button:has-text("BTC-USD")');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    await p.click('#tis-snapshot'); await p.waitForFunction(() => /Snapshot saved/.test(document.getElementById('tis-notice-area').textContent));
    check('without IndexedDB the tool still works (in-memory storage)', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  // 4. Malicious input is never executed or rendered as HTML
  {
    const ctx = await b.newContext(); const p = await ctx.newPage(); await mock(p);
    await p.goto(BASE + '/trading-studio/');
    const evil = '<img src=x onerror="window.__xss=1">';
    const f1 = path.join(TMP, 'evil.csv'); fs.writeFileSync(f1, 'time,open,high,low,close\n2026-01-05T00:00:00Z,1,2,1,2\n2026-01-05T01:00:00Z,2,3,2,3\n');
    await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', f1); await p.fill('#csv-symbol', evil); await p.fill('#csv-venue', evil);
    await p.click('#csv-form button[type=submit]'); await p.waitForTimeout(500);
    const f2 = path.join(TMP, 'evil-events.csv'); fs.writeFileSync(f2, 'kind,title,event_time,source,url,text\nnews,"' + evil.replace(/"/g, '""') + '",2026-01-05T00:00:00Z,"' + evil.replace(/"/g, '""') + '",,"<script>window.__xss=2</script>"\n');
    await p.click('#tab-events'); await p.setInputFiles('#e-file', f2); await p.waitForTimeout(500);
    const f3 = path.join(TMP, 'evil-json.json'); fs.writeFileSync(f3, JSON.stringify({ schema: 'tis-export-1.0', watchlists: [{ key: 'default', value: [{ id: evil, source: 'csv', name: evil }] }] }));
    await p.click('#tab-data'); await p.setInputFiles('#tis-import-json', f3); await p.waitForTimeout(500);
    const x = await p.evaluate(() => ({ xss: window.__xss || 0, imgs: document.querySelectorAll('#tis-app img, #tis-import img').length }));
    check('malicious names, event text and imported JSON are shown as text only', x.xss === 0 && x.imgs === 0, JSON.stringify(x));
    const js = path.join(TMP, 'bad-link.csv'); fs.writeFileSync(js, 'kind,title,event_time,source,url\nnews,x,2026-01-05T00:00:00Z,s,javascript:alert(1)\n');
    await p.click('#tab-events'); await p.setInputFiles('#e-file', js); await p.waitForTimeout(300);
    check('javascript: links are refused at import', /https URL/.test(await p.textContent('#tis-notice-area')));
    const wrong = path.join(TMP, 'wrong.json'); fs.writeFileSync(wrong, '{"schema":"other"}');
    await p.click('#tab-data'); await p.setInputFiles('#tis-import-json', wrong); await p.waitForTimeout(300);
    check('unknown export schema fails safely', /unsupported file[\s\S]*Nothing was changed/i.test(await p.textContent('#tis-notice-area')));
    await ctx.close();
  }
  // 5. No secrets, cookies or personal data in network requests
  {
    const ctx = await b.newContext(); const p = await ctx.newPage(); const reqs = [];
    await mock(p); p.on('request', r => { if (/coinbase/.test(r.url())) reqs.push({ url: r.url(), headers: r.headers() }); });
    await p.goto(BASE + '/trading-studio/'); await p.click('#tis-watch-list button:has-text("BTC-USD")');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    const leaky = reqs.filter(r => r.headers.cookie || r.headers.authorization || r.headers.referer || /key|token|secret/i.test(r.url));
    check('provider requests carry no cookies, auth, referrer or keys', reqs.length > 0 && leaky.length === 0, reqs.length + ' requests');
    await ctx.close();
  }
  // 6. Performance: 10,000-bar import, compute time and main-thread long tasks
  {
    const f = path.join(TMP, 'big.csv'); fs.writeFileSync(f, bigCsv(10000));
    const compute = [], total = [], longest = [];
    for (let run = 0; run < 5; run++) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }); const p = await ctx.newPage(); await mock(p);
      await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
      await p.evaluate(() => { window.__long = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(e.duration))).observe({ entryTypes: ['longtask'] }); });
      await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', f); await p.fill('#csv-symbol', 'BIG');
      const t0 = Date.now(); await p.click('#csv-form button[type=submit]');
      await p.waitForFunction(() => document.querySelector('#tis-inspector-body table'), null, { timeout: 30000 });
      await p.click('#tab-matrix'); await p.waitForFunction(() => /Compute: \d+ ms/.test(document.getElementById('tis-tabpanel').textContent));
      total.push(Date.now() - t0);
      compute.push(+(await p.textContent('#tis-tabpanel')).match(/Compute: (\d+) ms/)[1]);
      // Routine controls after load: switching horizon must not block the main thread for long.
      await p.evaluate(() => { window.__long = []; });
      for (const tf of ['4h', '1d', '1h']) { await p.click('#tis-tf button[data-tf="' + tf + '"]'); await p.waitForTimeout(150); }
      longest.push(Math.max(0, ...(await p.evaluate(() => window.__long))));
      await ctx.close();
    }
    const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))]; };
    const summary = 'compute p50 ' + pct(compute, 0.5) + ' ms / p95 ' + pct(compute, 0.95) + ' ms; import-to-evidence p50 ' + pct(total, 0.5) + ' ms / p95 ' + pct(total, 0.95) + ' ms; longest main-thread task while switching horizons ' + Math.round(Math.max(...longest)) + ' ms';
    check('10,000 bars: worker compute p95 ≤ 2,000 ms', pct(compute, 0.95) <= 2000, summary);
    check('switching horizons: no main-thread task > 200 ms', Math.max(...longest) <= 200, 'max ' + Math.round(Math.max(...longest)) + ' ms');
    fs.writeFileSync(path.join(OUT, 'perf-chromium.txt'), 'Chromium ' + b.version() + ', ' + os.cpus()[0].model + ', ' + os.cpus().length + ' vCPU, headless, 5 runs, 10,000 x 1h bars\n' + summary + '\nraw compute ms: ' + compute.join(', ') + '\nraw import-to-evidence ms: ' + total.join(', ') + '\nlongest task per run ms: ' + longest.map(Math.round).join(', ') + '\n');
  }
  await b.close();
  fs.writeFileSync(path.join(OUT, 'e2e-reliability-chromium.log'), lines.join('\n') + '\n' + pass + ' passed, ' + fail + ' failed\n');
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
