/* Phase 01 independent QA: visual matrix (7 tabs x 3 languages x 2 themes x 3 sizes). Needs a static server on BASE_URL. */
// Visual QA matrix: 7 tabs x 3 languages x 2 themes x 3 sizes. Checks every combination; stores a screenshot subset.
const pw = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), OUT = process.env.EVIDENCE_DIR || path.join(ROOT, 'docs/trading/phase-01/independent-qa/evidence/visual');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const TABS = ['matrix', 'time', 'events', 'journal', 'risk', 'backtest', 'data'];
const LANGS = { en: '/trading-studio/', es: '/es/trading-studio/', da: '/da/trading-studio/' };
const SIZES = { desktop: { width: 1440, height: 1000 }, tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } };
(async () => {
  const b = await pw.chromium.launch(), rows = [];
  require('./lib_enable_live.js')(b); // the public site keeps live data off; tests switch it on in their own browser
  for (const [lang, url] of Object.entries(LANGS)) for (const theme of ['light', 'dark']) for (const [size, vp] of Object.entries(SIZES)) {
    const ctx = await b.newContext({ viewport: vp, colorScheme: theme, deviceScaleFactor: 1 });
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.|googletag|clarity|googlesyndication|coinbase/, r => r.abort());
    await p.goto(BASE + url); await p.waitForSelector('#tis-watch-list button');
    await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', ROOT + '/tests/trading/fixtures/synthetic_test_1h.csv');
    await p.fill('#csv-symbol', 'TESTCSV'); await p.fill('#csv-ccy', 'USD'); await p.click('#csv-form button[type=submit]');
    await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'), null, { timeout: 20000 });
    await p.click('#tab-journal'); await p.setInputFiles('#j-file', ROOT + '/tests/trading/fixtures/fills_testcsv.csv'); await p.waitForTimeout(400);
    for (const tab of TABS) {
      await p.click('#tab-' + tab); await p.waitForTimeout(250);
      if (tab === 'time') { await p.selectOption('#tm-mode', 'assumed'); await p.waitForTimeout(250); }
      const m = await p.evaluate(() => {
        const over = document.documentElement.scrollWidth - window.innerWidth;
        const panel = document.getElementById('tis-tabpanel'), pr = panel.getBoundingClientRect();
        // controls that stick out of the tab panel (tables live in scroll containers and are excluded)
        const out = [...panel.querySelectorAll('button,select,input,label,.tis-note,p')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > pr.right + 1 || r.left < pr.left - 1) && !e.closest('.tis-tscroll,table,pre'); }).map(e => e.id || e.className || e.tagName).slice(0, 4);
        const tiny = [...panel.querySelectorAll('button,select,input:not([type=hidden]):not(.tis-sr)')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 24 || r.width < 24); }).map(e => e.id || e.className).slice(0, 4);
        return { over, out, tiny };
      });
      const ok = m.over <= 1 && !m.out.length && !m.tiny.length && !errs.length;
      rows.push([lang, theme, size, tab, ok ? 'PASS' : 'FAIL', m.over, m.out.join(' '), m.tiny.join(' '), errs.join(' | ')]);
      const keep = (lang === 'en' && size !== 'tablet') || (theme === 'light' && size === 'mobile') || (tab === 'time' && size === 'tablet') || false;
      if (keep) await p.screenshot({ path: path.join(OUT, [lang, theme, size, tab].join('-') + '.jpg'), type: 'jpeg', quality: 55 });
    }
    await ctx.close();
  }
  await b.close();
  const csv = 'language,theme,size,tab,result,page_overflow_px,controls_outside_panel,targets_under_24px,page_errors\n' + rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n') + '\n';
  fs.writeFileSync(path.join(OUT, 'visual-matrix.csv'), csv);
  const f = rows.filter(r => r[4] !== 'PASS');
  console.log(rows.length + ' combinations, ' + (rows.length - f.length) + ' pass, ' + f.length + ' fail'); f.slice(0, 30).forEach(r => console.log(r.join(' | ')));
})();
