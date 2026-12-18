/* Content version of the Trading Studio front-end: the first 10 hex characters of a SHA-256 over every file in
 * assets/js/trading-intelligence/ and assets/css/trading-studio.css (sorted paths and contents). The pages reference these assets
 * with ?v=<version>; /assets/* is cached for a year (_headers), so a new version is what makes browsers load a release. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..', '..');
const PAGES = ['trading-studio/index.html', 'es/trading-studio/index.html', 'da/trading-studio/index.html'];
function files() {
  const out = [], walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out.push(p); });
  walk(path.join(ROOT, 'assets', 'js', 'trading-intelligence')); out.push(path.join(ROOT, 'assets', 'css', 'trading-studio.css'));
  return out.map(p => path.relative(ROOT, p).split(path.sep).join('/')).sort();
}
function version() { const h = crypto.createHash('sha256'); files().forEach(f => { h.update(f + '\0'); h.update(fs.readFileSync(path.join(ROOT, f))); h.update('\0'); }); return h.digest('hex').slice(0, 10); }
const RE = /((?:\/assets\/js\/trading-intelligence\/[A-Za-z0-9_\-\/]+\.js|\/assets\/css\/trading-studio\.css)\?v=)([A-Za-z0-9_\-]+)/g;
module.exports = { ROOT, PAGES, files, version, RE };
