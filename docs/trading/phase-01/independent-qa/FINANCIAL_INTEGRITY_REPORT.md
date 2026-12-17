# Financial integrity report

Scope: the risk laboratory, the backtest and walk-forward engine, the journal ledger and the paper orders. Everything below was checked by tests that run without network mocks of the computation itself. Hand-calculated expectations are in the test files.

## 1. Input validation (D-06)

| Input | Rule | Enforced in | Tested |
|---|---|---|---|
| Fee, slippage | number, 0 to 1,000 bps | `risk.positionSize`, `backtest.validateRules`, `journal.validateOrder` | adversarial D-06 |
| Initial capital | 1 to 1e15 | `backtest.validateRules` | D-06 |
| Account size | > 0 and ≤ 1e15 | `risk.positionSize` | D-06, core |
| Prices (entry, stop, limit, stop order) | > 0 and ≤ 1e12 | risk, journal | D-06 |
| Contract multiplier | 1e-9 to 1e6; invalid is an error | `risk.positionSize` | D-06, D-27 (UI) |
| Lot step | 1e-12 to 1e9; invalid is an error | `risk.positionSize` | D-06 |
| Quantity | > 0 and ≤ limit | `journal.validateOrder`, `validateFill` | D-06, D-10 |
| Currency code | 1–8 characters, required on fills and orders | journal | D-09/D-10 |
| ATR stop | n 2–500, multiple > 0 and ≤ 50 | `backtest.validateRules` | D-06 |
| Rule operands | whitelisted indicators/fields, period 2–500, constant ≤ 1e12 | `backtest.validateRules` | D-23 |
| Walk-forward windows | whole numbers, bounded; folds ≤ 1,000 (default cap 200) | `backtest.walkForward` | D-08 |

No optional input falls back to a default when a value is present but invalid. Empty optional inputs use the documented default: multiplier 1, lot step 1, fee 0, slippage 0.

## 2. Walk-forward (D-07, D-08)

Each fold has its own in-sample replay and its own out-of-sample replay. Warm-up bars before the test window feed the indicators only; trading starts at `tradeFromIndex`. The fold begins flat (`positionAtStart: 0`) and is closed at the end (`forceExitAtEnd`). An embargo separates the training and test windows. The rules are deep-copied and hashed before the first fold, and the hash is checked unchanged before every fold (`rulesHash` is reported, identical across folds). Parameters are not optimized. The trial log records each run, so the number of tried variants is visible.

## 3. Ledgers and currencies (D-09)

- The FIFO ledger is kept separately for each currency. Realized P&L, fees and cash are never summed across currencies.
- The single-currency totals (`cash`, `fees`, `realizedTotal`) are returned only when the journal has exactly one currency.
- Consolidation to a base currency requires one rate per foreign currency, each with a positive value, a source and an as-of time (UTC). If any rate is missing, the result is "not combined", with the exact missing pair, for example "needs a EUR to USD rate". The rates used are listed with the result.
- Fills without a currency code (`n/a`) cannot be consolidated. The UI never assumes USD for an instrument whose source did not state a currency.
- Reconciliation compares statement cash per currency (±0.01). Positions are compared only when the statement provides them (`positionsChecked`).
- Marks are applied only when the mark currency equals the position currency; otherwise unrealized P&L is shown as unknown, with the reason.

## 4. Fills, reversals and paper orders (D-10)

- **Duplicate detection** compares the whole fill: id, order id, instrument, side, quantity, price, fee, currency, time and source.
  - Only an identical record is skipped as a duplicate.
  - The same id with any field different is a conflict: the import is refused and nothing is merged.
  - Within one file, rows are compared the same way.
- **Reversal fill** (for example selling 15 against a long of 5): the fee is split pro rata by quantity, 5/15 to the closing trade and 10/15 to the new short. Tested with a fee of 3: the closing trade gets 1.
- **Paper orders**: `validateOrder` runs before an order is accepted. `settleOrders` is a pure function returning a new state. The page applies it only after the save succeeds and keeps the previous state otherwise. Orders fill only against bars that close after the order was created, at the next bar open (market) or at the limit/stop trigger, with fees and slippage. Invalid stored orders are marked `rejected` with a reason instead of being filled.

## 5. Unchanged results confirmed

| Check | Result |
|---|---|
| Position sizing hand calculation (10,000 account, 1 %, entry 100, stop 95, 10 + 5 bps) | 18 units (e2e) |
| FIFO journal fixture | USD realized +25.00 before fees, fees 2.30, reconciles to statement cash 4,725.70 (e2e) |
| Backtest ledger reconciles to raw fills | yes (e2e, adversarial D-15) |
| Indicator parity vs reference library | 13/13 within documented tolerance |

## 6. Known limits (not defects)

- Paper trading is labelled everywhere; there is no order route to any exchange or broker.
- The backtest is long-only (engine v1).
- FX rates are user-supplied. No FX feed is connected, so the app never fetches or invents a rate.
- Survivorship: the backtest uses one instrument as currently listed; this is disclosed under every result.
