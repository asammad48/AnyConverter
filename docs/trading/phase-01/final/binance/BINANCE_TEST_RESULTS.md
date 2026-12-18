# Binance test results (2026-12-18)

All logs are in `evidence/logs/`. **LIVE** means real network calls to Binance. **RECORDED** means real Binance responses saved today and replayed (`tests/trading/fixtures/binance_recorded_20261218.json`). **SIMULATED** means hand-built responses or a fake WebSocket. Simulated results are never presented as live verification.

## Live API verification (real network)

`live_binance_check.js`: **10/10**.

| Check | Result |
|---|---|
| Trading spot pairs from exchangeInfo | 1,387 pairs; BTC quoted in 15 assets; BTCUSDT and BTCUSDC quotes correct |
| 4h OHLCV, quote volume, trade count and taker volumes vs raw `/api/v3/klines` | 499 closed bars identical; the forming candle is excluded, since it changes between requests |
| Pagination: 2,500 × 1h | 3 requests; contiguous; no duplicates; equal to independent `startTime` pages |
| Alignment | all 10 intervals aligned (UTC multiples, Monday weeks, 1st-of-month months); Binance close = our close − 1 ms |
| Forming candle | `provisional`; excluded by `closedAsOf` |
| Aggregation parity | 2h/4h/6h/8h/12h from native 1h, and 1w/1M from native 1d, equal Binance native bars (OHLC and trades exact) |
| 24 h ticker, price, depth, trades | documented shapes; book not crossed |
| Unknown symbol | `notfound` ("Invalid symbol.") |
| Request weight | read from headers; 134 of 6,000 during the full check |
| WebSocket stream | opened; 4 events in 9 s; stopped cleanly |

`live_binance_browser_check.js` (Chromium, real network, Binance on in the test browser): **5/5**.
- CORS: `Access-Control-Allow-Origin: *` for `Origin: https://anyconverter.io`.
- Real BTCUSDT candles and 24 h statistics load in the page.
- The real stream connects and updates the forming candle.
- 1M and 8h render.
- No page errors.
- Screenshot: `evidence/live-binance-browser.png`.

**Deployment-environment CORS:** the production origin cannot be served from this environment. Binance's wildcard CORS header is origin-independent, and the page CSP in `_headers` allows exactly `https://data-api.binance.vision` and `wss://data-stream.binance.vision`. A check on the deployed site is listed in the release plan.

## Deterministic tests

| Suite | Kind | Result |
|---|---|---|
| `test_binance.js`: paging maths, duplicates, close-time rejection, quote lookup, 429/418/451/403, retries, weight guard, release switch, stream URL, dedupe, backoff, fallback, stale, normalized series | SIMULATED | **14/14** |
| `test_timeframes.js`: 2h–12h and 1M aggregation vs independent grouping, partial buckets, leap months, gap counting, NYSE months and slots, annualisation | independent arithmetic | **9/9** |
| `test_indicator_parity.js` with `TIS_PARITY_DATA=binance`: 13 indicators vs the technicalindicators library on 1,000 real BTCUSDT 4h candles | RECORDED | **13/13** (max diff ≤ 7.3e-11; RSI ≤ 0.005 reference rounding) |
| `e2e_binance.js`: source selector; pair search (exchangeInfo, names, distinct quotes, refusal); load with exact candle; 10 timeframes; stream update, dedupe, closed → REST; reconnect; backtest not interrupted; symbol switch; Data panel with book and trades; snapshot verify; normalized export; export, erase and restore; 429; 451 and network fallback; Extended paging; ES/DA | RECORDED and mock WebSocket | **15/15** |

## Regression (existing functionality)

| Suite | Result |
|---|---|
| Engine | core 68, journal 23, events 10, adversarial 21, QA2 27, Twelve Data 5, calendar 6, independent reference 10, parity 13/13 |
| Browser | e2e 47, locales 20, reliability 10, adversarial 15 (D-21 now selects the 1h chart explicitly; its assertion is unchanged), QA2 9, Twelve Data 5, rollback (live off) 9, gold 6, dashboard and search 13, CSP 4 (expects the Binance market-data-only hosts and still blocks other hosts) |
| Live Coinbase and Twelve Data | all checks passed |
| QA with axe | 211/211 (after fixing timeframe-button overflow on phones) |
| Public-configuration axe | 18/18 |
| Visual matrix | 126/126 |
| Site-wide suite | **53/58, identical to main** (the same five pre-existing failures) |

## Not tested

- Firefox, WebKit, physical devices and screen readers (environment; deferred).
- Regional blocking from real restricted countries: simulated only.
- The deployed CSP header.
