/* tuiles.js — Accueil « tout en tuiles » sur téléphone (APK et PWA), pour tous les comptes.
   Affichage uniquement : les blocs et boutons d'origine sont conservés, les tuiles les ouvrent ou les actionnent.
   Seule la cloche reste en haut. Sous la recherche : le prénom, qui ouvre « Mon compte ».
   Managers et ambassadeurs n'ont plus l'affichage du salaire. Sur ordinateur, l'affichage reste le même.
   Pour revenir à l'ancien affichage : retirer la balise <script>. */
(function () {
  'use strict';
  var app = document.getElementById('app');
  if (!app || !window.MutationObserver) return;
  var mobile = window.matchMedia('(max-width:1023px)');
  var query = '';
  var open = null;       // bloc ouvert (clé) ou 'me' pour « Mon compte »
  var current = [];      // tuiles actuellement affichées
  var extra = {}, extraFor = null;
  var observer = null;

  /* ---------- Icônes au trait (24 x 24) ---------- */
  var I = {
    stats: 'M4 20V11M10 20V4M16 20v-7M2 20h20',
    target: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l8-8M16 4h4v4',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 3-6 6.500-6s6.500 2.500 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2.200.800 3.500 2.900 3.500 5.500',
    wallet: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M17 13.500h.100',
    money: 'M3 6h18v12H3zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 9v.100M18 15v.100',
    pin: 'M12 21s-7-6.200-7-11a7 7 0 0 1 14 0c0 4.800-7 11-7 11zM12 8a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
    coach: 'M12 3l10 5-10 5L2 8zM6 10.500V16c0 1.500 2.700 3 6 3s6-1.500 6-3v-5.500M22 8v6',
    school: 'M3 21h18M5 21V9l7-5 7 5v12M10 21v-5h4v5M9 11h.100M15 11h.100',
    addUser: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21c0-4 3-7 7-7 2 0 3.800.700 5 2M18 14v6M15 17h6',
    test: 'M9 3h6M10 3v6l-5.500 9a2 2 0 0 0 1.700 3h11.600a2 2 0 0 0 1.700-3L14 9V3M7.500 15h9',
    mail: 'M3 6h18v13H3zM3 7l9 7 9-7',
    mega: 'M3 10v4h4l10 5V5L7 10zM7 14l1.500 6h3L10 15M20 9v6',
    book: 'M12 6c-2-1.500-5-2-8-1.500v14c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500v-14c-3-.500-6 0-8 1.500zM12 6v14',
    gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1-2-4-2 .500-2-1.500V4H9v2L7 7.500 5 7l-2 4 2 1-2 1 2 4 2-.500L9 18v2h6v-2l2-1.500 2 .500 2-4z',
    inbox: 'M4 4h16l2 10v6H2v-6zM2 14h6l1.500 3h5L16 14h6',
    chat: 'M4 4h16v12H10l-5 4v-4H4zM8 9h8M8 12h5',
    folder: 'M3 6h7l2 2h9v11H3z',
    building: 'M4 21V4h10v17M14 9h6v12M2 21h20M7 8h4M7 12h4M7 16h4',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10',
    phone: 'M5 3h4l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z',
    dot: 'M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z',
    bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4',
    video: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
    share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
    install: 'M12 4v11M8 11l4 4 4-4M5 20h14',
    help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 .900-1 1.700M12 17v.100',
    code: 'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v4H4zM14 15h2v2h-2zM19 19h1v.100',
    list: 'M8 6h12M8 12h12M8 18h12M4 6h.100M4 12h.100M4 18h.100'
  };

  /* ---------- Onglets connus : clé -> [libellé, icône, rubrique] ---------- */
  var P = 'Performance', E = 'Équipe & terrain', C = 'Coaching & messages', R = 'Recrutement', G = 'Gestion';
  var K = {
    home: ['Statistiques', 'stats', P], goals: ['Objectifs', 'target', P], sales: ['Ventes', 'receipt', P],
    clients: ['Mes clients', 'users', P], carnet: ['Carnet de prospects', 'book', P], pay: ['Salaire', 'wallet', P], remu: ['Rémunération', 'money', P],
    ambs: ['Équipe', 'users', E], team: ['Mon équipe', 'users', E], univ: ['Zones', 'school', E], pause: ['Pause des accès', 'gear', G],
    terrain: ['Terrain', 'pin', E], day: ['Ma journée', 'list', E], mrep: ['Rapports', 'list', E], obj: ['Targets des managers', 'target', E], sal: ['Targets et salaires', 'money', E], field: ['Terrain', 'pin', E], pistes: ['Pistes', 'pin', E], add: ['Ajouter un client', 'addUser', E],
    coach: ['Coach', 'coach', C], bur: ['Bureau', 'inbox', C], grp: ['Message groupé', 'mega', C],
    msg: ['Messagerie', 'chat', C], onb: ['Messages d’accueil', 'mail', C],
    rec: ['Test', 'test', R], cand: ['Candidatures', 'mail', R],
    apps: ['Réglages', 'gear', G], journal: ['Journal', 'book', G], dos: ['Dossiers', 'folder', G],
    org: ['Organisation', 'building', G], site: ['Site web', 'globe', G], com: ['Commercial', 'trend', G],
    suivi: ['Suivi', 'stats', G], fin: ['Finances', 'money', G], cli: ['Clientèle', 'ticket', G]
  };
  var J = 'Ma journée', O = 'Outils';
  var ORDER = [J, P, E, C, R, G, O, 'Autres', 'La direction ADG'];

  var css = document.createElement('style');
  css.textContent =
    '#mk,#mkBack,#mkMe,.mk-bell{display:none}' +
    '@media(max-width:1023px){' +
    '#mk{display:block}#mkBack{display:inline-flex}#mkMe{display:block}' +
    'body.mk-on nav{display:none!important}' +
    'body.mk-on header>div:last-child>:not(.mk-bell){display:none!important}' +
    'body.mk-on header .mk-bell{display:block;font-size:20px;padding:8px 14px}' +
    'body.mk-on #chFab,body.mk-on #rmFab,body.mk-on #admBack,body.mk-on #adgBell{display:none!important}' +
    'body.mk-on main{padding-bottom:28px}' +
    'body.mk-on.mk-home main>:not(#mk),body.mk-on .mk-hide{position:fixed!important;left:-200vw!important;top:0!important;width:calc(100vw - 28px)!important;visibility:hidden!important;pointer-events:none!important}' +
    '}' +
    '#mk{margin:-14px -14px 0}' +
    '#mk .mk-band{background:var(--nv);padding:14px 14px 34px}' +
    '#mk input{margin:0;background:#fff;color:#0b1f3c;border:0;border-radius:12px;padding:14px;text-align:center;box-shadow:0 4px 14px rgba(0,0,0,.18)}' +
    '#mk .mk-list{margin:-20px 14px 4px}' +
    '#mk .mk-card,#mk .mk-who,#mkMe .mk-card{background:var(--card);border:1px solid var(--bd);border-radius:14px;margin-bottom:12px;box-shadow:0 4px 14px rgba(11,31,60,.10)}' +
    '#mk .mk-card{padding:14px 6px 8px}' +
    '#mk .mk-who{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;color:var(--tx);font:inherit;text-align:left;cursor:pointer}' +
    '#mk .mk-who b{display:block;font-size:17px}#mk .mk-who small{display:block;color:var(--mu)}#mk .mk-who em{margin-left:auto;font-style:normal;font-size:22px;color:var(--mu)}' +
    '.mk-av{width:46px;height:46px;border-radius:50%;background:var(--nv);color:var(--ac);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:19px;object-fit:cover;flex:none;border:2px solid var(--ac)}' +
    '#mk h3{font-size:15px;margin:0 8px 10px;color:var(--tx)}' +
    '#mk .mk-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));row-gap:8px}' +
    '#mk .mk-t{position:relative;display:flex;flex-direction:column;align-items:center;gap:7px;background:none;border:0;padding:4px 2px 8px;margin:0;color:var(--tx);font:inherit;font-size:13px;line-height:1.25;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent;overflow-wrap:anywhere}' +
    '#mk .mk-i{width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(163,230,53,.16);transition:transform .12s,background .12s;font-weight:800;font-size:17px}' +
    '#mk .mk-t:active .mk-i{transform:scale(.9);background:rgba(163,230,53,.42)}' +
    '#mk .mk-i svg{width:28px;height:28px;fill:none;stroke:var(--tx);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}' +
    '#mk .mk-t small{color:var(--mu);margin-top:-4px}' +
    '#mk .mk-t .bd{position:absolute;top:0;left:calc(50% + 12px);margin:0}' +
    '#mk .mk-none{display:none;text-align:center}' +
    '#mkMe .mk-card{overflow:hidden}' +
    '#mkMe .mk-head{display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px;background:var(--bg)}#mkMe .mk-head .mk-av{width:96px;height:96px;font-size:38px}' +
    '#mkMe .mk-row{display:flex;justify-content:space-between;gap:12px;padding:13px 14px;border-top:1px solid var(--bd)}#mkMe .mk-row span{color:var(--mu)}#mkMe .mk-row b{font-weight:600;text-align:right;overflow-wrap:anywhere}' +
    '#mkMe .mk-out{width:100%;padding:14px;background:var(--card);color:var(--ko);border:1px solid var(--bd);border-radius:14px;font:inherit;font-weight:700;cursor:pointer}' +
    '#mkBack{align-items:center;gap:6px;align-self:flex-start;background:var(--card);color:var(--tx);border:1px solid var(--bd);border-radius:20px;padding:9px 16px;margin:0 0 10px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}';
  document.head.appendChild(css);

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  function readTabs(nav) {
    var out = [];
    Array.prototype.forEach.call(nav.children, function (b) {
      if (b.tagName !== 'BUTTON') return;
      var m = /(?:tab='|BU\.go\(')([a-z]+)'/.exec(b.getAttribute('onclick') || '');
      var key = m ? m[1] : '';
      var badge = b.querySelector('.bd');
      var copy = b.cloneNode(true);
      Array.prototype.forEach.call(copy.querySelectorAll('.bd'), function (x) { x.remove(); });
      var text = copy.textContent.replace(/^[^A-Za-zÀ-ÿ0-9]+/, '').trim();
      out.push({ key: key, text: text, badge: badge ? badge.textContent : '', on: b.classList.contains('on'), run: function () { b.click(); } });
    });
    return out;
  }

  // Le Bureau (direction, départements) n'a pas de barre <nav> : on lit les boutons de son menu ☰
  function bureauTabs() {
    if (!window.BU || !window.BU.menu) return [];
    var drop = document.getElementById('bdrop'), temp = !drop;
    if (temp) { window.BU.menu(true); drop = document.getElementById('bdrop'); }
    if (!drop) return [];
    var out = [];
    Array.prototype.forEach.call(drop.querySelectorAll('button[data-k]'), function (b) {
      var key = b.getAttribute('data-k');
      var isAdm = /BU\.adm/.test(b.getAttribute('onclick') || '');
      var copy = b.cloneNode(true), badge = copy.querySelector('.bd'), n = badge ? badge.textContent : '';
      if (badge) badge.remove();
      out.push({ key: key, adm: isAdm, text: copy.textContent.replace(/^[^A-Za-zÀ-ÿ0-9]+/, '').trim(), badge: n, on: !isAdm && b.classList.contains('on'), run: function () { window.BU[isAdm ? 'adm' : 'go'](key); } });
    });
    if (temp) drop.remove();
    return out;
  }

  /* ---------- Compte connecté ---------- */
  function account() {
    try { if (window.BU) return window.BU_ME ? window.BU_ME() : null; return typeof me !== 'undefined' ? me : null; } catch (e) { return null; }
  }
  function first(n) {
    try { if (typeof firstName === 'function') return firstName(n); } catch (e) { /* ignoré */ }
    return String(n || '').trim().split(' ')[0];
  }
  function roleLabel(a) {
    if (!a) return '';
    if (window.BU) return a.role_label || 'Direction';
    if (a.role === 'admin') return 'La direction ADG';
    if (a.role === 'manager') return 'Manager';
    return a.is_chief ? 'Ambassadeur en chef' : 'Ambassadeur';
  }
  function avatar() {
    var a = account(), url = '';
    try { url = typeof avatarUrl !== 'undefined' ? avatarUrl : ''; } catch (e) { /* ignoré */ }
    if (url) return '<img class="mk-av" src="' + esc(url) + '" alt="">';
    return '<span class="mk-av">' + esc(((a && a.full_name) || '?').charAt(0).toUpperCase()) + '</span>';
  }

  /* Managers et ambassadeurs : le salaire n'est plus affiché (téléphone et ordinateur) */
  function noSalary(main, nav) {
    var a = account();
    if (window.BU || !a || a.role === 'admin') return false;
    if (nav) Array.prototype.forEach.call(nav.querySelectorAll('button'), function (b) {
      if (/tab='pay'/.test(b.getAttribute('onclick') || '')) b.remove();
    });
    if (main) Array.prototype.forEach.call(main.querySelectorAll('.kpi'), function (k) {
      var s = k.querySelector('small');
      if (s && /Déjà payé/.test(s.textContent)) k.remove();
    });
    if (typeof tab !== 'undefined' && tab === 'pay') {
      tab = 'home';
      if (a.role === 'manager') renderMgr(); else renderAmb();
      return true;
    }
    return false;
  }

  /* ---------- Blocs de la page d'accueil : chacun devient une tuile ---------- */
  function blocks(main) {
    var out = [], seen = {};
    function add(el, kpi) {
      var t = kpi ? el.querySelector('small') : el.querySelector('h2,h3,summary,b');
      var full = (t ? t.textContent : el.textContent).trim();
      var title = full.replace(/^[^A-Za-zÀ-ÿ0-9]+/, '');
      if (!kpi) title = title.replace(/\s*—\s*$/, '').split(' — ')[0].split(' · ')[0].split(' : ')[0].replace(/\s*\([^)]*\)\s*$/, '').replace(/ pour votre équipe$/, '').trim();
      if (title.length > 34) title = title.slice(0, 32).trim() + '…';
      if (!title) title = 'Informations';
      var value = '', badge = '';
      if (kpi) { var b = el.querySelector('b'); value = b ? b.textContent.trim() : ''; }
      else if (/target/i.test(title)) {
        var m = /(\d+)\s*%/.exec(el.textContent), r = /(\d+)\s*\/\s*(\d+)/.exec(el.textContent);
        value = m ? m[1] + '%' : r && +r[2] ? Math.round(r[1] / r[2] * 100) + '%' : '';
      } else if (/^Notifications/i.test(title)) {
        var n = el.querySelectorAll('[data-nl]').length; badge = n ? String(n) : ''; title = 'Mes notifications';
      }
      var id = 'b:' + title;
      seen[id] = (seen[id] || 0) + 1;
      if (seen[id] > 1) id += ' ' + seen[id];
      var icon = 'list', group = J;
      if (/notification/i.test(title)) icon = 'bell';
      else if (/consigne/i.test(title)) icon = 'receipt';
      else if (/target|objectif/i.test(title)) { icon = 'target'; group = P; }
      else if (/code/i.test(title)) icon = 'code';
      else if (/classement/i.test(title)) { icon = 'trend'; group = P; }
      else if (/ambassadeur|équipe|manager/i.test(title)) { icon = 'users'; group = P; }
      else if (/dette|montant|payé/i.test(title)) { icon = 'money'; group = P; }
      else if (/vente|client|résultat/i.test(title)) { icon = 'stats'; group = P; }
      else if (kpi) { icon = 'stats'; group = P; }
      out.push({ id: id, label: title, icon: icon, group: group, value: value, badge: badge, el: el });
    }
    (function walk(parent) {
      Array.prototype.forEach.call(parent.children, function (el) {
        if (/^(mk|mkBack|mkMe)$/.test(el.id) || /^(SCRIPT|STYLE|CANVAS|NAV)$/.test(el.tagName)) return;
        if (el.id === 'alj') { // l'alerte du jour : une tuile comme les autres
          var n = el.querySelector('#aljn');
          if (el.querySelector('#aljd')) out.push({ id: 'b:Alerte du jour', label: 'Alerte du jour', icon: 'bell', group: P, value: '', badge: n ? n.textContent : '', el: el });
          return;
        }
        if (el.matches('.hello,.sig,.sec')) return;
        if (el.matches('.kpi')) return add(el, true);
        if (el.matches('.card')) return add(el, false);
        if (el.querySelector('.card,.kpi')) return walk(el);
        if (el.textContent.trim()) add(el, false);
      });
    })(main);
    return out;
  }

  /* ---------- Onglets + boutons du haut + boutons flottants ---------- */
  function tabTiles(tabs) {
    var bureau = !!window.BU, list = [];
    tabs.forEach(function (t, i) {
      if (t.key === 'home' && !t.adm) return; // son contenu est déjà réparti en tuiles
      var k = K[t.key];
      list.push({ id: (t.adm ? 'adm-' : '') + (t.key || 'x' + i), label: t.text === 'Paie' ? 'Paie' : k ? k[0] : t.text, icon: k ? k[1] : 'dot', group: t.adm ? 'La direction ADG' : k ? k[2] : 'Autres', badge: t.badge, run: t.run });
    });
    return list;
  }

  function toolTiles() {
    var list = [];
    function add(id, label, icon, group, run, badge) { list.push({ id: id, label: label, icon: icon, group: group, run: run, badge: badge || '' }); }
    var chat = document.getElementById('chFab');
    if (chat) {
      var b = document.getElementById('chBadge');
      add('chat', 'Messagerie', 'chat', C, function () { chat.click(); }, b && b.style.display !== 'none' ? b.textContent.trim() : '');
    }
    var room = document.getElementById('rmFab');
    if (room && room.style.display !== 'none' && room.textContent) add('room', 'Salle de réunion', 'video', C, function () { room.click(); }, room.classList.contains('live') ? '●' : '');
    if (window.ADG_CALL && ADG_CALL.history) add('calls', 'Mes appels', 'phone', C, function () { ADG_CALL.history(); });
    if (!window.BU) {
      var btn = function (re) {
        return Array.prototype.filter.call(app.querySelectorAll('header button, nav .admhead button'), function (x) { return re.test(x.getAttribute('onclick') || ''); })[0];
      };
      var guide = btn(/startTour/), share = btn(/openShare/), inst = btn(/installApp/), bur = btn(/bureau\//);
      if (guide) add('guide', 'Guide', 'help', O, function () { guide.click(); });
      if (share) add('share', 'Partager l’application', 'share', O, function () { share.click(); });
      if (inst && inst.style.display !== 'none') add('install', 'Installer', 'install', O, function () { inst.click(); });
      if (bur) add('office', 'Bureau', 'building', G, function () { bur.click(); });
    }
    return list;
  }

  function build(list, sig) {
    var a = account();
    var box = document.createElement('div');
    box.id = 'mk';
    box.setAttribute('data-sig', sig);
    var h = '<div class="mk-band"><input type="search" placeholder="Rechercher une rubrique…" aria-label="Rechercher une rubrique"></div><div class="mk-list">';
    if (a) h += '<button type="button" class="mk-who">' + avatar() + '<span><b>' + esc(first(a.full_name)) + '</b><small>' + esc(roleLabel(a)) + '</small></span><em>›</em></button>';
    ORDER.forEach(function (g) {
      var items = list.filter(function (x) { return x.group === g; });
      if (!items.length) return;
      h += '<section class="mk-card"><h3>' + esc(g) + '</h3><div class="mk-grid">' + items.map(function (x) {
        var short = x.value && x.value.length <= 5;
        var inside = short ? esc(x.value) : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[x.icon] + '"/></svg>';
        return '<button type="button" class="mk-t" data-mk="' + esc(x.id) + '"><span class="mk-i">' + inside + '</span><span>' + esc(x.label) + '</span>' + (x.value && !short ? '<small>' + esc(x.value) + '</small>' : '') + (x.badge ? '<span class="bd">' + esc(x.badge) + '</span>' : '') + '</button>';
      }).join('') + '</div></section>';
    });
    box.innerHTML = h + '<p class="mu mk-none">Aucune rubrique trouvée.</p></div>';

    function filter() {
      var q = norm(query), any = false;
      Array.prototype.forEach.call(box.querySelectorAll('.mk-card'), function (card) {
        var n = 0;
        Array.prototype.forEach.call(card.querySelectorAll('.mk-t'), function (b) {
          var ok = !q || norm(b.textContent).indexOf(q) >= 0;
          b.style.display = ok ? '' : 'none';
          if (ok) n++;
        });
        card.style.display = n ? '' : 'none';
        if (n) any = true;
      });
      box.querySelector('.mk-none').style.display = any ? 'none' : 'block';
    }
    var input = box.querySelector('input');
    input.value = query;
    input.addEventListener('input', function () { query = input.value; filter(); });
    filter();

    box.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      if (e.target.closest('.mk-who')) { show('me'); return; }
      var b = e.target.closest('.mk-t');
      if (!b) return;
      var x = current.filter(function (i) { return i.id === b.getAttribute('data-mk'); })[0];
      if (!x) return;
      query = ''; input.value = ''; input.blur(); filter();
      if (x.el) { show(x.id); return; }
      x.run();
      window.scrollTo(0, 0);
    });
    return box;
  }

  /* ---------- Fiche « Mon compte » ---------- */
  function loadExtra(a) {
    if (extraFor === a.id) return;
    extraFor = a.id; extra = {};
    if (window.BU) return;
    var done = function () { safe(); };
    try {
      sb.auth.getSession().then(function (r) { var s = r.data && r.data.session; extra.email = s && s.user && s.user.email; done(); }, function () {});
      if (a.university_id) sb.from('universities').select('id,name').then(function (r) {
        var all = r.data || [];
        var show = function (ids) { extra.zone = all.filter(function (x) { return ids.indexOf(x.id) >= 0; }).map(function (x) { return x.name; }).join(', '); done(); };
        if (a.role !== 'manager') return show([a.university_id]);
        sb.from('manager_zones').select('university_id').eq('manager_id', a.id).then(function (z) {
          var ids = (z.data || []).map(function (x) { return x.university_id; });
          show(ids.length ? ids : [a.university_id]);
        }, function () { show([a.university_id]); });
      }, function () {});
      if (a.role === 'ambassador') sb.rpc('chat_directory').then(function (r) {
        var m = (r.data || []).filter(function (x) { return x.role === 'manager' && x.same_team; })[0];
        extra.manager = m && m.full_name; done();
      }, function () {});
    } catch (e) { extraFor = null; }
  }

  function profile(main) {
    var a = account();
    if (!a) return null;
    loadExtra(a);
    var rows = [
      ['Nom complet', a.full_name], ['E-mail', a.email || extra.email], ['Téléphone', a.phone], ['Adresse', a.address],
      ['Rôle', roleLabel(a)], ['Département', a.department], ['Zone', extra.zone],
      ['Code ambassadeur', a.role === 'ambassador' ? a.referral_code : ''], ['Mon manager', extra.manager],
      ['Membre depuis', a.created_at ? new Date(a.created_at).toLocaleDateString('fr-FR') : '']
    ].filter(function (r) { return r[1]; });
    var sig = JSON.stringify(rows);
    var el = main.querySelector(':scope > #mkMe');
    if (el && el.getAttribute('data-sig') === sig) return el;
    var fresh = document.createElement('div');
    fresh.id = 'mkMe'; fresh.setAttribute('data-sig', sig);
    fresh.innerHTML = '<div class="mk-card"><div class="mk-head">' + avatar() + '<b>Mon compte</b></div>' + rows.map(function (r) {
      return '<div class="mk-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
    }).join('') + '</div><button type="button" class="mk-out">Déconnexion</button>';
    fresh.querySelector('.mk-out').addEventListener('click', function () {
      if (!window.confirm('Se déconnecter ?')) return;
      open = null;
      if (window.BU) window.BU.logout(); else logout();
    });
    if (el) el.replaceWith(fresh); else main.appendChild(fresh);
    return fresh;
  }

  /* ---------- Navigation ---------- */
  var pushed = false, goHome = null;
  function remember() { if (mobile.matches && !pushed) { pushed = true; history.pushState({ mk: 1 }, ''); } }
  function show(id) { open = id; safe(); window.scrollTo(0, 0); }
  function back() {
    if (open) { open = null; safe(); }
    else if (goHome) goHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener('popstate', function () {
    if (!pushed) return;
    pushed = false;
    back();
  });

  /* Affiche uniquement l'élément choisi : ses voisins sont mis de côté, à chaque niveau jusqu'à <main> */
  function isolate(main, el) {
    var keep = el;
    while (keep && keep !== main) {
      Array.prototype.forEach.call(keep.parentNode.children, function (s) {
        if (s !== keep && s.id !== 'mkBack') s.classList.add('mk-hide');
      });
      keep = keep.parentNode;
    }
  }

  function backButton(main, wanted) {
    var b = main.querySelector(':scope > #mkBack');
    if (!wanted) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('button');
    b.type = 'button'; b.id = 'mkBack'; b.textContent = '‹ Accueil';
    b.addEventListener('click', function () { if (pushed) history.back(); else back(); });
    main.insertBefore(b, main.firstChild);
  }

  /* Ouvrir « Mes notifications » les marque comme lues : la pastille disparaît. */
  function lireNotifs(el) {
    var neuves = el.querySelectorAll('[data-nl]');
    if (!neuves.length || typeof sb === 'undefined' || typeof me === 'undefined' || !me) return;
    Array.prototype.forEach.call(neuves, function (x) { x.removeAttribute('data-nl'); });
    if (typeof D !== 'undefined' && D && D.notifs) D.notifs.forEach(function (n) { n.read = true; });
    sb.from('notifications').update({ read: true }).eq('ambassador_id', me.id).eq('read', false).then(function () {});
  }

  function bell() {
    var right = app.querySelector('header > div:last-child');
    if (!right || right.querySelector('.mk-bell')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'mk-bell'; b.textContent = '🔔';
    b.setAttribute('aria-label', 'Notifications');
    b.addEventListener('click', function () { if (window.ADG_PUSH) ADG_PUSH.open(); });
    right.appendChild(b);
  }

  function off() { document.body.classList.remove('mk-on', 'mk-home'); }

  function decorate() {
    var main = app.querySelector('main');
    var nav = app.querySelector('nav') || null;
    if (noSalary(main, nav)) return;
    var tabs = nav ? readTabs(nav) : (main && main.id === 'bm' ? bureauTabs() : []);
    // Écrans sans menu (connexion, inscription, compte en attente, test candidat) : rien à faire
    if (!main || tabs.length < 2) { off(); if (!main) open = null; return; }
    document.body.classList.add('mk-on');
    document.body.classList.remove('admopen');
    bell();
    Array.prototype.forEach.call(main.querySelectorAll('.mk-hide'), function (x) { x.classList.remove('mk-hide'); });
    var box = main.querySelector(':scope > #mk');
    var me_ = main.querySelector(':scope > #mkMe');
    var home = tabs[0];
    goHome = null;

    if (!home.on) { // une rubrique d'origine est ouverte
      open = null;
      if (box) box.remove();
      if (me_) me_.remove();
      document.body.classList.remove('mk-home');
      goHome = home.run;
      remember();
      backButton(main, true);
      return;
    }

    var content = blocks(main);
    var target = null;
    if (open === 'me') target = profile(main);
    else if (open) {
      var found = content.filter(function (x) { return x.id === open; })[0];
      target = found ? found.el : null;
    }
    if (!target) open = null;
    if (open !== 'me' && (me_ = main.querySelector(':scope > #mkMe'))) me_.remove();

    if (target) {
      if (box) box.remove();
      document.body.classList.remove('mk-home');
      remember();
      backButton(main, true);
      isolate(main, target);
      if (window.ADG_KPI && target.classList.contains('kpi')) ADG_KPI.show(target);
      var al = target.id === 'alj' && target.querySelector('#aljd');
      if (al && !al.dataset.depliee) { al.dataset.depliee = '1'; al.open = true; }
      if (/^b:Mes notifications/.test(open || '')) lireNotifs(target);
      return;
    }

    backButton(main, false);
    document.body.classList.add('mk-home');
    current = content.concat(tabTiles(tabs), toolTiles());
    var a = account();
    var sig = JSON.stringify([a && a.full_name, current.map(function (x) { return [x.id, x.value, x.badge]; })]);
    if (!box || box.getAttribute('data-sig') !== sig) {
      var typing = box && box.contains(document.activeElement);
      var fresh = build(current, sig);
      if (box) box.replaceWith(fresh); else main.insertBefore(fresh, main.firstChild);
      if (typing) fresh.querySelector('input').focus();
    }
  }

  function safe() {
    try { decorate(); } catch (e) { off(); /* l'ancien affichage réapparaît */ }
    if (observer) observer.takeRecords(); // nos propres changements ne relancent pas le traitement
  }
  observer = new MutationObserver(safe);
  observer.observe(document.body, { childList: true, subtree: true });
  safe();

  /* ---------- Guide de l'ambassadeur : montre les tuiles ---------- */
  if (typeof window.startTour === 'function' && typeof TOUR !== 'undefined') {
    var original = window.startTour;
    for (var i = TOUR.length - 1; i >= 0; i--) if (/data-t=pay/.test(TOUR[i][0])) TOUR.splice(i, 1);
    window.startTour = function () {
      if (!mobile.matches) return original.apply(this, arguments);
      TOUR.forEach(function (step) {
        step[0] = step[0].replace(/^nav \[data-t=(\w+)\]$/, '#mk [data-mk=$1]').replace(/^#codeCard$/, '#mk [data-mk="b:Mon code ambassadeur"]');
      });
      open = null; tab = 'home'; renderAmb(); safe();
      tourI = 0; showTour();
    };
  }
})();
