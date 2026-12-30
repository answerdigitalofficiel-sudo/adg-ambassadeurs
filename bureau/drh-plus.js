/* ADG Bureau — responsabilités du DRH (migration 021) : recrutement, dossiers, présence, discipline, réunions et formation,
   contrôle de la paie. Carte séparée : rien n'est modifié dans les écrans existants. La direction (et les finances pour la paie)
   ne voit une carte que lorsqu'une proposition du DRH attend sa décision. */
(function () {
  'use strict';
  var me = null, info = null, card = null, tab = 'rec', q = '', flt = 'Manager', data = {}, props = [], at = 0, busy = false, open = {};
  var KIND = { admission: 'Admission proposée', entretien: 'Entretien', avertissement: 'Avertissement', blocage: 'Blocage', reaffectation: 'Réaffectation de zone', formation: 'Formation', paie: 'Erreur de paie' };
  var STAT = { attente: '⏳ En attente', valide: '✅ Validé', refuse: '✖ Refusé', note: '📅 Programmé' };
  var ST = { pending: 'Inscription à valider', kyc: 'Dossier à envoyer', review: 'Dossier à vérifier', submitted: 'Soumis à la direction', approved: 'Validé, à activer', refused: 'Refusé', rejected: 'Refusé' };
  var CS = { new: 'Nouveau', contacted: 'Contacté', shortlisted: 'Présélectionné', rejected: 'Écarté' };
  function h(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function norm(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function has(s) { return !q || norm(s).indexOf(norm(q)) >= 0; }
  function T(d) { return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' }); }
  function D(d) { return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', timeZone: 'Africa/Kinshasa' }); }
  function btn(label, attrs) { return '<button class="s" ' + attrs + '>' + label + '</button>'; }
  function box(x) { return '<div class="box">' + x + '</div>'; }
  async function call(fn, args) { var r = await window.sb.rpc(fn, args); if (r.error) throw r.error; return r.data; }
  function props_html(list, canDecide) {
    return list.map(function (p) {
      return box('<b>' + h(KIND[p.kind]) + (p.person_name ? ' · ' + h(p.person_name) : '') + '</b><small>' + STAT[p.status] + ' · ' + T(p.created_at) + (p.planned_at ? ' · prévu le ' + T(p.planned_at) : '') + '</small><div style="white-space:pre-line">' + h(p.detail) + '</div>' + (p.decision_note ? '<small>Réponse : ' + h(p.decision_note) + '</small>' : '') +
        (canDecide && p.status === 'attente' ? '<div class="acts">' + btn('✅ Valider', 'data-ok="' + p.id + '"') + btn('✖ Refuser', 'data-no="' + p.id + '"') + '</div>' : ''));
    }).join('') || '<p class="mu">Rien pour le moment.</p>';
  }
  function propose(kind, id, name, label, withDate) {
    return btn(label, 'data-form="' + kind + '" data-id="' + h(id || '') + '" data-name="' + h(name) + '" data-date="' + (withDate ? 1 : '') + '"');
  }
  function vRec() {
    var L = (data.rec || []).filter(function (c) { return c.position === flt && has(c.name); });
    var head = '<div class="acts">' + ['Manager', 'Ambassadeur'].map(function (p) { return btn((flt === p ? '● ' : '') + 'Candidats ' + p.toLowerCase() + 's', 'data-flt="' + p + '"'); }).join('') + '</div><p class="mu">' + L.length + ' candidat(s), classés par note du test. La direction décide des admissions.</p>';
    return head + (L.slice(0, 60).map(function (c, i) {
      var contact = c.position === 'Manager' ? '<small>' + (c.phone ? '<a href="https://wa.me/' + String(c.phone).replace(/\D/g, '') + '" target="_blank">' + h(c.phone) + '</a>' : '') + (c.email ? ' · <a href="mailto:' + h(c.email) + '">' + h(c.email) + '</a>' : '') + '</small>' : '';
      return box('<b>' + (i + 1) + '. ' + h(c.name) + '</b><small>' + (c.score == null ? 'Test non terminé' : 'Test : ' + Math.round(c.score) + ' %') + ' · ' + h(CS[c.status] || c.status) + ' · ' + D(c.date) + '</small>' + contact + '<div class="acts">' + (c.cv ? btn('📄 CV', 'data-file="rc-cv" data-path="' + h(c.cv) + '"') : '') + propose('admission', c.id, c.name, 'Proposer l’admission') + (c.position === 'Manager' ? propose('entretien', c.id, c.name, '📅 Entretien', true) : '') + '</div>');
    }).join('') || '<p class="mu">Aucun candidat.</p>') + (L.length > 60 ? '<p class="mu">60 premiers affichés : utilisez la recherche.</p>' : '');
  }
  function vDos() {
    var L = (data.dos || []).filter(function (p) { return has(p.name + ' ' + (p.zone || '') + ' ' + p.managers.map(function (m) { return m.name; }).join(' ')); });
    return '<p class="mu">' + L.length + ' personne(s) pas encore actives. Le suivi passe par le manager.</p>' + L.map(function (p, i) {
      return box('<b>' + (i + 1) + '. ' + h(p.name) + '</b><small>' + (p.role === 'manager' ? 'Manager' : 'Ambassadeur') + ' · ' + h(ST[p.stage] || p.stage || '') + ' · ' + h(p.zone || 'Sans zone') + ' · depuis le ' + D(p.depuis) + '</small><small>Manager : ' + h(p.managers.map(function (m) { return m.name; }).join(', ') || 'aucun') + '</small>' + (p.refus ? '<small>Motif du refus : ' + h(p.refus) + '</small>' : '') +
        '<div class="acts">' + (p.piece ? btn('🪪 Pièce', 'data-file="kyc" data-path="' + h(p.piece) + '"') : '') + (p.photo ? btn('🖼 Photo', 'data-file="kyc" data-path="' + h(p.photo) + '"') : '') + p.managers.map(function (m) { return btn('💬 Signaler à ' + h(m.name.split(' ')[0]), 'data-mgr="' + m.id + '" data-about="' + h(p.name) + '"'); }).join('') + '</div>');
    }).join('');
  }
  function vPres() {
    var L = (data.pres || []).filter(function (m) { return has(m.name); }).slice().sort(function (a, b) { return b.reports.length + b.field.length - a.reports.length - a.field.length; });
    return '<p class="mu">14 derniers jours. Dates et heures seulement.</p>' + L.map(function (m, i) {
      var days = {}; m.reports.forEach(function (d) { days[d] = { r: 1 }; }); m.field.forEach(function (f) { (days[f.day] = days[f.day] || {}).f = f; });
      var hm = function (t) { return t ? new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' }) : '—'; };
      return box('<div data-open="' + m.id + '" style="cursor:pointer"><b>' + (i + 1) + '. ' + h(m.name) + '</b><small>' + m.reports.length + ' rapport(s) envoyé(s) · ' + m.field.length + ' jour(s) de pointage ' + (open[m.id] ? '▴' : '▾') + '</small></div>' +
        (open[m.id] ? Object.keys(days).sort().reverse().map(function (d) { var x = days[d]; return '<small>' + D(d + 'T12:00:00Z') + ' : ' + (x.r ? 'rapport envoyé' : 'pas de rapport') + (x.f ? ' · terrain ' + hm(x.f.in) + ' → ' + hm(x.f.out) : '') + '</small>'; }).join('') || '<small>Aucune activité.</small>' : ''));
    }).join('');
  }
  function people() {
    var o = data.ov || { managers: [], ambassadors: [] };
    return o.managers.map(function (p) { return { id: p.id, name: p.name, info: 'Manager' }; }).concat(o.ambassadors.map(function (p) { return { id: p.id, name: p.name, info: 'Ambassadeur · manager : ' + (p.manager || 'aucun') }; }));
  }
  function vDisc() {
    var L = q ? people().filter(function (p) { return has(p.name); }).slice(0, 15) : [];
    return '<p class="mu">Cherchez une personne pour proposer une mesure. La direction valide ; aucun compte n’est modifié automatiquement.</p>' + L.map(function (p) {
      return box('<b>' + h(p.name) + '</b><small>' + h(p.info) + '</small><div class="acts">' + propose('avertissement', p.id, p.name, 'Avertissement') + propose('blocage', p.id, p.name, 'Blocage') + propose('reaffectation', p.id, p.name, 'Réaffectation') + '</div>');
    }).join('') + '<div class="sec">Mes propositions</div>' + props_html(props.filter(function (p) { return ['avertissement', 'blocage', 'reaffectation', 'admission', 'entretien'].indexOf(p.kind) >= 0; }));
  }
  function vReu() {
    return '<div class="acts">' + propose('formation', '', 'Tous les managers', '📚 Programmer une formation', true) + '</div><p class="mu">Les managers reçoivent l’annonce en message.</p>' + props_html(props.filter(function (p) { return p.kind === 'formation'; })) +
      '<div class="sec">Procès-verbaux</div>' + ((data.pv || []).filter(function (m) { return has(m.title); }).map(function (m, i) {
        return box('<div data-open="pv' + i + '" style="cursor:pointer"><b>' + h(m.title) + '</b><small>' + D(m.created_at) + ' ' + (open['pv' + i] ? '▴' : '▾') + '</small></div>' + (open['pv' + i] ? '<div style="white-space:pre-line">' + h(m.content) + '</div>' : ''));
      }).join('') || '<p class="mu">Aucun procès-verbal.</p>');
  }
  function vPaie() {
    var L = q ? people().filter(function (p) { return has(p.name); }).slice(0, 15) : [];
    return '<p class="mu">Comparez avec « À payer », puis cherchez la personne pour signaler une erreur. Seules les finances ou la direction paient.</p>' + L.map(function (p) {
      return box('<b>' + h(p.name) + '</b><small>' + h(p.info) + '</small><div class="acts">' + propose('paie', p.id, p.name, 'Signaler une erreur') + '</div>');
    }).join('') + '<div class="sec">Erreurs signalées</div>' + props_html(props.filter(function (p) { return p.kind === 'paie'; }));
  }
  var VIEW = { rec: vRec, dos: vDos, pres: vPres, disc: vDisc, reu: vReu, paie: vPaie };
  function list() { card.querySelector('#dpL').innerHTML = VIEW[tab](); }
  function draw() {
    if (!info.drh) {
      var wait = props.filter(function (p) { return p.status === 'attente'; });
      card.innerHTML = '<h2>💼 Propositions du DRH à décider (' + wait.length + ')</h2>' + props_html(wait, true); return;
    }
    var tabs = [['rec', '📨 Recrutement'], ['dos', '🗂 Dossiers'], ['pres', '🕒 Présence'], ['disc', '⚖️ Discipline'], ['reu', '📚 Réunions'], ['paie', '🔍 Paie']];
    card.innerHTML = '<h2>🗂️ Mes responsabilités RH</h2><div class="acts" style="margin-bottom:10px">' + tabs.map(function (t) { return '<button class="' + (tab === t[0] ? 'p' : 's') + '" style="width:auto;margin:0" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><input id="dpQ" type="search" placeholder="🔎 Rechercher un nom…"><div id="dpF"></div><div id="dpL"></div>';
    var i = card.querySelector('#dpQ'); i.value = q; i.oninput = function () { q = i.value; list(); };
    list();
  }
  async function load() {
    at = Date.now();
    props = await call('drh_proposals_list') || [];
    if (!info.drh) return;
    var need = { rec: ['rec', 'drh_recruit'], dos: ['dos', 'drh_dossiers'], pres: ['pres', 'drh_presence'], reu: ['pv', 'drh_minutes'], disc: ['ov', 'drh_overview'], paie: ['ov', 'drh_overview'] }[tab];
    data[need[0]] = await call(need[1]);
  }
  /* Formulaire dans la carte : motif, et date si nécessaire */
  function form(el) {
    var d = el.dataset, f = card.querySelector('#dpF');
    f.innerHTML = box('<b>' + h(d.mgr ? 'Message au manager à propos de ' + d.about : KIND[d.form] + ' · ' + d.name) + '</b>' + (d.date ? '<input id="dpAt" type="datetime-local">' : '') + '<textarea id="dpT" rows="3" placeholder="' + (d.form === 'entretien' ? 'Lieu et consignes' : 'Motif ou détail') + '"></textarea><div class="acts"><button class="p" style="width:auto">Envoyer</button>' + btn('Annuler', 'data-cancel="1"') + '</div>');
    var ta = f.querySelector('#dpT'); if (d.mgr) ta.value = 'Bonjour, merci de suivre le dossier de ' + d.about + '.';
    f.querySelector('button.p').onclick = async function () {
      var when = f.querySelector('#dpAt'), b = this; b.disabled = true;
      try {
        if (d.mgr) await call('drh_send', { p_kind: 'manager', p_id: d.mgr, p_body: ta.value });
        else await call('drh_propose', { p_kind: d.form, p_person: d.id || null, p_name: d.name, p_detail: ta.value, p_at: when && when.value ? new Date(when.value + ':00+01:00').toISOString() : null });
        f.innerHTML = '<p class="box">✅ Envoyé.</p>'; await load(); list();
      } catch (e) { b.disabled = false; alert(e.message); }
    };
    f.scrollIntoView({ block: 'center' });
  }
  async function click(e) {
    var el = e.target.closest('[data-tab],[data-flt],[data-open],[data-form],[data-mgr],[data-file],[data-ok],[data-no],[data-cancel]'); if (!el) return;
    var d = el.dataset;
    try {
      if (d.tab) { tab = d.tab; q = ''; draw(); await load(); list(); }
      else if (d.flt) { flt = d.flt; list(); }
      else if (d.open) { open[d.open] = !open[d.open]; list(); }
      else if (d.form || d.mgr) form(el);
      else if (d.cancel) card.querySelector('#dpF').innerHTML = '';
      else if (d.file) {
        var w = window.open('', '_blank'), r = await window.sb.storage.from(d.file).createSignedUrl(d.path, 300);
        if (r.error) { if (w) w.close(); throw new Error('Fichier indisponible.'); }
        if (w) w.location = r.data.signedUrl; else location.href = r.data.signedUrl;
      } else {
        var note = prompt('Commentaire (facultatif)'); if (note === null) return;
        await call('drh_decide', { p_id: d.ok || d.no, p_ok: !!d.ok, p_note: note }); await load(); draw(); card.style.display = info.drh || props.some(function (p) { return p.status === 'attente'; }) ? '' : 'none';
      }
    } catch (x) { alert(x.message || 'Une erreur est survenue.'); }
  }
  function home() {
    var hello = document.querySelector('main#bm .hello');
    return hello && /^Bonjour/.test(hello.textContent) ? hello.closest('main') : null;
  }
  async function tick() {
    var u = window.BU_ME && window.BU_ME();
    if (!u || !window.sb || busy || document.hidden) return;
    if (me !== u.id) { me = u.id; info = null; card = null; data = {}; props = []; at = 0; }
    var main = home(); if (!main) return;
    busy = true;
    try {
      if (!info) { var r = await window.sb.rpc('drh_me'); info = r.error ? { off: true } : r.data; }
      if (info.off) return;
      if (Date.now() - at > 60000 && !(card && (card.contains(document.activeElement) || card.querySelector('#dpT')))) {
        await load();
        if (!card) { card = document.createElement('div'); card.className = 'card'; card.id = 'drhplus'; card.style.gridColumn = '1/-1'; card.addEventListener('click', click); }
        card.style.display = info.drh || props.some(function (p) { return p.status === 'attente'; }) ? '' : 'none';
        draw();
      }
      main = home();
      if (main && card && !main.contains(card)) { var rh = main.querySelector('#drh'); if (rh) rh.after(card); else main.appendChild(card); }
    } finally { busy = false; }
  }
  setInterval(function () { tick().catch(function () { busy = false; }); }, 1500);
})();
