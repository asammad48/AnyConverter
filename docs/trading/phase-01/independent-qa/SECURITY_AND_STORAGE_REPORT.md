# Security and storage report

## Storage

| Store (IndexedDB `tis`, version 3) | Content | Exported |
|---|---|---|
| `watchlists` | instrument list | yes |
| `snapshots` | evidence packets (hashed) | yes |
| `settings` | timeframe, history preset, rules per instrument, notes, trial log | yes |
| `cache` | provider candles by product, timeframe and history preset | no (re-fetched) |
| `journal` | fills, paper orders, plans, starting cash per currency, FX rates with source | only when "Include my journal (private)" is ticked |
| `events` | imported news, events, fundamentals and macro series | yes |
| `datasets` (new) | imported price files, only with "Keep this file on this device" ticked | only when "Include imported price files" is ticked |

**Restore (D-11, D-12).**
- `validateBackup` rejects:
  - unknown schemas
  - unknown sections
  - sections that are not lists
  - duplicate keys
  - records that fail per-store validation (`validateRecord`)
- The page refuses backup files over 50 MB before reading them.
- `restoreAll` writes every store in one IndexedDB transaction, so a failure leaves storage unchanged.
- After a successful restore the session is reset and reloaded.

**Erase (D-13).**
- `clearAll` clears every store in one transaction.
- It bumps a generation counter; writes started before the erase carry the old generation and are dropped.
- Memory state is cleared.
- Checked after reload: nothing reappears.

**No IndexedDB.**
- An in-memory store with the same API is used. A-01 is fixed: reads return the stored value.
- Data then lasts for the page session only, and the UI states this.

**Quota.** Storage use and quota are shown in the Data tab (`navigator.storage.estimate`).

## Network and secrets

- The only provider is Coinbase Exchange public market data (`api.exchange.coinbase.com`), with no key.
- Requests carry no cookies, `Authorization` header, referrer or key. The reliability suite checks every provider request.
- No secrets are in code, logs, exports or URLs. Exports contain only what the user ticks.
- There is no backend, Worker or server-side API (CLAUDE.md).
- FRED/ALFRED data is imported from files the user downloads. The app makes no request to the St. Louis Fed.

## Input handling (XSS and import)

- All rendering uses `textContent` and attributes set through the DOM. No `innerHTML` is used for data.
- Imported symbol names, venues, event titles, feed text and restored JSON values are rendered as text. The reliability suite injects `<img onerror>` and `<script>` payloads and checks that nothing executes and no image element is created.
- `javascript:` and non-https links in events are refused at import.
- Size limits:

  | Import | Limit |
  |---|---|
  | CSV bars | 30 MB, 200,000 rows |
  | Fills | 20 MB |
  | Events | 30 MB |
  | Backups | 50 MB |

- Rule-builder input is a whitelisted structure: indicator names, price fields, operators and bounded numbers. No expression or code is evaluated.
- The translation layer skips the rule-data preview (`data-notr`) and table numbers.

## Dependencies

- Runtime: none added. Vanilla JavaScript, no CDN library for Trading Studio.
- Test-only, installed outside the repository:
  - Playwright (pre-installed)
  - axe-core (accessibility scan)
  - `technicalindicators` (reference for indicator parity)
  - html-validate

## Open items

- A legal and data-licensing release review is an owner action and is not recorded here.
- Coinbase market-data terms: see `docs/trading/phase-01/PROVIDER_MATRIX.md`.
