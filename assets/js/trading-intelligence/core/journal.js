/* Trading Intelligence Studio - trade journal, paper orders, fill import, FIFO ledger and deterministic autopsy (v1.0.0).
 * Paper trading only: there is no route to any exchange or broker. Journal data stays on the device. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var dep = isNode ? { C: require('./contracts.js'), B: require('./bars.js'), R: require('./regime.js') } : { C: root.TIS.contracts, B: root.TIS.bars, R: root.TIS.regime };
  var api = factory(dep.C, dep.B, dep.R);
  if (isNode) module.exports = api; else { root.TIS = root.TIS || {}; root.TIS.journal = api; }
})(typeof self !== 'undefined' ? self : this, function (C, B, R) {
  'use strict';
  var VERSION = '1.1.0', EPS = 1e-9;
  function num(x) { return typeof x === 'number' && isFinite(x); }

  var LIMITS = { maxQty: 1e12, maxPrice: 1e12, maxFee: 1e12, maxBps: 1000 };
  /* Fill { id, orderId?, instrumentId, side:'buy'|'sell', qty>0, price>0, fee>=0, currency, timeUtc, source:'paper'|'import'|'manual', note? } */
  function validateFill(f) {
    var e = [];
    if (!f || typeof f !== 'object') return { ok: false, errors: ['not a fill'] };
    if (typeof f.id !== 'string' || !f.id || f.id.length > 120) e.push('fill id required (max 120 characters)');
    if (typeof f.instrumentId !== 'string' || !f.instrumentId || f.instrumentId.length > 40) e.push('instrument required (max 40 characters)');
    if (f.side !== 'buy' && f.side !== 'sell') e.push('side must be buy or sell');
    if (!(num(f.qty) && f.qty > 0 && f.qty <= LIMITS.maxQty)) e.push('quantity must be > 0 and at most ' + LIMITS.maxQty);
    if (!(num(f.price) && f.price > 0 && f.price <= LIMITS.maxPrice)) e.push('price must be > 0 and at most ' + LIMITS.maxPrice);
    if (!(num(f.fee) && f.fee >= 0 && f.fee <= LIMITS.maxFee)) e.push('fee must be >= 0');
    if (typeof f.currency !== 'string' || !/^[A-Za-z0-9/.\-]{1,8}$/.test(f.currency)) e.push('currency code required (1-8 characters)');
    if (!C.isIsoUtc(f.timeUtc)) e.push('time must be ISO UTC');
    if (['paper', 'import', 'manual'].indexOf(f.source) < 0) e.push('source must be paper, import or manual');
    if (f.orderId != null && (typeof f.orderId !== 'string' || f.orderId.length > 120)) e.push('order id must be text');
    return { ok: e.length === 0, errors: e };
  }
  // Every field that defines an execution; two fills with the same id are duplicates only if all of these match.
  function fillKey(f) { return C.canonicalJson([f.id, f.orderId == null ? null : f.orderId, f.instrumentId, f.side, f.qty, f.price, f.fee, f.currency, f.timeUtc, f.source]); }

  /* Merge new fills into existing ones: identical duplicates (same id AND identical content) are skipped,
   * a same-id fill with any different field is a conflict and nothing is merged. */
  function mergeFills(existing, incoming) {
    var byId = {}, conflicts = [], skipped = 0, added = [];
    existing.forEach(function (f) { byId[f.id] = f; });
    incoming.forEach(function (f) {
      var v = validateFill(f); if (!v.ok) { conflicts.push(f && f.id ? f.id + ' (' + v.errors[0] + ')' : 'invalid fill'); return; }
      var p = byId[f.id];
      if (!p) { byId[f.id] = f; added.push(f); return; }
      if (fillKey(p) === fillKey(f)) skipped++; else conflicts.push(f.id);
    });
    if (conflicts.length) return { ok: false, errors: conflicts.map(function (id) { return 'fill ' + id + ' already exists with different values or is invalid'; }), fills: existing };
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
        currency: ix.c >= 0 && c[ix.c] ? c[ix.c].slice(0, 8).toUpperCase() : (opts.currency || 'n/a'), timeUtc: new Date(ts.ms).toISOString().replace('.000Z', 'Z'), source: 'import' };
      f.id = ix.id >= 0 && c[ix.id] ? String(c[ix.id]).slice(0, 80) : 'imp_' + C.sha256Hex(C.canonicalJson([f.timeUtc, f.instrumentId, f.side, f.qty, f.price, f.fee, f.orderId])).slice(0, 16);
      var v = validateFill(f);
      if (!v.ok) { errors.push('row ' + (r + 1) + ': ' + v.errors.join('; ')); continue; }
      if (seen[f.id]) { if (fillKey(seen[f.id]) === fillKey(f)) continue; errors.push('row ' + (r + 1) + ': id ' + f.id + ' repeats with different values'); continue; }
      seen[f.id] = f; fills.push(f);
    }
    if (errors.length) return { ok: false, errors: errors, fills: [] };
    return { ok: true, errors: [], fills: fills, rows: lines.length - 1, duplicatesInFile: lines.length - 1 - fills.length };
  }

  /* FIFO ledger, kept separately per currency. Positions are per instrument and currency, long and short.
   * Realized P&L excludes fees; fees are reported separately and in net. Cash, realized and fees are never added across
   * currencies: use consolidate() with sourced FX rates for a base-currency view.
   * A fill that closes a position and opens the opposite one has its fee split pro rata by quantity between the two trades.
   * opts.initialCash: {CCY: amount} (a plain number is accepted only when every fill has the same currency). */
  function ledger(fills, opts) {
    opts = opts || {};
    var ccys = {}; fills.forEach(function (f) { ccys[f.currency] = true; });
    var list = Object.keys(ccys).sort(), init = {}, warnings = [];
    if (num(opts.initialCash)) { if (list.length <= 1) init[list[0] || 'USD'] = opts.initialCash; else warnings.push('starting cash given as one number but fills use several currencies; set it per currency'); }
    else if (opts.initialCash && typeof opts.initialCash === 'object') Object.keys(opts.initialCash).forEach(function (k) { if (num(opts.initialCash[k])) init[k] = opts.initialCash[k]; });
    var by = {}; function acc(c) { return by[c] || (by[c] = { cash: num(init[c]) ? init[c] : 0, cashKnown: num(init[c]), realized: 0, fees: 0 }); }
    Object.keys(init).forEach(acc); list.forEach(acc);
    var pos = {}, realized = [], trades = [];
    fills.slice().sort(function (a, b) { return a.timeUtc < b.timeUtc ? -1 : a.timeUtc > b.timeUtc ? 1 : a.id < b.id ? -1 : 1; }).forEach(function (f) {
      var a = acc(f.currency), key = f.instrumentId + '|' + f.currency;
      var p = pos[key] || (pos[key] = { lots: [], qty: 0, open: null, instrumentId: f.instrumentId, currency: f.currency });
      var dir = f.side === 'buy' ? 1 : -1, remaining = f.qty;
      a.cash += f.side === 'buy' ? -(f.qty * f.price) : f.qty * f.price; a.cash -= f.fee; a.fees += f.fee;
      var closable = p.lots.reduce(function (s, l) { return Math.sign(l.qty) === -dir ? s + Math.abs(l.qty) : s; }, 0);
      var closeQty = Math.min(f.qty, closable), openQty = f.qty - closeQty;
      var feeClose = f.qty ? f.fee * closeQty / f.qty : 0, feeOpen = f.fee - feeClose;
      if (closeQty > EPS) {
        p.open.fills.push(f.id); p.open.fees += feeClose;
        p.open.allocations.push({ fillId: f.id, role: 'exit', qty: closeQty, price: f.price, fee: feeClose });
        while (remaining > EPS && p.lots.length && Math.sign(p.lots[0].qty) === -dir) {
          var lot = p.lots[0], take = Math.min(remaining, Math.abs(lot.qty));
          var pnl = (f.price - lot.price) * take * (lot.qty > 0 ? 1 : -1);
          realized.push({ fillId: f.id, instrumentId: f.instrumentId, currency: f.currency, qty: take, entryPrice: lot.price, exitPrice: f.price, pnl: pnl, timeUtc: f.timeUtc });
          p.open.realized += pnl; a.realized += pnl;
          lot.qty -= take * Math.sign(lot.qty); remaining -= take; p.qty += take * dir;
          if (Math.abs(lot.qty) < EPS) p.lots.shift();
        }
        if (Math.abs(p.qty) < EPS) { p.qty = 0; p.open.exitTimeUtc = f.timeUtc; p.open.net = p.open.realized - p.open.fees; trades.push(p.open); p.open = null; }
      }
      if (openQty > EPS) {
        if (!p.open) p.open = { instrumentId: f.instrumentId, currency: f.currency, side: dir > 0 ? 'long' : 'short', fills: [], allocations: [], entryTimeUtc: f.timeUtc, realized: 0, fees: 0, maxQty: 0, reversedFrom: closeQty > EPS ? f.id : undefined };
        p.open.fills.push(f.id); p.open.fees += feeOpen;
        p.open.allocations.push({ fillId: f.id, role: 'entry', qty: openQty, price: f.price, fee: feeOpen });
        p.lots.push({ qty: openQty * dir, price: f.price, timeUtc: f.timeUtc, fillId: f.id }); p.qty += openQty * dir;
        p.open.maxQty = Math.max(p.open.maxQty, Math.abs(p.qty));
      }
    });
    var positions = Object.keys(pos).filter(function (k) { return Math.abs(pos[k].qty) > EPS; }).map(function (k) {
      var x = pos[k], cost = x.lots.reduce(function (s, l) { return s + l.qty * l.price; }, 0);
      return { instrumentId: x.instrumentId, currency: x.currency, qty: x.qty, avgPrice: cost / x.qty, lots: x.lots.map(function (l) { return Object.assign({}, l); }), openTrade: x.open };
    });
    var single = Object.keys(by).length <= 1 ? Object.keys(by)[0] : null;
    Object.keys(by).forEach(function (c) { if (!by[c].cashKnown) by[c].cash = null; });
    return { version: VERSION, currencies: Object.keys(by).sort(), byCurrency: by, warnings: warnings,
      cash: single && by[single].cash !== null ? by[single].cash : null,
      fees: single ? by[single].fees : null, realizedTotal: single ? by[single].realized : null,
      realized: realized, trades: trades, positions: positions };
  }

  /* Base-currency view. Each other currency needs a rate {from, to: base, value > 0, source, asOfUtc}; a missing or unsourced
   * rate makes the consolidation unavailable rather than guessed. Unknown currency codes ('n/a') cannot be consolidated. */
  function consolidate(led, base, rates) {
    var e = [], used = [], out = { cash: 0, realized: 0, fees: 0 }, cashKnown = true;
    if (typeof base !== 'string' || !base) return { ok: false, errors: ['choose a base currency'] };
    led.currencies.forEach(function (c) {
      var a = led.byCurrency[c], rate = 1;
      if (c === 'n/a') { e.push('fills without a currency code cannot be consolidated'); return; }
      if (c !== base) {
        var r = (rates || []).filter(function (x) { return x && x.from === c && x.to === base; })[0];
        if (!r) { e.push('needs a ' + c + ' to ' + base + ' rate'); return; }
        var vr = C.validateFxRate(r); // the same validation as every other FX path
        if (!vr.ok) { e.push('the ' + c + ' to ' + base + ' rate is invalid: ' + vr.errors.join('; ')); return; }
        rate = r.value; used.push({ from: c, to: base, value: r.value, source: r.source, asOfUtc: r.asOfUtc, verification: vr.verification });
      }
      if (a.cash === null) cashKnown = false; else out.cash += a.cash * rate;
      out.realized += a.realized * rate; out.fees += a.fees * rate;
    });
    if (e.length) return { ok: false, errors: e };
    return { ok: true, base: base, cash: cashKnown ? out.cash : null, realized: out.realized, fees: out.fees, rates: used,
      verification: { userDeclared: used.filter(function (r) { return r.verification === 'user-declared'; }).length, verified: used.filter(function (r) { return r.verification === 'verified'; }).length } };
  }

  // Unrealized P&L marked at supplied prices {instrumentId: {price, asOfUtc, source, currency}}. Missing or wrong-currency marks stay unknown.
  function markToMarket(positions, marks) {
    return positions.map(function (p) {
      var m = marks && marks[p.instrumentId];
      if (!m || !num(m.price)) return Object.assign({}, p, { unrealized: null, mark: null, note: 'no current price' });
      if (m.currency && p.currency && m.currency !== p.currency) return Object.assign({}, p, { unrealized: null, mark: m, note: 'price is in ' + m.currency + ', position in ' + p.currency });
      return Object.assign({}, p, { unrealized: (m.price - p.avgPrice) * p.qty, mark: m });
    });
  }

  /* Reconcile with a statement {cash: {CCY: amount} | number (single currency), positions?: {instrument: qty}}.
   * ok: every item the statement covers matches. fullyVerified: additionally, every ledger balance (cash per currency and positions)
   * was covered; anything not covered is listed in unverified, never reported as matching. */
  function reconcile(led, statement, tol) {
    var res = reconcileItems(led, statement, tol), covered = {};
    var stc = statement && statement.cash !== undefined ? (num(statement.cash) ? (led.currencies.length === 1 ? [led.currencies[0]] : []) : Object.keys(statement.cash || {})) : [];
    stc.forEach(function (c) { covered[c] = true; });
    var unverified = led.currencies.filter(function (c) { return !covered[c]; }).map(function (c) { return 'cash ' + c; });
    if (!res.positionsChecked) unverified.push('positions');
    res.unverified = unverified; res.fullyVerified = res.ok && unverified.length === 0;
    return res;
  }
  function reconcileItems(led, statement, tol) {
    tol = num(tol) ? tol : 0.01;
    var diffs = [];
    if (statement && statement.cash !== undefined) {
      var st = num(statement.cash) ? (led.currencies.length === 1 ? (function () { var o = {}; o[led.currencies[0]] = statement.cash; return o; })() : null) : statement.cash;
      if (!st) diffs.push({ item: 'cash', ledger: null, statement: statement.cash, diff: null, note: 'statement cash must be given per currency' });
      else Object.keys(st).forEach(function (c) {
        var a = led.byCurrency[c], l = a ? a.cash : null;
        if (l === null) diffs.push({ item: 'cash ' + c, ledger: null, statement: st[c], diff: null, note: 'set the starting cash for ' + c });
        else if (Math.abs(st[c] - l) > tol) diffs.push({ item: 'cash ' + c, ledger: l, statement: st[c], diff: l - st[c] });
      });
    }
    if (!statement || !statement.positions) return { ok: diffs.length === 0, differences: diffs, positionsChecked: false };
    var lp = {}; led.positions.forEach(function (p) { lp[p.instrumentId] = (lp[p.instrumentId] || 0) + p.qty; });
    var sp = statement.positions;
    Object.keys(lp).concat(Object.keys(sp)).filter(function (k, i, a) { return a.indexOf(k) === i; }).forEach(function (k) {
      var a = lp[k] || 0, b = sp[k] || 0; if (Math.abs(a - b) > 1e-8) diffs.push({ item: 'position ' + k, ledger: a, statement: b, diff: a - b });
    });
    return { ok: diffs.length === 0, differences: diffs, positionsChecked: true };
  }

  /* Paper orders: every field validated before simulation or settlement. */
  function validateOrder(o) {
    var e = [];
    if (!o || typeof o !== 'object') return { ok: false, errors: ['not an order'] };
    if (typeof o.id !== 'string' || !o.id) e.push('order id required');
    if (typeof o.instrumentId !== 'string' || !o.instrumentId) e.push('instrument required');
    if (o.side !== 'buy' && o.side !== 'sell') e.push('side must be buy or sell');
    if (['market', 'limit', 'stop'].indexOf(o.type) < 0) e.push('type must be market, limit or stop');
    if (!(num(o.qty) && o.qty > 0 && o.qty <= LIMITS.maxQty)) e.push('quantity must be > 0 and at most ' + LIMITS.maxQty);
    if (o.type === 'limit' && !(num(o.limitPrice) && o.limitPrice > 0 && o.limitPrice <= LIMITS.maxPrice)) e.push('limit price must be > 0');
    if (o.type === 'stop' && !(num(o.stopPrice) && o.stopPrice > 0 && o.stopPrice <= LIMITS.maxPrice)) e.push('stop price must be > 0');
    ['feeBps', 'slippageBps'].forEach(function (k) { if (!(num(o[k]) && o[k] >= 0 && o[k] <= LIMITS.maxBps)) e.push(k + ' must be a number from 0 to ' + LIMITS.maxBps); });
    if (typeof o.currency !== 'string' || !/^[A-Za-z0-9/.\-]{1,8}$/.test(o.currency)) e.push('currency code required');
    if (!C.isIsoUtc(o.createdAtUtc)) e.push('created time must be ISO UTC');
    if (o.expiresAtUtc != null && !C.isIsoUtc(o.expiresAtUtc)) e.push('expiry must be ISO UTC');
    return { ok: e.length === 0, errors: e };
  }

  /* Settle working paper orders for one instrument against closed bars. Pure and atomic: returns a NEW state, or the original
   * state with ok=false if any resulting fill conflicts with an existing one (no order changes status in that case). */
  function settleOrders(state, instrumentId, bars) {
    var next = JSON.parse(JSON.stringify(state)), fills = [], filled = 0, expired = 0, rejected = 0;
    next.orders.forEach(function (o) {
      if (o.status !== 'working' || o.instrumentId !== instrumentId) return;
      var r = simulateOrder(o, bars, { feeBps: o.feeBps, slippageBps: o.slippageBps });
      if (r.status === 'filled') { o.status = 'filled'; o.filledAtUtc = r.fill.timeUtc; fills.push(r.fill); filled++; }
      else if (r.status === 'expired') { o.status = 'expired'; expired++; }
      else if (r.status === 'rejected') { o.status = 'rejected'; o.rejectReason = r.errors.join('; '); rejected++; }
    });
    var m = mergeFills(next.fills, fills);
    if (!m.ok) return { ok: false, errors: m.errors, state: state };
    next.fills = m.fills;
    return { ok: true, state: next, filled: filled, expired: expired, rejected: rejected, duplicates: m.duplicatesSkipped };
  }

  /* Paper order simulation against CLOSED bars after the order time. Market: next bar open. Limit buy: low <= limit, fills at
   * min(open, limit) (sell: high >= limit at max(open, limit)). Stop buy: high >= stop at max(open, stop) (sell mirrored).
   * Adverse slippage in bps applies to market and stop fills. Returns a fill or null (still working / expired). */
  function simulateOrder(order, bars, opts) {
    opts = opts || {};
    var vo = validateOrder(Object.assign({ feeBps: 0, slippageBps: 0, currency: 'n/a' }, order));
    if (!vo.ok) return { status: 'rejected', fill: null, errors: vo.errors };
    var slip = (num(opts.slippageBps) ? opts.slippageBps : 0) / 1e4, feeRate = (num(opts.feeBps) ? opts.feeBps : 0) / 1e4;
    var after = bars.filter(function (b) { return b.status === 'closed' && Date.parse(b.openTimeUtc) >= Date.parse(order.createdAtUtc); }), skipped = 0;
    for (var i = 0; i < after.length; i++) {
      var b = after[i], px = null, buy = order.side === 'buy';
      if (b.complete === false) { skipped++; continue; } // an incomplete candle never produces a fill
      if (order.expiresAtUtc && Date.parse(b.openTimeUtc) > Date.parse(order.expiresAtUtc)) return { status: 'expired', fill: null };
      if (order.type === 'market') px = b.open * (buy ? 1 + slip : 1 - slip);
      else if (order.type === 'limit') { if (buy && b.low <= order.limitPrice) px = Math.min(b.open, order.limitPrice); if (!buy && b.high >= order.limitPrice) px = Math.max(b.open, order.limitPrice); }
      else if (order.type === 'stop') { if (buy && b.high >= order.stopPrice) px = Math.max(b.open, order.stopPrice) * (1 + slip); if (!buy && b.low <= order.stopPrice) px = Math.min(b.open, order.stopPrice) * (1 - slip); }
      if (px !== null) return { status: 'filled', skippedIncomplete: skipped, fill: { id: 'paper_' + order.id, orderId: order.id, instrumentId: order.instrumentId, side: order.side, qty: order.qty, price: px, fee: px * order.qty * feeRate, currency: order.currency || 'n/a', timeUtc: b.openTimeUtc, source: 'paper',
        note: order.type + ' order filled on bar ' + b.openTimeUtc + (skipped ? ' (' + skipped + ' incomplete candle(s) skipped)' : ''),
        barQuality: { openTimeUtc: b.openTimeUtc, timeframe: b.timeframe, status: b.status, complete: b.complete !== false, versionId: b.versionId || 'v1', skippedIncomplete: skipped } } };
    }
    return { status: 'working', fill: null, skippedIncomplete: skipped };
  }

  /* Deterministic autopsy of a closed round trip.
   * Contemporaneous evidence uses only bars closed at entry (and at exit). Anything after entry is labelled hindsight and never used
   * to grade the entry decision. Events are listed by time; no causal claim is made. */
  function autopsy(trade, fills, bars, plan, events, opts) {
    var mode = (opts && opts.mode) || 'strict';
    var byId = {}; fills.forEach(function (f) { byId[f.id] = f; });
    var entryMs = Date.parse(trade.entryTimeUtc), exitMs = trade.exitTimeUtc ? Date.parse(trade.exitTimeUtc) : null;
    // Quantities and prices come from this trade's own allocations: a reversing fill counts only the part that belongs to this trade.
    var allocs = trade.allocations || trade.fills.map(function (id) { var f = byId[id]; return f ? { fillId: id, role: (f.side === 'buy') === (trade.side === 'long') ? 'entry' : 'exit', qty: f.qty, price: f.price, fee: f.fee } : null; }).filter(Boolean);
    var entryFills = allocs.filter(function (a) { return a.role === 'entry'; }), exitFills = allocs.filter(function (a) { return a.role === 'exit'; });
    var vwap = function (list) { var q = list.reduce(function (s, f) { return s + f.qty; }, 0); return q ? list.reduce(function (s, f) { return s + f.qty * f.price; }, 0) / q : null; };
    var avgEntry = vwap(entryFills), avgExit = vwap(exitFills), qty = entryFills.reduce(function (s, f) { return s + f.qty; }, 0), exitQty = exitFills.reduce(function (s, f) { return s + f.qty; }, 0);
    var at = function (ms) { var closed = B.closedAsOf(bars, ms, { mode: mode }); if (closed.length < 30) return { available: false, reason: closed.length === 0 && bars.length ? (mode === 'strict' ? 'no bar with a known availability time before this moment (strict mode)' : 'no closed bars before this moment') : 'fewer than 30 closed bars before this time' }; var r = R.evaluate(closed); return { available: true, mode: mode, assumedBars: closed.filter(function (b) { return b.availabilityAssumed; }).length, barCloseUtc: closed[closed.length - 1].closeTimeUtc, regime: r.regime, score: r.score, groups: r.groups, conflicts: r.conflicts, gaps: r.gaps }; };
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
      holdingHours: exitMs ? (exitMs - entryMs) / 36e5 : null, qty: qty, exitQty: exitQty, avgEntry: avgEntry, avgExit: avgExit, allocations: allocs, realized: trade.realized, fees: trade.fees, net: trade.net,
      evidenceAtEntry: bars.length ? at(entryMs) : { available: false, reason: 'no bars' }, evidenceAtExit: exitMs && bars.length ? at(exitMs) : null,
      checks: checks, timeline: timeline, missingContext: missing,
      disclaimer: 'Evidence at entry uses only bars closed before entry. Later items are hindsight and are listed, not blamed: correlation is not cause.' };
  }

  return { VERSION: VERSION, LIMITS: LIMITS, validateFill: validateFill, fillKey: fillKey, mergeFills: mergeFills, parseFillsCsv: parseFillsCsv, ledger: ledger,
    consolidate: consolidate, markToMarket: markToMarket, reconcile: reconcile, validateOrder: validateOrder, settleOrders: settleOrders, simulateOrder: simulateOrder, autopsy: autopsy };
});
