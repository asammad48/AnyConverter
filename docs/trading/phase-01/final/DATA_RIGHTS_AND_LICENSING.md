# Data rights and licensing assessment

This is an engineering assessment, **not legal advice**. No subscription was purchased and no provider was contacted. Public APIs and user-provided keys are **not** treated as establishing commercial or display rights.

**Decision applied in code:** both live integrations are **switched off by default** (`LIVE_DATA_ENABLED` in `assets/js/trading-intelligence/providers/providers.js`) until the owner obtains written confirmation. Import-only research remains fully functional.

**Verified by:**
- `tests/trading/e2e_live_off_default.js` (5/5): no request reaches either provider, and every entry point explains why;
- the CSV journey and backtest still work.

**Authoritative sources collected** (snapshots in `evidence/sources/`, fetched 2026-12-18):

| Source | Retrieved | Snapshot |
|---|---|---|
| Twelve Data Terms of Use (`twelvedata.com/terms`) | full text | `twelvedata-terms.html.txt`, `twelvedata-terms.extracted.txt` |
| FRED API Terms of Use (`fred.stlouisfed.org/docs/api/terms_of_use.html`) | full text | `fred-api-terms.html.txt`, `fred-api-terms.extracted.txt` |
| NYSE holidays and hours (`nyse.com/markets/hours-calendars`) | full text | `nyse-hours-calendars.*` (calendar, not rights) |
| Coinbase Market Data Terms (`coinbase.com/legal/market_data`) | **not retrieved**: HTTP 403 to automated requests | `coinbase-market-data-terms.html.txt` is the refusal page |

## 1. Coinbase Exchange public market data

| Item | Finding |
|---|---|
| Primary terms | `coinbase.com/legal/market_data`. It could not be fetched (403), so the clauses below come from **secondary** sources (search results summarising the terms) and must be confirmed against the primary text. |
| Reported | Accessing the Exchange market-data API binds the user to the Market Data Terms; Coinbase and its partners own the data (copyright and database rights); redistribution or display to third parties outside the operator's organisation is reported as not permitted; a clause reportedly bars building applications for end users other than the operator; licensed redistribution is offered through authorised partners (for example Kaiko, Coin Metrics, CCData, Amberdata, Tardis.dev). |
| Trading Studio use | The visitor's browser fetches candles directly and displays them to that visitor; data is cached on the visitor's device; nothing passes through AnyConverter servers. |
| Assessment | **UNRESOLVED.** A public website that presents Coinbase data to visitors may be "an application for end users". No assumption is made either way. |
| Default | **Off.** |
| Written questions for Coinbase | 1) May a free public website let each visitor's browser call the public Exchange candles endpoint and show the result only to that visitor? 2) Is local caching on the visitor's device for their own later use permitted, and for how long? 3) Is derived, non-reconstructable analytics (indicators, regime scores) shown to the same visitor permitted? 4) What attribution is required? 5) If not permitted, which partner licence covers this use? |

## 2. Twelve Data (stocks and ETFs)

| Item | Finding (primary text, `twelvedata-terms.extracted.txt`) |
|---|---|
| Licence | "…license to access and use the Platform solely for Internal Use… except as otherwise expressly permitted by your Subscription Tier, Data add-ons, or a separate written agreement." |
| Definitions | "'Internal Use' means use solely for Customer's internal business purposes and not for redistribution or external commercial purposes." "'Redistribution' means any publication, distribution, or provision of Data to third parties." |
| Display | "(b) Display Data to Authorized Users in accordance with this Agreement or third parties as expressly permitted by your Subscription Tier, Redistribution Rights Add-On, or separate agreement." Redistribution or external display only "if and as expressly authorized by a Redistribution Rights Add-On or separate written agreement… (including compliance with attribution requirements)". |
| Caching | Restriction: "(g) Store or cache Data beyond permitted timeframes specified in the Documentation". Trading Studio caches history on the visitor's device indefinitely (subject to its own budgets). **Possible conflict.** |
| Derived data | Allowed: "(c) Create Derived Data that cannot be reverse-engineered to recreate the original Data". Restricted: "(f) Create derivative financial products without explicit written permission". |
| Model in Trading Studio | Each visitor supplies their **own** key, so the visitor is Twelve Data's customer and views their own data. AnyConverter holds no key and redistributes nothing. |
| Assessment | **UNRESOLVED.** Whether a third-party web application may be the tool through which a free-plan customer uses their own key is not addressed explicitly. The caching limit may require a shorter retention for Twelve Data series. |
| Default | **Off.** |
| Written questions for Twelve Data | 1) May a free or individual-plan customer use their key in a third-party browser application that sends it only from their browser and shows data only to them? 2) What are the "permitted timeframes" for caching on the customer's device? 3) Must the application show attribution? 4) Do exchange-specific rules (for example ASX) add requirements for this use? |

## 3. FRED and ALFRED (economic data)

| Item | Finding (primary text, `fred-api-terms.extracted.txt`) |
|---|---|
| Ownership | "Data series available through the FRED® API, may be owned by third parties and subject to copyright restrictions." |
| Permission | "Before using data series owned by third parties for anything other than your own personal use, you must contact the data owner to obtain permission… Copyrighted series contain the word 'Copyright' in their notes." |
| Trading Studio use | No API call. The visitor downloads a CSV from FRED or ALFRED and imports it on their own device; nothing is redistributed. |
| Assessment | **Acceptable for the visitor's own personal use.** The site does not distribute FRED data. Users must respect series-level copyright notes; the Events tab says so. |
| Default | Import available (no change). |

## 4. User-imported historical datasets (CSV)

| Item | Finding |
|---|---|
| Model | The visitor imports a file from their own device; it is processed and stored only on that device; nothing is uploaded. |
| Requirement | The visitor must hold the rights to the data. The import dialog says: "Only import data you have the rights to use." |
| Assessment | **Acceptable.** AnyConverter receives and distributes nothing. |

## 5. Derived analytics and reports

| Item | Finding |
|---|---|
| What is derived | Indicators, regime scores, backtest statistics, evidence packets and exports, computed on the visitor's device from data the visitor loaded. |
| Assessment | For imported data: acceptable (the visitor's own data). For provider data: depends on sections 1 and 2. Twelve Data allows derived data that "cannot be reverse-engineered", but **evidence packets include dataset hashes and bar-level evidence values**, and exports can include the full market-data history (`includeCache`). Those exports **can** recreate original data. |
| Control | Exporting market-data history is opt-in (unchecked by default). |
| Owner decision | Whether such exports may include provider data at all. |

## 6. Local caching

| Item | Finding |
|---|---|
| What is cached | Provider candles with observation times and versions (IndexedDB, visitor's device). Budgets: up to 60 series, 60 MB, 20,000 bars per series, 10 versions per candle. |
| Assessment | No AnyConverter server cache. Provider caching limits are **unresolved**: Twelve Data restricts caching "beyond permitted timeframes"; Coinbase is unknown. Moot while live data is off. |

## 7. Export and redistribution

| Item | Finding |
|---|---|
| Export | A JSON file saved by the visitor to their own device. Journal, imported files and market-data history are each opt-in. API keys are never exported. |
| Redistribution by AnyConverter | **None.** AnyConverter hosts static pages only. |
| Redistribution by visitors | If a visitor shares an export containing provider data, that is governed by the visitor's own agreement with the provider. The export screen should say so; this is listed as an open item. |

## Owner decisions required

1. Obtain written answers to the Coinbase and Twelve Data questions above, or keep live data off.
2. If enabling: set `LIVE_DATA_ENABLED` per source, add any required attribution, and adjust cache retention to the confirmed limits.
3. Decide whether exports may contain provider market data.
4. Legal review of the overall disclaimer and financial-promotion rules, which is outside this assessment.

## Owner decision, 2026-12-18: live data enabled

The owner instructed: "Please keep live data on, because user don't have to import csv files again and again."

Coinbase and Twelve Data live data are therefore **on for public visitors**. This decision was taken **before** the rights questions above were resolved, which this assessment recommended against. The risk sits with the owner:

**Coinbase**
- The primary market-data terms could not be retrieved (HTTP 403).
- The secondary reading suggests display in end-user applications may be restricted.
- If Coinbase objects, the source can be switched off at once (`RELEASE_RESTRICTIONS.md`).

**Twelve Data**
- Each visitor uses their own API key under their own plan; the site supplies no key and no data.
- The terms say data is "solely for Internal Use". A visitor viewing their own data in their own browser is the most favourable reading, but it is not confirmed.

**Open:** obtaining written confirmation or a licence from each provider remains open (DO-5) and is recommended. Nothing was purchased and no provider was contacted.
