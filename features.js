/* ADG Ambassadeurs — fonctions ajoutées (chargé avant le script principal ; n'utilise D, me, sb… qu'au moment des appels).
   1) Le manager valide ses ambassadeurs ; la direction ADG voit leur nombre et leur identité enregistrée.
   2) Remise et reprise entre managers (nomination possible depuis une autre zone).
   3) QR code et lien de partage de l'application.
   Nécessite la migration sql/010_manager_valide_remise_reprise.sql (sans elle, seules les nominations directes sont impossibles : le reste de l'application fonctionne comme avant). */

/* ---------- La direction ADG : équipes des managers ---------- */
function zonesOf(m) { const z = (D.mz || []).filter(x => x.manager_id === m.id).map(x => x.university_id); return z.length ? z : (m.university_id ? [m.university_id] : []); }
function zoneName(id) { return ((Array.isArray(D.univ) && D.univ.find(u => u.id === id)) || {}).name || ''; }
function zonesLabel(m) { return zonesOf(m).map(zoneName).sort((a, b) => a.localeCompare(b)).join(', '); }
function holderOfUniv(uid) { return (D.mgrs || []).find(m => zonesOf(m).includes(uid)); }
function mgrOfUniv(uid) { return (D.mgrs || []).find(m => m.active && zonesOf(m).includes(uid)); }
function hasMgr(a) { return !!a.university_id && !!mgrOfUniv(a.university_id); }
function teamOf(m) { const z = zonesOf(m); return (D.ambs || []).filter(a => z.includes(a.university_id)); }
function nbTeam(m) {
  const t = teamOf(m), n = t.filter(a => a.stage === 'active').length, w = t.length - n;
  return n + ' ambassadeur' + (n > 1 ? 's' : '') + (w ? ' · ' + w + ' en cours de validation' : '');
}
function showTeamIdentity(mid) {
  const m = (D.mgrs || []).find(x => x.id === mid); if (!m) return;
  const t = teamOf(m), un = zonesLabel(m);
  const rows = t.map(a => `<div class='row'><div><b>${esc(a.full_name)}</b> ${a.is_chief ? '👑' : ''}<br><small><a href='${wa(a.phone)}' target='_blank'>${esc(a.phone)}</a> · ${esc(stageTxt[a.stage] || '')}${a.momo_number ? ' · ' + esc(a.momo_network || '') + ' ' + esc(a.momo_number) : ''}</small></div>${a.id_doc_path ? `<button class='s' data-id='${a.id}' onclick='closeModal();viewKyc(this.dataset.id)'>Identité</button>` : `<small class='mu'>pas de dossier</small>`}</div>`).join('');
  openModal(`<h2>👥 ${esc(m.full_name)} — ${esc(un)}</h2><p class='mu'>${esc(nbTeam(m))}. Identité enregistrée de chaque ambassadeur (lecture seule : c'est le manager qui valide).</p>${rows || `<p class='mu'>Aucun ambassadeur pour le moment.</p>`}<button class='s' style='width:100%;margin-top:10px' onclick='closeModal()'>Fermer</button>`);
}

/* ---------- Recherche dans les listes de zones (sans tenir compte des accents ni des majuscules) ---------- */
const normTxt = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function filterRows(q, sel) {
  const k = normTxt(q), rows = [...document.querySelectorAll(sel + ' [data-q]')];
  let n = 0;
  rows.forEach(r => { const ok = !k || r.getAttribute('data-q').includes(k); r.style.display = ok ? '' : 'none'; if (ok) n++; });
  const none = document.querySelector(sel + ' .noq'); if (none) none.style.display = rows.length && !n ? '' : 'none';
}
const zoneSearch = (sel, ph, val, extra) => `<input type='search' placeholder='${ph}' aria-label='${ph}' value='${esc(val || '')}' oninput="${extra || ''}filterRows(this.value,'${sel}')">`;
const noZoneFound = `<p class='mu noq' style='display:none'>Aucune zone ne correspond à la recherche.</p>`;

/* ---------- La direction ADG : les zones d'un manager (plusieurs possibles, un seul manager par zone) ---------- */
function pickZones(mid) {
  const m = (D.mgrs || []).find(x => x.id === mid); if (!m) return;
  const mine = zonesOf(m);
  const rows = (D.univ || []).filter(u => u.active || mine.includes(u.id)).map(u => {
    const h = holderOfUniv(u.id), taken = !!h && h.id !== mid;
    return `<label data-q='${esc(normTxt(u.name))}'><span style='display:flex;gap:10px;align-items:center;padding:7px 0'><input type='checkbox' class='zk' value='${u.id}' style='width:auto;margin:0;flex:none' ${mine.includes(u.id) ? 'checked' : ''} ${taken ? 'disabled' : ''}><span${taken ? " class='mu'" : ''}>${esc(u.name)}${taken ? ` <small>· ${esc(h.full_name)}</small>` : ''}</span></span></label>`;
  }).join('');
  openModal(`<h2>🏫 Zones de ${esc(m.full_name)}</h2><p class='mu'><small>Cochez une ou plusieurs zones. Une zone grisée a déjà un manager.</small></p>${zoneSearch('#zl', 'Rechercher une zone…')}<div id='zl' style='max-height:45vh;overflow:auto'>${rows}${noZoneFound}</div><button class='p' data-id='${mid}' onclick='saveZones(this.dataset.id)'>Enregistrer</button><button class='s' style='width:100%;margin-top:8px' onclick='closeModal()'>Annuler</button>`);
}
async function setZones(mid, ids) {
  const { error } = await sb.rpc('admin_set_manager_zones', { p_user: mid, p_univs: ids });
  if (error) { alert(error.message); return false; }
  toast('Zones du manager enregistrées'); await refresh(); return true;
}
async function saveZones(mid) {
  const ids = [...document.querySelectorAll('#zl .zk:checked')].map(x => x.value);
  if (await setZones(mid, ids)) closeModal();
}
async function removeZone(mid, uid) {
  const m = (D.mgrs || []).find(x => x.id === mid); if (!m) return;
  if (!confirm(`Retirer la zone « ${zoneName(uid)} » à ${m.full_name} ? Il reste manager de ses autres zones.`)) return;
  await setZones(mid, zonesOf(m).filter(z => z !== uid));
}

/* ---------- La direction ADG : changer un ambassadeur de zone ---------- */
function ambZoneCard() {
  const list = [...(D.ambs || [])].sort((a, b) => String(a.full_name).localeCompare(String(b.full_name)));
  if (!list.length) return '';
  if (F.azq) queueMicrotask(() => filterRows(F.azq, '#azl'));
  return `<div class='sec'>Zones des ambassadeurs (${list.length})</div><div class='card' id='azl'>${zoneSearch('#azl', 'Rechercher un ambassadeur ou une zone…', F.azq, 'F.azq=this.value;')}${list.map(a => { const z = zoneName(a.university_id) || 'Sans zone'; return `<div class='row' data-q='${esc(normTxt(a.full_name + ' ' + z))}'><div><b>${esc(a.full_name)}</b><br><small>${esc(z)}</small></div><div class='acts'><button class='s' data-id='${a.id}' onclick='pickAmbZone(this.dataset.id)'>🔁 Changer de zone</button></div></div>`; }).join('')}<p class='mu noq' style='display:none'>Aucun résultat.</p></div>`;
}
function pickAmbZone(id) {
  const a = (D.ambs || []).find(x => x.id === id); if (!a) return;
  const opt = (v, label, q) => `<label data-q='${esc(q)}'><span style='display:flex;gap:10px;align-items:center;padding:7px 0'><input type='radio' name='az' value='${v}' style='width:auto;margin:0;flex:none' ${v === (a.university_id || '') ? 'checked' : ''}><span>${label}</span></span></label>`;
  const rows = (D.univ || []).filter(u => u.active || u.id === a.university_id).map(u => { const h = holderOfUniv(u.id); return opt(u.id, esc(u.name) + (h ? ` <small class='mu'>· ${esc(h.full_name)}</small>` : ''), normTxt(u.name)); }).join('');
  openModal(`<h2>🔁 Zone de ${esc(a.full_name)}</h2>${zoneSearch('#azm', 'Rechercher une zone…')}<div id='azm' style='max-height:45vh;overflow:auto'>${rows}${opt('', 'Aucune zone', normTxt('Aucune zone'))}${noZoneFound}</div><button class='p' data-id='${id}' onclick='saveAmbZone(this.dataset.id)'>Enregistrer</button><button class='s' style='width:100%;margin-top:8px' onclick='closeModal()'>Annuler</button>`);
}
async function saveAmbZone(id) {
  const a = (D.ambs || []).find(x => x.id === id), sel = document.querySelector('#azm input[name=az]:checked');
  if (!a || !sel) return alert('Choisissez une zone.');
  const v = sel.value; if (v === (a.university_id || '')) return closeModal();
  if (!confirm(`Déplacer ${a.full_name} vers « ${v ? zoneName(v) : 'aucune zone'} » ?`)) return;
  const { error } = await sb.rpc('admin_set_university', { p_user: id, p_univ: v || null });
  if (error) return alert(error.message);
  closeModal(); toast('Zone de l’ambassadeur mise à jour'); await refresh();
}

/* ---------- La direction ADG : nommer un manager (direct s'il n'y en a pas, sinon remise et reprise) ---------- */
function univMgrHtml(u, mgr) {
  const hv = (D.hand || []).find(x => x.university_id === u.id);
  const h = `<p style='margin:4px 0'><b>Manager :</b> ${mgr ? esc(mgr.full_name) + (zonesOf(mgr).length > 1 ? ` <button class='s' data-id='${mgr.id}' data-u='${u.id}' onclick='removeZone(this.dataset.id, this.dataset.u)'>Retirer de cette zone</button>` : ` <button class='s' data-id='${mgr.id}' onclick='unsetMgr(this.dataset.id)'>Retirer</button>`) : `<span class='mu'>Aucun</span>`}</p>`;
  if (hv) {
    const due = r2(sum(unpaid((D.mled || []).filter(l => l.manager_id === hv.outgoing_id)), 'usd'));
    return h + `<div class='box'><small>🔁 Remise et reprise en cours</small><b>${esc(hv.outgoing_name)} → ${esc(hv.incoming_name)}</b><br><small>${hv.status === 'pending' ? 'En attente de la remise par le manager sortant' : 'Remise faite : en attente de la reprise par le successeur'}</small>${due > 0 ? `<br><small class='down'>⚠️ Gains non payés du manager sortant : ${usd(due)}. Payez-les (onglet 💰 Paie) avant la reprise.</small>` : ''}<div class='acts'><button class='ko' data-id='${hv.id}' onclick='cancelHandover(this.dataset.id)'>Annuler la remise</button></div></div>`;
  }
  const opts = (D.ambs || []).filter(a => a.stage === 'active' && a.active && (!mgr || a.id !== mgr.id)).map(a => `<option value='${a.id}'>${esc(a.full_name)} — ${esc(((D.univ || []).find(x => x.id === a.university_id) || {}).name || 'sans zone')}</option>`).join('');
  const inPost = mgr ? '' : (D.mgrs || []).filter(m => m.active).map(m => `<option value='m:${m.id}'>${esc(m.full_name)} — manager (ajouter cette zone)</option>`).join('');
  return h + `<div style='display:flex;gap:6px'><select id='mp-${u.id}' style='margin:0'><option value=''>— Choisir la personne —</option>${inPost}${opts}</select><button class='ok' data-id='${u.id}' data-m='${mgr ? 1 : 0}' onclick='startHandover(this.dataset.id, this.dataset.m == 1)'>${mgr ? 'Remplacer' : 'Nommer'}</button></div>${mgr ? `<p class='mu' style='margin:4px 0 0'><small>Un manager est déjà en poste : le remplacement se fait par remise et reprise entre les deux personnes. La personne peut venir d'une autre zone.</small></p>` : ''}`;
}
async function startHandover(uid, hasM) {
  const sel = $('#mp-' + uid), pid = sel && sel.value;
  if (!pid) return alert('Choisissez la personne à nommer.');
  if (pid.startsWith('m:')) { const m = (D.mgrs || []).find(x => x.id === pid.slice(2)); if (m) await setZones(m.id, zonesOf(m).concat(uid)); return; }
  const p = (D.ambs || []).find(a => a.id === pid), un = ((D.univ || []).find(x => x.id === uid) || {}).name || '';
  const q = hasM
    ? `Remplacer le manager de « ${un} » par ${p.full_name} ? Le manager actuel fera la remise, puis ${p.full_name} fera la reprise. Tant que la reprise n'est pas faite, rien ne change.`
    : `Nommer ${p.full_name} manager de « ${un} » ? Il n'y a pas de manager : cette personne prend le relais tout de suite.`;
  if (!confirm(q)) return;
  const { data, error } = await sb.rpc('admin_start_handover', { p_univ: uid, p_user: pid });
  if (error) return alert(/duplicate|unique/i.test(error.message) ? 'Une remise et reprise est déjà en cours pour cette zone.' : error.message);
  toast(data === 'direct' ? 'Manager nommé : il prend le relais directement' : 'Remise et reprise lancée : les deux personnes sont prévenues');
  await refresh();
}
async function cancelHandover(id) {
  if (!confirm(`Annuler cette remise et reprise ? Le manager actuel reste en poste.`)) return;
  const { error } = await sb.rpc('admin_cancel_handover', { p_id: id });
  if (error) return alert(error.message);
  toast('Remise et reprise annulée'); await refresh();
}

/* ---------- Manager sortant (remise) et successeur (reprise) ---------- */
function handoverMgrHtml() {
  const hs = D.hand || [];
  const out = hs.find(h => h.outgoing_id === me.id && (h.status === 'pending' || h.status === 'handed'));
  const got = hs.find(h => h.incoming_id === me.id && h.status === 'done' && h.done_at && Date.now() - new Date(h.done_at).getTime() < 30 * 86400000);
  let x = '';
  if (out && out.status === 'pending') x += `<div class='card' style='border-color:var(--ac)'><h2>🔁 Remise et reprise</h2><p style='margin:0 0 8px'>La direction ADG a désigné <b>${esc(out.incoming_name)}</b> pour vous succéder comme manager de <b>${esc(out.university_name)}</b>. Laissez-lui une note de passation, puis confirmez la remise.</p><p class='mu' style='margin:0 0 8px'><small>Votre successeur reprendra l'équipe, ses ventes, ses objectifs et l'historique des consignes. Vos gains, paiements, dettes, numéro mobile money et notifications restent privés. Vous redeviendrez ambassadeur.</small></p><textarea id='hnote' rows='3' maxlength='1000' placeholder='Note de passation (optionnel) : ambassadeurs à suivre, points importants…'></textarea><p class='err' id='herr'></p><button class='p' data-id='${out.id}' onclick='giveHandover(this.dataset.id)'>Confirmer la remise</button></div>`;
  if (out && out.status === 'handed') x += `<div class='card'><h2>🔁 Remise faite</h2><p style='margin:0'>En attente de la reprise par <b>${esc(out.incoming_name)}</b>. Vous restez manager jusque-là.</p></div>`;
  if (got) x += `<div class='card'><h2>🔁 Passation de ${esc(got.outgoing_name)}</h2><p style='margin:0;white-space:pre-line'>${got.note ? esc(got.note) : `<span class='mu'>Aucune note de passation.</span>`}</p></div>`;
  return x;
}
function handoverAmbHtml() {
  const h = (D.hand || [])[0]; if (!h) return '';
  if (h.status === 'pending') return `<div class='card' style='border-color:var(--ac)'><h2>🔁 Vous allez devenir manager</h2><p style='margin:0'>La direction ADG vous a désigné(e) pour succéder à <b>${esc(h.outgoing_name)}</b> comme manager de <b>${esc(h.university_name)}</b>. Vous serez prévenu(e) dès que la remise sera faite.</p></div>`;
  return `<div class='card' style='border-color:var(--ac)'><h2>🔁 Reprise de ${esc(h.university_name)}</h2><p style='margin:0 0 6px'><b>${esc(h.outgoing_name)}</b> vous a fait la remise.</p>${h.note ? `<div class='box'><small>Note de passation</small><span style='white-space:pre-line'>${esc(h.note)}</span></div>` : ''}<p class='mu' style='margin:0 0 8px'><small>En reprenant, vous devenez manager : vous validez les nouveaux ambassadeurs et suivez l'équipe, ses ventes et ses objectifs. Vos données personnelles restent privées.</small></p><p class='err' id='herr'></p><button class='p' data-id='${h.id}' onclick='takeHandover(this.dataset.id)'>Reprendre la gestion</button></div>`;
}
async function giveHandover(id) {
  const er = $('#herr'); if (er) er.textContent = '';
  if (!confirm(`Confirmer la remise ? Votre successeur pourra ensuite reprendre la gestion de l'équipe.`)) return;
  const { error } = await sb.rpc('handover_give', { p_id: id, p_note: (($('#hnote') || {}).value || '') });
  if (error) { if (er) er.textContent = errMsg(error); return; }
  toast('Remise confirmée : votre successeur est prévenu'); await refresh();
}
async function takeHandover(id) {
  const er = $('#herr'); if (er) er.textContent = '';
  if (!confirm(`Reprendre la gestion de l'équipe ? Vous deviendrez manager.`)) return;
  const { error } = await sb.rpc('handover_take', { p_id: id });
  if (error) { if (er) er.textContent = errMsg(error); return; }
  toast('Vous êtes maintenant manager 🎉'); boot();
}

/* ---------- QR code et lien de partage de l'application ---------- */
/* Page de téléchargement de l'application (Android : APK ; iPhone : ajout à l'écran d'accueil), ouverte par le QR code et le lien de partage. */
const DL_URL = 'https://www.answerhouse.net/adg';
function appLink() { return DL_URL; }
function openShare() {
  closeShare();
  const url = appLink(); let qr = '';
  try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createImgTag(8, 3, 'QR code'); } catch (e) { qr = ''; }
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'shm';
  m.innerHTML = `<div style='text-align:center'><h2>📲 Partager l'application</h2><p class='mu' style='margin:0 0 8px'>Scannez ce QR code ou envoyez le lien : la personne arrive sur la page de téléchargement (Android : bouton pour télécharger et installer l'application ; iPhone : ajout à l'écran d'accueil).</p><div class='qr'>${qr || `<p class='mu'>QR code indisponible (connexion ?) : utilisez le lien ci-dessous.</p>`}</div><div class='box' style='word-break:break-all;margin-top:10px'><small>Lien de téléchargement</small><b style='font-size:14px'>${esc(url)}</b></div><div class='acts' style='justify-content:center'><button class='p' style='width:auto' onclick='copyAppLink()'>Copier le lien</button><button class='s' onclick='shareAppLink()'>Partager…</button></div><button class='s' style='width:100%;margin-top:10px' onclick='closeShare()'>Fermer</button></div>`;
  document.body.appendChild(m);
}
function closeShare() { const m = $('#shm'); if (m) m.remove(); }
async function copyAppLink() {
  try { await navigator.clipboard.writeText(appLink()); toast('Lien copié'); }
  catch (e) { prompt('Copiez ce lien :', appLink()); }
}
async function shareAppLink() {
  const url = appLink(), txt = `Installe l'application ADG Ambassadeurs d'Answer Digital`;
  if (navigator.share) { try { await navigator.share({ title: 'ADG Ambassadeurs', text: txt, url }); } catch (e) {} }
  else window.open('https://wa.me/?text=' + encodeURIComponent(txt + ' : ' + url), '_blank');
}
