# Phase 01 QA report — Trading Intelligence Studio (2026-12-17)

**Scope:** `/trading-studio/`, `/es/trading-studio/`, `/da/trading-studio/` and their entry points (site search, header menu, homepage Quick Access, sitemap).
**Environment:** headless Chromium 158 (Playwright), Node 22, 4 vCPU Linux container. Market data mocked; Firefox, Safari, phones and screen readers not available here.
**Result:** 211 / 211 QA checks pass after fixes; all other suites pass; site suite unchanged at 54/58 (four failures already on `main`).

## Coverage and results
| Area | What was checked | Result |
|---|---|---|
| Discovery | Site search finds the tool for "trading", "bitcoin", "RSI", "candlestick", "backtest" (EN), "trading", "bolsa", "análisis" (ES), "trading", "aktier", "tradinganalyse" (DA); header menu link; homepage Quick Access card in all three languages | Pass |
| SEO | `lang`; title format; description 140–160 chars; canonical; reciprocal hreflang en/es/da/x-default; Open Graph; valid JSON-LD (WebApplication, FAQPage, BreadcrumbList) matching visible FAQ; one h1 with keyword; `index, follow`; Google Fonts preconnect + swap; all scripts `defer`; inline critical CSS; sitemap entries with alternates; unique titles/descriptions | Pass |
| Ads | 3 slots, labelled "Advertisement"; slot 1 300×600 sticky right of the workspace at ≥ 1600 px and hidden below; slot 2 below the workspace; slot 3 directly above the FAQ; none inside the workspace or dialogs; publisher id only `ca-pub-XXXXXXXXXX` with replace notes; layout shift (CLS) < 0.1 at 1920, 1440 and 390 px | Pass |
| Responsive | 320, 375, 390, 768, 1024, 1280, 1440, 1600, 1920 px × light and dark: no horizontal page scroll, chart uses the width, no control cut off, touch targets ≥ 24 px, chart before watchlist on narrow screens, no page errors | Pass (after fixes) |
| Functionality | Every visible button in all seven tabs and the toolbar clicked (`evidence/qa/buttons-clicked.txt`), timeframes, downloads; destructive actions ask first and keep data when cancelled; refreshing data keeps typed form values | Pass (after fixes) |
| Accessibility | axe-core 4.10 WCAG 2.2 AA in light and dark on all seven tabs; keyboard order through toolbar, timeframes, watchlist and chart; arrow keys on tabs; chart readable by keyboard with live readout; dialog closes with Escape | Pass (after fixes) |
| UX and design ethics | No data fetched before the user chooses; research-only notice; no buy/sell instructions or promises; direction shown with ▲/▼/■ as well as colour; imported data labelled; past-results warning; no pre-filled risk levels; quick picks in the empty state | Pass |
| Reliability and security | Offline/reconnect, cached fallback, no IndexedDB, malicious names/event text/JSON shown as text, `javascript:` links refused, unknown export schema refused, provider requests without cookies/auth/referrer | Pass (10/10) |
| Performance | 10,000 bars: worker compute p50 72 ms / p95 75 ms; import to evidence p95 431 ms; no main-thread task over 200 ms when switching horizons | Pass |
| HTML validity | html-validate 9.4: only the site-wide `no-inline-style` rule remains | Pass (site convention) |

## Defects found and fixed in this QA pass
| # | Severity | Defect | Fix |
|---|---|---|---|
| 1 | High (UX) | A data refresh (every 60 s, or when analysis finished) rebuilt the open tab: typed Risk/Backtest/Journal inputs were wiped and a running backtest's result could be lost. Also the cause of the intermittent browser-test failure. | Same-instrument refreshes now only rebuild display tabs (matrix, data); regression check added |
| 2 | Serious (a11y) | Dark mode: accent text 3.5:1 and white-on-accent buttons 4.2:1 (WCAG needs 4.5:1) | Lighter accent text and darker button fill in dark mode, scoped to the studio |
| 3 | Serious (a11y) | Chart canvas had `role="img"` without an accessible name | `aria-label` kept up to date with instrument and timeframe |
| 4 | Serious (a11y) | Time-machine slider touch target under 24 px | Taller slider |
| 5 | Medium (mobile UX) | Tabs scrolled sideways on phones, hiding four of seven | Tabs wrap onto two lines up to 820 px |
| 6 | Low (mobile) | Chart narrower than needed at 320 px | Tighter padding below 480 px |
| 7 | Medium (UX) | Empty state on phones had no way to pick an instrument without scrolling to the watchlist | Quick-pick buttons in the empty state |
| 8 | Test-only | Browser test deleted a temp file before the browser read it | Temp files in the system temp folder, removed after use |

## Discovery and SEO changes made for release
- Site search: a separate studios list (Trading Studio) with English, Spanish and Danish names, descriptions and keywords, plus synonyms. The tool catalogue count stays 128 (studios are not counted, like Creative Studio).
- Header Calculators menu and the Finance list link to the studio; homepage Quick Access cards in EN/ES/DA; new icon `assets/img/icon-trading.svg`.
- Sitemap: three entries with hreflang alternates. Pages switched to `index, follow`; `tools/pre-release-routes.json` emptied.
- `shared.js` cache version bumped on every page (`?v=20261217ts`).

## Not verified (needs a person or another environment)
Live Coinbase data in a real browser · Firefox · Safari · physical phones · screen-reader pass · real AdSense fills · legal review of market-data terms and financial-promotion rules.

## Rerun
```bash
python3 -m http.server 8765 --bind 127.0.0.1
```
```bash
AXE_PATH=/path/to/axe-core/axe.min.js node tests/trading/qa_trading_studio.js
```
