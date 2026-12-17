# Phase 01 — Independent QA correction cycle

Audit baseline `00ce37e3` was rejected with corrections required. This folder holds the correction evidence.

**Final status: PHASE 01 — BLOCKED OR CORRECTIONS REQUIRED — NOT MERGED — NOT DEPLOYED.**

All defects raised by the audit are corrected. Each correction is proven by a test that fails on the baseline and passes afterwards. Coinbase is verified live in Chromium (1h and 1d candles identical to the exchange). Release gates stay open: the second asset class is blocked externally, Firefox, Safari and screen readers are not tested, and nothing has been pushed, merged or deployed.

## Documents

| File | Contents |
|---|---|
| `DEFECT_REGISTER.md` | 28 defects (D-01–D-27, A-01), each with severity, requirement, reproduction, root cause, before/after test, fix, UI evidence and regression |
| `ROOT_CAUSE_ANALYSIS.md` | Six underlying causes and the process causes |
| `ADVERSARIAL_TEST_PLAN.md` | How the scenarios were derived from the audit, the method and the mocking policy |
| `TEST_RESULTS.md` | Every suite, before and after; changes to existing tests; performance; browsers |
| `FINANCIAL_INTEGRITY_REPORT.md` | Input bounds, walk-forward, currency ledgers, fills and paper orders |
| `DATA_INTEGRITY_REPORT.md` | Availability modes, packet hash, calendars, refresh and revisions, restore and erase, macro data |
| `VISUAL_QA_REPORT.md` | 126-combination matrix, screenshots, findings |
| `LIVE_PROVIDER_VERIFICATION.md` | Live Coinbase check (21/21 PASS), live history budget, second asset class (BLOCKED_EXTERNAL) |
| `SECURITY_AND_STORAGE_REPORT.md` | Stores, export and restore, erase, secrets, XSS, dependencies |
| `TRACEABILITY_UPDATED.csv` | P1-01…P1-12 → implementation → test → defects → status |
| `PRODUCTION_RELEASE_GATE.md` | Gate-by-gate status and the final decision |
| `PHASE_HANDOFF.md` | Owner decisions needed; contract versions; commands |
| `evidence/` | `logs/` (before/after), `screenshots/` (defect UI), `visual/` (matrix), `live/` (live check output) |

## Work-package reconciliation (12)

| WP | Before this cycle | After |
|---|---|---|
| P1-01 baseline/route | DONE | DONE (no regressions: site suite 54/58, same as the baseline) |
| P1-02 data/adapters | DONE in code, availability guessed | Corrected: D-01, D-03, D-17–D-19, D-22. Coinbase verified live; equities BLOCKED_EXTERNAL |
| P1-03 charting | DONE | Corrected: D-20 contamination, D-24 history budgets |
| P1-04 indicators | DONE | Added D-25 methodology/readiness |
| P1-05 regime | DONE | Inputs limited to complete bars (D-03) |
| P1-06 events | DONE (imports) | Added FRED/ALFRED vintages (D-26) |
| P1-07 risk | DONE | Corrected D-06; added FX provenance, multiplier and exposure (D-27) |
| P1-08 strategy | DONE, walk-forward not genuine | Corrected D-07 and D-08; rule builder added (D-23) |
| P1-09 journal | DONE, single currency | Corrected D-09 and D-10; autopsy modes (D-02) |
| P1-10 jobs/cache | DONE | Corrected D-15, D-16, A-01 |
| P1-11 evidence/time machine | DONE, not independently verified | Corrected D-01, D-02, D-04, D-05, D-11–D-14 |
| P1-12 release | Awaiting approval | Not released: Firefox/Safari NOT_TESTED, not merged, not deployed |

## Change summary (`00ce37e3` → correction commit)

25 code and test files changed (≈ 1,960 insertions, 410 deletions), plus this documentation and evidence.

- **Core** (`assets/js/trading-intelligence/core/`):
  - `bars.js`: calendars, availability fields, aggregation status, `mergeRefresh`
  - `contracts.js`: evidence packet 1.1 and its verifier
  - `backtest.js`: limits, isolated walk-forward
  - `journal.js`: per-currency ledgers, consolidation, fills, atomic settlement
  - `risk.js`: bounded inputs
  - `events.js`: FRED/ALFRED
  - `indicators.js`: methodology registry
  - `compute-worker.js`: walk-forward jobs
- **Providers:** `providers.js` — error taxonomy, cancellation, history budget, measured timings.
- **Storage:** `store.js` — v3 `datasets` store, validated atomic restore, generation-fenced erase, memory-fallback fix.
- **UI:**
  - `app.js`: job channels, load sequencing, freshness, Time machine modes, rule builder, journal FX, risk FX and exposure, history presets, restore/erase reload
  - `i18n.js`: ES/DA strings
  - `trading-studio.css`: 24 px checkboxes
- **Pages:** EN/ES/DA — history depth select, keep-file checkbox, NYSE calendar option.
- **Tests:** two adversarial suites, the visual matrix, the live check, and updated expectations in existing suites (listed in `TEST_RESULTS.md`).
