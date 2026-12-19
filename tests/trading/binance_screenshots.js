#!/usr/bin/env node
/* Screenshots of the Binance integration, EN / ES / DA, desktop 1440x900 and mobile 390x844 (2x scale).
 * Binance is switched ON in this test browser only (the public site ships it OFF). Market data are RECORDED real Binance responses
 * (tests/trading/fixtures/binance_recorded_20261218.json); the stream is a mock sending one forming-candle update.
 * Output: docs/trading/phase-01/final/binance/screenshots/. Needs a static server on BASE_URL. */
'use strict';
const fs = require('fs'), path = require('path'), pw = require('playwright'), live = require('./lib_enable_live.js');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const OUT = process.env.EVIDENCE_DIR || path.join(__dirname, '..', '..', 'docs/trading/phase-01/final/binance/screenshots');
const REC = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'binance_recorded_20261218.json'), 'utf8'));
const WEEK = 7 * 864e5, H4 = 144e5;
// Intraday candles move forward by whole 4 h slots (newest = forming now), daily candles by whole weeks: alignment kept.
const shiftFor = (iv) => { const unit = iv === '1d' ? WEEK : H4, newest = REC.klines.BTCUSDT[iv === '1d' ? '1d' : '4h'].slice(-1)[0][0]; return Math.max(0, Math.floor((Date.now() - newest) / unit)) * unit; };
const rows = (s, iv) => { const sh = shiftFor(iv); return REC.klines[s] && REC.klines[s][iv] && REC.klines[s][iv].map(r => [r[0] + sh].concat(r.slice(1, 6), [r[6] + sh], r.slice(7))); };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await pw.chromium.launch(), list = [];
  for (const [lang, pre] of [['en', ''], ['es', 'es/'], ['da', 'da/']]) {
    for (const [size, o] of [['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ['mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
      const ctx = await b.newContext(o); await live.routeBinance(ctx);
      await ctx.route(/fonts\.|googletag|clarity|googlesyndication|coinbase/, r => r.abort());
      await ctx.route(/data-api\.binance\.vision/, r => {
        const u = new URL(r.request().url()), q = u.searchParams, send = (x) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'x-mbx-used-weight-1m': '14' }, body: JSON.stringify(x) });
        if (u.pathname === '/api/v3/klines') { let a = rows(q.get('symbol'), q.get('interval')) || []; if (q.get('endTime')) a = a.filter(x => x[0] <= +q.get('endTime')); return send(a.slice(-(+q.get('limit') || 500))); }
        if (u.pathname === '/api/v3/exchangeInfo') return send(REC.exchangeInfo);
        if (u.pathname === '/api/v3/ticker/24hr') return send(Object.assign({}, REC.ticker24h.BTCUSDT, { closeTime: Date.now() }));
        if (u.pathname === '/api/v3/depth') return send(REC.depth);
        if (u.pathname === '/api/v3/trades') return send(REC.trades);
        return send({});
      });
      const p = await ctx.newPage(); let sock = null;
      await p.routeWebSocket(/data-stream\.binance\.vision/, ws => { sock = ws; });
      const shot = async (n, el) => { const f = `${lang}-${size}-${n}.jpg`; await (el ? (await p.$(el)).screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 72 }) : p.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 72 })); list.push(f); };
      await p.goto(BASE + '/' + pre + 'trading-studio/'); await p.waitForSelector('#tis-watch-list button');
      await p.focus('#tis-symbol'); await p.waitForFunction(() => document.querySelectorAll('#tis-symbols option').length > 5); await p.fill('#tis-symbol', 'SOL'); await p.waitForTimeout(200);
      await shot('pair-search', '.tis-app, #tis-app');
      await p.fill('#tis-symbol', '');
      await p.click('#tis-watch-list button:has-text("BTCUSDT")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 30000 });
      await p.waitForSelector('#tis-bn24'); for (let k = 0; k < 40 && !sock; k++) await p.waitForTimeout(100);
      if (sock) { const last = rows('BTCUSDT', '4h').slice(-1)[0]; sock.send(JSON.stringify({ e: 'kline', E: Date.now(), s: 'BTCUSDT', k: { t: last[0], T: last[6], i: '4h', o: last[1], h: last[2], l: last[3], c: last[4], v: last[5], n: last[8], x: false, q: last[7], V: last[9], Q: last[10] } })); }
      await p.waitForTimeout(1300);
      await shot('btcusdt-4h');
      // the inspector scrolls inside its row on wide screens: let it grow for the whole-card picture, then restore it
      await p.$eval('#tis-inspector-body', e => { e.style.maxHeight = 'none'; e.style.overflow = 'visible'; });
      await (await p.$('#tis-bias')).scrollIntoViewIfNeeded(); await shot('bias-card', '#tis-bias');
      await p.$eval('#tis-inspector-body', e => { e.style.maxHeight = ''; e.style.overflow = ''; }); await p.evaluate(() => window.scrollTo(0, 0));
      if (process.env.TEXT_DUMP) fs.writeFileSync(path.join(process.env.TEXT_DUMP, lang + '-' + size + '-bias.txt'), await p.$eval('#tis-bias', e => e.innerText));
      await p.click('#tab-data'); await p.waitForTimeout(300); await p.click('#bn-load-book');
      await p.waitForFunction(() => document.querySelectorAll('#bn-book table').length === 2, null, { timeout: 8000 });
      await (await p.$('#bn-book')).scrollIntoViewIfNeeded();
      await shot('data-binance-panel');
      await ctx.close();
    }
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(list, null, 1));
  await b.close(); console.log(list.length + ' screenshots written to ' + OUT);
})();
