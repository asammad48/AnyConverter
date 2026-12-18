#!/usr/bin/env node
/* Dashboard and global-search integration for Trading Intelligence Studio (EN / ES / DA), public configuration.
 *  - homepage: the Creative Studio promo card is unchanged and first; the Trading Studio promo card sits beside it on wide
 *    screens and below it on narrow screens, links to the localized route, states live crypto and stocks plus CSV import
 *    (owner decision 2026-12-18) and makes no AI or prediction claims; exactly one Quick Access entry; no horizontal
 *    overflow; light and dark themes;
 *  - search: every listed intent returns Trading Studio first, linking to the localized route; the default suggestions show
 *    Trading Studio right after Creative Studio; Creative Studio's own search still works.
 * Needs a static server on BASE_URL. */
'use strict';
const pw = require('playwright');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8765';
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
const LANGS = {
  en: { pre: '', route: '/trading-studio/', cs: '/creative-studio/', badge: /Live crypto &amp; stocks|Live crypto & stocks · CSV import/i, cta: 'Open Trading Studio',
    terms: ['Trading', 'Trading Studio', 'Trading indicators', 'Gold analysis', 'Technical analysis', 'Stock charts', 'Forex analysis', 'Cryptocurrency analysis',
      'Backtesting', 'Market analysis', 'Trading journal', 'RSI', 'MACD', 'Candlestick charts', 'Strategy testing', 'Risk analysis'] },
  es: { pre: 'es/', route: '/es/trading-studio/', cs: '/es/creative-studio/', badge: /Cripto y acciones en vivo · CSV/i, cta: 'Abrir Trading Studio',
    terms: ['Trading', 'Análisis técnico', 'analisis tecnico', 'Indicadores de trading', 'Análisis del oro', 'Gráficos de acciones', 'Análisis forex', 'Criptomonedas',
      'Backtesting', 'Análisis de mercado', 'Diario de trading', 'Velas japonesas', 'Prueba de estrategias', 'Análisis de riesgo', 'RSI', 'MACD'] },
  da: { pre: 'da/', route: '/da/trading-studio/', cs: '/da/creative-studio/', badge: /Live krypto og aktier · CSV-import/i, cta: 'Åbn Trading Studio',
    terms: ['Trading', 'Teknisk analyse', 'Tradingindikatorer', 'Guldanalyse', 'Aktiegrafer', 'Forexanalyse', 'Kryptovaluta', 'Backtesting', 'Markedsanalyse',
      'Tradingjournal', 'Lysestager', 'Strategitest', 'Risikoanalyse', 'RSI', 'MACD'] }
};
(async () => {
  const b = await pw[process.env.BROWSER || 'chromium'].launch(), errs = [];
  async function open(lang, w, dark) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    p.on('pageerror', e => errs.push(lang + ': ' + e.message));
    await p.route(/fonts\.|googletag|clarity|googlesyndication/, r => r.abort());
    await p.goto(BASE + '/' + LANGS[lang].pre);
    if (dark) await p.evaluate(() => document.documentElement.classList.add('dark'));
    await p.waitForSelector('.studio-promos .ts-promo');
    return p;
  }
  for (const lang of Object.keys(LANGS)) {
    const L = LANGS[lang];
    await t(lang + ': promo cards: Creative Studio first and unchanged; Trading Studio beside it (wide) or below it (narrow)', async () => {
      for (const [w, beside] of [[1440, true], [1024, false], [390, false]]) {
        for (const dark of [false, true]) {
          const p = await open(lang, w, dark);
          const r = await p.evaluate(() => {
            const cards = [...document.querySelectorAll('.studio-promos > a')].map(a => { const b = a.getBoundingClientRect(); return { cls: a.className, href: a.getAttribute('href'), x: b.left, y: b.top, w: b.width, h: b.height, text: a.textContent }; });
            const de = document.documentElement; return { cards, overflow: de.scrollWidth > de.clientWidth + 1, csCount: document.querySelectorAll('a.cs-promo[href$="creative-studio/"]').length };
          });
          const [cs, ts] = r.cards;
          ok(r.cards.length === 2 && cs.cls === 'cs-promo' && ts.cls === 'cs-promo ts-promo', 'two cards, Creative Studio first: ' + r.cards.map(c => c.cls).join('|'));
          ok(cs.href === L.cs && ts.href === L.route && r.csCount === 1, 'links ' + cs.href + ' ' + ts.href);
          ok(beside ? (Math.abs(cs.y - ts.y) < 2 && ts.x > cs.x + cs.w - 1 && Math.abs(cs.w - ts.w) < 2) : (ts.y >= cs.y + cs.h && Math.abs(cs.x - ts.x) < 2 && Math.abs(cs.w - ts.w) < 2), w + 'px layout ' + JSON.stringify([cs.x, cs.y, cs.w, ts.x, ts.y, ts.w]));
          ok(!r.overflow, w + 'px horizontal overflow');
          await p.close();
        }
      }
    });
    await t(lang + ': Trading Studio card states live data and CSV import, no AI or prediction claims; one Quick Access entry', async () => {
      const p = await open(lang, 1440, false);
      const txt = await p.textContent('.ts-promo');
      ok(L.badge.test(txt) && txt.indexOf(L.cta) >= 0, txt);
      ok(!/tiempo real|realtid|real-time|AI\b|IA\b|predic|forudsig|forecast|pronóstico/i.test(txt), 'no real-time/AI claims: ' + txt);
      ok((await p.$$('.dash-quick-card[href="' + L.route + '"]')).length === 1, 'one Quick Access card');
      const hover = await p.evaluate(() => getComputedStyle(document.querySelector('.ts-promo')).transitionProperty);
      ok(/transform/.test(hover), 'same hover transition as Creative Studio');
      await Promise.all([p.waitForNavigation(), p.click('.ts-promo')]);
      ok(new URL(p.url()).pathname === L.route, 'card opens ' + p.url());
      await p.close();
    });
    await t(lang + ': default search suggestions show Trading Studio right after Creative Studio', async () => {
      const p = await open(lang, 1280, false);
      await p.evaluate(() => { try { localStorage.removeItem('ac:favorites'); } catch (e) { /* ignore */ } });
      await p.click('#search-btn'); await p.waitForSelector('#search-results .search-result-item');
      const hrefs = await p.$$eval('#search-results .search-result-item', a => a.map(x => x.getAttribute('href')));
      const ci = hrefs.indexOf(L.cs), ti = hrefs.indexOf(L.route);
      ok(ci >= 0 && ti === ci + 1, hrefs.join(' '));
      await p.close();
    });
    await t(lang + ': ' + L.terms.length + ' search intents return Trading Studio first, localized route', async () => {
      const p = await open(lang, 1280, false), bad = [];
      await p.click('#search-btn'); await p.waitForSelector('#search-input');
      for (const term of L.terms) {
        await p.fill('#search-input', term); await p.waitForTimeout(120);
        const first = await p.$eval('#search-results .search-result-item', a => a.getAttribute('href')).catch(() => null);
        if (first !== L.route) bad.push(term + ' → ' + first);
      }
      await p.fill('#search-input', lang === 'en' ? 'Creative Studio' : lang === 'es' ? 'Estudio Creativo' : 'Kreativt Studie'); await p.waitForTimeout(120);
      const cs = await p.$eval('#search-results .search-result-item', a => a.getAttribute('href')).catch(() => null);
      if (cs !== L.cs) bad.push('Creative Studio → ' + cs);
      ok(!bad.length, bad.join('; '));
      await p.close();
    });
  }
  await t('no page errors', async () => ok(!errs.length, errs.join(' | ')));
  await b.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
