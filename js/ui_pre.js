// ui_pre.js - preseason games card, game report (grades + XP), development screen, upgrades
(function () {
  var A = UI.A, V = UI.V;
  function S() { return G.S; }
  function devTag(p, big) { var d = Pre.dev(p); if (d === 'N' && !big) return ''; return '<span class="dv dv' + d + '">' + (big ? Pre.DEV[d].n : d) + '</span>'; }
  UI.devTag = devTag;
  function xpBar(p) {
    var c = Pre.cost(p), x = p.xp || 0;
    if (!c) return '<div class="xpw"><div class="xpb max"><i style="width:100%"></i></div><span class="xpl">AT POTENTIAL</span></div>';
    return '<div class="xpw"><div class="xpb' + (x >= c ? ' full' : '') + '"><i style="width:' + Math.min(100, x / c * 100).toFixed(1) + '%"></i></div><span class="xpl">' + x + ' / ' + c + ' XP</span></div>';
  }
  UI.xpBar = xpBar;
  // block on the player card (your players)
  UI.devBlock = function (p, mine) {
    var c = Pre.cost(p), h = '<div class="devbox"><div class="devh">' + devTag(p, true) + '<span class="dim small">' + devHint(p) + '</span></div>';
    h += '<div class="devset"><span>CHANGE DEV</span>' + ['N', 'S', 'SS', 'XF'].map(function (k) { return '<button class="dv dv' + k + (Pre.dev(p) === k ? ' on' : '') + '" data-a="devset" data-id="' + p.id + '" data-k="' + k + '">' + Pre.DEV[k].n + '</button>'; }).join('') + '</div>';
    if (mine) {
      h += xpBar(p);
      if (c && (p.xp || 0) >= c) h += '<button class="btn gold wide" data-a="devup" data-id="' + p.id + '" data-card="1">UPGRADE: ' + p.ovr + ' &rarr; ' + (p.ovr + Pre.gain(p)) + ' OVR (' + c + ' XP)</button>';
      else if (c) h += '<div class="dim small">Earns XP every game (1 fantasy point = 1 XP) plus preseason grades. Next level up: +' + Pre.gain(p) + ' OVR for ' + c + ' XP.'</div>';
    }
    return h + '</div>';
  };
  function devHint(p) {
    var d = Pre.dev(p);
    return d === 'XF' ? 'Cheapest upgrades, biggest breakout chance' : d === 'SS' ? 'Cheap upgrades, good breakout chance' : d === 'S' ? 'Normal upgrade cost' : 'Upgrades cost the most XP';
  }

  // ---------- preseason card (cut-down day screen) ----------
  V.preCard = function () {
    var s = S(), pr = Pre.ensure(); if (!pr) return '';
    var nx = Pre.nextGame(), ready = L.roster(s.user).filter(Pre.ready).length;
    var h = '<div class="sh"><span>PRESEASON GAMES</span><button class="shl" data-a="tab" data-v="dev">DEVELOPMENT' + (ready ? ' (' + ready + ')' : '') + '</button></div><div class="pregs">';
    pr.g.forEach(function (g, i) {
      var r = g.r, ms = r ? (g.h ? r.hs : r.as) : null, os = r ? (g.h ? r.as : r.hs) : null;
      h += '<div class="preg' + (r ? ' done' : i === nx ? ' nx' : '') + '"' + (r ? ' data-a="pgame" data-i="' + i + '"' : '') + '><span class="pgw">GAME ' + (i + 1) + '</span>' + UI.logo(g.o, 34) + '<span class="pgo">' + (g.h ? 'vs ' : '@ ') + U.esc(L.shortName(g.o)) + '</span>' +
        (r ? '<span class="res ' + (ms > os ? 'w' : 'l') + '">' + (ms > os ? 'W' : 'L') + ' ' + ms + '-' + os + '</span>' : '<span class="dim small">' + (i === nx ? 'NEXT' : '') + '</span>') + '</div>';
    });
    h += '</div>';
    if (nx != null) h += '<div class="row"><button class="btn gold" data-a="preplay" data-i="' + nx + '">PLAY PRESEASON GAME ' + (nx + 1) + '</button><button class="btn" data-a="presimall">SIM ALL</button></div>';
    h += '<div class="dim small">Everybody plays: starters in the 1st quarter, 2nd string in the 2nd, 3rd string the whole 2nd half. Stats don\'t count. Every player gets a grade and earns XP for how well he played. Spend XP in DEVELOPMENT to raise his OVR (up to his potential). Superstars and X-Factors upgrade cheaper. A+ games can cause a breakout on the spot.</div>';
    return h;
  };
  A.preplay = function (d) {
    if (!Pre.play(+d.i)) return;
    UI.save(); UI.go('pgame', { i: +d.i });
  };
  A.presimall = function () {
    var g = 0, nx; while ((nx = Pre.nextGame()) != null && g++ < 5) Pre.play(nx);
    UI.save(); UI.go('dev'); U.toast('Preseason done. Spend your XP.');
  };
  A.pgame = function (d) { UI.go('pgame', { i: +d.i }); };

  // ---------- game report ----------
  V.pgame = function (p) {
    var s = S(), pr = s.pre, g = pr && pr.g[p.i]; if (!g || !g.r) return '<div class="card">No game.</div>';
    var r = g.r, me = s.user, hid = g.h ? me : g.o, aid = g.h ? g.o : me;
    var h = '<div class="bxhead"><div>' + UI.logo(aid, 40) + '<b class="' + (r.as > r.hs ? 'win' : '') + '">' + r.as + '</b></div><div class="dim small">PRESEASON<br>GAME ' + (p.i + 1) + '</div><div><b class="' + (r.hs > r.as ? 'win' : '') + '">' + r.hs + '</b>' + UI.logo(hid, 40) + '</div></div>';
    h += '<table class="tbl qt"><tr><th></th><th>Q1</th><th>Q2</th><th>Q3</th><th>Q4</th></tr><tr><td class="tn">' + U.esc(L.shortName(aid)) + '</td>' + r.q.a.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr><tr><td class="tn">' + U.esc(L.shortName(hid)) + '</td>' + r.q.h.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr><tr class="dim"><td></td>' + Pre.UNAME.map(function (x, i) { return '<td class="small">' + (i === 3 ? '' : x.replace(' STRING', '').replace('STARTERS', '1ST')) + '</td>'; }).join('') + '</tr></table>';
    var brk = r.res.filter(function (x) { return x.b; });
    if (brk.length) h += '<div class="brk"><b>BREAKOUT</b> ' + brk.map(function (x) { var q = L.player(x.id); return q ? U.esc(q.n) + ' +2 OVR (now ' + q.ovr + ')' : ''; }).join(', ') + '</div>';
    var tot = r.res.reduce(function (a, x) { return a + x.xp; }, 0);
    h += '<div class="sh"><span>GRADES</span><span class="xpt">+' + tot + ' XP</span></div>';
    h += r.res.map(function (x) {
      var q = L.player(x.id); if (!q || q.t !== me) return '';
      var lt = Pre.letter(x.g);
      return '<div class="gr2" data-a="player" data-id="' + q.id + '"><span class="gl g' + lt.replace('+', 'p') + '">' + lt + '</span><div class="pmain"><div class="pname">' + U.esc(q.n) + ' ' + devTag(q) + (x.b ? ' <span class="bk">BREAKOUT</span>' : '') + '</div><div class="psub"><b class="pp">' + q.pos + '</b> &middot; ' + x.q + 'Q &middot; ' + U.esc(x.ln) + '</div>' + xpBar(q) + '</div><div class="gxp">+' + x.xp + '<span>XP</span></div>' + (Pre.ready(q) ? '<button class="btn gold sm" data-a="devup" data-id="' + q.id + '">UP</button>' : '') + '</div>';
    }).join('');
    var nx = Pre.nextGame();
    h += '<div class="row">' + (nx != null ? '<button class="btn gold" data-a="preplay" data-i="' + nx + '">PLAY GAME ' + (nx + 1) + '</button>' : '') + '<button class="btn" data-a="tab" data-v="dev">DEVELOPMENT</button><button class="btn ghost" data-a="tab" data-v="home">DONE</button></div>';
    return h;
  };

  // ---------- development screen ----------
  V.dev = function (p) {
    var s = S(), f = p.f || 'ready', all = L.roster(s.user);
    var list = all.filter(function (q) { return f === 'all' ? true : f === 'ready' ? Pre.ready(q) : f === 'stars' ? Pre.dev(q) !== 'N' : Pre.cost(q) > 0; });
    list.sort(function (a, b) { var ca = Pre.cost(a) || 1e9, cb = Pre.cost(b) || 1e9; return (Pre.ready(b) - Pre.ready(a)) || ((b.xp || 0) / cb - (a.xp || 0) / ca) || b.ovr - a.ovr; });
    var nReady = all.filter(Pre.ready).length, bank = all.reduce(function (a, q) { return a + (Pre.cost(q) ? (q.xp || 0) : 0); }, 0);
    var h = '<h2>DEVELOPMENT</h2><div class="devtop"><div><b>' + nReady + '</b><span>READY</span></div><div><b>' + bank + '</b><span>XP TO SPEND</span></div><div><b>' + all.filter(function (q) { return Pre.dev(q) === 'XF' || Pre.dev(q) === 'SS'; }).length + '</b><span>SS + XF</span></div></div>';
    h += '<div class="seg">' + [['ready', 'READY'], ['grow', 'CAN GROW'], ['stars', 'STAR+'], ['all', 'ALL']].map(function (x) { return '<button data-a="devf" data-f="' + x[0] + '" class="' + (f === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (s.phase === 'pre' && Pre.nextGame() != null) h += '<button class="btn wide" data-a="tab" data-v="home">PRESEASON GAMES LEFT: ' + (Pre.GAMES - Pre.nextGame()) + '</button>';
    if (!list.length) h += '<div class="card dim">' + (f === 'ready' ? 'Nobody has enough XP yet. Every game earns it: 1 fantasy point = 1 XP.' : 'Nobody here.') + '</div>';
    h += list.map(function (q) {
      var c = Pre.cost(q);
      return '<div class="dvrow"><div class="dvl" data-a="player" data-id="' + q.id + '">' + UI.face(q, 38) + '<div class="pmain"><div class="pname">' + U.esc(q.n) + ' ' + devTag(q) + '</div><div class="psub"><b class="pp">' + q.pos + '</b> &middot; ' + q.age + 'y &middot; POT ' + q.pot + (q.ups ? ' &middot; <span class="pos">+' + q.ups + ' upgraded</span>' : '') + '</div>' + xpBar(q) + '</div></div>' +
        '<div class="dvr2">' + UI.ovrTag(q.ovr) + (Pre.ready(q) ? '<button class="btn gold sm" data-a="devup" data-id="' + q.id + '">+' + Pre.gain(q) + '</button>' : '') + '</div></div>';
    }).join('');
    h += '<div class="dim small" style="margin-top:10px">XP cost goes up with OVR and gets steeper the closer a player is to his potential. Each level up: NORMAL +2 OVR, STAR +3, SUPERSTAR +4, X-FACTOR +5. XP cost: NORMAL x1.5, STAR x1.1, SUPERSTAR x0.8, X-FACTOR x0.6. Nobody goes past his potential. Dev traits also change how much players grow each offseason.</div>';
    return h;
  };
  A.devset = function (d) {
    var p = L.player(+d.id); if (!p || !Pre.DEV[d.k] || p.dev === d.k) return;
    p.dev = d.k; UI.save(); U.toast(p.n + ' is now ' + Pre.DEV[d.k].n + '.');
    UI.closeModal(); A.player({ id: p.id });
  };
  A.devf = function (d) { UI.go('dev', { f: d.f }); };
  A.devup = function (d) {
    var p = L.player(+d.id), err = Pre.upgrade(+d.id);
    if (err) { U.toast(err); return; }
    UI.save(); U.toast(p.n + ' is now ' + p.ovr + ' OVR.');
    if (d.card) { UI.closeModal(); A.player({ id: p.id }); } else { var y = window.scrollY; UI.render(); window.scrollTo(0, y); }
  };
})();
