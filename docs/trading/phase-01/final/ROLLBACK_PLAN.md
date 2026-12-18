# Rollback plan

**The site is static (Cloudflare Pages, no backend, no database).** Every rollback is a redeploy.

| Situation | Action | Time |
|---|---|---|
| Any severe problem after the merge | Cloudflare dashboard → Pages → project → Deployments → the previous production deployment → **Rollback to this deployment** | about 1 min |
| Durable revert | `git revert -m 1 <merge-commit>` on main (via PR); Pages redeploys | minutes |
| Only live data misbehaves (if ever switched on) | Set the source to `false` in `LIVE_DATA_ENABLED` (`providers.js`) and deploy. Import mode is unaffected. | minutes |
| Only the Trading Studio page is faulty | Rollback (above), or add the routes back to `tools/pre-release-routes.json` (noindex, off the sitemap) and remove the homepage, menu and search links, as a PR | under 1 h |

## User data

All user data is in the visitor's browser (IndexedDB and localStorage), under Trading Studio keys only.
- Rolling back the code does not delete it; a later re-release reads it with the existing schema migrations (`migrateSnapshot`).
- No server-side data exists to restore.
- Any API key a visitor entered stays in their own browser. It is never exported.

## Cache

Other tools' pages carry a new `shared.js?v=20261217ts-search`.
- Rolling back restores main's previous version string.
- Browsers fetch the matching `shared.js`. No purge is needed; purging the Cloudflare cache is optional.
