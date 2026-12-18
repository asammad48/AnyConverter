# Deferred obligations: require explicit owner acceptance

These checks were **not performed**. They are deferred, not passed. The owner stated on 2026-12-18 that browser and phone testing cannot be done now because the devices are unavailable.

The release may proceed only if the owner explicitly accepts each item below. Write the decision and date into the table, or into the PR approval. Until then each item stays **DEFERRED — NOT ACCEPTED**.

| ID | Obligation | Why deferred | Risk if released without it | How to perform later | Owner decision |
|---|---|---|---|---|---|
| DO-1 | Firefox desktop test run | browser not installable in the build environment | low–medium: layout or storage quirks in Firefox | `CROSS_BROWSER_TEST_RESULTS.md`, automated loop with `BROWSER=firefox` | ☐ accept / ☐ reject — date: |
| DO-2 | Safari / WebKit desktop test run | browser not installable in the build environment | medium: Safari differs most (IndexedDB, canvas, date parsing) | same, `BROWSER=webkit` | ☐ accept / ☐ reject — date: |
| DO-3 | Physical iPhone (Safari) and Android (Chrome) | no devices available (owner, 2026-12-18) | medium: touch and small-screen behaviour verified only by Chromium emulation | `CROSS_BROWSER_TEST_RESULTS.md`, manual steps 1–8 | ☐ accept / ☐ reject — date: |
| DO-4 | Manual screen-reader acceptance (NVDA/JAWS, VoiceOver, TalkBack) | no assistive technology in the build environment | low–medium: automated axe checks pass, but spoken order and announcements are unverified | `ACCESSIBILITY_VERIFICATION.md` workflow | ☐ accept / ☐ reject — date: |
| DO-5 | Data-rights confirmation for Coinbase, Twelve Data and **Binance** (Binance ON by owner decision 2026-12-18 although its published terms are non-commercial; owner contacting Binance) | needs the owner or providers; no contact or purchase authorised | **live data is ON by owner decision (2026-12-18)**: a provider could object or restrict access; switch-off takes one constant (`RELEASE_RESTRICTIONS.md`) | `DATA_RIGHTS_AND_LICENSING.md` | owner chose to enable live data before confirmation, 2026-12-18; ☐ accept risk — date: |
| DO-6 | Post-deployment check of the Trading Studio security header | only possible once deployed | low: limits which hosts the page can reach | `RELEASE_RESTRICTIONS.md` curl command | ☐ accept — date: |

## Not deferred, but outside this PR (owner action)

- **Five site-wide suites** fail on main and on this branch alike, because reference files are missing and a test count is outdated (`SITEWIDE_REGRESSION_REPORT.md`).
- **Phase 00 design approval**.
- **The master development package** (G0–G7 definitions, Phases 09/10).
