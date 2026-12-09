// preseason.js - preseason games (everyone plays), performance grades, XP,
// development traits and player upgrades.
var Pre = (function () {
  function S() { return G.S; }
  var GAMES = 3;
  // ---------- development traits ----------
  // N = Normal, S = Star, SS = Superstar, XF = X-Factor. Upgrades cost less XP
  // the better the trait. Nobody can be upgraded past his potential.
  var DEV = { N: { n: 'NORMAL', m: 1.5, br: 0.08, up: 2 }, S: { n: 'STAR', m: 1.1, br: 0.18, up: 3 }, SS: { n: 'SUPERSTAR', m: 0.8, br: 0.32, up: 4 }, XF: { n: 'X-FACTOR', m: 0.6, br: 0.48, up: 5 } };
  function hash(id) { var x = (id * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x % 10000) / 10000; }
  function dev(p) {
    if (p.dev) return p.dev;
    var h = hash(p.id || 1);
    if (p.xf) return (p.dev = 'XF');
    var sc = h * 0.62 + (p.pot - p.ovr) * 0.022 + (p.ovr - 72) * 0.016 + (p.age <= 24 ? 0.06 : p.age >= 31 ? -0.12 : 0);
    p.dev = sc >= 0.7 ? 'SS' : sc >= 0.5 ? 'S' : 'N';
    return p.dev;
  }
  function devName(p) { return DEV[dev(p)].n; }
  // XP needed for the next +1 OVR (0 = maxed out at his potential)
  function cost(p) {
    var gap = p.pot - p.ovr; if (gap <= 0) return 0;
    var base = 75 + Math.max(0, p.ovr - 60) * 7;
    var near = 1 + Math.max(0, 4 - gap) * 0.25; // the last few points before his ceiling are the hardest
    return Math.round(base * DEV[dev(p)].m * near / 5) * 5;
  }
  // OVR one level up gives (better dev trait = bigger jumps), never past potential
  function gain(p) { return Math.max(0, Math.min(p.pot - p.ovr, DEV[dev(p)].up)); }
  function ready(p) { var c = cost(p); return c > 0 && (p.xp || 0) >= c; }
  function upgrade(pid) {
    var p = L.player(pid); if (!p) return 'No player.';
    var c = cost(p); if (!c) return p.n + ' is already at his potential.';
    if ((p.xp || 0) < c) return 'Needs ' + (c - (p.xp || 0)) + ' more XP.';
    p.xp -= c; p.ovr += gain(p) || 1; p.ups = (p.ups || 0) + 1; L.dirty();
    return null;
  }

  // ---------- schedule ----------
  function ensure() {
    var s = S(); if (s.phase !== 'pre') return null;
    if (s.pre && s.pre.y === s.season) return s.pre;
    var me = L.team(s.user), opts = U.shuffle(L.teamIds().filter(function (id) { var t = L.team(id); return id !== s.user && !(t.conf === me.conf && t.div === me.div); }));
    s.pre = { y: s.season, g: opts.slice(0, GAMES).map(function (o, i) { return { o: o, h: i % 2 === 0, r: null }; }) };
    return s.pre;
  }
  function nextGame() { var pr = ensure(); if (!pr) return null; for (var i = 0; i < pr.g.length; i++) if (!pr.g[i].r) return i; return null; }

  // ---------- the game ----------
  // Q1 starters, Q2 second string, second half third string (everyone gets snaps)
  var UNIT = [0, 1, 2, 2], UNAME = ['STARTERS', '2ND STRING', '3RD STRING', '3RD STRING'];
  function unit(tid, k) {
    var bp = L.byPos(tid), st = {}, used = {};
    function take(pos, n) {
      var list = (bp[pos] || []).filter(function (p) { return !(p.inj > 0); }), start = k * n;
      if (start >= list.length) start = Math.max(0, list.length - n);
      var out = list.slice(start, start + n);
      for (var i = 0; out.length < n && i < list.length; i++) if (out.indexOf(list[i]) < 0) out.push(list[i]);
      return out;
    }
    Object.keys(L.STARTERS).forEach(function (pos) {
      var n = L.STARTERS[pos], got = take(pos, n).map(function (p) { used[p.id] = 1; return { p: p, r: p.ovr }; });
      while (got.length < n) got.push({ p: null, r: 40 });
      st[pos] = got;
    });
    function pl(pos) { return st[pos].map(function (x) { return x.p; }).filter(Boolean); }
    var rbs = take('RB', 2).concat(take('FB', 1)), wrs = pl('WR'), tes = take('TE', 2);
    return { st: st, qb: st.QB[0].p, rbs: rbs, wrs: wrs.length ? wrs : tes, tes: tes, k: st.K[0].p, p: st.P[0].p,
      def: { EDGE: pl('EDGE'), DT: pl('DT'), LB: pl('LB'), CB: pl('CB'), S: pl('S') } };
  }
  function members(u) {
    var out = [];
    Object.keys(u.st).forEach(function (pos) { u.st[pos].forEach(function (x) { if (x.p && out.indexOf(x.p) < 0) out.push(x.p); }); });
    u.rbs.concat(u.wrs, u.tes).forEach(function (p) { if (p && out.indexOf(p) < 0) out.push(p); });
    return out;
  }
  function play(i) {
    var s = S(), pr = ensure(); if (!pr) return null;
    var gm = pr.g[i]; if (!gm || gm.r) return null;
    var hid = gm.h ? s.user : gm.o, aid = gm.h ? gm.o : s.user;
    var box = {}, q = { h: [0, 0, 0, 0], a: [0, 0, 0, 0] }, ctx = {};
    function L2(p) { return box[p.id] || (box[p.id] = { id: p.id, t: p.t }); }
    for (var qi = 0; qi < 4; qi++) {
      var uH = unit(hid, UNIT[qi]), uA = unit(aid, UNIT[qi]), RH = L.ratingsFrom(uH.st), RA = L.ratingsFrom(uA.st);
      var dH = [], dA = [], nd = U.ri(2, 3);
      for (var d = 0; d < nd; d++) {
        var x = Sim.driveOut(RA.off, RH.def, uA.k ? uA.k.ovr : 55, -1.6); dA.push(x); q.a[qi] += x === 'TD' ? (U.rnd() < 0.95 ? 7 : 6) : x === 'FG' ? 3 : 0;
        var y = Sim.driveOut(RH.off, RA.def, uH.k ? uH.k.ovr : 55, 1.6); dH.push(y); q.h[qi] += y === 'TD' ? (U.rnd() < 0.95 ? 7 : 6) : y === 'FG' ? 3 : 0;
      }
      var tH = Sim.giveStats(box, uH, uA, dH), tA = Sim.giveStats(box, uA, uH, dA);
      // snaps + line / defense context for the quarter
      [[uH, tH, q.a[qi], dH], [uA, tA, q.h[qi], dA]].forEach(function (z) {
        members(z[0]).forEach(function (p) {
          var l = L2(p); l.q = (l.q || 0) + 1;
          if (p.pos === 'OT' || p.pos === 'G' || p.pos === 'C') { l.skA = (l.skA || 0) + z[1].sk; l.uy = (l.uy || 0) + z[1].py + z[1].ry; }
          if (L.DEF.indexOf(p.pos) >= 0) l.pa = (l.pa || 0) + z[2];
          if (p.pos === 'K') { var f = z[3].filter(function (v) { return v === 'FG'; }).length, m = z[3].filter(function (v) { return v === 'MFG'; }).length; l.fgm = (l.fgm || 0) + f; l.fga = (l.fga || 0) + f + m; l.xpm = (l.xpm || 0) + z[3].filter(function (v) { return v === 'TD'; }).length; }
          if (p.pos === 'P') l.punts = (l.punts || 0) + z[3].filter(function (v) { return v === 'PUNT'; }).length;
        });
      });
      ctx[qi] = { h: UNAME[qi], a: UNAME[qi] };
    }
    var hs = q.h[0] + q.h[1] + q.h[2] + q.h[3], as = q.a[0] + q.a[1] + q.a[2] + q.a[3];
    if (hs === as) { if (U.rnd() < 0.5) { q.h[3] += 3; hs += 3; } else { q.a[3] += 3; as += 3; } }
    var mine = gm.h ? 'h' : 'a', won = (mine === 'h' ? hs > as : as > hs);
    // grades, XP and breakouts for your players
    var res = [];
    Object.keys(box).forEach(function (id) {
      var l = box[id]; if (l.t !== s.user || !l.q) return;
      var p = L.player(+id); if (!p) return;
      var gr = grade(p, l), xp = xpFor(gr) + (won ? 6 : 0), brk = false;
      p.xp = (p.xp || 0) + xp;
      if (gr >= 90 && p.ovr < p.pot && U.rnd() < DEV[dev(p)].br) { p.ovr = Math.min(p.pot, p.ovr + 2); p.ups = (p.ups || 0) + 1; brk = true; }
      res.push({ id: p.id, g: gr, xp: xp, b: brk ? 1 : 0, q: l.q, ln: statText(p, l) });
    });
    res.sort(function (a, b) { return b.g - a.g; });
    gm.r = { hs: hs, as: as, q: q, won: won, res: res };
    L.dirty();
    var me = s.user, opp = gm.o, ms = mine === 'h' ? hs : as, os = mine === 'h' ? as : hs;
    L.news('Preseason: ' + L.shortName(me) + ' ' + ms + ', ' + L.shortName(opp) + ' ' + os + '.' + (res.some(function (r) { return r.b; }) ? ' Breakout: ' + res.filter(function (r) { return r.b; }).map(function (r) { return L.player(r.id).n; }).join(', ') + '.' : ''), 'you');
    return gm.r;
  }
  // 0-100 grade from what he did, per quarter he played
  function grade(p, l) {
    var g = function (k) { return l[k] || 0; }, sc = 0, pos = p.pos;
    if (pos === 'QB') sc = g('py') / 14 + g('ptd') * 4 - g('int') * 4.5 + (g('att') ? (g('cmp') / g('att') - 0.62) * 14 : 0) + g('ry') / 10 + g('rtd') * 4;
    else if (pos === 'RB' || pos === 'FB') sc = g('ry') / 8 + g('rtd') * 4.5 + g('rcy') / 10 + g('rec') * 0.6 - g('fum') * 5 + (g('car') >= 3 && g('ry') / g('car') >= 5 ? 1.5 : 0);
    else if (pos === 'WR' || pos === 'TE') sc = g('rec') * 1.2 + g('rcy') / 9 + g('rctd') * 4.5 - Math.max(0, g('tgt') - g('rec') - 2) * 0.5;
    else if (pos === 'OT' || pos === 'G' || pos === 'C') sc = g('q') * 3.2 - g('skA') * 1.6 + g('uy') / 45;
    else if (pos === 'K') sc = g('fgm') * 3 - (g('fga') - g('fgm')) * 3 + g('xpm') * 0.8 + 2;
    else if (pos === 'P') sc = 2 + g('punts') * 0.5;
    else sc = g('tkl') * 1.1 + g('sk') * 3.5 + g('dint') * 5 + g('ff') * 3.5 + g('q') * 2.2 - g('pa') * 0.22;
    var per = sc / Math.max(1, l.q), raw = 52 + (per - 2.6) * 7 + U.gauss() * 4;
    // every position is graded on its own curve so a lineman can grade as well as a QB
    var grp = (pos === 'OT' || pos === 'G' || pos === 'C') ? 'OL' : L.DEF.indexOf(pos) >= 0 ? 'DEF' : pos, cv = CURVE[grp] || [50, 1];
    return Math.round(U.clamp(66 + (raw - cv[0]) * cv[1], 25, 99));
  }
  var CURVE = { DEF: [59, 0.95], QB: [46, 0.55], TE: [44, 1.25], RB: [50, 0.95], FB: [38, 1.5], OL: [32, 1.2], WR: [49, 1.0], K: [43, 1.3], P: [42, 2] };
  function letter(gr) { return gr >= 90 ? 'A+' : gr >= 82 ? 'A' : gr >= 74 ? 'B' : gr >= 64 ? 'C' : gr >= 52 ? 'D' : 'F'; }
  function xpFor(gr) { return Math.max(6, Math.round((gr - 30) * 1.1)); }
  function statText(p, l) {
    var g = function (k) { return l[k] || 0; }, pos = p.pos, out = [];
    if (pos === 'QB') { out.push(g('cmp') + '/' + g('att') + ', ' + g('py') + ' yds'); if (g('ptd')) out.push(g('ptd') + ' TD'); if (g('int')) out.push(g('int') + ' INT'); }
    else if (pos === 'OT' || pos === 'G' || pos === 'C') out.push('line gave up ' + g('skA') + ' sack' + (g('skA') === 1 ? '' : 's') + ', ' + g('uy') + ' yds of offense');
    else if (pos === 'K') out.push(g('fgm') + '/' + g('fga') + ' FG');
    else if (pos === 'P') out.push(g('punts') + ' punts');
    else if (L.DEF.indexOf(pos) >= 0) { out.push(g('tkl') + ' tkl'); if (g('sk')) out.push(g('sk') + ' sk'); if (g('dint')) out.push(g('dint') + ' INT'); if (g('ff')) out.push(g('ff') + ' FF'); }
    else { if (g('car')) out.push(g('car') + '-' + g('ry') + ' rush'); if (g('rec') || g('tgt')) out.push(g('rec') + '-' + g('rcy') + ' rec'); var td = g('rtd') + g('rctd'); if (td) out.push(td + ' TD'); if (g('fum')) out.push(g('fum') + ' FUM'); if (!out.length) out.push('no touches'); }
    return out.join(', ');
  }
  // ---------- regular season + playoff XP: 1 fantasy point = 1 XP ----------
  // PPR offense, IDP defense, kicker points. Linemen (who have no stat line) get
  // points from the offense they blocked for: 1 per 30 yards, -1 per sack allowed.
  var OL = { OT: 1, G: 1, C: 1 };
  function points(p, l, tm) {
    var g = function (k) { return (l && l[k]) || 0; }, pos = p.pos;
    if (OL[pos]) return tm ? Math.max(0, ((tm.py || 0) + (tm.ry || 0)) / 30 - (tm.sk || 0)) : 0;
    if (pos === 'K') return g('fgm') * 3 + g('xpm') - (g('fga') - g('fgm'));
    if (pos === 'P') return g('punts');
    var pts = g('py') * 0.04 + g('ptd') * 4 - g('int') * 2 + g('ry') * 0.1 + g('rtd') * 6 + g('rec') + g('rcy') * 0.1 + g('rctd') * 6 - g('fum') * 2;
    pts += g('tkl') + g('sk') * 4 + g('dint') * 6 + g('ff') * 3;
    return pts;
  }
  // called once when one of your games is recorded; stores g.xp = {pid: xp}
  function gameXP(g, started) {
    // every team you control earns XP (not just the one on screen)
    if (g.xp || !(L.isUser(g.h) || L.isUser(g.a))) return null;
    var out = {};
    [['h', g.h], ['a', g.a]].forEach(function (sd) {
      var tid = sd[1]; if (!L.isUser(tid)) return;
      var tm = g.tm && g.tm[sd[0]], ids = {};
      Object.keys(g.box || {}).forEach(function (id) { if (g.box[id].t === tid) ids[id] = 1; });
      L.roster(tid).forEach(function (p) { if (OL[p.pos] && started[p.id]) ids[p.id] = 1; });
      Object.keys(ids).forEach(function (id) {
        var p = L.player(+id); if (!p || p.t !== tid) return;
        var xp = Math.max(0, Math.round(points(p, g.box[id], tm))); if (!xp) return;
        p.xp = (p.xp || 0) + xp; out[id] = xp;
      });
    });
    g.xp = out;
    return out;
  }
  return { DEV: DEV, dev: dev, devName: devName, cost: cost, gain: gain, ready: ready, upgrade: upgrade, ensure: ensure, nextGame: nextGame, play: play, letter: letter, UNAME: UNAME, GAMES: GAMES, points: points, gameXP: gameXP };
})();
