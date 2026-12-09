// ui_ctrl.js - control more than one team: pick your teams, switch between them, and
// checkpoints (cut-down day, re-sign) for the teams you are not looking at.
(function () {
  var A = UI.A, V = UI.V;
  function S() { return G.S; }
  function rowFor(tid, extra) {
    var s = S(), t = L.team(tid), on = tid === s.user;
    return '<div class="lrow ctl ' + (on ? 'mine' : '') + '" data-a="ctrlgo" data-id="' + tid + '">' + UI.logo(tid, 30) +
      '<span class="ln"><b>' + U.esc(L.teamName(tid)) + '</b><br><span class="dim small">' + UI.rec(t) + ' &middot; ' + L.roster(tid).length + ' players &middot; ' + U.money(L.capSpace(tid)) + ' space</span></span>' +
      (extra || (on ? '<span class="gold small">ON SCREEN</span>' : '<span class="btn sm">SWITCH</span>')) + '</div>';
  }
  // header tap: quick switcher
  A.ctrlsw = function () {
    var s = S(); if (s.live) { U.toast('Finish the live game first.'); return; }
    UI.modal('<h3>YOUR TEAMS (' + L.ctrl().length + ')</h3><div class="dim small">Tap a team to run it. Everything (roster, trades, picks, free agency) follows the team on screen.</div>' +
      L.ctrl().map(function (tid) { return rowFor(tid); }).join('') +
      '<div class="row"><button class="btn gold" data-a="ctrlpage">ADD OR REMOVE TEAMS</button><button class="btn ghost" data-a="close">CLOSE</button></div>');
  };
  A.ctrlgo = function (d) {
    var s = S(); if (s.live) { U.toast('Finish the live game first.'); return; }
    if (!L.isUser(d.id)) return;
    s.user = d.id; UI.closeModal(); UI.save();
    var keep = { roster: 1, picks: 1, league: 1, more: 1, news: 1, sched: 1, ctrl: 1 };
    UI.go(keep[UI.st.view] ? UI.st.view : 'home');
    U.toast('Now running the ' + L.teamName(d.id) + '.');
  };
  A.ctrlpage = function () { UI.closeModal(); UI.go('ctrl'); };

  // ---------- pick your teams ----------
  V.ctrl = function () {
    var s = S(), c = L.ctrl();
    var h = '<h2>TEAMS YOU CONTROL</h2><div class="card small">Tap teams to add or remove them. The CPU never trades, signs, cuts or drafts for a team you control: that is all you. Trades between two of your teams always go through. Only the team on screen plays its games live; your other teams\' games get simmed (switch teams first to play one).</div>';
    h += '<div class="row"><button class="btn gold sm" data-a="ctrlall">ALL ' + L.teamIds().length + ' TEAMS</button><button class="btn sm" data-a="ctrlone">JUST THE ' + U.esc(L.shortName(s.user).toUpperCase()) + '</button></div>';
    h += '<div class="dim small">Controlling: <b>' + c.length + '</b> team' + (c.length === 1 ? '' : 's') + '. Tap the logo at the top of the screen to switch.</div>';
    ['AFC', 'NFC'].forEach(function (cf) {
      ['East', 'North', 'South', 'West'].forEach(function (dv) {
        var list = L.teamIds().filter(function (id) { var t = L.team(id); return t.conf === cf && t.div === dv; });
        if (!list.length) return;
        h += '<div class="sect">' + cf + ' ' + dv.toUpperCase() + '</div><div class="tgrid">' + list.map(function (id) {
          var t = L.team(id), on = L.isUser(id);
          return '<button class="tcard ' + (on ? 'on' : '') + '" data-a="ctrltog" data-id="' + id + '" style="--tc:' + t.c1 + '">' + UI.logo(id, 40) + '<div class="tc1">' + U.esc(t.city) + '</div><div class="tc2">' + U.esc(t.name) + '</div><div class="tc3">' + (id === s.user ? 'ON SCREEN' : on ? 'YOURS' : UI.rec(t)) + '</div></button>';
        }).join('') + '</div>';
      });
    });
    return h;
  };
  function rr() { var y = window.scrollY; UI.save(); UI.render(); window.scrollTo(0, y); }
  A.ctrltog = function (d) {
    var s = S(), c = L.ctrl(), i = c.indexOf(d.id);
    if (d.id === s.user) { U.toast('That is the team on screen. Switch to another team first to drop it.'); return; }
    if (i >= 0) c.splice(i, 1); else c.push(d.id);
    rr();
  };
  A.ctrlall = function () { var s = S(); s.ctrl = [s.user].concat(L.teamIds().filter(function (id) { return id !== s.user; })); rr(); U.toast('You run all ' + s.ctrl.length + ' teams now.'); };
  A.ctrlone = function () { var s = S(); s.ctrl = [s.user]; rr(); U.toast('Back to just the ' + L.shortName(s.user) + '.'); };

  // ---------- cut-down day: other teams of yours that are not ready ----------
  var startSeason0 = A.startseason;
  A.startseason = function () {
    var s = S(), pr = Off.ctrlProblems(), mine = pr.filter(function (x) { return x.tid === s.user; })[0];
    if (mine) { U.toast(mine.msg); return; }
    if (pr.length) {
      UI.modal('<h3>NOT READY YET</h3><div class="dim small">These teams of yours can\'t start the season. Fix them yourself, or let the CPU do the cuts and cap moves for them.</div>' +
        pr.map(function (x) { return rowFor(x.tid, '<span class="neg small" style="max-width:40%;text-align:right">' + U.esc(x.msg) + '</span>'); }).join('') +
        '<div class="row"><button class="btn gold" data-a="ctrlfixall">CPU FIXES THEM</button><button class="btn ghost" data-a="close">I\'LL DO IT</button></div>');
      return;
    }
    startSeason0();
  };
  A.ctrlfixall = function () {
    var s = S();
    Off.ctrlProblems().forEach(function (x) { if (x.tid !== s.user) Off.cpuFix(x.tid); });
    UI.closeModal(); UI.save();
    var left = Off.ctrlProblems();
    if (left.length) { U.toast(L.shortName(left[0].tid) + ': ' + left[0].msg); UI.render(); return; }
    startSeason0();
  };

  // ---------- re-sign: other teams with unsigned players ----------
  var toFa0 = A.tofa;
  A.tofa = function () {
    var s = S(), left = L.ctrl().filter(function (tid) { return tid !== s.user && Off.expiring(tid).length; });
    if (!left.length) { toFa0(); return; }
    UI.modal('<h3>UNSIGNED PLAYERS</h3><div class="dim small">Your other teams still have expiring contracts. Anyone you don\'t re-sign becomes a free agent.</div>' +
      left.map(function (tid) { return rowFor(tid, '<span class="gold small">' + Off.expiring(tid).length + ' left</span>'); }).join('') +
      '<div class="row"><button class="btn gold" data-a="ctrlrscpu">CPU DECIDES FOR THEM</button><button class="btn" data-a="ctrlrswalk">LET THEM ALL GO</button><button class="btn ghost" data-a="close">CANCEL</button></div>');
  };
  A.ctrlrscpu = function () {
    var s = S(); Off.cpuResign(L.ctrl().filter(function (tid) { return tid !== s.user; }));
    UI.closeModal(); toFa0();
  };
  A.ctrlrswalk = function () { UI.closeModal(); toFa0(); };

  // draft / fantasy draft: after a CPU pick, jump to your next team on the clock
  ['drauto1', 'fdauto1'].forEach(function (k) {
    var f = A[k]; if (!f) return;
    A[k] = function (d) {
      var s = S(), fd = k === 'fdauto1', before = fd ? Off.fdCurrent() : Off.drCurrent();
      if (before) L.focus(fd ? before.t : before.h);
      var keep = s.user; f(d);
      var cur = fd ? Off.fdCurrent() : Off.drCurrent(); if (cur) L.focus(fd ? cur.t : cur.h);
      if (s.user !== keep) { UI.save(); UI.render(); }
    };
  });
})();
