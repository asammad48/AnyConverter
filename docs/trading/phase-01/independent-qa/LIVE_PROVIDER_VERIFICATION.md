# Live provider verification

**Rule applied:** mocked provider responses are never counted as live-integration evidence. Every e2e and adversarial UI test that intercepts `api.exchange.coinbase.com` is a behaviour test under a controlled condition, not a live check.

## Coinbase Exchange (crypto, public market data, no key)

| Item | Status |
|---|---|
| Adapter behaviour (pagination, budgets, errors, cancellation, empty, revisions) | Verified with controlled responses (adversarial D-17–D-21, D-24; e2e) |
| Real-browser live check (`tests/trading/live_coinbase_check.js`) | **PASS, 21/21 checks** (2026-12-17 16:33 UTC) |
| Live history budget, Maximum preset (`tests/trading/live_coinbase_history_budget.js`) | **PASS**: 40 requests, all HTTP 200; 8,971 × 1h and 3,000 × 1d bars; 1h coverage 100 %; no page errors; loaded in 3.8 s |

### What the live check does (no mocks)
- **Direct fetch.** Calls the exchange's own candles endpoint. If it is unreachable, the check reports `BLOCKED_EXTERNAL` and stops.
- **Live load.** For BTC-USD and ETH-USD in English and BTC-USD in Spanish, opens the workspace in Chromium and loads live data.
- **Request log.** Records every provider request: URL, HTTP status and timing.
- **Freshness chip.** Checks that it states what was measured.
- **Data tab.** Checks that it shows the provider, the measured round trip and the history budget.
- **Chart source parity.** Compares the chart readout of the last **closed** 1h and 1d candles with the same candles fetched directly from the exchange, to ±0.01. 4h and 1W are aggregated from these and covered by unit tests; 30m is disabled for this provider.
- **Output.** Writes `evidence/live/live-coinbase.log` and a screenshot per run.

### Run record

| Run (UTC) | Environment | Result |
|---|---|---|
| 2026-12-17 16:15 | cloud container, network allowlist without `api.exchange.coinbase.com` | **BLOCKED_EXTERNAL**: the host was refused by this environment's network policy (proxy `connect_rejected`). |
| 2026-12-17 16:29–16:33 | same container after the owner allowed `api.exchange.coinbase.com`; Chromium 158, via the environment's HTTPS proxy | **PASS**. Three runs; the last is kept in `evidence/live/live-coinbase.log`, with screenshots `live-BTC-USD.png`, `live-ETH-USD.png`, `live-BTC-USD-es.png`. |

### Live results (last run)

| Product / page | Provider requests | Measured round trip | Last closed 1h candle vs exchange | Last closed 1d candle vs exchange |
|---|---|---|---|---|
| BTC-USD / EN | 5, all 200 | 389 ms | 2026-12-17 15:00 UTC, O 45,946.68 H 46,250.00 L 45,023.01 C 45,480.88: **identical** | 2026-12-16, O 44,237.80 H 45,191.69 L 42,450.00 C 43,982.33: **identical** |
| ETH-USD / EN | 5, all 200 | 355 ms | 2026-12-17 15:00 UTC, O 1,478.14 H 1,491.00 L 1,450.36 C 1,465.20: **identical** | 2026-12-16, O 1,379.03 H 1,412.82 L 1,302.68 C 1,358.70: **identical** |
| BTC-USD / ES | 5, all 200 | 328 ms | identical | identical |

- **Freshness chip (EN):** "◐ Polled · last candle closed 30 min ago · checked 0 s ago".
- **Freshness chip (ES):** "◐ Consultado · última vela cerrada hace 30 min · comprobado hace 0 s". The first live run showed the Spanish chip in English; this was fixed and re-verified in the same cycle.
- **Requests:** none carried cookies, authorization or keys (reliability suite).

### Findings from the live run, fixed

| Finding | Fix |
|---|---|
| Spanish/Danish freshness chip untranslated (the new measured wording) | Fragment translations for the chip and the "ago" ordering |
| Data tab row "Last closed candle at 1d · 2026-12-17 00:00 UTC" showed a close time that reads like an open time | Row now reads "Last closed 1d candle (open → close) · 2026-12-16 00:00 → 2026-12-17 00:00 UTC (closed 17 h ago)" |

### Limits of this evidence

- **Market and data.** One venue (Coinbase Exchange), public trade candles, polled about every 60 s; Coinbase states no delay or publication time per candle.
- **Network.** Live verification ran from a cloud container through an HTTPS proxy; a residential network or another region was not tested.
- **Browser.** Live verification ran in Chromium only.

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
