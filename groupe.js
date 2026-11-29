/* Message groupé d'entretien : un même message WhatsApp / e-mail pour les candidats retenus, avec sélection.
   Module indépendant (onglet « 📣 Message groupé ») : il ne modifie ni le test ni les candidatures. */
(function () {
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = m => { if (typeof toast === 'function') toast(m); else alert(m); };
  const $q = s => document.querySelector(s);
  const NL = String.fromCharCode(10);
  const dateLong = d => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hourLong = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  const waLink = (ph, txt) => 'https://wa.me/' + String(ph || '').replace(/[^0-9]/g, '') + (txt ? '?text=' + encodeURIComponent(txt) : '');
  const kindLabel = k => k === 'manager' ? 'manager' : 'ambassadeur';

  const g = { tests: [], atts: [], ck: {}, bf: 'all', loaded: false, err: '', bk: (() => { try { const o = JSON.parse(localStorage.getItem('adg_rt_iv') || '{}'); return { d: '', t: o.t || '', p: o.p || '' }; } catch (e) { return { d: '', t: '', p: '' }; } })() };

  async function load() {
    const [t, a] = await Promise.all([
      sb.from('rt_tests').select('id,kind,title'),
      sb.from('rt_attempts').select('*').eq('decision', 'retained').order('decided_at', { ascending: false })
    ]);
    const er = t.error || a.error;
    g.err = er ? er.message : '';
    g.tests = t.data || []; g.atts = a.data || []; g.loaded = true;
  }

  const kindOf = a => ((g.tests.find(x => x.id === a.test_id) || {}).kind) || '';
  const rows = () => g.atts.filter(a => g.bf === 'all' || kindOf(a) === g.bf);
  const selected = () => rows().filter(a => g.ck[a.id]);

  /* Texte du message (identique pour tous : seuls le prénom, le poste et le numéro changent) */
  function textFor(a, iv, generic) {
    const first = (a.full_name || '').split(' ')[0];
    const role = a.position || kindLabel(kindOf(a));
    const app = location.origin + location.pathname;
    return [
      generic ? 'Bonjour,' : `Bonjour ${first},`, '',
      `Félicitations ! À l'issue de notre test de recrutement, votre candidature ${generic ? '' : `au poste de ${role} `}chez Answer Digital a été retenue pour un entretien.`, '',
      `📅 Date : ${dateLong(iv.at)}`, `🕐 Heure : ${hourLong(iv.at)}`, `📍 Lieu : ${iv.place}`, '',
      `⏰ Le respect de l'heure est essentiel chez Answer Digital : merci d'être présent(e) à l'heure précise, de préférence quelques minutes à l'avance.`, '',
      `✅ Pour CONFIRMER ce rendez-vous, créez dès maintenant votre compte sur ADG Ambassadeurs : ${app}`,
      `Utilisez ${generic || a.email ? `l'adresse e-mail${generic ? ' (si vous en avez indiqué une)' : ''} et ` : ''}le numéro WhatsApp indiqués lors du test${generic ? '' : ` (${a.phone})`}. C'est en créant ce compte que vous confirmez votre rendez-vous.`, '',
      `📄 Après l'entretien, vous aurez besoin, dans votre téléphone, d'une photo de l'une de vos pièces d'identité : passeport, carte d'électeur, carte d'étudiant, carte d'élève (pour les nouveaux diplômés) ou permis de conduire en cours de validité.`, '',
      `Merci, et à très bientôt.`, `L'équipe Answer Digital`
    ].join(NL);
  }

  function ivNow() {
    const k = g.bk, at = new Date((k.d || '') + 'T' + (k.t || ''));
    return (k.d && k.t && !isNaN(at)) ? { at, place: (k.p || '').trim() } : null;
  }
  function ivChecked() {
    const iv = ivNow();
    if (!iv || iv.place.length < 3) { alert(`Indiquez la date, l'heure et le lieu précis du rendez-vous avant d'envoyer.`); return null; }
    return iv;
  }

  function render() {
    if (g.err) return `<div class='card'><p class='err'>${E(g.err)}</p></div>`;
    const list = rows(), k = g.bk;
    const nSel = list.filter(a => g.ck[a.id]).length, todo = list.filter(a => g.ck[a.id] && !a.interview_notified_at).length;
    const chips = [['all', 'Tous'], ['manager', '👔 Manager'], ['ambassador', '🤝 Ambassadeur']].map(([v, l]) => `<button class='${g.bf === v ? 'p' : 's'}' data-f='${v}' onclick='ADG_GR.filter(this.dataset.f)'>${l}</button>`).join('');
    const body = list.map(a => {
      const st = a.interview_notified_at ? ` · ✅ prévenu(e) le ${E(new Date(a.interview_notified_at).toLocaleDateString('fr-FR'))}` : (a.interview_at ? ` · 📅 RDV déjà fixé (${E(new Date(a.interview_at).toLocaleDateString('fr-FR'))})` : '');
      return `<div class='row' style='align-items:center'><label style='display:flex;gap:10px;align-items:center;flex:1;margin:0'><input type='checkbox' style='width:auto' data-id='${a.id}' ${g.ck[a.id] ? 'checked' : ''} onchange='ADG_GR.tick(this)'><span><b>${E(a.full_name)}</b><br><small class='mu'>🎯 ${E(a.position || kindLabel(kindOf(a)))} · ${E(a.phone)}${st}</small></span></label><button class='p' data-id='${a.id}' onclick='ADG_GR.one(this.dataset.id)'>💬</button></div>`;
    }).join('') || `<p class='mu'>Aucun candidat retenu pour le moment.</p>`;
    const iv = ivNow();
    const sample = list.find(a => g.ck[a.id]) || { full_name: 'Prénom NOM', position: 'poste', phone: '+243…', email: '' };
    const preview = iv ? E(textFor(sample, { at: iv.at, place: iv.place || '(lieu)' })) : 'Renseignez la date et l’heure pour voir l’aperçu.';
    return `<div class='card'><h2>📣 Message groupé : entretien</h2>` +
      `<p class='mu'><small>Un seul message pour tous les candidats retenus. Sélectionnez, indiquez le rendez-vous, puis envoyez : chaque clic ouvre WhatsApp avec le message déjà écrit, il ne reste qu'à appuyer sur « Envoyer ».</small></p>` +
      `<div class='acts' style='flex-wrap:wrap'>${chips}</div>` +
      `<span class='lb'>Rendez-vous d'entretien (identique pour tous)</span>` +
      `<input type='date' data-k='d' value='${E(k.d)}' oninput='ADG_GR.field(this)' onchange='ADG_GR.field(this, 1)'>` +
      `<input type='time' data-k='t' value='${E(k.t)}' oninput='ADG_GR.field(this)' onchange='ADG_GR.field(this, 1)'>` +
      `<input data-k='p' placeholder='Lieu précis (adresse, repère)' value='${E(k.p)}' oninput='ADG_GR.field(this)' onchange='ADG_GR.field(this, 1)'>` +
      `<details><summary>Aperçu du message</summary><pre style='white-space:pre-wrap;font:inherit;margin:8px 0'>${preview}</pre></details>` +
      `<div class='acts' style='flex-wrap:wrap;margin-top:10px'><button class='s' data-m='all' onclick='ADG_GR.all(this.dataset.m)'>☑ Tout sélectionner</button><button class='s' data-m='todo' onclick='ADG_GR.all(this.dataset.m)'>Ceux pas encore prévenus</button><button class='s' data-m='none' onclick='ADG_GR.all(this.dataset.m)'>Aucun</button></div>` +
      `<div>${body}</div>` +
      `<p class='mu'><small>${nSel} sélectionné(s) · ${todo} à prévenir</small></p>` +
      `<button class='ok' style='width:100%' onclick='ADG_GR.next()'>▶ Envoyer au suivant sur WhatsApp (${todo} restant${todo > 1 ? 's' : ''})</button>` +
      `<div class='acts' style='flex-wrap:wrap;margin-top:8px'><button class='s' onclick='ADG_GR.mail()'>✉ E-mail à tous (Cci)</button><button class='s' onclick='ADG_GR.copy()'>📋 Copier les numéros</button><button class='s' onclick='ADG_GR.vcf()'>📇 Contacts (.vcf)</button></div>` +
      `<p class='mu'><small>WhatsApp n'autorise pas l'envoi automatique à plusieurs personnes depuis un site. Pour un envoi réellement unique, téléchargez les contacts (.vcf), enregistrez-les dans votre téléphone, puis créez une liste de diffusion WhatsApp et collez le même message.</small></p></div>`;
  }

  const paint = () => { const b = $q('#grbox'); if (b) b.innerHTML = render(); };
  const filter = f => { g.bf = f; paint(); };
  const tick = el => { g.ck[el.dataset.id] = el.checked; paint(); };
  const all = m => { rows().forEach(a => { g.ck[a.id] = m === 'all' ? true : (m === 'todo' ? !a.interview_notified_at : false); }); paint(); };
  const field = (el, rp) => { g.bk[el.dataset.k] = el.value; if (rp) paint(); };

  async function markNotified(ids, iv) {
    const now = new Date().toISOString();
    const r = await sb.from('rt_attempts').update({ interview_at: iv.at.toISOString(), interview_place: iv.place, interview_notified_at: now }).in('id', ids);
    if (r.error) return alert(r.error.message);
    g.atts.forEach(a => { if (ids.indexOf(a.id) >= 0) { a.interview_at = iv.at.toISOString(); a.interview_place = iv.place; a.interview_notified_at = now; } });
    try { localStorage.setItem('adg_rt_iv', JSON.stringify({ t: g.bk.t, p: iv.place })); } catch (x) { /* ignore */ }
    paint();
  }

  function one(id) {
    const iv = ivChecked(); if (!iv) return;
    const a = g.atts.find(x => x.id === id); if (!a) return;
    window.open(waLink(a.phone, textFor(a, iv)), '_blank');
    markNotified([id], iv);
  }
  function next() {
    const sel = selected();
    if (!sel.length) return T('Sélectionnez au moins un candidat.');
    const a = sel.find(x => !x.interview_notified_at);
    if (!a) return T('Tous les candidats sélectionnés ont déjà été prévenus (le bouton 💬 permet de renvoyer).');
    one(a.id);
  }

  async function copy() {
    const sel = selected();
    if (!sel.length) return alert('Sélectionnez au moins un candidat.');
    const txt = sel.map(a => a.phone).join(', ');
    try { await navigator.clipboard.writeText(txt); T(sel.length + ' numéro(s) copié(s)'); } catch (e) { prompt('Copiez les numéros :', txt); }
  }

  function vcf() {
    const sel = selected();
    if (!sel.length) return alert('Sélectionnez au moins un candidat.');
    const v = sel.map(a => ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + a.full_name + ' (Answer Digital)', 'TEL;TYPE=CELL:' + a.phone].concat(a.email ? ['EMAIL:' + a.email] : [], ['END:VCARD']).join(NL)).join(NL);
    const u = URL.createObjectURL(new Blob([v], { type: 'text/vcard' }));
    const l = document.createElement('a'); l.href = u; l.download = 'candidats-retenus.vcf';
    document.body.appendChild(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }

  function mail() {
    const iv = ivChecked(); if (!iv) return;
    const sel = selected().filter(a => a.email);
    if (!sel.length) return alert(`Aucun candidat sélectionné n'a d'adresse e-mail.`);
    location.href = 'mailto:?bcc=' + sel.map(a => a.email).join(',') + '&subject=' + encodeURIComponent('Answer Digital — Convocation à l’entretien du ' + dateLong(iv.at)) + '&body=' + encodeURIComponent(textFor({}, iv, true));
    markNotified(sel.map(a => a.id), iv);
  }

  setInterval(() => {
    try {
      if (typeof tab !== 'undefined' && tab === 'grp' && !document.querySelector('.modal') && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) load().then(paint);
    } catch (e) { /* ignore */ }
  }, 30000);

  window.ADG_GR = {
    adminHtml: () => '<div id="grbox">' + (g.loaded ? render() : '<p class="mu">Chargement…</p>') + '</div>',
    adminMount: () => { load().then(paint); },
    filter, tick, all, field, one, next, copy, vcf, mail
  };
})();
