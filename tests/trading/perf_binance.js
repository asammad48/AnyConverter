#!/usr/bin/env node
/* Binance performance measurement (REAL network, Chromium): time from clicking BTCUSDT to evidence shown, for the Standard and
 * Extended history presets, the pair-list download, and the main-thread cost of a stream update. Binance ON in this browser only.
 * Run with a static server on BASE_URL. Prints measured values; nothing is asserted beyond completion. */
'use strict';
const pw = require('playwright'), live = require('./lib_enable_live.js');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
(async () => {
  const b = await pw.chromium.launch(), out = { measuredAtUtc: new Date().toISOString() };
  for (const preset of ['standard', 'extended']) {
    const runs = [];
    for (let k = 0; k < 3; k++) {
      const ctx = await b.newContext(); await live.routeBinance(ctx); await ctx.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
      const p = await ctx.newPage(); let reqs = 0; p.on('request', r => { if (/klines/.test(r.url())) reqs++; });
      await p.goto(BASE + '/trading-studio/'); await p.waitForSelector('#tis-watch-list button'); await p.selectOption('#tis-history', preset);
      const t0 = Date.now(); await p.click('#tis-watch-list button:has-text("BTCUSDT")');
      await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 90000 });
      runs.push({ ms: Date.now() - t0, klineRequests: reqs });
      if (k === 0 && preset === 'standard') {
        const lt = await p.evaluate(() => new Promise(res => { let m = 0; try { new PerformanceObserver(l => l.getEntries().forEach(e => { m = Math.max(m, e.duration); })).observe({ type: 'longtask', buffered: true }); } catch (e) { /* no API */ } setTimeout(() => res(m), 6000); }));
        out.longestTaskMsDuringStream = lt;
        const t1 = Date.now(); await p.evaluate(() => window.TIS.providers.binanceSymbols()); out.pairListMs = Date.now() - t1;
      }
      await ctx.close();
    }
    runs.sort((a, c) => a.ms - c.ms); out[preset] = { runs: runs.map(r => r.ms), medianMs: runs[1].ms, klineRequests: runs[0].klineRequests };
  }
  console.log(JSON.stringify(out, null, 1)); await b.close();
})();
