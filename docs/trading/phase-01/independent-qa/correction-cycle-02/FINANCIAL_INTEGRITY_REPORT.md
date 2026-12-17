# Financial integrity report (journal 1.1.x, risk)

| WP | Requirement | Implementation | Verified by |
|---|---|---|---|
| E1 | Trade-specific allocations for reversing fills | `ledger().trades[].allocations = [{fillId, role: entry or exit, qty, price, fee}]`. A reversing fill is split into the closing part (old trade) and the opening part (new trade), fee pro rata by quantity. | QA2-22: exact allocations for buy 5 @ 100, sell 15 @ 110 (fee 3), buy 10 @ 105 |
| E2 | Correct autopsy quantities and prices | `autopsy` uses the trade's own allocations: `qty` entered, `exitQty`, volume-weighted entry and exit prices, `allocations` listed | QA2-22 engine (10 @ 110 → 105; 5 @ 100 → 110); browser shows "10.000000 / 10.000000" (baseline showed 15) |
| E3 | No paper fills on incomplete candles | `simulateOrder` skips candles with `complete === false`, counts them (`skippedIncomplete`) and attaches `barQuality` to the fill (bar, timeframe, status, complete, version) | QA2-23 |
| E4 | One FX validation in every path | `contracts.validateFxRate`: currency codes, value > 0 and ≤ 1e9, source, ISO as-of, optional future check, verification label. Used by `journal.consolidate`, `risk.convert`, the Journal "Save rate" button and the Risk combined exposure. | QA2-24 (seven invalid variants refused; converter refuses `asOfUtc: "yesterday"`; browser refuses a future-dated rate) |
| E5 | User-declared vs verified rates | Every typed rate is `user-declared`. `verified` is accepted only with `verifiedBy {source, method, checkedAtUtc}`. No automatic FX source is connected, so the page never marks a rate verified. Consolidation reports `{userDeclared, verified}` counts; the UI says "not independently verified". | QA2-24 engine and browser |
| E6 | Acquisition-cost vs market exposure | `risk.exposure` gives per currency `atCost {gross, net}` and `atMarket {gross, net, marks, unmarked}`. Unmarked positions are listed, never valued at cost in the market figure. The Risk tab shows two rows. | QA2-24 (cost 250, market 240, unmarked Y); cycle-1 D-27 updated to assert 297.00 at cost |
| E7 | Correlation intervals aligned at both ends | `risk.alignedReturns(a, b, calendar)` pairs a return only when both series have the same start and end bar and the end is the next calendar slot in both | QA2-25 (37 pairs; intervals touching the gap excluded) |
| E8 | Reconciliation coverage | `reconcile` adds `unverified` (currencies with no statement figure; `positions` when not supplied) and `fullyVerified`. The UI lists what was not verified. | QA2-25 |

## Unchanged and re-verified

- FIFO ledger: USD +25.00 realized, 2.30 fees; reconciles to statement cash 4,725.70 (e2e).
- Position sizing: 18 units (e2e).
- Duplicate-fill detection on the full record; atomic order settlement (cycle-1 D-10).

## Limitations

- No automatic FX source: rates are user-declared, and every place that uses them says so.
- Market exposure uses the last closed bar of the loaded instrument only. Other instruments are listed as unmarked.
