# Phase 01 — Trading Intelligence Studio (conventional platform)

**Status:** `IN PROGRESS — increment 1 of Phase 01` · not deployed · route kept out of search (`noindex`) and out of navigation/sitemap.
**Branch:** `claude/modest-noether-7wm6pf` (from `main` @ `dd9558a6`). No push, merge or deployment without owner authorization.

Spec: Phase 01 README (uploaded). Design: AnyConverter design-system artifact, screens S1–S10 and the ad-slot placement card.

## What this increment delivers
| Area | Files | State |
|---|---|---|
| Data contracts v1.0 (MarketBar, EvidenceItem, AnalysisSnapshot, ComputeJob), canonical JSON, pure-JS SHA-256, `availableAtUtc <= asOfUtc` predicate | `assets/js/trading-intelligence/core/contracts.js` | Done, unit-tested |
| Bars: validation, OHLC invariants, duplicates/conflicts, gaps (missing ≠ zero volume), DST-aware time zones, CSV import (all-or-nothing), UTC aggregation with closed/provisional buckets | `core/bars.js` | Done, unit-tested |
| Indicator engine + registry v1.0.0: SMA, EMA, RSI, MACD, stochastic, ADX/DMI, ATR, Bollinger, Donchian, OBV, VWAP (session), classic pivots, log returns, realized vol, swing support/resistance | `core/indicators.js` | Done; parity 13/13 vs independent library; prefix no-lookahead test |
| Deterministic regime/confluence v1.2.0: grouped evidence, correlated oscillators = one vote, conflicts, gaps, sensitivity | `core/regime.js` | Done, unit-tested |
| Risk lab arithmetic (sizing with costs, R:R, drawdown, correlation, concentration, FX with provenance, cost grid) | `core/risk.js` | Done, hand-calculated tests |
| Strategy replay engine v1.0.0 (whitelisted rules, next-open fills, stop-first, gap-through, costs, ledger reconciliation, bootstrap CI, walk-forward partitions) | `core/backtest.js` | Done, integrity tests |
| Market provider: Coinbase Exchange public REST (crypto) with timeout/retry/backoff/cancel; capability matrix | `providers/providers.js` | Adapter tested with mocked responses; **live: NOT_TESTED** (host blocked in build env) |
| Local persistence (IndexedDB, memory fallback), export/import JSON, erase | `storage/store.js` | Done, browser-tested |
| Compute worker + job manager (timeout, cancel, main-thread fallback) | `core/compute-worker.js`, `ui/app.js` | Done |
| Workspace page: watchlist, chart (hover/touch/keyboard readout), freshness/status chips, evidence inspector, indicator matrix (1h/4h/1D/1W), Risk, Backtest, Data & sources, snapshots, CSV import dialog, designed empty/loading/error/stale/offline/quota/partial/invalid-import states, 3 ad slots | `trading-studio/index.html`, `ui/chart.js`, `ui/app.js`, `assets/css/trading-studio.css` | Done for these panels |

## Not yet built (shown as "not available in this build", never advertised)
News, macro events and fundamentals (P1-06) · Trade journal, paper orders and autopsy (P1-09) · Evidence-Time Machine view (P1-11 UI; the snapshot contract and storage exist) · Signal Disagreement Matrix as its own screen (the matrix tab covers the basics) · Spanish and Danish pages · licensed equities/FX/futures feeds.

## How to run the checks
```bash
node tests/trading/test_trading_core.js
```
```bash
npm install --prefix /tmp/ref technicalindicators@3.1.0
TIS_REF_MODULE=/tmp/ref/node_modules/technicalindicators node tests/trading/test_indicator_parity.js
```
```bash
python3 -m http.server 8765 --bind 127.0.0.1
```
```bash
node tests/trading/e2e_trading_studio.js
```
Results: see `TEST_LOG.md`. Requirement mapping: `TRACEABILITY.csv`.
