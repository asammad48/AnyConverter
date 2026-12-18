# Release restrictions: limited, import-only release

This release of Trading Intelligence Studio is **historical CSV-based research only**.

## In this release

| Capability | Status |
|---|---|
| CSV import (any market, including XAU/USD spot), charts, indicators, regime matrix, time machine, events import, risk lab, backtests, journal, export/restore | **Available** (local, in the browser) |
| Live market data (Coinbase crypto, Twelve Data stocks, any other provider) | **Unavailable to visitors** |
| AI forecasting or prediction, paid APIs, automated trading or order placement | **Not present** (never built in Phase 01) |

## How live data is kept unavailable (four independent layers)

1. **No user interface.** With every live source off:
   - the market picker and add-instrument form are removed;
   - the default watchlist is empty;
   - there are no quick picks;
   - Refresh and history-depth controls are hidden;
   - the API-key entry is replaced by an explanation.

   A restored backup that contains live entries shows them as "⊘ off" and refuses to open them.
2. **No runtime switch.** `LIVE_DATA_ENABLED` in `assets/js/trading-intelligence/providers/providers.js` is a frozen constant (`false` for both providers). No URL parameter, stored setting or browser global changes it. The earlier test-only global was removed.
3. **Adapters refuse.** `coinbaseCandles`, `twelveDataCandles` and `twelveDataUsage` reject with code `disabled` before any network request while their source is off.
4. **Platform policy.** `_headers` gives `/trading-studio/*`, `/es/trading-studio/*` and `/da/trading-studio/*` a Content-Security-Policy whose `connect-src` lists only the site, analytics and ad hosts, with no wildcard. The browser blocks any connection to a market-data provider, even from code pasted into the console.

**Verification:**

| Test | Result | What it checks |
|---|---|---|
| `tests/trading/e2e_live_off_default.js` | 9/9 | layers 1–3, and the attempts: console flag, mutating the switch, calling the adapters, URL parameters, localStorage, restored backup |
| `tests/trading/e2e_csp_lockout.js` | 4/4 | layer 4, with the policy simulated from `_headers` locally |

The deployed header itself can only be checked after deployment:

```bash
curl -sI https://anyconverter.io/trading-studio/ | grep -i content-security-policy
```

## Re-enabling live data later (owner decision only)

Requires written data rights or licences (`DATA_RIGHTS_AND_LICENSING.md`), then a reviewed change that:
- sets the source to `true` in `LIVE_DATA_ENABLED`;
- adds that provider's API host to `connect-src` in the three `/trading-studio/*` blocks of `_headers`;
- re-runs the live suites.

Automated tests switch live data on only inside their own test browser, by serving a modified `providers.js` (`tests/trading/lib_enable_live.js`).
