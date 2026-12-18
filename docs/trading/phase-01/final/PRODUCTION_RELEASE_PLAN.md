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
