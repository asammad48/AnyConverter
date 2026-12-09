# AnyConverter Kaggle Proxy Worker

Stateless `$0` Cloudflare Worker bridging Creative Studio browser requests to the Kaggle REST API (`kernels/push` -> `kernels/status` -> `kernels/output`) without exposing server-held Kaggle credentials to client JavaScript.

## Local Testing (Zero Cloudflare Account Needed)

```powershell
node workers/kaggle-proxy/local-dev.js
```
Reads `KAGGLE_USERNAME` / `KAGGLE_KEY` / `STUDIO_ACCESS_PIN` from environment or `~/.kaggle/kaggle.json`, or relays visitor-supplied `X-Kaggle-Username` + `X-Kaggle-Key` headers cleanly on `http://127.0.0.1:8787`.

## Free-Tier Cloudflare Deploy (`$0/mo`)

```powershell
cd workers\kaggle-proxy
npx wrangler secret put KAGGLE_USERNAME
npx wrangler secret put KAGGLE_KEY
npx wrangler secret put STUDIO_ACCESS_PIN
npx wrangler deploy
```

Then paste the deployed `https://anyconverter-kaggle-proxy.<subdomain>.workers.dev` URL into Creative Studio -> **Storyboard -> AI Prompt Video -> Kaggle / Colab Free GPU**.
