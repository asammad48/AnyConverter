# Adversarial and regression test results (correction cycle 2)

## Environment

| Item | Value |
|---|---|
| Machine | Cloud container, Intel Xeon @ 2.30 GHz, 4 vCPU, 15 GB |
| Node | v22.23.5 |
| Browser | Chromium 158 (Playwright, headless) |
| Static server | `npx serve` on localhost |
| Baseline | `git archive 89bd9a35`, served unchanged on a separate port |

## New suites

| Suite | Baseline 89bd9a35 | After | Log |
|---|---|---|---|
| `tests/trading/test_qa2_phase01.js` (engine; QA2-01…25 plus 07b and 08b) | **0 / 27** | **27 / 27** | `evidence/logs/qa2-core-BEFORE.log`, `qa2-core-AFTER.log` |
| `tests/trading/e2e_qa2_phase01.js` (Chromium; simulated provider) | **1 / 9** | **9 / 9** | `qa2-ui-BEFORE.log`, `qa2-ui-AFTER.log` |
| A2-01 direct check (`tests/trading/check_store_get_missing.js`) | `[object IDBRequest]` | `undefined` | `A2-01-store-get-missing.log` |
| `tests/trading/live_coinbase_check.js` (live, no mocks) | n/a | **23 / 23** | `evidence/live/live-coinbase.log` |

The one browser case that passes on the baseline is A2-01. There, a crash later in the same code path hid the symptom; the defect itself is shown by the direct check.

The tests assert computed values, not messages:
- exact counts of evaluated, skipped and assumed decisions;
- exact fills before and after a revision;
- exact benchmark value and exact log returns;
- exact NYSE trading-day counts;
- exact allocations and autopsy quantities;
- exported version values;
- browser trade count and net return equal to the Node engine.

## Existing suites, re-run after the corrections

| Suite | Result | Log |
|---|---|---|
| `test_trading_core.js` | 68 / 68 | `test_trading_core-AFTER.log` |
| `test_trading_journal.js` | 23 / 23 | `test_trading_journal-AFTER.log` |
| `test_trading_events.js` | 10 / 10 | `test_trading_events-AFTER.log` |
| `test_indicator_parity.js` (technicalindicators 3.1.0) | 13 / 13 | `test_indicator_parity-AFTER.log` |
| Cycle-1 adversarial, engine | 21 / 21 | `adversarial-c1-core-AFTER.log` |
| Cycle-1 adversarial, browser | 15 / 15 | `adversarial-c1-ui-AFTER.log` |
| `e2e_trading_studio.js` | 47 / 47 | `e2e_trading_studio-AFTER.log` |
| `e2e_trading_studio_locales.js` | 18 / 18 | `e2e_trading_studio_locales-AFTER.log` |
| `e2e_trading_studio_reliability.js` (security, offline, performance) | 10 / 10 | `e2e_trading_studio_reliability-AFTER.log` |
| `qa_trading_studio.js` with axe-core (WCAG 2.2 AA, automated) | 211 / 211 | `qa_trading_studio-AFTER.log` |
| `visual_matrix_phase01.js` (7 tabs × 3 languages × 2 themes × 3 sizes) | 126 / 126 | `visual_matrix-AFTER.log`, `evidence/visual/` |
| Site suite `node tests/run_all_tests.js` | 53 / 58 | `run_all_tests-AFTER.log` (see below) |
| `html-validate` (3 Trading Studio pages) | 30 `no-inline-style`, same as the baseline, no new rule | none |

## Site-wide failures (WP F4): all pre-existing, none in Trading Studio

| Suite | Root cause | Present on |
|---|---|---|
| Sitemap Integrity & Reciprocal Alternates | Reads `TOOL_INVENTORY_AND_COUNTS.json`, which is not in the repository; no commit ever contained it. `create_studio/REMAINING_WORK.md` asks for it to be recovered, not recreated. | baseline and `origin/main` |
| Sprint S29 Internal Links & Sitemap | same missing manifest (`ENOENT`) | baseline and `origin/main` |
| Sprint S30 Retrospective Ship (check 11) | same missing manifest | baseline and `origin/main` |
| Playwright Visual Regression (21 baselines) | `@playwright/test` is not installed (`MODULE_NOT_FOUND`; `npm install` not run), and the 21 reference images do not exist in the repository | baseline and `origin/main` |
| Multilingual Tool Names & Search (**new to this branch after the merge**) | `origin/main` commit `8ebab4d4` added Creative Studio to the tool catalog and translations (129 names). The test still expects 128. It fails identically on `origin/main` itself. | `origin/main` (and therefore the merged branch) |

## Changes to earlier tests (none weakened)

Each change replaces an assertion of defective behaviour with an assertion of the corrected behaviour, or makes a fixture valid under the stricter contract.

| File | Change | Why |
|---|---|---|
| `test_adversarial_phase01.js` D-05 | Fixture dataset hash `'aa'` replaced by a 64-hex value; ranges and score regime added. Assertions unchanged. | Schema 1.2 validates dataset references (QA2-20) |
| `e2e_adversarial_phase01.js` D-27 | `/USD: gross …/` became `/Currency USD … At acquisition cost 297.00/` | Exposure now has separate cost and market rows (QA2-24). The new assertion checks the value. |
| `e2e_trading_studio.js` Time machine | Waits for "re-checked" or "Nothing to verify". Adds the assertion that no ✓ claim is made when nothing could be checked. | QA2-05: the old flow expected a ✓ claim with zero evidence |
| `test_qa2_phase01.js` QA2-09 | Low-volatility fixture replaced by wide-range bars, with a precondition that the rules trade without a stop | The first fixture never produced an invalid stop. The baseline re-run with the new fixture fails with 28 negative-stop entries. |

## Performance (reliability suite, 5 runs, 10,000 × 1h bars, Chromium, 4 vCPU)

| Measure | Result | Budget |
|---|---|---|
| Worker compute (standard indicator set) | p50 79 ms / p95 81 ms | ≤ 2,000 ms |
| Import to evidence | p50 572 ms / p95 608 ms | none set |
| Longest main-thread task while switching horizons | 0 ms | ≤ 200 ms |
| Live Coinbase, Maximum history (40 requests, 11,971 bars) to usable workspace | 5.7 s | none set |
