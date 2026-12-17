# Phase 01 — Trading Intelligence Studio (conventional platform)

**Status:** implementation and QA complete for everything that can be verified here (see `QA_REPORT.md`) · `AWAITING_OWNER_APPROVAL` to merge · `BLOCKED_EXTERNAL` items listed below · not deployed.
Pages `/trading-studio/`, `/es/trading-studio/`, `/da/trading-studio/` are indexable, in the sitemap, in site search, the header menu and the homepage Quick Access. **Merging to `main` publishes them.**
**Branch:** `claude/modest-noether-7wm6pf` (from `main` @ `dd9558a6`).

## Work packages
| ID | What exists | Verified by | Status |
|---|---|---|---|
| P1-01 | Route in EN/ES/DA, pre-release guard in SEO audit and parity suite, CLAUDE.md exception for the module folder | Site suite 54/58 before and after (same 4 pre-existing failures); locale journeys | Done (release switch pending owner) |
| P1-02 | Contracts v1.0, bar validation, gaps vs zero volume, duplicates/conflicts, DST-aware CSV import, UTC aggregation, Coinbase crypto adapter with retry/backoff/cancel | 68 core unit tests; mocked-provider browser journeys | Done in code · **live Coinbase call NOT_TESTED** · equities feed BLOCKED_EXTERNAL |
| P1-03 | Canvas chart with exact readout (pointer/touch/keyboard), watchlist, 1h/4h/1D/1W sync, volume with explicit n/a, comparison overlay (rebased, cached), bar notes | Browser journeys | Done |
| P1-04 | Indicator engine and registry v1.0.0 | Golden vectors, warm-up, prefix no-lookahead, 13/13 parity, 10k bars ≈ 130 ms in browser worker | Done (market breadth needs a data source) |
| P1-05 | Regime/confluence v1.2.0, conflicts, sensitivity, evidence trace, matrix drill-down | Unit + browser | Done |
| P1-06 | News, economic releases (with vintages), corporate events, fundamentals per asset class — from user-licensed CSV, point-in-time, deduplicated, filtered, links https-only, feed text shown as text | 9 unit tests + browser | Done for imports · **no licensed live feed (BLOCKED_EXTERNAL)** |
| P1-07 | Position sizing with costs, R:R, drawdown, realized volatility, correlation between cached instruments, journal concentration, FX conversion with provenance | Hand-calculated unit tests + browser | Done |
| P1-08 | Rule replay (next-open, stop-first, gap-through, costs, reconciliation), walk-forward folds with embargo, trial log, bootstrap interval | Integrity unit tests + browser | Done |
| P1-09 | Paper orders (market/limit/stop against closed bars), fill CSV import (time zones, duplicates, conflicts), FIFO ledger (partials, shorts, reversals), mark-to-market, statement reconciliation, deterministic autopsy with hindsight separation | 23 unit tests + browser | Done |
| P1-10 | Worker job manager (timeout, cancel, fallback), IndexedDB with memory fallback, cache-first loading, offline/online handling, provider failure states | Reliability journeys (offline, reconnect, cached fallback, no IndexedDB) | Done · low-memory device NOT_TESTED |
| P1-11 | Hashed snapshots, Evidence-Time Machine (as-of replay of bars and events, then vs now, lookahead audit, snapshot export) | Unit + browser | Done |
| P1-12 | Accessibility basics, ES/DA, security checks, performance | Browser journeys; html-validate (only site-wide inline-style rule left) | Code done · **release AWAITING_OWNER_APPROVAL** |

## Still needs someone outside this build
1. **Live Coinbase verification** in a real browser (the host is blocked here) and Coinbase market-data terms reviewed.
2. **Second live asset class**: choose and license an equities/ETF data source (or approve shipping with crypto live + licensed CSV import).
3. **Legal review**: market-data redistribution and financial-promotion rules for the target countries.
4. **Browsers not available here**: Firefox, Safari, physical phones, a screen-reader pass.
5. **Release decision**: merge (Cloudflare Pages deploys `main`), then verify the live SHA, a live data load and the rollback path.

## How to run the checks
```bash
node tests/trading/test_trading_core.js
```
```bash
node tests/trading/test_trading_journal.js
```
```bash
node tests/trading/test_trading_events.js
```
```bash
TIS_REF_MODULE=/path/to/node_modules/technicalindicators node tests/trading/test_indicator_parity.js
```
```bash
python3 -m http.server 8765 --bind 127.0.0.1
```
```bash
node tests/trading/e2e_trading_studio.js
```
```bash
node tests/trading/e2e_trading_studio_locales.js
```
```bash
node tests/trading/e2e_trading_studio_reliability.js
```
```bash
AXE_PATH=/path/to/axe-core/axe.min.js node tests/trading/qa_trading_studio.js
```
