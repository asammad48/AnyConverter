/* Phase 01 independent QA: LIVE Coinbase Exchange verification in a real browser (no mocks).
 * Needs network access to api.exchange.coinbase.com and a static server on BASE_URL (default http://127.0.0.1:8765).
 * For each product: loads the workspace, records every provider request (URL, status, timing), reads the freshness chip and the
 * Data tab, then fetches the same candles directly and checks that the chart readout of the last CLOSED 1h candle matches the
 * exchange's own values (chart source parity). Writes a log and screenshots to the independent-qa evidence folder.
 * If the host is unreachable it reports BLOCKED_EXTERNAL and exits non-zero; it never substitutes mock data.
 * Behind an HTTPS proxy run Node with NODE_USE_ENV_PROXY=1 (Node >= 22.21); the browser is given HTTPS_PROXY explicitly. */
const pw = require('playwright'), fs = require('fs'), path = require('path');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const OUT = process.env.EVIDENCE_DIR || path.join(__dirname, '..', '..', 'docs', 'trading', 'phase-01', 'independent-qa', 'evidence', 'live');
fs.mkdirSync(OUT, { recursive: true });
const API = 'https://api.exchange.coinbase.com';
const log = [], ok = (name, cond, detail) => { log.push((cond ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : '')); return cond; };
const num = s => Number(String(s).replace(/,/g, ''));

(async () => {
  const started = new Date().toISOString();
  log.push('Run started ' + started + ' (UTC), browser chromium, base ' + BASE);
  // Direct reachability check (Node, no browser) so a blocked network is reported as such.
  let direct;
  try {
    const r = await fetch(API + '/products/BTC-USD/candles?granularity=3600', { headers: { 'User-Agent': 'phase01-qa-check' } });
    direct = { status: r.status, body: r.ok ? await r.json() : null };
  } catch (e) { direct = { error: String(e && e.message || e) }; }
  if (!direct.body) {
    log.push('BLOCKED_EXTERNAL api.exchange.coinbase.com not reachable from this environment: ' + JSON.stringify(direct));
    fs.writeFileSync(path.join(OUT, 'live-coinbase.log'), log.join('\n') + '\n');
    console.log(log.join('\n')); process.exit(2);
  }
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const b = await pw.chromium.launch(proxy ? { proxy: { server: proxy, bypass: 'localhost,127.0.0.1' } } : {});
  require('./lib_enable_live.js')(b); // the public site keeps live data off; tests switch it on in their own browser
  let fail = 0;
  for (const [product, page] of [['BTC-USD', '/trading-studio/'], ['ETH-USD', '/trading-studio/'], ['BTC-USD', '/es/trading-studio/']]) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }), p = await ctx.newPage(), reqs = [], errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('requestfinished', async r => { if (/coinbase/.test(r.url())) { const res = await r.response(); const t = r.timing(); reqs.push({ url: r.url().replace(API, ''), status: res && res.status(), ms: Math.round(t.responseEnd) }); } });
    p.on('requestfailed', r => { if (/coinbase/.test(r.url())) reqs.push({ url: r.url().replace(API, ''), failed: r.failure() && r.failure().errorText }); });
    await p.route(/googletag|clarity|googlesyndication/, r => r.abort());
    const t0 = Date.now();
    await p.goto(BASE + page); await p.waitForSelector('#tis-watch-list button');
    await p.click('#tis-watch-list button:has-text("' + product + '")');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl') || /error|limit|blocked/i.test(document.getElementById('tis-state').textContent), null, { timeout: 60000 });
    const loadMs = Date.now() - t0, tag = product + (page.includes('/es/') ? ' (es)' : '');
    if (!ok(tag + ': workspace loads live data', !!(await p.$('#tis-inspector-body .tis-lbl')), (await p.textContent('#tis-state')).trim().slice(0, 160))) { fail++; await ctx.close(); continue; }
    const chip = (await p.textContent('#tis-fresh')).trim();
    ok(tag + ': freshness chip states what was measured (polled, candle age)', /Polled|consultado|hentet/i.test(chip) && !/≤1 min/.test(chip), chip) || fail++;
    ok(tag + ': every provider request succeeded', reqs.length > 0 && reqs.every(r => r.status === 200), JSON.stringify(reqs)) || fail++;
    ok(tag + ': no page errors', errors.length === 0, errors.join(' | ')) || fail++;
    // Chart source parity on both provider timeframes (4h and 1W are aggregated from these and covered by unit tests).
    for (const [tf, g] of [['1h', 3600], ['1d', 86400]]) {
      const candles = await (await fetch(API + '/products/' + product + '/candles?granularity=' + g, { headers: { 'User-Agent': 'phase01-qa-check' } })).json();
      const closed = candles.filter(c => (c[0] + g) * 1000 <= Date.now()).sort((a, b) => b[0] - a[0])[0];
      await p.click('#tis-tf button[data-tf="' + tf + '"]'); await p.focus('#tis-canvas'); await p.keyboard.press('End');
      let readout = await p.textContent('#tis-readout'), want = new Date(closed[0] * 1000).toISOString().slice(0, 16).replace('T', ' ');
      for (let k = 0; k < 3 && readout.indexOf(want) < 0; k++) { await p.keyboard.press('ArrowLeft'); readout = await p.textContent('#tis-readout'); }
      const m = readout.match(/O ([\d,.]+) H ([\d,.]+) L ([\d,.]+) C ([\d,.]+)/);
      const same = m && readout.indexOf(want) >= 0 && [num(m[1]) - closed[3], num(m[2]) - closed[2], num(m[3]) - closed[1], num(m[4]) - closed[4]].every(d => Math.abs(d) <= 0.01);
      ok(tag + ': chart readout of the last closed ' + tf + ' candle (' + want + ' UTC) matches the exchange (O ' + closed[3] + ' H ' + closed[2] + ' L ' + closed[1] + ' C ' + closed[4] + ')', !!same, readout.trim().slice(0, 140)) || fail++;
    }
    await p.click('#tab-data'); await p.waitForTimeout(300);
    const data = (await p.textContent('#tis-tabpanel')).replace(/\s+/g, ' ');
    const pick = re => (data.match(re) || [''])[0];
    log.push('  ' + tag + ' load ' + loadMs + ' ms · ' + pick(/Requested → received \(UTC\).{0,50}/) + ' · ' + pick(/Measured round trip[^A-Z]*/) + ' · ' + pick(/History budget.{0,140}/));
    ok(tag + ': Data tab states provider, measured round trip and history budget', /Coinbase/.test(data) && /round trip/i.test(data) && /budget|presupuesto/i.test(data)) || fail++;
    await p.screenshot({ path: path.join(OUT, 'live-' + product + (page.includes('/es/') ? '-es' : '') + '.png') });
    await ctx.close();
  }
  // History persistence on LIVE data: a reload keeps each candle's first observation; only its last observation moves.
  {
    const ctx = await b.newContext(), p = await ctx.newPage();
    await p.route(/googletag|clarity|googlesyndication/, r => r.abort());
    const readCache = () => p.evaluate(async () => { const rows = await window.TIS.store.all('cache'); const r = rows.filter(x => /\|BTC-USD\|1h\|/.test(x.key))[0]; return r ? r.value.bars.map(x => [x.openTimeUtc, x.firstObservedAtUtc, x.lastObservedAtUtc, (x.versions || []).length]) : null; });
    const load = async () => { await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button'); await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 60000 }); await p.waitForTimeout(1500); };
    await load(); const first = await readCache();
    await p.waitForTimeout(3000); await load(); const second = await readCache();
    const byOpen = {}; (second || []).forEach(x => { byOpen[x[0]] = x; });
    const closedOld = (first || []).filter(x => Date.parse(x[0]) < Date.now() - 3 * 36e5);
    const kept = closedOld.filter(x => byOpen[x[0]] && byOpen[x[0]][1] === x[1]).length, moved = closedOld.filter(x => byOpen[x[0]] && byOpen[x[0]][2] > x[2]).length;
    const revised = (second || []).filter(x => x[3] > 1);
    ok('live reload: first observation kept for every older closed candle (' + kept + ' of ' + closedOld.length + ')', closedOld.length > 0 && kept === closedOld.length) || fail++;
    ok('live reload: last observation moved forward (' + moved + ' of ' + closedOld.length + ')', moved === closedOld.length) || fail++;
    log.push('  live reload: ' + revised.length + ' candle(s) came back with different values and were stored as new versions' + (revised.length ? ': ' + revised.slice(0, 5).map(x => x[0]).join(', ') : ''));
    await ctx.close();
  }
  await b.close();
  log.push('Run finished ' + new Date().toISOString() + ' (UTC): ' + (fail ? fail + ' check(s) failed' : 'all checks passed'));
  fs.writeFileSync(path.join(OUT, 'live-coinbase.log'), log.join('\n') + '\n');
  console.log(log.join('\n')); process.exit(fail ? 1 : 0);
})();
