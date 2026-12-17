# Root cause analysis

The 26 defects come from six underlying causes. Fixing the cause, not only the symptom, was the rule for each correction.

## RC-1 — Guessed values stored in the same field as stated values (D-01, D-02, D-04, D-05)

`availableAtUtc` was filled with the candle close time when a source did not state availability. After that, nothing downstream could tell evidence from assumption: the Time machine's "no lookahead" check passed by construction, aggregates inherited the guess, and the snapshot hash did not cover enough of the packet to make the substitution visible.

**Correction.** Unknown is stored as `null`. A separate field, `observedAtUtc`, records when this app received the data, which is a true upper bound. A replay mode is required (`strict` or `assumed`); assumptions are separate flagged copies and are listed in the packet. The packet hash covers the whole canonical packet. A verifier that does not trust the builder re-checks every predicate.

**Why it was missed.** The baseline tests used fixtures that declared availability, so the guessing path was never exercised. The adversarial tests now use files without availability columns.

## RC-2 — Calendar-free time arithmetic (D-03, D-18)

Buckets, gaps and coverage assumed a 24/7 UTC market. Equity session bars (09:30 New York) failed alignment, nights and weekends were counted as missing data, and a daily bar built from 23 of 24 hours looked complete.

**Correction.** Named trading calendars (`24x7`, `xnys` with DST) drive bucket alignment, expected slots, coverage and gap labels. Aggregates state `complete` and `expected`, and analysis and backtests use complete buckets only. Coverage is recomputed on every refresh merge. Holidays are not modelled, so those gaps are labelled `missing-or-holiday` rather than guessed.

## RC-3 — Silent defaults for invalid input (D-06, D-08, D-17, D-22)

Optional numeric inputs that were invalid fell back to defaults. A zero step ran forever. An empty provider answer was treated as success, and a one-bar series reached code that needed two.

**Correction.** Every financial and job parameter has explicit bounds and produces a named error. Parameter validation runs before work is queued. Provider results are classified (`cancelled`, `timeout`, `quota`, `server`, `http`, `network`, `invalid`, `empty`). Engines refuse inputs below their minimum with a message.

## RC-4 — A single shared state for things that must be isolated (D-07, D-09, D-15, D-20)

- Walk-forward folds shared one replay's positions and indicator state.
- All currencies shared one cash account.
- All compute jobs shared one worker and one cancel.
- All instruments shared one set of view state, and late answers were not tied to the request that asked for them.

**Correction.**
- Each fold runs its own replay, with warm-up, an embargo, a flat start and end, and frozen, hashed rules.
- Each currency has its own ledger, and consolidation requires a sourced rate.
- Each job channel has its own worker.
- Each load carries a sequence number. Per-instrument state is reset on every change, and results for any other instrument are discarded.

## RC-5 — Persistence without transactions or generations (D-10c, D-11, D-12, D-13, D-14, A-01)

Restores wrote record by record. Erase cleared storage but not memory, and pending saves could write erased data back. Paper-order settlement mutated state before the save. Imported bars were never persisted, although their watchlist entry was. The memory fallback returned a wrapper object instead of the stored value.

**Correction.**
- Restore validates the whole file and then writes everything in one transaction. After a restore or an erase, the session is reset and every store is reloaded.
- A generation counter drops writes started before an erase.
- Settlement is pure: state is swapped in only after a successful save.
- A `datasets` store keeps imported files with the user's consent.
- The memory fallback unwraps results the same way the IndexedDB path does.

## RC-6 — Claims stated rather than measured (D-21, D-24, D-25, D-16)

The freshness chip said "≤1 min" without measuring anything. History depth and resource limits were invisible. Indicator readiness was implicit. The main-thread fallback had no limit and gave no notice.

**Correction.**
- Freshness reports the measured candle age and the last check time, with Stale, Cached, Offline and Imported states.
- Request, receive and round-trip times are shown in the Data tab.
- History presets come with stated budgets.
- A methodology table lists each indicator's formula, version, warm-up and readiness.
- The fallback is bounded and announces itself.

## Process causes

1. The original acceptance tests were written by the implementer against the implementation's own fixtures. The adversarial suites were written first and run against the baseline (`*-BEFORE.log`).
2. A UI test (D-12) passed on the baseline because another defect (D-13) masked it. Tests are now isolated, each in a fresh browser profile (D-12b).
3. "Done" was recorded when a function or screen existed. The traceability file now records the test that proves each requirement and its result.
