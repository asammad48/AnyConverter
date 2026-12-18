#!/usr/bin/env node
/* Platform-level lockout of live market data. Cloudflare Pages applies the /trading-studio/* Content-Security-Policy from
 * _headers; a local static server does not, so this test reads that policy from _headers and adds it to the page response,
 * exactly as written. Verifies, in EN / ES / DA:
 *  - the policy exists for all three routes and its connect-src allows no wildcard and no market-data provider;
 *  - under the policy the workspace runs with no policy violation (CSV import, worker analysis, backtest);
 *  - even code run in the page (the console) cannot reach Coinbase or Twelve Data: the browser blocks the connection.
 * This SIMULATES the header locally; it is not evidence of the deployed response (check that with curl -I after deployment). */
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
(async () => {
  const routes = { en: '/trading-studio/', es: '/es/trading-studio/', da: '/da/trading-studio/' };
  await t('_headers has a policy for all three routes; connect-src has no wildcard and no market-data provider', async () => {
    for (const r of Object.values(routes)) {
      const csp = policyFor(r); ok(csp, 'no policy for ' + r);
      const connect = (/connect-src ([^;]+);/.exec(csp) || [])[1] || '';
      ok(connect && !/(^|\s)https:(\s|$)|(^|\s)\*(\s|$)/.test(connect), r + ' connect-src has a wildcard: ' + connect);
      ok(!/coinbase|twelvedata|stlouisfed/i.test(connect), r + ' provider host allowed: ' + connect);
    }
  });
  const b = await pw[process.env.BROWSER || 'chromium'].launch();
  for (const [lang, route] of Object.entries(routes)) {
    await t(lang + ': under the policy the workspace runs; page code cannot reach Coinbase or Twelve Data', async () => {
      const csp = policyFor(route), p = await b.newPage(), errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
      await p.route(u => new URL(u).pathname === route, async r => { const res = await r.fetch(); r.fulfill({ response: res, headers: Object.assign({}, res.headers(), { 'content-security-policy': csp }) }); });
      await p.addInitScript(() => { window.__cspv = []; document.addEventListener('securitypolicyviolation', e => window.__cspv.push(e.violatedDirective + ' ' + e.blockedURI)); });
      await p.goto(BASE + route); await p.waitForSelector('#tis-watch-list li');
      ok(await p.evaluate(() => !!(window.TIS && window.TIS.providers)), 'workspace scripts ran under the policy');
      await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', path.join(__dirname, 'fixtures', 'synthetic_test_1h.csv'));
      await p.fill('#csv-symbol', 'TESTCSV'); await p.fill('#csv-ccy', 'USD'); await p.click('#csv-form button[type=submit]');
      await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
      const before = await p.evaluate(() => window.__cspv.slice());
      ok(before.length === 0, 'policy violations during normal use: ' + before.join(' | '));
      const r = await p.evaluate(async () => {
        const out = [];
        for (const u of ['https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600', 'https://api.twelvedata.com/time_series?symbol=AAPL&interval=1h']) {
          try { await fetch(u); out.push('reached'); } catch (e) { out.push('blocked'); }
        }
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
