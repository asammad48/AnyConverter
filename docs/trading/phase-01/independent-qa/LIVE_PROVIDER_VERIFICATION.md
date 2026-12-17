# Live provider verification

**Rule applied:** mocked provider responses are never counted as live-integration evidence. Every e2e and adversarial UI test that intercepts `api.exchange.coinbase.com` is a behaviour test under a controlled condition, not a live check.

## Coinbase Exchange (crypto, public market data, no key)

| Item | Status |
|---|---|
| Adapter behaviour (pagination, budgets, errors, cancellation, empty, revisions) | Verified with controlled responses (adversarial D-17–D-21, D-24; e2e) |
| Real-browser live check (`tests/trading/live_coinbase_check.js`) | See the run record below |

### What the live check does (no mocks)
- **Direct fetch.** Calls the exchange's own candles endpoint. If it is unreachable, the check reports `BLOCKED_EXTERNAL` and stops.
- **Live load.** For BTC-USD and ETH-USD in English and BTC-USD in Spanish, opens the workspace in Chromium and loads live data.
- **Request log.** Records every provider request: URL, HTTP status and timing.
- **Freshness chip.** Checks that it states what was measured.
- **Data tab.** Checks that it shows the provider, the measured round trip and the history budget.
- **Chart source parity.** Compares the chart readout of the last **closed** 1h candle with the same candle fetched directly from the exchange, to ±0.01.
- **Output.** Writes `evidence/live/live-coinbase.log` and a screenshot per run.

### Run record

| Run (UTC) | Environment | Result |
|---|---|---|
| 2026-12-17 16:15 | cloud container, network allowlist without `api.exchange.coinbase.com` | **BLOCKED_EXTERNAL**: the host was refused by this environment's network policy (proxy `connect_rejected`). No live claim is made. |

A run in an environment that allows the host is recorded below when it happens.

## Second asset class (equities or similar)

**BLOCKED_EXTERNAL.** Lawful, reliable, browser-direct access to equity market data needs a licensed provider key. Every candidate either:
- forbids client-side keys, or
- needs a relay server.

A relay is excluded by CLAUDE.md (no backend, Worker or server-side API, apart from the Creative Studio exception).

What is needed:
1. An owner decision on a licensed equities data source whose terms allow browser use.
2. An approved way to hold its credential. A public key in a static site is not acceptable.

Until then, equities, FX and futures are disabled in the provider matrix. They can be analysed only from CSV files the user has the rights to use. The DoD target of two live asset classes needs an owner-approved scope change or the steps above.

## Macro data (FRED/ALFRED)

File import only (D-26). The app makes no network request to the St. Louis Fed.
