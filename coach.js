/* ADG Coach — onglet « Coach » : fil de messages (ambassadeurs, managers) et poste de pilotage du CEO.
   Chargé après l'application principale. Le coach lui-même tourne côté serveur (fonction adg-coach + Gemini). */
(function () {
  'use strict';
  const C = { mine: null, mineAt: 0, mineBusy: false, adm: null, admAt: 0, admBusy: false, busy: false, dirty: false };
  const KIND = { morning: '🌅 Message du jour', checkin: '📊 Point de la journée', peak: '⚡ Heure de pointe', evening: '🌙 Bilan du soir', broadcast: '📣 Message de la direction', digest: '🧾 Point pour le CEO' };
  const when = iso => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' });
  const isTyping = () => typeof typing === 'function' && typing();
  function rerender() {
    if (!me || tab !== 'coach' || isTyping()) return;
    if (me.role === 'admin') renderAdmin(); else if (me.role === 'manager') renderMgr(); else renderAmb();
  }
  async function errText(error) {
    let m = (error && error.message) || 'Erreur';
    try { const b = await error.context.json(); if (b && b.error) m = b.error; } catch (e) {}
    return m;
  }
  const card = (m, who) => `<div class='card'><h2>${KIND[m.kind] || '🧠 ADG Coach'}</h2><p style='margin:0 0 6px;white-space:pre-line'>${esc(m.body)}</p><small class='mu'>${when(m.created_at)}${who ? ' · ' + esc(who) : ''}</small></div>`;

  /* ---------- Ambassadeurs et managers : leurs messages du coach ---------- */
  async function loadMine() {
    if (C.mineBusy) return; C.mineBusy = true;
    try {
      const r = await sb.from('coach_messages').select('*').eq('recipient_id', me.id).order('created_at', { ascending: false }).limit(40);
      C.mine = r.error ? [] : (r.data || []);
      if (C.mine.some(m => !m.read)) sb.rpc('coach_mark_read').then(() => {});
    } catch (e) { C.mine = C.mine || []; }
    C.mineBusy = false; C.mineAt = Date.now(); rerender();
  }
  function userHtml() {
    if (C.mine === null || Date.now() - C.mineAt > 20000) loadMine();
    const list = C.mine || [];
    return `<div class='card'><h2>🧠 ADG Coach</h2><p class='mu' style='margin:0'><small>Votre coach vous écrit chaque jour : message du matin, points de la journée, heures de pointe, bilan du soir. Voici ses derniers messages.</small></p></div>` +
      (C.mine === null ? `<p class='mu'>Chargement…</p>` : list.length ? list.map(m => card(m)).join('') : `<div class='card'><p class='mu' style='margin:0'>Aucun message pour l’instant.</p></div>`);
  }

  /* ---------- CEO : poste de pilotage ---------- */
  async function loadAdm() {
    if (C.admBusy) return; C.admBusy = true;
    try {
      const [st, ord, msgs, ch, ks] = await Promise.all([
        sb.from('coach_settings').select('*').eq('id', 1).maybeSingle(),
        sb.from('coach_orders').select('*, universities(name)').order('send_at', { ascending: false }).limit(15),
        sb.from('coach_messages').select('*, profiles(full_name, role)').order('created_at', { ascending: false }).limit(40),
        sb.from('coach_chat').select('*').order('created_at', { ascending: false }).limit(40),
        sb.rpc('coach_key_status')]);
      C.adm = { s: st.data || null, orders: ord.data || [], msgs: msgs.data || [], chat: (ch.data || []).reverse(), key: ks.data === true };
    } catch (e) { C.adm = C.adm || { s: null, orders: [], msgs: [], chat: [], key: false }; }
    C.admBusy = false; C.admAt = Date.now(); rerender();
  }
  function adminHtml() {
    if (C.adm === null || (Date.now() - C.admAt > 60000 && !C.dirty)) loadAdm();
    const a = C.adm; if (!a) return `<div class='card'><p class='mu'>Chargement…</p></div>`;
    const s = a.s || {};
    const uni = (D.univ || []).map(u => `<option value='${u.id}'>${esc(u.name)}</option>`).join('');
    const dflt = new Date(Date.now() + 75 * 60000).toISOString().slice(0, 16);
    const chip = o => ({ sent: '✅ envoyé', pending: '🕒 programmé', sending: '⏳ en cours', cancelled: '✖ annulé', failed: '⚠️ échec' })[o.status] || o.status;
    const audTxt = o => ({ all: 'Tous', ambassadors: 'Ambassadeurs', managers: 'Managers' })[o.audience] || ('Équipe ' + ((o.universities && o.universities.name) || ''));
    const digests = a.msgs.filter(m => m.kind === 'digest').slice(0, 3);
    const feed = a.msgs.filter(m => m.kind !== 'digest').slice(0, 25);
    const chat = a.chat.length ? a.chat.map(c => `<div style='margin:8px 0;display:flex;justify-content:${c.role === 'user' ? 'flex-end' : 'flex-start'}'><div style='max-width:88%;padding:8px 11px;border-radius:12px;background:${c.role === 'user' ? 'var(--bd)' : 'var(--card)'};border:1px solid var(--bd);white-space:pre-line'>${esc(c.content)}</div></div>`).join('') : `<p class='mu'><small>Posez une question à votre coach, ou demandez-lui de transmettre un message à tous ou à une équipe à une heure précise.</small></p>`;
    setTimeout(() => { const el = $('#cc-chat'); if (el) el.scrollTop = el.scrollHeight; }, 50);
    return `<div class='card' oninput=coachDirty() onchange=coachDirty()><h2>⚙️ Réglages d’ADG Coach</h2>
      <p class='mu' style='margin:0 0 8px'><small>${a.key ? '✅ Clé Gemini enregistrée.' : '⚠️ Clé Gemini manquante : le coach ne peut pas écrire sans elle.'} La clé est stockée de façon sécurisée et n’est jamais réaffichée.</small></p>
      <span class='lb'>Clé API Gemini (Google AI Studio)</span><input id=cc-key type=password placeholder='AIza…' autocomplete=off><button class=s onclick=coachSaveKey()>Enregistrer la clé</button>
      <label style='display:block;margin:12px 0 4px'><input id=cc-en type=checkbox ${s.enabled ? 'checked' : ''} style='width:auto'> Coach actif (messages automatiques)</label>
      <label style='display:block;margin:4px 0'><input id=cc-su type=checkbox ${s.mute_sunday !== false ? 'checked' : ''} style='width:auto'> Aucun message automatique le dimanche</label>
      <span class='lb'>Modèle Gemini</span><input id=cc-mod value='${esc(s.model || 'gemini-flash-latest')}'>
      <div class='grid'><div><span class='lb'>Message du matin</span><input id=cc-m type=time value='${esc(s.morning_time || '07:00')}'></div><div><span class='lb'>Bilan du soir</span><input id=cc-e type=time value='${esc(s.evening_time || '18:30')}'></div></div>
      <span class='lb'>Points de la journée (heures, ex. 11, 15)</span><input id=cc-ci value='${(s.checkin_hours || []).join(', ')}'>
      <span class='lb'>Heures de pointe (laisser vide = automatique d’après vos ventes)</span><input id=cc-pk value='${(s.peak_hours || []).join(', ')}' placeholder='automatique'>
      <span class='lb'>Vos directives permanentes pour le coach (facultatif)</span><textarea id=cc-dir rows=3 placeholder='Ex. : insister sur la prospection avant midi, être très ferme sur les équipes sans vente.'>${esc(s.directives || '')}</textarea>
      <button class=p onclick=coachSaveSettings()>Enregistrer les réglages</button>
      <p class='mu' style='margin:10px 0 4px'><small>Tester maintenant (envoie de vrais messages) :</small></p>
      <div class='acts'><button class=s onclick=coachRun('morning')>🌅 Matin</button><button class=s onclick=coachRun('checkin')>📊 Point</button><button class=s onclick=coachRun('peak')>⚡ Pointe</button><button class=s onclick=coachRun('evening')>🌙 Soir</button></div></div>
    ${digests.length ? digests.map(m => card(m)).join('') : ''}
    <div class='card'><h2>💬 Parler à ADG Coach</h2><div id=cc-chat style='max-height:340px;overflow:auto'>${chat}</div>${C.busy ? `<p class='mu'><small>ADG Coach réfléchit…</small></p>` : ''}
      <textarea id=cc-msg rows=3 placeholder='Votre question, ou un message à faire passer (ex. : dis à l’équipe UNIKIN demain à 8h que…)'></textarea><button class=p onclick=coachSend()>Envoyer</button></div>
    <div class='card'><h2>🕒 Programmer un message</h2>
      <textarea id=cc-ot rows=3 placeholder='Le message à transmettre…'></textarea>
      <div class='grid'><div><span class='lb'>À qui</span><select id=cc-oa onchange=coachAud()><option value=all>Tout le monde</option><option value=ambassadors>Les ambassadeurs</option><option value=managers>Les managers</option><option value=team>Une équipe</option></select></div><div><span class='lb'>Rédaction</span><select id=cc-om><option value=exact>Tel quel</option><option value=coach>Rédigé par le coach</option></select></div></div>
      <select id=cc-ou style='display:none'><option value=''>— Choisir l’équipe —</option>${uni}</select>
      <span class='lb'>Quand (heure de Kinshasa)</span><input id=cc-od type=datetime-local value='${dflt}'>
      <button class=p onclick=coachSchedule()>Programmer</button>
      ${a.orders.length ? a.orders.map(o => `<div class='row'><div><b>${audTxt(o)}</b> · ${chip(o)}<br><small>${when(o.send_at)} — ${esc(String(o.instruction).slice(0, 110))}${o.result ? ' · ' + esc(o.result) : ''}</small></div>${o.status === 'pending' ? `<button class=s onclick=coachCancel('${o.id}')>Annuler</button>` : ''}</div>`).join('') : ''}</div>
    <div class='card'><h2>📜 Derniers messages envoyés</h2>${feed.length ? feed.map(m => `<div class='row'><div><b>${esc((m.profiles && m.profiles.full_name) || '—')}</b> · <small>${KIND[m.kind] || m.kind} · ${when(m.created_at)}</small><br><small style='white-space:pre-line'>${esc(m.body)}</small></div></div>`).join('') : `<p class='mu'>Aucun message pour l’instant.</p>`}</div>`;
  }

  /* ---------- Actions du CEO ---------- */
  const nums = v => String(v || '').split(',').map(x => parseInt(x.trim(), 10)).filter(x => x >= 0 && x <= 23);
  window.coachDirty = () => { C.dirty = true; };
  window.coachAud = () => { $('#cc-ou').style.display = $('#cc-oa').value === 'team' ? '' : 'none'; };
  window.coachSaveKey = async () => {
    const k = ($('#cc-key').value || '').trim(); if (!k) return alert('Collez d’abord la clé API Gemini.');
    const { error } = await sb.rpc('admin_set_coach_key', { p_key: k }); if (error) return alert(error.message);
    $('#cc-key').value = ''; C.dirty = false; toast('🔑 Clé enregistrée'); loadAdm();
  };
  window.coachSaveSettings = async () => {
    const { error } = await sb.rpc('admin_coach_save', { p_enabled: $('#cc-en').checked, p_model: $('#cc-mod').value.trim(), p_morning: $('#cc-m').value, p_checkins: nums($('#cc-ci').value), p_peaks: nums($('#cc-pk').value), p_evening: $('#cc-e').value, p_directives: $('#cc-dir').value, p_mute_sunday: $('#cc-su').checked });
    if (error) return alert(error.message);
    C.dirty = false; toast('✅ Réglages enregistrés'); loadAdm();
  };
  window.coachRun = async kind => {
    if (!confirm('Lancer ce message du coach maintenant ? Les ambassadeurs et managers concernés le recevront tout de suite.')) return;
    toast('ADG Coach rédige…');
    const { data, error } = await sb.functions.invoke('adg-coach', { body: { mode: 'run', kind } });
    if (error) return alert(await errText(error));
    toast('✅ ' + ((data && data.sent) || 0) + ' message(s) envoyé(s)'); loadAdm();
  };
  window.coachSend = async () => {
    const el = $('#cc-msg'), t = (el.value || '').trim(); if (!t || C.busy) return;
    C.busy = true; C.adm.chat = C.adm.chat.concat([{ role: 'user', content: t }]); el.value = ''; tab = 'coach'; renderAdmin();
    const { data, error } = await sb.functions.invoke('adg-coach', { body: { mode: 'chat', message: t } });
    C.busy = false;
    if (error) alert(await errText(error));
    else if (data && data.scheduled && data.scheduled.length) toast(data.scheduled.join(' · '));
    await loadAdm();
  };
  window.coachSchedule = async () => {
    const text = ($('#cc-ot').value || '').trim(), aud = $('#cc-oa').value, uni = $('#cc-ou').value || null, mode = $('#cc-om').value, at = $('#cc-od').value;
    if (!text) return alert('Écrivez le message à transmettre.');
    if (!at) return alert('Choisissez le jour et l’heure.');
    if (aud === 'team' && !uni) return alert('Choisissez l’équipe.');
    const send = new Date(at + ':00+01:00'); if (isNaN(send.getTime())) return alert('Date invalide.');
    const { error } = await sb.rpc('admin_coach_schedule', { p_text: text, p_mode: mode, p_audience: aud, p_university: aud === 'team' ? uni : null, p_send_at: send.toISOString() });
    if (error) return alert(error.message);
    $('#cc-ot').value = ''; C.dirty = false; toast('🕒 Message programmé'); loadAdm();
  };
  window.coachCancel = async id => { const { error } = await sb.rpc('admin_coach_cancel', { p_id: id }); if (error) return alert(error.message); toast('Message annulé'); loadAdm(); };

  window.ADG_COACH = { userHtml, adminHtml };
})();
