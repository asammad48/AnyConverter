/* Test helper: switches the live-data integrations on inside the TEST browser only (window.TIS_ENABLE_LIVE_FOR_TESTS), because the
 * public site keeps them off until the data rights are confirmed. Every context and page created afterwards gets the flag.
 * Suites that check the default (off) behaviour simply do not call this. */
'use strict';
const FLAG = () => { window.TIS_ENABLE_LIVE_FOR_TESTS = true; };
module.exports = function enableLiveForTests(browser) {
  const nc = browser.newContext.bind(browser), np = browser.newPage.bind(browser);
  browser.newContext = async (o) => { const c = await nc(o); await c.addInitScript(FLAG); return c; };
  browser.newPage = async (o) => { const p = await np(o); await p.addInitScript(FLAG); return p; };
  return browser;
};
