# Test log — Phase 01, increment 1 (2026-12-16)

Environment: Linux container, Node v22.23.5, Intel Xeon @ 2.30 GHz, Chromium (Playwright 1.65). Firefox and Safari not installed here.

| Suite | Command | Result |
|---|---|---|
| Core unit tests | `node tests/trading/test_trading_core.js` | **68 / 68 passed** |
| Indicator parity vs technicalindicators 3.1.0 | `TIS_REF_MODULE=… node tests/trading/test_indicator_parity.js` | **13 / 13 passed** (exits 2 = NOT_TESTED when the reference is absent) |
| Browser journeys, Chromium desktop 1440×1000 + mobile 390×844 | `node tests/trading/e2e_trading_studio.js` | **26 / 26 passed** — `evidence/e2e-chromium.log` |
| Browser journeys, Firefox | `BROWSER=firefox node tests/trading/e2e_trading_studio.js` | **NOT_TESTED** (Firefox binary not installed in this environment) |
| Safari / physical devices | — | **NOT_TESTED** |
| Site regression `node tests/run_all_tests.js` | before changes (main @ dd9558a6) | 54 / 58 — failing: Sitemap Integrity, S29 Internal Links & Sitemap, S30 Retrospective Ship, Playwright Visual Regression |
| Site regression | after changes | 54 / 58 — **the same 4 suites**, no new failures |

## Browser journeys covered (Chromium)
1. Empty state; nothing fetched until the user chooses; 3 ad slots; one h1.
2. Live-analysis path via the Coinbase adapter with **mocked** provider responses: chart, UTC readout with exact OHLC, provisional bar label, keyboard cursor, inspector trace, 4h/1D/1W via aggregation, 30m disabled, 4-horizon matrix.
3. CSV import (synthetic test fixture with one missing bar), backtest with fees/slippage/ATR stop (ledger reconciles), risk refusal of empty inputs and hand-checked sizing, snapshot save with verified hash, JSON export, reload persistence, erase and restore from export.
4. Negative: invalid CSV imports nothing and names the row; provider 429 shows the rate-limit state with retry; no uncaught page errors.
5. Mobile 390 px: chart first, no horizontal overflow.

## Performance (budget: ≤ 2 s for 10,000 bars)
Standard indicator set + regime on 10,000 bars in Node: p50 32 ms, max 76 ms (7 runs). Browser p50/p95 on a reference desktop: not yet measured.

## Not verified yet
Live Coinbase call from a real browser (host blocked here) · Firefox · Safari · screen reader · low-memory device · long offline/reconnect cycles.
