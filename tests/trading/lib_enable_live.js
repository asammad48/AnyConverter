/* Test helper: the public site keeps live market data OFF, and there is no runtime switch in the page. To exercise the live
 * code paths, automated browser tests serve a modified copy of providers.js INSIDE THE TEST BROWSER ONLY (Playwright route),
 * with the frozen LIVE_DATA_ENABLED constant set to true. Nothing a visitor can do in the shipped page reproduces this.
 * Suites that check the default (off) behaviour simply do not call this helper. */
'use strict';
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'providers', 'providers.js');
const OFF = 'Object.freeze({ coinbase: false, twelvedata: false })', ON = 'Object.freeze({ coinbase: true, twelvedata: true })';
function patched() {
  const s = fs.readFileSync(SRC, 'utf8');
  if (s.indexOf(OFF) < 0) throw new Error('lib_enable_live: live-data switch not found in providers.js');
  return s.replace(OFF, ON);
}
async function routeOn(target) {
  await target.route('**/assets/js/trading-intelligence/providers/providers.js*', (r) => r.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: patched() }));
  return target;
}
module.exports = function enableLiveForTests(browser) {
  const nc = browser.newContext.bind(browser), np = browser.newPage.bind(browser);
  browser.newContext = async (o) => routeOn(await nc(o));
  browser.newPage = async (o) => routeOn(await np(o));
  return browser;
};
module.exports.routeOn = routeOn;
