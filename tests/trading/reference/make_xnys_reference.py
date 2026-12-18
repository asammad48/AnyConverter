"""Independent NYSE session reference (2016-2028) from the open-source `exchange_calendars` package (XNYS), NOT from Trading Studio.
Run with a Python that has exchange_calendars installed:  python make_xnys_reference.py <out.json>
Each session: date, open and close in UTC (ISO). The file is committed as a fixture so tests do not need the package."""
import json, sys, exchange_calendars as xcals
cal = xcals.get_calendar('XNYS', start='2016-01-01', end='2028-12-31')
s = cal.schedule.loc['2016-01-01':'2028-12-31']
out = {'source': 'exchange_calendars ' + xcals.__version__ + ' (XNYS)', 'from': '2016-01-01', 'to': '2028-12-31',
       'sessions': [{'date': str(d.date()), 'open': r['open'].strftime('%Y-%m-%dT%H:%M:%SZ'), 'close': r['close'].strftime('%Y-%m-%dT%H:%M:%SZ')} for d, r in s.iterrows()]}
json.dump(out, open(sys.argv[1], 'w'), indent=0)
print(len(out['sessions']), 'sessions')
