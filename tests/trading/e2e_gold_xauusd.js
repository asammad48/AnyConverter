#!/usr/bin/env node
/* XAU/USD (gold spot, quoted in USD per troy ounce) historical research workflow from a user-owned CSV file.
 * The dataset is GENERATED here and labelled synthetic (no licensed gold data is used or fetched). Expected values are computed in this
 * file directly from the generated rows, independently of Trading Studio's engine. Needs a static server on BASE_URL. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tis-gold-'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
// Synthetic OTC-style hours: Sunday 23:00 UTC to Friday 21:00 UTC, no 22:00 UTC hour (daily break). One hour deliberately missing.
function generate() {
  const rows = []; let p = 2350, s = 7;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let t = Date.UTC(2026, 5, 7, 23); t < Date.UTC(2026, 5, 20); t += 36e5) {
    const d = new Date(t), wd = d.getUTCDay(), h = d.getUTCHours();
    if (wd === 6 || (wd === 0 && h < 23) || (wd === 5 && h >= 22) || h === 22) continue;
    if (t === Date.UTC(2026, 5, 10, 14)) continue; // a missing bar inside the session
    const o = p, c = +(o * (1 + (rnd() - 0.5) * 0.004)).toFixed(2);
    rows.push({ t, o: +o.toFixed(2), h: +(Math.max(o, c) + 1.1).toFixed(2), l: +(Math.min(o, c) - 1.3).toFixed(2), c }); p = c;
  }
  return rows;
}
const rows = generate();
const csvText = 'time,open,high,low,close\n' + rows.map(r => new Date(r.t).toISOString().replace('.000Z', 'Z') + ',' + r.o + ',' + r.h + ',' + r.l + ',' + r.c).join('\n') + '\n';
const file = path.join(TMP, 'xauusd_synthetic_1h.csv'); fs.writeFileSync(file, csvText);
// Independent daily OHLC over UTC days (used only when the user explicitly chooses the 24/7 UTC-day convention).
function utcDaily(day) { const g = rows.filter(r => new Date(r.t).toISOString().slice(0, 10) === day); return { o: g[0].o, h: Math.max(...g.map(r => r.h)), l: Math.min(...g.map(r => r.l)), c: g[g.length - 1].c, n: g.length }; }

(async () => {
  const b = await pw[process.env.BROWSER || 'chromium'].launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true }), p = await ctx.newPage(), net = [], errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (!/localhost|127\.0\.0\.1/.test(r.url())) net.push(r.url()); });
  await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
  await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list li');
  const importAs = async (cal, keep) => {
    // Clear the previous import's notice first, so the wait below cannot be satisfied by stale text.
    await p.evaluate(() => { document.getElementById('tis-notice-area').textContent = ''; });
    await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', file);
    await p.fill('#csv-symbol', 'XAU/USD'); await p.fill('#csv-venue', 'Synthetic OTC test data (not market data)'); await p.fill('#csv-ccy', 'USD');
    await p.selectOption('#csv-tf', '1h'); await p.selectOption('#csv-cal', cal); await p.selectOption('#csv-ac', 'metal-spot'); await p.selectOption('#csv-basis', 'mid');
    if (keep) await p.check('#csv-keep');
    await p.click('#csv-form button[type=submit]');
    await p.waitForFunction(() => /Imported \d+ bars|Nothing was imported/.test(document.getElementById('tis-notice-area').textContent + document.getElementById('csv-errors').textContent), null, { timeout: 20000 });
    return p.textContent('#tis-notice-area');
  };
  await t('import as XAU/USD spot with unverified sessions: every row kept, identity, quote currency, basis and calendar stated', async () => {
    const note = await importAs('provider', true);
    ok(new RegExp('Imported ' + rows.length + ' bars').test(note), note);
    ok(!/gap/.test(note), 'no missing-bar claim without a verified calendar');
    await p.click('#tab-data'); await p.waitForTimeout(300);
    const d = (await p.textContent('#tis-tabpanel')).replace(/\s+/g, ' ');
    ok(/Instrument\s*XAU\/USD · precious metal spot \(not a futures contract\) · quoted in USD/.test(d), 'identity: ' + (d.match(/Instrument.{0,90}/) || [''])[0]);
    ok(/Price basis\s*mid prices/.test(d), 'basis'); ok(/sessions as in the file \(calendar not verified/.test(d), 'calendar status');
    ok(/Coverage of 1h bars\s*n\/a/.test(d), 'coverage not claimed');
  });
  await t('first and last bar, and a known bar, equal the file exactly (UTC)', async () => {
    const stored = await p.evaluate(async () => (await window.TIS.store.get('datasets', 'csv|XAU/USD')) || (await window.TIS.store.all('datasets'))[0].value);
    const bars = stored.bars;
    ok(bars.length === rows.length, bars.length + ' vs ' + rows.length);
    const pick = i => [bars[i].openTimeUtc, bars[i].open, bars[i].high, bars[i].low, bars[i].close, bars[i].currency, bars[i].instrumentId];
    const want = i => [new Date(rows[i].t).toISOString(), rows[i].o, rows[i].h, rows[i].l, rows[i].c, 'USD', 'XAU/USD'];
    [0, 50, rows.length - 1].forEach(i => ok(JSON.stringify(pick(i)) === JSON.stringify(want(i)), JSON.stringify(pick(i)) + ' vs ' + JSON.stringify(want(i))));
    ok(bars.every(b => b.availableAtUtc === null && b.firstObservedAtUtc), 'publication time unknown; import time recorded');
  });
  await t('without a verified calendar, 4h, 1d and 1w are not derived (no UTC-midnight "trading day" is invented)', async () => {
    for (const tf of ['4h', '1d', '1w']) ok(await p.$eval('#tis-tf button[data-tf="' + tf + '"]', el => el.disabled), tf + ' must be unavailable');
  });
  await t('explicit 24/7 UTC convention: daily bars equal an independent UTC-day aggregation, and the weekend shows as missing hours', async () => {
    const note = await importAs('24x7', false);
    ok(/gap\(s\) kept as missing bars/.test(note), 'gaps reported under the 24/7 convention: ' + note);
    const day = '2026-06-11', exp = utcDaily(day);
    await p.click('#tis-tf button[data-tf="1d"]'); await p.focus('#tis-canvas'); await p.keyboard.press('End');
    let ro = await p.textContent('#tis-readout');
    for (let k = 0; k < 15 && ro.indexOf(day + ' 00:00') < 0; k++) { await p.keyboard.press('ArrowLeft'); ro = await p.textContent('#tis-readout'); }
    const m = ro.match(/O ([\d,.]+) H ([\d,.]+) L ([\d,.]+) C ([\d,.]+)/), n = s => Number(s.replace(/,/g, ''));
    ok(m && Math.abs(n(m[1]) - exp.o) < 0.005 && Math.abs(n(m[2]) - exp.h) < 0.005 && Math.abs(n(m[3]) - exp.l) < 0.005 && Math.abs(n(m[4]) - exp.c) < 0.005, ro.slice(0, 120) + ' vs ' + JSON.stringify(exp));
    ok(exp.n === 23, 'independent check: 23 of 24 UTC hours exist that day (22:00 UTC break)');
  });
  await t('export with the imported file, erase, restore: XAU/USD reopens with identical bars', async () => {
    // The 24/7 import (not kept) replaced the session copy; re-import kept with the provider calendar first.
    await importAs('provider', true);
    const before = await p.evaluate(async () => JSON.stringify((await window.TIS.store.all('datasets')).map(r => r.value.bars)));
    await p.click('#tab-data'); await p.waitForTimeout(300); await p.check('#tis-export-datasets');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#tis-tabpanel button:has-text("Export (JSON)")')]);
    const exp = path.join(TMP, 'gold-export.json'); fs.copyFileSync(await dl.path(), exp);
    p.once('dialog', x => x.accept()); await p.click('#tis-tabpanel button:has-text("Erase all local data")'); await p.waitForTimeout(500);
    ok((await p.evaluate(async () => (await window.TIS.store.all('datasets')).length)) === 0, 'erased');
    await p.setInputFiles('#tis-import-json', exp); await p.waitForFunction(() => /Restored \d+ records/.test(document.getElementById('tis-notice-area').textContent));
    const after = await p.evaluate(async () => JSON.stringify((await window.TIS.store.all('datasets')).map(r => r.value.bars)));
    ok(after === before, 'bars identical after export and reimport');
    await p.click('#tis-watch-list button:has-text("XAU/USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
    ok(/Imported file/.test(await p.textContent('#tis-fresh')), 'reopened from the device');
  });
  await t('no live gold data and no substitution: no external request, id stays XAU/USD, type stays metal spot', async () => {
    ok(net.filter(u => !/fonts\.|googletag|clarity|googlesyndication/.test(u)).length === 0, 'external requests: ' + net.join(', '));
    const wl = await p.evaluate(async () => (await window.TIS.store.get('watchlists', 'default')).filter(w => w.source === 'csv'));
    ok(wl.length === 1 && wl[0].id === 'XAU/USD' && wl[0].assetClass === 'metal-spot', JSON.stringify(wl));
    ok(errs.length === 0, errs.join(' | '));
  });
  await p.screenshot({ path: path.join(process.env.EVIDENCE_DIR || TMP, 'gold-xauusd-data-tab.png') }).catch(() => {});
  await b.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
