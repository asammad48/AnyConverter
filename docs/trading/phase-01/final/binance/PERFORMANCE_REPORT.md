# Performance: Binance integration

**Measurement setup:** cloud container, 4 vCPU, headless Chromium; real Binance network from this environment; 3 runs each.

**Log:** `evidence/logs/perf_binance.log` (script `tests/trading/perf_binance.js`).

| Measure | Result |
|---|---|
| Click BTCUSDT → evidence shown, Standard history (4 series × ≤ 900 bars, 4 requests in parallel) | median **1.50 s** (1.44 / 1.50 / 1.72) |
| Same, Extended history (3,000 intraday bars; 11 requests) | median **1.87 s** (1.86 / 1.87 / 2.35) |
| Before parallelising the four series (first measurement, same day) | 2.19 s Standard, 4.20 s Extended |
| Pair list (exchangeInfo, about 54 KB compressed), first load; afterwards cached 24 h | 0.35 s |
| Longest main-thread task within 6 s of a live load with the stream connected | 81 ms (budget 200 ms) |
| Aggregating 9,000 hourly bars into 2h, 4h, 6h, 8h and 12h (Node) | 155 ms |
| Request weight: initial Standard load / each 60 s poll | about 8 / about 8 (limit 6,000 per minute) |
| Stream UI updates | throttled to at most one redraw per second; analysis is not re-run |

**Regression:** existing performance budgets are unchanged (`../PERFORMANCE_REPORT.md`; reliability suite 10/10).

**Not measured:** low-end phones, Firefox and Safari.
