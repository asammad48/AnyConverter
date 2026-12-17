/* Trading Intelligence Studio - trade journal, paper orders, fill import, FIFO ledger and deterministic autopsy (v1.0.0).
 * Paper trading only: there is no route to any exchange or broker. Journal data stays on the device. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var dep = isNode ? { C: require('./contracts.js'), B: require('./bars.js'), R: require('./regime.js') } : { C: root.TIS.contracts, B: root.TIS.bars, R: root.TIS.regime };
  var api = factory(dep.C, dep.B, dep.R);
  if (isNode) module.exports = api; else { root.TIS = root.TIS || {}; root.TIS.journal = api; }
})(typeof self !== 'undefined' ? self : this, function (C, B, R) {
  'use strict';
  var VERSION = '1.0.0', EPS = 1e-9;
  function num(x) { return typeof x === 'number' && isFinite(x); }

  /* Fill { id, orderId?, instrumentId, side:'buy'|'sell', qty>0, price>0, fee>=0, currency, timeUtc, source:'paper'|'import'|'manual', note? } */
  function validateFill(f) {
    var e = [];
    if (!f || typeof f.id !== 'string' || !f.id) e.push('fill id required');
    if (!f || typeof f.instrumentId !== 'string' || !f.instrumentId) e.push('instrument required');
    if (!f || (f.side !== 'buy' && f.side !== 'sell')) e.push('side must be buy or sell');
    if (!f || !(num(f.qty) && f.qty > 0)) e.push('quantity must be > 0');
    if (!f || !(num(f.price) && f.price > 0)) e.push('price must be > 0');
    if (!f || !(num(f.fee) && f.fee >= 0)) e.push('fee must be >= 0');
    if (!f || !C.isIsoUtc(f.timeUtc)) e.push('time must be ISO UTC');
    if (!f || ['paper', 'import', 'manual'].indexOf(f.source) < 0) e.push('source must be paper, import or manual');
    return { ok: e.length === 0, errors: e };
  }

  /* Merge new fills into existing ones: identical duplicates (same id, same content) are skipped,
   * a same-id fill with different content is a conflict and nothing is merged. */
  function mergeFills(existing, incoming) {
    var byId = {}, conflicts = [], skipped = 0, added = [];
    existing.forEach(function (f) { byId[f.id] = f; });
    incoming.forEach(function (f) {
      var p = byId[f.id];
      if (!p) { byId[f.id] = f; added.push(f); return; }
      var same = p.side === f.side && p.qty === f.qty && p.price === f.price && p.fee === f.fee && p.timeUtc === f.timeUtc && p.instrumentId === f.instrumentId;
      if (same) skipped++; else conflicts.push(f.id);
    });
    if (conflicts.length) return { ok: false, errors: conflicts.map(function (id) { return 'fill ' + id + ' already exists with different values'; }), fills: existing };
    return { ok: true, added: added.length, duplicatesSkipped: skipped, fills: existing.concat(added).sort(function (a, b) { return a.timeUtc < b.timeUtc ? -1 : a.timeUtc > b.timeUtc ? 1 : a.id < b.id ? -1 : 1; }) };
  }

  /* CSV fills: time, symbol, side, qty, price, fee[, id][, order_id][, currency]. All-or-nothing.
   * Naive times need opts.timeZone (DST-aware). Rows without an id get a deterministic id from their content. */
  function parseFillsCsv(text, opts) {
    opts = opts || {};
    var lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
    if (lines.length < 2) return { ok: false, errors: ['file has no data rows'], fills: [] };
    if (lines.length > 50001) return { ok: false, errors: ['too many rows (max 50,000)'], fills: [] };
    var head = B.splitCsvLine(lines[0]).map(function (x) { return x.toLowerCase().replace(/\s+/g, '_'); });
    function col(n) { for (var i = 0; i < head.length; i++) if (n.indexOf(head[i]) >= 0) return i; return -1; }
    var ix = { t: col(['time', 'timestamp', 'date', 'datetime', 'executed_at']), s: col(['symbol', 'instrument', 'ticker', 'product']), side: col(['side', 'action', 'type']),
      q: col(['qty', 'quantity', 'size', 'amount']), p: col(['price', 'fill_price']), f: col(['fee', 'fees', 'commission']), id: col(['id', 'fill_id', 'trade_id', 'execution_id']),
      o: col(['order_id', 'order']), c: col(['currency', 'ccy']) };
    var miss = ['t', 's', 'side', 'q', 'p'].filter(function (k) { return ix[k] < 0; });
    if (miss.length) return { ok: false, errors: ['missing columns: ' + miss.join(', ') + ' (need time, symbol, side, qty, price)'], fills: [] };
    var fills = [], errors = [], seen = {};
    for (var r = 1; r < lines.length && errors.length < 50; r++) {
      var c = B.splitCsvLine(lines[r]), ts = B.parseTimestamp(c[ix.t], opts.timeZone);
      if (ts.ms == null) { errors.push('row ' + (r + 1) + ': ' + ts.error); continue; }
      var side = String(c[ix.side] || '').toLowerCase();
      side = side === 'b' || side === 'buy' || side === 'bought' ? 'buy' : side === 's' || side === 'sell' || side === 'sold' ? 'sell' : side;
      var f = { id: '', orderId: ix.o >= 0 && c[ix.o] ? c[ix.o] : null, instrumentId: String(c[ix.s] || '').trim().slice(0, 40), side: side,
        qty: Number(c[ix.q]), price: Number(c[ix.p]), fee: ix.f >= 0 && c[ix.f] !== '' ? Number(c[ix.f]) : 0,
        currency: ix.c >= 0 && c[ix.c] ? c[ix.c].slice(0, 8) : (opts.currency || 'n/a'), timeUtc: new Date(ts.ms).toISOString().replace('.000Z', 'Z'), source: 'import' };
      f.id = ix.id >= 0 && c[ix.id] ? String(c[ix.id]).slice(0, 80) : 'imp_' + C.sha256Hex(C.canonicalJson([f.timeUtc, f.instrumentId, f.side, f.qty, f.price, f.fee, f.orderId])).slice(0, 16);
      var v = validateFill(f);
      if (!v.ok) { errors.push('row ' + (r + 1) + ': ' + v.errors.join('; ')); continue; }
      if (seen[f.id]) { var p = seen[f.id]; if (p.qty === f.qty && p.price === f.price && p.side === f.side && p.timeUtc === f.timeUtc) continue; errors.push('row ' + (r + 1) + ': id ' + f.id + ' repeats with different values'); continue; }
      seen[f.id] = f; fills.push(f);
    }
    if (errors.length) return { ok: false, errors: errors, fills: [] };
    return { ok: true, errors: [], fills: fills, rows: lines.length - 1, duplicatesInFile: lines.length - 1 - fills.length };
  }

  /* FIFO ledger per instrument, long and short. Realized P&L excludes fees; fees are reported separately and in net. */
  function ledger(fills, opts) {
    opts = opts || {};
    var pos = {}, realized = [], trades = [], cash = num(opts.initialCash) ? opts.initialCash : 0, feesTotal = 0;
    fills.slice().sort(function (a, b) { return a.timeUtc < b.timeUtc ? -1 : a.timeUtc > b.timeUtc ? 1 : 0; }).forEach(function (f) {
      var p = pos[f.instrumentId] || (pos[f.instrumentId] = { lots: [], qty: 0, open: null });
      var signed = f.side === 'buy' ? f.qty : -f.qty, remaining = Math.abs(signed), dir = Math.sign(signed);
      cash += f.side === 'buy' ? -(f.qty * f.price) : f.qty * f.price; cash -= f.fee; feesTotal += f.fee;
      if (!p.open || Math.abs(p.qty) < EPS) p.open = { instrumentId: f.instrumentId, side: dir > 0 ? 'long' : 'short', fills: [], entryTimeUtc: f.timeUtc, realized: 0, fees: 0, maxQty: 0 };
      p.open.fills.push(f.id); p.open.fees += f.fee;
      while (remaining > EPS && p.lots.length && Math.sign(p.lots[0].qty) === -dir) {
        var lot = p.lots[0], take = Math.min(remaining, Math.abs(lot.qty));
        var pnl = (f.price - lot.price) * take * (lot.qty > 0 ? 1 : -1);
        realized.push({ fillId: f.id, instrumentId: f.instrumentId, qty: take, entryPrice: lot.price, exitPrice: f.price, pnl: pnl, timeUtc: f.timeUtc });
        p.open.realized += pnl;
        lot.qty -= take * Math.sign(lot.qty); remaining -= take; p.qty += take * dir;
        if (Math.abs(lot.qty) < EPS) p.lots.shift();
        if (Math.abs(p.qty) < EPS && remaining > EPS) {
          // One fill closes the position and reverses it: close this trade (the fill's fee stays with it) and open a new one.
          p.qty = 0; p.open.exitTimeUtc = f.timeUtc; p.open.net = p.open.realized - p.open.fees; trades.push(p.open);
          p.open = { instrumentId: f.instrumentId, side: dir > 0 ? 'long' : 'short', fills: [f.id], entryTimeUtc: f.timeUtc, realized: 0, fees: 0, maxQty: 0, reversedFrom: f.id };
        }
      }
      if (remaining > EPS) { p.lots.push({ qty: remaining * dir, price: f.price, timeUtc: f.timeUtc, fillId: f.id }); p.qty += remaining * dir; }
      p.open.maxQty = Math.max(p.open.maxQty, Math.abs(p.qty));
      if (Math.abs(p.qty) < EPS) { p.qty = 0; p.open.exitTimeUtc = f.timeUtc; p.open.net = p.open.realized - p.open.fees; trades.push(p.open); p.open = null; }
    });
    var positions = Object.keys(pos).filter(function (k) { return Math.abs(pos[k].qty) > EPS; }).map(function (k) {
      var lots = pos[k].lots, q = pos[k].qty, cost = lots.reduce(function (s, l) { return s + l.qty * l.price; }, 0);
      return { instrumentId: k, qty: q, avgPrice: cost / q, lots: lots.map(function (l) { return Object.assign({}, l); }), openTrade: pos[k].open };
    });
    return { version: VERSION, cash: cash, fees: feesTotal, realized: realized, realizedTotal: realized.reduce(function (s, r) { return s + r.pnl; }, 0), trades: trades, positions: positions };
  }

  // Unrealized P&L marked at supplied prices {instrumentId: {price, asOfUtc, source}}. Missing marks stay unknown.
  function markToMarket(positions, marks) {
    return positions.map(function (p) {
      var m = marks && marks[p.instrumentId];
      if (!m || !num(m.price)) return Object.assign({}, p, { unrealized: null, mark: null, note: 'no current price' });
      return Object.assign({}, p, { unrealized: (m.price - p.avgPrice) * p.qty, mark: m });
    });
  }

  /* Reconcile the ledger with a statement {cash, positions:{id: qty}}; tolerance in currency units / quantity. */
  function reconcile(led, statement, tol) {
    tol = num(tol) ? tol : 0.01;
    var diffs = [];
    if (statement && num(statement.cash) && Math.abs(statement.cash - led.cash) > tol) diffs.push({ item: 'cash', ledger: led.cash, statement: statement.cash, diff: led.cash - statement.cash });
    if (!statement || !statement.positions) return { ok: diffs.length === 0, differences: diffs, positionsChecked: false };
    var lp = {}; led.positions.forEach(function (p) { lp[p.instrumentId] = p.qty; });
    var sp = statement.positions;
    Object.keys(lp).concat(Object.keys(sp)).filter(function (k, i, a) { return a.indexOf(k) === i; }).forEach(function (k) {
      var a = lp[k] || 0, b = sp[k] || 0; if (Math.abs(a - b) > 1e-8) diffs.push({ item: 'position ' + k, ledger: a, statement: b, diff: a - b });
    });
    return { ok: diffs.length === 0, differences: diffs, positionsChecked: true };
  }

  /* Paper order simulation against CLOSED bars after the order time. Market: next bar open. Limit buy: low <= limit, fills at
   * min(open, limit) (sell: high >= limit at max(open, limit)). Stop buy: high >= stop at max(open, stop) (sell mirrored).
   * Adverse slippage in bps applies to market and stop fills. Returns a fill or null (still working / expired). */
  function simulateOrder(order, bars, opts) {
    opts = opts || {};
    var slip = (num(opts.slippageBps) ? opts.slippageBps : 0) / 1e4, feeRate = (num(opts.feeBps) ? opts.feeBps : 0) / 1e4;
    var after = bars.filter(function (b) { return b.status === 'closed' && Date.parse(b.openTimeUtc) >= Date.parse(order.createdAtUtc); });
    for (var i = 0; i < after.length; i++) {
      var b = after[i], px = null, buy = order.side === 'buy';
      if (order.expiresAtUtc && Date.parse(b.openTimeUtc) > Date.parse(order.expiresAtUtc)) return { status: 'expired', fill: null };
      if (order.type === 'market') px = b.open * (buy ? 1 + slip : 1 - slip);
      else if (order.type === 'limit') { if (buy && b.low <= order.limitPrice) px = Math.min(b.open, order.limitPrice); if (!buy && b.high >= order.limitPrice) px = Math.max(b.open, order.limitPrice); }
      else if (order.type === 'stop') { if (buy && b.high >= order.stopPrice) px = Math.max(b.open, order.stopPrice) * (1 + slip); if (!buy && b.low <= order.stopPrice) px = Math.min(b.open, order.stopPrice) * (1 - slip); }
      if (px !== null) return { status: 'filled', fill: { id: 'paper_' + order.id, orderId: order.id, instrumentId: order.instrumentId, side: order.side, qty: order.qty, price: px, fee: px * order.qty * feeRate, currency: order.currency || 'n/a', timeUtc: b.openTimeUtc, source: 'paper', note: order.type + ' order filled on bar ' + b.openTimeUtc } };
    }
    return { status: 'working', fill: null };
  }

  /* Deterministic autopsy of a closed round trip.
   * Contemporaneous evidence uses only bars closed at entry (and at exit). Anything after entry is labelled hindsight and never used
   * to grade the entry decision. Events are listed by time; no causal claim is made. */
  function autopsy(trade, fills, bars, plan, events) {
    var byId = {}; fills.forEach(function (f) { byId[f.id] = f; });
    var tf = trade.fills.map(function (id) { return byId[id]; }).filter(Boolean);
    var entryMs = Date.parse(trade.entryTimeUtc), exitMs = trade.exitTimeUtc ? Date.parse(trade.exitTimeUtc) : null;
    var entryFills = tf.filter(function (f) { return (f.side === 'buy') === (trade.side === 'long'); });
    var exitFills = tf.filter(function (f) { return (f.side === 'buy') !== (trade.side === 'long'); });
    var vwap = function (list) { var q = list.reduce(function (s, f) { return s + f.qty; }, 0); return q ? list.reduce(function (s, f) { return s + f.qty * f.price; }, 0) / q : null; };
    var avgEntry = vwap(entryFills), avgExit = vwap(exitFills), qty = entryFills.reduce(function (s, f) { return s + f.qty; }, 0);
    var at = function (ms) { var closed = B.closedAsOf(bars, ms); if (closed.length < 30) return { available: false, reason: 'fewer than 30 closed bars before this time' }; var r = R.evaluate(closed); return { available: true, barCloseUtc: closed[closed.length - 1].closeTimeUtc, regime: r.regime, score: r.score, groups: r.groups, conflicts: r.conflicts, gaps: r.gaps }; };
    var checks = [], timeline = [];
    timeline.push({ timeUtc: trade.entryTimeUtc, kind: 'entry', knownAtEntry: true, text: trade.side + ' entry, ' + entryFills.length + ' fill(s), avg ' + avgEntry });
    if (plan) {
      checks.push({ rule: 'Plan written before entry', pass: !!plan.createdAtUtc && Date.parse(plan.createdAtUtc) <= entryMs, detail: plan.createdAtUtc ? 'plan ' + plan.createdAtUtc : 'no plan time' });
      checks.push({ rule: 'Stop defined before entry', pass: num(plan.stop) && !!plan.createdAtUtc && Date.parse(plan.createdAtUtc) <= entryMs, detail: num(plan.stop) ? 'stop ' + plan.stop : 'no stop in plan' });
      if (num(plan.stop) && num(plan.riskAmount) && avgEntry) {
        var actualRisk = Math.abs(avgEntry - plan.stop) * qty;
        checks.push({ rule: 'Size within planned risk (+5%)', pass: actualRisk <= plan.riskAmount * 1.05, detail: 'risk at stop ' + actualRisk.toFixed(2) + ' vs planned ' + plan.riskAmount });
      }
      if (num(plan.entry) && avgEntry) checks.push({ rule: 'Entry slippage vs plan', pass: null, detail: ((avgEntry / plan.entry - 1) * 1e4 * (trade.side === 'long' ? 1 : -1)).toFixed(1) + ' bps (positive = worse)' });
      if (num(plan.stop) && avgExit && ((trade.side === 'long' && avgExit < plan.stop) || (trade.side === 'short' && avgExit > plan.stop))) checks.push({ rule: 'Exited at or before the planned stop', pass: false, detail: 'exit ' + avgExit + ' beyond stop ' + plan.stop });
    } else checks.push({ rule: 'Trade plan recorded', pass: false, detail: 'no plan: planned vs actual cannot be compared' });
    if (exitMs) timeline.push({ timeUtc: trade.exitTimeUtc, kind: 'exit', knownAtEntry: false, text: 'exit, ' + exitFills.length + ' fill(s), avg ' + avgExit });
    (events || []).forEach(function (ev) {
      var t = Date.parse(ev.eventTimeUtc), av = ev.availableAtUtc ? Date.parse(ev.availableAtUtc) : null;
      if (t < entryMs - 7 * 864e5 || (exitMs && t > exitMs + 864e5)) return;
      timeline.push({ timeUtc: ev.eventTimeUtc, kind: 'event', knownAtEntry: av !== null && av <= entryMs, text: ev.title + (av === null ? ' (availability unknown)' : ''), source: ev.sourceUrl || ev.sourceId });
    });
    timeline.sort(function (a, b) { return a.timeUtc < b.timeUtc ? -1 : 1; });
    var gapsNearEntry = B.normalize(bars.filter(function (b) { var o = Date.parse(b.openTimeUtc); return o >= entryMs - 50 * C.TIMEFRAMES[b.timeframe] && o <= entryMs; })).gaps;
    var missing = [];
    if (!bars.length) missing.push('no price bars loaded for ' + trade.instrumentId);
    if (gapsNearEntry.length) missing.push(gapsNearEntry.length + ' gap(s) in bars before entry');
    if (!events || !events.length) missing.push('no events imported: news and macro context unknown');
    return { version: VERSION, instrumentId: trade.instrumentId, side: trade.side, entryTimeUtc: trade.entryTimeUtc, exitTimeUtc: trade.exitTimeUtc || null,
      holdingHours: exitMs ? (exitMs - entryMs) / 36e5 : null, qty: qty, avgEntry: avgEntry, avgExit: avgExit, realized: trade.realized, fees: trade.fees, net: trade.net,
      evidenceAtEntry: bars.length ? at(entryMs) : { available: false, reason: 'no bars' }, evidenceAtExit: exitMs && bars.length ? at(exitMs) : null,
      checks: checks, timeline: timeline, missingContext: missing,
      disclaimer: 'Evidence at entry uses only bars closed before entry. Later items are hindsight and are listed, not blamed: correlation is not cause.' };
  }

  return { VERSION: VERSION, validateFill: validateFill, mergeFills: mergeFills, parseFillsCsv: parseFillsCsv, ledger: ledger, markToMarket: markToMarket,
    reconcile: reconcile, simulateOrder: simulateOrder, autopsy: autopsy };
});
