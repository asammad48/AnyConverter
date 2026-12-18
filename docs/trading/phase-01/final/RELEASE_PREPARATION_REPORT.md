# Release preparation: update 2026-12-18, live data ON by owner decision

**Status: READY FOR OWNER DEPLOYMENT APPROVAL — LIVE DATA ENABLED BY OWNER DECISION**, conditional on the owner accepting the deferred obligations (`DEFERRED_OBLIGATIONS.md`), including the data-rights risk (DO-5).
- Phase 01 is not DONE; Phase 00 has not passed; Phase 02 has not been started.
- Nothing is merged or deployed.

## Changes in this update

| Area | Change |
|---|---|
| Live data | `LIVE_DATA_ENABLED` switched to `true` for both sources. The page CSP now allows `api.exchange.coinbase.com` and `api.twelvedata.com` (no other host). |
| Wording | Homepage badge: "Live crypto & stocks · CSV import" (ES/DA localized). The search description, the Trading Studio meta, Open Graph and JSON-LD descriptions, FAQ, first step and watchlist note describe live crypto, live stocks with the visitor's own free Twelve Data key, and CSV import. |
| Translation fix | The add-symbol placeholder stayed English on ES/DA pages, because the translation layer did not watch attribute changes made after load. It now does. New check in the locales suite (20/20). |
| Tests | Live-off suite now verifies the rollback configuration. The CSP test verifies providers are allowed and every other host is blocked. The dashboard test allows the live badge and still rejects real-time, AI or prediction claims. |

## Verification (final tree, Chromium; `release-prep/logs/`)

| Area | Result |
|---|---|
| Engine | core 68, journal 23, events 10, adversarial 21, QA2 27, Twelve Data 5, calendar 6, independent reference 10, parity 13/13 |
| Browser | e2e 47, locales 20, reliability 10, adversarial 15, QA2 9, Twelve Data 5, live-off rollback 9, gold 6, dashboard and search 13, CSP 4 |
| **Real live checks** (network) | Coinbase: all checks passed. Twelve Data (demo key, AAPL): all checks passed; export contains no API key. |
| Accessibility | QA with axe 211/211; public configuration 18/18 |
| Visual matrix | 126/126 |
| Screenshots | 36 in `release-prep/screenshots/` (Chromium; not physical devices) |
| Site-wide suite | see `release-prep/logs/run_all_tests-branch.log` (53/58 = main) |

---

## Earlier report (limited CSV-based release, superseded for live data)


**Status: READY FOR OWNER DEPLOYMENT APPROVAL — LIMITED CSV-BASED RELEASE**, conditional on the owner accepting the deferred obligations (`DEFERRED_OBLIGATIONS.md`).

- Phase 01 is **not** DONE.
- Phase 00 has **not** passed.
- Phase 02 has not been started.
- Nothing is merged or deployed.

The exact final commit and its Cloudflare build are recorded in the PR #24 description, since a commit cannot contain its own hash. The base was `f50e2e37`.

## 1. Dashboard integration (EN / ES / DA homepages)

- **Promo card:** a Trading Intelligence Studio promo card was added next to the existing Creative Studio card. Both sit in one grid: **side by side at ≥ 1200 px**, **stacked below** Creative Studio on narrower screens.
- **Same component:** it reuses the Creative Studio card component (`.cs-promo`), so size, typography, spacing, hover lift, focus ring and reduced-motion behaviour are identical. Only the colours differ: a deep green market gradient (`.ts-promo`) and a candlestick icon.
- **Creative Studio card:** its markup and text are unchanged. In the wide two-column layout it takes the column width.
- **Wording:**
  - badge "New · Historical CSV research" / "Nuevo · Análisis con CSV históricos" / "Nyt · Research med historiske CSV-data";
  - the suggested description;
  - CTA "Open Trading Studio" / "Abrir Trading Studio" / "Åbn Trading Studio".

  There are no live-data or AI claims; the test checks this.
- **Quick Access:** the existing Trading Studio card is kept, exactly one per homepage.

## 2. Global search

The existing Trading Studio entry was verified and extended; no duplicate was added.
- Its description now says it works on historical CSV data.
- Keywords were added in EN, ES and DA.
- Exact-intent entries make Trading Studio the **first** result for every term below. Existing intents of other tools are never overridden.
- Default suggestions show Trading Studio right after Creative Studio.
- Results link to the localized route: `/trading-studio/`, `/es/trading-studio/`, `/da/trading-studio/`.

| Language | Terms verified first-result (`e2e_dashboard_search.js`) |
|---|---|
| EN (16) | Trading, Trading Studio, Trading indicators, Gold analysis, Technical analysis, Stock charts, Forex analysis, Cryptocurrency analysis, Backtesting, Market analysis, Trading journal, RSI, MACD, Candlestick charts, Strategy testing, Risk analysis |
| ES (16) | Trading, Análisis técnico, analisis tecnico, Indicadores de trading, Análisis del oro, Gráficos de acciones, Análisis forex, Criptomonedas, Backtesting, Análisis de mercado, Diario de trading, Velas japonesas, Prueba de estrategias, Análisis de riesgo, RSI, MACD |
| DA (15) | Trading, Teknisk analyse, Tradingindikatorer, Guldanalyse, Aktiegrafer, Forexanalyse, Kryptovaluta, Backtesting, Markedsanalyse, Tradingjournal, Lysestager, Strategitest, Risikoanalyse, RSI, MACD |

**Negative control:** with the previous `shared.js`, "Gold analysis", "Forex analysis", "Strategy testing", "Risk analysis", "Market analysis" and "Stock charts" returned nothing, and the default suggestions lacked Trading Studio. This shows the test detects the change.

## 3. Multilingual pages

All three Trading Studio pages:
- **Descriptions:** meta, Open Graph and JSON-LD descriptions now say the workspace works on historical CSV data. The meta descriptions are 149, 154 and 150 characters.
- **FAQ:** the data-source answer (visible text and JSON-LD) no longer describes Coinbase polling. The "uploaded" answer says no market-data requests are made.
- **First step:** "how to start" step 1 says to import a CSV.
- **Unchanged:** canonical, reciprocal hreflang (en/es/da/x-default), `index, follow`, and the three sitemap entries were verified and did not need changing.
- **Translations:** the live-off messages now exist in Spanish and Danish. They had been shown in English; this was found in a release screenshot and fixed.

## 4. Release restrictions

See `RELEASE_RESTRICTIONS.md`: four independent layers keep live data unavailable, including a page-level Content-Security-Policy.
- The XAU/USD import workflow and all local analytics are unchanged (`e2e_gold_xauusd` 6/6).
- There is no AI, paid API or automated trading.

## Defects found and fixed in this cycle

| ID | Finding | Fix | Verification |
|---|---|---|---|
| R-01 | A browser global (`TIS_ENABLE_LIVE_FOR_TESTS`) could switch live data on from the console | Removed; the switch is frozen; adapters refuse; page CSP blocks providers | `e2e_live_off_default`, `e2e_csp_lockout` |
| R-02 | Static FAQ, JSON-LD and first step still described Coinbase as the data source | Rewritten in EN/ES/DA | page review; html-validate counts unchanged |
| R-03 | Live-off messages untranslated in ES/DA | Added translations | `e2e_live_off_default` (translated empty state); manual check of Data tab and capability matrix |
| R-04 | `.tis-btn` overrode the `hidden` attribute, so "Back to the latest data" and the walk-forward Cancel button were always visible | `.tis-btn[hidden], .tis-select[hidden] { display: none; }` | `e2e_trading_studio` 47/47; the QA script's navigation click made conditional (it was not an assertion) |
| R-05 | Gold test read stale notice text from the previous import (race) | Clear the notice before each import (assertion unchanged) | 3 consecutive runs 6/6 |

## 5. Verification (final tree, Chromium; logs in `release-prep/logs/`)

| Suite | Result |
|---|---|
| Engine | core 68, journal 23, events 10, adversarial 21, QA2 27, Twelve Data 5, calendar 6, independent reference 10, parity 13/13 |
| Browser | e2e 47, locales 18, reliability 10, adversarial 15, QA2 9, Twelve Data 5 (live paths, test browser only), live-off lockout 9, gold 6, **dashboard and search 13**, **CSP lockout 4** |
| QA with axe | 211/211, 0 not tested |
| **Public-configuration axe scan** (homepage cards and workspace, every tab, EN/ES/DA, light and dark) | **18/18** |
| Visual matrix | 126/126 |
| Site-wide suite | 53/58, the **same five failures as main** (`SITEWIDE_REGRESSION_REPORT.md`); multilingual failure identical on main ("129 !== 128") |
| html-validate (6 changed pages) | rule counts identical to `f50e2e37`; all findings pre-existing |

**Unrelated tools:**
- Creative Studio pages, assets and worker: zero diff against `f50e2e37`.
- Files changed in this cycle outside Trading Studio: `index.html` ×3 (promo card), `assets/js/shared.js` (search entry, intents, suggestion order) and `_headers` (three Trading Studio blocks only).

## Screenshots

`release-prep/screenshots/`: 36 images at 2× scale, indexed in `index.json`.
- **Sizes:** EN, ES and DA, each at desktop 1440 × 900 and mobile 390 × 844.
- **Homepage promos:** light and dark.
- **Search:** default suggestions and a search result.
- **Trading Studio:** empty state and with imported CSV data.

Tablet and other widths: `release-prep/visual/` (visual matrix).

**These are Chromium renderings, including mobile emulation. They are not physical-device evidence.**
