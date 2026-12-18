#!/usr/bin/env node
/* LIVE browser check (real network, Chromium): the Trading Studio page loads real Binance spot candles and the real live stream,
 * so browser CORS and WebSocket access are exercised for real. Binance is switched ON inside this test browser only.
 * The page origin is the local test server; the production origin cannot be served from here. Binance answers
 * Access-Control-Allow-Origin: * (checked in this run with Origin: https://anyconverter.io), so the result does not depend on origin.
 * Run with a static server on BASE_URL (default http://127.0.0.1:8765). */
'use strict';
const pw = require('playwright'), path = require('path'), live = require('./lib_enable_live.js');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
let pass = 0, fail = 0;
async function t(name, fn) { try { const i = await fn(); pass++; console.log('  ✓ ' + name + (i ? ' — ' + i : '')); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
(async () => {
  console.log('Live browser check started ' + new Date().toISOString() + ' (UTC)');
  await t('Binance answers CORS for the production origin (Access-Control-Allow-Origin)', async () => {
    const r = await fetch('https://data-api.binance.vision/api/v3/ping', { headers: { Origin: 'https://anyconverter.io' } });
    const acao = r.headers.get('access-control-allow-origin'); ok(r.ok && (acao === '*' || acao === 'https://anyconverter.io'), 'ACAO ' + acao);
    return 'HTTP ' + r.status + ', Access-Control-Allow-Origin: ' + acao;
  });
  const b = await pw.chromium.launch(), ctx = await b.newContext({ viewport: { width: 1366, height: 900 } }); await live.routeBinance(ctx);
  const p = await ctx.newPage(), errs = [], cors = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (/CORS|Access-Control/i.test(m.text())) cors.push(m.text()); });
  await ctx.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
  await t('real BTCUSDT candles load in the page (browser fetch with CORS), 24h statistics shown', async () => {
    await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
    await p.click('#tis-watch-list button:has-text("BTCUSDT")');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 60000 });
    const q = await p.textContent('#tis-quote'); ok(/BTC\/USDT/.test(q) && /Binance/.test(q), q.slice(0, 160));
    await p.waitForSelector('#tis-bn24', { timeout: 15000 });
    ok(!cors.length, cors.join(' | '));
    return (await p.textContent('#tis-bn24')).slice(0, 120);
  });
  await t('real live stream connects from the browser and updates the forming candle', async () => {
    await p.waitForFunction(() => /● Live stream/.test(document.getElementById('tis-fresh').textContent), null, { timeout: 30000 });
    return (await p.textContent('#tis-fresh')).replace(/\s+/g, ' ').slice(0, 140);
  });
  await t('real 1M and 8h horizons render (aggregated from real daily and 4h candles)', async () => {
    for (const tf of ['1M', '8h']) { await p.click('#tis-tf button[data-tf="' + tf + '"]'); ok(!(await p.getAttribute('#tis-tf button[data-tf="' + tf + '"]', 'disabled')), tf); }
    await p.focus('#tis-canvas'); await p.keyboard.press('End'); return 'last 8h bar: ' + (await p.textContent('#tis-readout')).slice(0, 90);
  });
  await t('no page errors', async () => { ok(!errs.length, errs.join(' | ')); });
  await p.screenshot({ path: path.join(__dirname, '..', '..', 'docs', 'trading', 'phase-01', 'final', 'binance', 'evidence', 'live-binance-browser.png') }).catch(() => {});
  await b.close(); console.log('\nRun finished ' + new Date().toISOString() + ' (UTC): ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
