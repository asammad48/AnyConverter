# Backtest integrity report (engine 1.2.0)

## Execution model (unchanged)

- **Signals:** evaluated on closed bar i and filled at the open of bar i+1.
- **Stops:** checked intrabar from the fill bar. A gap through the stop fills at the open.
- **Same-bar ambiguity:** resolved stop-first.
- **Costs:** fees and slippage are adverse on every fill.
- **Rules:** a whitelisted structure; no code is evaluated. Long only.

## New in this cycle

| Area | Rule | Option | Result field |
|---|---|---|---|
| Availability (B1–B3) | A decision on bar i is made at its close, only if every bar 0..i was available by then. Strict: stated time, else first observation. Assumption: a bar with no stated time, not yet observed at its close, is assumed available at the close. | `mode`: `strict` (default) or `assumed` | `availability.{mode, decisionsEvaluated, decisionsSkippedUnavailable, assumedBars, assumptionRuns, revisionViews, unknownVintageIntervals}` |
| Revisions (B4) | One data vintage per revision time. Each decision uses the vintage known at its close. Fills, stops and marks use the vintage at that bar's close. A moment in a dropped-version interval counts as unavailable. | none | fills carry `dataVersion`; `availability.revisionViews` |
| Gaps (B5) | An entry signal whose next bar is not the next calendar slot is not filled across the gap (default). Exits always fill at the next available bar. | `gapPolicy`: `skip-signal` or `next-available` (fill flagged `afterGap`) | `gaps.{missingSlotsBetweenBars, signalsSkippedForGap, fillsAfterGap}` |
| Indicator gaps (B5, C8) | Decisions whose indicator look-back (`requiredWarmup`) spans a gap are counted; optionally skipped. | `indicatorGapPolicy`: `flag` or `skip-decision` | `gaps.{decisionsWithGapInLookback, decisionsSkippedForGap}` |
| Protective stop (B6) | Stop = entry open − multiple × ATR(signal bar). If it is not strictly between 0 and the entry price, the entry is refused **before** execution. | rules `stop` | `rejectedEntries[{index, signalIndex, stopPrice, reason}]` |
| Terminal costs (B7) | Forced exit: strategy and benchmark both pay exit slippage and fee. Otherwise both are marked at the last close without exit costs. | `forceExitAtEnd` | `assumptions.terminal`; `benchmark[n-1]` |
| Result hash (B8) | SHA-256 of engine version, rules, every option (`mode, gapPolicy, indicatorGapPolicy, calendar, tradeFromIndex, forceExitAtEnd, periodsPerYear, seed`), the full dataset hash and the version histories. | none | `inputHash` |
| Annualization (B9) | Bars per year on the instrument's calendar: 24x7 uses 365 days (1h 8,760; 4h 2,190; 1d 365); NYSE uses 252 sessions × bars per session (30m 3,276; 1h 1,764; 4h 504; 1d 252); weekly 52. | `calendar`, or `periodsPerYear` override | `assumptions.annualization` |
| Walk-forward (B10) | Folds remain isolated, with warm-up, embargo, flat start and end, frozen hashed rules and bounded parameters. Mode, gap policy and calendar are passed to every fold. | same as run | each fold `outOfSample.{availability, gaps, rejectedEntries, inputHash}`; top-level `mode` |

## Evidence

| Check | Test | Result |
|---|---|---|
| 50 evaluated and 49 skipped when the last 50 bars were published 10 h after close | QA2-06 | exact |
| Unknown availability: strict gives 0 decisions; assumption gives 100 assumed bars in one run; fills equal close-time availability | QA2-06 | exact |
| A revision observed at bar 120 does not change fills up to index 121; the back-dated run differs (control) | QA2-07 | exact |
| Aggregate versions resolve to 11 before and 20 after the constituent revision | QA2-07b | exact |
| An entry is not filled across a removed bar; `next-available` flags it; returns never span the gap | QA2-08, 08b | exact log returns |
| Wide-range data with 50 × ATR: 0 fills, every refused entry has a stop ≤ 0 (baseline: 28 fills) | QA2-09 | exact |
| Benchmark final value = q × close × (1 − slip) × (1 − fee) | QA2-10 | ±1e-6 |
| The hash changes for each of 7 options and for a volume change | QA2-11 | exact |
| Annualization table; a run on NYSE uses 1,764 | QA2-12 | exact |
| Browser: assumption-mode trades, assumed bars and net return equal the Node engine on the same file | e2e QA2-06 | exact |
| Cycle-1 walk-forward guarantees (D-07 isolated folds, D-08 bounded parameters) | `test_adversarial_phase01.js` | 21/21 |

## Limitations

- At most 200 revision times per run; beyond that the run is refused.
- **Long only.** Single instrument. Survivorship is disclosed.
- **Imported files and strict mode:** without an `available_at` column, strict mode correctly makes no historical decision. A strict historical backtest needs data whose publication times are stated, or data observed live over time.
