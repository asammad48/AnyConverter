/* Test helper: serves providers.js INSIDE THE TEST BROWSER ONLY (Playwright route) with the frozen LIVE_DATA_ENABLED constant set
 * the way a suite needs it, whatever the shipped value is. Nothing a visitor can do in the shipped page reproduces this.
 *   require('./lib_enable_live.js')(browser)                 -> Coinbase and Twelve Data ON, Binance as shipped (OFF)
 *   require('./lib_enable_live.js').withBinance(browser)     -> Binance, Coinbase and Twelve Data ON (development verification)
 *   require('./lib_enable_live.js').disable(browser)         -> everything OFF (rollback configuration)
 *   require('./lib_enable_live.js').routeOn(t) / routeOff(t) / routeBinance(t) for a single context or page */
'use strict';
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'providers', 'providers.js');
const RE = /Object\.freeze\(\{ binance: (true|false), coinbase: (true|false), twelvedata: (true|false) \}\)/;
function patched(cfg) {
  const s = fs.readFileSync(SRC, 'utf8');
  if (!RE.test(s)) throw new Error('lib_enable_live: live-data switch not found in providers.js');
  return s.replace(RE, 'Object.freeze({ binance: ' + cfg.binance + ', coinbase: ' + cfg.coinbase + ', twelvedata: ' + cfg.twelvedata + ' })');
}
const ON = { binance: false, coinbase: true, twelvedata: true }, ALL = { binance: true, coinbase: true, twelvedata: true }, OFF = { binance: false, coinbase: false, twelvedata: false };
async function route(target, cfg) {
  await target.route('**/assets/js/trading-intelligence/providers/providers.js*', (r) => r.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: patched(cfg) }));
  return target;
}
function wrap(browser, cfg) {
  const nc = browser.newContext.bind(browser), np = browser.newPage.bind(browser);
  browser.newContext = async (o) => route(await nc(o), cfg);
  browser.newPage = async (o) => route(await np(o), cfg);
  return browser;
}
module.exports = (browser) => wrap(browser, ON);
module.exports.withBinance = (browser) => wrap(browser, ALL);
module.exports.disable = (browser) => wrap(browser, OFF);
module.exports.routeOn = (t) => route(t, ON);
module.exports.routeBinance = (t) => route(t, ALL);
module.exports.routeOff = (t) => route(t, OFF);
