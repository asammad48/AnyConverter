# Production release plan (proposal; nothing deployed)

**Merging and deploying require explicit owner approval.** This PR does neither.

## Preconditions (all needed)

1. The owner approves the release-gate matrix (`FINAL_PHASE_01_AUDIT.md`) and accepts or clears each BLOCKED item:
   - Firefox and WebKit;
   - devices;
   - screen readers;
   - the five site-wide failures that also fail on main.
2. Data rights: decide whether live data stays **off**. That is the default; release with import-only research mode. Live data is switched on only after licences or written confirmation exist (`DATA_RIGHTS_AND_LICENSING.md`). Switching on means changing `LIVE_DATA_ENABLED` in `assets/js/trading-intelligence/providers/providers.js`, as a separate reviewed commit.
3. Phase 00 design is approved, or explicitly waived by the owner.
4. The Cloudflare build is green for the exact commit being merged.

## Steps

1. Re-fetch `origin/main`; if it has moved, merge it into the PR branch and re-run:
   - `node tests/run_all_tests.js`;
   - every `tests/trading/test_*.js`;
   - the browser suites.
2. The owner merges PR #24 (squash or merge commit, the owner's choice). Cloudflare Pages deploys main.
3. Smoke test on production. Check, for `/trading-studio/`, `/es/trading-studio/` and `/da/trading-studio/`:
   - the page loads;
   - the empty state shows the live-off notice;
   - CSV import works with `tests/trading/fixtures/synthetic_test_1h.csv`;
   - there are no console errors;
   - the homepage card, search entry and sitemap entries are present.
4. Watch for 24 h: Cloudflare analytics for 4xx/5xx on the new routes; any user reports.

## Not part of this release

Phase 02, Phase 03 and any AI features, and live gold data.

## Update: limited CSV-based release (release preparation)

**Status: READY FOR OWNER DEPLOYMENT APPROVAL — LIMITED CSV-BASED RELEASE** (`RELEASE_PREPARATION_REPORT.md`).

**Preconditions now:**
1. The owner accepts each item in `DEFERRED_OBLIGATIONS.md` (Firefox, WebKit, physical devices, screen readers, data rights, post-deploy header check).
2. The owner approves the merge.
3. The Cloudflare build is green for the merged commit.

Live data needs no decision for this release: it is unavailable by design (`RELEASE_RESTRICTIONS.md`).

**Extra smoke checks after deployment:**
- `curl -sI https://anyconverter.io/trading-studio/ | grep -i content-security-policy`: the `connect-src` contains no `https:` wildcard and no provider host (repeat for `/es/` and `/da/`).
- Homepage (EN/ES/DA):
  - the Trading Studio card sits beside Creative Studio on desktop and below it on a phone;
  - searching "Gold analysis" / "Análisis técnico" / "Teknisk analyse" opens the localized Trading Studio.

## Update 2026-12-18: live data ON (owner decision)

Live crypto (Coinbase) and live stocks (Twelve Data, with the visitor's own key) are enabled (`RELEASE_RESTRICTIONS.md`).

**Extra smoke checks after deployment:**
- Open BTC-USD on `/trading-studio/` and confirm the chip shows "◐ polled" with a recent last-candle time.
- The `connect-src` header lists the two provider APIs and no wildcard.

**If a provider objects:** set its entry in `LIVE_DATA_ENABLED` to `false` and redeploy.
