#!/usr/bin/env node
/* Twelve Data stock adapter: unit tests with a SIMULATED fetch (exact request and response shapes; not live evidence).
 * Live verification: tests/trading/live_twelvedata_check.js. Run: node tests/trading/test_trading_twelvedata.js */
'use strict';
const path = require('path');
const base = path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence');
process.env.TIS_ENABLE_LIVE_FOR_TESTS = '1'; // adapters are off on the site; Node-only opt-in for these simulated-fetch tests
const P = require(path.join(base, 'providers', 'providers.js'));
const S = require(path.join(base, 'storage', 'store.js'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n      ' + String(e && e.message || e).split('\n')[0]); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
let calls = [];
function mockFetch(handler) { calls = []; global.fetch = (url, init) => { calls.push({ url, init }); const body = handler(url); return Promise.resolve({ status: 200, ok: true, json: () => Promise.resolve(body) }); }; }
const KEY = 'abcdef1234567890';
const opts = (o) => Object.assign({ apiKey: KEY, perMinute: 1000, retries: 0, nowMs: Date.UTC(2026, 0, 10) }, o || {});

(async () => {
  await t('request: key only in the Authorization header; symbol, exchange, interval and UTC time zone in the query', async () => {
    mockFetch(() => ({ meta: { symbol: 'VOD', interval: '1day', currency: 'GBp', exchange_timezone: 'Europe/London', exchange: 'LSE', mic_code: 'XLON', type: 'Common Stock' }, values: [{ datetime: '2026-01-05', open: '70', high: '72', low: '69', close: '71', volume: '1000' }], status: 'ok' }));
    await P.twelveDataCandles('VOD:LSE', '1d', opts());
    const u = new URL(calls[0].url);
    eq([u.origin + u.pathname, u.searchParams.get('symbol'), u.searchParams.get('exchange'), u.searchParams.get('interval'), u.searchParams.get('timezone')], ['https://api.twelvedata.com/time_series', 'VOD', 'LSE', '1day', 'UTC']);
    ok(!calls[0].url.includes(KEY), 'key not in the URL'); eq(calls[0].init.headers.Authorization, 'apikey ' + KEY); eq(calls[0].init.credentials, 'omit'); eq(calls[0].init.referrerPolicy, 'no-referrer');
  });
  await t('US listing: NYSE calendar, regular-session slots only (pre-market row refused), session-shortened last bar', async () => {
    mockFetch(() => ({ meta: { symbol: 'AAPL', interval: '1h', currency: 'USD', exchange_timezone: 'America/New_York', exchange: 'NASDAQ', mic_code: 'XNGS', type: 'Common Stock' },
      values: [{ datetime: '2026-01-06 13:00:00', open: '1', high: '2', low: '1', close: '2', volume: '5' }, { datetime: '2026-01-06 14:30:00', open: '2', high: '3', low: '2', close: '3', volume: '5' }, { datetime: '2026-01-06 20:30:00', open: '3', high: '4', low: '3', close: '4', volume: '5' }], status: 'ok' }));
    const r = await P.twelveDataCandles('AAPL', '1h', opts());
    eq(r.calendar, 'xnys'); eq(r.bars.map(b => [b.openTimeUtc, b.closeTimeUtc]), [['2026-01-06T14:30:00.000Z', '2026-01-06T15:30:00.000Z'], ['2026-01-06T20:30:00.000Z', '2026-01-06T21:00:00.000Z']]);
    eq(r.invalid.length, 1, 'the 08:00 New York pre-market bar is not forced into a slot');
    eq([r.bars[0].currency, r.bars[0].venue, r.bars[0].sourceId, r.bars[0].availableAtUtc], ['USD', 'NASDAQ (XNGS)', 'twelvedata-rest', null], 'availability unknown; observation time set');
    ok(r.bars[0].firstObservedAtUtc, 'first observation recorded');
  });
  await t('international listing: provider sessions (calendar not verified), currency as stated, daily dates', async () => {
    mockFetch(() => ({ meta: { symbol: 'VOD', interval: '1day', currency: 'GBp', exchange_timezone: 'Europe/London', exchange: 'LSE', mic_code: 'XLON', type: 'Common Stock' },
      values: [{ datetime: '2026-01-05', open: '70', high: '72', low: '69', close: '71', volume: '1000' }, { datetime: '2026-01-06', open: '71', high: '73', low: '70', close: '72', volume: '' }], status: 'ok' }));
    const r = await P.twelveDataCandles('VOD:LSE', '1d', opts());
    eq(r.calendar, 'provider'); eq(r.bars.map(b => b.openTimeUtc), ['2026-01-05T00:00:00.000Z', '2026-01-06T00:00:00.000Z']);
    eq([r.bars[0].currency, r.bars[1].volume, r.bars[0].calendar], ['GBp', null, 'provider'], 'missing volume stays null');
    ok(/not verified/.test(r.source.session), r.source.session);
  });
  await t('errors: missing key, refused key, rate limit, unknown symbol, empty series', async () => {
    const code = async (body, o) => { mockFetch(() => body); try { await P.twelveDataCandles('AAPL', '1h', opts(o)); return 'resolved'; } catch (e) { return e.code; } };
    eq(await code({}, { apiKey: null }), 'nokey');
    eq(await code({ code: 401, message: 'apikey is incorrect', status: 'error' }), 'auth');
    eq(await code({ code: 429, message: 'credits used', status: 'error' }), 'quota');
    eq(await code({ code: 400, message: 'symbol not found', status: 'error' }), 'notfound');
    eq(await code({ meta: { mic_code: 'XNGS' }, values: [], status: 'ok' }), 'empty');
    eq(P.parseTwelveSymbol('bad id!'), null); eq(P.parseTwelveSymbol('sap:xetr').id, 'SAP:XETR');
  });
  await t('the API key is never exported and never restored from a file', async () => {
    await S.put('settings', S.SECRET_PREFIX + 'twelvedata-api-key', KEY); await S.put('settings', 'history', 'standard');
    const ex = await S.exportAll({});
    ok(!JSON.stringify(ex).includes(KEY), 'export contains no key'); ok(ex.settings.some(r => r.key === 'history'), 'other settings exported');
    const v = S.validateBackup({ schema: S.EXPORT_SCHEMA, settings: [{ key: S.SECRET_PREFIX + 'twelvedata-api-key', value: 'x' }] });
    eq(v.ok, false); ok(/never restored/.test(v.errors[0]), v.errors[0]);
  });
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
