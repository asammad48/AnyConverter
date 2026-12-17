#!/usr/bin/env node
/* News, economic releases, corporate events and fundamentals: point-in-time tests. Run: node tests/trading/test_trading_events.js */
'use strict';
const path = require('path');
const E = require(path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'core', 'events.js'));
const C = require(path.join(__dirname, '..', '..', 'assets', 'js', 'trading-intelligence', 'core', 'contracts.js'));
let pass = 0, fail = 0;
function t(n, fn) { try { fn(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; console.log('  ✗ ' + n + '\n      ' + e.message); } }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function ok(x, m) { if (!x) throw new Error(m || 'expected truthy'); }
const CSV = [
  'kind,title,event_time,available_at,value,unit,vintage,series,symbols,asset_class,source,url,text,metric,period',
  'economic,US CPI m/m,2026-10-15T12:30:00Z,2026-10-15T12:30:00Z,0.3,%,initial,CPI,,any,BLS,https://www.bls.gov/cpi/,,,',
  'economic,US CPI m/m,2026-10-15T12:30:00Z,2026-11-14T13:30:00Z,0.4,%,revision 1,CPI,,any,BLS,https://www.bls.gov/cpi/,,,',
  'news,Exchange outage resolved,2026-10-16T09:00:00Z,2026-10-16T09:05:00Z,,,,,BTC,crypto,Feed A,https://example.com/a,Feed text A,,',
  'news,Exchange Outage Resolved!,2026-10-16T09:00:00Z,2026-10-16T09:02:00Z,,,,,BTC,crypto,Feed B,https://example.com/b,Feed text B,,',
  'news,Rumour with no timestamp,2026-10-16T10:00:00Z,,,,,,BTC,crypto,Feed C,,,,',
  'fundamental,Revenue,2026-10-30T20:00:00Z,2026-10-30T20:05:00Z,94.9,USD bn,,,AAPL,equity,Filing,https://example.com/10q,,revenue,Q4',
  'fundamental,P/E ratio,2026-10-30T20:00:00Z,2026-10-30T20:05:00Z,31.2,x,,,AAPL,equity,Vendor,,,pe,TTM',
  'corporate,AAPL earnings call,2026-10-30T21:00:00Z,2026-10-01T00:00:00Z,,,,,AAPL,equity,IR calendar,,,,'
].join('\n');
const r = E.parseEventsCsv(CSV);
t('import parses, keeps unknown availability as null, merges cross-feed duplicates', () => {
  ok(r.ok, r.errors.join()); eq(r.duplicatesMerged, 1); eq(r.events.length, 7);
  const n = r.events.find(e => /outage/i.test(e.title)); eq(n.sources.length, 2); eq(n.availableAtUtc, '2026-10-16T09:02:00Z');
  eq(r.events.find(e => /Rumour/.test(e.title)).availableAtUtc, null);
});
t('before the release: CPI unknown; after: initial value only; after revision: revised value', () => {
  const v = at => E.asOf(r.events, at).known.filter(e => e.seriesId === 'CPI').map(e => e.value);
  eq(v('2026-10-15T12:00:00Z'), []); eq(v('2026-10-20T00:00:00Z'), [0.3]); eq(v('2026-11-20T00:00:00Z'), [0.4]);
  eq(E.asOf(r.events, '2026-11-20T00:00:00Z').supersededVintages, 1);
});
t('unknown availability is listed separately, never as known', () => {
  const a = E.asOf(r.events, '2026-12-01T00:00:00Z'); ok(a.unknownAvailability.some(e => /Rumour/.test(e.title))); ok(!a.known.some(e => /Rumour/.test(e.title)));
});
t('scheduled events known in advance are visible before they happen', () => { ok(E.asOf(r.events, '2026-10-02T00:00:00Z').known.some(e => /earnings call/.test(e.title))); });
t('filters: instrument tags, kind, text, date range; untagged macro applies to all', () => {
  eq(E.filter(r.events, { instrumentId: 'BTC-USD', kinds: ['news'] }).length, 2);
  ok(E.filter(r.events, { instrumentId: 'BTC-USD' }).some(e => e.seriesId === 'CPI'));
  eq(E.filter(r.events, { text: 'outage' }).length, 1);
  eq(E.filter(r.events, { fromUtc: '2026-10-30T00:00:00Z' }).length, 3);
});
t('fundamentals are not applied across asset classes', () => { const f = E.applicableFundamentals(r.events, 'crypto'); eq(f.applicable.length, 0); eq(f.notApplicable.length, 2); eq(E.applicableFundamentals(r.events, 'equity').applicable.length, 2); });
t('evidence items validate against the contract', () => { r.events.forEach(e => { const v = C.validateEvidenceItem(E.toEvidence(e, '2026-12-01T00:00:00Z')); ok(v.ok, v.errors.join()); }); });
t('rejects non-https links, unknown kinds, revisions before release and bad numbers (nothing imported)', () => {
  const h = 'kind,title,event_time,available_at,source,url,value\n';
  ok(/https/.test(E.parseEventsCsv(h + 'news,x,2026-01-01T00:00:00Z,,s,javascript:alert(1),\n').errors[0]));
  ok(/kind/.test(E.parseEventsCsv(h + 'rumor,x,2026-01-01T00:00:00Z,,s,,\n').errors[0]));
  ok(/before its event/.test(E.parseEventsCsv(h + 'economic,x,2026-01-02T00:00:00Z,2026-01-01T00:00:00Z,s,,1\n').errors[0]));
  ok(/number/.test(E.parseEventsCsv(h + 'economic,x,2026-01-01T00:00:00Z,,s,,abc\n').errors[0]));
  eq(E.parseEventsCsv(h + 'news,ok,2026-01-01T00:00:00Z,,s,,\nnews,bad,nope,,s,,\n').events.length, 0);
});
t('feed text with HTML is kept as plain text (rendered with textContent)', () => { const x = E.parseEventsCsv('kind,title,event_time,source,text\nnews,<img src=x onerror=alert(1)>,2026-01-01T00:00:00Z,s,<script>1</script>\n'); ok(x.ok); eq(x.events[0].title, '<img src=x onerror=alert(1)>'); });
t('FRED/ALFRED vintages: value known only from its vintage date (end of day New York); plain FRED has unknown availability', () => {
  const alfred = 'observation_date,CPIAUCSL_20230112,CPIAUCSL_20230214\n2022-12-01,298.8,298.9\n2023-01-01,.,299.2\n';
  const r = E.parseFredCsv(alfred, { title: 'CPI', unit: 'index' }); ok(r.ok, r.errors.join());
  eq(r.events.length, 3, 'initial Dec, revised Dec, first Jan');
  const dec = r.events.filter(e => e.eventTimeUtc === '2022-12-01T00:00:00Z');
  eq(dec.map(e => e.availableAtUtc), ['2023-01-13T04:59:59Z', '2023-02-15T04:59:59Z']);
  const v = at => E.asOf(r.events, at).known.filter(e => e.eventTimeUtc === '2022-12-01T00:00:00Z').map(e => e.value);
  eq(v('2023-01-12T12:00:00Z'), [], 'not yet known during the release day'); eq(v('2023-01-20T00:00:00Z'), [298.8]); eq(v('2023-03-01T00:00:00Z'), [298.9]);
  const plain = E.parseFredCsv('DATE,UNRATE\n2024-01-01,3.7\n'); ok(plain.ok); eq(plain.events[0].availableAtUtc, null);
  eq(E.parseFredCsv('when,x\n1,2\n').ok, false); eq(E.parseFredCsv('DATE,X\n2024-01-01,abc\n').ok, false);
});
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
