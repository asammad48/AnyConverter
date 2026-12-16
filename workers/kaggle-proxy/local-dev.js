'use strict';

/**
 * Localhost development runner for AnyConverter Kaggle Proxy Worker (http://127.0.0.1:8787).
 * Reads KAGGLE_USERNAME / KAGGLE_KEY / STUDIO_ACCESS_PIN from environment or ~/.kaggle/kaggle.json.
 */

const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

async function startLocalProxy() {
  const mod = await import('./src/index.js');
  let envUser = process.env.KAGGLE_USERNAME || '';
  let envKey = process.env.KAGGLE_KEY || '';
  if (!envUser || !envKey) {
    const kaggleFile = path.join(os.homedir(), '.kaggle', 'kaggle.json');
    if (fs.existsSync(kaggleFile)) {
      const parsed = JSON.parse(fs.readFileSync(kaggleFile, 'utf8'));
      envUser = parsed.username || envUser;
      envKey = parsed.key || envKey;
    }
  }
  const env = {
    KAGGLE_USERNAME: envUser,
    KAGGLE_KEY: envKey,
    // This server listens on this computer only, so the owner's own key needs no PIN.
    ALLOW_OWNER_KEY: 'local',
    STUDIO_ACCESS_PIN: process.env.STUDIO_ACCESS_PIN || '',
    KAGGLE_API_BASE: process.env.KAGGLE_API_BASE || 'https://www.kaggle.com/api/v1',
    TOPIC_SCRIPT: fs.readFileSync(path.join(__dirname, '../../scripts/toon-kaggle.py'), 'utf8'),
    TOPIC_TEMPLATES: JSON.parse(fs.readFileSync(path.join(__dirname, '../../assets/js/creative-studio/toon/templates.json'), 'utf8'))
  };

  const port = Number(process.env.PORT || 8787);
  const server = http.createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const webReq = new Request(`http://127.0.0.1:${port}${req.url}`, {
        method: req.method,
        headers: req.headers,
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : body
      });
      const webRes = await mod.handleRequest(webReq, env);
      res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
      const buf = Buffer.from(await webRes.arrayBuffer());
      res.end(buf);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`AnyConverter Kaggle Proxy listening on http://127.0.0.1:${port} (mode: ${envUser ? 'local-secrets' : 'byok-relay'})`);
  });
}

startLocalProxy().catch(err => {
  console.error(err);
  process.exit(1);
});
