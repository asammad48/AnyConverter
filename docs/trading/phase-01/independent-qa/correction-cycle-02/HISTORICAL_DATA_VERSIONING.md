# Historical data versioning

## Fields on a candle (MarketBar, schema 1.0 plus optional fields)

| Field | Meaning | Changes after first save? |
|---|---|---|
| `availableAtUtc` | Publication time stated by the source, for example the CSV `available_at` column. `null` when unknown; never guessed. | no |
| `firstObservedAtUtc` | When this application first received these closed values. An upper bound on availability. | **never** |
| `lastObservedAtUtc` | The most recent refresh that returned the same values. | moves forward |
| `observedAtUtc` | Equal to `firstObservedAtUtc`; kept for older readers. | never |
| `versionId` | `v1` for the original values; `v2`, `v3`, … for revisions. Aggregates: `v1`, or a version per constituent revision time. | on revision |
| `versions` | Present once a candle is revised: `[{versionId, open, high, low, close, volume, firstObservedAtUtc, lastObservedAtUtc}]`, oldest first. The candle's own OHLCV is always the latest version. | appended |
| `droppedVersions` | Intervals `{fromUtc, toUtc, versions}` whose version was dropped by the retention budget. Their vintage is unknown. | appended |
| `revised`, `revisionCount` | Flags for display. | on revision |

## Refresh (`bars.mergeRefresh`)

| Old candle | Fresh candle | Result |
|---|---|---|
| none or forming | any | Fresh candle stored. A closed candle's first observation is this refresh. |
| closed | forming | Ignored: a closed candle is never replaced by a forming one. |
| closed | closed, same values | Kept. Only `lastObservedAtUtc` moves, on the candle and on its latest version. |
| closed | closed, different values | New version appended. Earlier versions kept. A revision record is returned with `detectedAtUtc` = the new version's first observation. |

Gaps, coverage, invalid rows and conflicts are recomputed on the merged series.

## Point-in-time resolution (`bars.resolveAsOf`, used by `closedAsOf`)

For a closed candle and an as-of time:

1. **Original version (v1).**
   - It is known from the stated `availableAtUtc` if there is one; otherwise from `firstObservedAtUtc`.
   - If neither is known: strict mode returns nothing. Assumption mode assumes the bar close and flags the copy (`availabilityAssumed`, `assumedAvailableAtUtc`).
2. **Revisions.** Each later version applies only from its own `firstObservedAtUtc`. It is never back-dated in either mode.
3. **Dropped versions.** If the as-of time falls in a `droppedVersions` interval, the result is unknown (null). The neighbouring version is never substituted.
4. **What is returned.** A copy with the chosen version's values and observation times no later than the as-of time. Later versions are removed from the copy, so a packet built from it cannot leak them.

### Where the resolver is used

| Consumer | How |
|---|---|
| Time machine | `closedAsOf(base, asOf, {mode})`, then aggregation of the resolved bars |
| "Now" analysis, indicators, regime | `closedAsOf(…, now)` per horizon |
| Trade autopsy | `closedAsOf(bars, entry or exit time, {mode})` |
| Evidence packets | built from the resolved bars; dataset hashes include the version id |
| Backtest and walk-forward | same rule per decision: one data vintage per revision time; each decision uses the vintage known at its close (`backtest.run`) |
| Aggregated horizons (4h, 1w; 1d from imports) | constituent versions are combined into aggregate versions (`aggregate`), then resolved as above |

## Persistence

- Each load and each 60-second poll merges into the stored series (`cache` store, key instrument × timeframe) and saves it. First observations and versions therefore survive reloads. This was verified live: 897 of 897 older candles kept their first observation after a reload.
- Export includes the market-data history only when "Include market-data history" is ticked. Restore validates:
  - every cached bar (`validateMarketBar`);
  - each version (positive prices, ISO first observation);
  - the version count (at most the budget).
- Erase clears the history with everything else. A generation counter drops saves that started before the erase.

## Retention and storage budgets (`S.LIMITS`)

| Budget | Value | Enforcement |
|---|---|---|
| Versions per candle | 10 | `mergeRefresh` keeps v1 and the latest 9; dropped ones become an unknown interval |
| Cached series | 60 | `pruneCache()` after each save; least recently saved evicted first |
| Cached market data | 60 MB (JSON length) | same |
| Bars per cached series | 20,000 | oldest bars trimmed on save |

The Data tab shows the budgets and how many series were evicted in the session.

## What is not claimed

- A first observation is when this application saw the data. For history fetched today it is today, so strict replay of the past correctly finds nothing known. Assumption mode states and lists each assumption instead.
- Coinbase publishes no per-candle publication time or revision log. A revision that happens while the page is closed is first observed at the next load.
