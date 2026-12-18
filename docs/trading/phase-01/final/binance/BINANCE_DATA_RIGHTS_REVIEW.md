# Binance data rights review

> **Owner decision, 2026-12-18:** "please on the binance please". Binance live data is now **ON** for public visitors (`LIVE_DATA_ENABLED.binance = true`). The owner is contacting Binance for permission, but the switch went on **before** Binance replied.
>
> This goes against the published Vision Dataset Terms below (non-commercial licence only; §3.4 commercial use requires a written licence). The decision and its risk are the owner's.
>
> **Mitigations kept:**
> - only the market-data-only hosts are used;
> - rate limits are honoured;
> - regional blocks are never worked around;
> - Binance is named as the source (attribution), but the homepage, search and marketing still do not use the Binance name (§8.3).
>
> If Binance objects or refuses, set `binance: false` in `providers.js` and deploy. Coinbase, Twelve Data and CSV are unaffected, and the off setting stays tested.
>
> The review below (written before the decision) is unchanged.


**Result: production activation NOT authorised.** The Binance adapter is implemented and verified in development, but the public release switch stays **OFF** (`LIVE_DATA_ENABLED.binance = false`). The terms that could be read grant a **non-commercial** licence only, and AnyConverter is an ad-supported website. Nothing was purchased and no one at Binance was contacted.

This is an engineering reading of the available texts, **not legal advice**.

## Sources

| Source | Retrieved? | Evidence |
|---|---|---|
| Binance Vision Dataset Terms v1.0 (last updated 26 Aug 2026): PDF linked from data.binance.vision "Terms of Use" | **Yes** | `evidence/sources/Binance_Vision-Terms_of_Use.pdf`, `.pdf.extracted.txt` |
| Same terms in the official `binance/binance-public-data` repository (`TERMS_AND_CONDITIONS.md`) | **Yes**, identical wording | `evidence/sources/binance-vision-dataset-terms.github.md.txt` |
| Binance spot API docs: "Market Data Only URLs", klines, limits (official `binance/binance-spot-api-docs` repository) | **Yes** | `evidence/sources/binance-spot-api-docs-*.md.txt` |
| Binance Terms of Use and API terms (binance.com) | **No.** HTTP 202 bot challenge with an empty body. Getting past it with a disguised browser was refused and not attempted. | `evidence/sources/binance-com-terms-NOT-RETRIEVED.txt` |

## What the Vision Dataset Terms say (quoted)

- **2.1:** the "Datasets" are data "made available through data.binance.vision **and associated endpoints**".
- **2.4:** "Use of any data derived from, calculated with, or extracted from the Datasets (including charts, models, and derivative analytical indicators) is strictly governed by these Vision Dataset Terms."
- **3.1:** licensed under **CC BY-NC-SA 4.0**.
- **3.4:** "Commercial licensing is strictly excluded under this agreement; any commercial utilization requires a separate, written enterprise data license agreement executed with Binance."
- **4.1:** permitted uses are "limited to academic research, **non-monetized** open educational projects, algorithmic historical backtesting for purely personal non-production research, and non-commercial open-source data science evaluations".
- **4.3:** do not "host, or commercially exploit the Datasets or any derivative real-time or historical data feeds".
- **4.5:** redistributed derivative work needs attribution to Binance Vision and the same CC BY-NC-SA 4.0 licence.
- **7.1 and 7.2:** abide by posted rate limits; do not circumvent rate restrictions.
- **8.2 and 8.3:** no implied endorsement; do not use the name "Binance" to market commercial applications or consumer-facing software.

## Assessment by use

| Use | Assessment | Why |
|---|---|---|
| Commercial website integration (ad-supported AnyConverter) | **NOT PERMITTED without a licence**, on the readable terms | §3.4 and §4.1 ("non-monetized"). Whether `data-api.binance.vision` counts as an "associated endpoint" (§2.1) is not stated; the binance.com API terms that would settle it could not be read. |
| Public market-data display | **UNRESOLVED; treated as not permitted** | as above |
| Historical data caching (in the visitor's browser) | **UNRESOLVED** | "caching" is listed in §3.2 as a use bound by the licence; non-commercial terms apply |
| Data export and redistribution | **Restricted** | §4.3 and §4.5: share-alike, non-commercial, attribution |
| Derived analytics (indicators, regimes, backtests) | **Governed by the same terms** | §2.4 explicitly includes "derivative analytical indicators" and "models" |
| AI and machine-learning training (future phases) | **Non-commercial research only** on the readable terms; commercial models need a written licence | §2.4 ("models"), §3.4 and §4.1 |
| Using the name "Binance" in marketing | **Not permitted** for commercial or consumer-facing software | §8.3. The homepage card and search therefore do **not** mention Binance. |

## Regional availability

Binance services are restricted in some countries; the API answers HTTP 451 (or 403) there. The adapter reports this as "not available from your location", never works around it, and offers an explicit, labelled Coinbase fallback. Availability per country has **not** been verified: only this build environment's region was tested, and it is reachable.

## Decision required (owner)

1. Obtain written confirmation or a commercial data licence from Binance covering public display on an ad-supported site, browser caching and derived analytics. Then set `binance: true` in `providers.js`. `_headers` already allows exactly the two market-data-only hosts.
2. Or keep Binance off: it stays tested in development; Coinbase, Twelve Data and CSV are unaffected.
3. Decide the countries the site serves and confirm Binance availability there.
