# Compact chart header and position bias (2026-12-18)

Owner request: take less screen space, put the timeframes and status chips in the candle section, compress the quote, and show long/short positions, the trend range, and when the trend ends.

## Layout
- **Toolbar:** a single row (market, pair search, Add, Import CSV, history, Refresh, Save snapshot). The market picker no longer stretches.
- **Chart panel header:**
  - line 1: pair, last price, change vs the previous bar (with ▲/▼), and the timeframe buttons on the right;
  - line 2: source, quote currency, session and the Binance 24 h statistics in compact form ("Vol 1.23B USDT · 4.54M trades");
  - line 3: the polling and live-stream status chips.
- **Kept out of the header:** adjustment and price basis are in the tooltip and in Data & sources.

## Position bias (regime.outlook, methodology bias-1.0.0)
Deterministic, from closed bars of the decision horizon. Shown at the top of the evidence inspector in EN/ES/DA.

- **Bias:**
  - **Long** / **Short** when the regime is trend-up / trend-down (ADX ≥ 25 and EMA spread ≥ 0.3 ATR);
  - **Leaning long / short** in a transition where EMA direction and composite score agree (|score| ≥ 0.2);
  - otherwise **No clear bias**. It is never forced.
- **Trend:** start of the current EMA 9/21 run, bars, high–low range, % move.
- **Ends if:** closing prices on the next closed bar that would end the trend. The nearest is shown first:
  - the EMA 9/21 cross price, solved exactly from the EMA recursions;
  - the last swing low or high;
  - a 2×ATR trailing level.
- **Strength:** ADX (weak < 20 ≤ moderate < 25 ≤ strong).
- **History:** median and 75th percentile of past completed trend lengths in the same data, labelled "past behaviour, not a forecast".
- **Stated on screen:** no indicator can tell *when* a trend will end. No dates, targets or buy/sell instructions are given.

## Verification (logs in `evidence/logs/`)

| Suite | Result |
|---|---|
| `test_outlook.js` (independent EMA; exact flip price checked by simulation; mirror case; flat market gives no bias; duration history recount) | 8/8 |
| `e2e_binance.js` (adds bias card EN/ES/DA, compact quote) | 16/16 |
| Other trading suites | all pass |
| QA with axe (phone widths included) | 211/211 |
| Public-configuration axe | 18/18 |
| Visual matrix | 126/126 |
| Live Binance browser check | 5/5 |
| Site suite | 53/58, identical to main |

## Test fixes (behaviour unchanged)
- `e2e_trading_studio` checks the forming-bar label on the native 1h chart: in the first hour of each 4-hour slot there is no forming aggregated 4h bar.
- The Binance mocks shift recorded candles in whole 4-hour slots, so the newest one is always the forming candle.
