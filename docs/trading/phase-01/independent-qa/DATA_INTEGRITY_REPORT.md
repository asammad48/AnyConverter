# Data integrity report

## 1. Availability and point-in-time replay (D-01, D-02, D-04)

| Field | Meaning | Set from |
|---|---|---|
| `availableAtUtc` | Time the source states the data became available | Only an explicit source field (`available_at` column, `availableAtClose` declared by the adapter for a source that documents it, or an ALFRED vintage day). Otherwise **null**. |
| `observedAtUtc` | Time this app received the data | Set on receipt (provider) or import (file). A true upper bound on availability. |
| `assumedAvailableAtUtc` | Assumption used in assumption mode | Bar close time; present only on flagged copies (`availabilityAssumed: true`). |

- **Strict mode** (default everywhere) uses a bar only if `availableAtUtc`, or else `observedAtUtc`, is at or before the as-of moment.
- **Assumption mode** additionally uses bars with unknown availability. They are treated as available at close, and every one is recorded in `provenance.assumptions` of the snapshot.
- Coinbase does not publish when a candle became available. Its candles are therefore known from the time they were received, so a strict replay of a moment before the page load uses no Coinbase bars. The Time machine says this and offers assumption mode instead of hiding it.

The verifier `contracts.verifyPacket` re-checks each evidence item without trusting the builder. The violations it reports are:
- `available-after-as-of`
- `availability-unknown-in-strict-mode`
- `assumption-not-recorded`
- `invalid-availability-time`

The Time machine also re-checks every bar it used, and disables "Save snapshot" if any check fails.

## 2. Evidence packet (D-05)

Schema `1.1`, `kind: 'evidence-packet'`. The content hash is SHA-256 over the canonical JSON of the whole packet: instrument, as-of time, mode, horizons, evidence (with values), excluded items and reasons, methodology (formula set, regime version and configuration, events version), dataset references (each with a `datasetHash` over the exact bar values used), provenance (provider, venue, receive time, revision count, assumptions), deterministic scores, conflicts and gaps. The id is `pkt_` + the first 16 hex characters of the hash. `validateEvidencePacket` recomputes the hash and re-runs the verifier; tampering with any field is detected (adversarial D-05). Unknown schemas fail safely.

## 3. Calendars, aggregation and coverage (D-03, D-18)

| Calendar | Definition | Gap label |
|---|---|---|
| `24x7` | every UTC bucket | `missing` |
| `xnys` | Mon–Fri 09:30–16:00 America/New_York, DST-aware; 1h buckets start at 09:30; daily = session | `missing-or-holiday` (holidays not modelled) |

Aggregated bars carry `status` (closed/provisional), `complete`, `expected` and `constituents`. A bucket missing any expected constituent is `complete: false`. Incomplete buckets are excluded from analysis, backtests and the Time machine; their count is shown. Coverage (expected vs present slots) is recalculated after every refresh merge.

## 4. Provider refresh, revisions and contamination (D-17–D-20)

- `mergeRefresh` merges a poll into existing bars and returns the merged bars, recomputed gaps and coverage, invalid and conflicting rows, and revisions. A closed candle that comes back with different values is updated, flagged `revised` and logged with old and new values. The Data tab lists revisions; snapshots record their count.
- Provider errors are classified: `cancelled` (user or navigation, never retried), `timeout`, `quota` (429), `server`, `http`, `network`, `invalid`, `empty`.
- Every load has a sequence number and its own abort controller. Answers for an earlier request or another instrument are ignored. Instrument changes reset analysis, Time machine, comparison, notes and rules.

## 5. Datasets, restore and erase (D-11–D-14, A-01)

- Imported price files are stored in the `datasets` store only when the user ticks "Keep this file on this device". Otherwise the file lasts for the session, and reopening it asks for a re-import.
- **Backup** schema `tis-export-2.0`; `1.0` files are still accepted. The journal and imported files are included only when ticked.
- **Restore** validates the whole file first: schema, allowed sections, keys, value types. It then writes every store in one transaction. On any error nothing is changed and the message says so. After a restore, the session is reset and all stores are reloaded into the open page.
- **Erase** clears all stores in one transaction and bumps a generation counter, so saves that started earlier are dropped. Memory is cleared. Nothing reappears after a reload (D-13).
- Without IndexedDB, an in-memory store with the same API is used. A-01: values are now returned correctly.

## 6. Empty and invalid data (D-22)

- An empty provider response shows a "No data" state.
- A one-bar file imports, and every tab renders without errors. The backtest asks for at least 2 bars.
- A provisional-only dataset produces no confirmed analysis.
- An invalid CSV imports nothing and names the first bad rows.

## 7. Macro data (D-26)

- ALFRED vintage downloads give one economic release per vintage. Each is available from the end of its release day in New York: conservative, because the release minute is not in the file.
- A plain FRED download has no release dates: its values are `availability unknown` and are never used as evidence.
- "As of now" uses the latest vintage and counts the replaced ones. The Time machine uses the vintage known at the as-of moment.
