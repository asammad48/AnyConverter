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

## Update: support/resistance, indicator checklist, notice strip (methodology bias-1.1.0)

### Next confirmed resistance and support
- **Definition:** the nearest swing high above / swing low below the last close. "Confirmed" means 3 lower highs / higher lows on each side, so the level was knowable at that bar.
- **Shown with each level:** distance %, the times it was touched (swing points within 0.5 × ATR) and the confirmation time.
- **Chart:** dashed red (resistance) and green (support) lines.

### Used in the long/short reading
- **Structural end level:** the next confirmed support for an up-trend, or resistance for a down-trend, replaces "last swing low/high".
- **Room:** room in the trend's direction (to the next level) vs room to the trend end, given as a ratio.
- **Warnings:**
  - price within 0.5 ATR of the next level;
  - most indicator checks disagree with the bias.

### Indicator checklist (nine readings)
Each reading votes up, down or flat, or is n/a, with a summary:
- EMA 9 vs EMA 21;
- price vs EMA 50;
- price vs SMA 200 (needs 200 bars);
- MACD vs signal;
- RSI 14 (> 55 up, < 45 down; overbought ≥ 70, oversold ≤ 30 noted);
- stochastic %K vs %D (≥ 80 / ≤ 20 noted);
- +DI vs −DI;
- Bollinger %B (20, 2);
- OBV 10-bar change (n/a without volume).

### Research-only notice
The strip moved below the workspace; it is still on the page and still checked by the QA suite.

### Defect found and fixed
A Spanish/Danish translation fragment contained its own English source (`' neutral'` → `' neutrales'`). The page re-translated its own output forever and froze in Spanish and Danish. The summary word is now "flat", and the new guard `tests/trading/test_i18n_fragments.js` fails if any fragment can feed itself.

### Verification (logs in `evidence/logs/`)

| Suite | Result |
|---|---|
| `test_outlook` (adds brute-force support/resistance and checklist tests) | 10/10 |
| `test_i18n_fragments` | 1/1 |
| `e2e_binance` | 16/16 |
| All other trading suites | pass |
| QA with axe | 211/211 |
| Public axe | 18/18 |
| Visual matrix | 126/126 |

## Update: 31 default Binance pairs
- **The pairs:** BTC, ETH, SOL, BNB, XRP, ADA, DOGE, TRX, LINK, AVAX, DOT, LTC, BCH, XLM, SHIB, SUI, POL, UNI, ATOM, ETC, NEAR, APT, ARB, OP, PEPE, FIL, ICP, HBAR, AAVE, INJ and RENDER, all quoted in USDT. Coinbase BTC-USD and ETH-USD follow.
- **Checked live:** every pair was TRADING on Binance on 2026-12-18. TONUSDT was not, so it was left out.
- **New live check:** `live_binance_check.js` reads the list from `ui/app.js` and confirms each pair is trading and returns real 4h candles (11/11).
- **Loading:** only the pair a visitor opens is loaded.
- **Layout:** the watchlist scrolls (560 px tall, 300 px on narrow screens).
- **Visitors with a saved watchlist:** they keep their own list; the defaults only apply to new visitors or after "Erase all local data".
- **Tests:** e2e_binance 16/16; all other trading suites pass; QA with axe 211/211; public axe 18/18; visual 126/126.

## Update: divergence, multi-timeframe agreement, Supertrend, VWAP and volume profile (methodology bias-1.2.0)

### Divergence (RSI 14 and MACD line)
- **Method:** compares the last two confirmed swing highs or lows; the newer one must be within 40 bars.
  - **Bearish:** higher high with a lower reading.
  - **Bullish:** lower low with a higher reading.
- **Display:** the exact prices, readings and dates. A divergence against the current trend is highlighted as a warning.

### Multi-timeframe agreement
- **Method:** the trend direction of 1h, 4h, 1d and 1w, taken from the sign of the regime's EMA-spread trend group.
- **Display:** shown in the card, e.g. "1h ▼ · 4h ▼ · 1d ▼ · 1w ▼ (all agree)".
- **Bias rule:**
  - In a *transition*, the bias is lifted to "leaning long/short" only when **all** timeframes and at least **two thirds** of the indicator checks agree with the EMA direction.
  - A *range* (ADX < 20) is never lifted.
  - The reason is shown ("Why: …").

### Supertrend (10, 3)
- **Method:** Wilder ATR with ratcheting bands; it flips on a close through the active band.
- **Where it appears:** as a check (11 checks in total), in the card (direction, line, distance), and as an extra end level when it agrees with the trend.

### Anchored VWAP
- **Method:** VWAP anchored at the start of the current trend.
- **Where it appears:** as a check (price vs VWAP) and in the card.

### Volume profile
- **Method:** the last 200 bars in 24 bins, with volume spread by range overlap. It shows the POC (bin with most volume) and the 70 % value area.
- **Where it appears:** in the card, with "price inside/outside".

### Verification
- **`test_outlook` (16/16):**
  - Supertrend vs an independent step-by-step implementation;
  - VWAP by direct sum;
  - volume profile (POC, value-area share ≥ 70 %);
  - synthetic bearish and bullish divergences;
  - multi-timeframe labels;
  - the agreement rule on real recorded BTCUSDT data (transition → leaning short only with full agreement; a range never lifted).
- **`test_i18n_fragments`:** 1/1.
- **`e2e_binance`:** 16/16.
- **All other trading suites:** pass.
- **QA with axe:** 211/211.
- **Public axe:** 18/18.
- **Visual matrix:** 126/126.

## Fix: stale cached scripts after a release, inspector follows the chart timeframe, layout (2026-12-18)

### Problem reported by the owner
Live screenshots showed the old price header, no bias card, a two-row toolbar and "1h closed bars" with 30m selected.

### Root cause (verified on the live site)
- `_headers` caches `/assets/*` for a year as immutable, and the Trading Studio pages still loaded `app.js?v=20261217qa` and `trading-studio.css?v=20261217qa`.
- Cloudflare served the new files under those same URLs. A fresh browser therefore gets the new design, but any browser that had visited before keeps the old scripts next to the new HTML.
- The compute worker loaded its engine files with no version at all.

### Fix
- **Content version:** every Trading Studio asset URL now carries a content version (SHA-256 of all `assets/js/trading-intelligence/**` files and `trading-studio.css`, 10 hex characters). It is written by `tests/trading/stamp_asset_version.js` and checked by `tests/trading/test_asset_versions.js`; the test fails if any page is stale.
- **Worker:** it keeps the page's `?v=` and passes it on to its `importScripts`.

### Inspector follows the chart timeframe
- **Change:** every chart timeframe is now analysed (30m, 2h, 6h, 8h, 12h, 1M as well as 1h, 4h, 1d, 1w), so the inspector header, regime, bias card and support/resistance lines follow the selected timeframe. Timeframe agreement still uses 1h, 4h, 1d and 1w.
- **Test:** `e2e_binance` adds a check (17/17).

### Layout fixes found by inspecting the live site
- **Checklist:** it overflowed the inspector. Columns are now fixed with a wrapping vote column, and large values are shortened (1.28M).
- **Inspector height:** it scrolls inside the row on screens wider than 820 px instead of stretching the page and the watchlist.
- **Accessibility:** it is keyboard-focusable and labelled (`tabindex="0" role="region"`). axe flagged the scrollable region; it now passes.

### Screenshots
- `screenshots/live-before-fix-1880.png`: the live site in a fresh browser, before this fix.
- `screenshots/after-fix-1880-30m.png` and `screenshots/after-fix-390-30m.png`: the same layout with these fixes, using real Binance data with 30m selected.
