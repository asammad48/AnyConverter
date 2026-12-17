# Correction cycle 2: defect register

**Baseline audited:** `89bd9a359db40e984f53b5f3f02c170f8e6ed5db` (pushed head of PR asammad48/AnyConverter#24).

**Corrections:** local commits on `claude/modest-noether-7wm6pf`. They are not pushed, merged or deployed.

**QA2 IDs.** The second audit's QA2-01 … QA2-25 list was not included with the request. The IDs below are therefore derived one-to-one from work packages A–E, in the order the audit listed them. Each work-package item is mapped to an ID in `UPDATED_TRACEABILITY.csv`. Work package F (release and reliability) is reported in `PRODUCTION_RELEASE_GATE.md` and `BROWSER_VERIFICATION.md`. Two defects found while correcting are A2-01 and A2-02.

**Before and after.** "Before" is the same test run against an untouched `git archive 89bd9a35`, served on its own port. "After" is the corrected tree.

**Logs:** in `evidence/logs/`:

| Suite | Before | After |
|---|---|---|
| Engine (`qa2-core-*.log`) | 0 / 27 | 27 / 27 |
| Browser (`qa2-ui-*.log`) | 1 / 9 | 9 / 9 |

**Test files:**
- `tests/trading/test_qa2_phase01.js` (engine)
- `tests/trading/e2e_qa2_phase01.js` (Chromium)
- `tests/trading/live_coinbase_check.js` (live, no mocks)

**Severity scale:**
- **P0:** wrong historical or financial result that looks valid.
- **P1:** wrong data, integrity or unsupported claim.
- **P2:** reliability or transparency.
- **P3:** missing explanation.

| ID | Sev | Requirement (WP item) | Baseline result (exact failing assertion) | After |
|---|---|---|---|---|
| QA2-01 | P0 | A1, A2: immutable first observation, separate last observation | `first observation set on receipt expected "2026-01-05T02:00:00.000Z" got undefined` | PASS |
| QA2-02 | P0 | A3: persistent candle version history | `versions array` (no history; old values overwritten) | PASS |
| QA2-03 | P0 | A4, A5: as-of version resolver used by Time machine, indicators, backtest, walk-forward, autopsy, packets | `resolveAsOf is not implemented` | PASS (+ QA2-07b) |
| QA2-04 | P1 | A6, A7: persistence across reloads; retention and storage budgets | `storage limits are declared` (none existed) | PASS (+ UI test across reload, export, restore and erase) |
| QA2-05 | P1 | A8: no availability claim without established availability | `an empty packet is not reported as verified expected false got true`; UI: `✓ Independently re-checked` shown with nothing checked | PASS |
| QA2-06 | P0 | B1, B2, B3: strict and assumption backtests; availability at each decision; assumptions recorded | `availability report` (no per-decision availability) | PASS |
| QA2-07 | P0 | B4: revised values must not reach earlier decisions | fills differ from what was knowable: `expected [[33,"buy",95.559345],…]` | PASS (+ QA2-07b aggregated horizons) |
| QA2-08 | P1 | B5, C8: gap-aware execution and indicator policy; returns never span gaps | `gap report` (entries filled across missing bars) | PASS (+ QA2-08b) |
| QA2-09 | P0 | B6: reject invalid computed stop before entry | `no entry with a negative stop expected 0 got 28` | PASS |
| QA2-10 | P1 | B7: identical terminal costs for strategy and benchmark | `benchmark final value … expected ≈9011.668 got 9148.438` | PASS |
| QA2-11 | P1 | B8: every computation-affecting option in the result hash | `hash changes with {"forceExitAtEnd":true}` (hash unchanged) | PASS |
| QA2-12 | P1 | B9: exchange-calendar annualization | `annualization is not implemented` (24/7 figures used for every market) | PASS |
| QA2-13 | P0 | C1, C3: exact constituent timestamps; duplicates never complete a bucket | `duplicate hour cannot replace the missing one expected [false,23] got [true,24]` | PASS |
| QA2-14 | P1 | C2: incomplete status propagates through every level | `expected [false,1] got [true,null]` | PASS |
| QA2-15 | P1 | C4: weekend and after-hours bars rejected (NYSE) | `Saturday rejected expected false got true` | PASS |
| QA2-16 | P1 | C5: date-only daily rows are session dates | `row 2: timestamp "2026-01-05" has no timezone…`; with UTC the session moved to Sunday | PASS |
| QA2-17 | P1 | C6: verified NYSE holidays and early closes; unsupported dates refused | `holiday is not implemented` | PASS |
| QA2-18 | P1 | C7: strict field validation of timestamps | `2026-02-30T10:00:00Z expected null got 1772445600000` (rolled into 2 March) | PASS |
| QA2-19 | P1 | D1, D2: dataset hash covers every relevant field | `hash ignores firstObservedAtUtc` (also currency, venue, source, version, …) | PASS |
| QA2-20 | P0 | D3–D6: assumed times, full schema, scores and references verified; invalid packets never saved or exported | `assumed times checked expected [e1:assumed-after-as-of, e2:assumed-time-invalid] got []`; UI: empty and tampered packets saved and exported | PASS |
| QA2-21 | P1 | D7, D8: explicit legacy migration; one authoritative contract | `migrateSnapshot is not implemented` | PASS |
| QA2-22 | P0 | E1, E2: per-trade reversal allocations; correct autopsy quantities and prices | engine: `long trade allocations expected …`; UI: `Quantity 15.000000` for a 10-unit trade | PASS |
| QA2-23 | P1 | E3: no paper fills on incomplete candles | `fills on the first complete candle expected [102,…04:00] got [100,…00:00]` | PASS |
| QA2-24 | P1 | E4, E5, E6: one FX validator; declared vs verified; cost vs market exposure | `validateFxRate is not implemented`; risk converter accepted `asOfUtc: "yesterday"` | PASS |
| QA2-25 | P1 | E7, E8: aligned correlation intervals; reconciliation coverage | `alignedReturns is not implemented`; unreconciled balances not reported | PASS |
| A2-01 | P1 | found: `store.get` of a missing key | browser on baseline: `get(missing) -> [object IDBRequest]` (`A2-01-store-get-missing.log`) | returns `undefined` |
| A2-02 | P1 | found: header snapshot of freshly imported data saved with 0 evidence | baseline UI log QA2-20: the saved packet had no evidence (`Cannot set properties of undefined`) | as-of keeps milliseconds; empty packets refused |

---

## Detail

### QA2-01: first and last observation (WP A1, A2)
- **Reproduction:** Load BTC-USD. Reload the page; the provider returns the same candle values. Strict replay of a moment between the two loads sees nothing, because every candle's single `observedAtUtc` was overwritten by the refresh.
- **Failing test (baseline):** `QA2-01 … first observation set on receipt expected "2026-01-05T02:00:00.000Z" got undefined`.
- **Root cause:** A refresh replaced the stored bar with the fresh object, so the observation time moved forward. A candle first seen while forming kept no distinction between "seen forming" and "seen closed".
- **Correction:** `bars.makeBar` sets `firstObservedAtUtc` and `lastObservedAtUtc`. `mergeRefresh` keeps the first observation of an unchanged closed candle and moves only the last. A candle is known as closed from the first refresh that returns it closed.
- **After:**
  - Engine test: PASS.
  - Browser test QA2-01/02/04: the data tab shows first and last observation.
  - Live: after a real reload, 897 of 897 older closed candles kept their first observation (`evidence/live/live-coinbase.log`).
- **Regression:** none. `observedAtUtc` is still written for older readers.
- **Limitations:** The first observation is when this application received the candle. It is an upper bound on availability, not the publication time.

### QA2-02: candle version history (WP A3)
- **Reproduction:** Load. Reload; the provider returns a different close for a closed candle. Baseline: the old value is overwritten and only a session-memory log of the revision exists, lost on reload.
- **Correction:** A revised closed candle gets `versions` = `[{versionId, open, high, low, close, volume, firstObservedAtUtc, lastObservedAtUtc}, …]`. The current values are always the latest version, and `revisionCount` and `versionId` are set. The Data tab's "Candle version history" is derived from the stored versions, so it survives reloads.
- **After:** engine PASS. The browser test shows version v2 with the previous and the revised close after a reload.
- **Limitations:** A revision detected while the page is closed is first observed at the next load.

### QA2-03: as-of resolver used everywhere (WP A4, A5)
- **Correction:** `bars.resolveAsOf(bar, asOf, mode)` returns the version known at `asOf`, or null. Its rules:
  - The original version is known from the stated availability, else from the first observation. In assumption mode an unknown time is assumed to be the close.
  - Revisions are known only from their own first observation; they are never back-dated.
  - A moment whose version was dropped by retention is reported as unknown.

  `closedAsOf` uses the resolver, so every engine that takes bars through it does too:
  - Time machine
  - "now" analysis and indicators
  - autopsy
  - evidence packets

  The backtest and walk-forward engine resolves the version per decision (QA2-07). Aggregated horizons build their own versions from their constituents' versions (QA2-07b).
- **After:** engine test (closes, regime score and autopsy evidence equal the original vintage) PASS; browser QA2-03 PASS (resolver on a stored, live-merged revised candle).

### QA2-04: persistence, retention and budgets (WP A6, A7)
- **Correction:**
  - **Per-candle budget:** `S.LIMITS` = `maxVersionsPerBar` 10. `mergeRefresh` keeps the original version and the latest ones. Dropped versions are recorded in `droppedVersions` as an interval whose vintage is unknown.
  - **Cache budget:** `maxCacheEntries` 60, `maxCacheBytes` 60 MB, `maxCacheBars` 20,000. `pruneCache()` evicts the least recently saved series and runs after every save.
  - **Persistence:** Loads and polls merge into the stored history and save it.
  - **Export and restore:** Export can include the market-data history (`#tis-export-cache`). Restore validates every cached bar and version history.
- **After:**
  - Engine: retention and the unknown-interval behaviour PASS.
  - Browser test: version history persists across reload, is exported with exact values, removed by erase and brought back by restore. PASS.
- **Limitations:** Market-data history is not in a backup unless that box is ticked.

### QA2-05: no claim without established availability (WP A8)
- **Reproduction:** Import a CSV (no availability column) and open the Time machine in strict mode. Baseline: "✓ Independently re-checked: every bar used had closed …" even though nothing was used. The baseline also saved snapshots holding no evidence.
- **Correction:**
  - `verifyPacket` returns `ok:false` with `status:'no-evidence'` when nothing could be checked.
  - The Time machine shows "Nothing to verify … no evidence is shown or claimed" and disables saving.
  - `savePacket` refuses packets without evidence.
- **After:** engine PASS; browser QA2-05 PASS; an existing e2e check was updated to assert this (see `ADVERSARIAL_TEST_RESULTS.md`).

### QA2-06: strict and assumption backtests (WP B1–B3)
- **Correction:** `backtest.run(…, {mode})` (engine 1.2.0) works per decision:
  - A decision on bar i, at its close, happens only if every bar up to i is available by then.
  - **Strict:** availability is the stated time, else the first observation.
  - **Assumption:** a bar with no stated time that had not yet been observed at its own close is assumed available at that close.
  - Every assumed bar is recorded as consecutive runs (`availability.assumptionRuns`) and counted (`assumedBars`).
  - The result reports `decisionsEvaluated` and `decisionsSkippedUnavailable`.
  - Backtest tab: mode select `#b-mode` (strict by default) and an availability report. A strict run with nothing knowable says so and points to assumption mode.
- **After:**
  - Engine: exact counts — 50 evaluated, 49 skipped for late-published bars; 100 assumed bars recorded as one run.
  - Browser: strict gives 0 decisions and 0 trades. In assumption mode the trades and net return equal the Node engine on the same file, and 1,199 bars are listed as assumed.

### QA2-07 and QA2-07b: revisions never contaminate earlier decisions (WP B4)
- **Correction:** The backtest builds one data vintage per revision time and uses, for each decision, the vintage known at that decision. Fills, stops and marks use the vintage at that bar's close. The aggregator gives aggregated bars their own versions, one per constituent revision time.
- **After:** a sharp revision of bar 60, first observed at bar 120. Point-in-time fills up to index 121 equal the run on the original data. A back-dated run is checked to differ, so the test is meaningful.
- **Limitations:** At most 200 distinct revision times per run (`LIMITS.maxRevisionViews`). Beyond that the run is refused, not approximated.

### QA2-08 and QA2-08b: gaps (WP B5, C8)
- **Correction:**
  - **Entries:** `gapPolicy` `skip-signal` (default) never fills an entry across a missing bar. `next-available` fills and flags `afterGap`. Exits are always filled at the next available bar.
  - **Indicators:** `indicatorGapPolicy` `flag` (counts decisions whose indicator look-back spans a gap) or `skip-decision`.
  - **Returns:** `bars.contiguousReturns` and `risk.alignedReturns` never form a return across a missing slot. The Risk tab's volatility and correlation use them.
- **After:** engine PASS, with exact log returns. The Backtest tab reports missing bars, skipped signals, fills after a gap and decisions with a gap in the look-back.

### QA2-09: invalid protective stop (WP B6)
- **Correction:** Before an entry is filled, the stop is computed as entry open − multiple × ATR. If the stop is not strictly between 0 and the entry price, the entry is refused and listed in `rejectedEntries` with the computed stop and the reason.
- **Test fixture note:** The first fixture had about 1.5 % ranges, where 50 × ATR still gives a valid stop. It was replaced by wide-range bars, with a precondition that the rules trade without a stop. Re-run on the baseline, the result is `expected 0 got 28`: 28 entries with a negative stop.

### QA2-10: terminal costs (WP B7)
- **Correction:**
  - `forceExitAtEnd`: the benchmark's last value pays the same exit slippage and fee as the strategy.
  - Otherwise both are marked at the last close without exit costs.
  - The policy is stated in `assumptions.terminal`.
- **After:** the exact benchmark value is computed by hand in the test.

### QA2-11: complete result hash (WP B8)
- **Correction:** The hash covers:
  - the engine version and the rules;
  - every option: mode, gap policies, calendar, trade-from index, forced exit, periods per year, seed;
  - the full dataset hash (QA2-19) and a hash of the version histories.

### QA2-12: calendar annualization (WP B9)
- **Correction:** `backtest.annualization(tf, calendar)`:
  - **24x7:** 365 days a year.
  - **xnys:** 252 sessions a year × bars per session (30m 13, 1h 7, 4h 2), so 1h = 1,764 bars a year.
  - **Weekly:** 52 a year.

  The UI no longer passes 24/7 figures for every market. The Risk tab's volatility uses the same convention.
- **Limitations:** Early-close days are not counted separately (stated in the convention).

### QA2-13 and QA2-14: aggregation (WP C1–C3)
- **Correction:** `aggregate` compares the exact expected slot set:
  - **Not counted:** duplicates (`duplicateConstituents`), off-slot bars (`unexpectedConstituents`) and missing slots (`missingConstituents`, listed exactly).
  - **Propagation:** any incomplete constituent makes the aggregate incomplete (`incompleteConstituents`).
  - **Values:** taken from on-slot constituents only.

### QA2-15 to QA2-17: NYSE calendar (WP C4–C6)
- **Correction:**
  - **Holiday rules:** New Year's (no observance when 1 January is a Saturday), MLK, Washington's Birthday, Good Friday (Easter computation), Memorial, Juneteenth (from 2022), Independence, Labor, Thanksgiving, Christmas, with Saturday→Friday and Sunday→Monday observance.
  - **Special closures:** 2018-12-05 and 2025-01-09.
  - **Early closes (13:00):** 3 July (Monday–Thursday), the day after Thanksgiving, 24 December (Monday–Thursday).
  - **Verified range:** 2016-01-01 to 2026-12-31. Rows outside it are refused on import, and gaps there are labelled "calendar not verified".
  - **Session rules:** weekend, holiday and out-of-session rows are refused with the reason. Daily date-only rows map to that date's session; no timezone is needed or applied.
- **Verification:** trading days per year from the rules match the published NYSE counts — 2016: 252, 2023: 250, 2024: 252, 2025: 250, 2026: 251.

### QA2-18: timestamps (WP C7)
- **Correction:** Field-by-field validation (month, day in month, hour ≤ 23, minute ≤ 59, second ≤ 59, offset ≤ 14:59) for ISO, offset and naive forms. `contracts.isIsoUtc` refuses impossible dates too.

### QA2-19 to QA2-21: evidence contract (WP D1–D8)
- See `EVIDENCE_CONTRACT_REPORT.md`.
- **Packet schema 1.2:**
  - full dataset hash;
  - full schema validation;
  - assumed-time validation;
  - input re-verification;
  - save and export gates;
  - explicit migration of 1.0 and 1.1.
- **Test fixture note:** The cycle-1 D-05 fixture used a placeholder dataset hash `'aa'`. It was made schema-valid; its assertions are unchanged.

### QA2-22 to QA2-25: journal and risk (WP E1–E8)
- See `FINANCIAL_INTEGRITY_REPORT.md`.
- **Per-trade allocations:** `trades[].allocations` with role, quantity, price and fee share.
- **Autopsy:** quantities and prices from the allocations.
- **Paper fills:** never on candles with `complete === false`; `barQuality` is attached.
- **FX:** one validator, `contracts.validateFxRate`, with user-declared vs verified rates.
- **Exposure:** at cost and at market shown separately.
- **Correlation:** pairs identical intervals only.
- **Reconciliation:** reports `unverified` and `fullyVerified`.

### A2-01: missing-key reads returned the request object (found)
- **Reproduction (baseline):** In the browser console, `TIS.store.get('cache','no-such-key')` returns an `IDBRequest`.
- **Effect:** With an empty cache, the page treated the missing cache as cached data. On the baseline this was hidden only by a later crash in the same code path. Once that crash was removed, the rate-limit error showed as "1h is not available for this source".
- **Correction:** A request resolves to its `result`, which is `undefined` for a missing key. Cached entries are checked for a bars array before use.
- **Evidence:** `A2-01-store-get-missing.log`; browser test A2-01. The UI symptom does not reproduce on the baseline, because the crash masks it.

### A2-02: empty snapshot saved (found)
- **Reproduction:** Import a CSV and press "Save snapshot" within the same second. The as-of time is truncated to whole seconds, so it can fall before the import's observation time. All evidence is then excluded, and the empty packet was still saved.
- **Correction:**
  - the as-of time keeps its milliseconds;
  - `savePacket` refuses packets with no evidence;
  - packets that fail the contract or the input check are refused.
