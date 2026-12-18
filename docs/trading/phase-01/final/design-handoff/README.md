# Phase 00 design handoff export: Trading Intelligence Studio

**Status: EXPORTED, AWAITING OWNER DESIGN APPROVAL.** Phase 00 has **not** passed. It passes only when the owner approves this design.

The Phase 00 requirements document (master development package) was **not provided** to this session. The mapping below therefore follows the general expectations of a design handoff, not a checked list of requirements.

## Contents

| Item | File | How produced |
|---|---|---|
| 50 screen states (JPEG, 1440 × 1000 viewport) | `states/*.jpg`, index in `states.json` | `node tests/trading/design_handoff_capture.js` against the real pages (Chromium) |
| 117 design tokens (CSS custom properties with source file) | `design-tokens.json` | extracted from `assets/css/style.css` and `assets/css/trading-studio.css` by the same script |

## States covered

- **Languages and themes:** EN light, EN dark, ES light, DA light.
- **Per language and theme:**
  - empty workspace (live data switched off);
  - live source unavailable (off);
  - CSV import dialog;
  - ready with imported data (partial: one gap kept as missing);
  - all 7 tabs: Matrix, Time machine, Events, Risk, Backtest, Journal, Data.
- **Extra EN states:** strict replay with no decision possible; restore rejected ("nothing changed").
- **`sim-*` states:** loading, live polled, offline with stale data, rate-limited refresh with cached data kept. These use a **simulated provider** inside the test, with live data enabled only by the test flag. They show the UI for those states; they are **not** captures of a real provider.

Tablet and mobile layouts for every tab, in all languages and themes, are in `../evidence/visual/` (126 combinations).

## Component inventory (as built)

- Header with the disclaimer.
- Watchlist with source chips (`⊘ off` when disabled).
- Instrument header with freshness chip.
- Canvas chart with keyboard readout and horizon switcher.
- Tab bar (ARIA tabs).
- Matrix and drill-down table.
- Time-machine banner, mode select and verification check.
- Events import and vintage table.
- Risk sizing form, FX converter and exposure table.
- Backtest rule builder (select-based), results, ledger reconciliation, walk-forward table and trial log.
- Journal: import, ledger per currency, paper orders, autopsy.
- Data tab: coverage, revisions, calendar status, methodology, history budget, snapshot list, export, erase and restore.
- Dialogs: CSV import (with price basis), restore.
- Notices: `role=status` and `role=alert`.

## Owner decision

Approve the design, or list the changes required. Until then Phase 00 stays **OPEN**.
