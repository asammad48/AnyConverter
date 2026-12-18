#!/usr/bin/env node
/* Phase 01 independent QA, correction cycle 2: browser scenarios (Chromium; BROWSER=firefox|webkit where installed).
 * Needs a static server on BASE_URL (default http://127.0.0.1:8765).
 * Provider responses are SIMULATED on purpose (deterministic candles; one candle revised on demand) to create exact conditions.
 * They are behaviour tests, never evidence of live integration (see tests/trading/live_coinbase_check.js for that).
 * ADV_LOG=<file> writes a PASS/FAIL log; EVIDENCE_DIR overrides the screenshot folder. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const FIX = path.join(__dirname, 'fixtures');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tis-qa2-'));
const OUT = process.env.EVIDENCE_DIR || path.join(__dirname, '..', '..', 'docs', 'trading', 'phase-01', 'independent-qa', 'correction-cycle-02', 'evidence', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
let pass = 0, fail = 0; const results = [];
async function t(id, name, fn) {
  try { await fn(); pass++; results.push('PASS ' + id + ' ' + name); console.log('  ✓ ' + id + ' ' + name); }
  catch (e) { fail++; const m = String(e && e.message || e).split('\n')[0]; results.push('FAIL ' + id + ' ' + name + ' :: ' + m); console.log('  ✗ ' + id + ' ' + name + '\n      ' + m); }
}
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
// Deterministic candles: the values of a candle depend only on its open time (so a reload returns identical history),
// except the one candle listed in `revise` ({tsSeconds: newClose}).
function px(t) { return 100 + 5 * Math.sin(t / 25200) + 2 * Math.cos(t / 9000); }
function candles(g, startMs, endMs, revise) {
  const rows = []; const nowS = Math.floor(Date.now() / 1000);
  for (let t = Math.floor(endMs / 1000 / g) * g; t >= Math.ceil(startMs / 1000 / g) * g && rows.length < 300; t -= g) {
    if (t > nowS) continue;
    const o = px(t - g), c = revise && revise[t] !== undefined ? revise[t] : px(t);
    rows.push([t, Math.min(o, c) * 0.999, Math.max(o, c) * 1.001, o, c, 10]);
  }
  return rows;
}
let browser, revise = {};
async function newCtx(viewport) { return browser.newContext({ viewport: viewport || { width: 1440, height: 1000 }, acceptDownloads: true }); }
async function open(ctx) {
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|clarity\.ms|googlesyndication/, r => r.abort());
  await p.route(/api\.exchange\.coinbase\.com/, r => {
    const u = new URL(r.request().url()), g = +u.searchParams.get('granularity');
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(candles(g, Date.parse(u.searchParams.get('start')), Date.parse(u.searchParams.get('end')), revise)) });
  });
  await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
  return { p, errors };
}
async function loadBtc(p) { await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 }); }
async function importCsv(p, file, symbol, extra) {
  await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', file); await p.fill('#csv-symbol', symbol); await p.fill('#csv-ccy', 'USD');
  if (extra) await extra(p);
  await p.click('#csv-form button[type=submit]');
  await p.waitForFunction(() => /Imported \d+ bars|Nothing was imported/.test(document.getElementById('tis-notice-area').textContent + (document.getElementById('csv-errors') || {}).textContent), null, { timeout: 30000 });
}
async function dataTab(p) { await p.click('#tab-data'); await p.waitForTimeout(400); return p.textContent('#tis-tabpanel'); }

(async () => {
  browser = await pw[process.env.BROWSER || 'chromium'].launch();
  require('./lib_enable_live.js')(browser); // the public site keeps live data off; tests switch it on in their own browser
  const H = 3600, nowH = Math.floor(Date.now() / 1000 / H) * H, target = nowH - 5 * H; // a closed 1h candle five hours ago
  const targetIso = new Date(target * 1000).toISOString().slice(0, 16).replace('T', ' ');

  await t('QA2-01/02/04', 'refresh keeps first observations; a revised candle gets a persistent version history that survives reload, export/restore and is removed by erase', async () => {
    revise = {};
    const ctx = await newCtx(); let { p } = await open(ctx);
    await loadBtc(p);
    const firstSeen = (await dataTab(p)).match(/Newest closed 1h candle observed\s*first ([0-9-]+ [0-9:]+) UTC/);
    ok(firstSeen, 'first observation shown');
    // Reload; the provider now returns a revised close for the candle five hours ago.
    revise = { [target]: px(target) * 1.05 };
    await p.close(); ({ p } = await open(ctx)); await loadBtc(p);
    ok(/revised 1 closed candle/.test(await p.textContent('#tis-notice-area')), 'revision detected against the stored history: ' + (await p.textContent('#tis-notice-area')));
    let d = await dataTab(p);
    ok(new RegExp('Candle version history[\\s\\S]*1h\\s*' + targetIso + '\\s*v2').test(d), 'version v2 listed for ' + targetIso);
    const shown = await p.evaluate(v => [window.TIS.chart.fmt(v[0]), window.TIS.chart.fmt(v[1])], [px(target), px(target) * 1.05]);
    ok(d.indexOf(shown[0]) >= 0 && d.indexOf(shown[1]) >= 0, 'previous and revised close shown (' + shown.join(' → ') + ')');
    // Reload again with the same (revised) values: history persists, no new version.
    await p.close(); ({ p } = await open(ctx)); await loadBtc(p);
    d = await dataTab(p);
    ok(/Provider revisions of closed candles\s*1 /.test(d), 'exactly one revision after a second reload (persisted, not duplicated): ' + (d.match(/Provider revisions[^(]*/) || [''])[0]);
    // Export with market-data history, erase, check gone, restore, check back.
    await p.check('#tis-export-cache');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#tis-tabpanel button:has-text("Export (JSON)")')]);
    const exp = path.join(TMP, 'backup-cache.json'); fs.copyFileSync(await dl.path(), exp);
    const j = JSON.parse(fs.readFileSync(exp, 'utf8'));
    const revised = j.cache.flatMap(r => r.value.bars).filter(b => b.versions && b.versions.length === 2);
    ok(revised.length === 1 && Math.abs(revised[0].versions[1].close - px(target) * 1.05) < 1e-9, 'export holds the version history with exact values');
    p.once('dialog', x => x.accept()); await p.click('#tis-tabpanel button:has-text("Erase all local data")'); await p.waitForTimeout(500);
    await p.close(); ({ p } = await open(ctx)); await loadBtc(p);
    ok(/Provider revisions of closed candles\s*0 /.test(await dataTab(p)), 'erase removed the version history');
    await p.setInputFiles('#tis-import-json', exp); await p.waitForFunction(() => /Restored \d+ records/.test(document.getElementById('tis-notice-area').textContent));
    await p.close(); ({ p } = await open(ctx)); await loadBtc(p);
    d = await dataTab(p);
    ok(new RegExp('1h\\s*' + targetIso + '\\s*v2').test(d), 'restore brought the version history back');
    await p.screenshot({ path: path.join(OUT, 'QA2-02-version-history.png'), fullPage: false });
    await ctx.close(); revise = {};
  });
  await t('QA2-03', 'the time machine resolves the revised candle to the vintage known at the as-of moment', async () => {
    // Uses the engine on the page directly: the stored revised history from a fresh load, resolved at two moments.
    revise = {};
    const ctx = await newCtx(); let { p } = await open(ctx); await loadBtc(p);
    revise = { [target]: px(target) * 1.05 }; await p.close(); ({ p } = await open(ctx)); await loadBtc(p);
    const r = await p.evaluate(async (ts) => {
      const rows = await window.TIS.store.all('cache'), bars = rows.filter(x => /\|1h\|/.test(x.key))[0].value.bars, b = bars.filter(x => Date.parse(x.openTimeUtc) === ts * 1000)[0];
      const t2 = Date.parse(b.versions[1].firstObservedAtUtc);
      return { before: window.TIS.bars.resolveAsOf(b, t2 - 1, 'strict').close, after: window.TIS.bars.resolveAsOf(b, t2 + 1, 'strict').close, v1: b.versions[0].close, v2: b.versions[1].close };
    }, target);
    ok(r.before === r.v1 && r.after === r.v2 && r.v1 !== r.v2, JSON.stringify(r));
    await ctx.close(); revise = {};
  });
  await t('QA2-05', 'the time machine makes no verification claim when nothing could be established', async () => {
    const ctx = await newCtx(); const { p } = await open(ctx);
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-time'); await p.waitForTimeout(400);
    const tm = await p.textContent('#tm-out');
    ok(/Nothing to verify/.test(tm) && !/✓/.test(tm), 'no ✓ claim with zero usable evidence: ' + tm.slice(0, 160));
    ok(await p.$eval('#tm-out button:has-text("Save snapshot of this moment")', b => b.disabled), 'save disabled');
    await ctx.close();
  });
  await t('QA2-06', 'backtest: strict mode makes no decision on data of unknown availability; assumption mode lists every assumed bar and trades exactly as the engine', async () => {
    const ctx = await newCtx(); const { p } = await open(ctx);
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    await p.click('#tab-backtest');
    for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100']]) await p.fill('#' + id, v);
    await p.selectOption('#b-mode', 'strict'); await p.click('#tis-tabpanel button:has-text("Run replay")');
    await p.waitForSelector('#b-out .tis-kv', { timeout: 20000 });
    let out = await p.textContent('#b-out');
    ok(/No decision could be made/.test(out) && /Decisions evaluated\s*0/.test(out) && /Trades\s*0/.test(out), 'strict: no decisions, no trades');
    await p.selectOption('#b-mode', 'assumed'); await p.click('#tis-tabpanel button:has-text("Run replay")');
    await p.waitForFunction(() => /Bars with assumed availability\s*\d/.test(document.getElementById('b-out').textContent), null, { timeout: 20000 });
    out = await p.textContent('#b-out');
    // Same computation in Node from the same file: trade count and assumed bars must match exactly.
    const B = require(path.join(base, 'core', 'bars.js')), T = require(path.join(base, 'core', 'backtest.js'));
    const parsed = B.parseCsv(fs.readFileSync(path.join(FIX, 'synthetic_test_1h.csv'), 'utf8'), { instrumentId: 'TESTCSV', venue: 'x', timeframe: '1h', currency: 'USD', adjustment: 'not-applicable', sourceId: 'csv', timeZone: 'UTC' });
    const rules = { schemaVersion: '1.0', side: 'long', initialCapital: 10000, entry: { all: [{ left: { ind: 'ema', n: 9 }, op: 'crossesAbove', right: { ind: 'ema', n: 21 } }] }, exit: { any: [{ left: { ind: 'ema', n: 9 }, op: 'crossesBelow', right: { ind: 'ema', n: 21 } }] }, stop: null, execution: { fill: 'next-open', feeBps: 10, slippageBps: 5 }, sizing: { type: 'fraction', pct: 100 } };
    const ref = T.run(parsed.bars, rules, { mode: 'assumed', calendar: '24x7', seed: 42 });
    ok(new RegExp('Bars with assumed availability\\s*' + ref.availability.assumedBars + ' ').test(out), 'assumed bars = ' + ref.availability.assumedBars);
    ok(new RegExp('Trades\\s*' + ref.stats.trades + '(?!\\d)').test(out), 'trades = ' + ref.stats.trades + ' (engine) : ' + (out.match(/Trades\s*\d+/) || [''])[0]);
    ok(new RegExp('Net return \\(after costs\\)\\s*' + (ref.stats.netReturnPct >= 0 ? '\\+' : '-') + Math.abs(ref.stats.netReturnPct).toFixed(2).replace('.', '\\.') + '%').test(out), 'net return = ' + ref.stats.netReturnPct.toFixed(2));
    await p.screenshot({ path: path.join(OUT, 'QA2-06-backtest-modes.png') });
    await ctx.close();
  });
  await t('QA2-20', 'a snapshot that fails the evidence contract is neither saved nor exported', async () => {
    const ctx = await newCtx(); const { p } = await open(ctx); await loadBtc(p);
    await p.click('#tis-snapshot'); await p.waitForFunction(() => /Snapshot saved/.test(document.getElementById('tis-notice-area').textContent), null, { timeout: 15000 });
    // Tamper with the stored packet (score changed, hash recomputed so only the contract checks can catch it).
    await p.evaluate(async () => {
      const C = window.TIS.contracts, rows = await window.TIS.store.all('snapshots'), s = JSON.parse(JSON.stringify(rows[0].value.snapshot));
      s.evidence[0].quality = 'excellent'; delete s.contentHash; delete s.id; s.contentHash = C.sha256Hex(C.canonicalJson(s)); s.id = 'pkt_' + s.contentHash.slice(0, 16);
      await window.TIS.store.put('snapshots', s.id, { snapshot: s, evidence: [] });
    });
    await dataTab(p);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#tis-tabpanel button:has-text("Export (JSON)")')]);
    const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    ok(j.snapshots.length === 1 && j.snapshots.every(r => window_ok(r)), 'only the valid packet exported (' + j.snapshots.length + ')');
    ok(/1 snapshot\(s\) were not exported/.test(await p.textContent('#tis-notice-area')), 'refusal reported');
    await ctx.close();
    function window_ok(r) { const C = require(path.join(base, 'core', 'contracts.js')); return C.validateEvidencePacket(r.value.snapshot).ok; }
  });
  await t('QA2-21', 'a legacy 1.0 snapshot is listed as legacy and migrated explicitly into a valid packet with recorded assumptions', async () => {
    const ctx = await newCtx(); const { p } = await open(ctx);
    await p.evaluate(async () => {
      const C = window.TIS.contracts, snap = C.buildAnalysisSnapshot({ instrumentId: 'BTC-USD', asOfUtc: '2026-06-01T12:00:00Z', horizons: ['1h'], evidence: [{ id: 'a', availableAtUtc: '2026-06-01T11:00:00Z' }], indicatorConfig: { x: 1 }, deterministicScores: { '1h': { regime: 'range', score: 0.1 } }, conflicts: [], gaps: [] });
      await window.TIS.store.put('snapshots', snap.id, { snapshot: snap, evidence: [{ id: 'a', type: 'indicator', sourceId: 's', availableAtUtc: '2026-06-01T11:00:00Z', observedAtUtc: '2026-06-01T12:00:00Z', value: 1, quality: 'ok', methodologyVersion: '1' }] });
    });
    let d = await dataTab(p);
    ok(/legacy schema 1\.0/.test(d) && await p.$('#tis-migrate'), 'legacy snapshot listed with a migrate action');
    await p.click('#tis-migrate'); await p.waitForFunction(() => /Migrated 1 legacy/.test(document.getElementById('tis-notice-area').textContent));
    d = await dataTab(p);
    ok(/assumed mode · migrated from 1\.0\s*✓/.test(d), 'migrated packet listed and verified: ' + (d.match(/Saved snapshots[\s\S]{0,200}/) || [''])[0]);
    const pk = await p.evaluate(async () => (await window.TIS.store.all('snapshots'))[0].value.snapshot);
    ok(pk.schemaVersion === '1.2' && pk.evidence[0].assumedAvailableAtUtc === '2026-06-01T11:00:00Z' && pk.provenance.assumptions.length === 1, 'packet content');
    await ctx.close();
  });
  await t('QA2-22', 'journal autopsy of a reversed position shows the quantities and prices allocated to that trade', async () => {
    const ctx = await newCtx(); const { p } = await open(ctx);
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    const f = path.join(TMP, 'rev.csv'); fs.writeFileSync(f, 'time,symbol,side,qty,price,fee,id,currency\n2026-06-20T10:00:00Z,TESTCSV,buy,5,100,1,r1,USD\n2026-06-21T10:00:00Z,TESTCSV,sell,15,110,3,r2,USD\n2026-06-22T10:00:00Z,TESTCSV,buy,10,105,2,r3,USD\n');
    await p.click('#tab-journal'); await p.setInputFiles('#j-file', f); await p.waitForTimeout(500);
    const btns = await p.$$('#tis-tabpanel button:has-text("Autopsy")'); ok(btns.length === 2, 'two trades');
    const shortRow = await p.$('#tis-tabpanel tr:has-text("short") button:has-text("Autopsy")'); ok(shortRow, 'short trade row');
    await shortRow.click(); await p.waitForTimeout(300);
    const au = await p.textContent('#j-autopsy');
    ok(/Quantity entered \/ exited\s*10\.000000 \/ 10\.000000/.test(au), 'short trade quantities 10 / 10: ' + (au.match(/Quantity[^A]*/) || [''])[0]);
    ok(/Average entry \/ exit\s*110\.0000 \/ 105\.0000/.test(au), 'allocated prices');
    ok(/entry r2: 10\.000000 @ 110\.0000, fee 2\.00/.test(au), 'reversal fill allocation with its fee share');
    await ctx.close();
  });
  await t('QA2-24', 'journal FX rates are validated by the shared validator and labelled user-declared', async () => {
    const ctx = await newCtx(); const { p } = await open(ctx);
    await importCsv(p, path.join(FIX, 'synthetic_test_1h.csv'), 'TESTCSV');
    const f = path.join(TMP, 'eur.csv'); fs.writeFileSync(f, 'time,symbol,side,qty,price,fee,id,currency\n2026-06-20T10:00:00Z,TESTCSV,buy,1,100,0,u1,USD\n2026-06-20T11:00:00Z,OTHER,buy,1,50,0,e1,EUR\n');
    await p.click('#tab-journal'); await p.setInputFiles('#j-file', f); await p.waitForTimeout(500);
    await p.fill('#j-fx-EUR', '1.1'); await p.fill('#j-fxsrc-EUR', 'ECB reference rate'); await p.fill('#j-fxat-EUR', '2099-01-01T10:00');
    await p.click('#tis-tabpanel button:has-text("Save rate")');
    ok(/Rate not saved: .*future/.test(await p.textContent('#tis-notice-area')), 'future-dated rate refused');
    await p.fill('#j-fxat-EUR', '2026-06-01T14:00'); await p.click('#tis-tabpanel button:has-text("Save rate")'); await p.waitForTimeout(300);
    const tx = await p.textContent('#tis-tabpanel');
    ok(/Rate verification\s*1 user-declared/.test(tx), 'consolidation states the rate is user-declared');
    await ctx.close();
  });
  await t('A2-01', 'a fresh profile with a rate-limited provider shows the error state (missing cache keys are not mistaken for cached data)', async () => {
    const ctx = await newCtx(); const p = await ctx.newPage();
    await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
    await p.route(/api\.exchange\.coinbase\.com/, r => r.fulfill({ status: 429, body: '{}', headers: { 'access-control-allow-origin': '*' } }));
    await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
    await p.click('#tis-watch-list button:has-text("ETH-USD")');
    await p.waitForSelector('#tis-state .tis-empty[role=alert]', { timeout: 30000 });
    ok(/rate limit/.test(await p.textContent('#tis-state')) && !/not available for this source/.test(await p.textContent('#tis-state')), await p.textContent('#tis-state'));
    await ctx.close();
  });

  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (process.env.ADV_LOG) fs.writeFileSync(process.env.ADV_LOG, results.join('\n') + '\n' + pass + ' passed, ' + fail + ' failed\n');
  process.exit(fail ? 1 : 0);
})();
