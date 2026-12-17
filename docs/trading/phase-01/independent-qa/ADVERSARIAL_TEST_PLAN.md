# Adversarial test plan

## Scope and derivation

The audit asked for an adversarial suite covering "25 scenarios" but did not include the scenario list. The plan below derives one scenario family per item the audit did list. That gives 10 critical corrections, 12 reliability requirements and 3 testable missing-functionality items, 25 IDs in all (D-01 … D-25). Some IDs have sub-cases (a/b/c), and one isolation test was added (D-12b). If the audit's own list differs, the mapping below shows where each audit item is covered, and any unmatched scenario should be added as a new ID rather than folded into an existing one.

| Audit item | ID(s) | Suite |
|---|---|---|
| 1 Unknown availability in strict mode | D-01 | core + UI |
| 2 Strict vs assumption modes | D-02 | core + UI |
| 3 Closed vs complete bars, session-aware coverage | D-03a/b/c | core |
| 4 Evidence-Time Machine predicates | D-04 | core (+ UI banner) |
| 5 Hash entire canonical packet | D-05 | core |
| 6 Validate every financial input | D-06 | core |
| 7 Genuine walk-forward | D-07 | core |
| 8 Bad walk-forward parameters must not freeze | D-08 | core (child process with 4 s deadline) |
| 9 Currency ledgers and consolidation | D-09 | core + UI |
| 10 Duplicate fills, reversal, fees, paper-order integrity | D-10a/b/c | core |
| Atomic restore with schema validation | D-11 | core |
| Reload all state after restore | D-12, D-12b | UI |
| Erased data must not reappear | D-13 | UI |
| Preserve imported datasets or clear temporary sessions | D-14 | UI |
| Separate job channels | D-15 | UI (worker delayed by request interception) |
| Bounded, cancellable fallback | D-16 | UI (Worker removed) |
| Provider cancel/retry/timeout/empty | D-17 | core (fetch stub) + UI (empty response) |
| Recalculate coverage and gaps after refresh | D-18 | core |
| Detect provider revisions | D-19 | core |
| Prevent cross-instrument contamination | D-20 | UI (delayed response + tab state) |
| Correct freshness and latency claims | D-21 | UI (fresh and 5-hour-stale) |
| Empty, provisional-only, invalid datasets | D-22 | core + UI |
| Visual rule builder | D-23 | UI |
| Configurable history with budgets | D-24 | UI |
| Indicator availability and methodology | D-25 | core |
| (found during correction) memory fallback | A-01 | core |

## Method

1. Write each test against the requirement, not against the implementation.
2. Run every test against an untouched export of the baseline (`git archive 00ce37e3`, served on its own port) and keep the output as `evidence/logs/*-BEFORE.log`. A test that passes on the baseline is investigated: either the requirement was already met, or the test was too weak (D-12 → D-12b, D-20 and D-21 strengthened).
3. Fix, then re-run the same unchanged test (`*-AFTER.log`).
4. Run every existing suite. Where an existing test asserted the old, defective behaviour, the test is updated to assert the corrected behaviour, and the change is listed in `TEST_RESULTS.md`. No assertion was removed or loosened to make code pass.

## Mocking policy

- UI tests intercept the Coinbase endpoint to create the exact adversarial condition: delay, empty response, 429 or stale data. Mocked runs are never counted as live-integration evidence.
- Live behaviour is tested only by `tests/trading/live_coinbase_check.js`, which uses no mocks. See `LIVE_PROVIDER_VERIFICATION.md`.

## Commands

```bash
node tests/trading/test_adversarial_phase01.js
```

```bash
BASE_URL=http://127.0.0.1:8765 node tests/trading/e2e_adversarial_phase01.js
```

Set `ADV_LOG=<file>` to write a log file. The UI suite needs a static server, for example `python3 -m http.server 8765` from the repository root.
