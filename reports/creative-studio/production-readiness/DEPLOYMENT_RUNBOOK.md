# Deployment runbook and rollback

**Do not deploy yet: the release recommendation is NO-GO.** This is for when it changes. Nothing here was executed.

## Before
1. `node tests/run_all_tests.js`. Visual regression needs `@playwright/test` installed.
2. Creative Studio: every `tests/creative-studio/unit/test_*.js`, `python tests/creative-studio/unit/test_toon_figures.py`, `test_topic_video_recovery.js`, `test_topic_video_export.js`.
3. Some of those suites write into `reports/`. Run `git status` afterwards and restore anything under `reports/` you did not mean to change.
4. Merge `origin/main` into the branch (rehearsed: clean, no file changes).

## Deploy (two separate things)
- **Site** (`wrangler.jsonc`, static assets): no build. Check the upload list first and confirm no `tests/`, `reports/` or `.ai-memory/` appear.
- **Relay** (`workers/kaggle-proxy/wrangler.toml`): the live Worker does not have these changes (what it currently runs was not inspected). `npx wrangler deploy --config wrangler.toml` from that folder. It builds in `scripts/toon-kaggle.py`, so the figure checks only take effect after this.
- The relay needs no secrets for visitors. Do not set `KAGGLE_USERNAME` or `KAGGLE_KEY` on a public relay.
- Deploy the relay and site together. The relay now refuses origins other than anyconverter.io, `*.anyconverter.pages.dev` and localhost: preview on any other address will get 403.

## After
- Open `/creative-studio/`, `/es/creative-studio/`, `/da/creative-studio/`; open Topic Video in each.
- `GET /health` on the relay.
- Check the response headers: the studio Content-Security-Policy must be the only one.
- Confirm `https://anyconverter.io/tests/` and `/reports/` return 404.
- Run one real Kaggle job end to end.

## Rollback
- Site: `npx wrangler rollback` for the `anyconverter` Worker, or redeploy the previous commit. Assets are cached for a year by address; changed scripts have new `?v=` values, so old pages keep loading old files.
- Relay: `npx wrangler rollback --config wrangler.toml`.
- There is no database or migration. Jobs live in the visitor's browser and Kaggle account.
- Rollback has not been rehearsed.
