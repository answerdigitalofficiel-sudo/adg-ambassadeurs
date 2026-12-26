/* ADG Bureau — organisation interne d'Answer Digital (direction, départements, équipes).
   Module construit À CÔTÉ de l'application ADG : non branché sur /index.html. Ouvrir /bureau/ pour le tester. */
(() => {
const CFG = { URL: 'https://kearpnvypzztnnltmrpp.supabase.co', KEY: 'sb_publishable_whfpzyuXH1Qup_q2h5wPdg_QY9uKqpA' };
const sb = window.supabase.createClient(CFG.URL, CFG.KEY);
window.sb = sb;
Object.defineProperty(window, 'me', { get: function () { return me; }, configurable: true });
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtD = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' }) : '—';
const fmtT = d => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const fc = n => Math.round(+n || 0).toLocaleString('fr-FR') + ' FC';
const wa = p => 'https://wa.me/' + String(p || '').replace(/\D/g, '');
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2));
const ROLE = { ceo: 'Président-fondateur AH', assistant: 'Assistant de direction', dept_head: 'Responsable de département', dept_member: 'Membre d\u2019équipe' };
const KIND = { commercial: 'Commercial & Marketing', finance: 'Administratif & Financier', clientele: 'Clientèle & Assistance', autre: 'Autre' };
const TKS = { open: 'Nouveau', answered: 'Répondu', contact_later: 'À recontacter', closed: 'Clos' };
const LOGO = (s = 32) => `<svg width="${s}" height="${s}" viewBox="0 0 325 325" aria-label="Answer Digital">${[[2,0,'#a3e635'],[3,0,'#bef264'],[4,0,'#bef264'],[1,1,'#4ade80'],[2,1,'#a3e635'],[3,1,'#a3e635'],[4,1,'#bef264'],[1,2,'#4ade80'],[2,2,'#4ade80'],[3,2,'#a3e635'],[0,3,'#2dd4bf'],[1,3,'#2dd4bf'],[2,3,'#4ade80'],[0,4,'#22d3ee']].map(([c, r, f]) => `<rect x="${c * 67}" y="${r * 67}" width="58" height="58" rx="13" fill="${f}"/>`).join('')}</svg>`;

let ext = [], targets = [], grants = [], adminProf = false, openTk = 0;
let me = null, depts = [], dir = [], settings = { pay_enabled: false }, tab = 'home', sub = null, conv = null, msgs = [], reads = {}, chan = null, pollT = null, flt = {};
window.BU_ME = () => me && Object.assign({ department: (depts.find(d => d.id === me.department_id) || {}).name, role_label: ROLE[me.bureau_role] }, me);
const isDir = () => me && (me.bureau_role === 'ceo' || me.bureau_role === 'assistant');
const myDept = () => depts.find(d => d.id === me.department_id);
const myKind = () => (myDept() || {}).kind;
const hasKind = k => k === 'clientele' ? myKind() === 'clientele' : (isDir() || myKind() === k);
const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data; };
const errT = e => (e && e.message) || 'Une erreur est survenue.';
const act = async (fn, ok) => { try { await fn(); if (ok) toast(ok); } catch (e) { alert(errT(e)); } };
function toast(m) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 5000); }
async function signed(p) { if (!p) return ''; const { data } = await sb.storage.from('bureau').createSignedUrl(p, 900); return data ? data.signedUrl : ''; }
async function upload(file, tag) {
  const { data: { user } } = await sb.auth.getUser(); const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
  const path = user.id + '/' + tag + '-' + uuid() + '.' + ext;
  const { error } = await sb.storage.from('bureau').upload(path, file, { contentType: file.type || 'application/octet-stream' });
  if (error) throw new Error('Envoi du fichier impossible (10 Mo maximum, formats image, PDF ou Word).'); return path;
}

/* ================= LIEN D'INVITATION ================= */
const inviteToken = () => new URLSearchParams(location.search).get('invite');
async function inviteFlow() {
  const tok = inviteToken(); let info = {};
  try { info = await rpc('bureau_invite_info', { p_token: tok }); } catch (e) { info = { valid: false }; }
  if (!info.valid) return screen(`<div class="card"><h2>Lien invalide ou expiré</h2><p>Demandez à la direction ADG de vous envoyer un nouveau lien.</p></div>`);
  const need = (id, label, v, type = 'text') => `<span class="lb">${label}</span><input id="${id}" type="${type}" value="${esc(v || '')}" required>`;
  const f = (id, label, acc) => `<span class="lb">${label} *</span><input id="${id}" type="file" accept="${acc}" required>`;
  screen(`<div class="card"><h2>Bienvenue chez Answer Digital</h2><p>Vous êtes invité(e) comme <b>${esc(ROLE[info.bureau_role])}</b>${info.department ? ' — département <b>' + esc(info.department) + '</b>' : ''}. Complétez les informations ci-dessous : <b>tous les champs sont obligatoires</b>.</p>
    <form onsubmit="BU.accept(event)">${need('iN', 'Nom complet *', info.full_name)}${need('iE', 'Email *', info.email, 'email')}${need('iP', 'Numéro de téléphone *', info.phone, 'tel')}${need('iA', 'Adresse physique *', info.address)}
    ${f('iCV', 'CV', '.pdf,.doc,.docx,image/*')}${f('iPh', 'Photo passeport', 'image/*')}${f('iId', 'Pièce d\u2019identité', 'image/*,.pdf')}
    <span class="lb">Mot de passe * (6 caractères minimum)</span><input id="iW" type="password" minlength="6" required autocomplete="new-password">
    <label class="chk"><input type="checkbox" id="iX"> J\u2019ai déjà un compte ADG avec cet email (je saisis son mot de passe)</label>
    <p class="err" id="iErr"></p><button class="p" id="iB">Valider et entrer dans mon espace</button></form></div>`);
}
async function accept(e) {
  e.preventDefault(); const b = $('#iB'), er = $('#iErr'); er.textContent = ''; b.disabled = true; b.textContent = 'Création de votre espace…';
  try {
    const email = $('#iE').value.trim().toLowerCase(), pw = $('#iW').value, existing = $('#iX').checked;
    const r = existing ? await sb.auth.signInWithPassword({ email, password: pw }) : await sb.auth.signUp({ email, password: pw, options: { data: { full_name: $('#iN').value.trim(), bureau_token: inviteToken() } } });
    if (r.error) throw new Error(/already|registered/i.test(r.error.message) ? 'Cet email a déjà un compte : cochez « J\u2019ai déjà un compte ».' : r.error.message);
    if (!r.data.session) throw new Error('Compte créé. Vérifiez votre email pour confirmer, puis rouvrez ce lien.');
    const [cv, ph, id] = await Promise.all([upload($('#iCV').files[0], 'cv'), upload($('#iPh').files[0], 'photo'), upload($('#iId').files[0], 'identite')]);
    await rpc('bureau_accept_invite', { p_token: inviteToken(), p_name: $('#iN').value, p_email: email, p_phone: $('#iP').value, p_address: $('#iA').value, p_cv: cv, p_photo: ph, p_id: id });
    history.replaceState(null, '', location.pathname); boot();
  } catch (x) { er.textContent = errT(x); b.disabled = false; b.textContent = 'Valider et entrer dans mon espace'; }
}

/* ================= CONNEXION / DÉMARRAGE ================= */
function screen(html) { const dd = document.getElementById('bdrop'); if (dd) dd.remove(); closeModal(); $('#app').innerHTML = `<div class="auth"><div class="authbrand">${LOGO(80)}<div class="w1">ADG BUREAU</div><div class="w3">Answer Digital · Technology. Innovation. Solutions.</div></div>${html}</div>`; }
function loginScreen(err = '') {
  screen(`<div class="card"><h2 style="text-align:center">Connexion</h2><form onsubmit="BU.login(event)"><input id="lE" type="email" placeholder="Email" required><input id="lW" type="password" placeholder="Mot de passe" required><p class="err">${esc(err)}</p><button class="p">Se connecter</button></form><p class="mu" style="font-size:13px">Pas encore de compte ? Votre accès est créé par la direction ADG : utilisez le lien qu’elle vous a envoyé.</p></div>`);
}
async function login(e) { e.preventDefault(); const r = await sb.auth.signInWithPassword({ email: $('#lE').value.trim(), password: $('#lW').value }); if (r.error) return loginScreen(r.error.message); boot(); }
async function logout() { const dd = document.getElementById('bdrop'); if (dd) dd.remove(); closeModal(); clearInterval(pollT); if (chan) sb.removeChannel(chan); chan = null; await sb.auth.signOut(); me = null; loginScreen(); }
async function boot() {
  if (inviteToken()) { const { data: { session } } = await sb.auth.getSession(); if (!session || !me) return inviteFlow(); }
  const { data: { session } } = await sb.auth.getSession(); if (!session) return loginScreen();
  try { await rpc('bureau_ensure_direction'); } catch (e) { /* ignoré si pas administrateur */ }
  const { data } = await sb.from('bureau_members').select('*').eq('user_id', session.user.id).maybeSingle();
  if (!data) { const pf = await sb.from('profiles').select('id').eq('id', session.user.id).maybeSingle(); if (pf.data) { location.replace('../'); return; } await sb.auth.signOut(); return loginScreen('Ce compte n\u2019est pas rattaché à ADG Bureau. Utilisez le lien d\u2019invitation de la direction.'); }
  if (data.status !== 'active') { await sb.auth.signOut(); return loginScreen('Votre accès à ADG Bureau est suspendu. Contactez la direction.'); }
  me = data; tab = 'home'; sub = null; conv = null;
  if (window.ADG_CALL) ADG_CALL.init(sb, session.user.id);
  const pr = await sb.from('profiles').select('role').eq('id', session.user.id).maybeSingle(); adminProf = !!(pr.data && pr.data.role === 'admin');
  await loadBase(); render(); subscribe();
}
async function loadBase() {
  const [d, p, s] = await Promise.all([sb.from('bureau_departments').select('*').order('name'), rpc('bureau_directory'), sb.from('bureau_settings').select('*').eq('id', 1).maybeSingle()]);
  depts = d.data || []; dir = p || []; settings = s.data || settings;
  await loadMsgs();
}
async function loadMsgs() {
  const [m, r, xm, tg, gr] = await Promise.all([sb.from('bureau_messages').select('*').order('created_at', { ascending: false }).limit(500), sb.from('bureau_reads').select('*'), sb.from('bureau_ext_messages').select('*').order('created_at', { ascending: false }).limit(500), rpc('bureau_ext_targets').catch(() => []), sb.from('bureau_grants').select('*')]);
  ext = (xm.data || []).reverse(); targets = tg || []; grants = gr.data || [];
  openTk = myKind() === 'clientele' ? ((await sb.from('bureau_tickets').select('id', { count: 'exact', head: true }).eq('status', 'open')).count || 0) : 0;
  msgs = (m.data || []).reverse(); reads = {}; (r.data || []).forEach(x => { reads[x.conv_key] = x.last_read_at; });
}
function subscribe() {
  chan = sb.channel('bu-' + me.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bureau_messages' }, async () => { await reload(); if (tab === 'msg' || tab === 'dos') render(); else renderNav(); }).on('postgres_changes', { event: '*', schema: 'public', table: 'site_live' }, siteLive).subscribe();
  pollT = setInterval(async () => { await reload(); if ((tab === 'msg' || tab === 'dos') && !typing()) render(); else renderNav(); }, 20000);
}
const typing = () => document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);

/* ================= COQUILLE ================= */
const convKey = m => m.department_id ? 'dept:' + m.department_id : 'dm:' + (m.sender_id === me.id ? m.recipient_id : (m.sender_id || 'sys'));
const unreadCount = () => msgs.filter(m => m.sender_id !== me.id && (!reads[convKey(m)] || new Date(m.created_at) > new Date(reads[convKey(m)]))).length + ext.filter(x => !x.from_bureau && (!reads['ext:' + x.profile_id] || new Date(x.created_at) > new Date(reads['ext:' + x.profile_id]))).length;
function tabsList() {
  const t = [['home', '🏠 Accueil']];
  if (isDir()) t.push(['org', '🏛 Organisation']);
  if (me.bureau_role === 'ceo') t.push(['site', '🌐 Site web']);
  if (hasKind('commercial')) t.push(['com', '📈 Commercial']);
  if (me.bureau_role === 'dept_head' && myKind() === 'commercial') t.push(['day', '🗓️ Ma journée'], ['mrep', '📑 Rapports'], ['obj', '🎯 Targets']);
  if (isDir() || myKind() === 'commercial') t.push(['suivi', '📊 Suivi']);
  if (me.bureau_role === 'ceo' || (me.bureau_role === 'dept_head' && myKind() === 'finance')) t.push(['sal', '💵 Targets et salaires']);
  if (hasKind('finance')) t.push(['fin', '💰 Finances']);
  if (hasKind('clientele')) t.push(['cli', '🎟 Clientèle' + (openTk ? `<span class='bd'>${openTk}</span>` : '')]);
  const u = unreadCount(); t.push(['msg', '💬 Messagerie' + (u ? `<span class="bd">${u}</span>` : '')], ['dos', '🗂 Dossiers']);
  return t;
}
function renderNav() { const bm = $('#bmenu'); if (bm) { const c = unreadCount() + openTk; bm.innerHTML = '☰' + (c ? `<span class='bd'>${c}</span>` : ''); } if (document.getElementById('bdrop')) menu(true); const n = $('nav'); if (n) n.innerHTML = tabsList().map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" onclick="BU.go('${k}')">${l}</button>`).join(''); }
function go(k) { const d = document.getElementById('bdrop'); if (d) d.remove(); tab = k; sub = null; render(); }
const ADM = [['home', '📊 Stats'], ['sales', '🧾 Ventes'], ['ambs', '👥 Équipe'], ['univ', '🏫 Zones'], ['pay', '💰 Paie'], ['goals', '🎯 Objectifs'], ['add', '➕ Client'], ['rec', '🧪 Test'], ['cand', '📨 Candidatures'], ['grp', '📣 Message groupé'], ['apps', '⚙️ Réglages'], ['journal', '📜 Journal']];
function adm(k) { try { localStorage.setItem('adg-open-tab', k); } catch (e) { /* ignoré */ } location.href = '../'; }
function menu(keep) {
  const old = document.getElementById('bdrop');
  if (old && !keep) { old.remove(); return; }
  if (old) old.remove();
  const d = document.createElement('div'); d.id = 'bdrop'; d.className = 'drop';
  d.innerHTML = `<div class='dh'>ADG Bureau</div>${tabsList().map(([k, l]) => `<button class='${tab === k ? 'on' : ''}' data-k='${k}' onclick='BU.go(this.dataset.k)'>${l}</button>`).join('')}${adminProf ? `<div class='dh'>La direction ADG</div>${ADM.map(([k, l]) => `<button data-k='${k}' onclick='BU.adm(this.dataset.k)'>${l}</button>`).join('')}` : ''}<div class='dh'></div><button onclick='ADG_CALL&&ADG_CALL.history()'>📞 Historique des appels</button><button onclick='ADG_PUSH&&ADG_PUSH.open()'>🔔 Notifications · enregistrer ce téléphone</button><button onclick='BU.logout()'>⎋ Déconnexion</button>`;
  document.body.appendChild(d);
}
document.addEventListener('click', e => { const d = document.getElementById('bdrop'); if (d && !d.contains(e.target) && !(e.target.closest && e.target.closest('#bmenu'))) d.remove(); });
async function render() {
  $('#app').innerHTML = `<header><div class="brand">${LOGO(34)}<div><b>ADG Bureau</b><small>by Answer Digital</small></div></div><div><span class="who">${esc(me.full_name)} · ${esc(ROLE[me.bureau_role])}</span><button id="bmenu" class="burger" aria-label="Menu" onclick="BU.menu()">☰</button></div></header><main id="bm"></main>`;
  renderNav(); const m = $('#bm'); m.innerHTML = '<p class="mu">Chargement…</p>';
  try { m.innerHTML = await ({ home: async () => (me.bureau_role === 'ceo' ? await ADG_ALERT.bureauHtml() : '') + await tHome(), site: tSite, org: tOrg, com: tCom, mrep: () => ADG_DAY.bureauHtml(flt.rd), day: () => ADG_DAY.html(), obj: () => ADG_SUIVI.bureauHtml(), sal: () => ADG_SALV.bureauHtml(), fin: tFin, cli: tCli2, suivi: tSuivi, msg: tMsg, dos: tDos }[tab])(); } catch (e) { m.innerHTML = `<div class="card"><p class="err">${esc(errT(e))}</p></div>`; }
  const ml = $('#ml'); if (ml) ml.scrollTop = ml.scrollHeight;
}
const person = id => dir.find(p => p.id === id);
const deptName = id => (depts.find(d => d.id === id) || {}).name || '—';

/* ================= ACCUEIL ================= */
async function tHome() {
  const team = dir.filter(p => p.department_id && p.department_id === me.department_id);
  let h = `<p class="hello">Bonjour ${esc(me.full_name.split(' ')[0])}</p><div class="grid"><div class="kpi"><small>Rôle</small><b style="font-size:16px">${esc(ROLE[me.bureau_role])}</b></div><div class="kpi"><small>${isDir() ? 'Direction générale ADG' : 'Département'}</small><b style="font-size:16px">${esc(isDir() ? 'Directeur général' : deptName(me.department_id))}</b></div><div class="kpi"><small>Messages non lus</small><b>${unreadCount()}</b></div></div>`;
  const sys = msgs.filter(m => m.is_system && !m.body.startsWith('🎟') && !m.body.startsWith('🌐')).slice(0, 3);
  if (sys.length) h += `<div class="card"><h2>📨 Message de la direction</h2>${sys.map(m => `<p style="white-space:pre-line;margin:0 0 10px">${esc(m.body)}</p>`).join('')}</div>`;
  if (!isDir()) h += `<div class="card"><h2>👥 Mon équipe (${team.length})</h2>${team.map(p => `<div class="row"><div><b>${esc(p.full_name)}</b> ${p.bureau_role === 'dept_head' ? '<span class="tag t-validated">Responsable</span>' : ''}<br><small>${esc(p.email)} · <a href="${wa(p.phone)}" target="_blank">${esc(p.phone)}</a></small></div>${p.id !== me.id ? `<button class="s" onclick="BU.openDm('${p.id}')">💬</button>` : ''}</div>`).join('')}</div>`;
  else h += `<div class="card"><h2>Raccourcis</h2><div class="acts"><button class="s" onclick="BU.go('org')">🏛 Organiser l\u2019entreprise</button><button class="s" onclick="BU.go('msg')">💬 Messagerie</button></div></div>`;
  if (me.bureau_role === 'dept_head' && myKind() === 'commercial') h += await mgrDirectory();
  return h;
}

async function mgrDirectory() {
  let L;
  try { L = await rpc('bureau_managers_directory') || []; } catch (e) { return `<div class="card"><h2>🧑‍💼 Mes managers</h2><p class="err">${esc(errT(e))}</p></div>`; }
  return `<div class="card"><h2>🧑‍💼 Mes managers (${L.length})</h2>${L.map(m => `<div class="row"><div><b>${esc(m.full_name)}</b>${m.active ? '' : ' <small class="down">(suspendu)</small>'}<br><small>📞 <a href="${wa(m.phone)}" target="_blank">${esc(m.phone || '—')}</a></small><br><small>✉️ ${m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : '—'}</small><br><small>🏫 ${esc(m.zones || 'Sans zone')}</small><br><small class="mu">${m.team_size} ambassadeur${m.team_size > 1 ? 's' : ''} actif${m.team_size > 1 ? 's' : ''} · inscrit le ${fmtD(m.created_at)}</small></div></div>`).join('') || '<p class="mu">Aucun manager.</p>'}</div>`;
}

/* ================= ORGANISATION (direction) ================= */
async function tOrg() {
  const { data: members } = await sb.from('bureau_members').select('*').order('created_at');
  const ms = members || [], base = location.origin + location.pathname;
  const link = t => base + '?invite=' + t;
  const row = m => `<div class="row" style="align-items:flex-start"><div><b>${esc(m.full_name)}</b> <span class="tag ${m.status === 'active' ? 't-validated' : m.status === 'invited' ? 't-pending' : 't-rejected'}">${m.status === 'active' ? 'Actif' : m.status === 'invited' ? 'Invité' : m.user_id ? 'Suspendu' : 'Invitation suspendue'}</span> <small>${esc(ROLE[m.bureau_role])}</small><br><small>${esc(m.email)} ${esc(m.phone)}</small>
    <div class="acts">${m.status === 'invited' ? `<button class="ok" onclick="BU.copyLink('${m.invite_token}')">🔗 Copier le lien</button><a class="s btn" target="_blank" href="https://wa.me/${String(m.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent('Bienvenue chez Answer Digital. Voici votre lien pour créer votre compte ADG Bureau : ' + link(m.invite_token))}">WhatsApp</a><button class="s" onclick="BU.newLink('${m.id}')">Nouveau lien</button><button class="ko" onclick="BU.holdInvite('${m.id}',true)">Suspendre l\u2019invitation</button>` : ''}${m.status === 'suspended' && !m.user_id && m.invite_token ? `<button class="ok" onclick="BU.holdInvite('${m.id}',false)">Réactiver l\u2019invitation</button>` : ''}
    ${m.status !== 'invited' && m.user_id ? `<button class="s" onclick="BU.viewDoc('${m.id}')">Dossier</button>${m.user_id !== me.user_id ? `<button class="${m.status === 'active' ? 'ko' : 'ok'}" onclick="BU.setStatus('${m.id}','${m.status === 'active' ? 'suspended' : 'active'}')">${m.status === 'active' ? 'Suspendre' : 'Réactiver'}</button>` : ''}` : ''}</div></div></div>`;
  const dsel = `<select id="vD">${depts.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>`;
  window.__ms = ms;
  return `<p class="hello">Organisation de l\u2019entreprise</p>
  <div class="card"><h2>💰 Paiements</h2><label class="chk"><input type="checkbox" ${settings.pay_enabled ? 'checked' : ''} onchange="BU.setPay(this.checked)"> Autoriser le département Administratif & Financier à payer les ambassadeurs et managers</label></div>${grantsCard(ms)}
  <div class="card"><h2>➕ Créer un département</h2><form onsubmit="BU.addDept(event)"><input id="dN" placeholder="Nom du département" required><select id="dK">${Object.entries(KIND).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><button class="p">Créer</button></form>
    ${depts.length < 3 ? '<button class="s" style="margin-top:8px" onclick="BU.stdDepts()">Créer les 3 départements standards</button>' : ''}</div>
  <div class="card"><h2>👤 Enregistrer une personne et générer son lien</h2><p class="mu" style="margin:0 0 8px"><small>Renseignez ce que vous savez déjà (même incomplet) : la personne complète le reste en ouvrant son lien, puis entre automatiquement dans son compte.</small></p>
  <form onsubmit="BU.invite(event)"><select id="vR" onchange="document.getElementById('vDW').style.display=['ceo','assistant'].includes(this.value)?'none':''"><option value="dept_head">Responsable de département</option><option value="dept_member">Membre d\u2019équipe</option><option value="assistant">Assistant de direction</option><option value="ceo">CEO – Directeur général</option></select>
  <div id="vDW">${depts.length ? dsel : '<p class="err">Créez d\u2019abord un département.</p>'}</div>
  <input id="vN" placeholder="Nom complet *" required><input id="vE" type="email" placeholder="Email (si connu)"><input id="vP" type="tel" placeholder="Téléphone (si connu)"><input id="vA" placeholder="Adresse (si connue)"><button class="p">Générer le lien d\u2019invitation</button></form><div id="vOut"></div></div>
  <div class="card"><h2>🏛 Direction générale ADG</h2>${ms.filter(m => m.bureau_role === 'ceo' || m.bureau_role === 'assistant').map(row).join('') || '<p class="mu">Personne.</p>'}</div>
  ${depts.map(d => `<div class="card"><h2>${esc(d.name)} <small class="mu">${esc(KIND[d.kind])}</small></h2>${ms.filter(m => m.department_id === d.id).sort((a, b) => (a.bureau_role === 'dept_head' ? 0 : 1) - (b.bureau_role === 'dept_head' ? 0 : 1)).map(row).join('') || '<p class="mu">Aucun membre pour le moment.</p>'}<div class="acts"><button class="ko" data-d="${d.id}" onclick="BU.delDept(this.dataset.d)">🗑 Supprimer ce département</button></div></div>`).join('')}`;
}
async function addDept(e) { e.preventDefault(); act(async () => { await rpc('bureau_create_department', { p_name: $('#dN').value, p_kind: $('#dK').value }); await loadBase(); render(); }, 'Département créé'); }
async function stdDepts() {
  act(async () => { for (const [n, k] of [['Commercial & Marketing', 'commercial'], ['Administratif & Financier', 'finance'], ['Clientèle & Assistance', 'clientele']]) if (!depts.some(d => d.kind === k)) await rpc('bureau_create_department', { p_name: n, p_kind: k }); await loadBase(); render(); }, 'Départements créés');
}
async function delDept(id) {
  const d = depts.find(x => x.id === id); if (!d || !confirm('Supprimer le département « ' + d.name + ' » ? Ses invitations en attente et ses messages de groupe seront effacés.')) return;
  act(async () => { await rpc('bureau_delete_department', { p_id: id }); await loadBase(); render(); }, 'Département supprimé');
}
async function holdInvite(id, on) {
  if (on && !confirm('Suspendre cette invitation ? Le lien ne fonctionnera plus jusqu\u2019à la réactivation.')) return;
  act(async () => { await rpc('bureau_suspend_invite', { p_member: id, p_suspend: on }); await loadBase(); render(); }, on ? 'Invitation suspendue' : 'Invitation réactivée (lien valable 3 jours)');
}
async function invite(e) {
  e.preventDefault(); const role = $('#vR').value;
  act(async () => {
    const t = await rpc('bureau_invite', { p_role: role, p_dept: ['ceo', 'assistant'].includes(role) ? null : ($('#vD') ? $('#vD').value : null), p_name: $('#vN').value, p_email: $('#vE').value, p_phone: $('#vP').value, p_address: $('#vA').value });
    const url = location.origin + location.pathname + '?invite=' + t;
    $('#vOut').innerHTML = `<div class="box" style="margin-top:10px"><small>Lien à envoyer à la personne (valable 3 jours)</small><input readonly value="${esc(url)}" onclick="this.select()"><div class="acts"><button class="ok" onclick="navigator.clipboard.writeText('${esc(url)}');BU.toast('Lien copié')">Copier</button><a class="s btn" target="_blank" href="https://wa.me/${String($('#vP').value || '').replace(/\D/g, '')}?text=${encodeURIComponent('Voici votre lien pour créer votre compte ADG Bureau : ' + url)}">Envoyer par WhatsApp</a><button class="s" onclick="BU.go('org')">Actualiser la liste</button></div></div>`;
  }, 'Personne enregistrée');
}
function grantsCard(ms) {
  const heads = ms.filter(m => m.bureau_role === 'dept_head' && m.status === 'active');
  const on = (id, k) => grants.some(g => g.member_id === id && g.grant_key === k);
  const cb = (m, k, label, always) => `<label class='chk'><input type='checkbox' ${always || on(m.id, k) ? 'checked' : ''} ${always ? 'disabled' : ''} data-m='${m.id}' data-k='${k}' onchange=BU.setGrant(this.dataset.m,this.dataset.k,this.checked)> ${label}${always ? ' (toujours)' : ''}</label>`;
  return `<div class='card'><h2>🔑 Accès des responsables</h2><p class='mu' style='margin:0 0 8px'><small>Chaque responsable écrit toujours à la direction et à son équipe. Cochez ce que vous l’autorisez en plus ; décochez pour retirer l’accès.</small></p>${heads.map(m => { const com = (depts.find(d => d.id === m.department_id) || {}).kind === 'commercial'; return `<div class='box'><b>${esc(m.full_name)}</b> <small>${esc(deptName(m.department_id))}</small>${cb(m, 'depts', 'Écrire aux autres départements')}${cb(m, 'managers', 'Écrire aux managers', com)}${cb(m, 'ambassadors', 'Écrire aux ambassadeurs')}</div>`; }).join('') || '<p class=mu>Aucun responsable actif pour le moment.</p>'}</div>`;
}
async function setGrant(id, k, v) { act(async () => { await rpc('bureau_set_grant', { p_member: id, p_key: k, p_on: v }); await loadMsgs(); }, v ? 'Accès accordé' : 'Accès retiré'); }
const openExt = id => { tab = 'msg'; conv = 'ext:' + id; render(); };
const copyLink = t => { navigator.clipboard.writeText(location.origin + location.pathname + '?invite=' + t); toast('Lien copié'); };
async function newLink(id) { act(async () => { const t = await rpc('bureau_regenerate_invite', { p_member: id }); copyLink(t); render(); }); }
async function setStatus(id, s) { if (s === 'suspended' && !confirm('Suspendre ce compte ?')) return; act(async () => { await rpc('bureau_set_member_status', { p_member: id, p_status: s }); await loadBase(); render(); }); }
async function setPay(v) { act(async () => { await rpc('bureau_set_pay', { p_enabled: v }); settings.pay_enabled = v; }, v ? 'Paiements activés' : 'Paiements désactivés'); }
async function viewDoc(id) {
  const m = (window.__ms || []).find(x => x.id === id); if (!m) return;
  const [c, p, d] = await Promise.all([signed(m.cv_path), signed(m.photo_path), signed(m.id_doc_path)]);
  modal(`<h2>${esc(m.full_name)}</h2><p class="mu">${esc(ROLE[m.bureau_role])} · ${esc(m.email)} · ${esc(m.phone)}<br>${esc(m.address)}</p>${p ? `<span class="lb">Photo passeport</span><img src="${esc(p)}" alt="">` : ''}${d ? `<span class="lb">Pièce d\u2019identité</span><a href="${esc(d)}" target="_blank">Ouvrir la pièce</a>` : ''}${c ? `<br><span class="lb">CV</span><a href="${esc(c)}" target="_blank">Ouvrir le CV</a>` : ''}<button class="s" style="width:100%;margin-top:10px" onclick="BU.closeModal()">Fermer</button>`);
}
function modal(html) { closeModal(); const m = document.createElement('div'); m.className = 'modal'; m.id = 'bmod'; m.innerHTML = '<div>' + html + '</div>'; document.body.appendChild(m); }
function closeModal() { const m = $('#bmod'); if (m) m.remove(); }

/* ================= COMMERCIAL & MARKETING ================= */
async function tCom() {
  if (sub && sub.t === 'team') return comTeam(); if (sub && sub.t === 'group') return comGroup();
  const [mg, rq] = await Promise.all([rpc('bureau_managers_overview'), sb.from('bureau_requests').select('*').order('created_at', { ascending: false }).limit(30)]);
  const open = (rq.data || []).filter(r => r.status === 'open'), nm = id => ((mg || []).find(m => m.manager_id === id) || {}).full_name || 'Manager';
  window.__mg = mg || [];
  return `<p class="hello">Commercial & Marketing — pilotage des managers</p><div class="grid"><div class="kpi"><small>Managers</small><b>${mg.length}</b></div><div class="kpi"><small>Ventes aujourd\u2019hui</small><b>${mg.reduce((a, m) => a + m.sales_today, 0)}</b></div><div class="kpi"><small>Ventes 7 jours</small><b>${mg.reduce((a, m) => a + m.sales_7d, 0)}</b></div><div class="kpi"><small>Demandes ouvertes</small><b>${open.length}</b></div></div>
  <div class="card"><h2>Managers et performances de leurs équipes</h2><div style="overflow-x:auto"><table><tr><th>Manager</th><th>Zone</th><th>Équipe</th><th>Auj.</th><th>7 j</th><th>Total</th><th></th></tr>
  ${mg.map(m => `<tr><td><b>${esc(m.full_name)}</b>${m.active ? '' : ' <small class="down">(suspendu)</small>'}<br><small><a href="${wa(m.phone)}" target="_blank">${esc(m.phone)}</a></small></td><td><small>${esc(m.university_name || '—')}</small></td><td>${m.team_size}</td><td><b>${m.sales_today}</b></td><td>${m.sales_7d}</td><td>${m.validated_sales}</td>
  <td style="white-space:nowrap"><button class="s" onclick="BU.mgrTeam('${m.manager_id}')">Équipe</button> <button class="s" onclick="BU.mgrGroup('${m.manager_id}')" ${m.university_id ? '' : 'disabled'}>💬 Groupe</button> <button class="ok" onclick="BU.ask('${m.manager_id}')">Demander des comptes</button></td></tr>`).join('') || '<tr><td colspan="8" class="mu">Aucun manager.</td></tr>'}</table></div></div>
  <div class="card"><h2>Demandes de comptes envoyées</h2>${(rq.data || []).map(r => `<div class="row"><div><b>${esc(nm(r.manager_id))}</b> <span class="tag ${r.status === 'open' ? 't-pending' : 't-validated'}">${r.status === 'open' ? 'Ouverte' : 'Close'}</span><br><small>${esc(r.message)} · ${fmtD(r.created_at)}</small></div>${r.status === 'open' ? `<button class="s" onclick="BU.closeReq('${r.id}')">Clôturer</button>` : ''}</div>`).join('') || '<p class="mu">Aucune demande.</p>'}</div>`;
}
async function comTeam() {
  const t = await rpc('bureau_manager_team', { p_manager: sub.id }), m = (window.__mg || []).find(x => x.manager_id === sub.id) || {};
  return `<button class="s" onclick="BU.back()">← Retour</button><p class="hello">Équipe de ${esc(m.full_name || 'manager')} — ${esc(m.university_name || '')}</p><div class="card"><div style="overflow-x:auto"><table><tr><th>Ambassadeur</th><th>État</th><th>Auj.</th><th>7 j</th><th>Total</th></tr>${t.map(a => `<tr><td><b>${esc(a.full_name)}</b> ${a.is_chief ? '👑' : ''}<br><small><a href="${wa(a.phone)}" target="_blank">${esc(a.phone)}</a></small></td><td><small>${a.active ? esc(a.stage) : 'suspendu'}</small></td><td><b>${a.sales_today}</b></td><td>${a.sales_7d}</td><td>${a.validated_sales}</td></tr>`).join('') || '<tr><td colspan="5" class="mu">Aucun ambassadeur.</td></tr>'}</table></div></div>`;
}
async function comGroup() {
  const zones = await rpc('bureau_manager_zones', { p_manager: sub.id }), m = (window.__mg || []).find(x => x.manager_id === sub.id) || {};
  const feeds = await Promise.all(zones.map(z => rpc('bureau_group_feed', { p_univ: z.univ_id, p_limit: 200 }))), dr = sub.drafts || {};
  return `<button class="s" onclick="BU.back()">← Retour</button><p class="hello">${zones.length > 1 ? 'Groupes' : 'Groupe'} de ${esc(m.full_name || 'manager')} — ${zones.length} zone${zones.length > 1 ? 's' : ''}</p>${zones.map((z, i) => `<div class="card"><h2>🏫 ${esc(z.university_name)}</h2><div class="msgs" style="max-height:${zones.length > 1 ? 35 : 55}vh">${feeds[i].slice().reverse().map(x => `<div class="msg ${x.from_bureau ? 'mine' : ''}"><small><b>${esc(x.sender)}</b> · ${esc(x.from_bureau ? 'Bureau' : x.sender_role)} · ${fmtT(x.at)}</small><br>${x.kind === 'text' ? esc(x.body) : '<i>[' + esc(x.kind) + ']</i>'}</div>`).join('') || '<p class="mu">Aucun message.</p>'}</div>
  <form onsubmit="BU.groupPost(event,'${z.univ_id}')" style="margin-top:8px"><textarea id="gP-${z.univ_id}" rows="2" placeholder="Écrire au groupe ${esc(z.university_name)}…" required>${esc(dr[z.univ_id] || '')}</textarea><button class="p">Envoyer à ${esc(z.university_name)}</button></form></div>`).join('') || '<div class="card"><p class="mu">Ce manager n’a pas encore de zone.</p></div>'}`;
}
const mgrTeam = id => { sub = { t: 'team', id }; render(); };
const mgrGroup = id => { sub = { t: 'group', id }; render(); };
const back = () => { sub = null; render(); };
async function ask(id) { const t = prompt('Quels comptes demandez-vous à ce manager ? (votre message lui arrive en notification)'); if (t && t.trim()) act(async () => { await rpc('bureau_ask_account', { p_manager: id, p_message: t }); render(); }, 'Demande envoyée au manager'); }
async function closeReq(id) { act(async () => { await rpc('bureau_close_request', { p_id: id }); render(); }); }
async function groupPost(e, univ) { e.preventDefault(); act(async () => { await rpc('bureau_group_post', { p_univ: univ, p_body: $('#gP-' + univ).value });
  // on garde les brouillons écrits dans les autres zones
  sub.drafts = {}; document.querySelectorAll('textarea[id^="gP-"]').forEach(t => { if (t.id !== 'gP-' + univ) sub.drafts[t.id.slice(3)] = t.value; }); render(); }); }

/* ================= ADMINISTRATIF & FINANCIER ================= */
async function tFin() {
  const [ov, ar, db] = await Promise.all([rpc('bureau_salary_overview'), rpc('bureau_payments_archive', { p_limit: 300 }), rpc('bureau_debts')]);
  window.__ov = ov; const can = settings.pay_enabled || isDir();
  const names = [...new Set(ar.map(x => x.person_name))].sort(), arch = ar.filter(x => !flt.pp || x.person_name === flt.pp);
  const sum = (l, k) => l.reduce((a, x) => a + (+x[k] || 0), 0);
  return `<p class="hello">Administratif & Financier</p>${can ? '' : '<div class="card" style="border-color:var(--wa)"><b>🔒 Les paiements sont désactivés.</b> <small class="mu">La direction doit les activer pour que vous puissiez payer. Vous gardez l\u2019accès à toutes les informations.</small></div>'}
  <div class="grid"><div class="kpi"><small>Net à payer</small><b>${fc(sum(ov, 'net'))}</b></div><div class="kpi"><small>Dettes ouvertes</small><b class="down">${fc(db.reduce((a, d) => a + (+d.amount_usd - +d.repaid_usd), 0))}</b></div><div class="kpi"><small>Déjà payé (archive)</small><b>${fc(sum(ar, 'net_usd'))}</b></div></div>
  <div class="card"><h2>Salaires à payer (cycle du 5 au 4)</h2><label class='chk'><input type='checkbox' ${flt.onlyDue ? 'checked' : ''} data-k=onlyDue onchange=BU.flt(this.dataset.k,this.checked)> Seulement ceux qui ont un solde ou une dette</label>${(flt.onlyDue ? ov.filter(x => +x.gross > 0 || +x.debt > 0) : ov).map(x => `<div class="row" style="align-items:flex-start"><div><b>${esc(x.full_name)}</b> <small>${x.person_role === 'manager' ? 'Manager' : 'Ambassadeur'} · ${esc(x.university_name || '—')}</small><br><small>${esc(x.momo_network || '')} ${esc(x.momo_number || '') || '<span class="down">mobile money non renseigné</span>'}</small><br><small>${esc(x.info || '')} · Total à payer : <b>${fc(x.gross)}</b>${+x.debt > 0 ? ` · Dettes : <b class="down">${fc(x.debt)}</b>` : ''}</small><br><b>Net : ${fc(x.net)}</b>
    ${+x.gross > 0 ? `<div class="acts"><button class="ok" ${can ? '' : 'disabled'} onclick="BU.payModal('${x.person_id}')">💰 Marquer payé</button></div>` : ''}</div></div>`).join('') || '<p class="mu">Aucun salaire à payer pour le moment.</p>'}</div>
  <div class="card"><h2>Dettes ouvertes (${db.length})</h2>${db.map(d => `<div class="row"><div><b>${esc(d.person_name)}</b><br><small>${esc(d.reason || 'Dette')} · ${fmtD(d.created_at)}</small></div><b class="down">${fc(+d.amount_usd - +d.repaid_usd)}</b></div>`).join('') || '<p class="mu">Aucune dette ouverte.</p>'}</div>
  <div class="card"><h2>🧾 Archive des paiements</h2><select onchange="BU.flt('pp',this.value)"><option value="">Toutes les personnes</option>${names.map(n => `<option ${flt.pp === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${arch.map(p => `<div class="row"><div><b>${esc(p.person_name)}</b> <small>${esc(p.person_role)}</small><br><small>${fmtD(p.created_at)} · ${esc(p.method)}${p.reference ? ' · réf. ' + esc(p.reference) : ''}${+p.debt_usd > 0 ? ' · dettes déduites ' + fc(p.debt_usd) : ''}</small></div><b class="up">${fc(p.net_usd)}</b></div>`).join('') || '<p class="mu">Aucun paiement.</p>'}</div>`;
}
const setFlt = (k, v) => { flt[k] = v; render(); };
function payModal(id) {
  const x = (window.__ov || []).find(y => y.person_id === id); if (!x) return;
  modal(`<h2>💰 Payer ${esc(x.full_name)}</h2><p class="mu">${esc(x.momo_network || '')} ${esc(x.momo_number || 'numéro non renseigné')}</p><div class="box"><small>Salaire et primes du cycle terminé</small><b>${fc(x.gross)}</b><br><small>${esc(x.info || '')}</small></div>${+x.debt > 0 ? `<div class="box"><small>Dettes déduites automatiquement (dans la limite des gains)</small><b class="down">−${fc(Math.min(+x.gross, +x.debt))}</b></div>` : ''}<div class="box"><small>À payer maintenant</small><b style="font-size:26px">${fc(x.net)}</b></div>
    <span class="lb">Moyen de paiement</span><select id="pM"><option>Mobile money</option><option>Cash</option><option>Autre</option></select><span class="lb">Référence / note</span><input id="pR" maxlength="120" placeholder="N° de transaction…"><p class="mu"><small>⚠️ Action définitive : archivée sans modification possible.</small></p><span class='lb'>Capture de preuve de paiement (obligatoire sauf cash)</span><input id='pF' type='file' accept='image/*'><span class='lb'>Note (optionnelle)</span><input id='pN' maxlength='300' placeholder='Précision utile en cas de contestation…'>
    <button class="p" onclick="BU.doPay('${id}',${x.gross})">✔ Confirmer : j\u2019ai payé ${fc(x.net)}</button><button class="s" style="width:100%;margin-top:8px" onclick="BU.closeModal()">Annuler</button>`);
}
async function doPay(id, expected) { act(async () => { const pf = $('#pF').files[0], pm = $('#pM').value; if (!pf && pm !== 'Cash') throw new Error('Joignez la capture de preuve de paiement.'); const proof = pf ? await upload(pf, 'preuve') : null; await rpc('bureau_pay_salary2', { p_month: ((window.__ov || []).find(y => y.person_id === id) || {}).month || null, p_user: id, p_method: pm, p_reference: $('#pR').value.trim(), p_expected: expected, p_proof: proof, p_note: $('#pN').value }); closeModal(); render(); }, 'Paiement archivé'); }

/* ================= CLIENTÈLE & ASSISTANCE ================= */
async function tCli() {
  const [sb2, tk] = await Promise.all([rpc('bureau_subscribers_list'), sb.from('bureau_tickets').select('*').order('created_at', { ascending: false }).limit(200)]);
  const prods = [...new Set(sb2.map(s => s.product))], q = (flt.q || '').toLowerCase();
  const list = sb2.filter(s => (!flt.pr || s.product === flt.pr) && (!q || (s.full_name + s.email + s.phone).toLowerCase().includes(q)));
  const tks = tk.data || [], nOpen = tks.filter(t => t.status === 'open').length;
  window.__tk = tks;
  return `<p class="hello">Clientèle & Assistance</p><div class="grid"><div class="kpi"><small>Abonnés</small><b>${sb2.length}</b></div><div class="kpi"><small>Abonnements expirés</small><b>${sb2.filter(s => s.expired).length}</b></div><div class="kpi"><small>Préoccupations à traiter</small><b style="color:var(--wa)">${nOpen}</b></div></div>
  <div class="card"><h2>📩 Préoccupations des clients</h2>${tks.map(t => `<div class="row" style="align-items:flex-start"><div><b>${esc(t.client_name || t.client_email || 'Client')}</b> <span class="tag ${t.status === 'open' ? 't-pending' : 't-validated'}">${TKS[t.status]}</span> <small>${esc(t.product)}${t.category ? ' · ' + esc(t.category) : ''} · ${fmtT(t.created_at)}</small><br><span style="white-space:pre-line">${esc(t.message)}</span>${t.answer ? `<br><small class="up">↳ Réponse : ${esc(t.answer)}</small>` : ''}<br><small>${esc(t.client_email)} ${t.client_phone ? '· <a target="_blank" href="' + wa(t.client_phone) + '">' + esc(t.client_phone) + '</a>' : ''}</small>
    <div class="acts"><button class="ok" onclick="BU.answer('${t.id}','answered')">Répondre</button><button class="s" onclick="BU.answer('${t.id}','contact_later')">À recontacter</button>${t.status !== 'closed' ? `<button class="s" onclick="BU.answer('${t.id}','closed')">Clore</button>` : ''}</div></div></div>`).join('') || '<p class="mu">Aucune préoccupation pour le moment.</p>'}</div>
  <div class="card"><h2>👥 Abonnés des produits (${list.length})</h2><div class="grid" style="margin-bottom:8px"><select onchange="BU.flt('pr',this.value)"><option value="">Tous les produits</option>${prods.map(p => `<option ${flt.pr === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select><input placeholder="Rechercher nom, email, téléphone…" value="${esc(flt.q || '')}" onchange="BU.flt('q',this.value)"></div>
  <div style="overflow-x:auto"><table><tr><th>Nom</th><th>Produit</th><th>Contact</th><th>Début</th><th>Fin</th><th>Utilisation</th></tr>${list.map(s => `<tr><td><b>${esc(s.full_name || '—')}</b></td><td><small>${esc(s.product)}</small></td><td><small>${esc(s.email)}<br>${s.phone ? '<a target="_blank" href="' + wa(s.phone) + '">' + esc(s.phone) + '</a>' : ''}</small></td><td>${fmtD(s.starts_on)}</td><td>${fmtD(s.ends_on)} ${s.expired ? '<span class="tag t-rejected">expiré</span>' : ''}</td><td><small>${s.days_30} j / 30 · ${s.usage_count} ouvertures<br>Dernière : ${s.last_used_at ? fmtD(s.last_used_at) : 'jamais'}</small></td></tr>`).join('') || '<tr><td colspan="6" class="mu">Aucun abonné.</td></tr>'}</table></div></div>`;
}
async function answer(id, status) {
  const t = (window.__tk || []).find(x => x.id === id);
  let txt = ''; if (status === 'answered') { txt = prompt('Votre réponse au client (il la verra dans le produit) :', t && t.answer || ''); if (txt === null) return; }
  act(async () => { await rpc('bureau_answer_ticket', { p_id: id, p_answer: txt, p_status: status }); render(); }, 'Mis à jour');
}

async function reload() { const b = unreadCount(); await loadMsgs(); if (unreadCount() > b) toast('📩 Nouveau message dans votre messagerie'); }
const RS = { active: ['Actif', 't-validated'], pending: ['Paiement à valider', 't-pending'], awaiting_payment: ['Inscrit, pas encore payé', 't-pending'], rejected: ['Refusé', 't-rejected'] };
const rsTag = s => { const x = s.expired ? ['Expiré', 't-rejected'] : (RS[s.reg_status] || ['—', '']); return `<span class='tag ${x[1]}'>${x[0]}</span>`; };
const restant = s => s.days_left == null ? '' : (s.days_left >= 0 ? s.days_left + ' j restants' : 'expiré depuis ' + (-s.days_left) + ' j');
async function tCli2() {
  const [subs, tk] = await Promise.all([rpc('bureau_subscribers_list'), sb.from('bureau_tickets').select('*').order('created_at', { ascending: false }).limit(200)]);
  const tks = tk.data || [], q = (flt.q || '').toLowerCase(), st = s => s.expired ? 'expired' : s.reg_status;
  const list = subs.filter(s => (!flt.pr || s.product === flt.pr) && (!flt.st || st(s) === flt.st) && (!q || (s.full_name + ' ' + s.email + ' ' + s.phone).toLowerCase().includes(q)));
  const prods = [...new Set(subs.map(s => s.product))], n = k => subs.filter(s => st(s) === k).length;
  const lnk = (id, t) => `<a href='#' data-i='${id}' onclick='BU.client(this.dataset.i);return false'><b>${esc(t)}</b></a>`;
  const opts = [['', 'Tous les statuts'], ['active', 'Actifs'], ['awaiting_payment', 'Inscrits, pas encore payés'], ['pending', 'Paiement à valider'], ['expired', 'Expirés'], ['rejected', 'Refusés']];
  window.__tk = tks;
  return `<p class='hello'>Clientèle & Assistance</p><div class='grid'><div class='kpi'><small>Abonnés actifs</small><b>${n('active')}</b></div><div class='kpi'><small>Inscrits, pas encore payés</small><b>${n('awaiting_payment') + n('pending')}</b></div><div class='kpi'><small>Abonnements expirés</small><b>${n('expired')}</b></div><div class='kpi'><small>Préoccupations à traiter</small><b style='color:var(--wa)'>${tks.filter(t => t.status === 'open').length}</b></div></div>
  <div class='card'><h2>📩 Préoccupations des clients</h2>${tks.map(t => `<div class='row' style='align-items:flex-start'><div>${t.subscriber_id ? lnk(t.subscriber_id, t.client_name || t.client_email || 'Client') : `<b>${esc(t.client_name || t.client_email || 'Client')}</b>`} <span class='tag ${t.status === 'open' ? 't-pending' : 't-validated'}'>${TKS[t.status]}</span> <small>${esc(t.product)}${t.category ? ' · ' + esc(t.category) : ''} · ${fmtT(t.created_at)}</small><br><span style='white-space:pre-line'>${esc(t.message)}</span>${t.answer ? `<br><small class='up'>↳ Réponse : ${esc(t.answer)}</small>` : ''}<br><small>${esc(t.client_email)} ${t.client_phone ? `· <a target='_blank' href='${wa(t.client_phone)}'>${esc(t.client_phone)}</a>` : ''}</small><div class='acts'><button class='ok' data-i='${t.id}' data-s='answered' onclick='BU.answer(this.dataset.i,this.dataset.s)'>Répondre</button><button class='s' data-i='${t.id}' data-s='contact_later' onclick='BU.answer(this.dataset.i,this.dataset.s)'>À recontacter</button>${t.status !== 'closed' ? `<button class='s' data-i='${t.id}' data-s='closed' onclick='BU.answer(this.dataset.i,this.dataset.s)'>Clore</button>` : ''}</div></div></div>`).join('') || '<p class=mu>Aucune préoccupation pour le moment.</p>'}</div>
  <div class='card'><h2>👥 Abonnés et inscrits (${list.length})</h2><div class='grid' style='margin-bottom:8px'><select data-k='pr' onchange='BU.flt(this.dataset.k,this.value)'><option value=''>Tous les produits</option>${prods.map(p => `<option ${flt.pr === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select><select data-k='st' onchange='BU.flt(this.dataset.k,this.value)'>${opts.map(o => `<option value='${o[0]}' ${(flt.st || '') === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><input data-k='q' placeholder='Rechercher nom, email, téléphone…' value='${esc(flt.q || '')}' onchange='BU.flt(this.dataset.k,this.value)'></div>
  <div style='overflow-x:auto'><table><tr><th>Identité</th><th>Produit</th><th>Contact</th><th>Début</th><th>Fin d’abonnement</th><th>Utilisation</th><th>Inscrit par</th></tr>${list.map(s => `<tr><td>${lnk(s.id, s.full_name || s.email || 'Sans nom')}<br>${rsTag(s)}</td><td><small>${esc(s.product)}</small></td><td><small>${esc(s.email)}<br>${s.phone ? `<a target='_blank' href='${wa(s.phone)}'>${esc(s.phone)}</a>` : ''}</small></td><td>${fmtD(s.starts_on)}</td><td>${fmtD(s.ends_on)}<br><small class='mu'>${restant(s)}</small></td><td><small>${s.days_30} j / 30 · ${s.usage_count} ouvertures<br>Dernière : ${s.last_used_at ? fmtD(s.last_used_at) : 'jamais'}</small></td><td><small>${esc(s.ambassador_name || '—')}</small></td></tr>`).join('') || '<tr><td colspan=7 class=mu>Aucun abonné.</td></tr>'}</table></div></div>`;
}
async function client(id) {
  act(async () => {
    const d = await rpc('bureau_client_detail', { p_sub: id }), s = d.sub, sl = d.sale, am = d.ambassador, u = d.usage, rq = d.request;
    const days = new Set((u.recent_days || []).map(x => String(x).slice(0, 10)));
    const bar = Array.from({ length: 30 }, (_, i) => { const dt = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10); return `<span title='${dt}' style='display:inline-block;width:7px;height:16px;margin-right:1px;border-radius:2px;background:${days.has(dt) ? 'var(--ok)' : 'var(--bd)'}'></span>`; }).join('');
    const exp = s.reg_status === 'active' && s.ends_on && s.ends_on < new Date().toISOString().slice(0, 10);
    const ln = (k, v) => `<div class='row' style='padding:6px 0'><small>${k}</small><span style='text-align:right'>${v}</span></div>`;
    modal(`<h2>${esc(s.full_name || s.email || 'Abonné')}</h2><p style='margin:0 0 8px'>${rsTag({ expired: exp, reg_status: s.reg_status })} <small class='mu'>${esc(s.product)}</small></p>
    <div class='box'><b>Coordonnées</b>${ln('Email', esc(s.email || '—'))}${ln('Téléphone', s.phone ? `<a target='_blank' href='${wa(s.phone)}'>${esc(s.phone)}</a>` : '—')}${ln('Inscrit le', fmtD(s.created_at))}</div>
    <div class='box'><b>Abonnement et paiement</b>${ln('Début', fmtD(s.starts_on))}${ln('Fin', fmtD(s.ends_on) + (s.ends_on ? ' · ' + restant({ days_left: Math.round((new Date(s.ends_on) - new Date(new Date().toISOString().slice(0, 10))) / 864e5) }) : ''))}${sl ? ln('Montant', fc(sl.amount)) + ln('Moyen de paiement', esc(sl.payment_method || '—')) + ln('Payé / validé le', fmtD(sl.validated_at)) + ln('Code d’accès', esc(sl.access_code || '—')) + ln('Preuve de paiement', sl.has_proof ? 'oui' : 'non') + (sl.note ? ln('Note', esc(sl.note)) : '') : ln('Paiement', 'pas encore effectué')}${rq ? ln('Demande d’accès', esc(rq.status) + ' · ' + fmtD(rq.created_at)) : ''}</div>
    <div class='box'><b>Ambassadeur</b>${am ? ln('Nom', esc(am.full_name)) + ln('Code', esc(am.code || '—')) + ln('Zone', esc(am.university || '—')) : '<small class=mu>Aucun ambassadeur (vente directe).</small>'}</div>
    <div class='box'><b>Utilisation du Cahier</b>${ln('Première utilisation suivie', u.first_used ? fmtD(u.first_used) : 'pas encore')}${ln('Dernière ouverture', s.last_used_at ? fmtT(s.last_used_at) : 'jamais')}${ln('Jours d’utilisation (total)', u.total_days)}${ln('Ouvertures', s.usage_count)}<div style='margin-top:6px'>${bar}</div><small class='mu'>30 derniers jours (vert = utilisé)</small></div>
    <div class='box'><b>Préoccupations (${d.tickets.length})</b>${d.tickets.map(t => `<div class='row' style='display:block'><small>${fmtT(t.created_at)} · ${TKS[t.status]}${t.category ? ' · ' + esc(t.category) : ''}</small><br>${esc(t.message)}${t.answer ? `<br><small class='up'>↳ ${esc(t.answer)}</small>` : ''}</div>`).join('') || '<small class=mu>Aucune.</small>'}</div>
    ${d.other_sales.length ? `<div class='box'><b>Autres achats de cette personne</b>${d.other_sales.map(o => ln(fmtD(o.created_at), esc(o.status) + ' · ' + fc(o.amount))).join('')}</div>` : ''}
    <div class='box'><b>Messages envoyés dans son Cahier (${d.messages.length})</b>${d.messages.map(m => `<div class='row' style='display:block'><small>${fmtT(m.created_at)} · ${esc(m.by || '')} · ${m.read_at ? 'lu le ' + fmtT(m.read_at) : 'pas encore lu'}</small><br>${esc(m.body)}</div>`).join('') || '<small class=mu>Aucun.</small>'}
    <textarea id='cmT' rows='3' placeholder='Écrire un message : il apparaîtra comme notification dans son Cahier…' style='margin-top:8px'></textarea><button class='p' data-i='${id}' onclick='BU.clientMsg(this.dataset.i)'>Envoyer dans son Cahier</button></div>
    <button class='s' style='width:100%;margin-top:6px' onclick='BU.closeModal()'>Fermer</button>`);
  });
}
function callCur() {
  if (!window.ADG_CALL) return alert('Appel indisponible.');
  if (conv && conv.startsWith('ext:')) { const t = tgt(conv.slice(4)) || {}; ADG_CALL.call({ profile: conv.slice(4), label: t.full_name }); }
  else if (conv && conv.startsWith('dm:') && conv !== 'dm:sys') { const p = person(conv.slice(3)) || {}; ADG_CALL.call({ member: conv.slice(3), label: p.full_name }); }
  else alert('Les appels se font en tête-à-tête : ouvrez une conversation avec une personne.');
}
const pickImg = () => $('#imgF').click();
async function sendImg(inp) { const f = inp.files[0]; if (!f) return; act(async () => { const p = await upload(f, 'img'); await rpc('bureau_ext_send_media', { p_profile: conv.slice(4), p_kind: 'image', p_path: p, p_dur: null, p_body: '' }); await loadMsgs(); render(); }, 'Image envoyée'); }
let recS = null;
async function rec() {
  const b = $('#recB'); if (recS) { recS.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) return alert('L\u2019enregistrement audio n\u2019est pas disponible sur ce navigateur.');
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return alert('Micro refusé ou indisponible.'); }
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'], mime = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  const mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }), chunks = [], t0 = Date.now(), target = conv.slice(4);
  const tm = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); if (b) b.textContent = '⏹ ' + s + ' s'; if (s >= 240) mr.stop(); }, 500);
  mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  mr.onstop = () => { clearInterval(tm); stream.getTracks().forEach(t => t.stop()); recS = null; const dur = Math.min(240, Math.max(1, Math.round((Date.now() - t0) / 1000))), bt = (mr.mimeType || 'audio/webm').split(';')[0], ext = bt.includes('mp4') ? 'm4a' : bt.includes('ogg') ? 'ogg' : 'webm'; act(async () => { const p = await upload(new File([new Blob(chunks, { type: bt })], 'v.' + ext, { type: bt }), 'audio'); await rpc('bureau_ext_send_media', { p_profile: target, p_kind: 'audio', p_path: p, p_dur: dur, p_body: '' }); await loadMsgs(); render(); }, 'Vocal envoyé'); };
  recS = mr; mr.start(); if (b) b.textContent = '⏹ 0 s';
}
const fmtS = s => s >= 60 ? Math.floor(s / 60) + ' min ' + (s % 60) + ' s' : s + ' s';
async function tSuivi() {
  const rows = await rpc('bureau_activity_report', { p_days: 70 }), kind = isDir() ? (flt.sk || 'commercial') : 'manager', L = rows.filter(r => r.actor_kind === kind);
  const iso = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), win = (a, b) => L.filter(r => r.day >= iso(b) && r.day <= iso(a));
  const sum = l => { const o = { texts: 0, images: 0, audios: 0, audio_seconds: 0, calls: 0, call_seconds: 0, received: 0 }; l.forEach(r => { for (const k in o) o[k] += +r[k] || 0; }); o.msgs = o.texts + o.images + o.audios; o.days = new Set(l.map(r => r.day)).size; return o; };
  const P = [win(0, 0), win(1, 1), win(0, 6), win(7, 13), win(0, 29), win(30, 59)].map(sum);
  const M = [['Messages envoyés', 'msgs'], ['… texte', 'texts'], ['… images', 'images'], ['… vocaux', 'audios'], ['Durée des vocaux', 'audio_seconds', 1], ['Appels', 'calls'], ['Durée des appels', 'call_seconds', 1], ['Réponses reçues', 'received'], ['Jours d\u2019activité', 'days']];
  const v = (x, t) => t ? fmtS(x) : x, dl = (a, b, t) => { const d = a - b; if (!a && !b) return ''; return `<small style='color:var(--${d >= 0 ? 'ok' : 'ko'})'>${d >= 0 ? '▲' : '▼'} ${t ? fmtS(Math.abs(d)) : Math.abs(d)}</small>`; };
  const days = [...new Set(L.map(r => r.day))].sort().reverse().slice(0, 14);
  const actors = [...new Map(L.map(r => [r.actor_id, r.actor_name])).entries()];
  const mine = id => L.filter(r => r.actor_id === id), td = iso(0);
  return `<p class='hello'>Suivi d\u2019activité</p><div class='card'>${isDir() ? `<select data-k='sk' onchange='BU.flt(this.dataset.k,this.value)'><option value='commercial' ${kind === 'commercial' ? 'selected' : ''}>Responsable et équipe Commercial & Marketing (avec les managers)</option><option value='manager' ${kind === 'manager' ? 'selected' : ''}>Managers (avec leurs ambassadeurs)</option></select>` : `<b>Managers (avec leurs ambassadeurs)</b>`}<p class='mu' style='margin:6px 0 0'><small>Fuseau Kinshasa. Les appels apparaissent dès que la fonction d\u2019appel sera activée. Pour les managers, seuls les textes, images et vocaux du chat sont comptés (durée des vocaux non disponible).</small></p></div>
  <div class='card'><h2>📈 Comparaison jour, semaine, mois</h2><div style='overflow-x:auto'><table><tr><th>Indicateur</th><th>Aujourd\u2019hui</th><th>Hier</th><th>Δ</th><th>7 j</th><th>7 j préc.</th><th>Δ</th><th>30 j</th><th>30 j préc.</th><th>Δ</th></tr>${M.map(([n, k, t]) => `<tr><td>${n}</td><td><b>${v(P[0][k], t)}</b></td><td>${v(P[1][k], t)}</td><td>${dl(P[0][k], P[1][k], t)}</td><td><b>${v(P[2][k], t)}</b></td><td>${v(P[3][k], t)}</td><td>${dl(P[2][k], P[3][k], t)}</td><td><b>${v(P[4][k], t)}</b></td><td>${v(P[5][k], t)}</td><td>${dl(P[4][k], P[5][k], t)}</td></tr>`).join('')}</table></div></div>
  <div class='card'><h2>👤 Évaluation par personne</h2><div style='overflow-x:auto'><table><tr><th>Personne</th><th>Aujourd\u2019hui</th><th>Première / dernière activité</th><th>7 jours</th><th>Jours actifs (7 j)</th><th>Dernière activité</th></tr>${actors.map(([id, nm]) => { const a = mine(id), t = sum(a.filter(r => r.day === td)), w = sum(a.filter(r => r.day >= iso(6))), f = a.filter(r => r.day === td), last = a.map(r => r.last_at).sort().pop(); return `<tr><td><b>${esc(nm)}</b></td><td>${t.msgs ? '✅ ' + t.msgs + ' msg' + (t.audios ? ' · ' + t.audios + ' vocal' : '') : '⚠️ aucune activité'}</td><td><small>${f.length ? fmtT(f.map(r => r.first_at).sort()[0]) + ' → ' + fmtT(f.map(r => r.last_at).sort().pop()) : '—'}</small></td><td>${w.msgs} msg · ${fmtS(w.audio_seconds)} vocal</td><td>${w.days} / 7</td><td><small>${last ? fmtT(last) : '—'}</small></td></tr>`; }).join('') || '<tr><td colspan=6 class=mu>Aucune activité enregistrée.</td></tr>'}</table></div></div>
  <div class='card'><h2>🗓 Jour par jour (14 derniers jours)</h2><div style='overflow-x:auto'><table><tr><th>Jour</th><th>Messages</th><th>Vocaux</th><th>Durée vocaux</th><th>Appels</th><th>Personnes actives</th></tr>${days.map(d => { const l = L.filter(r => r.day === d), s = sum(l); return `<tr><td>${fmtD(d)}</td><td><b>${s.msgs}</b></td><td>${s.audios}</td><td>${fmtS(s.audio_seconds)}</td><td>${s.calls}</td><td>${new Set(l.map(r => r.actor_id)).size}</td></tr>`; }).join('') || '<tr><td colspan=6 class=mu>Aucune donnée.</td></tr>'}</table></div></div>`;
}
async function clientMsg(id) { const t = $('#cmT').value; act(async () => { await rpc('bureau_client_message', { p_sub: id, p_body: t }); closeModal(); await client(id); }, 'Message envoyé dans son Cahier'); }

/* ================= MESSAGERIE ET DOSSIERS ================= */
function convs() {
  const c = [];
  if (me.department_id) c.push({ key: 'dept:' + me.department_id, label: '👥 ' + deptName(me.department_id) + ' (équipe)' });
  /* salons des autres départements : privés, jamais affichés */
  if (msgs.some(m => m.is_system)) c.push({ key: 'dm:sys', label: '📨 Messages automatiques' });
  dir.filter(p => p.id !== me.id && canTalk(p)).forEach(p => c.push({ key: 'dm:' + p.id, label: '👤 ' + p.full_name + (p.bureau_role === 'dept_head' ? ' · responsable' : '') }));
  targets.filter(t => t.role === 'manager' || ext.some(x => x.profile_id === t.id)).forEach(t => c.push({ key: 'ext:' + t.id, label: (t.role === 'manager' ? '🎓 Manager · ' : '🧑 Ambassadeur · ') + t.full_name }));
  return c;
}
const hasG = g => grants.some(x => x.member_id === me.id && x.grant_key === g);
const tgt = id => targets.find(t => t.id === id);
const canTalk = y => { if (y.status && y.status !== 'active') return false; if (isDir()) return true; if (me.department_id && me.department_id === y.department_id) return true; if (me.bureau_role === 'dept_head' && (y.bureau_role === 'ceo' || y.bureau_role === 'assistant' || hasG('depts'))) return true; return msgs.some(m => m.sender_id === y.id && m.recipient_id === me.id); };
const openDm = id => { tab = 'msg'; conv = 'dm:' + id; render(); };
const convMsgs = k => k.startsWith('ext:') ? ext.filter(x => x.profile_id === k.slice(4)).map(x => ({ id: x.id, sender_id: x.from_bureau ? me.id : x.profile_id, kind: x.kind || 'text', file_path: x.file_path, duration_sec: x.duration_sec, body: x.body, title: '', created_at: x.created_at })) : msgs.filter(m => convKey(m) === k);
async function tMsg() {
  const cs = convs(); if (!conv || !cs.some(c => c.key === conv)) conv = (cs[0] || {}).key || null;
  const unread = k => convMsgs(k).filter(m => m.sender_id !== me.id && (!reads[k] || new Date(m.created_at) > new Date(reads[k]))).length;
  const list = conv ? convMsgs(conv) : [], cur = cs.find(c => c.key === conv);
  if (conv) { const last = list[list.length - 1]; if (last && unread(conv)) { reads[conv] = new Date().toISOString(); rpc('bureau_mark_read', { p_key: conv }).catch(() => {}); setTimeout(renderNav, 0); } }
  const canWrite = conv && conv !== 'dm:sys';
  const pickT = targets.filter(t => !cs.some(c => c.key === 'ext:' + t.id));
  const picker = pickT.length ? `<select style='margin-top:8px' onchange='if(this.value)BU.openExt(this.value)'><option value=''>➕ Écrire à un manager ou un ambassadeur…</option>${pickT.map(t => `<option value='${t.id}'>${esc((t.role === 'manager' ? 'Manager · ' : 'Ambassadeur · ') + t.full_name)}</option>`).join('')}</select>` : '';
  const bubbles = await Promise.all(list.map(async m => `<div class="msg ${m.sender_id === me.id ? 'mine' : ''}"><small><b>${esc(m.is_system ? 'ADG Bureau' : (person(m.sender_id) || tgt(m.sender_id) || {}).full_name || '—')}</b> · ${fmtT(m.created_at)}</small><br>${m.kind === 'dossier' ? `🗂 <b>${esc(m.title)}</b>${m.file_path ? ` — <a href="${esc(await signed(m.file_path))}" target="_blank">ouvrir le fichier</a>` : ''}<br>` : ''}<span style="white-space:pre-line">${esc(m.body)}</span>${m.kind === 'image' && m.file_path ? `<br><img src='${esc(await signed(m.file_path))}' style='max-width:100%;border-radius:10px;margin-top:4px'>` : ''}${m.kind === 'audio' && m.file_path ? `<br><audio controls preload='none' src='${esc(await signed(m.file_path))}' style='max-width:100%'></audio> <small>${m.duration_sec || 0} s</small>` : ''}</div>`));
  return `<p class="hello">Messagerie</p><div class="split"><div class="card convs">${cs.map(c => `<button class="cv ${c.key === conv ? 'on' : ''}" onclick="BU.setConv('${c.key}')">${esc(c.label)}${unread(c.key) ? `<span class="bd">${unread(c.key)}</span>` : ''}</button>`).join('') || '<p class="mu">Aucune conversation.</p>'}${picker}</div>
  <div class="card"><h2>${esc(cur ? cur.label : '')}</h2><div class="msgs" id="ml">${bubbles.join('') || '<p class="mu">Aucun message.</p>'}</div>${canWrite ? `<form onsubmit="BU.send(event)" style="margin-top:8px"><textarea id="mT" rows="2" placeholder="Écrire un message…"></textarea><div class="acts"><button class="p" style="width:auto">Envoyer</button><button type="button" class="s" onclick="BU.dossierModal()">🗂 Envoyer un dossier</button>${conv.startsWith('dept:') ? '' : `<button type='button' class='s' onclick='BU.callCur()'>📞 Appeler</button>`}${conv.startsWith('ext:') ? `<button type='button' class='s' onclick='BU.pickImg()'>📷 Image</button><button type='button' class='s' id='recB' onclick='BU.rec()'>🎤 Vocal</button><input id='imgF' type='file' accept='image/*' style='display:none' onchange='BU.sendImg(this)'>` : ''}</div></form>` : ''}</div></div>`;
}
const setConv = k => { conv = k; render(); };
async function send(e) {
  e.preventDefault(); const t = $('#mT').value.trim(); if (!t) return;
  act(async () => { if (conv.startsWith('ext:')) await rpc('bureau_ext_send', { p_profile: conv.slice(4), p_body: t }); else await rpc('bureau_send', { p_to: conv.startsWith('dm:') ? conv.slice(3) : null, p_dept: conv.startsWith('dept:') ? conv.slice(5) : null, p_kind: 'text', p_body: t }); await loadMsgs(); render(); });
}
function dossierModal() {
  if (conv.startsWith('ext:')) return toast('Les dossiers sont réservés aux échanges internes du Bureau.');
  modal(`<h2>🗂 Envoyer un dossier</h2><form onsubmit="BU.sendDossier(event)"><input id="dT" placeholder="Titre du dossier *" required><textarea id="dB" rows="3" placeholder="Note (optionnel)"></textarea><span class="lb">Fichier (PDF, Word ou image, 10 Mo max)</span><input id="dF" type="file" accept=".pdf,.doc,.docx,image/*"><p class="err" id="dE"></p><button class="p" id="dBt">Envoyer</button><button type="button" class="s" style="width:100%;margin-top:8px" onclick="BU.closeModal()">Annuler</button></form>`);
}
async function sendDossier(e) {
  e.preventDefault(); const b = $('#dBt'); b.disabled = true; b.textContent = 'Envoi…';
  try {
    const f = $('#dF').files[0], path = f ? await upload(f, 'dossier') : null;
    await rpc('bureau_send', { p_to: conv.startsWith('dm:') ? conv.slice(3) : null, p_dept: conv.startsWith('dept:') ? conv.slice(5) : null, p_kind: 'dossier', p_body: $('#dB').value, p_title: $('#dT').value, p_file: path });
    closeModal(); await loadMsgs(); toast('Dossier envoyé'); render();
  } catch (x) { $('#dE').textContent = errT(x); b.disabled = false; b.textContent = 'Envoyer'; }
}
async function tDos() {
  const ds = msgs.filter(m => m.kind === 'dossier').reverse();
  const rows = await Promise.all(ds.map(async m => { const mine = m.sender_id === me.id, other = mine ? (m.recipient_id ? (person(m.recipient_id) || {}).full_name : deptName(m.department_id)) : (person(m.sender_id) || {}).full_name; return `<div class="row" style="align-items:flex-start"><div><b>${esc(m.title)}</b> <span class="tag ${mine ? 't-pending' : 't-validated'}">${mine ? 'Envoyé' : 'Reçu'}</span><br><small>${mine ? 'À : ' : 'De : '}${esc(other || '—')} · ${fmtT(m.created_at)}</small>${m.body ? `<br><span style="white-space:pre-line">${esc(m.body)}</span>` : ''}</div>${m.file_path ? `<a class="s btn" target="_blank" href="${esc(await signed(m.file_path))}">Ouvrir</a>` : ''}</div>`; }));
  return `<p class="hello">Dossiers</p><div class="card"><p class="mu" style="margin:0 0 8px"><small>Dossiers reçus et envoyés. Pour en envoyer un, ouvrez la Messagerie puis « Envoyer un dossier ».</small></p>${rows.join('') || '<p class="mu">Aucun dossier pour le moment.</p>'}<button class="s" onclick="BU.go('msg')">Aller à la messagerie</button></div>`;
}

/* ================= SITE WEB (CEO) ================= */
let siteEditId = null, siteList = [], siteSeen = {};
const SITE_ALERT = ['whatsapp', 'devis', 'welcome', 'form', 'call', 'mail'];
const SITE_ICON = { page: '📄', section: '👁', click: '🖱', whatsapp: '💬', call: '📞', mail: '✉️', devis: '📝', form: '🧾', welcome: '👋' };
const LK = 'display:inline-block;padding:9px 13px;border-radius:10px;font-weight:700;text-decoration:none;font-size:14px;';
const waNum = p => { const raw = String(p || '').trim(); let d = raw.replace(/[^0-9]/g, ''); if (raw.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '243' + d.slice(1); else if (d.length === 9) d = '243' + d; return d; };
const siteDur = (a, b) => { const s = Math.max(0, Math.round((new Date(b) - new Date(a)) / 1000)); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s'; };
const siteDev = d => d === 'mobile' ? 'Mobile' : d === 'tablet' ? 'Tablette' : 'Ordinateur';
const siteTime = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/* Alerte instantanée : visiteur qui arrive, ou qui agit (WhatsApp, devis, formulaire…) */
function siteLive(p) {
  if (!me || me.bureau_role !== 'ceo' || !p.new) return;
  const r = p.new, ev = Array.isArray(r.events) ? r.events : [], prev = siteSeen[r.id];
  let msg = '';
  if (p.eventType === 'INSERT') msg = '🌐 Nouveau visiteur sur le site · ' + siteDev(r.device) + (r.referrer && r.referrer !== 'direct' ? ' · via ' + r.referrer : ' · accès direct');
  else if (prev !== undefined) { const fresh = ev.slice(prev).filter(e => SITE_ALERT.includes(e.k)); if (fresh.length) msg = '🌐 Visiteur : ' + fresh[fresh.length - 1].v; }
  siteSeen[r.id] = ev.length;
  if (msg) { toast(msg); if (document.hidden && window.Notification && Notification.permission === 'granted') { try { new Notification('ANSWER DIGITAL', { body: msg }); } catch (e) { /* ignore */ } } }
  const ti = document.getElementById('sp_title'), fi = document.getElementById('sp_file');
  if (tab === 'site' && !typing() && !(ti && ti.value) && !(fi && fi.files && fi.files.length)) render();
}

async function tSite() {
  if (!me || me.bureau_role !== 'ceo') return `<div class='card'><p class='err'>Réservé au CEO.</p></div>`;
  const [st, posts, live, inbox] = await Promise.all([rpc('ceo_site_stats'), rpc('ceo_site_posts_list'), rpc('ceo_site_live_list'), rpc('ceo_site_inbox_list')]);
  const s = st || {}, list = posts || [], lv = live || [], ib = inbox || [];
  siteList = list;
  lv.forEach(x => { if (siteSeen[x.id] === undefined) siteSeen[x.id] = (x.events || []).length; });
  const online = lv.filter(x => Date.now() - new Date(x.last_seen_at) < 90000).length;
  const daily = Array.isArray(s.daily) ? s.daily : [];
  const mx = Math.max(1, ...daily.map(d => d.visits || 0));
  const bars = daily.map(d => `<div style='flex:1;text-align:center'><div style='height:60px;display:flex;align-items:flex-end'><div title='${esc(String(d.day).slice(0, 10))} : ${d.visits || 0}' style='width:100%;background:var(--ac);border-radius:4px 4px 0 0;height:${Math.max(4, Math.round((d.visits || 0) / mx * 100))}%'></div></div><small class='mu' style='font-size:9px'>${esc(String(d.day).slice(8, 10))}</small></div>`).join('');
  const ed = list.find(p => p.id === siteEditId) || {};

  const liveRow = x => {
    const on = Date.now() - new Date(x.last_seen_at) < 90000, ev = Array.isArray(x.events) ? x.events : [];
    const al = ev.filter(e => SITE_ALERT.includes(e.k)).length;
    return `<details class='box'><summary>${on ? '🟢 En ligne' : '⚪ Terminée'} · ${siteDev(x.device)} · <b>${siteDur(x.started_at, x.last_seen_at)}</b>${x.referrer ? ' · ' + esc(x.referrer) : ''}${al ? ' · ⚡' + al : ''}<br><small>${fmtT(x.started_at)} · arrivé sur ${esc(x.landing || '/')}</small></summary>${ev.map(e => `<div style='font-size:13px;padding:3px 0'><small>${siteTime(e.at)}</small> ${SITE_ICON[e.k] || '•'} ${esc(e.k === 'page' ? 'Page : ' + e.v : e.v)}</div>`).join('')}</details>`;
  };

  const inboxRow = i => {
    const wa = waNum(i.phone);
    const hi = 'Bonjour ' + (i.full_name || '') + ', merci pour votre demande envoyée via le site ANSWER DIGITAL' + (i.solution ? ' (' + i.solution + ')' : '') + '. ';
    const waUrl = wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent(hi) : '';
    const mUrl = i.email ? 'mailto:' + encodeURIComponent(i.email).replace(/%40/g, '@') + '?subject=' + encodeURIComponent('Votre demande – ANSWER DIGITAL') + '&body=' + encodeURIComponent(hi) : '';
    return `<div class='box' style='${i.handled ? 'opacity:.55' : ''}'><small>${fmtT(i.created_at)}${i.handled ? ' · ✓ traité' : ' · 🆕'}</small><br><b>${esc(i.full_name)}</b>${i.organization ? ' — ' + esc(i.organization) : ''}<br><small>${esc(i.solution || '')}${i.budget ? ' · ' + esc(i.budget) : ''}${i.deadline ? ' · ' + esc(i.deadline) : ''}</small><p style='white-space:pre-line;margin:6px 0'>${esc(i.description)}</p><div style='display:flex;flex-wrap:wrap;gap:8px;align-items:center'>${waUrl ? `<a href='${esc(waUrl)}' target='_blank' rel='noopener' style='${LK}background:#25D366;color:#04210f'>💬 ${esc(i.phone)}</a>` : ''}${mUrl ? `<a href='${esc(mUrl)}' style='${LK}background:#2b3a55;color:#fff'>✉️ ${esc(i.email)}</a>` : ''}<button class='s' data-i='${i.id}' data-d='${i.handled ? 0 : 1}' onclick='BU.siteDone(this.dataset.i, this.dataset.d)'>${i.handled ? 'Rouvrir' : '✓ Marquer traité'}</button></div></div>`;
  };

  const media = ed.media_url ? (ed.media_type === 'video' ? `<video src='${esc(ed.media_url)}' controls preload='metadata' style='width:100%;max-height:180px;border-radius:10px'></video>` : `<img src='${esc(ed.media_url)}' style='width:100%;max-height:180px;object-fit:cover;border-radius:10px'>`) + `<label class='chk'><input type='checkbox' id='sp_rm'> Retirer ce média</label>` : '';

  let h = `<p class='hello'>Site web</p>`;
  h += `<div class='grid'><div class='kpi'><small>🟢 En ligne</small><b>${online}</b></div><div class='kpi'><small>Aujourd’hui</small><b>${s.today || 0}</b></div><div class='kpi'><small>7 jours</small><b>${s.week || 0}</b></div><div class='kpi'><small>30 jours</small><b>${s.month || 0}</b></div><div class='kpi'><small>Total visites</small><b>${s.total || 0}</b></div><div class='kpi'><small>Visiteurs uniques</small><b>${s.unique_total || 0}</b></div></div>`;
  if (window.Notification && Notification.permission === 'default') h += `<button class='s' onclick='BU.siteNotif()'>🔔 Activer les alertes sur cet appareil</button>`;
  h += `<div class='card'><h2>✉️ Messages reçus du site (${ib.filter(x => !x.handled).length} à traiter)</h2>${ib.map(inboxRow).join('') || `<p class='mu'>Aucun message pour le moment.</p>`}</div>`;
  h += `<div class='card'><h2>👀 Visiteurs et ce qu’ils font</h2>${lv.slice(0, 15).map(liveRow).join('') || `<p class='mu'>Aucune visite enregistrée pour le moment.</p>`}<p class='mu' style='margin:8px 0 0'><small>Touchez une ligne pour voir les actions détaillées. La durée est le temps passé sur le site.</small></p></div>`;
  h += `<div class='card'><h2>🌐 Visites des 14 derniers jours</h2><div style='display:flex;gap:3px;align-items:flex-end'>${bars}</div><p class='mu' style='margin:8px 0 0'><small>Mis à jour : ${s.updated_at ? fmtT(s.updated_at) : '—'} (toutes les 5 minutes). Une visite = une session de 30 minutes.</small></p></div>`;
  h += `<div class='card'><h2>${ed.id ? '✏️ Modifier la publication' : '📣 Nouvelle publication sur le site'}</h2><input id='sp_title' placeholder='Titre' maxlength='160' value='${esc(ed.title || '')}'><textarea id='sp_body' rows='5' maxlength='5000' placeholder='Texte de l’annonce'>${esc(ed.body || '')}</textarea><select id='sp_kind'><option value='annonce'${ed.kind === 'actualite' ? '' : ' selected'}>Annonce importante</option><option value='actualite'${ed.kind === 'actualite' ? ' selected' : ''}>Actualité</option></select>${media}<label class='mu'><small>📎 Image ou vidéo (facultatif · 45 Mo max · MP4 conseillé)</small></label><input type='file' id='sp_file' accept='image/*,video/*'><label class='chk'><input type='checkbox' id='sp_pin'${ed.pinned ? ' checked' : ''}> Mettre à la une (en haut)</label><label class='chk'><input type='checkbox' id='sp_pub'${ed.id && !ed.published ? '' : ' checked'}> Visible sur le site</label><button class='p' id='sp_btn' onclick='BU.siteSave()'>${ed.id ? 'Enregistrer' : 'Publier'}</button>${ed.id ? `<button class='s' style='margin-top:8px' onclick='BU.siteEdit()'>Annuler</button>` : ''}</div>`;
  h += `<div class='card'><h2>Publications (${list.length})</h2>${list.map(p => `<div class='row' style='align-items:flex-start'><div><b>${esc(p.title)}</b> <span class='tag ${p.published ? 't-validated' : 't-pending'}'>${p.published ? 'En ligne' : 'Masquée'}</span>${p.pinned ? ` <span class='tag t-pending'>À la une</span>` : ''}<br><small>${p.kind === 'actualite' ? 'Actualité' : 'Annonce'}${p.media_type === 'video' ? ' · 🎬 vidéo' : p.media_type === 'image' ? ' · 🖼 image' : ''} · ${fmtD(p.created_at)}</small></div><div class='acts'><button class='s' data-i='${p.id}' onclick='BU.siteEdit(this.dataset.i)'>Modifier</button><button class='ko' data-i='${p.id}' onclick='BU.siteDel(this.dataset.i)'>Supprimer</button></div></div>`).join('') || `<p class='mu'>Aucune publication.</p>`}</div>`;
  return h;
}
const SITE_BU = {
  siteEdit(id) { siteEditId = id || null; render(); },
  async siteNotif() {
    if (!window.Notification) { alert('Les alertes ne sont pas disponibles sur cet appareil.'); return; }
    const r = await Notification.requestPermission();
    toast(r === 'granted' ? 'Alertes activées (application ouverte ou en arrière-plan).' : 'Alertes refusées.');
    render();
  },
  async siteDone(id, d) { await act(async () => { await rpc('ceo_site_inbox_done', { p_id: id, p_done: String(d) === '1' }); await render(); }); },
  async siteSave() {
    const g = i => document.getElementById(i);
    const title = g('sp_title').value.trim();
    if (!title) { alert('Le titre est obligatoire.'); return; }
    const file = g('sp_file').files[0], old = siteList.find(p => p.id === siteEditId) || {}, rm = g('sp_rm') && g('sp_rm').checked;
    const btn = g('sp_btn'), label = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = file ? 'Envoi du fichier…' : 'Enregistrement…'; }
    await act(async () => {
      let url = null, type = null, path = null, keep = true;
      if (file) {
        const isV = file.type.startsWith('video/'), isI = file.type.startsWith('image/');
        if (!isV && !isI) throw new Error('Choisissez une image ou une vidéo.');
        if (file.size > 45 * 1024 * 1024) throw new Error('Fichier trop lourd (45 Mo maximum).');
        const ext = (file.name.split('.').pop() || (isV ? 'mp4' : 'jpg')).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
        path = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
        const up = await sb.storage.from('site-media').upload(path, file, { contentType: file.type, cacheControl: '31536000' });
        if (up.error) throw up.error;
        url = sb.storage.from('site-media').getPublicUrl(path).data.publicUrl;
        type = isV ? 'video' : 'image'; keep = false;
      } else if (rm) keep = false;
      await rpc('ceo_site_post_save', { p_id: siteEditId, p_title: title, p_body: g('sp_body').value, p_kind: g('sp_kind').value, p_pinned: g('sp_pin').checked, p_published: g('sp_pub').checked, p_media_url: url, p_media_type: type, p_media_path: path, p_keep_media: keep });
      if (!keep && old.media_path) Promise.resolve(sb.storage.from('site-media').remove([old.media_path])).catch(() => {});
      siteEditId = null; await render();
    }, 'Publication enregistrée. Elle apparaît sur le site en moins d’une minute.');
    const b2 = g('sp_btn'); if (b2 && b2.disabled) { b2.disabled = false; b2.textContent = label; }
  },
  async siteDel(id) {
    if (!confirm('Supprimer cette publication ?')) return;
    const old = siteList.find(p => p.id === id) || {};
    await act(async () => {
      await rpc('ceo_site_post_delete', { p_id: id });
      if (old.media_path) Promise.resolve(sb.storage.from('site-media').remove([old.media_path])).catch(() => {});
      await render();
    }, 'Publication supprimée.');
  },
};
window.BU = { ...SITE_BU, callCur, pickImg, sendImg, rec, menu, adm, client, clientMsg, setGrant, openExt, boot, login, logout, accept, go, copyLink, newLink, setStatus, setPay, delDept, holdInvite, addDept, stdDepts, invite, viewDoc, closeModal, mgrTeam, mgrGroup, back, ask, closeReq, groupPost, flt: setFlt, payModal, doPay, answer, setConv, send, dossierModal, sendDossier, openDm, toast };
boot().finally(() => setTimeout(() => { const s = $('#splash'); if (s) { s.classList.add('off'); setTimeout(() => s.remove(), 500); } }, 600));
})();
