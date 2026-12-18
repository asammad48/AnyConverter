# Release configuration: live data ON (owner decision)

**Owner decision, 2026-12-18:** "Please keep live data on, because user don't have to import csv files again and again."

Live market data is **enabled for public visitors**. The written data-rights confirmation recommended in `DATA_RIGHTS_AND_LICENSING.md` has **not** been obtained. The owner made this decision knowing that; the risk is recorded there.

## In this release

| Capability | Status |
|---|---|
| Live crypto: Coinbase Exchange public market data | **On.** Polled about every 60 s (not streaming). Default watchlist BTC-USD and ETH-USD; any Coinbase product id can be added. |
| Live stocks and ETFs: Twelve Data | **On, with each visitor's own free API key** (stored only in their browser, never exported). No shared site key exists. |
| CSV import (any market, including XAU/USD spot) | **Available.** The "Keep this file on this device" option saves an import in the browser, so it does not need to be imported again. |
| Charts, indicators, regime matrix, time machine, events, risk lab, backtests, journal, export/restore | Available, all local in the browser |
| AI forecasting or prediction, paid APIs paid by the site, automated trading or order placement | **Not present** |
| Live gold (XAU/USD) | **Not available**: no licensed source; CSV import only |

## Safeguards that remain

- **Allowed hosts.** The page's Content-Security-Policy (`_headers`, `/trading-studio/*` for EN/ES/DA) lists only these in `connect-src`:
  - the site itself;
  - `api.exchange.coinbase.com` and `api.twelvedata.com`;
  - the analytics and ad hosts.

  No wildcard is allowed. No other data host can be reached, even from code run in the page. Tested by `tests/trading/e2e_csp_lockout.js` (4/4), with the policy simulated from `_headers`.
- **Off switch.** It is still in one place: `LIVE_DATA_ENABLED` in `assets/js/trading-intelligence/providers/providers.js`, a frozen constant with no runtime override. When off, the UI hides every live control, the adapters refuse to run, and import-only mode works. This rollback configuration stays tested: `tests/trading/e2e_live_off_default.js` 9/9, which serves the off copy inside the test browser.

## Turning live data off again (if a provider objects or the owner decides)

1. Set the source(s) to `false` in `LIVE_DATA_ENABLED`.
2. Optionally remove the provider host from the three `connect-src` lists in `_headers`.
3. Deploy. No other change is needed: the UI adapts automatically.
