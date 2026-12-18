# Provider rights and capability matrix (Phase 01)

Nothing here is a licence. Every enabled row still needs owner/legal review before public release.

| Market | Provider | Status | Access / auth | Delay | Volume | Timeframes | History | Rights / attribution | Retention | Cost | CORS | Quota | Verification |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Crypto spot | Coinbase Exchange public REST `api.exchange.coinbase.com/products/{id}/candles` | Enabled | None (public) | Polled ~60 s → labelled *Delayed ≤1 min* | Coinbase venue only | 1h, 1D native; 4h, 1W aggregated; 30m not offered | 300 candles/request (UI loads 900 h + 600 d) | Coinbase market-data terms: **owner/legal review required** | Browser cache in IndexedDB on the user's device | Free | Expected `*`; **NOT_TESTED** | Public rate limits; 429 handled with backoff | Mocked-response browser tests pass; **live call NOT_TESTED** (host not reachable from build environment) |
| Any (user file) | CSV import | Enabled | Local file | As imported | As provided; blank = unavailable | 30m–1W | ≤200,000 rows | User must hold rights | Not persisted (re-import) | Free | n/a | n/a | Unit + browser tests |
| US equities / ETFs | — | Disabled | Needs licensed source with browser access or owner-approved relay | — | — | — | — | BLOCKED_EXTERNAL (licence; splits/dividends feed) | — | — | — | — | — |
| FX | — | Disabled | — | — | Usually unavailable/proxy | — | — | BLOCKED_EXTERNAL | — | — | — | — | — |
| Futures / commodities | — | Disabled | — | — | — | — | — | BLOCKED_EXTERNAL (roll rules undefined) | — | — | — | — | — |
| Indices | — | Disabled | — | — | — | — | — | BLOCKED_EXTERNAL | — | — | — | — | — |

The spec's release target is two asset classes. Only crypto has a wired live source; equities depend on an owner decision about a licensed provider. Until then the second class is "imported licensed CSV".

## News, economic releases, corporate events, fundamentals
| Source | Status | Notes |
|---|---|---|
| User CSV import | Enabled | Rights are the user's responsibility; event time and availability time kept separately; https links only |
| FRED / ALFRED | Not wired | Needs an API key and has no browser CORS; would need an owner-approved relay (not allowed by CLAUDE.md today) |
| Licensed news feed | BLOCKED_EXTERNAL | Redistribution permission required |
