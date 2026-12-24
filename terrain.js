/* ADG — Suivi terrain des managers : pointage avec selfie en direct (sans GPS), contrôles aléatoires, contacts qualifiés,
   pistes confiées aux ambassadeurs, accompagnements confirmés par les ambassadeurs, tableau de contrôle de la direction ADG. */
(function () {
  'use strict';
  const C = { m: null, mAt: 0, mBusy: false, a: null, aAt: 0, aBusy: false, ad: null, adAt: 0, adBusy: false, day: null, dirty: false };
  const INT = { hot: '🔥 Chaud', warm: '🌤️ Tiède', cold: '❄️ Froid' };
  const hh = iso => iso ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' }) : '—';
  const sd = d => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', timeZone: 'UTC' }) : '—';
  const digits = p => String(p || '').split('').filter(ch => ch >= '0' && ch <= '9').join('').slice(-9);
  const isTyping = () => typeof typing === 'function' && typing();
  function rerender(t) {
    if (!me || tab !== t || isTyping()) return;
    if (me.role === 'admin') renderAdmin(); else if (me.role === 'manager') renderMgr(); else renderAmb();
  }
  const fail = e => { if (e && e.message !== 'annulé') alert((e && e.message) || String(e)); };
  function bars(lbl, r, t, sub) {
    const p = t > 0 ? pct(r, t) : 0;
    return `<div style='margin:10px 0 4px'><div style='display:flex;justify-content:space-between'><span>${lbl}</span><b>${r} / ${t} <small class='${p >= 100 ? 'up' : 'mu'}'>${p}%</small></b></div>${bar(p)}${sub ? `<small class='mu'>${sub}</small>` : ''}</div>`;
  }

  /* ---------- Selfie pris en direct (aucune photo de la galerie) ---------- */
  function snap(title) {
    return new Promise((resolve, reject) => {
      const w = document.createElement('div');
      w.style.cssText = 'position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:14px';
      w.innerHTML = `<div style='background:var(--card,#fff);color:var(--tx,#111);border-radius:14px;padding:14px;width:100%;max-width:420px'><h2 style='margin:0 0 8px'>${title}</h2><video playsinline autoplay muted style='width:100%;border-radius:12px;background:#000;transform:scaleX(-1)'></video><p class='mu' style='margin:6px 0'><small>Selfie pris en direct avec la caméra : aucune photo de la galerie n’est acceptée.</small></p><div class='acts'><button class=p data-a=ok>📸 Prendre le selfie</button><button class=s data-a=no>Annuler</button></div></div>`;
      document.body.appendChild(w);
      const v = w.querySelector('video'); let stream = null;
      const done = () => { try { if (stream) stream.getTracks().forEach(t => t.stop()); } catch (e) { /* ignore */ } w.remove(); };
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
        .then(s => { stream = s; v.srcObject = s; })
        .catch(() => { done(); reject(new Error('Caméra refusée ou indisponible : autorisez la caméra pour pointer.')); });
      w.querySelector('[data-a=no]').onclick = () => { done(); reject(new Error('annulé')); };
      w.querySelector('[data-a=ok]').onclick = () => {
        if (!v.videoWidth) return;
        const cw = Math.min(640, v.videoWidth), ch = Math.round(cw * v.videoHeight / v.videoWidth), c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        const x = c.getContext('2d'); x.drawImage(v, 0, 0, cw, ch);
        x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, ch - 28, cw, 28); x.fillStyle = '#fff'; x.font = '14px sans-serif';
        x.fillText(me.full_name + ' · ' + new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Kinshasa' }), 8, ch - 9);
        c.toBlob(b => { done(); if (b) resolve(b); else reject(new Error('Selfie impossible')); }, 'image/jpeg', 0.7);
      };
    });
  }
  /* Position GPS obligatoire : l'espace selfie ne s'ouvre qu'après acceptation, la position part avec la photo (invisible pour le manager) */
  let POS = null;
  const posArgs = () => POS ? { p_lat: POS.lat, p_lng: POS.lng, p_acc: POS.acc } : {};
  function askPosition(title) {
    return new Promise((resolve, reject) => {
      const w = document.createElement('div');
      w.style.cssText = 'position:fixed;inset:0;z-index:95;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:14px';
      w.innerHTML = `<div style='background:var(--card,#fff);color:var(--tx,#111);border-radius:14px;padding:14px;width:100%;max-width:420px'><h2 style='margin:0 0 8px'>${title}</h2><p style='margin:0 0 8px'>📍 Pour ouvrir le selfie, vous devez d’abord accepter d’envoyer votre position. Elle sera transmise à la direction ADG avec votre photo.</p><p data-m style='margin:6px 0'></p><div class='acts'><button class=p data-a=ok>📍 Accepter et partager ma position</button><button class=s data-a=no>Annuler</button></div></div>`;
      document.body.appendChild(w);
      const msg = w.querySelector('[data-m]'), ok = w.querySelector('[data-a=ok]');
      const close = () => w.remove();
      w.querySelector('[data-a=no]').onclick = () => { close(); reject(new Error('annulé')); };
      const HELP = 'Position bloquée par le navigateur. Pour l’autoriser : appuyez sur ⋮ (ou sur le cadenas) → Paramètres du site → Localisation → Autoriser, puis revenez ici : la vérification se relance toute seule.';
      let tries = 0, busy = false;
      const fail = txt => { busy = false; ok.disabled = false; ok.textContent = '🔄 Réessayer'; msg.style.color = '#c0392b'; msg.textContent = txt; };
      const run = () => {
        if (busy) return;
        if (!navigator.geolocation) { fail('Localisation indisponible sur cet appareil : le selfie ne peut pas être envoyé.'); return; }
        busy = true; tries++; ok.disabled = true; msg.style.color = ''; msg.textContent = 'Localisation en cours… (essai ' + tries + ')';
        const got = p => { busy = false; close(); resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); };
        navigator.geolocation.getCurrentPosition(got, err => {
          if (err && err.code === 1) { fail(HELP); return; }
          navigator.geolocation.getCurrentPosition(got, () => fail('Position introuvable. Activez la localisation du téléphone, placez-vous à découvert, puis appuyez sur Réessayer.'), { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 });
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
      };
      const retryable = () => w.isConnected && !busy && ok.textContent.indexOf('Réessayer') >= 0;
      const onVis = () => { if (!w.isConnected) { document.removeEventListener('visibilitychange', onVis); return; } if (!document.hidden && retryable()) run(); };
      document.addEventListener('visibilitychange', onVis);
      try {
        navigator.permissions.query({ name: 'geolocation' }).then(st => {
          if (st.state === 'denied') fail(HELP);
          st.onchange = () => { if (st.state !== 'denied' && retryable()) run(); };
        }).catch(() => { /* API absente : on s’en passe */ });
      } catch (e) { /* ignore */ }
      ok.onclick = run;
    });
  }
  async function shot(kind, title) {
    POS = null;
    POS = await askPosition(title);
    const blob = await snap(title);
    const path = me.id + '/' + todayK() + '/' + kind + '-' + Date.now() + '.jpg';
    const r = await sb.storage.from('field-selfies').upload(path, blob, { contentType: 'image/jpeg' });
    if (r.error) throw new Error('Envoi du selfie impossible : ' + r.error.message);
    return path;
  }

  /* ---------- Manager : onglet Terrain ---------- */
  async function loadM() {
    if (C.mBusy) return; C.mBusy = true;
    try { const r = await sb.rpc('field_state'); C.m = r.error ? { error: r.error.message } : (r.data || { none: true }); } catch (e) { C.m = { error: 'Chargement impossible' }; }
    C.mBusy = false; C.mAt = Date.now(); rerender('field');
  }
  function mgrHtml() {
    if (C.m === null || Date.now() - C.mAt > 20000) loadM();
    const S = C.m; if (!S) return `<div class='card'><p class='mu'>Chargement…</p></div>`;
    if (S.error) return `<div class='card'><p class='mu'>${esc(S.error)}</p></div>`;
    if (S.none) return `<div class='card'><p class='mu'>Réservé aux managers.</p></div>`;
    const t = S.today, per = S.periods || {}, st = S.settings || {}, list = S.contacts || [], checks = S.checks || [], team = S.team || [];
    const now = Date.now(), pend = checks.find(c => c.status === 'pending' && c.notified_at && new Date(c.expires_at) > now);
    const ok = checks.filter(c => c.status === 'done').length, ms = checks.filter(c => c.status === 'missed').length;
    let day;
    if (S.is_sunday) day = `<p style='margin:0'>Dimanche : jour de repos, pas de pointage.</p>`;
    else if (!t) day = `<p style='margin:0 0 8px'>Vous n’avez pas encore pointé aujourd’hui.</p><button class=p onclick=fieldIn()>📸 Je commence ma journée</button>`;
    else if (!t.out_at) day = `<p style='margin:0 0 6px'>✅ Arrivé à <b>${hh(t.in_at)}</b> · contrôles réussis : ${ok}${ms ? ' · manqués : ' + ms : ''}</p>${pend ? `<button class=p onclick=fieldCheck('${pend.id}')>📍 Contrôle de présence : répondre avec un selfie</button>` : ''}<span class='lb'>Rapport de fin de journée</span><textarea id=fr-rep rows=3 placeholder='Ce que vous avez fait, ce qui a bloqué, votre plan de demain'></textarea><button class=s onclick=fieldOut()>🏁 Terminer ma journée (selfie)</button>`;
    else day = `<p style='margin:0'>🏁 Journée terminée à <b>${hh(t.out_at)}</b>. Contrôles réussis : ${ok}${ms ? ' · manqués : ' + ms : ''}.</p>`;
    const targets = `<div class='card'><h2>🎯 Mes contacts qualifiés</h2>${per.day_target ? `<p style='margin:0 0 4px;font-weight:600'>Aujourd’hui : ${per.day_target} contact(s) qualifié(s) minimum.</p>` + bars('Aujourd’hui', per.day_reached, per.day_target) : ''}${per.week_target ? bars('Semaine', per.week_reached, per.week_target) : ''}${bars('Mois de travail', per.cycle_reached, per.cycle_target, 'Du ' + sd(per.cycle_start) + ' au ' + sd(per.cycle_end) + (per.over > 0 ? ' · 🎯 dépassement : +' + per.over : ''))}<details style='margin-top:8px'><summary>Qu’est-ce qu’un contact qualifié ?</summary><small class='mu'>Une personne compte seulement si : 1) c’est une vraie personne rencontrée (ni ambassadeur, ni client déjà abonné) ; 2) vous lui avez présenté l’application ; 3) vous avez noté son prénom et son vrai numéro de téléphone (un numéro ne peut être enregistré qu’une fois) ; 4) vous avez noté son intérêt, sa note de 1 à 5 et sa remarque ; 5) la fiche est saisie le jour même. Des rappels au hasard vérifient que les contacts sont réels : un contact non confirmé est rejeté et ne compte plus.</small></details></div>`;
    const form = (t && !t.out_at) ? `<div class='card'><h2>➕ Nouveau contact qualifié</h2><div class='grid'><div><span class='lb'>Prénom</span><input id=fc-n autocomplete=off></div><div><span class='lb'>Téléphone</span><input id=fc-p type=tel autocomplete=off></div></div><span class='lb'>Lieu</span><input id=fc-l placeholder='Ex. : campus, faculté de droit, arrêt de bus' autocomplete=off><div class='grid'><div><span class='lb'>Intérêt</span><select id=fc-i><option value=hot>🔥 Chaud</option><option value=warm selected>🌤️ Tiède</option><option value=cold>❄️ Froid</option></select></div><div><span class='lb'>Note de l’application</span><select id=fc-r><option value=5>5 ★</option><option value=4>4 ★</option><option value=3 selected>3 ★</option><option value=2>2 ★</option><option value=1>1 ★</option></select></div></div><span class='lb'>Ce que la personne a dit de l’application</span><textarea id=fc-c rows=2></textarea><button class=p onclick=fieldAdd()>Enregistrer le contact</button></div>` : (S.is_sunday ? '' : `<div class='card'><p class='mu' style='margin:0'><small>Pointez en début de journée pour enregistrer des contacts.</small></p></div>`);
    const opts = team.map(a => `<option value='${a.id}'>${esc(a.name)}</option>`).join('');
    const rows = list.map(c => {
      const chip = c.status === 'verified' ? '✅ vérifié' : c.status === 'rejected' ? '❌ rejeté' : '⏳ à vérifier';
      let lead = '';
      if (c.status !== 'rejected') {
        if (c.assigned_to) lead = `<br><small class='mu'>Confié à ${esc(c.assigned_name || '')} · ${({ new: 'à contacter', contacted: 'contacté', won: '🏆 gagnée', lost: 'perdue' })[c.lead_status] || ''}</small>`;
        else if (c.interest !== 'cold' && opts) lead = `<div class='acts' style='margin-top:6px'><select id=fa-${c.id}>${opts}</select><button class=s onclick=fieldAssign('${c.id}')>Confier cette piste</button></div>`;
      }
      return `<div class='row'><div><b>${esc(c.first_name)}</b> · ${esc(c.phone)}<br><small class='mu'>${INT[c.interest]} · ${c.rating}★ · ${esc(c.place || '')} · ${chip}</small><br><small>${esc(c.comment)}</small>${lead}</div></div>`;
    }).join('');
    const contactsCard = `<div class='card'><h2>📋 Mes contacts du jour (${list.length})</h2>${rows || `<p class='mu' style='margin:0'><small>Aucun contact pour l’instant.</small></p>`}</div>`;
    const acc = (S.accomp || []).map(x => `<div class='row'><div><b>${esc(x.ambassador)}</b> · ${({ pending: '⏳ en attente de sa confirmation', confirmed: '✅ confirmé par l’ambassadeur', denied: '❌ démenti' })[x.status] || ''}</div></div>`).join('');
    const accCard = (t && !t.out_at) ? `<div class='card'><h2>🤝 Accompagnement d’un ambassadeur</h2><p class='mu' style='margin:0 0 6px'><small>Objectif : ${st.accomp_per_day || 1} par jour. L’ambassadeur doit le confirmer dans son application.</small></p>${opts ? `<div class='acts'><select id=fo-a>${opts}</select><button class=s onclick=fieldAcc()>J’étais avec cet ambassadeur</button></div>` : `<p class='mu'><small>Aucun ambassadeur dans votre équipe.</small></p>`}${acc}</div>` : '';
    const leads = `<div class='card'><small class='mu'>Pistes confiées à votre équipe (30 jours) : ${S.leads_30d || 0} · gagnées : ${S.leads_won_30d || 0}</small></div>`;
    return `<div class='card'><h2>📍 Ma journée de terrain</h2>${day}</div>` + targets + form + contactsCard + accCard + leads;
  }
  window.fieldIn = async () => { try { const p = await shot('in', '📸 Selfie de début de journée'); const { error } = await sb.rpc('field_check_in', { p_selfie: p, ...posArgs() }); if (error) throw error; toast('✅ Journée commencée'); loadM(); } catch (e) { fail(e); } };
  window.fieldCheck = async id => { try { const p = await shot('check', '📍 Contrôle de présence'); const { error } = await sb.rpc('field_check_done', { p_check: id, p_selfie: p, ...posArgs() }); if (error) throw error; toast('✅ Contrôle réussi'); poll(); loadM(); } catch (e) { fail(e); } };
  window.fieldOut = async () => {
    const rep = ($('#fr-rep').value || '').trim();
    if (rep.length < 15) return alert('Rapport trop court : dites ce que vous avez fait, ce qui a bloqué et votre plan de demain.');
    try { const p = await shot('out', '🏁 Selfie de fin de journée'); const { error } = await sb.rpc('field_check_out', { p_selfie: p, p_report: rep, ...posArgs() }); if (error) throw error; toast('🏁 Journée terminée'); loadM(); } catch (e) { fail(e); }
  };
  window.fieldAdd = async () => {
    const { error } = await sb.rpc('field_add_contact', { p_first: $('#fc-n').value, p_phone: $('#fc-p').value, p_place: $('#fc-l').value, p_interest: $('#fc-i').value, p_rating: +$('#fc-r').value, p_comment: $('#fc-c').value });
    if (error) return alert(error.message);
    toast('✅ Contact enregistré'); C.mAt = 0; loadM();
  };
  window.fieldAssign = async id => { const { error } = await sb.rpc('field_assign', { p_contact: id, p_amb: $('#fa-' + id).value }); if (error) return alert(error.message); toast('📍 Piste confiée'); loadM(); };
  window.fieldAcc = async () => { const { error } = await sb.rpc('field_accomp_declare', { p_amb: $('#fo-a').value }); if (error) return alert(error.message); toast('🤝 En attente de confirmation'); loadM(); };

  /* Bandeau d’alerte dès qu’un contrôle de présence est en cours, où que soit le manager dans l’application */
  let bn = null;
  async function poll() {
    if (!me || me.role !== 'manager') return;
    try {
      const r = await sb.rpc('field_pending_check'), p = r.data;
      if (p && p.id) {
        if (!bn) { bn = document.createElement('div'); bn.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:70;background:#c0392b;color:#fff;padding:10px 12px;text-align:center;font-weight:600'; document.body.appendChild(bn); }
        bn.innerHTML = `📍 Contrôle de présence : selfie avant ${hh(p.expires_at)} <button class=p style='margin-left:8px' onclick=fieldCheck('${p.id}')>Répondre</button>`;
      } else if (bn) { bn.remove(); bn = null; }
    } catch (e) { /* ignore */ }
  }
  setInterval(poll, 30000); setTimeout(poll, 4000);

  /* ---------- Ambassadeur : onglet Pistes ---------- */
  async function loadA() {
    if (C.aBusy) return; C.aBusy = true;
    try { const r = await sb.rpc('field_amb_state'); C.a = r.error ? { error: r.error.message } : (r.data || { accomp: [], leads: [] }); } catch (e) { C.a = { error: 'Chargement impossible' }; }
    C.aBusy = false; C.aAt = Date.now(); rerender('pistes');
  }
  function ambHtml() {
    if (C.a === null || Date.now() - C.aAt > 20000) loadA();
    const S = C.a; if (!S) return `<div class='card'><p class='mu'>Chargement…</p></div>`;
    if (S.error) return `<div class='card'><p class='mu'>${esc(S.error)}</p></div>`;
    const acc = (S.accomp || []).map(x => `<div class='row'><div><b>${esc(x.manager)}</b> dit qu’il était avec vous le ${sd(x.day)}<br><small class='mu'>${({ pending: '⏳ à confirmer', confirmed: '✅ confirmé', denied: '❌ démenti' })[x.status] || ''}</small>${x.status === 'pending' ? `<div class='acts' style='margin-top:6px'><button class=p onclick=fieldAccAns('${x.id}',true)>✅ Oui, il était avec moi</button><button class=s onclick=fieldAccAns('${x.id}',false)>❌ Non</button></div>` : ''}</div></div>`).join('');
    const leads = (S.leads || []).map(c => `<div class='row'><div><b>${esc(c.first_name)}</b> · <a href='tel:+243${digits(c.phone)}'>${esc(c.phone)}</a> · <a href='https://wa.me/243${digits(c.phone)}'>WhatsApp</a><br><small class='mu'>${INT[c.interest] || ''} · ${esc(c.place || '')} · piste de ${esc(c.manager)} · ${({ new: '⏳ à contacter', contacted: '📞 contacté', won: '🏆 gagnée', lost: 'perdue' })[c.lead_status] || ''}</small><br><small>${esc(c.comment)}</small>${c.lead_note ? `<br><small class='mu'>Votre note : ${esc(c.lead_note)}</small>` : ''}${c.lead_status === 'won' ? '' : `<div class='acts' style='margin-top:6px'><button class=s onclick=fieldLead('${c.id}','contacted')>📞 Je l’ai contacté</button><button class=s onclick=fieldLead('${c.id}','lost')>Perdue</button></div>`}</div></div>`).join('');
    return `<div class='card'><h2>📍 Pistes et accompagnements</h2><p class='mu' style='margin:0'><small>Les pistes chaudes que votre manager vous confie, et la confirmation de sa présence avec vous sur le terrain. Une piste devient « gagnée » dès que vous enregistrez la vente de ce client.</small></p></div>` +
      `<div class='card'><h2>🤝 Accompagnements</h2>${acc || `<p class='mu' style='margin:0'><small>Rien à confirmer.</small></p>`}</div>` +
      `<div class='card'><h2>🔥 Mes pistes</h2>${leads || `<p class='mu' style='margin:0'><small>Aucune piste pour l’instant.</small></p>`}</div>`;
  }
  window.fieldAccAns = async (id, ok) => { const { error } = await sb.rpc('field_accomp_answer', { p_id: id, p_ok: ok }); if (error) return alert(error.message); toast(ok ? '✅ Confirmé' : 'Démenti'); loadA(); };
  window.fieldLead = async (id, status) => {
    const note = prompt('Une note sur cette piste (facultatif) :', '');
    if (note === null) return;
    const { error } = await sb.rpc('field_lead_update', { p_contact: id, p_status: status, p_note: note });
    if (error) return alert(error.message);
    toast('Piste mise à jour'); loadA();
  };

  /* ---------- La direction ADG : tableau de contrôle du terrain ---------- */
  async function loadAd() {
    if (C.adBusy) return; C.adBusy = true; if (!C.day) C.day = todayK();
    try {
      const [ov, st, vf, pe] = await Promise.all([
        sb.rpc('admin_field_overview', { p_day: C.day }),
        sb.from('field_settings').select('*').eq('id', 1).maybeSingle(),
        sb.from('field_contacts').select('id, first_name, phone, place, comment, interest, rating, status, verify_note, profiles!field_contacts_manager_id_fkey(full_name)').eq('day', C.day).eq('verify_flag', true).order('created_at'),
        sb.from('profiles').select('id, full_name, role').in('role', ['manager', 'ambassador']).order('full_name')]);
      C.ad = { rows: ov.data || [], err: ov.error ? ov.error.message : null, s: st.data || {}, ver: vf.data || [], people: pe.data || [] };
    } catch (e) { C.ad = C.ad || { rows: [], err: 'Chargement impossible', s: {}, ver: [] }; }
    C.adBusy = false; C.adAt = Date.now(); rerender('terrain');
  }
  function hydrate() {
    document.querySelectorAll('img[data-sp]').forEach(async im => {
      if (im.dataset.ok) return; im.dataset.ok = '1';
      const r = await sb.storage.from('field-selfies').createSignedUrl(im.dataset.sp, 900);
      if (r.data && r.data.signedUrl) im.src = r.data.signedUrl;
    });
  }
  function mgrCard(r) {
    const t = r.day, c = r.contacts || {}, ck = r.checks || [], p = r.periods || {}, L = r.leads || {}, A = r.accomp || {};
    const ok = ck.filter(x => x.status === 'done').length, ms = ck.filter(x => x.status === 'missed').length, pe = ck.filter(x => x.status === 'pending').length;
    const present = t ? `✅ présent · arrivé à ${hh(t.in_at)}${t.out_at ? ' · parti à ' + hh(t.out_at) : ' · pas encore parti'}` : '❌ absent (pas de pointage)';
    const th = []; if (t && t.in_selfie) th.push(['Arrivée', t.in_selfie]); ck.forEach(x => { if (x.selfie) th.push(['Contrôle ' + hh(x.done_at), x.selfie]); }); if (t && t.out_selfie) th.push(['Départ', t.out_selfie]);
    const imgs = th.map(a => `<div style='display:inline-block;text-align:center;margin:4px 6px 0 0;vertical-align:top'><img data-sp='${esc(a[1])}' style='width:72px;height:96px;object-fit:cover;border-radius:8px;background:#ddd' onclick=fieldBig(this)><br><small class='mu'>${esc(a[0])}</small></div>`).join('');
    const valid = (c.total || 0) - (c.rejected || 0);
    return `<div class='card'><h2>${esc(r.name)} <small class='mu'>· ${esc(r.team || '')}</small></h2><div>${present}</div>
      <small class='mu'>Contrôles : ${ok} réussi(s), ${ms} manqué(s)${pe ? ', ' + pe + ' à venir' : ''}</small>${imgs ? `<div>${imgs}</div>` : ''}${(() => { const PL = { in: 'Arrivée', check: 'Contrôle', out: 'Départ' }; return (r.positions || []).length ? `<div style='margin-top:6px'>` + r.positions.map(q => `<small><a href='https://www.google.com/maps?q=${q.lat},${q.lng}' target=_blank rel=noopener>📍 ${PL[q.kind] || ''} ${hh(q.taken_at)}</a><span class='mu'> · ±${Math.round(q.accuracy || 0)} m</span></small>`).join('<br>') + `</div>` : (t ? `<div class='mu'><small>📍 Aucune position enregistrée</small></div>` : ''); })()}
      <div style='margin-top:8px'>Contacts qualifiés du jour : <b>${valid} / ${p.daily || 0}</b> <small class='mu'>(${c.declared || 0} à vérifier · ${c.verified || 0} vérifiés · ${c.rejected || 0} rejetés${c.avg_rating ? ' · note moyenne ' + c.avg_rating : ''})</small></div>
      <small class='mu'>Mois de travail : ${p.cycle_reached || 0} / ${p.cycle_target || 0}${p.over > 0 ? ' · 🎯 dépassement +' + p.over + ' (base de la PDT)' : ''} · pistes confiées ${L.assigned || 0} (gagnées ${L.won || 0}) · accompagnements confirmés ${A.confirmed || 0}${A.pending ? ' (' + A.pending + ' en attente)' : ''}${A.denied ? ', démenti(s) ' + A.denied : ''}</small><br>
      <small class='mu'>Ventes de son équipe ce jour : ${r.team_sales || 0} · jours pointés sur 7 : ${r.days_present_last7 || 0}</small>
      ${t && t.report ? `<p style='margin:8px 0 0;white-space:pre-line'><small><b>Rapport :</b> ${esc(t.report)}</small></p>` : ''}</div>`;
  }
  function adminHtml() {
    if (C.ad === null || (Date.now() - C.adAt > 60000 && !C.dirty)) loadAd();
    const a = C.ad; if (!a) return `<div class='card'><p class='mu'>Chargement…</p></div>`;
    if (!C.day) C.day = todayK();
    const s = a.s || {};
    const head = `<div class='card'><h2>📍 Terrain des managers</h2><span class='lb'>Jour affiché</span><input id=ft-d type=date value='${C.day}' onchange=fieldDay()>${a.err ? `<p style='color:#c0392b'>${esc(a.err)}</p>` : ''}</div>`;
    const cards = a.rows.length ? a.rows.map(mgrCard).join('') : `<div class='card'><p class='mu'>Aucun manager actif.</p></div>`;
    const vrows = (a.ver || []).map(c => `<div class='row'><div><b>${esc(c.first_name)}</b> · <a href='tel:+243${digits(c.phone)}'>${esc(c.phone)}</a> · <a href='https://wa.me/243${digits(c.phone)}'>WhatsApp</a><br><small class='mu'>Manager : ${esc((c.profiles && c.profiles.full_name) || '')} · ${esc(c.place || '')} · ${INT[c.interest] || ''} · ${c.rating}★ · ${({ declared: '⏳ à vérifier', verified: '✅ confirmé', rejected: '❌ rejeté' })[c.status] || ''}${c.verify_note ? ' · ' + esc(c.verify_note) : ''}</small><br><small>${esc(c.comment)}</small><div class='acts' style='margin-top:6px'><button class=s onclick=fieldVer('${c.id}','confirmed')>✅ Confirmé</button><button class=s onclick=fieldVer('${c.id}','denied')>❌ Faux</button><button class=s onclick=fieldVer('${c.id}','noanswer')>📵 Sans réponse</button></div></div></div>`).join('');
    const ver = `<div class='card'><h2>📞 Rappels à faire (contacts tirés au hasard)</h2><p class='mu' style='margin:0 0 8px'><small>Appelez ou écrivez à ces personnes : « Un manager vous a-t-il présenté l’application aujourd’hui ? ». Un contact « faux » est rejeté et retiré du compte du manager.</small></p><button class=s onclick=fieldDraw()>🎲 Tirer au sort les rappels du jour</button>${vrows}</div>`;
    const settings = `<details class='card' oninput=fieldDirty() onchange=fieldDirty()><summary><b>⚙️ Réglages du terrain</b></summary>
      <label style='display:block;margin:8px 0 4px'><input id=fs-en type=checkbox ${s.enabled === false ? '' : 'checked'} style='width:auto'> Suivi actif (contrôles et relances)</label>
      <label style='display:block;margin:4px 0'><input id=fs-su type=checkbox ${s.allow_sunday ? 'checked' : ''} style='width:auto' onchange=fieldSunday()> Autoriser le terrain le dimanche (pour tester)</label>
      <div class='grid'><div><span class='lb'>Contacts par jour</span><input id=fs-dc type=number value='${s.daily_contacts || 10}'></div><div><span class='lb'>Contrôles par jour</span><input id=fs-ck type=number value='${s.checks_per_day == null ? 3 : s.checks_per_day}'></div></div>
      <div class='grid'><div><span class='lb'>Contrôles à partir de</span><input id=fs-ws type=time value='${esc(s.window_start || '09:30')}'></div><div><span class='lb'>Jusqu’à</span><input id=fs-we type=time value='${esc(s.window_end || '16:30')}'></div></div>
      <div class='grid'><div><span class='lb'>Délai de réponse (minutes)</span><input id=fs-rm type=number value='${s.response_min || 15}'></div><div><span class='lb'>Relance si pas de pointage à</span><input id=fs-rt type=time value='${esc(s.reminder_time || '09:30')}'></div></div>
      <div class='grid'><div><span class='lb'>Accompagnements par jour</span><input id=fs-ac type=number value='${s.accomp_per_day == null ? 1 : s.accomp_per_day}'></div><div><span class='lb'>Contacts à rappeler (%)</span><input id=fs-vp type=number value='${s.verify_pct == null ? 20 : s.verify_pct}'></div></div>
      <button class=s onclick=fieldSaveSettings()>Enregistrer</button></details>`;
    const popts = (a.people || []).map(p => `<option value='${p.id}'>${esc(p.full_name)} (${p.role === 'manager' ? 'manager' : 'ambassadeur'})</option>`).join('');
    const tools = `<details class='card'><summary><b>🧹 Outils de test</b></summary><p class='mu' style='margin:8px 0'><small>Remet une personne à zéro après vos essais. Les selfies de test sont supprimés. Un compte qui a déjà reçu un salaire ne peut pas être réinitialisé côté rémunération.</small></p><span class='lb'>Personne</span><select id=ft-rp>${popts}</select><label style='display:block;margin:6px 0'><input id=ft-rt type=checkbox checked style='width:auto'> Terrain (pointages, selfies, contrôles, contacts, pistes, accompagnements)</label><label style='display:block;margin:6px 0'><input id=ft-rm type=checkbox style='width:auto'> Rémunération (comptage, stage, primes, programmations)</label><button class=s onclick=fieldReset()>🧹 Remettre cette personne à zéro</button></details>`;
    setTimeout(hydrate, 60);
    return head + cards + ver + settings + tools;
  }
  window.fieldDirty = () => { C.dirty = true; };
  window.fieldSunday = async () => {
    const { error } = await sb.rpc('admin_field_sunday', { p_on: $('#fs-su').checked });
    if (error) return alert(error.message);
    toast($('#fs-su').checked ? '✅ Terrain autorisé le dimanche (test)' : 'Dimanche : repos'); C.dirty = false; loadAd();
  };
  window.fieldDay = () => { C.day = $('#ft-d').value || todayK(); C.dirty = false; C.ad = null; loadAd(); };
  window.fieldBig = im => { const big = im.style.width === '100%'; im.style.width = big ? '72px' : '100%'; im.style.height = big ? '96px' : 'auto'; if (im.parentNode) im.parentNode.style.display = big ? 'inline-block' : 'block'; };
  window.fieldDraw = async () => { const { error } = await sb.rpc('admin_field_verify_list', { p_day: C.day }); if (error) return alert(error.message); toast('🎲 Rappels tirés au sort'); C.dirty = false; loadAd(); };
  window.fieldVer = async (id, res) => {
    const note = res === 'denied' ? prompt('Précision (facultatif) :', '') : '';
    if (note === null) return;
    const { error } = await sb.rpc('admin_field_verify', { p_contact: id, p_result: res, p_note: note || null });
    if (error) return alert(error.message);
    toast(res === 'confirmed' ? '✅ Contact confirmé' : res === 'denied' ? '❌ Contact rejeté' : '📵 Noté sans réponse'); loadAd();
  };
  window.fieldSaveSettings = async () => {
    const { error } = await sb.rpc('admin_field_settings_save', { p_enabled: $('#fs-en').checked, p_daily: +$('#fs-dc').value, p_checks: +$('#fs-ck').value, p_ws: $('#fs-ws').value, p_we: $('#fs-we').value, p_resp: +$('#fs-rm').value, p_remind: $('#fs-rt').value, p_accomp: +$('#fs-ac').value, p_verify: +$('#fs-vp').value });
    if (error) return alert(error.message);
    C.dirty = false; toast('✅ Réglages enregistrés'); loadAd();
  };

  window.fieldReset = async () => {
    const sel = $('#ft-rp'); if (!sel || !sel.value) return alert('Choisissez une personne.');
    const terrain = $('#ft-rt').checked, pay = $('#ft-rm').checked;
    if (!terrain && !pay) return alert('Cochez ce qu’il faut remettre à zéro.');
    const name = sel.options[sel.selectedIndex].text;
    if (!confirm('Remettre à zéro : ' + name + ' ?\n' + (terrain ? '• terrain (selfies supprimés)\n' : '') + (pay ? '• rémunération\n' : '') + 'Cette action est définitive.')) return;
    toast('Réinitialisation…');
    const { error } = await sb.functions.invoke('adg-reset', { body: { person_id: sel.value, terrain, pay } });
    if (error) { let m = error.message; try { const b = await error.context.json(); if (b && b.error) m = b.error; } catch (e) { /* ignore */ } return alert(m); }
    toast('🧹 ' + name + ' remis à zéro'); C.dirty = false; C.ad = null; C.m = null; C.a = null; loadAd();
  };

  window.ADG_FIELD = { mgrHtml, ambHtml, adminHtml };
})();
