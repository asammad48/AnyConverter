## Status

**PHASE 01 — BLOCKED OR CORRECTIONS REQUIRED — NOT MERGED — NOT DEPLOYED.** Do not merge yet: the open items are listed below.

| Item | State |
|---|---|
| Pushed head of this PR | `89bd9a35` (independent QA correction cycle 1 + live Coinbase verification) |
| Local, not yet pushed | `b5c78692` merge of current `main` (resolves the conflicts that make this PR "not mergeable"); `6f8affff` independent QA correction cycle 2. They will appear here once the owner authorizes the push. |
| Merging | Would publish `/trading-studio/` (EN, ES, DA): `index, follow`, in the sitemap, site search, menu and homepage. The legal and market-data licensing review has not been done. |

## What the tool is

A browser-only research workspace, with no AI. It cannot place orders and gives no buy/sell advice.

**Features:**
- **Charts:** 1h, 4h, daily and weekly, with an exact-value readout; volume, comparison and notes.
- **Indicators:** 13/13 parity checks against an independent library. Each indicator has a methodology and readiness table.
- **Regime and confluence:** deterministic.
- **Evidence-Time Machine:** strict mode uses only data whose availability time is known. Assumption mode lists every assumption.
- **Risk lab:** sizing with costs and multiplier, volatility, drawdown, correlation, exposure, and an FX converter. Every rate is user-declared and labelled so.
- **Backtest:** a visual rule builder, strict and assumption replay, walk-forward with isolated folds and a trial log.
- **Journal:** paper orders; FIFO ledgers per currency with consolidation only through sourced rates; reconciliation; and a trade autopsy that separates contemporaneous evidence from hindsight.
- **Events and fundamentals:** from licensed CSV files, plus FRED/ALFRED vintages.

**Data:**
- **Live:** crypto from Coinbase's public candles, polled about every 60 s. The freshness label states the measured candle age.
- **Other markets:** CSV import only. Equities, FX and futures feeds stay disabled until a licensed source is chosen. The two-asset-class target is **not met** (BLOCKED_EXTERNAL).

## Changes in correction cycle 2 (local commit `6f8affff`, not yet pushed)

| Area | Change |
|---|---|
| History | Each candle keeps its first observation (never changes) and its last observation. A revised candle keeps every version. A single as-of resolver gives the version known at any moment, and every engine uses it. Retention and storage budgets apply. |
| Backtest 1.2.0 | Availability is enforced at each decision. A revision is never applied before it was observed. Gap policies; invalid stops refused; equal end-of-run costs; a result hash covering every option; annualization by exchange calendar. |
| Calendars | Aggregates check the exact constituent timestamps. Incomplete bars propagate upward. NYSE holidays and early closes are verified for 2016–2026; other dates are refused. Strict timestamp parsing. |
| Evidence | Packet schema 1.2 is the single contract. Full dataset hashes, schema checks and input re-derivation. Invalid packets are never saved or exported. Legacy snapshots are migrated explicitly. |
| Journal and risk | Reversing fills allocated per trade; correct autopsy quantities; no paper fills on incomplete candles; one FX validator; exposure at cost and at market shown separately; aligned correlation; reconciliation reports what it could not verify. |
| Found while correcting | Reading a missing stored key returned the browser's request object. Empty snapshots could be saved. |

Defect register, reports and evidence: `docs/trading/phase-01/independent-qa/correction-cycle-02/`.

## Test results (corrected tree, Chromium 158)

- **New tests:**
  - Cycle-2 engine tests: 0/27 on the audit baseline → **27/27**.
  - Cycle-2 browser tests: 1/9 → **9/9**.
- **Existing suites:**
  - Unit: core 68/68, journal 23/23, events 10/10, parity 13/13.
  - Earlier QA tests: cycle 1 engine 21/21, browser 15/15.
  - Browser journeys: 47/47, locales 18/18, reliability 10/10.
- **QA suite:** 211/211, with **automated** axe WCAG 2.2 AA checks.
- **Visual matrix:** 126/126 (7 tabs × 3 languages × 2 themes × 3 sizes).
- **Live Coinbase**, no mocks: **23/23**. The last closed 1h and 1d candles for BTC-USD and ETH-USD match the exchange exactly. After a live reload, 897 of 897 candles kept their first observation.
- **Site-wide suite:** 53/58. The 5 failures exist on `main` too:
  - 3 need a missing `TOOL_INVENTORY_AND_COUNTS.json`.
  - Visual regression needs `@playwright/test` and 21 missing reference images.
  - Multilingual names expects 128 tools; `main` now has 129.
- **Performance:** 10,000 bars compute in p95 81 ms. No main-thread task over 200 ms.

## Not verified

- **Browsers and devices:**
  - Firefox and WebKit: not installed or installable in the test environment.
  - Physical devices: not tested.
- **Accessibility:** manual screen-reader acceptance; the checks above are automated only.
- **Release:** legal and licensing review; deployment.

## Repository changes outside the new folders

- **`CLAUDE.md`:** a named exception for `assets/js/trading-intelligence/` and `assets/css/trading-studio.css`.
- **`assets/js/shared.js`:** site search "studios" list (EN, ES, DA) and a menu link. The cache version is bumped on every page (`?v=20261217ts-search` after the merge with `main`), so about 450 HTML files change by one line.
- **Homepages (EN, ES, DA):** a Quick Access card.
- **`sitemap.xml`:** three entries.
- **SEO audit and site parity test:** support for `tools/pre-release-routes.json`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MDd4UmfJ9fmyjpqfjPkScY
