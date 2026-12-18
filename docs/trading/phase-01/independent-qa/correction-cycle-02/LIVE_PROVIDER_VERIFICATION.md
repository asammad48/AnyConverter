# Live provider verification (WP F5, F6)

**Rule applied:** no intercepted or simulated responses count here. The browser suites simulate the provider only to create exact conditions, such as a revised candle or a 429; those results are in `ADVERSARIAL_TEST_RESULTS.md`, not here.

## Run (2026-12-17 17:25 UTC, Chromium 158, cloud container through the environment's HTTPS proxy)

`NODE_USE_ENV_PROXY=1 BASE_URL=… EVIDENCE_DIR=… node tests/trading/live_coinbase_check.js` gave **23 / 23 PASS** (`evidence/live/live-coinbase.log`, screenshots `live-*.png`).

| Check | BTC-USD (EN) | ETH-USD (EN) | BTC-USD (ES) |
|---|---|---|---|
| Live load, all provider requests HTTP 200, no page errors | PASS (5 requests) | PASS | PASS |
| Freshness chip states the measured candle age | "Polled · last candle closed 26 min ago" | same | "Consultado · última vela cerrada hace 26 min" |
| Last closed 1h candle (2026-12-17 16:00 UTC) vs exchange | identical: O 45,480.89 H 45,841.00 L 45,422.62 C 45,722.10 | identical: O 1,465.28 H 1,483.71 L 1,463.22 C 1,479.09 | identical |
| Last closed 1d candle (2026-12-16) vs exchange | identical: O 44,237.80 H 45,191.69 L 42,450.00 C 43,982.33 | identical: O 1,379.03 H 1,412.82 L 1,302.68 C 1,358.70 | identical |
| Data tab: provider, measured round trip, history budget | PASS (≈ 330–580 ms) | PASS | PASS |

## History persistence on live data (F6)

A load, then a full page reload and second load (same browser profile, real Coinbase data):
- **First observation kept** for **897 of 897** older closed 1h candles.
- **Last observation moved forward** for 897 of 897.
- **0 candles** came back with different values in this window. No revision was observed live, so live revision handling is verified only by the simulated-provider browser test (QA2-01/02/04) and the engine tests. That is stated, not claimed as live.

## Live history budget

`live_coinbase_history_budget.js` with the Maximum preset (`evidence/live/live-history-maximum.log`):
- 40 requests, all HTTP 200;
- 8,971 × 1h and 3,000 × 1d bars;
- 1h coverage 100 % (8,971 of 8,971 expected slots);
- no page errors;
- usable in 5.7 s.

## Restore and erase

Simulated provider only (browser test QA2-01/02/04): the export holds the exact versions, erase removes them, and restore brings them back. Running this against live data would only replace the simulated values with live ones; the code path is the same.

## Not verified live

- **Network and browser:** a residential network or another region; browsers other than Chromium.
- **A live provider revision of a closed candle:** none occurred during the run.
- **Second asset class:** BLOCKED_EXTERNAL. A licensed equities source usable from a browser without a backend has not been chosen (owner decision). The scope has **not** been reduced: the two-asset-class target remains unmet, not complete.
