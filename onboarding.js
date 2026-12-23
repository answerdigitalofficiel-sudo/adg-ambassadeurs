/* onboarding.js — ADG : (1) menu ☰ pour l'ADMINISTRATION uniquement, (2) choix du projet à l'inscription,
   (3) écran admin « Messages d'accueil » (modifier + envoyer à tous en un clic).
   À charger EN DERNIER dans index.html. Pour un manager ou un ambassadeur, RIEN ne change :
   chaque ajout vérifie d'abord le rôle (me.role === 'admin') ou le mode d'inscription. */
(function () {
  'use strict';
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var isAdmin = function () { try { return !!(me && me.role === 'admin'); } catch (e) { return false; } };

  /* ---------------- CSS (ciblé : ne s'applique qu'à nav.adm, créé seulement pour l'admin) ---------------- */
  var st = document.createElement('style');
  st.textContent =
    '#admBurger{font-size:20px;line-height:1;padding:5px 12px}' +
    '#admBack{display:none;position:fixed;top:0;right:0;bottom:0;left:0;background:rgba(0,0,0,.35);z-index:4}' +
    'body.admopen #admBack{display:block}' +
    'nav.adm{display:none;position:fixed;top:58px;right:8px;bottom:auto;left:auto;width:min(88vw,310px);max-height:calc(100vh - 74px);overflow:auto;flex-direction:column;border:1px solid var(--bd);border-radius:14px;box-shadow:0 14px 34px rgba(0,0,0,.4);z-index:40}' +
    'body.admopen nav.adm{display:flex}' +
    'nav.adm button{flex:none;text-align:left;padding:13px 16px;font-size:15px;border-bottom:1px solid var(--bd);color:var(--tx)}' +
    'nav.adm button.on{background:rgba(163,230,53,.14);color:var(--tx);font-weight:700}' +
    'nav.adm .admhead{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:2px solid var(--ac);flex-wrap:wrap}' +
    'nav.adm .admhead .av{margin:0}' +
    'nav.adm .admhead b{flex:1 1 100%;font-size:14px}' +
    'nav.adm .admhead button{flex:none;background:var(--bg);color:var(--tx);border:1px solid var(--bd);border-radius:8px;padding:7px 12px;margin:0;font-size:13px}' +
    'body:has(nav.adm) main{padding-bottom:24px}' +
    'body:has(nav.adm) #chFab{bottom:16px}' +
    '#onb textarea{font-family:inherit;line-height:1.45}#onb .lb{display:block;font-size:12px;color:var(--mu);margin:8px 0 4px}';
  document.head.appendChild(st);

  var back = document.createElement('div'); back.id = 'admBack';
  back.onclick = function () { document.body.classList.remove('admopen'); };
  document.body.appendChild(back);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.body.classList.remove('admopen'); });

  /* ---------------- 1) Menu ☰ (admin) : range la barre du bas, la photo, « Installer » et « Déconnexion ----------------
     Le bouton 📲 (partage / QR code) reste dans l'en-tête. */
  function decorateAdmin() {
    if (!isAdmin()) return;
    var hd = document.querySelector('header'), nav = document.querySelector('nav');
    if (!hd || !nav || nav.classList.contains('adm')) return;
    var right = hd.lastElementChild; if (!right) return;
    document.body.classList.remove('admopen');
    var qr = Array.prototype.find.call(right.querySelectorAll('button'), function (b) { return /openShare/.test(b.getAttribute('onclick') || ''); });
    var head = document.createElement('div'); head.className = 'admhead';
    var nm = document.createElement('b'); nm.textContent = (me.full_name || 'Administration'); head.appendChild(nm);
    Array.prototype.slice.call(right.children).forEach(function (el) { if (el !== qr) head.appendChild(el); });
    nav.classList.add('adm');
    nav.insertBefore(head, nav.firstChild);
    // entrée « Messages d'accueil » juste avant « Réglages »
    var m = document.createElement('button');
    m.textContent = '💬 Messages d’accueil';
    m.className = (typeof tab !== 'undefined' && tab === 'onb') ? 'on' : '';
    m.setAttribute('onclick', "tab='onb';renderAdmin()");
    var last = nav.lastElementChild;
    if (last && /apps/.test(last.getAttribute('onclick') || '')) nav.insertBefore(m, last); else nav.appendChild(m);
    var b = document.createElement('button'); b.id = 'admBurger'; b.setAttribute('aria-label', 'Menu'); b.textContent = '☰';
    b.onclick = function () { document.body.classList.toggle('admopen'); };
    right.appendChild(b);
    nav.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button')) document.body.classList.remove('admopen'); });
  }

  var R0 = window.renderAdmin;
  if (typeof R0 === 'function') {
    window.renderAdmin = function () {
      var r = R0.apply(this, arguments);
      try { decorateAdmin(); if (typeof tab !== 'undefined' && tab === 'onb') mountOnb(); } catch (e) { /* l'écran d'origine reste intact */ }
      return r;
    };
  }
  // Si l'écran admin s'est affiché avant le chargement de ce fichier, on l'habille tout de suite.
  try { decorateAdmin(); } catch (e) { }

  /* ---------------- 2) Inscription : choix du projet ---------------- */
  var PJ = null, pjLoading = false;
  function decorateSignup() {
    if (typeof authMode === 'undefined' || authMode !== 'signup') return;
    if (PJ === null) {
      if (!pjLoading) {
        pjLoading = true;
        sb.rpc('list_projects_signup').then(function (r) {
          PJ = (r && r.data) || []; pjLoading = false;
          if (authMode === 'signup') decorateSignup();
        }, function () { pjLoading = false; PJ = []; });
      }
      return;
    }
    if (!PJ.length || document.getElementById('pj')) return;
    var anchor = document.getElementById('unw') || document.getElementById('rr') || document.getElementById('un') || document.getElementById('ph'); if (!anchor) return;
    var fm = anchor.closest ? anchor.closest('form') : null; if (fm) fm.noValidate = true; /* le WebView de l'APK n'affiche pas les bulles du navigateur : on affiche nos propres messages */
    var sel = document.createElement('select'); sel.id = 'pj'; sel.required = false; /* obligatoire seulement pour un ambassadeur, vérifié dans signupCheck */
    sel.innerHTML = '<option value="">— Projet pour lequel vous êtes engagé —</option>' + PJ.map(function (p) { return '<option value="' + E(p.slug) + '">' + E(p.name) + '</option>'; }).join('');
    anchor.insertAdjacentElement('afterend', sel);
    if (typeof AUTH_IDS !== 'undefined' && AUTH_IDS.indexOf('pj') < 0) AUTH_IDS.push('pj');
    try { authRestore(); } catch (e) { }
  }
  var S0 = window.showAuth;
  if (typeof S0 === 'function') {
    window.showAuth = function () { var r = S0.apply(this, arguments); try { decorateSignup(); } catch (e) { } return r; };
  }
  try {
    var signupCheck = function () {
      try {
        var g = function (i) { var e = document.getElementById(i); return e ? e.value : null; };
        if (g('fn') === null) return '';
        if (!String(g('fn')).trim() || !String(g('ph')).trim()) return 'Renseignez votre nom complet et votre téléphone.';
        if (!String(g('em') || '').trim()) return 'Renseignez votre adresse e-mail.';
        if (String(g('pw') || '').length < 6) return 'Le mot de passe doit contenir au moins 6 caractères.';
        if (g('rr') !== 'manager' && PJ && PJ.length && !g('pj')) return 'Choisissez le projet pour lequel vous êtes engagé.';
      } catch (e) { }
      return '';
    };
    var su = sb.auth.signUp.bind(sb.auth);
    sb.auth.signUp = function (cred) {
      try {
        var el = document.getElementById('pj');
        if (el && el.value) { cred.options = cred.options || {}; cred.options.data = Object.assign({}, cred.options.data, { project_slug: el.value }); }
      } catch (e) { }
      var bad = signupCheck();
      if (bad) return Promise.resolve({ data: { user: null, session: null }, error: { message: bad } });
      return su(cred);
    };
  } catch (e) { }

  /* ---------------- 3) Écran admin « Messages d'accueil » ---------------- */
  async function mountOnb() {
    var main = document.querySelector('main'); if (!main) return;
    var old = document.getElementById('onb'); if (old) old.remove();
    var host = document.createElement('div'); host.id = 'onb';
    host.innerHTML = '<p class="mu">Chargement…</p>';
    var hello = main.querySelector('.hello'); if (hello) hello.insertAdjacentElement('afterend', host); else main.prepend(host);
    var r = await sb.rpc('admin_onboarding_get');
    if (r.error || !r.data) { host.innerHTML = '<div class="card"><p class="err">Impossible de charger : ' + E(r.error ? r.error.message : 'réponse vide') + '</p></div>'; return; }
    var d = r.data;
    var h = '<div class="card"><h2>💬 Message de bienvenue</h2>' +
      '<p class="mu" style="font-size:13px;margin:0 0 8px">Envoyé automatiquement dans la messagerie de chaque <b>nouveau</b> ambassadeur ou manager dès qu\'il est validé. Les membres déjà en place ne reçoivent rien. Mots remplacés automatiquement : <b>{prenom}</b>, <b>{titre}</b> (« d\'ambassadeur » ou « de manager »), <b>{role}</b>.</p>' +
      '<p class="mu" style="font-size:13px;margin:0 0 8px">' + E(d.eligible) + ' nouveau(x) membre(s) actif(s) depuis la mise en place · ' + E(d.welcomed) + ' ont reçu le message de bienvenue.</p>' +
      '<textarea id="onbW" rows="13"></textarea>' +
      '<label class="chk"><input type="checkbox" id="onbA"' + (d.auto ? ' checked' : '') + '> Envoi automatique à chaque nouveau membre validé</label>' +
      '<button class="p" id="onbSave" style="margin-top:8px">Enregistrer le message</button>' +
      '<hr style="border:0;border-top:1px solid var(--bd);margin:14px 0">' +
      '<button class="p" id="onbAll">📣 Envoyer à tous les nouveaux membres</button>' +
      '<label class="chk" style="margin-top:8px"><input type="checkbox" id="onbR"> Renvoyer aussi à ceux qui l\'ont déjà reçu</label></div>';
    (d.projects || []).forEach(function (p, i) {
      h += '<div class="card" data-slug="' + E(p.slug) + '"><h2>📲 Installation — ' + E(p.name) + '</h2>' +
        '<p class="mu" style="font-size:13px;margin:0 0 8px">Envoyé juste après le message de bienvenue, <b>seulement si un lien est renseigné</b>. Mot remplacé : <b>{lien}</b>, <b>{prenom}</b>.</p>' +
        '<span class="lb">Lien de l\'application (https://…)</span><input class="onbU" type="url" placeholder="https://…">' +
        '<span class="lb">Message</span><textarea class="onbI" rows="12"></textarea>' +
        '<button class="p onbPS">Enregistrer</button></div>';
    });
    host.innerHTML = h;
    document.getElementById('onbW').value = d.welcome || '';
    var cards = host.querySelectorAll('[data-slug]');
    (d.projects || []).forEach(function (p, i) {
      cards[i].querySelector('.onbU').value = p.app_url || '';
      cards[i].querySelector('.onbI').value = p.install_body || '';
      cards[i].querySelector('.onbPS').onclick = async function () {
        var x = await sb.rpc('admin_project_save', { p_slug: p.slug, p_url: cards[i].querySelector('.onbU').value, p_install: cards[i].querySelector('.onbI').value });
        if (x.error) return alert(x.error.message); toast('Enregistré');
      };
    });
    document.getElementById('onbSave').onclick = async function () {
      var x = await sb.rpc('admin_onboarding_save', { p_welcome: document.getElementById('onbW').value, p_auto: document.getElementById('onbA').checked });
      if (x.error) return alert(x.error.message); toast('Message enregistré');
    };
    document.getElementById('onbAll').onclick = async function () {
      var re = document.getElementById('onbR').checked;
      if (!confirm('Envoyer le message de bienvenue (et le message d\'installation si le lien est renseigné) à tous les nouveaux membres' + (re ? ', y compris à ceux qui l\'ont déjà reçu' : ' qui ne l\'ont pas encore reçu') + ' ?\n\nLes membres déjà en place ne sont pas concernés.')) return;
      // enregistre d'abord le texte affiché pour que « tous » reçoivent bien la dernière version
      var s = await sb.rpc('admin_onboarding_save', { p_welcome: document.getElementById('onbW').value, p_auto: document.getElementById('onbA').checked });
      if (s.error) return alert(s.error.message);
      var x = await sb.rpc('admin_onboarding_send_all', { p_resend: re });
      if (x.error) return alert(x.error.message);
      toast((x.data && x.data.envoyes || 0) + ' membre(s) ont reçu le message');
      mountOnb();
    };
  }
})();
