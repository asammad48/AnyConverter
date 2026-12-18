/* Test helper: serves providers.js INSIDE THE TEST BROWSER ONLY (Playwright route) with the frozen LIVE_DATA_ENABLED constant set
 * the way a suite needs it, whatever the shipped value is. Nothing a visitor can do in the shipped page reproduces this.
 *   require('./lib_enable_live.js')(browser)            -> every new context/page gets live data ON
 *   require('./lib_enable_live.js').disable(browser)    -> every new context/page gets live data OFF (rollback configuration)
 *   require('./lib_enable_live.js').routeOn(ctxOrPage)  /  .routeOff(ctxOrPage) for a single context or page */
'use strict';
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'providers', 'providers.js');
const RE = /Object\.freeze\(\{ coinbase: (true|false), twelvedata: (true|false) \}\)/;
function patched(on) {
  const s = fs.readFileSync(SRC, 'utf8');
  if (!RE.test(s)) throw new Error('lib_enable_live: live-data switch not found in providers.js');
  return s.replace(RE, 'Object.freeze({ coinbase: ' + on + ', twelvedata: ' + on + ' })');
}
async function route(target, on) {
  await target.route('**/assets/js/trading-intelligence/providers/providers.js*', (r) => r.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: patched(on) }));
  return target;
}
function wrap(browser, on) {
  const nc = browser.newContext.bind(browser), np = browser.newPage.bind(browser);
  browser.newContext = async (o) => route(await nc(o), on);
  browser.newPage = async (o) => route(await np(o), on);
  return browser;
}
module.exports = (browser) => wrap(browser, true);
module.exports.disable = (browser) => wrap(browser, false);
module.exports.routeOn = (t) => route(t, true);
module.exports.routeOff = (t) => route(t, false);
