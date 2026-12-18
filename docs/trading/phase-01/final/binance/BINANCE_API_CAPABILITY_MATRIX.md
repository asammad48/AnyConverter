# Binance API capability matrix (spot, public market data, no key)

**Hosts:**
- REST: `https://data-api.binance.vision` (market-data-only host, per Binance's official docs);
- stream: `wss://data-stream.binance.vision`.

**Never used:** account endpoints, API keys, secrets, `api.binance.com`, futures or derivatives.

| Endpoint | Used for | Weight | Verified live (2026-12-18) | Adapter function |
|---|---|---|---|---|
| `GET /api/v3/exchangeInfo?permissions=SPOT&symbolStatus=TRADING&showPermissionSets=false` | Trading spot pairs (symbol, base, quote), cached 24 h on the device | 20–36 | 1,387 trading pairs; about 2.6 MB, about 54 KB compressed | `binanceSymbols` |
| `GET /api/v3/exchangeInfo?symbol=X` | Quote asset of one pair; unknown pair → `notfound` | 2 | yes (BTCUSD = USD, BTCUSD1 = USD1) | inside `binanceCandles` |
| `GET /api/v3/klines` (limit ≤ 1,000, `endTime` paging) | Candles 30m, 1h, 4h, 1d (native); all ten intervals supported | 2 | OHLCV, quote volume, trades and taker volumes identical to raw responses; pagination; alignment of all 10 intervals | `binanceCandles` |
| `GET /api/v3/ticker/24hr` | 24 h change, high, low, quote volume, trade count | 2 | yes | `binanceTicker24h` |
| `GET /api/v3/ticker/price` | Latest price | 2 | yes | `binancePrice` |
| `GET /api/v3/depth` (limit 5–100) | Order book on demand (Data tab) | 5+ | yes; book not crossed | `binanceDepth` |
| `GET /api/v3/trades` (limit ≤ 100) | Recent trades on demand | 25 | yes | `binanceTrades` |
| `wss://…/ws/<symbol>@kline_<interval>` | Forming candle only; closed candles always re-read over REST | 0 | connected, events received | `binanceStream` |

## Timeframes

| Timeframe | Source on Binance | Verification |
|---|---|---|
| 30m, 1h, 4h, 1d | native klines | identical to raw responses |
| 2h, 6h, 8h, 12h | aggregated from native 1h (8h and 12h from 4h in the app) on the 24/7 UTC calendar | equal to Binance's native 2h…12h: 499/249/166/124/83 closed bars compared, OHLC and trade counts exact, volumes within float tolerance |
| 1w (Monday 00:00 UTC), 1M (1st 00:00 UTC) | aggregated from native 1d | equal to native 1w (142 bars) and 1M (32 bars) |

Default research timeframe: **4h**. No 1m, 5m or 15m timeframes and no trading recommendations.

## Limits and error handling

| Situation | Behaviour |
|---|---|
| Request weight | `X-MBX-USED-WEIGHT-1M` is tracked. At 80 % of 6,000 per minute the adapter waits instead of sending. Normal use: about 8 per poll, 134 during the full live check. |
| HTTP 429 | No retry. `Retry-After` is honoured; every Binance call is refused locally until it passes; cached candles stay usable. |
| HTTP 418 (IP ban) | Reported as banned; nothing is sent until it ends. |
| HTTP 451 / 403 | "Not available from your location"; never worked around; explicit, labelled Coinbase fallback offered. |
| Network error or 5xx | At most 3 attempts with 0.5 s and 1 s backoff, then a clear error with the fallback. |
| Stream closed | Reconnect after 1, 2, 4 … 60 s (at most 8 times in a row), then REST polling only ("Live stream unavailable"). |
| Stream silent 30 s | Marked "stale", then reconnected. |
| Stream event order | Events not newer than the last one seen are ignored (no duplicates). |

## Instrument identity

- The instrument is the Binance **symbol**.
- The quote asset (USDT, USDC, FDUSD, USD, USD1, EUR, BTC …) comes from Binance and is part of the instrument.
- BTCUSDT, BTCUSD (Binance) and BTC-USD (Coinbase) are three different instruments; candles from different venues are never combined.

## Not implemented (by design)

- Futures, perpetuals and options. Funding rates and open interest are research candidates only (`BINANCE_INTEGRATION_REPORT.md`).
- Historical archive ingestion (`data.binance.vision`): investigated, not wired.
