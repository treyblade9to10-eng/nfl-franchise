// trade.js - trade rules (hard cap + roster limits), CPU trade brain, offers
var Trade = (function () {
  function S() { return G.S; }
  function salOf(ids) { return U.sum(ids.map(L.player), function (p) { return p.sal[0] || 0; }); }
  function pk(id) { return S().picks.filter(function (p) { return p.id === id; })[0]; }

  // tr = {a, b, ap:[pids a gives], bp:[pids b gives], apk:[pick ids a gives], bpk:[]}
  function validate(tr) {
    var errs = [];
    [['a', 'ap', 'bp'], ['b', 'bp', 'ap']].forEach(function (x) {
      var tid = tr[x[0]], out = tr[x[1]], inc = tr[x[2]];
      var n = L.roster(tid).length - out.length + inc.length, mx = L.rosterMax();
      if (n > mx && inc.length > out.length) errs.push(L.shortName(tid) + ' would have ' + n + ' players (max ' + mx + ').');
      var so = salOf(out), si = salOf(inc), space = L.capSpace(tid);
      if (si > so && space - (si - so) < 0) errs.push(L.shortName(tid) + ' do not have the cap space: taking on ' + U.money(si - so) + ' more with ' + U.money(Math.max(0, space)) + ' of room.');
    });
    if (!tr.ap.length && !tr.bp.length && !tr.apk.length && !tr.bpk.length) errs.push('Add something to the trade.');
    if (!Sim.tradeOpen()) errs.push(S().phase === 'regular' ? 'The trade deadline has passed.' : 'Trades are closed right now.');
    return errs;
  }
  function need(tid, pos, delta) { // how much a team wants a position right now
    var bp = L.byPos(tid), list = bp[pos] || [], st = L.STARTERS[pos] || 0;
    var cnt = list.length + (delta || 0);
    return cnt < st ? 1.15 : cnt < (L.NEED[pos] || 0) ? 1.0 : 0.85;
  }
  // how the CPU team (tr.b) feels about it
  function evaluate(tr) {
    var b = tr.b;
    if (L.isUser(b) && L.isUser(tr.a)) return { vin: 0, vout: 0, pct: 100, ok: true, mine: true }; // both teams are yours
    var vin = U.sum(tr.ap.map(L.player), function (p) { return L.playerValue(p, b) * need(b, p.pos); }) + U.sum(tr.apk.map(pk), function (p) { return L.pickValue(p, b); });
    var vout = U.sum(tr.bp.map(L.player), function (p) { return L.playerValue(p, b) * need(b, p.pos, -1); }) + U.sum(tr.bpk.map(pk), function (p) { return L.pickValue(p, b); });
    // they hate giving up their starting QB
    tr.bp.forEach(function (id) { var p = L.player(id), qb = L.byPos(b).QB[0]; if (qb && qb.id === id && L.team(b).strat === 'contend') vout *= 1.2; });
    var extra = L.roster(b).length - tr.bp.length + tr.ap.length - L.rosterMax();
    if (extra > 0) vin -= extra * 1.5;
    var margin = 1 + Math.abs(vout) * 0.05;
    var scale = Math.max(10, (Math.abs(vin) + Math.abs(vout)) / 2);
    var pct = Math.round(U.clamp(80 + 100 * (vin - vout - margin) / scale, 0, 100));
    return { vin: vin, vout: vout, pct: pct, ok: pct >= 80 };
  }
  function execute(tr) {
    var s = S();
    tr.ap.forEach(function (id) { var p = L.player(id); L.mv(p, tr.b); p.traded = s.season; });
    tr.bp.forEach(function (id) { var p = L.player(id); L.mv(p, tr.a); p.traded = s.season; });
    tr.apk.forEach(function (id) { pk(id).h = tr.b; });
    tr.bpk.forEach(function (id) { pk(id).h = tr.a; });
    [tr.a, tr.b].forEach(function (tid) { var t = L.team(tid); if (t.depth) Object.keys(t.depth).forEach(function (k) { t.depth[k] = t.depth[k].filter(function (x) { var p = L.player(x); return p && p.t === tid; }); }); });
    // commissioner deals: a new arrival goes where his overall says, not behind an old custom depth chart
    if (s.comm) tr.ap.concat(tr.bp).forEach(function (id) { var p = L.player(id), t = L.team(p.t); if (t.depth) delete t.depth[p.pos]; });
    var desc = describe(tr), ent = { season: s.season, d: s.weekLabel, txt: desc, a: tr.a, b: tr.b };
    if (s.comm) { ent.id = s.nextTr = (s.nextTr || 0) + 1; ent.tr = { a: tr.a, b: tr.b, ap: tr.ap.slice(), bp: tr.bp.slice(), apk: tr.apk.slice(), bpk: tr.bpk.slice() }; if (tr.by) ent.by = tr.by; }
    s.tradeLog.unshift(ent);
    if (s.tradeLog.length > 120) s.tradeLog.length = 120;
    L.news('TRADE: ' + desc, (L.isUser(tr.a) || L.isUser(tr.b)) ? 'you' : 'trade');
  }
  // commissioner: undo a trade if everyone and every pick is still where the deal sent them
  function canVeto(e) {
    var t = e && e.tr; if (!t || e.veto) return false;
    return t.ap.every(function (id) { var p = L.player(id); return p && p.t === t.b; }) && t.bp.every(function (id) { var p = L.player(id); return p && p.t === t.a; }) &&
      t.apk.every(function (id) { var k = pk(id); return k && k.h === t.b; }) && t.bpk.every(function (id) { var k = pk(id); return k && k.h === t.a; });
  }
  function veto(e) {
    if (!canVeto(e)) return false;
    var t = e.tr;
    t.ap.forEach(function (id) { L.mv(L.player(id), t.a); }); t.bp.forEach(function (id) { L.mv(L.player(id), t.b); });
    t.apk.forEach(function (id) { pk(id).h = t.a; }); t.bpk.forEach(function (id) { pk(id).h = t.b; });
    e.veto = 1; L.news('VETOED: the commissioner cancels the ' + L.shortName(t.a) + ' and ' + L.shortName(t.b) + ' trade.', 'big');
    return true;
  }
  function describe(tr) {
    function side(pl, pks) { return pl.map(function (id) { var p = L.player(id); return p.pos + ' ' + p.n; }).concat(pks.map(function (id) { return L.pickLabel(pk(id)); })).join(', ') || 'nothing'; }
    return L.shortName(tr.a) + ' get ' + side(tr.bp, tr.bpk) + '. ' + L.shortName(tr.b) + ' get ' + side(tr.ap, tr.apk) + '.';
  }

  // CPU team "b" builds a package for what "a" is giving
  function buildOffer(a, b, ap, apk) {
    var tr = { a: a, b: b, ap: ap.slice(), bp: [], apk: apk.slice(), bpk: [] };
    var target = evaluate(tr).vin;
    if (target <= 1.5) return null;
    var t = L.team(b), bp = L.byPos(b), core = {};
    if (bp.QB[0]) core[bp.QB[0].id] = 1;
    L.roster(b).sort(function (x, y) { return y.ovr - x.ovr; }).slice(0, t.strat === 'contend' ? 4 : 0).forEach(function (p) { core[p.id] = 1; });
    var incPos = ap.map(function (id) { return L.player(id).pos; });
    var assets = L.roster(b).filter(function (p) { return !core[p.id] && p.ovr >= 60; }).map(function (p) { return { k: 'p', id: p.id, v: L.playerValue(p, b) * need(b, p.pos, -1), sal: p.sal[0] || 0, pos: p.pos }; })
      .concat(L.picksOf(b).map(function (p) { return { k: 'k', id: p.id, v: L.pickValue(p, b), sal: 0 }; }))
      .filter(function (x) { return x.v > 0.4; });
    // prefer giving back a player at the same spot (swap), then the best fits
    var cap = (target - 1.2) / 1.06, got = 0, spaceA = L.capSpace(a) + salOf(ap), spaceB = L.capSpace(b) - salOf(ap), gotSal = 0;
    assets.sort(function (x, y) { return (incPos.indexOf(y.pos) >= 0) - (incPos.indexOf(x.pos) >= 0) || y.v - x.v; });
    // need to send salary back if B is tight
    for (var i = 0; i < assets.length && spaceB + gotSal < 0; i++) {
      var x = assets[i]; if (x.k !== 'p' || x.v > cap || x.sal > spaceA - gotSal) continue;
      tr.bp.push(x.id); got += x.v; gotSal += x.sal; x.used = 1;
    }
    var rest = assets.filter(function (x) { return !x.used; }).sort(function (x, y) { return y.v - x.v; });
    for (i = 0; i < rest.length && got < cap * 0.82; i++) {
      x = rest[i]; if (got + x.v > cap) continue;
      if (x.k === 'p' && x.sal > spaceA - gotSal) continue;
      if (x.k === 'p') { tr.bp.push(x.id); gotSal += x.sal; } else tr.bpk.push(x.id);
      got += x.v;
      if (tr.bp.length + tr.bpk.length >= 4) break;
    }
    if (!tr.bp.length && !tr.bpk.length) return null;
    if (validate(tr).length || !evaluate(tr).ok) return null;
    return tr;
  }
  function offersFor(ap, apk) {
    var s = S(), out = [];
    L.teamIds().forEach(function (b) {
      if (L.isUser(b)) return;
      var tr = buildOffer(s.user, b, ap, apk);
      if (tr) { tr.myV = U.sum(tr.bp.map(L.player), function (p) { return L.playerValue(p, s.user); }) + U.sum(tr.bpk.map(pk), function (p) { return L.pickValue(p, s.user); }); out.push(tr); }
    });
    return out.sort(function (x, y) { return y.myV - x.myV; }).slice(0, 6);
  }
  // CPU asks for more from you until it works
  function whatTheyWant(tr) {
    var g = 0, a = tr.a;
    while (!evaluate(tr).ok && g++ < 6) {
      var ev = evaluate(tr), gap = ev.vout - ev.vin + 2 + Math.abs(ev.vout) * 0.05;
      var cands = L.roster(a).filter(function (p) { return tr.ap.indexOf(p.id) < 0; }).map(function (p) { return { k: 'p', id: p.id, v: L.playerValue(p, tr.b) * need(tr.b, p.pos) }; })
        .concat(L.picksOf(a).filter(function (p) { return tr.apk.indexOf(p.id) < 0; }).map(function (p) { return { k: 'k', id: p.id, v: L.pickValue(p, tr.b) }; }))
        .filter(function (x) { return x.v > 0.5; }).sort(function (x, y) { return x.v - y.v; });
      if (!cands.length) return false;
      var one = cands.filter(function (x) { return x.v >= gap; })[0] || cands[cands.length - 1];
      var test = JSON.parse(JSON.stringify(tr));
      if (one.k === 'p') test.ap.push(one.id); else test.apk.push(one.id);
      if (validate(test).some(function (e) { return /cap space|players \(max/.test(e); })) {
        var pks = cands.filter(function (x) { return x.k === 'k'; });
        if (!pks.length) return false;
        one = pks.filter(function (x) { return x.v >= gap; })[0] || pks[pks.length - 1];
        test = JSON.parse(JSON.stringify(tr)); test.apk.push(one.id);
      }
      tr.ap = test.ap; tr.apk = test.apk;
    }
    return evaluate(tr).ok;
  }

  // ---------- CPU-to-CPU trades ----------
  // Rebuilding teams sell their older players. Contenders buy, and also fill
  // holes in their starting lineup. Runs every week before the deadline and a
  // few times in the offseason (draft, free agency, preseason).
  function cpuOff() { var s = S(); return s.comm && s.rules && !s.rules.cpuTrades; }
  function cpuWeekly() { var n = 0; if (cpuOff()) return 0; for (var k = 0; k < 6; k++) if (U.rnd() < 0.5 && cpuTry()) n++; return n; }
  function cpuOffseason(times) { var n = 0; if (cpuOff()) return 0; for (var k = 0; k < (times || 4); k++) if (cpuTry() && ++n >= 4) break; return n; }
  function cpuIds() { var s = S(); return L.teamIds().filter(function (id) { return !L.isUser(id); }); }
  function sellable(p) { return p.pos !== 'K' && p.pos !== 'P' && p.pos !== 'LS' && p.traded !== S().season && !(p.inj > 4); }
  function cpuTry() { return U.rnd() < 0.65 ? cpuSell() : cpuFill(); }
  // a rebuilding team shops a veteran to contenders
  function cpuSell() {
    var ids = cpuIds(), sellers = ids.filter(function (id) { return L.team(id).strat === 'rebuild'; }), buyers = ids.filter(function (id) { return L.team(id).strat === 'contend'; });
    if (!sellers.length || !buyers.length) return false;
    var sel = U.pick(sellers), vets = L.roster(sel).filter(function (p) { return sellable(p) && p.age >= 27 && p.ovr >= 72; });
    if (!vets.length) return false;
    // the older he is, the more they want him gone
    vets.sort(function (a, b) { return (b.age * 2 + b.ovr * 0.3 + U.rnd() * 6) - (a.age * 2 + a.ovr * 0.3 + U.rnd() * 6); });
    return shop(sel, vets[0], U.shuffle(buyers.slice()).slice(0, 7));
  }
  // a contender with a weak starter goes looking for an upgrade on any team
  function cpuFill() {
    var ids = cpuIds(), buyers = ids.filter(function (id) { return L.team(id).strat === 'contend'; });
    if (!buyers.length) return false;
    var buy = U.pick(buyers), bp = L.byPos(buy), holes = [];
    Object.keys(L.STARTERS).forEach(function (pos) {
      if (pos === 'K' || pos === 'P') return;
      var list = bp[pos] || [], worst = list[L.STARTERS[pos] - 1];
      var score = worst ? 80 - worst.ovr + Math.max(0, worst.age - 31) * 2 : 30;
      if (score > 4) holes.push({ pos: pos, bar: worst ? worst.ovr + 3 : 65, s: score });
    });
    if (!holes.length) return false;
    holes.sort(function (a, b) { return b.s - a.s; });
    var h = holes[U.ri(0, Math.min(2, holes.length - 1))], cands = [];
    ids.forEach(function (id) { if (id === buy) return; var t = L.team(id), mine = (L.byPos(id)[h.pos] || []);
      mine.forEach(function (p, i) { if (!sellable(p) || p.ovr < h.bar) return; // rebuilders sell anyone; contenders only spare backups
        if (t.strat === 'contend' && i < L.STARTERS[h.pos]) return; cands.push(p); }); });
    if (!cands.length) return false;
    var tgt = U.pick(cands.sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 4));
    return shop(tgt.t, tgt, [buy]);
  }
  function shop(sel, v, buyers) {
    for (var i = 0; i < buyers.length; i++) {
      var tr = buildOffer(sel, buyers[i], [v.id], []);
      if (!tr) continue;
      // the seller has to like it too: the buyer adds more until it does
      var rev = { a: tr.b, b: tr.a, ap: tr.bp.slice(), bp: tr.ap.slice(), apk: tr.bpk.slice(), bpk: tr.apk.slice() };
      if (!evaluate(rev).ok && !whatTheyWant(rev)) continue;
      var fin = { a: sel, b: buyers[i], ap: rev.bp, bp: rev.ap, apk: rev.bpk, bpk: rev.apk };
      if (validate(fin).length || evaluate(fin).pct < 55) continue;
      execute(fin); return true;
    }
    return false;
  }
  function incomingOffer() {
    var s = S(); if (!Sim.tradeOpen()) return null;
    var mine = L.roster(s.user).filter(function (p) { return p.ovr >= 76 && p.pos !== 'K' && p.pos !== 'P'; });
    if (!mine.length) return null;
    var p = U.pick(mine), offs = offersFor([p.id], []);
    return offs[0] || null;
  }
  return { canVeto: canVeto, veto: veto, validate: validate, evaluate: evaluate, execute: execute, describe: describe, offersFor: offersFor, whatTheyWant: whatTheyWant, cpuWeekly: cpuWeekly, cpuOffseason: cpuOffseason, incomingOffer: incomingOffer, pk: pk, salOf: salOf, buildOffer: buildOffer };
})();
