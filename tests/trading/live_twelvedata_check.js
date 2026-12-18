/* LIVE Twelve Data verification in a real browser (no mocks). Needs network access to api.twelvedata.com and a static server on
 * BASE_URL. Uses TWELVEDATA_KEY if set, otherwise Twelve Data's public "demo" key (which only serves a few symbols such as AAPL).
 * Checks: the key is accepted from the browser (CORS + Authorization header), the workspace loads, and the chart readout of the last
 * closed 1d bar equals Twelve Data's own response. Run behind a proxy with NODE_USE_ENV_PROXY=1. */
const pw = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765', KEY = process.env.TWELVEDATA_KEY || 'demo', SYMS = (process.env.SYMBOLS || 'AAPL').split(',');
const OUT = process.env.EVIDENCE_DIR || path.join(__dirname, '..', '..', 'docs', 'trading', 'phase-01', 'evidence', 'twelvedata');
fs.mkdirSync(OUT, { recursive: true });
const log = [], ok = (n, c, d) => { log.push((c ? 'PASS ' : 'FAIL ') + n + (d ? ' :: ' + d : '')); return c; };
const num = s => Number(String(s).replace(/,/g, ''));
(async () => {
  log.push('Run ' + new Date().toISOString() + ' (UTC), key ' + (KEY === 'demo' ? 'demo (public)' : 'supplied, not logged') + ', base ' + BASE);
  let fail = 0;
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const b = await pw.chromium.launch(proxy ? { proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } } : {});
  require('./lib_enable_live.js')(b); // the public site keeps live data off; tests switch it on in their own browser
  for (const sym of SYMS) {
    const direct = await (await fetch('https://api.twelvedata.com/time_series?symbol=' + encodeURIComponent(sym.split(':')[0]) + (sym.includes(':') ? '&exchange=' + encodeURIComponent(sym.split(':')[1]) : '') + '&interval=1day&outputsize=5&timezone=UTC&order=asc', { headers: { Authorization: 'apikey ' + KEY } })).json();
    if (direct.status !== 'ok') { log.push('BLOCKED_EXTERNAL ' + sym + ': ' + JSON.stringify(direct).slice(0, 200)); fail++; continue; }
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }), p = await ctx.newPage(), errs = [], reqs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('requestfinished', async r => { if (/twelvedata/.test(r.url())) { const res = await r.response(); reqs.push({ url: r.url().replace(/apikey=[^&]+/, 'apikey=…'), status: res && res.status(), keyInUrl: r.url().includes(KEY) }); } });
    p.on('requestfailed', r => { if (/twelvedata/.test(r.url())) reqs.push({ url: r.url(), failed: r.failure() && r.failure().errorText }); });
    await p.route(/googletag|clarity|googlesyndication|coinbase/, r => r.abort());
    await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
    await p.click('#tab-data'); await p.fill('#td-key', KEY); await p.click('#tis-tabpanel button:has-text("Save key")'); await p.waitForTimeout(500);
    await p.click('#tis-tabpanel button:has-text("Check key")'); await p.waitForFunction(() => /✓|✕/.test(document.getElementById('td-key-status').textContent), null, { timeout: 30000 });
    const st = await p.textContent('#td-key-status'); ok(sym + ': key accepted from the browser', /✓/.test(st), st) || fail++;
    await p.selectOption('#tis-source', 'twelvedata'); await p.fill('#tis-symbol', sym); await p.click('#tis-add button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl') || /error|refused|could not|need/i.test(document.getElementById('tis-state').textContent), null, { timeout: 90000 });
    ok(sym + ': workspace loads live stock data', !!(await p.$('#tis-inspector-body .tis-lbl')), (await p.textContent('#tis-state')).slice(0, 160)) || fail++;
    ok(sym + ': all Twelve Data requests succeeded and none carried the key in the URL', reqs.length > 0 && reqs.every(r => r.status === 200 && !r.keyInUrl), JSON.stringify(reqs).slice(0, 400)) || fail++;
    ok(sym + ': no page errors', errs.length === 0, errs.join(' | ')) || fail++;
    // Source parity: last CLOSED daily bar (a bar dated today may still be forming).
    const today = new Date().toISOString().slice(0, 10), last = direct.values.filter(v => v.datetime < today).pop();
    await p.click('#tis-tf button[data-tf="1d"]'); await p.focus('#tis-canvas'); await p.keyboard.press('End');
    let ro = await p.textContent('#tis-readout');
    for (let k = 0; k < 4 && ro.indexOf(last.datetime) < 0; k++) { await p.keyboard.press('ArrowLeft'); ro = await p.textContent('#tis-readout'); }
    const m = ro.match(/O ([\d,.]+) H ([\d,.]+) L ([\d,.]+) C ([\d,.]+)/);
    const same = m && ro.indexOf(last.datetime) >= 0 && [num(m[1]) - +last.open, num(m[2]) - +last.high, num(m[3]) - +last.low, num(m[4]) - +last.close].every(d => Math.abs(d) <= 0.01);
    ok(sym + ': chart readout of the last closed daily bar (' + last.datetime + ') equals Twelve Data (O ' + last.open + ' H ' + last.high + ' L ' + last.low + ' C ' + last.close + ')', !!same, ro.slice(0, 140)) || fail++;
    await p.click('#tab-data'); await p.waitForTimeout(300);
    const d = (await p.textContent('#tis-tabpanel')).replace(/\s+/g, ' ');
    log.push('  ' + sym + ': ' + (d.match(/Session \/ calendar.{0,110}/) || [''])[0] + ' · ' + (d.match(/Measured round trip[^A-Z]*/) || [''])[0]);
    await p.screenshot({ path: path.join(OUT, 'live-twelvedata-' + sym.replace(/[^A-Z0-9]/gi, '_') + '.png') });
    const exported = await p.evaluate(async () => JSON.stringify(await window.TIS.store.exportAll({})));
    ok(sym + ': export contains no API key', !exported.includes(KEY === 'demo' ? '"demo"' : KEY)) || fail++;
    await ctx.close();
  }
  await b.close();
  log.push('Finished ' + new Date().toISOString() + ': ' + (fail ? fail + ' check(s) failed or blocked' : 'all checks passed'));
  fs.writeFileSync(path.join(OUT, 'live-twelvedata.log'), log.join('\n') + '\n'); console.log(log.join('\n')); process.exit(fail ? 1 : 0);
})();
