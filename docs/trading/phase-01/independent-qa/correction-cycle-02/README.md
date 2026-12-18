# Phase 01: independent QA correction cycle 2

**Audit baseline:** `89bd9a35`.

**Result:** every verifiable requirement in work packages A–E is corrected. Each fix is shown failing on the baseline and passing now:

| Suite | Baseline | Now |
|---|---|---|
| Engine | 0 / 27 | 27 / 27 |
| Browser | 1 / 9 | 9 / 9 |
| Live Coinbase | — | 23 / 23 |

Two further defects were found while correcting (A2-01, A2-02).

**Status: PHASE 01 — BLOCKED OR CORRECTIONS REQUIRED — NOT MERGED — NOT DEPLOYED.** The open items are in `PRODUCTION_RELEASE_GATE.md`:
- Firefox, WebKit, devices and manual screen-reader acceptance;
- the second asset class;
- legal review;
- five pre-existing site-suite failures;
- push, merge and deployment, which await authorization.

| Document | Contents |
|---|---|
| `DEFECT_REGISTER.md` | QA2-01 … 25 (+07b, 08b), A2-01, A2-02: reproduction, exact baseline failure, root cause, fix, result, regression, limits |
| `HISTORICAL_DATA_VERSIONING.md` | Observation times, versions, resolver, persistence, retention budgets |
| `BACKTEST_INTEGRITY_REPORT.md` | Availability modes, data vintages, gaps, stops, terminal costs, hash, annualization |
| `EVIDENCE_CONTRACT_REPORT.md` | Packet schema 1.2: the authoritative contract, verification, gates, migration |
| `FINANCIAL_INTEGRITY_REPORT.md` | Allocations, autopsy, paper fills, FX validation, exposure, correlation, reconciliation |
| `ADVERSARIAL_TEST_RESULTS.md` | Every suite before and after; site-failure root causes; test changes; performance |
| `BROWSER_VERIFICATION.md` | Chromium results; Firefox and WebKit blockers; automated vs manual accessibility |
| `LIVE_PROVIDER_VERIFICATION.md` | Real Coinbase run, source parity, live persistence, history budget |
| `UPDATED_TRACEABILITY.csv` | Every work-package item → defect → code → test → before and after → status |
| `PRODUCTION_RELEASE_GATE.md` | Gate-by-gate status and decision |
| `PHASE_HANDOFF.md` | Owner actions, contract versions, commands |
| `PR_DESCRIPTION.md` | The text used for PR #24 |
| `evidence/` | `logs/` (before and after), `screenshots/`, `visual/` (126-combination matrix), `live/` |
