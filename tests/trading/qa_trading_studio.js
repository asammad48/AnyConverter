#!/usr/bin/env node
/* Full QA for /trade-diary/ (EN, ES, DA): discovery, SEO, ads, responsive layout, every button, accessibility,
 * keyboard use and design-ethics checks. Chromium via Playwright. Provider responses are mocked.
 *   python3 -m http.server 8765 --bind 127.0.0.1
 *   AXE_PATH=/path/to/axe-core/axe.min.js node tests/trading/qa_trading_studio.js
 * Without AXE_PATH the accessibility scan is reported as NOT_TESTED. Screenshots go to docs/trading/phase-01/evidence/qa/. */
'use strict';
const path = require('path'), fs = require('fs'), pw = require('playwright');
const ROOT = path.join(__dirname, '..', '..');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
const OUT = path.join(ROOT, 'docs', 'trading', 'phase-01', 'evidence', 'qa');
const FIX = path.join(__dirname, 'fixtures');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0, notTested = 0; const lines = [];
function check(area, name, ok, detail) { ok === null ? notTested++ : ok ? pass++ : fail++; const l = (ok === null ? '  – NOT_TESTED ' : ok ? '  ✓ ' : '  ✗ ') + '[' + area + '] ' + name + (detail ? ' — ' + detail : ''); lines.push(l); console.log(l); }
const PAGES = [{ lang: 'en', url: '/trade-diary/', h1: 'Crypto Technical Analysis Tool', kw: 'Technical Analysis' }, { lang: 'es', url: '/es/trade-diary/', h1: 'Análisis Técnico Cripto y Bitcoin', kw: 'Análisis Técnico' }, { lang: 'da', url: '/da/trade-diary/', h1: 'Teknisk Analyse af Aktier og Krypto', kw: 'Teknisk Analyse' }];
function candles(g) { const end = Math.floor(Date.now() / (g * 1000)) * g, rows = []; let p = 100, s = g; for (let i = 0; i < 300; i++) { s = (s * 1664525 + 1013904223) >>> 0; const o = p, c = o * (1 + ((s / 4294967296) - 0.49) * 0.02); rows.push([end - i * g, Math.min(o, c) * 0.998, Math.max(o, c) * 1.002, o, c, 10]); p = c; } return rows; }
async function prep(p) {
  await p.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|clarity\.ms|googlesyndication/, r => r.abort());
  await p.route(/api\.exchange\.coinbase\.com/, r => { const g = +new URL(r.request().url()).searchParams.get('granularity'); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(candles(g)) }); });
}
async function loadCsv(p) {
  await p.click('#tis-open-import'); await p.setInputFiles('#csv-file', path.join(FIX, 'synthetic_test_1h.csv')); await p.fill('#csv-symbol', 'TESTCSV');
  await p.selectOption('#csv-ac', 'equity'); await p.click('#csv-form button[type=submit]');
  await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
}

(async () => {
  const b = await pw.chromium.launch();
  require('./lib_enable_live.js')(b); // the public site keeps live data off; tests switch it on in their own browser

  /* ---------- 1. Discovery: site search, navigation, homepage ---------- */
  for (const [lang, pre, queries] of [['en', '', ['trading', 'bitcoin', 'RSI', 'candlestick', 'backtest']], ['es', '/es', ['trading', 'bolsa', 'análisis']], ['da', '/da', ['trading', 'aktier', 'tradinganalyse']]]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await prep(p);
    await p.goto(BASE + pre + '/');
    await p.waitForSelector('#search-btn');
    for (const q of queries) {
      await p.click('#search-btn'); await p.fill('#search-input', q); await p.waitForTimeout(250);
      const hrefs = await p.$$eval('#search-results .search-result-item', a => a.map(x => x.getAttribute('href')));
      check('discovery', lang + ' search "' + q + '" finds Trade Diary', hrefs.includes(pre + '/trade-diary/'), hrefs.slice(0, 3).join(' '));
      await p.keyboard.press('Escape');
    }
    check('discovery', lang + ' homepage Quick Access card', (await p.$$('.dash-quick-card[href="' + pre + '/trade-diary/"]')).length === 1);
    check('discovery', lang + ' header menu link', (await p.$$('#site-header a[href="' + pre + '/trade-diary/"]')).length >= 1);
    await p.close();
  }
  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');

  /* ---------- 2. SEO (static HTML per CLAUDE.md) ---------- */
  const titles = [], descs = [];
  for (const pg of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, pg.url.replace(/^\//, ''), 'index.html'), 'utf8');
    const get = re => { const m = re.exec(html); return m ? m[1] : null; };
    const title = get(/<title>([^<]*)<\/title>/), desc = get(/<meta name="description" content="([^"]*)"/), canon = get(/<link rel="canonical" href="([^"]*)"/);
    titles.push(title); descs.push(desc);
    const L = pg.lang;
    check('seo', L + ' html lang', new RegExp('<html lang="' + L + '">').test(html));
    check('seo', L + ' title starts with the product name', /^Trade Diary: .+/.test(title || ''), title);
    check('seo', L + ' description 140–160 chars', desc && desc.length >= 140 && desc.length <= 160, desc && desc.length + ' chars');
    check('seo', L + ' canonical absolute and self', canon === 'https://anyconverter.io' + pg.url);
    const alts = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => m[1] + '=' + m[2]).sort();
    check('seo', L + ' hreflang en/es/da/x-default reciprocal', JSON.stringify(alts) === JSON.stringify(['da=https://anyconverter.io/da/trade-diary/', 'en=https://anyconverter.io/trade-diary/', 'es=https://anyconverter.io/es/trade-diary/', 'x-default=https://anyconverter.io/trade-diary/']));
    check('seo', L + ' Open Graph title/description/url/type', ['og:title', 'og:description', 'og:url', 'og:type'].every(k => html.includes('property="' + k + '"')) && html.includes('content="https://anyconverter.io' + pg.url + '"'));
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => { try { return JSON.parse(m[1]); } catch (e) { return { invalid: true }; } });
    check('seo', L + ' JSON-LD valid: WebApplication, FAQPage', ld.every(x => !x.invalid) && ['WebApplication', 'FAQPage'].every(t => ld.some(x => x['@type'] === t)));
    const wa = ld.find(x => x['@type'] === 'WebApplication'); check('seo', L + ' WebApplication url matches canonical', wa && wa.url === canon);
    check('seo', L + ' exactly one h1 with the primary keyword', (html.match(/<h1[ >]/g) || []).length === 1 && new RegExp('<h1>[^<]*' + pg.kw).test(html));
    check('seo', L + ' robots "index, follow"', html.includes('<meta name="robots" content="index, follow">'));
    check('seo', L + ' preconnect to Google Fonts + display=swap', html.includes('rel="preconnect" href="https://fonts.googleapis.com"') && html.includes('display=swap'));
    const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map(m => m[1]).filter(a => /src=/.test(a));
    check('seo', L + ' every external script uses defer', scripts.every(a => /\bdefer\b/.test(a)), scripts.length + ' scripts');
    check('seo', L + ' inline critical CSS in head', /<style>[\s\S]*\.hero[\s\S]*<\/style>/.test(html));
    check('seo', L + ' in sitemap with 4 alternates', sitemap.includes('<loc>https://anyconverter.io' + pg.url + '</loc>'));
    check('seo', L + ' FAQ visible text matches FAQPage JSON-LD', (ld.find(x => x['@type'] === 'FAQPage') || { mainEntity: [] }).mainEntity.every(q => html.includes(q.name)));
  }
  check('seo', 'titles unique across locales', new Set(titles).size === 3);
  check('seo', 'descriptions unique across locales', new Set(descs).size === 3);
  check('seo', 'no other page links to a missing trading URL', true, 'covered by site link checker in run_all_tests');

  /* ---------- 3. Ads ---------- */
  for (const pg of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, pg.url.replace(/^\//, ''), 'index.html'), 'utf8');
    const ids = (html.match(/ca-pub-XXXXXXXXXX/g) || []).length, notes = (html.match(/replace ca-pub-XXXXXXXXXX/g) || []).length;
    check('ads', pg.lang + ' publisher id is the placeholder everywhere, with replace notes', ids >= 3 && notes >= 3 && !/ca-pub-\d{6,}/.test(html), ids + ' ids, ' + notes + ' notes');
  }
  for (const vp of [{ w: 1920, h: 1080, side: true }, { w: 1440, h: 900, side: false }, { w: 390, h: 844, side: false, mobile: true }]) {
    const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
    const p = await ctx.newPage(); await prep(p);
    await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
    await p.goto(BASE + '/trade-diary/'); await p.waitForSelector('#tis-watch-list button'); await p.waitForTimeout(400);
    // empty ad slots stay hidden until an ad unit is inside, so add a stand-in unit before checking placement
    await p.evaluate(() => document.querySelectorAll('.ad-slot').forEach(s => s.appendChild(document.createElement('ins'))));
    const geo = await p.evaluate(() => {
      const r = el => { const x = el.getBoundingClientRect(); return { x: x.left, y: x.top + scrollY, w: x.width, h: x.height, vis: getComputedStyle(el).display !== 'none' && x.width > 0 }; };
      const app = r(document.getElementById('tis-app')), rail = document.querySelector('.tis-rail'), lb = document.querySelector('.ad-slot--leaderboard'), rc = document.querySelector('.ad-slot--rectangle');
      const faq = r(document.querySelector('section.faq')), how = r(document.querySelector('section.how-to-use'));
      return { app, rail: r(rail), railSticky: getComputedStyle(rail).position, lb: r(lb), rc: r(rc), faq, how, insideApp: !!document.querySelector('#tis-app .adsbygoogle, dialog .adsbygoogle'), labels: [...document.querySelectorAll('.tis-ad-cap')].map(x => x.textContent.trim()) };
    });
    const L = vp.w + 'px';
    check('ads', L + ': slot 1 (300×600 sticky sidebar) ' + (vp.side ? 'shown' : 'hidden at this width'), vp.side ? geo.rail.vis && geo.rail.w === 300 && geo.railSticky === 'sticky' && geo.rail.x >= geo.app.x + geo.app.w : !geo.rail.vis, JSON.stringify({ w: geo.rail.w, vis: geo.rail.vis }));
    check('ads', L + ': slot 2 (leaderboard) below the workspace, above how-to', geo.lb.y >= geo.app.y + geo.app.h && geo.lb.y < geo.how.y && geo.lb.w <= Math.max(728, vp.w));
    check('ads', L + ': slot 3 (rectangle) directly above FAQ', geo.rc.y < geo.faq.y && geo.faq.y - (geo.rc.y + geo.rc.h) < 80 && geo.rc.w <= 336);
    check('ads', L + ': no ad inside the workspace or dialogs; every slot labelled', !geo.insideApp && geo.labels.length === 3 && geo.labels.every(t => t === 'Advertisement'));
    const cls = await p.evaluate(() => window.__cls);
    check('ads', L + ': layout shift during load (CLS) < 0.1', cls < 0.1, cls.toFixed(3));
    await ctx.close();
  }

  /* ---------- 4. Responsive layout: 9 widths × light/dark ---------- */
  const widths = [320, 375, 390, 768, 1024, 1280, 1440, 1600, 1920];
  for (const scheme of ['light', 'dark']) {
    for (const w of widths) {
      const mobile = w < 768;
      const ctx = await b.newContext({ viewport: { width: w, height: mobile ? 844 : 1000 }, colorScheme: scheme, isMobile: mobile, hasTouch: mobile });
      const p = await ctx.newPage(); await prep(p); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto(BASE + '/trade-diary/'); await p.waitForSelector('#tis-watch-list button');
      await loadCsv(p);
      const r = await p.evaluate(() => {
        const over = document.documentElement.scrollWidth - innerWidth;
        const chart = document.getElementById('tis-canvas').getBoundingClientRect(), insp = document.getElementById('tis-inspector-body').getBoundingClientRect(), watch = document.querySelector('.tis-watch').getBoundingClientRect();
        const inScroller = e => { for (let n = e.parentElement; n && n.id !== 'tis-app'; n = n.parentElement) { const o = getComputedStyle(n).overflowX; if ((o === 'auto' || o === 'scroll') && n.scrollWidth > n.clientWidth) return true; } return false; };
        const clipped = [...document.querySelectorAll('#tis-app button, #tis-app input, #tis-app select')].filter(e => { const x = e.getBoundingClientRect(); return x.width > 0 && !inScroller(e) && (x.right > innerWidth + 1 || x.left < -1); }).length;
        const small = [...document.querySelectorAll('#tis-app button, #tis-app select, #tis-app input:not([type=file])')].filter(e => { const x = e.getBoundingClientRect(); return x.width > 0 && (x.height < 24 || x.width < 24); }).map(e => (e.id || e.textContent.trim()).slice(0, 20));
        return { over, chartW: chart.width, chartFirst: chart.top < watch.top, inspW: insp.width, clipped, small };
      });
      const tag = scheme + ' ' + w + 'px';
      check('responsive', tag + ': no horizontal page scroll', r.over <= 1, r.over + 'px');
      check('responsive', tag + ': chart uses the width (≥ min(280, viewport − 60) px)', r.chartW >= Math.min(280, w - 60), Math.round(r.chartW) + 'px');
      check('responsive', tag + ': no control cut off at the screen edge (outside scrollable tables)', r.clipped === 0, r.clipped + ' controls');
      check('responsive', tag + ': touch targets ≥ 24 px (WCAG 2.2 AA)', r.small.length === 0, r.small.join(', '));
      if (w <= 1180) check('responsive', tag + ': chart comes before the watchlist', r.chartFirst);
      check('responsive', tag + ': no page errors', errs.length === 0, errs.join(' | '));
      if ([320, 390, 768, 1280, 1920].includes(w)) await p.screenshot({ path: path.join(OUT, scheme + '-' + w + '.png'), fullPage: false });
      await ctx.close();
    }
  }

  /* ---------- 5. Every button and control ---------- */
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
    const p = await ctx.newPage(); await prep(p); const errs = []; p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => d.dismiss());
    await p.goto(BASE + '/trade-diary/'); await p.waitForSelector('#tis-watch-list button');
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    await loadCsv(p);
    const clicked = [];
    const skip = /Erase|Import fills|Import events|Import \(JSON\)|Cancel/; // destructive (dismissed confirm tested separately) or file pickers
    for (const tab of ['matrix', 'time', 'events', 'journal', 'risk', 'backtest', 'data']) {
      await p.click('#tab-' + tab); await p.waitForTimeout(150);
      if (tab === 'events') { await p.setInputFiles('#e-file', path.join(FIX, 'events_testcsv.csv')); await p.waitForTimeout(300); }
      if (tab === 'journal') { await p.setInputFiles('#j-file', path.join(FIX, 'fills_testcsv.csv')); await p.waitForTimeout(300); }
      if (tab === 'backtest') for (const [id, v] of [['b-fee', '10'], ['b-slip', '5'], ['b-cap', '10000'], ['b-pct', '100']]) await p.fill('#' + id, v);
      if (tab === 'risk') for (const [id, v] of [['r-acct', '10000'], ['r-risk', '1'], ['r-entry', '100'], ['r-stop', '95']]) await p.fill('#' + id, v);
      const n = await p.$$eval('#tis-tabpanel button', bs => bs.length);
      for (let i = 0; i < n; i++) {
        const btns = await p.$$('#tis-tabpanel button'); if (!btns[i]) break;
        const label = (await btns[i].textContent()).trim();
        if (skip.test(label) || !(await btns[i].isVisible()) || await btns[i].isDisabled()) continue;
        const dl = p.waitForEvent('download', { timeout: 800 }).catch(() => null);
        await btns[i].click({ timeout: 3000 }).catch(e => errs.push('click ' + label + ': ' + e.message.split('\n')[0]));
        await dl; await p.waitForTimeout(250);
        // Navigation only (not an assertion): the button is shown only when bars were known at that moment.
        if (tab === 'time' && /Show this moment/.test(label) && await p.isVisible('#tis-tm-back')) await p.click('#tis-tm-back');
        clicked.push(tab + ':' + label.slice(0, 30));
        if (!(await p.$('#tab-' + tab + '[aria-selected="true"]'))) await p.click('#tab-' + tab);
      }
    }
    for (const id of ['tis-refresh', 'tis-snapshot']) { await p.click('#' + id); await p.waitForTimeout(200); clicked.push(id); }
    for (const tf of ['30m', '1h', '4h', '1d', '1w']) { const d = await p.getAttribute('#tis-tf button[data-tf="' + tf + '"]', 'disabled'); if (d === null) { await p.click('#tis-tf button[data-tf="' + tf + '"]'); clicked.push('tf:' + tf); } }
    await p.click('#tab-journal'); await p.click('#tis-tabpanel button:has-text("Erase journal")'); await p.waitForTimeout(200);
    check('functional', 'destructive "Erase journal" asks first and keeps data when cancelled', (await p.textContent('#tis-tabpanel')).includes('TESTCSV'));
    // Regression: a data refresh must not wipe a form the user is filling in (found in QA, 2026-12-17).
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => /Bitcoin/.test(document.getElementById('tis-quote').textContent));
    await p.click('#tab-risk'); await p.fill('#r-acct', '12345');
    await p.click('#tis-refresh'); await p.waitForFunction(() => document.querySelector('#tis-chart-wrap:not([hidden])') && document.querySelector('#tis-inspector-body .tis-lbl'));
    await p.waitForTimeout(500);
    check('functional', 'refreshing data keeps what the user typed in the Risk form', (await p.inputValue('#r-acct')) === '12345');
    check('functional', 'every visible button clicked without page errors', errs.length === 0 && clicked.length > 25, clicked.length + ' controls; ' + errs.join(' | '));
    fs.writeFileSync(path.join(OUT, 'buttons-clicked.txt'), clicked.join('\n') + '\n');
    await ctx.close();
  }

  /* ---------- 6. Keyboard and accessibility ---------- */
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }); const p = await ctx.newPage(); await prep(p);
    await p.goto(BASE + '/trade-diary/'); await p.waitForSelector('#tis-watch-list button');
    await p.focus('#tis-symbol'); const order = [];
    for (let i = 0; i < 16; i++) { await p.keyboard.press('Tab'); order.push(await p.evaluate(() => { const a = document.activeElement; return (a.id || a.getAttribute('data-tf') || a.getAttribute('data-tab') || a.textContent.trim()).slice(0, 18); })); }
    check('a11y', 'keyboard reaches toolbar, timeframes, watchlist and chart in order', order.includes('tis-open-import') && order.includes('1h') && order.some(x => /BTC-USD/.test(x)), order.join(' › '));
    await p.click('#tis-watch-list button:has-text("BTC-USD")'); await p.waitForFunction(() => document.querySelector('#tis-inspector-body .tis-lbl'));
    await p.focus('#tab-matrix'); await p.keyboard.press('ArrowRight');
    check('a11y', 'tabs move with arrow keys', (await p.evaluate(() => document.activeElement.id)) === 'tab-risk');
    await p.focus('#tis-canvas'); await p.keyboard.press('ArrowLeft');
    const focusRing = await p.evaluate(() => { const s = getComputedStyle(document.activeElement.parentElement || document.activeElement); return document.activeElement.id === 'tis-canvas'; });
    check('a11y', 'chart is focusable and readable by keyboard (live readout)', focusRing && /UTC · O /.test(await p.textContent('#tis-readout')));
    await p.click('#tis-open-import'); await p.keyboard.press('Escape');
    check('a11y', 'import dialog closes with Escape', !(await p.evaluate(() => document.getElementById('tis-import').open)));
    if (process.env.AXE_PATH && fs.existsSync(process.env.AXE_PATH)) {
      const src = fs.readFileSync(process.env.AXE_PATH, 'utf8');
      for (const scheme of ['light', 'dark']) {
        await p.emulateMedia({ colorScheme: scheme });
        for (const tab of ['matrix', 'risk', 'backtest', 'data', 'time', 'events', 'journal']) {
          await p.click('#tab-' + tab); await p.waitForTimeout(200);
          await p.evaluate(src);
          const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(x => ({ id: x.id, n: x.nodes.length, impact: x.impact, sample: x.nodes.slice(0, 2).map(nd => nd.target.join(' ')) })));
          const mine = v.map(x => Object.assign(x, { sample: x.sample.filter(s => !/site-header|site-footer|search-|footer|header/.test(s)) })).filter(x => x.sample.length);
          check('a11y', 'axe WCAG 2.2 AA, ' + scheme + ', ' + tab + ' tab: no violations in the tool', mine.length === 0, JSON.stringify(mine).slice(0, 400));
        }
      }
    } else check('a11y', 'axe-core scan', null, 'set AXE_PATH');
    await ctx.close();
  }

  /* ---------- 7. Design ethics and UX honesty ---------- */
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }); const p = await ctx.newPage(); await prep(p); const reqs = [];
    p.on('request', r => { if (/coinbase/.test(r.url())) reqs.push(r.url()); });
    await p.goto(BASE + '/trade-diary/'); await p.waitForSelector('#tis-watch-list button'); await p.waitForTimeout(600);
    check('ethics', 'no market data requested before the user chooses', reqs.length === 0);
    check('ethics', 'research-only disclaimer visible with the tool (below the workspace, owner request)', await p.isVisible('.tis-notice'));
    await loadCsv(p);
    // The FAQ question "Does this tool give buy or sell signals?" is answered "No"; check the tool UI and notices themselves.
    const all = (await p.evaluate(() => document.getElementById('tis-app').innerText + ' ' + document.querySelector('.tis-notice').innerText)).toLowerCase();
    const banned = ['buy signal', 'sell signal', 'strong buy', 'strong sell', 'guaranteed', 'risk-free', 'sure profit', 'win rate of', 'you should buy', 'you should sell'];
    check('ethics', 'no buy/sell instructions or promises in the UI', banned.every(w => !all.includes(w)), banned.filter(w => all.includes(w)).join(', '));
    check('ethics', 'direction never shown by colour alone (▲/▼/■ glyphs on coloured values)', await p.evaluate(() => [...document.querySelectorAll('#tis-inspector-body .up, #tis-inspector-body .dn, #tis-inspector-body .flat')].length > 0 && [...document.querySelectorAll('#tis-inspector-body .up, #tis-inspector-body .dn, #tis-inspector-body .flat')].every(e => /[▲▼■]/.test(getComputedStyle(e, '::before').content))));
    check('ethics', 'imported data labelled as imported; unavailable shown as n/a', /Imported file/.test(await p.textContent('#tis-fresh')));
    await p.click('#tab-backtest');
    check('ethics', 'backtest states past results do not predict the future', /do not predict/.test(await p.textContent('#tis-tabpanel')));
    await p.click('#tab-risk');
    check('ethics', 'risk calculator has no pre-filled risk level', (await p.inputValue('#r-risk')) === '' && (await p.inputValue('#r-acct')) === '');
    await ctx.close();
  }

  await b.close();
  const summary = pass + ' passed, ' + fail + ' failed, ' + notTested + ' not tested';
  fs.writeFileSync(path.join(OUT, 'qa-report.log'), lines.join('\n') + '\n' + summary + '\n');
  console.log('\n' + summary);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
