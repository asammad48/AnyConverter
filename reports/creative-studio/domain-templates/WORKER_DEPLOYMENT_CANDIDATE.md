# Worker deployment candidate (NOT deployed)

Nothing was deployed. The live relay is untouched and needs owner approval to change.

## Files changed
- `workers/kaggle-proxy/src/index.js`: `readTemplate` (id only, trimmed fields incl. `design`, `look`, `requires`, `status`),
  `readDirection` (validated `quality`/`intensity`/`mood`, relay's own `visual` bounds, refuses `blocked` templates),
  `/health` reports `templates {schema, version, count, available, visual}`.
- `workers/kaggle-proxy/src/worker.js`: imports `templates.json` and passes it as `TOPIC_TEMPLATES`.
- `workers/kaggle-proxy/local-dev.js`: same for the localhost relay.
- Job script `scripts/toon-kaggle.py` is bundled as text (existing rule in `wrangler.toml`).

## Security
- The page sends only a template **id**; any object is rejected (400). Unknown ids and `blocked` templates are rejected.
- `quality` and `intensity` accept three fixed words each, `mood` only `false`; anything else is dropped.
- No new secrets, bindings, storage or paid service. Credentials handling is unchanged.
- Instruction text always comes from the relay's own registry copy.

## Compatibility
- An older relay ignores `template`; the page then says the original cartoon was made.
- New page, new relay: before starting a template job the page calls `/health`. No `templates.visual` → refuses with a
  message and starts nothing. Older registry version → refuses. If `/health` cannot be read the job proceeds as before.
- New relay, old page: no template field, job identical to the old job (tested).

## Evidence
- `node tests/creative-studio/unit/test_kaggle_topic_proxy.js` passes (forged template, blocked template, clamped look controls, health).
- `npx wrangler@4 deploy --config wrangler.toml --dry-run`: bundle 413 KiB, 69 KiB gzip, built without error. Not deployed.

## Deploy (owner only)
`cd workers/kaggle-proxy && npx wrangler deploy --config wrangler.toml`
Env: unchanged (`KAGGLE_USERNAME`, `KAGGLE_KEY`, `STUDIO_ACCESS_PIN` stay secrets if used).

## Smoke tests after deploy
1. `GET /health` shows `templates.visual: true`, `count: 60`, `available: 48`.
2. POST `/kaggle/topic` with `template: "99Z-nothing"` → 400. With a blocked id (`01A-…`) → 400.
3. POST with `template: "02A-financial-motion-graphics"` and a short topic → 200, job queued.
4. Without `template` → 200, same as before.

## Rollback
`npx wrangler rollback` to the previous version, or redeploy the previous commit. The page keeps working with the
original cartoon on an older relay.
