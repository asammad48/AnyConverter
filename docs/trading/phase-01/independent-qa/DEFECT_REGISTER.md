# Phase 01 — Independent QA correction cycle: defect register

Baseline audited: `00ce37e3` (branch `claude/modest-noether-7wm6pf`). Corrections are local commits on the same branch and have **not** been pushed.

The audit named "25 scenarios" but did not include the list. The IDs below were derived one-to-one from the ten critical corrections, the reliability requirements and the missing functionality the audit did list (see `ADVERSARIAL_TEST_PLAN.md` for the mapping). One defect (A-01) was found while correcting and was also present in the baseline.

Severity scale: **P0** produces a wrong historical or financial answer that looks valid; **P1** loses or corrupts user data, or makes an unsupported claim; **P2** a reliability fault with a visible symptom; **P3** missing explanation or capability.

"Before" means the test was run against an unchanged export of `00ce37e3` (`git archive 00ce37e3`, served separately). "After" means the corrected working tree. Logs: `evidence/logs/adversarial-core-{BEFORE,AFTER}.log` (Node) and `evidence/logs/adversarial-ui-{BEFORE,AFTER}.log` (Chromium).

| ID | Sev | Requirement | Before | After | UI evidence |
|---|---|---|---|---|---|
| D-01 | P0 | Unknown availability never replaced by close time in strict mode | FAIL (core + UI) | PASS | `evidence/screenshots/D-01-time-machine-modes.png`, `visual/*-time.jpg` |
| D-02 | P0 | Separate strict and assumption replay modes | FAIL (core + UI) | PASS | same |
| D-03 | P1 | Closed vs complete aggregates; exchange-session calendars | FAIL (a, b, c) | PASS | Data tab coverage row |
| D-04 | P0 | Evidence-Time Machine: every availability predicate independently verified | FAIL | PASS | Time machine check banner |
| D-05 | P1 | Hash the entire canonical evidence packet | FAIL | PASS | Data tab snapshot list (`✓ hash`) |
| D-06 | P1 | Validate every financial input | FAIL | PASS | Risk/Backtest/Journal error notes |
| D-07 | P0 | Genuine walk-forward (isolated folds, warm-up, embargo, frozen params) | FAIL | PASS | Backtest → walk-forward table |
| D-08 | P1 | Bad walk-forward parameters must not freeze the browser | FAIL (hang > 4 s) | PASS (refused in ms) | "Cannot run: …" note |
| D-09 | P1 | Currency ledgers, base-currency consolidation with verified rates | FAIL (core + UI) | PASS | `visual/en-light-desktop-journal.jpg` |
| D-10 | P1 | Duplicate-fill key, reversal fees, paper-order atomicity | FAIL (a, b, c) | PASS | Journal notices |
| D-11 | P1 | Atomic restore with full schema validation | FAIL | PASS | "Restore failed … Nothing was changed." |
| D-12 | P2 | Reload all state after restore | FAIL (D-12b, isolated) | PASS | Journal/events visible right after restore |
| D-13 | P1 | Erased data must not reappear | FAIL | PASS | Empty journal after erase and after reload |
| D-14 | P2 | Preserve imported datasets (with consent) or clear temporary sessions | FAIL | PASS | "Keep this file on this device" checkbox |
| D-15 | P2 | Separate job channels | FAIL | PASS | Backtest survives Refresh |
| D-16 | P2 | Bounded, cancellable main-thread fallback | FAIL | PASS | "Background computation is unavailable…" |
| D-17 | P2 | Provider cancellation, retry, timeout, empty response | FAIL | PASS | "No data" state for empty response |
| D-18 | P2 | Coverage and gaps recalculated after refresh | FAIL | PASS | Data tab coverage after poll |
| D-19 | P2 | Detect provider revisions | FAIL | PASS | Data tab "Revisions" table |
| D-20 | P1 | No cross-instrument contamination | FAIL | PASS | Quote/time machine stay on the selected instrument |
| D-21 | P1 | Correct freshness and latency claims | FAIL | PASS | Chip "◐ Polled · last candle closed … ago · checked …" |
| D-22 | P2 | Empty, provisional-only and invalid datasets | FAIL (core) / PASS (UI) | PASS | No page errors on any tab |
| D-23 | P3 | Visual strategy-rule builder | FAIL | PASS | `evidence/screenshots/D-23-rule-builder.png` |
| D-24 | P3 | Configurable history loading with budgets | FAIL | PASS | History select; Data tab "History budget" |
| D-25 | P3 | Indicator availability and methodology explanations | FAIL | PASS | Data tab methodology table |
| D-26 | P3 | Better macro data where lawful (FRED/ALFRED vintages) | FAIL (core + UI) | PASS | Events tab: vintage availability, "older data vintage replaced" |
| D-27 | P3 | Risk: FX conversion with provenance, multiplier, exposure per currency | FAIL (UI) | PASS | Risk tab converter and exposure section |
| A-01 | P1 | In-memory storage fallback (no IndexedDB) returned wrapped objects | FAIL | PASS | Reliability journey 3 |

Missing-functionality items that are not code defects are tracked in `PRODUCTION_RELEASE_GATE.md`: live Coinbase verification in a real browser (now PASS 21/21 in Chromium, see `LIVE_PROVIDER_VERIFICATION.md`, which also lists two wording issues the live run found and fixed), second asset class (**BLOCKED_EXTERNAL**), Firefox/Safari/devices/screen readers (**NOT_TESTED**).

---

## Detail

Each entry gives the reproduction, root cause (short form; long form in `ROOT_CAUSE_ANALYSIS.md`), the failing test before, the fix, the passing test after, and the regression assessment.

### D-01 — Strict mode treated unknown availability as "available at close" (P0)
- **Reproduce (baseline):** import any CSV (no availability column); open Time machine; pick a past moment. Every bar is reported as "available", with the label "unknown (imported): treated as at close".
- **Root cause:** `makeBar` and `closedAsOf` filled `availableAtUtc` with `closeTimeUtc` whenever the source did not state it, so later checks could not tell a stated time from a guessed one.
- **Before:** `D-01 … strict expected 0 got 2` (core); `mode selector #tm-mode` (UI).
- **Fix:** `core/bars.js` — `availableAtUtc` is set only from an explicit source field (`meta.availableAtUtc` or a declared `availableAtClose`), otherwise `null`; `observedAtUtc` records when this app received the bar. `closedAsOf(bars, asOf, {mode:'strict'})` uses `availableAtUtc`, falling back to `observedAtUtc`, and excludes everything else.
- **After:** PASS (core and UI). With an imported file, strict mode at a past moment uses 0 bars and says why.
- **Regression:** live Coinbase bars are now known only from the time they were received, so a strict replay of a moment before the page was loaded uses no bars; the UI explains this and offers assumption mode. The e2e journey was updated to test both modes rather than weakened.

### D-02 — No separation between strict and assumption replay (P0)
- **Reproduce:** baseline has one mode; there is nowhere to see which items were assumed.
- **Root cause:** a single code path with an implicit assumption.
- **Before:** `expected true got undefined` (core: no `availabilityAssumed` flag); UI has no `#tm-mode`.
- **Fix:** `closedAsOf(…, {mode:'assumed'})` returns flagged copies (`availabilityAssumed`, `assumedAvailableAtUtc`); `buildEvidencePacket` records every assumption in `provenance.assumptions`; UI selects `#tm-mode` (Time machine) and `#j-mode` (autopsy), strict by default; `J.autopsy(…, {mode})` reports `mode` and `assumedBars`.
- **After:** PASS. **Regression:** none found; snapshots from the header button are always strict.

### D-03 — Aggregation and calendars (P1)
- **Reproduce:** (a) daily bar from 23 of 24 hourly bars was presented as a normal bar; (b) no exchange calendar: equity gaps over weekends/nights reported as missing data; (c) CSV rejected 09:30 New York session-aligned hourly bars.
- **Root cause:** `aggregate` only checked "closed"; buckets were UTC-aligned; one generic calendar.
- **Before:** `expected false got undefined`; `xnys calendar`; `row 2: timestamp not aligned to 1h bar open`.
- **Fix:** `CALENDARS` (`24x7`, `xnys` Mon–Fri 09:30–16:00 America/New_York with DST; `session` kept as an alias); `expectedSlots`, `coverage`; aggregates carry `status`, `complete`, `expected`, `constituents`; incomplete buckets are excluded from analysis and backtests (`requireComplete`). NYSE holidays are not modelled; such gaps are labelled `missing-or-holiday`.
- **After:** PASS. **Regression:** only buckets with full coverage feed indicators; the Data tab shows how many were excluded.

### D-04 — Time machine did not verify availability predicates (P0)
- **Reproduce:** aggregated higher-timeframe bars at a past moment inherited the guessed availability and passed the check.
- **Root cause:** the "violations" count trusted `closedAsOf`, which itself used the guessed field.
- **Before:** `expected 0 got 1`.
- **Fix:** `contracts.verifyPacket` independently re-checks each evidence item (`available-after-as-of`, `availability-unknown-in-strict-mode`, `assumption-not-recorded`, `invalid-availability-time`); the Time machine also re-checks every bar it uses and refuses to save a snapshot when any check fails.
- **After:** PASS. **Regression:** none.

### D-05 — Snapshot hash covered only part of the content (P1)
- **Reproduce:** change a dataset reference or methodology in a saved snapshot; the old hash still verified.
- **Root cause:** `buildAnalysisSnapshot` hashed a subset (ids and scores).
- **Before:** `C.buildEvidencePacket` missing.
- **Fix:** evidence packet schema 1.1: the content hash is SHA-256 of the canonical JSON of the whole packet (evidence values, excluded items, methodology, dataset hashes, provenance with assumptions, scores, conflicts, gaps). `validateEvidencePacket` recomputes it; the id is derived from the hash.
- **After:** PASS (tampering any field is detected). **Regression:** snapshots saved before the fix keep the old schema and still list; new ones use 1.1.

### D-06 — Financial inputs not fully validated (P1)
- **Reproduce:** Risk with multiplier 0, fee −5 or lot step "abc" fell back silently to defaults; backtest accepted 1e9 bps fees.
- **Root cause:** optional inputs defaulted when invalid.
- **Before:** `multiplier 0 expected false got true`.
- **Fix:** `risk.positionSize` and `backtest.validateRules` bound every input (bps 0–1000, capital 1–1e15, prices ≤ 1e12, multiplier, lot, quantity); invalid values are errors, never silent defaults. `journal.validateOrder` checks paper orders the same way. UI shows the errors; the Risk tab adds `#r-mult`.
- **After:** PASS. **Regression:** none; existing hand-calculated sizing still 18 units.

### D-07 — Walk-forward was one replay sliced into windows (P0)
- **Reproduce:** baseline ran one backtest over all bars and read each "fold" from the equity curve, so test windows inherited positions and indicator state from training.
- **Root cause:** no per-fold run, no warm-up, no flat start/end.
- **Before:** `T.runWalkForward` missing.
- **Fix:** `backtest.runWalkForward` runs an in-sample and an out-of-sample replay per fold; warm-up bars feed indicators only (`tradeFromIndex`); each fold starts and ends flat (`forceExitAtEnd`); an embargo separates train and test; the rules are frozen and hashed (`rulesHash`) and checked unchanged on every fold. The UI runs it as a `walkforward` job on the backtest channel.
- **After:** PASS. **Regression:** walk-forward numbers differ from the baseline by design.

### D-08 — Walk-forward with testBars 0 hung the tab (P1)
- **Reproduce:** set Test bars to 0 and run.
- **Root cause:** loop advanced by `testBars`; 0 never terminated.
- **Before:** `child did not finish within 4 s (hang)`.
- **Fix:** `walkForward` validates whole numbers within bounds and caps folds (default 200, max 1000) before any work; the UI validates before queueing.
- **After:** PASS (refused immediately). **Regression:** none.

### D-09 — One ledger for all currencies (P1)
- **Reproduce:** import USD and EUR fills; cash and P&L were summed as one number.
- **Root cause:** ledger had a single cash account.
- **Before:** `byCurrency` missing (core); `per-currency ledger shown` (UI).
- **Fix:** `journal.ledger` keeps a FIFO ledger per currency; totals appear only for a single currency. `journal.consolidate(ledger, base, rates)` converts to a base currency only with a rate that has a value, a source and an as-of time, otherwise it reports e.g. "needs a EUR to USD rate". UI: per-currency starting cash `#j-cash-CCY`, base currency `#j-base`, rate inputs with source and time, per-currency reconcile `#j-stmt-CCY`, fill currency `#j-ccy`. Unknown instrument currency stays unknown (never assumed USD).
- **After:** PASS. **Regression:** older journals with one numeric starting cash are migrated to the currency of their fills on load.

### D-10 — Fills and paper orders (P1)
- **Reproduce:** (a) two fills that differed only by currency or fee were merged as duplicates; (b) a reversal fill charged its whole fee to the closing trade; (c) settling orders mutated state before the save, so a failed save left half-applied orders.
- **Root cause:** duplicate key used a few fields; fee not split; in-place mutation.
- **Before:** `currency differs expected false got true`; `closing trade gets 1/3 expected ≈1 got 3`; `J.settleOrders` missing.
- **Fix:** `fillKey` uses the full record; reversal fees are split pro rata by quantity; `settleOrders` is pure and returns a new state; the UI swaps state only after a successful save and rolls back otherwise. `placeOrder` uses `validateOrder`.
- **After:** PASS. **Regression:** the e2e journal journey (FIFO +25.00, fees 2.30, reconcile) still passes.

### D-11 — Restore was not atomic (P1)
- **Reproduce:** restore a backup with one bad record; earlier records were already written.
- **Root cause:** records written one by one, validation per record.
- **Before:** `S.validateBackup` missing.
- **Fix:** `store.validateBackup` checks the whole file (schema, sections, keys, types); `restoreAll` writes all stores in one IndexedDB transaction (or swaps the memory store at once). Export schema `tis-export-2.0`; `1.0` files are still accepted.
- **After:** PASS. **Regression:** the e2e journey checks the new schema name.

### D-12 — Restore did not reload the open page (P2)
- **Reproduce:** in an empty browser profile, restore a backup that contains journal and events; the Journal tab stays empty until reload.
- **Root cause:** after import only the watchlist was reloaded.
- **Before:** the first UI test (D-12) passed on the baseline only because D-13 kept old data in memory. The isolated test **D-12b** fails: `journal fills not loaded into the open page after restore`.
- **Fix:** `importData` → `restoreAll` → `resetSession()` → `reloadAll()` (watchlist, journal, events, settings).
- **After:** D-12 and D-12b PASS. **Regression:** none.

### D-13 — Erased data reappeared (P1, privacy)
- **Reproduce:** import fills, erase all local data: the journal is still shown; a pending save could write it back.
- **Root cause:** erase cleared storage but not memory; in-flight writes were not fenced.
- **Before:** `journal still in memory after erase`.
- **Fix:** `clearAll` is atomic and bumps a generation counter; every save passes `S.gen()` and stale writes are dropped; the UI resets the session and reloads from storage.
- **After:** PASS (also after reload). **Regression:** none.

### D-14 — Imported datasets lost on reload (P2)
- **Reproduce:** import a CSV, reload, click it in the watchlist: nothing loads.
- **Root cause:** imported bars lived only in memory, while the watchlist entry persisted.
- **Before:** `waitForSelector: Timeout`.
- **Fix:** a `datasets` store (IndexedDB v3); the import dialog has an unticked "Keep this file on this device" checkbox (`#csv-keep`). Kept files reopen as "Imported file"; files that were not kept show a clear message asking for a re-import. Datasets are exported only when "Include imported price files" is ticked.
- **After:** PASS. **Regression:** none.

### D-15 — A routine refresh cancelled a running backtest (P2)
- **Reproduce:** start a long backtest, press Refresh: "Cancelled".
- **Root cause:** one worker and one cancel for all jobs.
- **Before:** `backtest was cancelled by the refresh`.
- **Fix:** one worker per channel (`analysis`, `backtest`); refresh and analysis cancel only their channel; changing instrument cancels both.
- **After:** PASS. **Regression:** none.

### D-16 — Unbounded main-thread fallback (P2)
- **Reproduce:** disable Web Workers, import 60,000 bars: the tab froze.
- **Root cause:** fallback ran full jobs synchronously.
- **Before:** `explains the main-thread limit`.
- **Fix:** fallback analyses at most 5,000 bars per horizon in chunks (cancellable between steps) with an explicit notice; backtests over 20,000 bars are refused with a "too large" message.
- **After:** PASS. **Regression:** none with workers (the normal case).

### D-17 — Provider cancellation, retry, timeout, empty responses (P2)
- **Reproduce:** abort during retry → retried; timeout reported as network; empty `[]` treated as success.
- **Root cause:** a single catch for all failure types.
- **Before:** `empty response must be an error with code "empty", got null`.
- **Fix:** `fetchJson`: user abort → `cancelled` (no retry); timeout → `timeout`; codes quota/server/http/network/invalid; listeners removed after each attempt; empty candle list → `empty`, shown as a "No data" state.
- **After:** PASS. **Regression:** 429 journey still shows the rate-limit state.

### D-18 — Coverage and gaps not recalculated after a poll (P2)
- **Root cause:** polls appended bars without recomputing gaps.
- **Before:** `B.mergeRefresh` missing.
- **Fix:** `mergeRefresh` returns bars, gaps, coverage, invalid, conflicts, revisions; the UI uses it on every poll.
- **After:** PASS.

### D-19 — Provider revisions silently overwrote closed candles (P2)
- **Before:** `B.mergeRefresh is not a function`.
- **Fix:** a closed candle that comes back with different values is updated, flagged `revised` and logged; the Data tab lists revisions and the snapshot provenance counts them.
- **After:** PASS.

### D-20 — Cross-instrument contamination (P1)
- **Reproduce:** click ETH-USD, then BTC-USD; the late ETH answer replaced the BTC view. Time machine state also survived an instrument change.
- **Root cause:** no request sequencing; per-instrument state not reset.
- **Before:** `time machine still shows the previous instrument`.
- **Fix:** `loadSeq` and per-load abort; `applyData` ignores non-current instruments; `resetInstrumentState` clears analysis, time machine, compare, notes and rules; job results for another instrument are discarded.
- **After:** PASS.

### D-21 — Unmeasured freshness claim (P1)
- **Reproduce:** chip said "Delayed ≤1 min" regardless of the data's age.
- **Root cause:** hard-coded text.
- **Before:** `unmeasured latency claim on fresh data: ◐ Delayed ≤1 min · 0 s ago`.
- **Fix:** chip states what was measured: "◐ Polled · last candle closed X ago · checked Y ago"; Stale when the newest closed candle is older than two bars or polls fail for 5 minutes; Cached, Offline and Imported states. The Data tab shows requested→received times and the measured round trip.
- **After:** PASS (fresh and stale cases).

### D-22 — Empty, one-bar and provisional-only data (P2)
- **Before:** core: `one bar: refused with a message, not a crash expected false got true`; UI: no page error (PASS).
- **Fix:** `backtest.run` needs ≥ 2 bars; guards in Time machine, backtest and journal for no closed bars.
- **After:** PASS.

### D-23 — No visual rule builder (P3)
- **Before:** `entry "Add condition" button` missing.
- **Fix:** Backtest tab: entry (ALL) and exit (ANY) condition lists with whitelisted indicators, price fields and numbers; comparison operators; add/remove (max 8); live preview with validation (`#rb-preview`); rules saved per instrument.
- **After:** PASS. Screenshot `evidence/screenshots/D-23-rule-builder.png`.

### D-24 — History depth not configurable (P3)
- **Before:** `history depth control` missing.
- **Fix:** `#tis-history` (Standard / Extended / Maximum), saved in settings; provider budget `HISTORY {maxPages: 30, maxBars: 9000}` per timeframe; the Data tab shows the preset, bars received and the limit.
- **After:** PASS.

### D-25 — No indicator methodology/readiness explanation (P3)
- **Before:** `I.methodology` missing.
- **Fix:** `indicators.FORMULAS` and `methodology(bars)` (formula, version, units, parameters, warm-up bars, first ready time, ready now); Data tab table.
- **After:** PASS.

### D-26 — No lawful macro-data path (P3)
- **Reproduce:** baseline accepted only its own events CSV; an ALFRED/FRED download was rejected.
- **Fix:** `events.parseFredCsv`. ALFRED vintage columns (`SERIES_YYYYMMDD`) make each value available only at the end of its release day in New York (conservative: the exact release minute is not in the file). A plain FRED download has no release dates, so values get `availableAtUtc: null` and are listed under "Availability unknown", never used as evidence. The Events tab detects the format automatically. FRED data is public; each series' own terms still apply and the source link is kept.
- **Before:** core and UI FAIL (`ALFRED vintages imported as three economic releases`). **After:** PASS. **Regression:** the existing events import journey still passes.

### D-27 — Risk lab lacked FX provenance, multiplier and exposure (P3)
- **Fix:** Risk tab: contract multiplier (`#r-mult`, validated); FX converter that refuses a rate without a source and an as-of time and shows both with the result; exposure of open journal positions per currency (gross, net, cash, gross ÷ equity, Herfindahl), with a combined figure only when sourced rates exist. Volatility (annualized realized) and drawdown were already present and are unchanged.
- **Before:** UI FAIL (no inputs). **After:** PASS.

### A-01 — Memory fallback returned `{result}` instead of the value (P1, found during correction; present in baseline)
- **Reproduce:** run with IndexedDB unavailable; read back a saved value.
- **Root cause:** `tx()` without a database returned the wrapper object.
- **Before:** `A-01-BEFORE.log` FAIL. **After:** `A-01-AFTER.log` PASS; reliability journey 3 passes.
