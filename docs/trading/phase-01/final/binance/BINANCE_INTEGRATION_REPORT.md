# Binance market data integration (Phase 01)

> **Update 2026-12-18:** Binance is switched **ON** for the public site by owner decision, before Binance's written reply (see `BINANCE_DATA_RIGHTS_REVIEW.md`).
>
> **Changes made with the switch:**
> - The pair list now loads only when a visitor starts a pair search, not on every page view.
> - The watchlist note and FAQ name Binance as a source.
>
> **Defect found and fixed:** restoring a backup rejected Binance watchlist entries (the backup validator in `storage/store.js` did not list the new source). It was found by the gold suite and fixed, and `e2e_binance.js` now restores a backup that really contains Binance pairs.
>
> **Re-verified on the final tree:**
> - every suite passes;
> - QA with axe 211/211; public axe 18/18; visual matrix 126/126;
> - live Binance 10/10, live browser 5/5, live Coinbase and Twelve Data pass;
> - site suite 53/58, identical to main.
>
> The status line below describes the state before this decision.


**Status: IMPLEMENTED AND VERIFIED IN DEVELOPMENT. PUBLIC ACTIVATION BLOCKED** pending data rights and regional availability (`BINANCE_DATA_RIGHTS_REVIEW.md`).
- The release switch `LIVE_DATA_ENABLED.binance` is `false`.
- Visitors see no Binance option, and the homepage, search and marketing do not mention Binance.
- Coinbase, Twelve Data and CSV import are unchanged.
- Phase 02 has not been started.

## What was built

### Provider architecture (`assets/js/trading-intelligence/providers/providers.js`)

**One provider contract for all four sources** (Binance, Coinbase, Twelve Data, CSV import). Each returns:
- `bars[]` (the MarketBar contract) plus `gaps`, `invalid`, `conflicts` and `coverage`;
- a `source` record: id, name, venue, price basis, session, adjustment, `dataStatus`, request and receive times, round trip, newest candle and its status, pages, budget, timestamp note.

**Binance adapter:**
- `binanceSymbols`, `binanceCandles` (1,000 per request, `endTime` paging, duplicate removal, close-time check), `binanceTicker24h`, `binancePrice`, `binanceDepth`, `binanceTrades`, `binanceStream`, `binanceStatus`.
- No keys or account access.

**Release switch** (one frozen constant, no runtime override):

```js
LIVE_DATA_ENABLED = { binance: false, coinbase: true, twelvedata: true }
```

The adapters refuse to run while their source is off.

### Instrument identity
- The Binance symbol is the instrument; the quote asset is read from Binance, never guessed from the symbol text. Binance lists BTCUSD (USD), BTCUSD1 (USD1), BTCU (U) and BTCUSDS (USDS) as separate pairs.
- The displayed name is `BASE/QUOTE` and the currency is the quote asset (USDT ≠ USD).
- Venues are never merged: Binance BTCUSD and Coinbase BTC-USD are separate watchlist entries and separate caches.

### Timeframes (all sources)
- 30m, 1h, **2h**, 4h, **6h**, **8h**, **12h**, 1d, 1w and **1M** (calendar month: real 28–31-day UTC months).
- NYSE monthly bars run from the first session to the last.
- Annualisation: 2h 4,380; 6h 1,460; 8h 1,095; 12h 730; 1M 12 on 24/7 markets. On NYSE: 2h 1,008, 6h 504, 1M 12.
- **4h is the default chart timeframe.** Decision horizons stay 1h/4h/1d/1w; other chart timeframes show the nearest decision horizon's evidence, with a note.
- No 1m, 5m or 15m.

### Historical data
- History presets: Standard 900, Extended 3,000, Maximum 9,000 intraday bars, with progress, cancellation and the existing cache.
- **Cache:** the merge keeps `firstObservedAtUtc` and revision versions; duplicate and gap detection are unchanged.
- **Incomplete candles:** forming candles are `provisional`. They are excluded from aggregates, analysis, backtests (`closedAsOf`) and evidence.

### Live updates
- REST polling every 60 s.
- The WebSocket kline stream updates the **forming candle only**. A streamed close triggers a REST refresh, so confirmed history always comes from REST.
- The status chip shows connecting, open, reconnecting (with the attempt number), stale, or unavailable with polling.
- Reconnection: bounded backoff of 1–60 s, at most 8 attempts, then polling. Duplicate and out-of-order events are ignored.
- Rate limits: `Retry-After` is honoured; 418 bans are honoured.
- Regional block (451/403): a clear message and an explicit, labelled Coinbase fallback ("different exchange, quoted in USD not USDT"). Nothing switches silently.
- Running backtests are never interrupted: they run on a separate job channel and stream updates do not re-run analysis.

### User interface (EN / ES / DA)
- Binance is the first option in the market picker ("preferred crypto source"), with a pair search over the live pair list. Asset names are searchable: Bitcoin, Ethereum, Solana, BNB, XRP, Cardano, Dogecoin and others.
- Default watchlist: BTCUSDT and ETHUSDT first.
- The quote area shows a 24 h statistics line.
- Data tab panel: pairs, request weight, stream status, and an on-demand order book and recent trades view.
- All of this is shown only when Binance is switched on.

### Works with every research module
Every module reads the same MarketBar contract, so Binance bars flow into all of them: charts, indicators, regime matrix, multi-timeframe matrix, risk lab, backtest, walk-forward, Evidence Time Machine, journal, Trade Autopsy, snapshots, and export/restore.

- **Tested with Binance data** (`e2e_binance.js`): charts on all 10 timeframes, indicators and the regime inspector, backtest (ledger reconciles), snapshot hash verification, normalized export, and export/erase/restore.
- **Not run on Binance data specifically:** risk lab, walk-forward, Time Machine, journal and autopsy. They consume the identical contract and are covered by the existing suites.

### Prepared for later AI phases (nothing trained, no GenAI)
- `B.normalizedSeries(bars)` produces schema `tis-market-series-1.0`. One row per expected slot holds OHLCV, quote volume, trade count, taker-buy volumes, open and close times, availability, first and last observation, version, source and status.
- Missing slots are explicit null rows; forming bars are flagged; `market: 'spot'`.
- Data tab button: "Export normalized series (JSON)".
- Aggregated bars sum the provider extras exactly, or omit them.

### Other fixes found during this work
- The chart's time-axis labels overlapped on phones; they now fit the width.
- Ten timeframe buttons overflowed at 320–390 px; they now wrap.
- The live-off messages and the symbol placeholder were translated after load.

## Historical archive (data.binance.vision): investigation only

- **Layout:** `data/spot/{daily,monthly}/klines/<SYMBOL>/<interval>/<SYMBOL>-<interval>-YYYY-MM.zip` with `.CHECKSUM`. A downloaded BTCUSDT 1h 2025-01 file matched its SHA-256. BTCUSDT 1h monthly files go back to 2017-08.
- **Timestamps:** from 2025, spot archive timestamps are in **microseconds** (16 digits); REST uses milliseconds. Any ingestion must normalise them.
- **Licence:** **CC BY-NC-SA 4.0, non-commercial** (Vision Dataset Terms). Suitable only for non-commercial research and model training unless Binance grants a commercial licence.
- **Futures data:** the archive holds futures data (`data/futures/um/monthly/fundingRate`, `klines`, `markPriceKlines`, `premiumIndexKlines`, …). Funding rates and open interest are **candidates** for later feature engineering, kept strictly separate from spot. Not implemented.

## Remaining restrictions

1. Data rights: a non-commercial licence only; commercial use needs a written licence (owner decision).
2. Regional availability by country is not verified.
3. Firefox, Safari, physical devices and screen readers have not been tested (unchanged deferred obligations).
4. The deployed CSP header can only be checked after deployment.
