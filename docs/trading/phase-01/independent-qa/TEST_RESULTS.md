# Test results

Environment:
- Container: Linux, Intel Xeon @ 2.30 GHz, 4 vCPU, 15 GB RAM.
- Software: Node v22.23.5; Chromium 158 (headless, Playwright).
- Server: a static server on localhost (`npx serve` / `python3 -m http.server`).
- Baseline: `00ce37e3`, served unchanged from `git archive` on a separate port.

## Adversarial suites (new in this cycle)

| Suite | Before (baseline) | After |
|---|---|---|
| `tests/trading/test_adversarial_phase01.js` (Node) | 0 / 20 pass | **21 / 21** pass (adds A-01) |
| `tests/trading/e2e_adversarial_phase01.js` (Chromium) | 2 / 15 pass | **15 / 15** pass |
| A-01 memory-fallback check | FAIL | PASS |

The two UI cases that passed on the baseline were investigated:
- **D-12:** masked by D-13. The isolated D-12b fails before and passes after.
- **D-22 (UI):** the baseline already rendered a one-bar file without page errors. The core-level D-22 failed and was fixed.

Logs: `evidence/logs/adversarial-core-BEFORE.log`, `adversarial-core-AFTER.log`, `adversarial-ui-BEFORE.log`, `adversarial-ui-AFTER.log`, `A-01-BEFORE.log`, `A-01-AFTER.log`.

## Existing suites (after the corrections)

| Suite | Result | Log |
|---|---|---|
| `test_trading_core.js` | 68 / 68 | `evidence/logs/test_trading_core-AFTER.log` |
| `test_trading_journal.js` | 23 / 23 | `test_trading_journal-AFTER.log` |
| `test_trading_events.js` | 10 / 10 (one FRED/ALFRED case added) | `test_trading_events-AFTER.log` |
| `test_indicator_parity.js` (reference library via `TIS_REF_MODULE`) | 13 / 13 | `test_indicator_parity-AFTER.log` |
| `e2e_trading_studio.js` (Chromium) | 46 / 46 | `e2e_trading_studio-AFTER.log` |
| `e2e_trading_studio_locales.js` | 18 / 18 | `e2e_trading_studio_locales-AFTER.log` |
| `e2e_trading_studio_reliability.js` | 10 / 10 | `e2e_trading_studio_reliability-AFTER.log` |
| `qa_trading_studio.js` with axe-core (WCAG 2.2 AA) | 211 / 211, 0 not tested | `qa_trading_studio-AFTER.log` |
| `visual_matrix_phase01.js` (new) | 126 / 126 | `visual_matrix-AFTER.log`, `evidence/visual/visual-matrix.csv` |
| Site suite `node tests/run_all_tests.js` | 54 / 58, same as the baseline | `run_all_tests-AFTER.log` |
| `live_coinbase_check.js` (live, no mocks) | 21 / 21 | `evidence/live/live-coinbase.log` |
| `live_coinbase_history_budget.js` (live, Maximum preset) | 40/40 requests 200; 100 % coverage | `evidence/live/live-history-maximum.log` |
| `html-validate` on the 3 Trading Studio pages | 30 `no-inline-style` findings, same as the baseline, none new | — |

The four site-suite failures are present on the baseline and are outside Trading Studio:
- Sitemap integrity
- S29 internal links and sitemap
- S30 retrospective
- Playwright visual-regression baselines

## Changes to existing tests (none weakened)

Each change replaces an assertion of the old, defective behaviour with an assertion of the corrected behaviour.

| File | Old assertion | New assertion | Defect |
|---|---|---|---|
| `test_trading_core.js` | fixture bars implicitly "available at close" | fixture declares `availableAtClose: true` (it models a source that documents this) | D-01 |
| `test_trading_core.js` | `walkForward(...)` returns an array | returns `{ok, errors, folds}`; same partition values checked | D-08 |
| `test_trading_journal.js` | same as the core fixture | `availableAtClose: true` | D-01 |
| `e2e_trading_studio.js` | chip text "Delayed" | chip states "Polled · last candle closed … ago" | D-21 |
| `e2e_trading_studio.js` | export schema `tis-export-1.0`; notice "Imported N records" | `tis-export-2.0`; "Restored N records" | D-11/D-12 |
| `e2e_trading_studio.js` | Time machine on an imported file "✓ Every bar used" | strict mode excludes the unknown-availability bars; assumption mode passes the independent re-check and states the assumption (two assertions instead of one) | D-01/D-02/D-04 |
| `e2e_trading_studio.js` | `#j-cash`, `#j-stmt`, "Realized P&L (before fees) +25.00" | `#j-cash-USD`, `#j-stmt-USD`, per-currency row "USD +25.00 2.30" | D-09 |
| `e2e_trading_studio.js` | position row "TESTCSV 3 99" | row with currency and a mark: "TESTCSV USD 3 99 <mark> (" | D-09 |
| `e2e_trading_studio.js` | second CSV import without currency | import declares `USD` (unknown currency is no longer assumed) | D-09 |
| `e2e_trading_studio_reliability.js` | "Delayed" after reconnect; "Cached (historical)"; "Unsupported file" | "Polled"; "Cached ·" chip or "marked as cached"; "unsupported file … Nothing was changed" | D-21, D-11 |

## Performance (P1 budget: 10,000 bars ≤ 2 s; no main-thread task > 200 ms)

From `e2e_trading_studio_reliability-AFTER.log` (5 runs, 10,000 × 1h bars, Chromium 158, 4 vCPU):

| Measure | Result |
|---|---|
| Worker compute (standard indicator set) | p50 76 ms / p95 88 ms (earlier run this cycle: 91 / 123 ms) |
| Import to evidence shown | p50 434 ms / p95 493 ms (earlier: 484 / 608 ms) |
| Longest main-thread task while switching horizons | 0 ms (earlier: 52 ms; budget 200 ms) |
| Live Coinbase, Maximum history (40 requests, 11,971 bars) | 3.8 s to usable workspace |

Fallback without workers is bounded at 5,000 bars per horizon (analysis) and 20,000 bars (backtest).

## Browsers and assistive technology

| Target | Status |
|---|---|
| Chromium desktop and mobile emulation (390, 768/820, 1280/1440/1920 px) | PASS |
| Firefox desktop | **NOT_TESTED**: Playwright Firefox is not installed here, and the system package is a snap stub that cannot run in this container. |
| Safari / WebKit, physical iOS/Android devices | **NOT_TESTED**: no WebKit build or devices available. |
| Screen readers (NVDA, VoiceOver, TalkBack) | **NOT_TESTED**. Automated axe checks, keyboard tab order, ARIA names and live regions pass in Chromium. |
