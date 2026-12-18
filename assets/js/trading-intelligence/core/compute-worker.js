/* Trading Intelligence Studio - compute worker. Runs indicator/regime/backtest jobs off the main thread. */
/* global importScripts */
// Same ?v= version stamp as the page that started this worker, so a new release never runs with cached old engine files.
var V = (self.location && self.location.search) || '';
importScripts('contracts.js' + V, 'bars.js' + V, 'indicators.js' + V, 'regime.js' + V, 'backtest.js' + V);
/* Each channel (analysis, backtest) gets its own worker instance, so cancelling one never cancels the other. */
self.onmessage = function (ev) {
  var job = ev.data, started = Date.now();
  try {
    var out;
    if (job.kind === 'analysis') {
      out = { horizons: {} };
      Object.keys(job.horizons).forEach(function (h) {
        var bars = job.horizons[h];
        out.horizons[h] = { regime: bars.length ? self.TIS.regime.evaluate(bars, job.config) : null,
          indicators: bars.length ? self.TIS.indicators.computeStandardSet(bars) : null };
      });
    } else if (job.kind === 'backtest') out = self.TIS.backtest.run(job.bars, job.rules, job.opts);
    else if (job.kind === 'walkforward') out = self.TIS.backtest.runWalkForward(job.bars, job.rules, job.opts);
    else throw new Error('unknown job kind ' + job.kind);
    self.postMessage({ id: job.id, status: 'succeeded', result: out, elapsedMs: Date.now() - started });
  } catch (e) {
    self.postMessage({ id: job.id, status: 'failed', error: String(e && e.message || e), elapsedMs: Date.now() - started });
  }
};
