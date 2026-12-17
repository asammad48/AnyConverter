# Test log — Phase 01 (2026-12-17)

Environment: Linux container, Node v22.23.5, 4 vCPU Intel Xeon, Chromium 158 (Playwright, headless). Firefox, Safari and physical devices are not available here.

| Suite | Result |
|---|---|
| `tests/trading/test_trading_core.js` (contracts, bars, time zones, indicators, no-lookahead, regime, risk, backtest) | **68 / 68** |
| `tests/trading/test_trading_journal.js` (ledger, fills import, paper orders, reconciliation, autopsy) | **23 / 23** |
| `tests/trading/test_trading_events.js` (point-in-time events, vintages, dedupe, fundamentals, injection) | **9 / 9** |
| `tests/trading/test_indicator_parity.js` vs technicalindicators 3.1.0 | **13 / 13** (exits 2 = NOT_TESTED if the reference is absent) |
| `tests/trading/e2e_trading_studio.js` (desktop + mobile journeys) | **45 / 45**, 10 consecutive clean runs after the two causes of the earlier intermittent failure were fixed (see `QA_REPORT.md`) |
| `tests/trading/qa_trading_studio.js` (discovery, SEO, ads, 9 widths × light/dark, every button, axe WCAG 2.2 AA, keyboard, ethics) | **211 / 211** |
| `tests/trading/e2e_trading_studio_locales.js` (ES, DA) | **18 / 18** |
| `tests/trading/e2e_trading_studio_reliability.js` (offline, reconnect, cache fallback, no IndexedDB, injection, request privacy, performance) | **10 / 10** |
| `node tests/run_all_tests.js` (whole site) | 54 / 58 before and after; the same 4 suites fail on `main` without these changes (Sitemap Integrity, S29 Internal Links & Sitemap, S30 Retrospective Ship, Visual Regression) |
| html-validate 9.4.0 on the 3 pages | only `no-inline-style` remains (same convention as other tool pages) |
| Site search / SEO / ads / responsive | see `QA_REPORT.md` |
| Firefox / Safari / physical devices / screen reader | **NOT_TESTED** |
| Live Coinbase from a real browser | **NOT_TESTED** (all provider checks use mocked responses) |

## Performance (budget from the spec)
From `evidence/perf-chromium.txt` (5 runs, 10,000 one-hour bars, headless Chromium, 4 vCPU):
- Indicator set + regime for all four horizons in the worker: p50 72 ms, p95 75 ms (budget ≤ 2,000 ms). An earlier run measured p95 159 ms.
- File import to visible evidence: p50 407 ms, p95 431 ms (budget for a usable cached workspace ≤ 3,000 ms).
- Longest main-thread task while switching horizons: under 70 ms across runs (budget: nothing over 200 ms).
Headless numbers on a server CPU; a reference desktop run is still worth recording before release.
