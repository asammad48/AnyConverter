#!/usr/bin/env node
/* Trading Studio page Content-Security-Policy (from _headers) with live data ON (owner decision 2026-12-18).
 * Cloudflare Pages applies the /trading-studio/* policy; a local static server does not, so this test reads the policy from
 * _headers and adds it to the page response exactly as written. Verifies, in EN / ES / DA:
 *  - the policy exists for all three routes; connect-src has no wildcard and allows exactly the two market-data APIs
 *    (api.exchange.coinbase.com, api.twelvedata.com) and no other data provider;
 *  - the shipped page has live data on (no test patch applied here);
 *  - under the policy the workspace runs with no violation: CSV import with worker analysis, and a live Coinbase load
 *    (responses MOCKED at the network layer, after the browser's policy check);
 *  - code run in the page cannot reach any other host (example.com, a different crypto API): the browser blocks it.
 * This SIMULATES the header locally; check the deployed response with curl -I after deployment. */
'use strict';
const fs = require('fs'), path = require('path'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
function policyFor(route) {
  const lines = fs.readFileSync(path.join(__dirname, '..', '..', '_headers'), 'utf8').split('\n'), i = lines.indexOf(route + '*');
  if (i < 0) return null;
  for (let j = i + 1; j < lines.length && /^\s/.test(lines[j]); j++) { const m = /^\s+Content-Security-Policy:\s*(.+)$/.exec(lines[j]); if (m) return m[1]; }
  return null;
}
function candles(url) { // Coinbase shape: [time, low, high, open, close, volume], newest first
  const g = +new URL(url).searchParams.get('granularity') || 3600, now = Math.floor(Date.now() / 1000 / g) * g, out = [];
  for (let k = 1; k <= 300; k++) { const tm = now - k * g, c = 100 + Math.sin(k / 9) * 5; out.push([tm, c - 1, c + 1, c - 0.3, c, 10 + k % 7]); }
  return out;
}
(async () => {
  const routes = { en: '/trading-studio/', es: '/es/trading-studio/', da: '/da/trading-studio/' };
  await t('_headers: policy for all three routes; connect-src has no wildcard and allows only the listed market-data APIs (Coinbase, Twelve Data, Binance market-data-only hosts)', async () => {
    for (const r of Object.values(routes)) {
      const csp = policyFor(r); ok(csp, 'no policy for ' + r);
      const connect = (/connect-src ([^;]+);/.exec(csp) || [])[1] || '';
      ok(connect && !/(^|\s)https:(\s|$)|(^|\s)\*(\s|$)/.test(connect), r + ' connect-src has a wildcard: ' + connect);
      ok(/(^|\s)https:\/\/api\.exchange\.coinbase\.com(\s|$)/.test(connect) && /(^|\s)https:\/\/api\.twelvedata\.com(\s|$)/.test(connect), r + ' provider APIs missing: ' + connect);
      ok(/(^|\s)https:\/\/data-api\.binance\.vision(\s|$)/.test(connect) && /(^|\s)wss:\/\/data-stream\.binance\.vision(\s|$)/.test(connect), r + ' Binance market-data-only hosts missing: ' + connect);
      ok(!/(^|\s)(https|wss):\/\/(\*\.)?binance\.(com|us)\b|api\.binance\.com|stream\.binance\.com/.test(connect), r + ' only the market-data-only Binance hosts are allowed: ' + connect);
      ok(!/stlouisfed|kraken|polygon|alphavantage|finnhub/i.test(connect), r + ' unexpected provider: ' + connect);
    }
  });
  const b = await pw[process.env.BROWSER || 'chromium'].launch();
  for (const [lang, route] of Object.entries(routes)) {
    await t(lang + ': shipped page has live data on; under the policy CSV and live Coinbase loads work; other hosts blocked', async () => {
      const csp = policyFor(route), p = await b.newPage(), errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
      await p.route(/api\.exchange\.coinbase\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(candles(r.request().url())) }));
      await p.route(u => new URL(u).pathname === route, async r => { const res = await r.fetch(); r.fulfill({ response: res, headers: Object.assign({}, res.headers(), { 'content-security-policy': csp }) }); });
      await p.addInitScript(() => { window.__cspv = []; document.addEventListener('securitypolicyviolation', e => window.__cspv.push(e.violatedDirective + ' ' + e.blockedURI)); });
      await p.goto(BASE + route); await p.waitForSelector('#tis-watch-list button');
      ok(await p.evaluate(() => window.TIS.providers.liveEnabled('coinbase') && window.TIS.providers.liveEnabled('twelvedata') && window.TIS.providers.liveEnabled('binance')), 'shipped switch is on (Binance, Coinbase, Twelve Data)');
      await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv'));
      await p.fill('#csv-symbol', 'TESTCSV'); await p.fill('#csv-ccy', 'USD'); await p.click('#csv-form button[type=submit]');
      await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
      await p.click('#tis-watch-list button:has-text("BTC-USD")');
      await p.waitForFunction(() => /Coinbase Exchange/.test(document.querySelector('#tis-quote') ? document.querySelector('#tis-quote').textContent : '') && document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
      const before = await p.evaluate(() => window.__cspv.slice());
      ok(before.length === 0, 'policy violations during normal use: ' + before.join(' | '));
      const r = await p.evaluate(async () => {
        const out = [];
        for (const u of ['https://example.com/', 'https://api.kraken.com/0/public/Ticker?pair=XBTUSD']) { try { await fetch(u); out.push('reached'); } catch (e) { out.push('blocked'); } }
        await new Promise(res => setTimeout(res, 100));
        return { out, v: window.__cspv.filter(x => /connect-src/.test(x)) };
      });
      ok(r.out.every(x => x === 'blocked') && r.v.length === 2, JSON.stringify(r));
      ok(!errs.length, errs.join(' | '));
      await p.close();
    });
  }
  await b.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
