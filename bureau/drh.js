/* ADG Bureau — espace DRH : managers, évolution des ambassadeurs (sans contact), montants à payer, messagerie.
   Les droits sont contrôlés par la base (migration 019). Affiché sur l'accueil du Bureau. */
(function () {
  'use strict';
  var me = null, info = null, D = null, SAL = null, salErr = false, C = [], thread = [], cur = null, card = null, busy = false, at = 0, msgAt = 0;
  var tab = 'mgr', q = '', sort = 'month', mgrF = '', open = {};
  var ST = { active: 'Actif', approved: 'Validé, à activer', submitted: 'Soumis à la direction', review: 'Dossier à vérifier', kyc: 'Dossier à envoyer', pending: 'Inscription à valider' };
  function h(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function norm(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function has(s) { return !q || norm(s).indexOf(norm(q)) >= 0; }
  function usd(n) { return (+n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' $'; }
  function fc(n) { return Math.round(+n || 0).toLocaleString('fr-FR') + ' FC'; }
  function T(d) { return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' }); }
  function sum(L, f) { return L.reduce(function (a, x) { return a + (+f(x) || 0); }, 0); }
  function month(a) { return a.m[a.m.length - 1]; }
  function prev(a) { return a.m[a.m.length - 2]; }
  function net(p) { return Math.max(0, (+p.usd || 0) - (+p.debt || 0)); }
  function trend(now, before) {
    var d = now - before;
    return d > 0 ? '<span class="up">▲ +' + d + '</span>' : d < 0 ? '<span class="down">▼ ' + d + '</span>' : '<span class="mu">= stable</span>';
  }
  function chart(vals) {
    var max = Math.max.apply(null, vals.concat([1]));
    return '<div data-chart="1" style="display:flex;gap:6px;align-items:flex-end;margin:8px 0 2px;overflow-x:auto">' + vals.map(function (v, i) {
      var lbl = new Date(D.months[i] + '-15T12:00:00Z').toLocaleDateString('fr-FR', { month: 'short' }) + (vals.length > 12 ? ' ' + D.months[i].slice(2, 4) : '');
      return '<div style="flex:1 0 34px;text-align:center"><small><b>' + v + '</b></small><div style="height:' + (4 + Math.round(40 * v / max)) + 'px;background:var(--ac);border-radius:4px"></div><small class="mu">' + h(lbl) + '</small></div>';
    }).join('') + '</div>';
  }
  function team(m) { return D.ambassadors.filter(function (a) { return m.zone_ids.indexOf(a.zone_id) >= 0; }); }
  function sorter(f) {
    return function (a, b) {
      return (sort === 'name' ? 0 : f(b) - f(a)) || String(a.name).localeCompare(String(b.name), 'fr');
    };
  }
  function kpi(l, v) { return '<div class="kpi"><small>' + l + '</small><b style="font-size:18px">' + v + '</b></div>'; }
  function ambRow(a, i) {
    var k = 'a' + a.id;
    return '<div class="box"><div data-open="' + k + '" style="cursor:pointer;display:flex;justify-content:space-between;gap:8px"><div><b>' + i + '. ' + h(a.name || 'Sans nom') + (a.chief ? ' ⭐' : '') + '</b><small>Manager : <b style="display:inline">' + h(a.manager || 'aucun') + '</b></small><small>' + h(a.zone || 'Sans zone') + ' · ' + (a.active === false ? 'Bloqué' : h(ST[a.stage] || a.stage || '')) + '</small></div><div style="text-align:right;white-space:nowrap"><b>' + month(a) + '</b> ce mois<br><small>' + trend(month(a), prev(a)) + ' ' + (open[k] ? '▴' : '▾') + '</small></div></div>' +
      (open[k] ? chart(a.m) + '<small>7 derniers jours : ' + a.d7 + ' · Total : ' + a.total + ' vente(s)' + (a.joined ? ' · Inscrit le ' + new Date(a.joined).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '') + '</small>' : '') + '</div>';
  }
  function vMgr() {
    var L = D.managers.map(function (m) {
      var t = team(m);
      return { name: m.name, m: m, t: t, month: sum(t, month), prev: sum(t, prev), total: sum(t, function (a) { return a.total; }), d7: sum(t, function (a) { return a.d7; }) };
    }).filter(function (x) { return has(x.name + ' ' + (x.m.zones || '') + ' ' + x.t.map(function (a) { return a.name; }).join(' ')); });
    L.sort(sorter(sort === 'trend' ? function (x) { return x.month - x.prev; } : sort === 'total' ? function (x) { return x.total; } : function (x) { return x.month; }));
    return L.map(function (x, i) {
      var k = 'm' + x.m.id, months = D.months.map(function (_, j) { return sum(x.t, function (a) { return a.m[j]; }); });
      var idle = x.t.filter(function (a) { return a.stage === 'active' && a.active !== false && !month(a); }).length;
      return '<div class="box"><div data-open="' + k + '" style="cursor:pointer;display:flex;justify-content:space-between;gap:8px"><div><b>' + (i + 1) + '. ' + h(x.name || 'Sans nom') + '</b>' + (x.m.active === false ? ' <small class="down">(bloqué)</small>' : '') + '<small>' + h(x.m.zones || 'Sans zone') + ' · ' + x.t.length + ' ambassadeur(s)</small></div><div style="text-align:right;white-space:nowrap"><b>' + x.month + '</b> ce mois<br><small>' + trend(x.month, x.prev) + ' ' + (open[k] ? '▴' : '▾') + '</small></div></div>' +
        (open[k] ? chart(months) + '<small>7 jours : ' + x.d7 + ' · Total : ' + x.total + ' · Actifs sans vente ce mois : ' + idle + '</small><div style="margin-top:8px">' + (x.t.slice().sort(sorter(month)).map(function (a, j) { return ambRow(a, j + 1); }).join('') || '<p class="mu">Aucun ambassadeur.</p>') + '</div>' : '') + '</div>';
    }).join('') || '<p class="mu">Aucun résultat.</p>';
  }
  function vAmb() {
    var m = D.managers.filter(function (x) { return x.id === mgrF; })[0];
    var L = (m ? team(m) : D.ambassadors.slice()).filter(function (a) { return has(a.name + ' ' + (a.zone || '') + ' ' + (a.manager || '')); });
    L.sort(sorter(sort === 'trend' ? function (a) { return month(a) - prev(a); } : sort === 'total' ? function (a) { return a.total; } : month));
    return '<p class="mu">' + L.length + ' ambassadeur(s) · touchez un nom pour voir son évolution</p>' + (L.map(function (a, i) { return ambRow(a, i + 1); }).join('') || '<p class="mu">Aucun résultat.</p>');
  }
  function payRow(p, i, extra) {
    return '<div class="row"><div><b>' + i + '. ' + h(p.name) + '</b><br><small class="mu">' + h(extra) + ((+p.debt > 0) ? ' · gagné ' + usd(p.usd) + ' − dette ' + usd(p.debt) : '') + '</small></div><b style="white-space:nowrap">' + usd(net(p)) + '</b></div>';
  }
  function block(title, total, rows) {
    return '<div class="sec">' + title + ' · ' + total + '</div>' + (rows || '<p class="mu">Rien à afficher.</p>');
  }
  function vPay() {
    var due = function (p) { return (+p.usd > 0 || +p.debt > 0) && has(p.name + ' ' + (p.zones || p.zone || '')); };
    var by = sorter(net), mg = D.managers.filter(due).sort(by), am = D.ambassadors.filter(due).sort(by);
    var out = '<div class="grid">' + kpi('Commissions managers', usd(sum(mg, net))) + kpi('Commissions ambassadeurs', usd(sum(am, net))) + kpi('Total à payer', usd(sum(mg, net) + sum(am, net))) + '</div>';
    if (SAL && SAL.people) {
      var P = SAL.people.filter(function (p) { return has(p.name); }).sort(function (a, b) { return (sort === 'name' ? 0 : b.earned - a.earned) || String(a.name).localeCompare(String(b.name), 'fr'); });
      var est = P.some(function (p) { return p.estimate; });
      var rows = function (role) {
        return P.filter(function (p) { return p.role === role; }).map(function (p, i) {
          return '<div class="row"><div><b>' + (i + 1) + '. ' + h(p.name) + '</b><br><small class="mu">' + h(p.reached) + ' / ' + h(p.target) + ' vente(s) · base ' + fc(p.base) + ((+p.pdt || +p.prc) ? ' · primes ' + fc((+p.pdt || 0) + (+p.prc || 0)) : '') + (p.paid ? ' · ✅ Payé' : '') + '</small></div><b style="white-space:nowrap">' + fc(p.earned) + '</b></div>';
        }).join('');
      };
      var tot = function (role) { return fc(sum(P.filter(function (p) { return p.role === role && !p.paid; }), function (p) { return p.earned; })); };
      out += '<h2 style="margin-top:14px">Salaires du cycle (FC)</h2>' + (est ? '<p class="box"><small>⏳ Estimation : le comptage n’est pas lancé, ces montants ne sont pas encore dus.</small></p>' : '') + block('Managers', tot('manager'), rows('manager')) + block('Ambassadeurs', tot('ambassador'), rows('ambassador'));
    } else out += '<p class="box"><small>' + (salErr ? 'Les salaires en FC ne sont pas encore ouverts à ce compte.' : 'Chargement des salaires…') + '</small></p>';
    out += '<h2 style="margin-top:14px">Commissions sur ventes ($)</h2>' +
      block('Managers', usd(sum(mg, net)), mg.map(function (p, i) { return payRow(p, i + 1, (p.zones || 'Sans zone') + (p.momo ? ' · ' + p.momo : '')); }).join('')) +
      block('Ambassadeurs', usd(sum(am, net)), am.map(function (p, i) { return payRow(p, i + 1, p.zone || 'Sans zone'); }).join(''));
    return out;
  }
  function bubbles() {
    return thread.map(function (m) { return '<div class="msg' + (m.from_drh ? ' mine' : '') + '"><small>' + h(m.from_drh ? 'Vous' : m.sender_name) + ' · ' + T(m.created_at) + '</small><div style="white-space:pre-line">' + h(m.body) + '</div></div>'; }).join('') || '<p class="mu">Aucun message.</p>';
  }
  function contacts() {
    var L = C.filter(function (c) { return has(c.name); });
    var row = function (c) { return '<button class="s" style="display:block;width:100%;text-align:left;margin:4px 0" data-c="' + c.kind + ':' + c.id + '">' + h(c.name) + (c.unread ? '<span class="bd">' + c.unread + '</span>' : '') + '</button>'; };
    var part = function (title, kind) { var l = L.filter(function (c) { return c.kind === kind; }); return '<div class="sec">' + title + ' (' + l.length + ')</div>' + (l.map(row).join('') || '<p class="mu">Personne.</p>'); };
    return part('Responsable Commercial & Marketing', 'commercial') + part('Managers', 'manager');
  }
  function vMsg() {
    if (!cur) return contacts();
    return '<button class="s" data-back="1">← Retour</button><h2 style="margin-top:8px">' + h(cur.name) + '</h2><div class="msgs" id="drhT">' + bubbles() + '</div><textarea id="drhM" rows="2" placeholder="Écrire un message…" style="margin-top:8px"></textarea><button class="p" data-send="1">Envoyer</button>';
  }
  function list() {
    var box = card.querySelector('#drhL');
    box.innerHTML = tab === 'mgr' ? vMgr() : tab === 'amb' ? vAmb() : tab === 'pay' ? vPay() : vMsg();
    var t = box.querySelector('#drhT'); if (t) t.scrollTop = t.scrollHeight;
    box.querySelectorAll('[data-chart]').forEach(function (c) { c.scrollLeft = c.scrollWidth; });
  }
  function draw() {
    var tabs = [['mgr', '🧑‍💼 Managers'], ['amb', '🎓 Ambassadeurs'], ['pay', '💵 À payer']];
    if (info.drh) tabs.push(['msg', '💬 Messages' + (sum(C, function (c) { return c.unread; }) ? '<span class="bd">' + sum(C, function (c) { return c.unread; }) + '</span>' : '')]);
    var all = D.ambassadors;
    var opts = tab === 'msg' || tab === 'pay' ? '' : '<select id="drhS">' + [['month', 'Trier : ventes du mois'], ['trend', 'Trier : progression'], ['total', 'Trier : ventes totales'], ['name', 'Trier : nom (A → Z)']].map(function (o) { return '<option value="' + o[0] + '"' + (sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
    var mf = tab !== 'amb' ? '' : '<select id="drhF"><option value="">Tous les managers</option>' + D.managers.map(function (m) { return '<option value="' + m.id + '"' + (mgrF === m.id ? ' selected' : '') + '>Équipe de ' + h(m.name) + '</option>'; }).join('') + '</select>';
    card.innerHTML = '<h2>💼 Ressources humaines</h2><div class="grid">' + kpi('Managers', D.managers.length) + kpi('Ambassadeurs', all.length) + kpi('Ventes du mois', sum(all, month) + ' <small>' + trend(sum(all, month), sum(all, prev)) + '</small>') + '</div><div class="acts" style="margin:10px 0">' + tabs.map(function (t) { return '<button class="' + (tab === t[0] ? 'p' : 's') + '" style="width:auto;margin:0" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      (tab === 'msg' && cur ? '' : '<input id="drhQ" type="search" placeholder="🔎 Rechercher un nom, une zone, un manager…">') + mf + opts + '<div id="drhL"></div>';
    var i = card.querySelector('#drhQ'); if (i) { i.value = q; i.oninput = function () { q = i.value; list(); }; }
    var s = card.querySelector('#drhS'); if (s) s.onchange = function () { sort = s.value; list(); };
    var f = card.querySelector('#drhF'); if (f) f.onchange = function () { mgrF = f.value; list(); };
    list();
  }
  async function loadThread() {
    if (!cur) return;
    var k = cur, r = await window.sb.rpc('drh_thread', { p_kind: k.kind, p_id: k.id });
    if (!r.error && cur === k) { thread = r.data || []; var t = card.querySelector('#drhT'); if (t) { t.innerHTML = bubbles(); t.scrollTop = t.scrollHeight; } }
  }
  async function click(e) {
    var el = e.target.closest('[data-tab],[data-open],[data-c],[data-back],[data-send]'); if (!el) return;
    var d = el.dataset;
    if (d.tab) { tab = d.tab; cur = null; q = ''; draw(); }
    else if (d.open) { open[d.open] = !open[d.open]; list(); }
    else if (d.c) { var p = d.c.split(':'); cur = C.filter(function (c) { return c.kind === p[0] && c.id === p[1]; })[0]; cur.unread = 0; thread = []; draw(); await loadThread(); }
    else if (d.back) { cur = null; draw(); }
    else if (d.send) {
      var t = card.querySelector('#drhM'), v = t.value.trim(); if (!v) return;
      el.disabled = true;
      var r = await window.sb.rpc('drh_send', { p_kind: cur.kind, p_id: cur.id, p_body: v });
      el.disabled = false;
      if (r.error) return alert(r.error.message);
      t.value = ''; await loadThread();
    }
  }
  /* Carte de la responsable Commercial & Marketing : ses échanges avec le DRH */
  function commercialCard() {
    card = document.createElement('div'); card.className = 'card'; card.id = 'drh';
    card.innerHTML = '<h2>💼 Messages avec le DRH</h2><div class="msgs" id="drhT"></div><textarea id="drhM" rows="2" placeholder="Écrire au DRH…" style="margin-top:8px"></textarea><button class="p">Envoyer</button>';
    card.querySelector('button').onclick = async function () {
      var t = card.querySelector('#drhM'), v = t.value.trim(); if (!v) return;
      var r = await window.sb.rpc('drh_reply', { p_body: v });
      if (r.error) return alert(r.error.message);
      t.value = ''; msgAt = 0;
    };
  }
  function home() {
    var hello = document.querySelector('main#bm .hello');
    return hello && /^Bonjour/.test(hello.textContent) ? hello.closest('main') : null;
  }
  /* Le DRH ne doit pas se voir proposer d'ambassadeur ailleurs dans le Bureau */
  function scrub() {
    if (!info || !info.drh) return;
    document.querySelectorAll('#bm option').forEach(function (o) { if (o.textContent.indexOf('Ambassadeur · ') === 0) o.remove(); });
  }
  async function tick() {
    var u = window.BU_ME && window.BU_ME();
    if (!u || !window.sb || busy || document.hidden) return;
    if (me !== u.id) { me = u.id; info = null; D = null; card = null; cur = null; SAL = null; window.ADG_DRH_ON = false; }
    busy = true;
    try {
      if (!info) {
        var r = await window.sb.rpc('drh_me');
        if (r.error) { info = { view: false, commercial: false }; return; } /* migration 019 pas encore installée */
        info = r.data; window.ADG_DRH_ON = !!info.drh;
      }
      scrub();
      var main = home(); if (!main) return;
      if (info.view) {
        if (!D || Date.now() - at > 60000) {
          var o = await window.sb.rpc('drh_overview'); if (o.error) return;
          D = o.data; at = Date.now();
          var s = await window.sb.rpc('finance_targets'); salErr = !!(s.error || !s.data); SAL = salErr ? null : s.data;
          if (info.drh) { var c = await window.sb.rpc('drh_contacts'); C = c.data || []; }
          if (!card) { card = document.createElement('div'); card.className = 'card'; card.id = 'drh'; card.style.gridColumn = '1/-1'; card.addEventListener('click', click); draw(); }
          else if (!card.contains(document.activeElement) && !(tab === 'msg' && cur)) draw();
        }
        if (cur && Date.now() - msgAt > 15000) { msgAt = Date.now(); await loadThread(); }
        var rh = info.drh && document.getElementById('rh'); if (rh) rh.remove();
      } else if (info.commercial) {
        if (!card) commercialCard();
      } else return;
      main = home();
      if (main && card && !main.contains(card)) { main.insertBefore(card, main.children[2] || null); msgAt = 0; }
      if (info.commercial && !info.view && Date.now() - msgAt > 15000) {
        msgAt = Date.now();
        var m = await window.sb.rpc('drh_my_thread');
        if (!m.error) { var t = card.querySelector('#drhT'); t.innerHTML = (m.data || []).map(function (x) { return '<div class="msg' + (x.from_drh ? '' : ' mine') + '"><small>' + h(x.from_drh ? x.sender_name : 'Vous') + ' · ' + T(x.created_at) + '</small><div style="white-space:pre-line">' + h(x.body) + '</div></div>'; }).join('') || '<p class="mu">Aucun message.</p>'; t.scrollTop = t.scrollHeight; }
      }
    } finally { busy = false; }
  }
  setInterval(function () { tick().catch(function () { busy = false; }); }, 1000);
})();
