# Final defect register: Phase 01

## Earlier QA cycles (all closed and retested this cycle)

| Range | Source | Status | Retest |
|---|---|---|---|
| D-01 … D-27, A-01 | `../independent-qa/DEFECT_REGISTER.md` (QA cycle 1) | all PASS | adversarial 21 + e2e 15; reliability 10 |
| QA2-01 … QA2-25, A2-01, A2-02 | `../independent-qa/correction-cycle-02/DEFECT_REGISTER.md` (QA cycle 2) | all PASS | QA2 27 + e2e 9 |

## Final-gate cycle

| ID | Severity | Finding | Resolution | Verification | Status |
|---|---|---|---|---|---|
| F-01 | P0 (release) | Live Coinbase and Twelve Data were on by default while commercial data rights are unresolved (Twelve Data terms: "solely for Internal Use"; Coinbase primary terms not retrievable) | `LIVE_DATA_ENABLED` defaults to false for both; UI shows an off notice; import mode kept fully functional | `e2e_live_off_default` 5/5 | FIXED; turning it on is an owner decision |
| F-02 | P1 | The NYSE calendar was encoded only to 2026, with no expiry handling | Verified 2016–2028 (3,267 sessions) against `exchange_calendars` 4.13.4 and the official NYSE 2026–2028 tables. `status()` warns at 180 days; after expiry US listings fall back to unverified `provider` sessions | `test_calendar_verification` 6/6 | FIXED |
| F-03 | P1 | Non-US listings and imported unknown sessions could be aggregated with assumed sessions | `provider` calendar: no slots, no 4h/1d/1w aggregation, no gap claims, no annualisation; LSE never uses xnys | `test_calendar_verification`; `e2e_gold_xauusd` | FIXED |
| F-04 | P1 | XAU/USD: no explicit metal-spot identity or price basis; risk of confusion with futures | `metal-spot` asset class shown as "precious metal spot (not a futures contract)"; `csv-basis` (last/bid/ask/mid/unknown) recorded | `e2e_gold_xauusd` 6/6 | FIXED |
| F-05 | P2 | Stock adjustment basis not stated | "split-adjusted, not dividend-adjusted", checked against the live AAPL 2020 split (124.8075 = 499.23/4) | live check log | FIXED |
| F-06 | P2 | Watchlist footnote still described live data as available | Replaced in EN/ES/DA | locales 18 | FIXED |
| F-07 | P3 (test) | Independent reference expected a stop fill at 11:00; the engine filled at 12:00 | The reference was wrong (the 11:00 low of 97 is above the 96 stop); reference corrected and documented; engine unchanged | `test_independent_reference` 10/10 | CLOSED (no product defect) |
| F-08 | P2 (regression, this cycle) | Saved third-party HTML evidence broke site suite S20 | Evidence stored as `.html.txt` | S20 8/8; site 53/58 | FIXED before commit |

## Open: not fixable in this PR

| ID | Item | Owner |
|---|---|---|
| O-01 | Firefox and WebKit runs | owner or QA with a full browser install (`CROSS_BROWSER_TEST_RESULTS.md`) |
| O-02 | Physical-device and screen-reader acceptance | manual QA (`ACCESSIBILITY_VERIFICATION.md`) |
| O-03 | Data-rights confirmation or licences for Coinbase and Twelve Data | owner (`DATA_RIGHTS_AND_LICENSING.md`) |
| O-04 | Five site-wide failures that also fail on main | owner (`SITEWIDE_REGRESSION_REPORT.md`) |
| O-05 | Phase 00 design approval; master package for Phases 09/10 and the G0–G7 definitions | owner |
| O-06 | Standalone warm-cache "usable in ≤ 3 s" measurement on reference hardware | QA |
