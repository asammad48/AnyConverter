# Stock data provider: Twelve Data (visitor's own API key)

**Added:** 2026-12-18, at the owner's request, to cover live US and international stocks.

## Why Twelve Data

Trading Studio needs a provider that meets four conditions:
- (a) returns OHLCV candles for US and international exchanges;
- (b) can be called directly from the browser (CORS), because CLAUDE.md allows no backend;
- (c) lets the analysis engines read the data, so a display-only embed such as a TradingView widget does not qualify;
- (d) is usable on a public site.

Twelve Data meets (a), (b) and (c). Condition (d) is met by **each visitor using their own key** under their own Twelve Data plan and terms: the site holds no key and does not redistribute data.

The alternatives checked:

| Provider | Why not chosen |
|---|---|
| Alpha Vantage, Finnhub, FMP, EODHD | Intraday or international data only on paid plans, and some send no browser-access (CORS) headers |
| TradingView widgets | Display-only |
| Yahoo Finance, Stooq | Personal use only; Stooq's free data ends on 2027-01-01 |

## How it works

| Topic | Behaviour |
|---|---|
| Ids | `AAPL` (US) or `SYMBOL:EXCHANGE`, for example `VOD:LSE` or `SAP:XETR`. Add them with the toolbar's market select set to "Stocks (Twelve Data)". |
| Key | Entered in Data & sources and stored in IndexedDB under a `secret\|` key. It is **never exported, never restored from a file**, and removed by "Erase all local data". It is sent only to `api.twelvedata.com`, in the `Authorization: apikey …` header, never in a URL. "Check key" uses `/api_usage`, which spends no market-data credit. |
| Calendars | US listings (NYSE, NASDAQ and other US venues) use the verified NYSE calendar: regular-session slots only (extended-hours rows are refused, not forced into a slot), holidays, early closes and gap detection. 4h and 1w are built on that calendar. **Other exchanges:** sessions as returned by the provider. Their calendar is not verified here, so gaps and coverage are not assessed and volatility is not annualized. The UI says so; 4h and 1w are fetched from the provider. |
| Adjustment | Split-adjusted, not dividend-adjusted. Checked live: AAPL's close on 2020-08-28 is 124.8075, which is the unadjusted 499.23 ÷ 4. |
| Availability | No per-bar publication time is given. Bars are known from when this app received them (first observation), the same as Coinbase. Revisions are versioned. |
| Budget | Client throttle of 8 requests a minute by default (adjustable to the visitor's plan). Daily use is counted on the device. Polling every 5 minutes only while the page is visible, and it pauses 20 requests before the 800-a-day free limit. A load uses 2 requests for US listings and 4 for others. |
| Errors | missing key, refused key, rate limit, unknown symbol, empty series, network: each has its own message |

## Verification

- **Unit tests** (`tests/trading/test_trading_twelvedata.js`, simulated fetch): request shape; key only in the header; NYSE vs provider calendar; errors; key never exported or restored. **5/5.**
- **Browser** (`tests/trading/e2e_twelvedata.js`, simulated provider): no-key message, save and check key, US stock (1h + 1d fetched), London stock (4 timeframes; calendar not verified), export without the key. **5/5.**
- **Live** (`tests/trading/live_twelvedata_check.js`, real browser, Twelve Data's public `demo` key) on 2026-12-18: **7/7.**
  - The key is accepted from the browser. CORS allows the `Authorization` header (`access-control-allow-headers` includes Authorization; `access-control-allow-origin: *`).
  - AAPL loads on the NYSE calendar.
  - The chart's last closed daily bar equals Twelve Data's own response.
  - No key appears in any URL, and none in the export.
  - Log: `docs/trading/phase-01/evidence/twelvedata/live-twelvedata.log`.

## Not verified

- International symbols live. The public `demo` key serves only a few US symbols, so London, Frankfurt and other exchanges need a real key on a plan that includes them; they are tested with simulated responses only.
- Exchange calendars outside the US.
- Terms. Twelve Data's free plan is described as for personal or internal use; each visitor is responsible for their plan's terms. The owner should confirm that this model is acceptable before public release (legal review).
