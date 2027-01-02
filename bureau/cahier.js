/* ADG Bureau — onglet « Cahier numérique » : directeur général, Responsable commercial et service client. Lecture seule.
   Sur téléphone : une tuile à l'accueil ouvre le cahier en plein écran. */
(function () {
  'use strict';
  var URL_ = 'https://pivaqcvrzwxplqtznliw.supabase.co', KEY = 'sb_publishable_lwRsH1twnatjAE3Arm7Ydw_WpBwrj1b';
  var ok = false, qui = null, data = null, univ = {}, ouvert = false, f = { q: '', u: '', p: '' };
  var mobile = window.matchMedia('(max-width:1023px)');
  var NOMS = { questions: 'Questions', cartes: 'Cartes', completer: 'Compléter les notes', lecon: 'Leçons complètes', structure: 'Mise en forme', langue: 'Langues', revision: 'Révisions', exam: 'Examens', semaine: 'Bilan de semaine', resume: 'Résumés', audio: 'Audio (min)', scans: 'Scans', index: 'Index', ia: 'Aide IA', enrichir: 'Enrichissement', demandes: 'Demandes' };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var fc = function (n) { return Math.round(n || 0).toLocaleString('fr-FR') + ' FC'; };
  var jour = function (d) { return d ? new Date(d).toLocaleDateString('fr-FR') : '—'; };
  var val = function (k, n) { return k === 'audio' ? Math.round(n / 60) : n; };
  var actions = function (x) { return Object.keys(x.usage).reduce(function (a, k) { return a + (k === 'audio' ? 0 : x.usage[k]); }, 0); };
  var nomU = function (x) { return x.code ? (univ[x.code] || 'Code inconnu') : 'Sans code'; };

  var css = document.createElement('style');
  css.textContent = '.cnx{grid-column:1/-1;min-width:0}.cnx .bar{height:7px;border-radius:7px;background:var(--bd);margin:3px 0 9px}.cnx .bar i{display:block;height:7px;border-radius:7px;background:var(--ac)}.cnx details{border-bottom:1px solid var(--bd);padding:10px 0}.cnx summary{cursor:pointer;overflow-wrap:anywhere}.cnx .f{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}' +
    '#cnFull{position:fixed;inset:0;z-index:25;overflow:auto;background:var(--bg);color:var(--tx);padding:14px 14px 40px}';
  document.head.appendChild(css);

  function barre(titre, u, m, k) {
    return '<small>' + E(titre) + ' : <b>' + val(k, u) + '</b> utilisé · <b>' + val(k, Math.max(0, m - u)) + '</b> restant</small><div class="bar"><i style="width:' + Math.min(100, m ? 100 * u / m : 0) + '%"></i></div>';
  }
  function fiche(x) {
    var h = '<details><summary><b>' + E(x.email) + '</b>' + (x.demo ? ' <span class="tag t-pending">démo</span>' : '') + '<br><small class="mu">' + E(nomU(x)) + ' · ' + E(x.formule) + ' · payé ' + fc(x.paye_abo + x.paye_packs) + ' · ' + actions(x) + ' action(s) IA</small></summary><div class="box" style="margin-top:8px">';
    h += '<small>Code ambassadeur : ' + E(x.code || '—') + ' · Inscrit le ' + jour(x.inscrit) + ' · Dernière connexion : ' + jour(x.connexion) + ' · Accès jusqu’au ' + jour(x.acces_jusqu) + '</small>';
    h += '<p>Abonnements : <b>' + fc(x.paye_abo) + '</b> · Crédits : <b>' + fc(x.paye_packs) + '</b> · Consommé (estimation) : <b>' + fc(x.consomme) + '</b></p>';
    h += '<p><small>' + x.cahiers + ' cahier(s) · ' + x.pages + ' page(s) · ' + x.examens + ' examen(s)</small></p>';
    if (x.quotas.length) h += '<h2>Quota de l’abonnement</h2>' + x.quotas.map(function (q) { return barre(NOMS[q.k] || q.k, q.utilise, q.max, q.k); }).join('');
    if (x.packs.length) h += '<h2>Crédits achetés</h2>' + x.packs.map(function (q) { return barre(NOMS[q.k] || q.k, q.utilise, q.max, q.k); }).join('');
    if (!x.quotas.length && x.formule === 'Gratuit') h += barre('Aide IA gratuite du jour', x.gratuit_jour, 10);
    var u = Object.keys(x.usage);
    h += '<h2>Usage de l’IA</h2><small>' + (u.length ? u.map(function (k) { return E(NOMS[k] || k) + ' : <b>' + val(k, x.usage[k]) + '</b>'; }).join(' · ') : 'Aucun usage enregistré.') + '</small>';
    return h + '</div></details>';
  }
  function liste() {
    return data.utilisateurs.filter(function (x) {
      return (!f.q || x.email.toLowerCase().indexOf(f.q) > -1) && (!f.u || nomU(x) === f.u) && (!f.p || x.formule === f.p);
    }).sort(function (a, b) { return String(b.connexion || '').localeCompare(String(a.connexion || '')); });
  }
  function remplir() {
    var l = liste(), s = function (g) { return l.reduce(function (a, x) { return a + g(x); }, 0); };
    var k = [['Utilisateurs', l.length], ['Payeurs', s(function (x) { return x.paye_abo + x.paye_packs > 0 ? 1 : 0; })], ['Encaissé', fc(s(function (x) { return x.paye_abo + x.paye_packs; }))], ['Consommé (est.)', fc(s(function (x) { return x.consomme; }))], ['Actions IA', s(actions)]];
    document.getElementById('cnK').innerHTML = k.map(function (v) { return '<div class="kpi"><small>' + v[0] + '</small><b>' + v[1] + '</b></div>'; }).join('');
    document.getElementById('cnL').innerHTML = l.map(fiche).join('') || '<p class="mu">Aucun utilisateur.</p>';
  }
  function opts(t, v, cur) { return '<option value="">' + t + '</option>' + v.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + E(x) + '</option>'; }).join(''); }
  function dessiner(m) {
    var uniq = function (g) { return Array.from(new Set(data.utilisateurs.map(g))).sort(); };
    m.innerHTML = '<div class="cnx"><p class="hello">📓 Cahier numérique</p><div class="grid" id="cnK"></div><div class="card"><div class="f"><input id="cnQ" placeholder="Rechercher un e-mail" value="' + E(f.q) + '"><select id="cnU">' + opts('Toutes les universités', uniq(nomU), f.u) + '</select><select id="cnP">' + opts('Toutes les formules', uniq(function (x) { return x.formule; }), f.p) + '</select></div><div id="cnL"></div><p class="mu"><small>« Consommé » : part utilisée du prix de l’abonnement en cours et des packs. Ce n’est pas le coût réel de l’IA.</small></p></div></div>';
    document.getElementById('cnQ').oninput = function () { f.q = this.value.trim().toLowerCase(); remplir(); };
    document.getElementById('cnU').onchange = function () { f.u = this.value; remplir(); };
    document.getElementById('cnP').onchange = function () { f.p = this.value; remplir(); };
    remplir();
  }

  async function charger(m) {
    m.innerHTML = '<p class="mu">Chargement…</p>';
    try {
      var s = (await sb.auth.getSession()).data.session;
      var r = await fetch(URL_ + '/rest/v1/rpc/cn_bureau_tableau', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_jeton: s.access_token }) });
      var j = await r.json(); if (!r.ok) throw new Error(j.message);
      var a = await sb.rpc('list_ambassadors_by_univ');
      (a.data || []).forEach(function (x) { univ[String(x.code).toUpperCase()] = x.university; });
      if (!m.isConnected) return;
      data = j; dessiner(m);
    } catch (e) {
      m.innerHTML = '<div class="card"><p class="err">' + (e.message === 'acces_refuse' ? 'Accès réservé au directeur général, au Responsable commercial et au service client.' : 'Chargement impossible. Vérifiez la connexion et réessayez.') + '</p></div>';
    }
  }

  function ouvrir() {
    var d = document.getElementById('bdrop'); if (d) d.remove();
    BU.go('home');
    var old = document.getElementById('bm'), m = old.cloneNode(false); old.replaceWith(m); ouvert = true; boutons();
    charger(m);
  }

  /* Téléphone : écran séparé, sans toucher à l'accueil en tuiles. */
  function fermer() { var o = document.getElementById('cnFull'); if (o) o.remove(); }
  function ouvrirMobile() {
    if (document.getElementById('cnFull')) return;
    var o = document.createElement('div'); o.id = 'cnFull';
    o.innerHTML = '<button type="button" class="s" style="margin-bottom:10px">‹ Accueil</button><div></div>';
    o.firstChild.onclick = function () { history.back(); };
    document.body.appendChild(o);
    history.pushState({ cn: 1 }, '');
    charger(o.lastChild);
  }
  window.addEventListener('popstate', fermer);

  function tuile() {
    var box = document.getElementById('mk');
    if (!box || box.querySelector('[data-mk="cn"]')) return;
    var list = box.querySelector('.mk-list');
    if (!list) return;
    var card = Array.prototype.filter.call(list.querySelectorAll('.mk-card'), function (c) { var h = c.querySelector('h3'); return h && h.textContent === 'Gestion'; })[0];
    if (!card) {
      card = document.createElement('section'); card.className = 'mk-card';
      card.innerHTML = '<h3>Gestion</h3><div class="mk-grid"></div>';
      list.insertBefore(card, list.querySelector('.mk-none'));
    }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'mk-t'; b.setAttribute('data-mk', 'cn');
    b.innerHTML = '<span class="mk-i"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5zM12 6v14"/></svg></span><span>Cahier numérique</span>';
    b.onclick = ouvrirMobile;
    card.querySelector('.mk-grid').appendChild(b);
  }

  function boutons() {
    if (!ok) return;
    tuile();
    [document.querySelector('nav'), document.getElementById('bdrop')].forEach(function (z) {
      if (!z) return;
      var b = z.querySelector('[data-cn]');
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-cn', ''); b.textContent = '📓 Cahier numérique';
        b.onclick = function () { if (mobile.matches) { var d = document.getElementById('bdrop'); if (d) d.remove(); ouvrirMobile(); } else ouvrir(); };
        var ref = z.id === 'bdrop' ? z.querySelector('.dh:nth-of-type(2)') : null; z.insertBefore(b, ref);
      }
      if (ouvert) Array.prototype.forEach.call(z.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); });
    });
  }
  async function droit() {
    var me = window.BU_ME && window.BU && (function () { try { return BU_ME(); } catch (e) { return null; } })();
    if (!me) { ok = false; qui = null; fermer(); return; }
    if (qui === me.id) return;
    qui = me.id; ok = me.bureau_role === 'ceo';
    if (!ok && me.department_id) {
      var r = await sb.from('bureau_departments').select('kind').eq('id', me.department_id).maybeSingle();
      var k = r.data && r.data.kind;
      ok = k === 'clientele' || (k === 'commercial' && me.bureau_role === 'dept_head');
    }
    boutons();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('nav button, #bdrop button'); if (b && !b.hasAttribute('data-cn')) ouvert = false; }, true);
  new MutationObserver(boutons).observe(document.body, { childList: true, subtree: true });
  setInterval(droit, 1500);
})();
