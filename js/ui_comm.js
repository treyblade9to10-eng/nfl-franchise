// ui_comm.js - COMMISSIONER mode: no team of your own. Every game is on your schedule
// (play, watch, sim or type the score), any trade between any two teams, player moves,
// suspensions, vetoes and league rules. s.user is only the team being looked at.
(function () {
  var A = UI.A, V = UI.V;
  function S() { return G.S; }
  function sorted() { return L.teamIds().sort(function (a, b) { return L.teamName(a).localeCompare(L.teamName(b)); }); }
  function opts(sel, skip, short) { return sorted().filter(function (id) { return id !== skip; }).map(function (id) { return '<option value="' + id + '"' + (id === sel ? ' selected' : '') + '>' + U.esc(short ? L.shortName(id) : L.teamName(id) + ' (' + UI.rec(L.team(id)) + ')') + '</option>'; }).join(''); }
  function busy() { if (S().live) { U.toast('Finish the game in progress first.'); return true; } return false; }
  function stay() { var y = window.scrollY; UI.save(); UI.render(); window.scrollTo(0, y); }

  UI.commHead = function () {
    var s = S();
    return '<header class="top" style="--tc:#12357e"><img class="logo" src="icons/icon-192.png" width="36" height="36" alt="" style="border-radius:9px"><div class="tinfo"><div class="tname">Commissioner</div><div class="tsub">' + s.season + ' &middot; ' + UI.phaseName() + '</div></div></header>';
  };
  // team picker on top of the roster, picks and matchup pages
  UI.commPick = function () { return '<div class="tpart cpick">' + UI.logo(S().user, 38) + '<select data-ch="commsel" aria-label="Team">' + opts(S().user) + '</select></div>'; };
  A.commsel = function (d, el) { S().user = el.value; if (UI.st.view === 'compare') UI.st.p.id = null; UI.save(); UI.render(); };
  A.commteam = function (d) { S().user = d.id; UI.closeModal(); UI.save(); UI.go('roster'); };

  // ---------- one game card ----------
  function side(id) { var t = L.team(id); return '<div class="cgt" style="--tc:' + t.c1 + '">' + UI.logo(id, 40) + '<div><b>' + U.esc(L.shortName(id)) + '</b><span>' + UI.rec(t) + ' &middot; ' + Math.round(L.teamRating(id)) + ' OVR</span></div></div>'; }
  function card(h, a, o) {
    o = o || {}; var d = ' data-h="' + h + '" data-w="' + a + '"' + (o.mk ? ' data-mk="' + o.mk + '"' : '');
    return '<div class="cgame' + (o.big ? ' big' : '') + '">' + (o.lbl ? '<div class="ngl">' + o.lbl + '</div>' : '') + '<div class="cgm">' + side(a) + '<i>' + (o.neutral ? 'VS' : '@') + '</i>' + side(h) + '</div>' +
      '<div class="g3"><button class="btn gold" data-a="cplay"' + d + '>PLAY</button><button class="btn" data-a="csim"' + d + '>SIM</button><button class="btn" data-a="cstats"' + d + '>SCORE</button></div></div>';
  }
  function finalRow(g, i) {
    var w = g.hs > g.as ? g.h : g.hs < g.as ? g.a : null;
    function r(id, sc) { return '<span class="cft' + (w === id ? ' w' : '') + '">' + UI.logo(id, 22) + U.esc(L.shortName(id)) + '<b>' + sc + '</b></span>'; }
    return '<div class="cfin" data-a="gbox" data-i="' + i + '">' + r(g.a, g.as) + r(g.h, g.hs) + '<span class="gp">' + (g.live ? 'PLAYED' : g.set || g.fx ? 'SET' : 'FINAL') + (g.ot ? ' OT' : '') + '</span></div>';
  }
  function liveCard() {
    var lv = S().live; if (!lv) return '';
    return '<div class="card next live"><div class="lbl">GAME IN PROGRESS</div><div class="mu">' + UI.logo(lv.a, 42) + '<div class="vs">' + lv.sc.a + ' - ' + lv.sc.h + '</div>' + UI.logo(lv.h, 42) + '<div class="mut dim">' + (lv.q <= 4 ? 'Q' + lv.q : 'OT') + ' ' + Live.clockStr(lv.clock) + '</div></div><button class="btn gold big" data-a="resume">RESUME GAME</button></div>';
  }
  // best matchup left: two good teams that are close
  function hype(m) { var a = L.teamRating(m[0]), b = L.teamRating(m[1]); return a + b - Math.abs(a - b) * 1.2 + (Sim.wp(L.team(m[0])) + Sim.wp(L.team(m[1]))) * 4; }

  // ---------- home = this week's games ----------
  V.chome = function (p) {
    var s = S(), f = { fantasy: V.fantasy, pre: cpre, playoffs: V.playoffs, draft: V.draft, resign: cresign, fa: cfa }[s.phase];
    if (f) return f(p);
    var wk = s.sched[s.week] || [], left = Sim.weekLeft(), n = wk.length, done = n - left.length, h = '';
    h += '<div class="chead2"><div><h2>WEEK ' + (s.week + 1) + '</h2><div class="dim small">' + done + ' of ' + n + ' games final</div></div><button class="btn sm" data-a="tab" data-v="csched">SCHEDULE</button></div><div class="cprog"><i style="width:' + (n ? done / n * 100 : 0).toFixed(1) + '%"></i></div>';
    h += liveCard();
    if (!s.live) {
      if (left.length) h += '<div class="row"><button class="btn gold" data-a="crest">SIM ' + (done ? 'THE OTHER ' + left.length : 'ALL ' + left.length) + '</button><button class="btn" data-a="cnext">SIM AND GO TO ' + (s.week + 1 >= s.sched.length ? 'PLAYOFFS' : 'WEEK ' + (s.week + 2)) + '</button></div>';
      else h += '<button class="btn gold big" data-a="cnext">' + (s.week + 1 >= s.sched.length ? 'START THE PLAYOFFS' : 'GO TO WEEK ' + (s.week + 2)) + '</button>';
      var mk = Sim.makeups();
      if (mk.length) h += '<div class="sh"><span>MAKE-UP GAMES</span></div>' + mk.map(function (m) { return card(m.h, m.a, { mk: m.w, lbl: 'FROM WEEK ' + m.w }); }).join('');
      var order = left.slice().sort(function (a, b) { return hype(b) - hype(a); });
      if (order.length) {
        h += card(order[0][0], order[0][1], { big: 1, lbl: 'GAME OF THE WEEK' });
        if (order.length > 1) h += '<div class="sh"><span>MORE GAMES</span></div><div class="cgrid2">' + order.slice(1).map(function (m) { return card(m[0], m[1]); }).join('') + '</div>';
      }
    }
    var fin = ''; s.games.forEach(function (g, i) { if (!g.po && g.w === s.week + 1) fin += finalRow(g, i); });
    if (fin) h += '<div class="sh"><span>FINAL</span></div><div class="cfins">' + fin + '</div>';
    var play = {}; wk.forEach(function (m) { play[m[0]] = play[m[1]] = 1; });
    var bye = L.teamIds().filter(function (id) { return !play[id]; });
    if (bye.length) h += '<div class="dim small cbye">Bye: ' + bye.map(function (id) { return U.esc(L.shortName(id)); }).join(', ') + '</div>';
    if (!s.live) h += '<div class="simgrid3">' + (s.week < s.deadline ? '<button class="btn" data-a="cskip" data-n="deadline">SIM TO WEEK ' + (s.deadline + 1) + '</button>' : '') + '<button class="btn" data-a="cskip" data-n="season">SIM TO PLAYOFFS</button></div>';
    return h + V.tradeWire(8) + V.newsList(6);
  };
  V.croundGames = function () {
    var s = S();
    return Sim.roundGames().filter(function (g) { return !g.done; }).map(function (g) { return card(g.h, g.a, { neutral: g.neutral, big: g.r === 3, lbl: g.r === 3 ? 'SUPER BOWL ' + Sim.roman(s.season - 1965) : g.conf + ' ' + Sim.RNAME[g.r] }); }).join('') +
      poFinals();
  };
  function poFinals() { var s = S(), h = ''; s.games.forEach(function (g, i) { if (g.po && g.r === s.po.r) h += finalRow(g, i); }); return h ? '<div class="sh"><span>FINAL</span></div><div class="cfins">' + h + '</div>' : ''; }

  // ---------- game actions ----------
  function setCg(d) { S().cg = { h: d.h, a: d.w }; if (d.mk) S().cg.mk = +d.mk; }
  A.cplay = function (d) {
    if (busy()) return; setCg(d);
    function b(id, k) { return '<button class="cside" data-a="play" data-side="' + k + '" style="--tc:' + L.team(id).c1 + '">' + UI.logo(id, 54) + '<b>COACH THE ' + U.esc(L.shortName(id).toUpperCase()) + '</b><span>You call offense and defense</span></button>'; }
    UI.modal('<h3>WHO ARE YOU COACHING?</h3><div class="csides">' + b(d.w, 'a') + b(d.h, 'h') + '</div>' +
      '<button class="btn wide" data-a="play" data-side="both">CALL PLAYS FOR BOTH OFFENSES</button><button class="btn wide" data-a="play" data-side="watch">JUST WATCH, PLAY BY PLAY</button><div class="row"><button class="btn ghost" data-a="close">CANCEL</button></div>');
  };
  function simOne() {
    var s = S(), c = s.cg, g;
    if (s.phase === 'playoffs') { var pg = Sim.userPlayoffGame(); if (!pg) return null; g = Sim.play(pg.h, pg.a, { playoff: true, neutral: pg.neutral }); Sim.finishPlayoffGame(pg, g); }
    else { if (!Sim.userGame()) return null; g = Sim.play(c.h, c.a); Sim.finishUserGame(g); }
    return g;
  }
  A.csim = function (d) { if (busy()) return; setCg(d); var g = simOne(); stay(); if (g) UI.resultToast(g); };
  A.cstats = function (d) { if (busy()) return; setCg(d); A.setscore({ k: S().phase === 'playoffs' ? 'po' : 'reg' }); };
  A.crest = function () { if (busy()) return; var s = S(), n = 0; Sim.weekLeft().forEach(function (m) { s.cg = { h: m[0], a: m[1] }; if (simOne()) n++; }); UI.save(); UI.go('home'); U.toast(n + ' game' + (n === 1 ? '' : 's') + ' final. Make your moves, then go to the next week.'); };
  A.cnext = function () { if (busy()) return; Sim.simWeek(); UI.save(); UI.go('home'); };
  A.cskip = function (d) { if (busy()) return; var s = S(), g = 0; while (s.phase === 'regular' && (d.n === 'season' || s.week < s.deadline) && g++ < 30) Sim.simWeek(); UI.save(); UI.go('home'); };
  A.crounds = function (d) {
    var fd = d.k === 'fd', s = S(), ph = s.phase, c = fd ? Off.fdCurrent() : Off.drCurrent(), r = c && c.r, g = 0;
    while (s.phase === ph && c && c.r === r && g++ < 80) { if (fd) Off.cpuFdPick(); else Off.cpuDraftPick(); c = fd ? Off.fdCurrent() : Off.drCurrent(); }
    UI.save(); UI.go('home');
  };

  // ---------- league schedule ----------
  V.csched = function (p) {
    var s = S(); if (!s.sched || !s.sched.length) return '<h2>SCHEDULE</h2><div class="card dim">The schedule comes out when the season starts.</div>';
    var last = s.sched.length - 1, w = p.w == null ? Math.min(s.week, last) : p.w, live = s.phase === 'regular' && w === s.week, h = '<h2>SCHEDULE</h2>';
    h += '<div class="cwk"><button class="btn sm" data-a="cwk" data-w="' + (w - 1) + '"' + (w ? '' : ' disabled') + '>PREV</button><b>WEEK ' + (w + 1) + '</b><button class="btn sm" data-a="cwk" data-w="' + (w + 1) + '"' + (w < last ? '' : ' disabled') + '>NEXT</button></div>';
    var got = {}; s.games.forEach(function (g, i) { if (!g.po && g.w === w + 1) got[g.h + g.a] = i; });
    s.sched[w].forEach(function (m) {
      var i = got[m[0] + m[1]];
      if (i != null) h += finalRow(s.games[i], i);
      else h += '<div class="cfin up"><span class="cft">' + UI.logo(m[1], 22) + U.esc(L.shortName(m[1])) + '</span><span class="cft">' + UI.logo(m[0], 22) + U.esc(L.shortName(m[0])) + '</span>' + (live && !s.live ? '<button class="btn gold sm" data-a="cplay" data-h="' + m[0] + '" data-w="' + m[1] + '">PLAY</button>' : '<span class="gp">HOME: ' + m[0] + '</span>') + '</div>';
    });
    return h;
  };
  A.cwk = function (d) { UI.go('csched', { w: +d.w }); };

  // ---------- trades between any two teams ----------
  function flip(tr) { return { a: tr.b, b: tr.a, ap: tr.bp, bp: tr.ap, apk: tr.bpk, bpk: tr.apk }; }
  function errsOf(tr) { var cap = S().rules.cap; return Trade.validate(tr).filter(function (e) { return !/players \(max/.test(e) && (cap || !/cap space/.test(e)); }); }
  function ctr() { var p = UI.st.p, c = function (x) { return (x || []).slice(); }; return { a: p.a, b: p.b, ap: c(p.ap), bp: c(p.bp), apk: c(p.apk), bpk: c(p.bpk) }; }
  function meter(id, ev) { return '<div class="cmeter">' + UI.logo(id, 24) + '<div><div class="mlbl"><b>' + U.esc(L.shortName(id)) + '</b> ' + (ev.pct >= 95 ? 'love it' : ev.ok ? 'would say yes' : ev.pct >= 55 ? 'want a little more' : ev.pct >= 25 ? 'don\'t like it' : 'are getting robbed') + '</div><div class="meter"><div class="mfill ' + (ev.ok ? 'ok' : '') + '" style="width:' + ev.pct + '%"></div><i style="left:80%"></i></div></div><b class="cpct">' + ev.pct + '%</b></div>'; }
  V.ctrade = function (p, column) {
    var s = S(), h = '<div class="hrow"><h2>MAKE A TRADE</h2><button class="btn ghost sm" data-a="tclear">RESET</button></div>';
    if (!Sim.tradeOpen()) return h + '<div class="card">' + (s.phase === 'regular' ? 'The trade deadline has passed. You can turn the deadline off in OFFICE.' : 'Trades open after this draft.') + '</div>';
    h += '<div class="ctw">' + ['a', 'b'].map(function (k) { return '<div class="tpart">' + (p[k] ? UI.logo(p[k], 34) : '<span class="tq">?</span>') + '<select data-ch="ctside" data-k="' + k + '" aria-label="Team ' + (k === 'a' ? 1 : 2) + '"><option value="">Team ' + (k === 'a' ? 1 : 2) + '...</option>' + opts(p[k], p[k === 'a' ? 'b' : 'a'], 1) + '</select></div>'; }).join('') + '</div>';
    if (!p.a || !p.b) return h + '<div class="card dim small">Pick any two teams, then add players and picks from each side. You are the commissioner, so the deal goes through even if a team hates it.</div>' + recent();
    h += '<div class="deal">' + column(U.esc(L.shortName(p.a).toUpperCase()) + ' SEND', p.a, p.ap, p.apk, 'a') + '<div class="darrow">&#8644;</div>' + column(U.esc(L.shortName(p.b).toUpperCase()) + ' SEND', p.b, p.bp, p.bpk, 'b') + '</div>';
    var tr = ctr(), empty = !tr.ap.length && !tr.bp.length && !tr.apk.length && !tr.bpk.length, sa = Trade.salOf(tr.ap), sb = Trade.salOf(tr.bp);
    if (!empty) {
      h += '<div class="card"><div class="lbl">HOW THE TEAMS FEEL</div>' + meter(p.a, Trade.evaluate(flip(tr))) + meter(p.b, Trade.evaluate(tr)) + '<div class="dim small">Just their opinion. You have the final say.</div></div>';
      h += '<div class="tline2 two">' + [[p.a, sa - sb], [p.b, sb - sa]].map(function (x) { var v = L.capSpace(x[0]) + x[1]; return '<div><span>' + U.esc(L.shortName(x[0]).toUpperCase()) + ' CAP AFTER</span><b class="' + (v < 0 ? 'neg' : 'pos') + '">' + U.money(v) + '</b></div>'; }).join('') + '</div>';
      errsOf(tr).forEach(function (e) { h += '<div class="err">' + U.esc(e) + '</div>'; });
    }
    h += '<button class="btn gold big" data-a="ctgo"' + (empty ? ' disabled' : '') + '>MAKE THE TRADE</button><button class="btn wide" data-a="cteven"' + (empty ? ' disabled' : '') + '>EVEN IT OUT</button>';
    return h + recent();
  };
  function recent() {
    var list = S().tradeLog.slice(0, 8); if (!list.length) return '';
    return '<div class="sh"><span>LATEST TRADES</span><button class="shl" data-a="lsub" data-s="moves">ALL TRADES</button></div>' + list.map(function (x) { return '<div class="news cvt"><span>' + U.esc(x.d || '') + ': ' + U.esc(x.txt) + '</span>' + (x.veto ? '<b class="neg">VETOED</b>' : Trade.canVeto(x) ? '<button class="btn sm red" data-a="cveto" data-id="' + x.id + '">VETO</button>' : '') + '</div>'; }).join('');
  }
  A.ctside = function (d, el) { var p = UI.st.p; p[d.k] = el.value || null; p[d.k + 'p'] = []; p[d.k + 'pk'] = []; UI.render(); };
  A.ctradeteam = function (d) { UI.closeModal(); UI.go('trade', { a: d.id }); };
  A.ctradep = function (d) { var p = L.player(+d.id); UI.closeModal(); UI.go('trade', { a: p.t, ap: [p.id] }); };
  A.cteven = function () {
    var p = UI.st.p, tr = ctr(), eb = Trade.evaluate(tr), ea = Trade.evaluate(flip(tr));
    if (eb.ok && ea.ok) { U.toast('Both teams already like this one.'); return; }
    // try every small add from either side, keep the one that makes the less happy team happiest
    function low(t) { return Math.min(Trade.evaluate(t).pct, Trade.evaluate(flip(t)).pct); }
    var best = low(tr), start = best;
    for (var n = 0; n < 3 && best < 80; n++) {
      var win = null, cand = [];
      [['a', 'ap', 'apk'], ['b', 'bp', 'bpk']].forEach(function (x) {
        L.roster(tr[x[0]]).forEach(function (q) { if (q.ovr >= 62 && tr[x[1]].indexOf(q.id) < 0) cand.push([x[1], q.id]); });
        L.picksOf(tr[x[0]]).forEach(function (k) { if (k.r <= 5 && tr[x[2]].indexOf(k.id) < 0) cand.push([x[2], k.id]); });
      });
      cand.forEach(function (c) { tr[c[0]].push(c[1]); if (!errsOf(tr).length) { var v = low(tr); if (v > best) { best = v; win = c; } } tr[c[0]].pop(); });
      if (!win) break;
      tr[win[0]].push(win[1]);
    }
    ['ap', 'bp', 'apk', 'bpk'].forEach(function (k) { p[k] = tr[k]; }); stay();
    U.toast(best >= 80 ? 'Both teams would say yes now.' : best > start ? 'That is about as even as it gets.' : 'Could not find a fair add. Try different players.');
  };
  // over the roster limit after a move: the team waives its last guys
  function tidy(ids) {
    var out = [];
    ids.forEach(function (tid) {
      var before = L.roster(tid); if (before.length > L.rosterMax()) Off.cutDown(tid, L.rosterMax());
      before.forEach(function (p) { if (p.t !== tid) out.push(L.shortName(tid) + ' cut ' + p.pos + ' ' + p.n + ' (' + p.ovr + ')'); });
    });
    if (S().phase === 'regular' || S().phase === 'playoffs' || S().phase === 'pre') Off.cpuFillRosters(ids);
    return out;
  }
  A.ctgo = function () {
    if (busy()) return;
    var tr = ctr(), e = errsOf(tr); if (e.length) { U.toast(e[0]); return; }
    tr.by = 'comm'; var txt = Trade.describe(tr); Trade.execute(tr);
    var cuts = tidy([tr.a, tr.b]); UI.save(); UI.go('trade', {});
    UI.modal('<h3>TRADE IS OFFICIAL</h3><div class="mu">' + UI.logo(tr.a, 52) + '<span class="wtx">&#8644;</span>' + UI.logo(tr.b, 52) + '</div><p>' + U.esc(txt) + '</p>' + (cuts.length ? '<div class="dim small">To make room: ' + U.esc(cuts.join(', ')) + '.</div>' : '') + '<div class="row"><button class="btn gold" data-a="close">DONE</button></div>');
  };
  A.cveto = function (d) {
    if (busy()) return;
    var e = S().tradeLog.filter(function (x) { return x.id === +d.id; })[0];
    if (!Trade.veto(e)) { U.toast('Too late: someone in that deal has moved again.'); return; }
    tidy([e.a, e.b]); stay(); U.toast('Trade vetoed. Everybody goes back.');
  };

  // ---------- player powers ----------
  UI.commActs = function (p) {
    var s = S(), t = L.team(p.t), h = '', b = function (a, l, c) { return '<button class="btn ' + (c || '') + '" data-a="' + a + '" data-id="' + p.id + '">' + l + '</button>'; };
    if (s.phase !== 'fantasy') {
      if (t) {
        if (Sim.tradeOpen()) h += b('ctradep', 'TRADE HIM', 'gold');
        h += b('cmove', p.sal.length ? 'MOVE TO ANY TEAM' : 'SIGN TO ANY TEAM');
      } else if (p.t === 'FA') h += b('cmove', 'SIGN TO ANY TEAM', 'gold');
      if (t) h += '<button class="btn" data-a="dmove" data-id="' + p.id + '" data-dir="top">MAKE STARTER</button>';
    }
    h += b('cpedit', 'EDIT PLAYER');
    if (t && s.phase !== 'fantasy') h += (p.inj > 0 ? b('cheal', p.susp ? 'REINSTATE' : 'CLEAR INJURY') : b('csusp', 'SUSPEND')) + b('crel', 'RELEASE', 'red');
    return h;
  };
  A.cmove = function (d) {
    if (busy()) return;
    var p = L.player(+d.id), sg = !p.sal.length, ask = sg ? p.ask || Off.setAsk(p) : null;
    UI.modal('<h3>' + (sg ? 'SIGN ' : 'MOVE ') + U.esc(p.n.toUpperCase()) + '</h3><div class="form"><label>TEAM<select id="cm_t">' + opts(null, p.t) + '</select></label>' +
      (sg ? '<label>$ MILLION A YEAR<input id="cm_a" type="number" inputmode="decimal" step="0.1" min="' + L.minSal(p.exp) + '" max="99" value="' + ask.amt + '"></label><label>YEARS<input id="cm_y" type="number" inputmode="numeric" min="1" max="5" value="' + ask.yrs + '"></label>' : '') +
      '</div><div class="dim small">' + (sg ? 'He is asking for ' + U.money(ask.amt) + ' a year.' : 'His contract goes with him. Nobody gets anything back. Want something in return? Use TRADE HIM.') + '</div><div class="row"><button class="btn gold" data-a="cmoveyes" data-id="' + p.id + '">' + (sg ? 'SIGN HIM' : 'MOVE HIM') + '</button><button class="btn ghost" data-a="close">CANCEL</button></div>');
  };
  A.cmoveyes = function (d) {
    var s = S(), p = L.player(+d.id), tid = U.$('#cm_t').value, from = p.t, sg = !p.sal.length, amt = 0, y = 1;
    if (!L.team(tid)) return;
    if (sg) { amt = U.clamp(parseFloat(U.$('#cm_a').value) || 0, L.minSal(p.exp), 99); y = U.clamp(parseInt(U.$('#cm_y').value, 10) || 1, 1, 5); }
    var cost = sg ? amt : p.sal[0] || 0;
    if (s.rules.cap && cost > L.capSpace(tid)) { U.toast(L.shortName(tid) + ' only have ' + U.money(L.capSpace(tid)) + ' of cap space.'); return; }
    if (sg) Off.sign(p, tid, Math.round(amt * 1000) / 1000, y, 0.2); else L.mv(p, tid);
    p.traded = s.season; var t = L.team(tid); if (t.depth) delete t.depth[p.pos];
    L.news('COMMISSIONER: ' + p.pos + ' ' + p.n + (sg ? ' signs with the ' : ' is moved to the ') + L.shortName(tid) + '.', 'big');
    var cuts = tidy([tid].concat(L.team(from) ? [from] : [])); UI.closeModal(); stay();
    U.toast(p.n + ' is on the ' + L.shortName(tid) + ' now.' + (cuts.length ? ' ' + cuts[0] + '.' : ''));
  };
  A.crel = function (d) { if (busy()) return; var p = L.player(+d.id), dead = Off.deadIf(p); UI.modal('<h3>RELEASE ' + U.esc(p.n.toUpperCase()) + '?</h3><p>He becomes a free agent.' + (dead > 0.01 ? ' The ' + U.esc(L.shortName(p.t)) + ' take a ' + U.money(dead) + ' dead money hit.' : '') + '</p><div class="row"><button class="btn red" data-a="crelyes" data-id="' + p.id + '">RELEASE</button><button class="btn ghost" data-a="close">CANCEL</button></div>'); };
  A.crelyes = function (d) { var p = L.player(+d.id), tid = p.t; Off.release(p.id); p.expiring = false; tidy([tid]); UI.closeModal(); stay(); U.toast(p.n + ' is a free agent.'); };
  A.csusp = function (d) { if (busy()) return; var p = L.player(+d.id); UI.modal('<h3>SUSPEND ' + U.esc(p.n.toUpperCase()) + '</h3><p class="dim small">He sits out starting with the next game. Bye weeks count.</p><div class="g3">' + [1, 2, 4, 6, 8, 17].map(function (n) { return '<button class="btn" data-a="csuspyes" data-id="' + p.id + '" data-n="' + n + '">' + (n === 17 ? 'SEASON' : n + ' WEEK' + (n > 1 ? 'S' : '')) + '</button>'; }).join('') + '</div><div class="row"><button class="btn ghost" data-a="close">CANCEL</button></div>'); };
  A.csuspyes = function (d) { var p = L.player(+d.id), n = +d.n; p.inj = n; p.susp = 1; L.news('SUSPENDED: ' + p.pos + ' ' + p.n + ' (' + L.shortName(p.t) + ') for ' + (n === 17 ? 'the season' : n + ' week' + (n > 1 ? 's' : '')) + '.', 'big'); tidy([p.t]); UI.closeModal(); stay(); U.toast(p.n + ' is suspended.'); };
  A.cheal = function (d) { var p = L.player(+d.id), was = p.susp; p.inj = 0; delete p.susp; L.news(p.n + ' (' + L.shortName(p.t) + ') is ' + (was ? 'reinstated.' : 'cleared to play.'), 'big'); UI.closeModal(); stay(); U.toast(p.n + ' can play again.'); };

  // ---------- offseason pages ----------
  function cpre() {
    var s = S();
    return '<h2>' + s.season + ' PRESEASON</h2><div class="card"><div class="small">Make trades, move players around, set your rules in OFFICE, then kick it off. Every team gets down to ' + L.ROSTER_MAX + ' players by itself.</div><button class="btn gold big" data-a="startseason">START THE ' + s.season + ' SEASON</button></div>' +
      '<div class="row"><button class="btn" data-a="tab" data-v="trade">MAKE A TRADE</button><button class="btn" data-a="lsub" data-s="fa">FREE AGENTS</button></div>' +
      '<div class="sh"><span>POWER RANKINGS</span><button class="shl" data-a="lsub" data-s="teams">ALL 32</button></div>' +
      L.ovrRank().slice(0, 8).map(function (x, i) { return '<div class="trow" data-a="teamv" data-id="' + x.id + '"><span class="sn2">' + (i + 1) + '</span>' + UI.logo(x.id, 32) + '<div class="pmain"><div class="pname">' + U.esc(L.teamName(x.id)) + '</div></div><div class="prat">' + UI.ovrTag(Math.round(x.r)) + '</div></div>'; }).join('') + V.tradeWire(8) + V.newsList(6);
  }
  function cresign(p) {
    var s = S(), all = Off.expiring(), list = p.ct ? all.filter(function (q) { return q.t === p.ct; }) : all;
    var h = '<h2>EXPIRING CONTRACTS</h2><div class="card"><div class="small">' + all.length + ' players need new deals. Decide on anyone you care about. Their teams handle the rest when free agency opens.</div><button class="btn gold big" data-a="tofa">OPEN FREE AGENCY</button></div>' +
      '<div class="tpart cpick"><select data-ch="cexp" aria-label="Team"><option value="">All teams</option>' + opts(p.ct) + '</select></div>';
    return h + list.slice(0, 40).map(function (q) { var a = q.ask || Off.setAsk(q); return '<div class="card rs">' + UI.playerRow(q, '<div class="pst">' + UI.logo(q.t, 20) + ' wants<br><b>' + U.money(a.amt) + '</b> x' + a.yrs + '</div>') + '<div class="row"><button class="btn gold" data-a="cresign" data-id="' + q.id + '">RE-SIGN</button><button class="btn ghost" data-a="rsno" data-id="' + q.id + '">LET GO</button></div></div>'; }).join('');
  }
  A.cexp = function (d, el) { UI.st.p.ct = el.value || null; UI.render(); };
  A.cresign = function (d) {
    var s = S(), p = L.player(+d.id), a = p.ask || Off.setAsk(p);
    if (s.rules.cap && L.capSpace(p.t) < a.amt) { U.toast(L.shortName(p.t) + ' only have ' + U.money(L.capSpace(p.t)) + ' of cap space.'); return; }
    Off.sign(p, p.t, a.amt, a.yrs); L.news(L.shortName(p.t) + ' re-sign ' + p.pos + ' ' + p.n + '.', ''); stay(); U.toast(p.n + ' stays with the ' + L.shortName(p.t) + '.');
  };
  function cfa(p) {
    var s = S(), f = p.f || 'ALL';
    return '<h2>FREE AGENCY &middot; DAY ' + s.faDay + ' OF 3</h2><div class="card"><div class="small">Teams sign players each day. Want someone on a certain team? Tap him and sign him there first.</div><button class="btn gold big" data-a="fanext">' + (s.faDay >= 3 ? 'FINISH FREE AGENCY' : 'NEXT DAY') + '</button></div>' +
      '<div class="chips sc">' + ['ALL'].concat(L.ALLPOS).map(function (x) { return '<button class="chip ' + (f === x ? 'on' : '') + '" data-a="faf2" data-f="' + x + '">' + x + '</button>'; }).join('') + '</div>' +
      Off.freeAgents().filter(function (q) { return f === 'ALL' || q.pos === f; }).slice(0, 70).map(function (q) { if (!q.ask) Off.setAsk(q); return UI.playerRow(q, '<div class="pst">' + U.money(q.ask.amt) + '<br><span class="dim">' + q.ask.yrs + ' yr</span></div>', 'cmove'); }).join('') + V.newsList(6);
  }

  // ---------- office: rules ----------
  var RULES = [['cap', 'SALARY CAP ON YOUR MOVES', 'Your trades and signings have to fit under the cap', 'Force any deal, even over the cap'], ['cpuTrades', 'TEAMS TRADE BY THEMSELVES', 'Teams make their own deals (you can veto them)', 'Only you make trades'], ['deadline', 'TRADE DEADLINE', 'Trades close halfway through the season', 'You can trade all year'], ['injuries', 'INJURIES', 'Players can get hurt', 'Nobody gets hurt']];
  V.office = function () {
    var s = S(), ln = s.len || 17, tile = function (a, x, b, t) { return '<button class="tbt" data-a="' + a + '" ' + x + '><b>' + b + '</b><span>' + t + '</span></button>'; };
    var h = '<h2>LEAGUE OFFICE</h2><div class="card"><div class="lbl">LEAGUE RULES</div>' + RULES.map(function (r) { var on = !!s.rules[r[0]]; return '<button class="crule' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" data-a="crule" data-k="' + r[0] + '"><span><b>' + r[1] + '</b><small>' + (on ? r[2] : r[3]) + '</small></span><i></i></button>'; }).join('') + '</div>';
    h += '<div class="card"><div class="lbl">GAMES PER SEASON</div><div class="seg">' + [6, 10, 14, 17].map(function (n) { return '<button data-a="setlen" data-n="' + n + '" class="' + ((s.lenNext || ln) === n ? 'on' : '') + '">' + n + '</button>'; }).join('') + '</div><div class="dim small">' + (s.phase === 'regular' || s.phase === 'playoffs' ? 'This season is ' + ln + ' games. A change starts next season.' : 'Next season: ' + (s.lenNext || ln) + ' games.') + '</div></div>';
    return h + '<div class="tiles">' + tile('tab', 'data-v="csched"', 'SCHEDULE', 'Every game, every week') + tile('lsub', 'data-s="moves"', 'TRADE LOG', 'See and veto deals') + tile('lsub', 'data-s="fa"', 'FREE AGENTS', 'Sign anyone to any team') + tile('tab', 'data-v="picks"', 'DRAFT PICKS', 'Who owns what') + tile('tab', 'data-v="news"', 'NEWS', 'Everything around the league') + '<button class="tbt gold" data-a="exit"><b>SAVE &amp; EXIT</b><span>Back to the title screen</span></button></div>';
  };
  A.crule = function (d) { var s = S(); s.rules[d.k] = !s.rules[d.k]; stay(); };
})();
