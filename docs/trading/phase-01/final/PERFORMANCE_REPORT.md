# Performance report

**Reference machine:** cloud container, Intel Xeon @ 2.30 GHz, 4 vCPU, 15 GB RAM. Chromium 158 (Playwright, headless). Local static server. Not a consumer desktop: figures are indicative.

| Measure (Phase 01 budget) | Result | Source |
|---|---|---|
| Cached indicator compute, 10,000 × 1h bars, standard set (≤ 2 s) | p50 115 ms / p95 147 ms (5 runs) | `evidence/logs/e2e_trading_studio_reliability.log` |
| Import of 10,000 bars to evidence shown | p50 895 ms / p95 1,156 ms | same |
| Longest main-thread task while switching horizons (≤ 200 ms) | 66 ms | same |
| Live Coinbase load, Standard history (1,500 bars) | 1.5 s; measured round trip 529 ms | `evidence/live/live-coinbase.log` |
| Live Twelve Data load, AAPL (demo key) | completes; round trip in log | `evidence/live/live-twelvedata.log` |
| Fallback without Web Workers | capped at 5,000 bars per horizon (analysis) and 20,000 bars (backtest), chunked | cycle-1 D-16 |

**Variation across runs in this cycle:** p95 compute 81–147 ms and longest task 0–66 ms, as the container is shared.

**Initial usable cached workspace (≤ 3 s):** not separately measured with a warm cache on reference hardware. **NOT VERIFIED** as a standalone figure.

**Not measured:** low-memory devices, physical phones, Firefox and WebKit.
