# AnyConverter Kaggle Proxy Worker

Stateless `$0` Cloudflare Worker bridging Creative Studio browser requests to the Kaggle REST API (`kernels/push` -> `kernels/status` -> `kernels/output`) without exposing server-held Kaggle credentials to client JavaScript.

## Topic Video

`POST /kaggle/topic` `{ "topic": "...", "minutes": 3 }` starts the script and picture job (`scripts/toon-kaggle.py`) on the caller's Kaggle account, `GET /kaggle/status?slug=anyconverter-shorts` follows it, and `GET /kaggle/topic/result` returns `topic-bundle.json`. Visitors send their own `X-Kaggle-Username` and `X-Kaggle-Key` (an API key or a token); a server-held key is used for these routes only when `STUDIO_ACCESS_PIN` is set. Redeploy after changing the Python script.

Do not set `KAGGLE_USERNAME` / `KAGGLE_KEY` secrets on a relay meant for visitors.

## Local Testing (Zero Cloudflare Account Needed)

```powershell
node workers/kaggle-proxy/local-dev.js
```
Reads `KAGGLE_USERNAME` / `KAGGLE_KEY` / `STUDIO_ACCESS_PIN` from environment or `~/.kaggle/kaggle.json`, or relays visitor-supplied `X-Kaggle-Username` + `X-Kaggle-Key` headers cleanly on `http://127.0.0.1:8787`.

## Free-Tier Cloudflare Deploy (`$0/mo`)

```powershell
cd workers\kaggle-proxy
npx wrangler secret put KAGGLE_USERNAME --config wrangler.toml
npx wrangler secret put KAGGLE_KEY --config wrangler.toml
npx wrangler secret put STUDIO_ACCESS_PIN --config wrangler.toml
npx wrangler deploy --config wrangler.toml
```

Then paste the deployed `https://anyconverter-kaggle-proxy.<subdomain>.workers.dev` URL into Creative Studio -> **Storyboard -> AI Prompt Video -> Kaggle / Colab Free GPU**.
