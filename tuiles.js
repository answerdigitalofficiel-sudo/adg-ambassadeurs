/* tuiles.js — Accueil « en tuiles » sur téléphone (APK et PWA), pour tous les comptes.
   Ce fichier n'ajoute QUE de l'affichage : il lit les onglets déjà présents dans <nav>
   et chaque tuile actionne le bouton d'origine. Aucune donnée ni aucun droit n'est touché.
   Sur ordinateur (>= 1024 px) rien ne change. Pour revenir à l'ancien affichage : retirer la balise <script>. */
(function () {
  'use strict';
  var app = document.getElementById('app');
  if (!app || !window.MutationObserver) return;
  var mobile = window.matchMedia('(max-width:1023px)');
  var query = '';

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
    dot: 'M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z'
  };

  /* ---------- Onglets connus : clé -> [libellé, icône, rubrique] ---------- */
  var P = 'Performance', E = 'Équipe & terrain', C = 'Coaching & messages', R = 'Recrutement', G = 'Gestion';
  var K = {
    home: ['Statistiques', 'stats', P], goals: ['Objectifs', 'target', P], sales: ['Ventes', 'receipt', P],
    clients: ['Mes clients', 'users', P], pay: ['Salaire', 'wallet', P], remu: ['Rémunération', 'money', P],
    ambs: ['Équipe', 'users', E], team: ['Mon équipe', 'users', E], univ: ['Zones', 'school', E],
    terrain: ['Terrain', 'pin', E], field: ['Terrain', 'pin', E], pistes: ['Pistes', 'pin', E], add: ['Ajouter un client', 'addUser', E],
    coach: ['Coach', 'coach', C], bur: ['Bureau', 'inbox', C], grp: ['Message groupé', 'mega', C],
    msg: ['Messagerie', 'chat', C], onb: ['Messages d’accueil', 'mail', C],
    rec: ['Test', 'test', R], cand: ['Candidatures', 'mail', R],
    apps: ['Réglages', 'gear', G], journal: ['Journal', 'book', G], dos: ['Dossiers', 'folder', G],
    org: ['Organisation', 'building', G], site: ['Site web', 'globe', G], com: ['Commercial', 'trend', G],
    suivi: ['Suivi', 'stats', G], fin: ['Finances', 'money', G], cli: ['Clientèle', 'ticket', G]
  };
  var ORDER = [P, E, C, R, G, 'Autres', 'Administration'];

  var css = document.createElement('style');
  css.textContent =
    '#mk,#mkBack{display:none}' +
    '@media(max-width:1023px){' +
    '#mk{display:block}#mkBack{display:inline-flex}' +
    'body.mk-on nav:not(.adm){display:none}' +
    'body.mk-on main{padding-bottom:88px}' +
    'body.mk-on #chFab{bottom:16px}' +
    'body.mk-on #rmFab{bottom:84px}' +
    'body:has(#mk) #rmFab{font-size:0;width:56px;height:56px;padding:0}body:has(#mk) #rmFab::before{content:"🎥";font-size:22px}' +
    '}' +
    '#mk{margin:-14px -14px 0}' +
    '#mk .mk-band{background:var(--nv);padding:14px 14px 34px}' +
    '#mk input{margin:0;background:#fff;color:#0b1f3c;border:0;border-radius:12px;padding:14px;text-align:center;box-shadow:0 4px 14px rgba(0,0,0,.18)}' +
    '#mk .mk-list{margin:-20px 14px 4px}' +
    '#mk .mk-card{background:var(--card);border:1px solid var(--bd);border-radius:14px;padding:14px 6px 8px;margin-bottom:12px;box-shadow:0 4px 14px rgba(11,31,60,.10)}' +
    '#mk h3{font-size:15px;margin:0 8px 10px;color:var(--tx)}' +
    '#mk .mk-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));row-gap:8px}' +
    '#mk .mk-t{position:relative;display:flex;flex-direction:column;align-items:center;gap:7px;background:none;border:0;padding:4px 2px 8px;margin:0;color:var(--tx);font:inherit;font-size:13px;line-height:1.25;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#mk .mk-i{width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(163,230,53,.16);transition:transform .12s,background .12s}' +
    '#mk .mk-t:active .mk-i{transform:scale(.9);background:rgba(163,230,53,.42)}' +
    '#mk .mk-i svg{width:28px;height:28px;fill:none;stroke:var(--tx);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}' +
    '#mk .mk-t .bd{position:absolute;top:0;left:calc(50% + 12px);margin:0}' +
    '#mk .mk-none{display:none;text-align:center}' +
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

  function tiles(tabs) {
    var bureau = !!window.BU;
    var list = [];
    tabs.forEach(function (t, i) {
      if (bureau && t.key === 'home' && !t.adm) return;
      var k = K[t.key];
      // « home » n'est « Statistiques » que pour l'administration (ailleurs, c'est la page affichée)
      if (t.key === 'home' && !t.adm && !/Stats/i.test(t.text)) return;
      list.push({ id: (t.adm ? 'adm-' : '') + (t.key || 'x' + i), label: t.text === 'Paie' ? 'Paie' : k ? k[0] : t.text, icon: k ? k[1] : 'dot', group: t.adm ? 'Administration' : k ? k[2] : 'Autres', badge: t.badge, run: t.run, stats: !t.adm && t.key === 'home' });
    });
    return list;
  }

  function build(list, sig) {
    var box = document.createElement('div');
    box.id = 'mk';
    box.setAttribute('data-sig', sig);
    var h = '<div class="mk-band"><input type="search" placeholder="Rechercher une rubrique…" aria-label="Rechercher une rubrique"></div><div class="mk-list">';
    ORDER.forEach(function (g) {
      var items = list.filter(function (x) { return x.group === g; });
      if (!items.length) return;
      h += '<section class="mk-card"><h3>' + esc(g) + '</h3><div class="mk-grid">' + items.map(function (x) {
        return '<button type="button" class="mk-t" data-mk="' + esc(x.id) + '"><span class="mk-i"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[x.icon] + '"/></svg></span><span>' + esc(x.label) + '</span>' + (x.badge ? '<span class="bd">' + esc(x.badge) + '</span>' : '') + '</button>';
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
      var b = e.target.closest && e.target.closest('.mk-t');
      if (!b) return;
      var x = list.filter(function (i) { return i.id === b.getAttribute('data-mk'); })[0];
      if (!x) return;
      query = ''; input.value = ''; input.blur(); filter();
      if (x.stats) { // les statistiques sont sous les tuiles
        var next = box.nextElementSibling;
        if (next) next.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      x.run();
      window.scrollTo(0, 0);
    });
    return box;
  }

  /* ---------- Bouton retour du téléphone : revient à l'accueil au lieu de fermer l'application ---------- */
  var pushed = false, goHome = null;
  window.addEventListener('popstate', function () {
    if (!pushed) return;
    pushed = false;
    if (goHome) { goHome(); window.scrollTo(0, 0); }
  });

  function decorate() {
    var main = app.querySelector('main');
    var nav = app.querySelector('nav') || null;
    var tabs = nav ? readTabs(nav) : (main && main.id === 'bm' ? bureauTabs() : []);
    // Écrans sans menu (connexion, inscription, compte en attente, test candidat) : rien à faire
    if (!main || tabs.length < 2) { document.body.classList.remove('mk-on'); return; }
    document.body.classList.add('mk-on');
    var box = main.querySelector(':scope > #mk');
    var back = main.querySelector(':scope > #mkBack');
    var home = tabs[0];
    goHome = null;
    if (home.on) {
      if (back) back.remove();
      var list = tiles(tabs);
      var sig = list.map(function (x) { return x.id + ':' + x.badge; }).join('|');
      if (!box || box.getAttribute('data-sig') !== sig) {
        var typing = box && box.contains(document.activeElement);
        var fresh = build(list, sig);
        if (box) box.replaceWith(fresh); else main.insertBefore(fresh, main.firstChild);
        if (typing) fresh.querySelector('input').focus();
      }
    } else {
      if (box) box.remove();
      goHome = home.run;
      if (mobile.matches && !pushed) { pushed = true; history.pushState({ mk: 1 }, ''); }
      if (!back) {
        back = document.createElement('button');
        back.type = 'button'; back.id = 'mkBack'; back.textContent = '‹ Accueil';
        back.addEventListener('click', function () {
          if (pushed) history.back(); else if (goHome) { goHome(); window.scrollTo(0, 0); }
        });
        main.insertBefore(back, main.firstChild);
      }
    }
  }

  function safe() { try { decorate(); } catch (e) { document.body.classList.remove('mk-on'); /* l'ancien menu réapparaît */ } }
  new MutationObserver(safe).observe(app, { childList: true, subtree: true });
  safe();

  /* ---------- Guide de l'ambassadeur : montre les tuiles à la place de l'ancienne barre ---------- */
  if (typeof window.startTour === 'function' && typeof TOUR !== 'undefined') {
    var original = window.startTour;
    window.startTour = function () {
      if (!mobile.matches) return original.apply(this, arguments);
      TOUR.forEach(function (step) { step[0] = step[0].replace(/^nav \[data-t=(\w+)\]$/, '#mk [data-mk=$1]'); });
      tab = 'home'; renderAmb(); safe();
      tourI = 0; showTour();
    };
  }
})();
