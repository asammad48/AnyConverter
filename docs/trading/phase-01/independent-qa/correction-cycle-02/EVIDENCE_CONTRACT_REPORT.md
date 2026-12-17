# Evidence contract report (packet schema 1.2)

## The single authoritative contract (D8)

`contracts.validateEvidencePacket` defines the only evidence that later phases may consume, including any future GenAI or deep-learning component. Such a component must:

1. accept only packets with `schemaVersion: "1.2"` and `kind: "evidence-packet"` that pass `validateEvidencePacket`;
2. where the input bars are at hand, also require `verifyPacketInputs(packet, barsByTimeframe, regime.evaluate)` to pass;
3. read evidence only from `packet.evidence`, which lists the items available at `asOfUtc`;
4. treat every item in `provenance.assumptions` as an assumption, never as fact;
5. never read raw journal or account data. Packets contain none.

No GenAI or deep-learning code or dependency exists in this phase.

## Structure (validated field by field by `validatePacketSchema`)

| Field | Rule |
|---|---|
| `schemaVersion` | `"1.2"` (1.0 and 1.1 must be migrated) |
| `kind` | `"evidence-packet"` |
| `id` | `pkt_` + first 16 hex of `contentHash` |
| `instrumentId` | 1–80 characters |
| `asOfUtc` | ISO UTC, every field valid |
| `mode` | `strict` or `assumed` |
| `horizons` | distinct known timeframes |
| `evidence[]` | each passes `validateEvidenceItem` (id, type, sourceId, methodologyVersion, `availableAtUtc` ISO or null, `observedAtUtc` ISO, quality, https source URL); ids unique; `assumedAvailableAtUtc` a string when present |
| `excluded[]` | `{id, reason}`; reason one of `availability-unknown`, `available-after-as-of`, `legacy-item-invalid` |
| `methodology` | object; `indicatorConfigHash` must equal its hash |
| `datasets[]` | `{id, timeframe, instrumentId, sourceId, firstOpenUtc, lastCloseUtc, bars ≥ 1, contentHash (sha256)}`, ending no later than `asOfUtc` |
| `provenance.assumptions[]` | `{id, assumption, assumedAvailableAtUtc}` |
| `deterministicScores` | per known timeframe `{regime, score (number or null)}` |
| `conflicts`, `gaps` | lists; gaps are strings |
| `evidenceIds` | exactly the evidence ids, in order |
| `contentHash` | SHA-256 of the canonical JSON of everything else |
| other keys | refused |

## Availability predicates (`verifyPacket`, independent of the builder)

**Every evidence item:**
- `availableAtUtc` must be valid and no later than `asOfUtc`.
- In strict mode, `availableAtUtc` must not be null.

**Assumed items** (`availableAtUtc` null in assumed mode):
- recorded in the assumptions;
- `assumedAvailableAtUtc` present, valid and no later than `asOfUtc`;
- matching their assumption record.

**Status values:**

| Status | Meaning |
|---|---|
| `verified` | Every check passed. |
| `violations` | At least one check failed. |
| `no-evidence` | `ok: false`. An empty packet is never reported as verified. |

## Dataset hash (D1, D2)

`datasetHash(bars)` covers, for every bar:
- instrument, venue, timeframe;
- open and close times, OHLC, volume;
- currency, adjustment, source, calendar;
- status, completeness, expected and present constituents;
- stated availability, first and last observation;
- version id, revised flag;
- assumed flag and assumed time.

QA2-19 changes each field in turn and checks that the hash changes.

## Re-derivation from inputs (D5): `verifyPacketInputs`

- **Datasets:** each `contentHash` is recomputed from the exact bars, and the range and count are compared.
- **Scores:** each deterministic score is recomputed with the scoring function; regime and score must match (±1e-12).
- **Indicator evidence:** each indicator item (`tf:id`) must reference the end bar of its dataset, and its raw value must equal the recomputed value.

## Save and export gates (D6)

**Save.** The page saves a packet only if all three hold:
- `validateEvidencePacket` passes;
- the packet holds evidence;
- `verifyPacketInputs` passes against the bars it was built from.

The fallback path records exactly the truncated bars it analysed, so the check stays exact. Otherwise nothing is stored and the reason is shown.

**Export.** Only packets that pass the current contract are exported. Refused packets are listed in the notice. Legacy snapshots must be migrated first.

**Restore.** A backup is accepted only if every snapshot is a valid 1.2 packet or a legacy snapshot that migrates successfully.

**Browser evidence** (e2e QA2-20): a packet tampered after saving, with its hash recomputed so that only the contract can catch it, is not exported, and the refusal is reported.

## Migration (D7): `migrateSnapshot`

**1.0 analysis snapshots:**
- Their own hash must verify; otherwise they are not migrated.
- Each old availability time becomes `assumedAvailableAtUtc`, with `availableAtUtc` null and mode `assumed`. The 1.0 builder could substitute the close time, so the times are treated as assumptions.
- No dataset hashes existed, so none are claimed.
- `provenance.migration = {from, legacyId, legacyContentHash, note}`.

**1.1 packets:**
- Their own hash must verify.
- Rebuilt as 1.2. Datasets are marked `hashScope: "legacy-partial"`, because 1.1 hashes covered fewer fields.

**In the UI:** the Data tab lists legacy snapshots as "not verified against the current contract" and offers "Migrate N legacy snapshot(s)". The migrated packet replaces the legacy record. Failures are left unchanged and listed. Browser test QA2-21 passes.

## Limitations

- A migrated 1.0 packet cannot be re-derived from inputs, because no dataset was recorded. It stays in assumption mode.
- Event evidence is checked for availability and structure; there is no scoring function to re-derive it.
