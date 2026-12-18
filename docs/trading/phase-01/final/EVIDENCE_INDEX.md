# Evidence index

All paths relative to `docs/trading/phase-01/final/`. Integrity: `SHA256SUMS`. Check it with `sha256sum -c SHA256SUMS`, run from this folder.

| Claim | Evidence |
|---|---|
| Site suite: branch 53/58 = main 53/58 | `evidence/logs/run_all_tests-branch.log`, `evidence/logs/run_all_tests-main-57adc50e.log` |
| Engine suites (core 68, journal 23, events 10, adversarial 21, QA2 27, Twelve Data 5, calendar 6, independent reference 10, parity 13) | `evidence/logs/test_*.log` |
| Browser suites (e2e 47, locales 18, reliability 10, adversarial 15, QA2 9, Twelve Data 5, live-off 5, gold 6) | `evidence/logs/e2e_*.log` |
| Accessibility and QA 211/211 | `evidence/logs/qa_trading_studio.log` |
| Visual matrix 126/126 | `evidence/logs/visual_matrix.log`, `evidence/visual/visual-matrix.csv`, `evidence/visual/*.jpg` (sample) |
| Live provider behaviour (test flag only; off in production) | `evidence/live/live-coinbase.log`, `evidence/live/live-twelvedata.log`, PNGs |
| Licensing primary texts | `evidence/sources/*.html.txt` (raw) and `*.extracted.txt`. Coinbase returned HTTP 403; recorded, not retrieved. |
| NYSE calendar sources | `evidence/sources/nyse-hours-calendars.*`; fixture `../../../../tests/trading/fixtures/xnys_reference_2016_2028.json` |
| Independent financial reference | `../../../../tests/trading/reference/independent_reference.py` and `../../../../tests/trading/fixtures/independent_reference.json` |
| Phase 00 design export | `design-handoff/README.md`, `design-handoff/states/`, `design-tokens.json`, `states.json` |

## Files
- `ACCESSIBILITY_VERIFICATION.md`
- `CROSS_BROWSER_TEST_RESULTS.md`
- `DATA_RIGHTS_AND_LICENSING.md`
- `EXCHANGE_CALENDAR_VERIFICATION.md`
- `FEATURE_TRACEABILITY.csv`
- `FINAL_DEFECT_REGISTER.md`
- `FINAL_PHASE_01_AUDIT.md`
- `GOLD_RESEARCH_VERIFICATION.md`
- `PERFORMANCE_REPORT.md`
- `PHASE_01_FINAL_HANDOFF.md`
- `PRODUCTION_RELEASE_PLAN.md`
- `ROLLBACK_PLAN.md`
- `SITEWIDE_REGRESSION_REPORT.md`
- `design-handoff/README.md`
- `design-handoff/design-tokens.json`
- `design-handoff/states.json`
- `design-handoff/states/da-light-01-empty-live-off.jpg`
- `design-handoff/states/da-light-02-live-off-unavailable.jpg`
- `design-handoff/states/da-light-03-import-dialog.jpg`
- `design-handoff/states/da-light-04-ready-imported.jpg`
- `design-handoff/states/da-light-tab-backtest.jpg`
- `design-handoff/states/da-light-tab-data.jpg`
- `design-handoff/states/da-light-tab-events.jpg`
- `design-handoff/states/da-light-tab-journal.jpg`
- `design-handoff/states/da-light-tab-matrix.jpg`
- `design-handoff/states/da-light-tab-risk.jpg`
- `design-handoff/states/da-light-tab-time.jpg`
- `design-handoff/states/en-dark-01-empty-live-off.jpg`
- `design-handoff/states/en-dark-02-live-off-unavailable.jpg`
- `design-handoff/states/en-dark-03-import-dialog.jpg`
- `design-handoff/states/en-dark-04-ready-imported.jpg`
- `design-handoff/states/en-dark-tab-backtest.jpg`
- `design-handoff/states/en-dark-tab-data.jpg`
- `design-handoff/states/en-dark-tab-events.jpg`
- `design-handoff/states/en-dark-tab-journal.jpg`
- `design-handoff/states/en-dark-tab-matrix.jpg`
- `design-handoff/states/en-dark-tab-risk.jpg`
- `design-handoff/states/en-dark-tab-time.jpg`
- `design-handoff/states/en-light-01-empty-live-off.jpg`
- `design-handoff/states/en-light-02-live-off-unavailable.jpg`
- `design-handoff/states/en-light-03-import-dialog.jpg`
- `design-handoff/states/en-light-04-ready-imported.jpg`
- `design-handoff/states/en-light-05-backtest-strict-no-decision.jpg`
- `design-handoff/states/en-light-06-restore-failed.jpg`
- `design-handoff/states/en-light-tab-backtest.jpg`
- `design-handoff/states/en-light-tab-data.jpg`
- `design-handoff/states/en-light-tab-events.jpg`
- `design-handoff/states/en-light-tab-journal.jpg`
- `design-handoff/states/en-light-tab-matrix.jpg`
- `design-handoff/states/en-light-tab-risk.jpg`
- `design-handoff/states/en-light-tab-time.jpg`
- `design-handoff/states/es-light-01-empty-live-off.jpg`
- `design-handoff/states/es-light-02-live-off-unavailable.jpg`
- `design-handoff/states/es-light-03-import-dialog.jpg`
- `design-handoff/states/es-light-04-ready-imported.jpg`
- `design-handoff/states/es-light-tab-backtest.jpg`
- `design-handoff/states/es-light-tab-data.jpg`
- `design-handoff/states/es-light-tab-events.jpg`
- `design-handoff/states/es-light-tab-journal.jpg`
- `design-handoff/states/es-light-tab-matrix.jpg`
- `design-handoff/states/es-light-tab-risk.jpg`
- `design-handoff/states/es-light-tab-time.jpg`
- `design-handoff/states/sim-07-loading.jpg`
- `design-handoff/states/sim-08-ready-live.jpg`
- `design-handoff/states/sim-09-offline-stale.jpg`
- `design-handoff/states/sim-10-failed-quota-cached.jpg`
- `evidence/live/live-BTC-USD-es.png`
- `evidence/live/live-BTC-USD.png`
- `evidence/live/live-ETH-USD.png`
- `evidence/live/live-coinbase.log`
- `evidence/live/live-twelvedata-AAPL.png`
- `evidence/live/live-twelvedata.log`
- `evidence/logs/e2e_adversarial_phase01.log`
- `evidence/logs/e2e_gold_xauusd.log`
- `evidence/logs/e2e_live_off_default.log`
- `evidence/logs/e2e_qa2_phase01.log`
- `evidence/logs/e2e_trading_studio.log`
- `evidence/logs/e2e_trading_studio_locales.log`
- `evidence/logs/e2e_trading_studio_reliability.log`
- `evidence/logs/e2e_twelvedata.log`
- `evidence/logs/qa_trading_studio.log`
- `evidence/logs/run_all_tests-branch.log`
- `evidence/logs/run_all_tests-main-57adc50e.log`
- `evidence/logs/test_adversarial_phase01.log`
- `evidence/logs/test_calendar_verification.log`
- `evidence/logs/test_independent_reference.log`
- `evidence/logs/test_indicator_parity.log`
- `evidence/logs/test_qa2_phase01.log`
- `evidence/logs/test_trading_core.log`
- `evidence/logs/test_trading_events.log`
- `evidence/logs/test_trading_journal.log`
- `evidence/logs/test_trading_twelvedata.log`
- `evidence/logs/visual_matrix.log`
- `evidence/sources/coinbase-market-data-terms.html.txt`
- `evidence/sources/fred-api-terms.extracted.txt`
- `evidence/sources/fred-api-terms.html.txt`
- `evidence/sources/nyse-hours-calendars.extracted.txt`
- `evidence/sources/nyse-hours-calendars.html.txt`
- `evidence/sources/twelvedata-terms.extracted.txt`
- `evidence/sources/twelvedata-terms.html.txt`
- `evidence/visual/da-dark-tablet-time.jpg`
- `evidence/visual/da-light-mobile-backtest.jpg`
- `evidence/visual/da-light-mobile-data.jpg`
- `evidence/visual/da-light-mobile-events.jpg`
- `evidence/visual/da-light-mobile-journal.jpg`
- `evidence/visual/da-light-mobile-matrix.jpg`
- `evidence/visual/da-light-mobile-risk.jpg`
- `evidence/visual/da-light-mobile-time.jpg`
- `evidence/visual/da-light-tablet-time.jpg`
- `evidence/visual/en-dark-desktop-backtest.jpg`
- `evidence/visual/en-dark-desktop-data.jpg`
- `evidence/visual/en-dark-desktop-events.jpg`
- `evidence/visual/en-dark-desktop-journal.jpg`
- `evidence/visual/en-dark-desktop-matrix.jpg`
- `evidence/visual/en-dark-desktop-risk.jpg`
- `evidence/visual/en-dark-desktop-time.jpg`
- `evidence/visual/en-dark-mobile-backtest.jpg`
- `evidence/visual/en-dark-mobile-data.jpg`
- `evidence/visual/en-dark-mobile-events.jpg`
- `evidence/visual/en-dark-mobile-journal.jpg`
- `evidence/visual/en-dark-mobile-matrix.jpg`
- `evidence/visual/en-dark-mobile-risk.jpg`
- `evidence/visual/en-dark-mobile-time.jpg`
- `evidence/visual/en-dark-tablet-time.jpg`
- `evidence/visual/en-light-desktop-backtest.jpg`
- `evidence/visual/en-light-desktop-data.jpg`
- `evidence/visual/en-light-desktop-events.jpg`
- `evidence/visual/en-light-desktop-journal.jpg`
- `evidence/visual/en-light-desktop-matrix.jpg`
- `evidence/visual/en-light-desktop-risk.jpg`
- `evidence/visual/en-light-desktop-time.jpg`
- `evidence/visual/en-light-mobile-backtest.jpg`
- `evidence/visual/en-light-mobile-data.jpg`
- `evidence/visual/en-light-mobile-events.jpg`
- `evidence/visual/en-light-mobile-journal.jpg`
- `evidence/visual/en-light-mobile-matrix.jpg`
- `evidence/visual/en-light-mobile-risk.jpg`
- `evidence/visual/en-light-mobile-time.jpg`
- `evidence/visual/en-light-tablet-time.jpg`
- `evidence/visual/es-dark-tablet-time.jpg`
- `evidence/visual/es-light-mobile-backtest.jpg`
- `evidence/visual/es-light-mobile-data.jpg`
- `evidence/visual/es-light-mobile-events.jpg`
- `evidence/visual/es-light-mobile-journal.jpg`
- `evidence/visual/es-light-mobile-matrix.jpg`
- `evidence/visual/es-light-mobile-risk.jpg`
- `evidence/visual/es-light-mobile-time.jpg`
- `evidence/visual/es-light-tablet-time.jpg`
- `evidence/visual/visual-matrix.csv`
