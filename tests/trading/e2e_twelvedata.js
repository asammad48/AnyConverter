#!/usr/bin/env node
/* Stocks via Twelve Data in the browser, with SIMULATED provider responses (exact shapes; behaviour test, not live evidence).
 * Needs a static server on BASE_URL. */
'use strict';
const path = require('path'), pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const B = require(path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'core', 'bars.js'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
const KEY = 'SIMULATEDKEY12345';
const px = t => 100 + 5 * Math.sin(t / 2.52e7);
function rows(sym, interval) {
  const now = Date.now(), out = [], us = sym === 'AAPL';
  if (us) {
    const tf = interval === '1h' ? '1h' : '1d';
    B.expectedSlots(tf, 'xnys', now - 120 * 864e5, now).forEach(t => out.push({ datetime: tf === '1h' ? new Date(t).toISOString().slice(0, 19).replace('T', ' ') : new Date(t).toISOString().slice(0, 10), open: px(t - 1), high: px(t) + 1, low: px(t) - 1, close: px(t), volume: 1000 }));
  } else {
    const step = { '1h': 36e5, '4h': 4 * 36e5, '1day': 864e5, '1week': 864e5 }[interval]; // weekly: every day, keeping Mondays
    for (let t = Math.floor((now - 120 * 864e5) / 864e5) * 864e5; t < now; t += step) {
      const d = new Date(t), wd = d.getUTCDay(), h = d.getUTCHours();
      if (interval === '1week' ? wd !== 1 : wd === 0 || wd === 6) continue;
      if ((interval === '1h' || interval === '4h') && (h < 8 || h >= 16)) continue;
      out.push({ datetime: interval === '1h' || interval === '4h' ? d.toISOString().slice(0, 19).replace('T', ' ') : d.toISOString().slice(0, 10), open: px(t - 1), high: px(t) + 1, low: px(t) - 1, close: px(t), volume: '' });
    }
  }
  return out.map(r => Object.assign({}, r, { open: String(r.open), high: String(r.high), low: String(r.low), close: String(r.close), volume: String(r.volume) }));
}
(async () => {
  const browser = await pw[process.env.BROWSER || 'chromium'].launch();
  require('./lib_enable_live.js')(browser); // the public site keeps live data off; tests switch it on in their own browser
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } }), p = await ctx.newPage(), errs = [], seen = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.|googletag|clarity|googlesyndication|coinbase/, r => r.abort());
  await p.route(/api\.twelvedata\.com/, r => {
    const u = new URL(r.request().url()), auth = r.request().headers().authorization;
    seen.push({ path: u.pathname, interval: u.searchParams.get('interval'), keyInUrl: r.request().url().includes(KEY), auth });
    const h = { 'access-control-allow-origin': '*' };
    if (auth !== 'apikey ' + KEY) return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: JSON.stringify({ code: 401, message: 'apikey is incorrect', status: 'error' }) });
    if (u.pathname === '/api_usage') return r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: JSON.stringify({ timestamp: '2026-12-17 10:00:00', current_usage: 1, plan_limit: 8, plan_category: 'basic' }) });
    const sym = u.searchParams.get('symbol'), iv = u.searchParams.get('interval');
    const meta = sym === 'AAPL' ? { symbol: 'AAPL', interval: iv, currency: 'USD', exchange_timezone: 'America/New_York', exchange: 'NASDAQ', mic_code: 'XNGS', type: 'Common Stock' }
      : { symbol: 'VOD', interval: iv, currency: 'GBp', exchange_timezone: 'Europe/London', exchange: 'LSE', mic_code: 'XLON', type: 'Common Stock' };
    r.fulfill({ status: 200, contentType: 'application/json', headers: h, body: JSON.stringify({ meta, values: rows(sym, iv), status: 'ok' }) });
  });
  await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button');
  await t('without a key, a stock explains that the visitor\'s own Twelve Data key is needed', async () => {
    await p.selectOption('#tis-source', 'twelvedata'); await p.fill('#tis-symbol', 'aapl'); await p.click('#tis-add button[type=submit]');
    await p.waitForFunction(() => /Twelve Data API key/.test(document.getElementById('tis-state').textContent), null, { timeout: 10000 });
    ok(seen.length === 0, 'no request sent without a key');
  });
  await t('the key is saved on the device, checked with the usage endpoint, and sent only in the Authorization header', async () => {
    await p.click('#tab-data'); await p.fill('#td-key', KEY); await p.click('#tis-tabpanel button:has-text("Save key")'); await p.waitForTimeout(300);
    await p.click('#tis-tabpanel button:has-text("Check key")'); await p.waitForFunction(() => /✓/.test(document.getElementById('td-key-status').textContent));
    ok(/1 of 8 requests/.test(await p.textContent('#td-key-status')), await p.textContent('#td-key-status'));
  });
  await t('a US stock loads on the NYSE calendar (1h and 1d fetched, 4h and 1w built on the calendar)', async () => {
    seen.length = 0;
    await p.click('#tis-watch-list button:has-text("AAPL")');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
    ok(seen.filter(s => s.path === '/time_series').map(s => s.interval).join(',') === '1h,1day', JSON.stringify(seen));
    ok(seen.every(s => !s.keyInUrl && s.auth === 'apikey ' + KEY), 'key only in the header');
    const d = await (async () => { await p.click('#tab-data'); await p.waitForTimeout(300); return p.textContent('#tis-tabpanel'); })();
    ok(/Twelve Data \(your API key\)/.test(d) && /US regular session \(NYSE calendar\)/.test(d) && /NASDAQ \(XNGS\)/.test(d), 'source and calendar shown');
    ok(/Twelve Data · stock/.test(await p.textContent('#tis-watch-list')), 'watchlist label');
    await p.click('#tis-tf button[data-tf="4h"]'); ok(/UTC · O /.test(await p.textContent('#tis-readout')), '4h horizon available');
  });
  await t('an international stock loads with all four timeframes from the provider and says the calendar is not verified', async () => {
    seen.length = 0;
    await p.selectOption('#tis-source', 'twelvedata'); await p.fill('#tis-symbol', 'VOD:LSE'); await p.click('#tis-add button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl') && /VOD/.test(document.getElementById('tis-quote').textContent), null, { timeout: 20000 });
    ok(seen.filter(s => s.path === '/time_series').map(s => s.interval).join(',') === '1h,1day,4h,1week', JSON.stringify(seen.map(s => s.interval)));
    await p.click('#tab-data'); await p.waitForTimeout(300);
    const d = await p.textContent('#tis-tabpanel');
    ok(/calendar not verified/.test(d) && /LSE \(XLON\)/.test(d), 'calendar status shown');
    ok(/market hours not verified/.test(await p.textContent('#tis-fresh')), await p.textContent('#tis-fresh'));
    await p.click('#tab-risk'); await p.waitForTimeout(300);
    ok(/not annualized/.test(await p.textContent('#tis-tabpanel')), 'volatility not annualized without a verified calendar');
  });
  await t('export never contains the key; no page errors', async () => {
    const exported = await p.evaluate(async () => JSON.stringify(await window.TIS.store.exportAll({ includeCache: true })));
    ok(!exported.includes(KEY), 'key not exported'); ok(errs.length === 0, errs.join(' | '));
  });
  await browser.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
