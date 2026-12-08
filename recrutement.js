/* Recrutement : tests chronométrés (managers et ambassadeurs), liens à usage unique
   - Page candidat : ?test=JETON (lien valable une seule fois, sans compte)
   - Onglet admin « 🧪 Test » : liens, candidats, notation, décision en un clic, questions
   Base : sql/013 + migration 014 (Supabase) */
(function () {
  const Q = new URLSearchParams(location.search).get('test') || '';
  const KEY = 'adg_rt_' + Q;
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = m => { if (typeof toast === 'function') toast(m); else alert(m); };
  const $q = s => document.querySelector(s);
  const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  let tick = null, cur = null, busy = false;

  /* ====================== PAGE CANDIDAT ====================== */
  const CSS = '<style>.rt{max-width:560px;margin:0 auto;padding:16px 14px 40px}.rt .logo{text-align:center;margin:8px 0 12px}.rtt{font-size:30px;font-weight:800;font-variant-numeric:tabular-nums}.rtbar{height:8px;border-radius:99px;background:var(--bd);overflow:hidden;margin:6px 0 14px}.rtbar>i{display:block;height:100%;background:var(--ac);transition:width .3s linear}.rtbar.lo>i{background:var(--ko)}.rto{display:block;width:100%;text-align:left;margin:8px 0;padding:13px;border:2px solid var(--bd);border-radius:12px;background:var(--card);color:var(--tx);font:inherit;cursor:pointer}.rto.on{border-color:var(--ac);box-shadow:0 0 0 2px var(--ac) inset}.rt textarea{width:100%;min-height:150px;box-sizing:border-box}.rtq{font-size:17px;line-height:1.45;margin:8px 0 12px}</style>';
  const wrap = body => CSS + `<div class='rt'><div class='logo'>${typeof LOGO === 'function' ? LOGO(56) : ''}</div>${body}</div>`;
  const invalid = () => { $q('#app').innerHTML = wrap(`<div class='card'><h2>Lien non valide</h2><p>Ce lien a déjà été utilisé ou n'est plus valide. Chaque lien ne peut servir qu'une seule fois : demandez-en un nouveau à l'équipe Answer Digital.</p></div>`); };

  async function run() {
    document.addEventListener('visibilitychange', () => { if (document.hidden && cur) sb.rpc('rt_flag', { p_secret: cur.sec }); });
    const sec = localStorage.getItem(KEY);
    if (sec) return next(sec);
    const info = await sb.rpc('rt_info', { p_token: Q });
    if (info.error || !info.data) return invalid();
    intro(info.data);
  }

  function intro(info) {
    $q('#app').innerHTML = wrap(`<div class='card'><h2>${E(info.title)}</h2>${info.position ? `<p>Test destiné au poste de <b>${E(info.position)}</b></p>` : ''}<p><b>${info.count} questions</b> · environ ${Math.ceil(info.seconds / 60)} minutes au total.</p><ul style='padding-left:18px;line-height:1.6'><li>Ce lien est <b>à usage unique</b> : il devient invalide dès que vous commencez.</li><li>Chaque question a <b>son propre chrono</b> : le temps écoulé, la réponse n'est plus acceptée.</li><li>Pas de retour en arrière. Une seule tentative.</li><li>Ne quittez pas la page : chaque sortie est enregistrée.</li><li>Répondez seul(e), avec vos propres mots.</li></ul><form onsubmit='ADG_RT.start(event)' oninput='ADG_RT.saveDraft()' onchange='ADG_RT.saveDraft()' novalidate><input id='rn' placeholder='Nom complet (nom et prénom) *' required autocomplete='name'><input id='rp' type='tel' inputmode='tel' placeholder='Numéro WhatsApp * (ex. 0812345678)' required autocomplete='tel'><input id='re' type='email' placeholder='Adresse e-mail (facultative si vous avez WhatsApp)' autocomplete='email'><p class='mu'><small>* Obligatoire. Sans e-mail, votre numéro WhatsApp suffit.</small></p><p id='rer' class='err'></p><button class='p'>Commencer le test</button></form></div>`);
    restoreDraft();
  }

  /* Brouillons : coordonnées et réponses déjà tapées survivent à un rechargement de la page */
  const DK = 'adg_rt_draft_' + Q;
  function saveDraft() { try { localStorage.setItem(DK, JSON.stringify({ rn: $q('#rn').value, rp: $q('#rp').value, re: $q('#re').value })); } catch (e) { /* ignore */ } }
  function restoreDraft() { try { const o = JSON.parse(localStorage.getItem(DK) || '{}'); ['rn', 'rp', 're'].forEach(i => { const el = $q('#' + i); if (el && o[i]) el.value = o[i]; }); } catch (e) { /* ignore */ } }
  const AK = qid => 'adg_rt_ans_' + Q + '_' + qid;
  function saveAns() { try { if (cur) localStorage.setItem(AK(cur.qid), cur.kind === 'choice' ? String(cur.sel == null ? '' : cur.sel) : ($q('#rta') ? $q('#rta').value : '')); } catch (e) { /* ignore */ } }

  async function start(e) {
    e.preventDefault();
    const nm = $q('#rn').value.trim().split(' ').filter(Boolean).join(' '), ph = $q('#rp').value.replace(/[^0-9+]/g, ''), em = $q('#re').value.trim();
    const bad = !/^[^ ]{2,} [^ ]{2,}/.test(nm) ? 'Entrez votre nom complet (nom et prénom).' : !/^([+][0-9]{8,15}|00[0-9]{8,15}|243[0-9]{9}|0[0-9]{9}|[0-9]{9})$/.test(ph) ? 'Entrez un numéro WhatsApp valide (ex. 0812345678).' : (em && !/^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(em)) ? "Cette adresse e-mail n'est pas valide." : '';
    if (bad) { $q('#rer').textContent = bad; return; }
    const b = e.target.querySelector('button.p'); b.disabled = true;
    const r = await sb.rpc('rt_begin', { p_token: Q, p_name: $q('#rn').value, p_phone: $q('#rp').value, p_email: $q('#re').value });
    if (r.error) {
      const m = r.error.message || '';
      if (/LIEN_INVALIDE/.test(m)) return invalid();
      b.disabled = false;
      $q('#rer').textContent = /DEJA_PASSE/.test(m) ? 'Un test a déjà été passé avec ce téléphone ou cet e-mail.' : /POSTE_INVALIDE/.test(m) ? 'Choisissez le poste pour lequel vous passez le test.' : /NOM_INVALIDE/.test(m) ? 'Entrez votre nom complet (nom et prénom).' : /TELEPHONE_INVALIDE/.test(m) ? 'Entrez un numéro WhatsApp valide (ex. 0812345678).' : /EMAIL_INVALIDE/.test(m) ? "Cette adresse e-mail n'est pas valide." : /COORDONNEES/.test(m) ? 'Vérifiez vos informations.' : 'Erreur : ' + m;
      return;
    }
    localStorage.setItem(KEY, r.data);
    try { localStorage.removeItem(DK); } catch (x) { /* ignore */ }
    next(r.data);
  }

  async function next(sec) {
    clearInterval(tick);
    const r = await sb.rpc('rt_next', { p_secret: sec });
    if (r.error) { localStorage.removeItem(KEY); return invalid(); }
    if (r.data.done) return done();
    cur = Object.assign({ sec, sel: null }, r.data);
    show();
  }

  function show() {
    const q = cur; q.end = Date.now() + q.seconds * 1000;
    const body = q.kind === 'choice'
      ? q.options.map((o, i) => `<button type='button' class='rto' onclick='ADG_RT.pick(${i})'>${E(o)}</button>`).join('')
      : `<textarea id='rta' placeholder='Votre réponse…' oninput='ADG_RT.saveAns()' onpaste='return false' ondrop='return false'></textarea>`;
    $q('#app').innerHTML = wrap(`<div class='card'><div style='display:flex;justify-content:space-between;align-items:center'><small>Question ${q.index} / ${q.total}</small><span class='rtt' id='rtt'>${mmss(q.seconds)}</span></div><div class='rtbar' id='rtb'><i id='rti' style='width:100%'></i></div><p class='rtq'>${E(q.prompt)}</p>${body}<button class='p' id='rtv' onclick='ADG_RT.submit(false)' style='margin-top:10px'>Valider et passer à la suite</button></div>`);
    try { const sv = localStorage.getItem(AK(q.qid)); if (sv) { if (q.kind === 'choice') pick(parseInt(sv, 10)); else if ($q('#rta')) $q('#rta').value = sv; } } catch (e) { /* ignore */ }
    tick = setInterval(() => {
      const left = Math.max(0, Math.ceil((q.end - Date.now()) / 1000));
      const t = $q('#rtt'), i = $q('#rti'), b = $q('#rtb');
      if (t) t.textContent = mmss(left);
      if (i) i.style.width = Math.max(0, Math.min(100, (q.end - Date.now()) / (q.total_seconds * 10))) + '%';
      if (b && left <= 10) b.classList.add('lo');
      if (left <= 0) { clearInterval(tick); submit(true); }
    }, 250);
  }

  function pick(i) {
    if (!cur) return;
    cur.sel = i; saveAns();
    document.querySelectorAll('.rto').forEach((b, k) => b.classList.toggle('on', k === i));
  }

  async function submit(auto) {
    if (busy || !cur) return;
    busy = true; clearInterval(tick);
    const q = cur;
    const ans = q.kind === 'choice' ? (q.sel == null ? '' : String(q.sel)) : ($q('#rta') ? $q('#rta').value : '');
    const v = $q('#rtv'); if (v) v.disabled = true;
    try { localStorage.removeItem(AK(q.qid)); } catch (x) { /* ignore */ }
    try { await sb.rpc('rt_answer', { p_secret: q.sec, p_qid: q.qid, p_answer: ans }); } catch (e) { /* le serveur clôturera la question */ }
    busy = false; cur = null;
    next(q.sec);
  }

  function done() {
    clearInterval(tick); cur = null;
    $q('#app').innerHTML = wrap(`<div class='card' style='text-align:center'><h2>✅ Merci pour votre participation</h2><p>Nous vous remercions pour le temps et l'attention consacrés à ce test. Vos réponses ont bien été enregistrées.</p><p><b>Dès que votre candidature sera acceptée, vous recevrez un e-mail</b> vous invitant à une éventuelle interview.</p><p>Merci de l'intérêt que vous portez à Answer Digital.</p><p class='mu'><small>Vous pouvez fermer cette page.</small></p></div>`);
  }

  /* ====================== ONGLET ADMIN ====================== */
  const st = { tests: [], invs: [], qs: [], atts: [], ans: [], sel: null, loaded: false, err: '' };

  async function load() {
    const [t, i, q, a, an, ac] = await Promise.all([
      sb.from('rt_tests').select('*'),
      sb.from('rt_invites').select('*').order('created_at', { ascending: false }),
      sb.from('rt_questions').select('*').order('position'),
      sb.from('rt_attempts').select('*').order('started_at', { ascending: false }),
      sb.from('rt_answers').select('*'),
      sb.rpc('rt_account_status')
    ]);
    const er = t.error || i.error || q.error || a.error || an.error;
    st.err = er ? (/relation|does not exist|schema cache/i.test(er.message) ? 'SQL' : er.message) : '';
    st.tests = (t.data || []).sort((x, y) => x.kind === y.kind ? 0 : (x.kind === 'manager' ? -1 : 1));
    st.invs = i.data || []; st.qs = q.data || []; st.atts = a.data || []; st.ans = an.data || []; st.acc = {}; ((ac && ac.data) || []).forEach(x => { st.acc[x.attempt_id] = x.has_account; }); st.loaded = true;
  }

  const curTest = () => st.tests.find(x => x.id === st.sel) || st.tests[0];
  const univName = id => { const u = (typeof D !== 'undefined' && D.univ || []).find(x => x.id === id); return u ? u.name : ''; };
  const linkOf = v => location.origin + location.pathname.replace('index.html', '') + '?test=' + v.token;
  const tag = (txt, c) => `<span style='background:${c};color:#fff;padding:2px 8px;border-radius:99px;font-size:12px'>${txt}</span>`;
  const kindLabel = k => k === 'manager' ? 'manager' : 'ambassadeur';
  const NL = String.fromCharCode(10);
  const pad2 = n => String(n).padStart(2, '0');
  const dstr = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const tstr = d => pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  const dateLong = d => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const hourLong = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  const ivInfo = a => a.interview_at ? `📅 Entretien : ${E(dateLong(new Date(a.interview_at)))} à ${E(hourLong(new Date(a.interview_at)))} · ${E(a.interview_place || '')} · ${(st.acc || {})[a.id] ? '✅ RDV confirmé (compte créé)' : '⏳ en attente de confirmation (compte non créé)'}` : '';
  const waLink = (ph, txt) => 'https://wa.me/' + String(ph || '').replace(/[^0-9]/g, '') + (txt ? '?text=' + encodeURIComponent(txt) : '');

  /* ---- Éléments attendus : génération à partir du critère et de la question ---- */
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const RUBRIC = [
    [/leader|encadr|dirig|manag|equipe|deleg/, "montrer comment il motive, organise et suit son équipe (objectifs clairs, délégation, suivi des résultats)"],
    [/communic|persuas|vente|vendre|convain|negoci|argument|objection/, "argumenter avec des bénéfices concrets pour le client, répondre aux objections et rester respectueux"],
    [/integr|honnet|ethique|confiance|transparen|fraude|tricher/, "choisir l'honnêteté et la transparence même si cela coûte, et assumer ses responsabilités"],
    [/organis|temps|priorit|planif|discipline|ponctu|delai/, "planifier, fixer des priorités et tenir les délais avec une méthode concrète"],
    [/initiative|proactiv|autonom|motivation|ambition/, "prendre l'initiative sans attendre d'être sollicité, avec un exemple vécu"],
    [/resilien|echec|stress|pression|difficult|refus|persever/, "ne pas abandonner après un refus ou un échec, en tirer une leçon et réessayer autrement"],
    [/conflit|collabor|coopera|desaccord|tension/, "écouter les deux parties, rester calme et chercher une solution gagnant-gagnant"],
    [/client|service|ecoute|empath|reclamation/, "écouter le besoin du client, rester courtois et proposer une solution adaptée"],
    [/adapt|apprend|curios|numerique|digital|application|outil/, "montrer sa capacité à apprendre vite et à utiliser les outils numériques"],
    [/reseau|relation|campus|universit|etudiant|prospect/, "s'appuyer sur son réseau et sa connaissance du campus pour toucher les étudiants"],
    [/creativ|idee|innov/, "proposer des idées originales, réalistes et applicables"],
    [/objectif|resultat|performance|chiffre|quota|cible/, "se fixer des objectifs mesurables (chiffres, délais) et suivre ses résultats"]
  ];
  function genExpected(criterion, prompt) {
    const txt = norm(criterion) + ' ' + norm(prompt);
    const hits = RUBRIC.filter(r => r[0].test(txt)).slice(0, 3).map(r => r[1]);
    if (!hits.length) hits.push("répondre précisément à la question posée, avec une position claire et justifiée");
    const crit = String(criterion || '').trim();
    return (crit ? 'Critère évalué : ' + crit + '. ' : '') + 'Une bonne réponse doit : ' + hits.join(' ; ') + '. Elle est concrète (situation réelle, actions précises, résultat), adaptée au contexte local et écrite avec ses propres mots. À pénaliser : réponse vague, hors sujet, copiée ou trop courte.';
  }
  function fillExp() {
    const c = ($q('#qc') || {}).value || '', p = ($q('#qp') || {}).value || '';
    if (!c.trim() && !p.trim()) return alert("Écrivez d'abord le critère et la question.");
    const el = $q('#qe'); if (el) el.value = genExpected(c, p);
  }
  async function fillMissing() {
    const t = curTest();
    const todo = st.qs.filter(x => x.test_id === t.id && x.active !== false && x.kind === 'text' && !String(x.expected || '').trim());
    if (!todo.length) return T('Rien à compléter');
    let n = 0;
    for (const x of todo) {
      const r = await sb.from('rt_questions').update({ expected: genExpected(x.criterion, x.prompt) }).eq('id', x.id);
      if (r.error) { alert(r.error.message); break; }
      n++;
    }
    T(n + ' éléments attendus générés'); await reload();
  }

  /* ---- Candidats admis : liste + téléchargement ---- */
  const MINK = 'adg_rt_admis_min';
  const adMin = () => { try { const v = parseFloat(localStorage.getItem(MINK)); return isNaN(v) ? 60 : v; } catch (e) { return 60; } };
  const admisList = () => { const m = adMin(); return st.atts.filter(a => a.status === 'finished' && a.score != null && a.score >= m).sort((a, b) => b.score - a.score); };
  const posOf = a => { const t = st.tests.find(x => x.id === a.test_id); return (a.position || '') + (t ? ' (' + kindLabel(t.kind) + ')' : ''); };
  function setMin(v) { const n = parseFloat(String(v).replace(',', '.')); if (isNaN(n) || n < 0 || n > 100) return alert('Entrez une note entre 0 et 100.'); try { localStorage.setItem(MINK, String(n)); } catch (e) { /* ignore */ } paint(); }
  function download(name, mime, data) {
    const b = new Blob([data], { type: mime }), u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
  function admisCsv() {
    const l = admisList(); if (!l.length) return alert("Aucun candidat admis avec cette note minimale.");
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['Rang', 'Nom', 'Téléphone', 'E-mail', 'Poste', 'Note (%)'].map(q).join(';')].concat(l.map((a, i) => [i + 1, a.full_name, a.phone, a.email || '', posOf(a), Math.round(a.score)].map(q).join(';')));
    download('candidats-admis.csv', 'text/csv;charset=utf-8', '﻿' + rows.join('\r\n'));
    T('Liste téléchargée');
  }
  function admisPrint() {
    const l = admisList(); if (!l.length) return alert("Aucun candidat admis avec cette note minimale.");
    const w = window.open('', '_blank'); if (!w) return alert('Autorisez les fenêtres pop-up pour imprimer.');
    w.document.write('<!doctype html><meta charset="utf-8"><title>Candidats admis</title><style>body{font-family:Arial,sans-serif;padding:24px}h1{font-size:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:6px 8px;font-size:13px;text-align:left}th{background:#eee}</style><h1>Answer Digital · Candidats admis (note ≥ ' + adMin() + ' %)</h1><table><tr><th>#</th><th>Nom</th><th>Téléphone</th><th>E-mail</th><th>Poste</th><th>Note</th></tr>' + l.map((a, i) => '<tr><td>' + (i + 1) + '</td><td>' + E(a.full_name) + '</td><td>' + E(a.phone) + '</td><td>' + E(a.email || '') + '</td><td>' + E(posOf(a)) + '</td><td>' + Math.round(a.score) + ' %</td></tr>').join('') + '</table>');
    w.document.close(); setTimeout(() => { try { w.print(); } catch (e) { /* ignore */ } }, 400);
  }

  function render() {
    if (st.err === 'SQL') return `<div class='card'><h2>🧪 Tests de recrutement</h2><p>La base n'est pas prête : les fichiers SQL de recrutement n'ont pas été appliqués.</p></div>`;
    if (st.err) return `<div class='card'><p class='err'>${E(st.err)}</p></div>`;
    const t = curTest();
    if (!t) return `<div class='card'><p class='mu'>Aucun test trouvé.</p></div>`;
    st.sel = t.id;
    const qs = st.qs.filter(x => x.test_id === t.id && x.active !== false), invs = st.invs.filter(x => x.test_id === t.id), atts = st.atts.filter(x => x.test_id === t.id);
    const secs = qs.reduce((a, x) => a + x.seconds, 0);
    const tabs = st.tests.map(x => `<button class='${x.id === t.id ? 'p' : 's'}' data-id='${x.id}' onclick='ADG_RT.pickTest(this.dataset.id)'>${x.kind === 'manager' ? '👔 Manager' : '🤝 Ambassadeur'}</button>`).join('');
    let h = `<div class='acts' style='margin-bottom:10px'>${tabs}</div>`;
    h += `<div class='card'><h2>${E(t.title)}</h2><p class='mu'><small>${qs.length} questions · ${Math.ceil(secs / 60)} min · ${t.active ? 'ouvert' : 'fermé'}</small></p><span class='lb'>Postes de ce test (un par ligne) : vous choisissez le poste de chaque candidat au moment de générer son lien</span><textarea id='rtpos'>${E((t.positions || []).join(NL))}</textarea><button class='s' onclick='ADG_RT.savePositions()'>Enregistrer les postes</button><div class='acts' style='margin-top:10px'><button class='s' onclick='ADG_RT.toggle()'>${t.active ? 'Fermer ce test' : 'Rouvrir ce test'}</button><button class='p' onclick='ADG_RT.generate()'>🎲 Générer de nouvelles questions</button></div><p class='mu'><small>Répartition actuelle : ${qs.filter(x => x.kind === 'choice').length} à choix multiple, ${qs.filter(x => x.kind === 'text').length} rédigées. La génération garde les 2 questions d'ouverture (⭐) et tire une nouvelle série dans la banque ${kindLabel(t.kind)} (environ 30 % à choix, 70 % rédigées).</small></p></div>`;
    h += `<div class='card'><h2>Liens à usage unique</h2><p class='mu'><small>Un lien par candidat : il devient caduc dès que le candidat commence le test.</small></p><input id='rtl' placeholder='Destinataire (optionnel, pour vous repérer)'><select id='rtlp'>${(t.positions || []).length === 1 ? '' : `<option value=''>— Poste du candidat —</option>`}${(t.positions || []).map(p => `<option value='${E(p)}'>${E(p)}</option>`).join('')}</select><button class='p' onclick='ADG_RT.newLink()'>➕ Générer et copier un lien</button> <button class='s' onclick='ADG_RT.clearUsed()'>🧹 Effacer les liens utilisés</button>`;
    h += invs.slice(0, 60).map(v => {
      const at = v.attempt_id ? st.atts.find(x => x.id === v.attempt_id) : null;
      return `<div class='row' style='align-items:center'><div style='flex:1'><b>${E(v.label || 'Sans nom')}</b><br><small class='mu'>${v.position ? '🎯 ' + E(v.position) + ' · ' : ''}${v.used_at ? 'Utilisé' + (at ? ' par ' + E(at.full_name) : '') : 'Disponible'} · ${new Date(v.created_at).toLocaleDateString('fr-FR')}</small></div>${v.used_at ? tag('Utilisé', '#6b7280') + ` <button class='ko' data-id='${v.id}' onclick='ADG_RT.delInv(this.dataset.id)'>🗑</button>` : `<button class='p' data-id='${v.id}' onclick='ADG_RT.copyLink(this.dataset.id)'>Copier</button> <button class='ko' data-id='${v.id}' onclick='ADG_RT.delInv(this.dataset.id)'>🗑</button>`}</div>`;
    }).join('') || `<p class='mu'>Aucun lien pour le moment.</p>`;
    h += `</div><div class='card'><h2>Candidats (${atts.length})</h2>`;
    h += atts.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).map(a => {
      const need = st.ans.some(x => x.attempt_id === a.id && x.score == null);
      const dec = a.decision === 'retained' ? tag('Retenu' + (a.decision_role ? ' · ' + kindLabel(a.decision_role) : ''), '#16a34a') : a.decision === 'rejected' ? tag('Refusé', '#dc2626') : '';
      const u = univName(a.university_id);
      return `<div class='row' style='align-items:flex-start;cursor:pointer' data-id='${a.id}' onclick='ADG_RT.open(this.dataset.id)'><div><b>${E(a.full_name)}</b><br><small><a href='${waLink(a.phone)}' target='_blank' rel='noopener' onclick='event.stopPropagation()'>💬 ${E(a.phone)}</a>${a.email ? ' · ' + E(a.email) : ''}</small><br><small>🎯 ${E(a.position || '—')} · ${u ? E(u) + ' · ' : ''}${a.status === 'finished' ? 'terminé' : 'en cours'} · ${a.leaves} sortie(s) de page${need ? ' · ✍️ à noter' : ''}</small>${a.interview_at ? `<br><small>${ivInfo(a)}</small>` : ''}</div><div style='text-align:right'><b style='font-size:20px'>${a.score == null ? '—' : Math.round(a.score) + '%'}</b><br>${dec}</div></div>`;
    }).join('') || `<p class='mu'>Aucun candidat pour le moment.</p>`;
    const adm = admisList(), pend = st.atts.filter(a => a.status === 'finished' && a.score == null).length;
    h += `</div><div class='card'><h2>🏆 Candidats admis (${adm.length})</h2><p class='mu'><small>Candidats des deux tests ayant terminé avec au moins la note ci-dessous.${pend ? ' ' + pend + ' candidat(s) pas encore noté(s) ne sont pas comptés.' : ''}</small></p><span class='lb'>Note minimale (%)</span><input id='rtmin' type='number' min='0' max='100' value='${adMin()}' onchange='ADG_RT.setMin(this.value)'><div class='acts' style='flex-wrap:wrap'><button class='p' onclick='ADG_RT.admisCsv()'>⬇ Télécharger la liste (Excel)</button><button class='s' onclick='ADG_RT.admisPrint()'>🖨 Version imprimable / PDF</button></div>`;
    h += adm.slice(0, 100).map((a, i) => `<div class='row' style='align-items:center'><div><b>${i + 1}. ${E(a.full_name)}</b><br><small class='mu'>${E(a.phone)}${a.email ? ' · ' + E(a.email) : ''} · 🎯 ${E(posOf(a))}</small></div><b style='font-size:18px'>${Math.round(a.score)}%</b></div>`).join('') || `<p class='mu'>Aucun candidat admis pour le moment.</p>`;
    const miss = qs.filter(x => x.kind === 'text' && !String(x.expected || '').trim()).length;
    h += `</div><div class='card'><h2>Questions</h2>${miss ? `<button class='s' onclick='ADG_RT.fillMissing()'>✨ Générer les éléments attendus manquants (${miss})</button>` : ''}`;
    h += qs.map((x, i) => `<div class='row' style='align-items:flex-start'><div style='flex:1'><small class='mu'>${i + 1}. ${x.core ? '⭐ ' : ''}${E(x.criterion)} · ${x.kind === 'choice' ? 'choix' : 'texte'} · ${x.points} pts</small><br>${E(x.prompt)}${x.kind === 'choice' ? `<br><small class='mu'>✔ ${E((x.options || [])[x.correct] || '')}</small>` : `<br><small class='mu'>${x.expected ? '📌 ' + E(x.expected) : '⚠ Éléments attendus manquants'}</small>`}</div><div style='min-width:84px;text-align:right'><input type='number' min='10' max='900' value='${x.seconds}' style='width:70px' data-id='${x.id}' onchange='ADG_RT.secs(this.dataset.id,this.value)'> s<br><button class='ko' data-id='${x.id}' onclick='ADG_RT.delQ(this.dataset.id)'>🗑</button></div></div>`).join('');
    h += `<details style='margin-top:10px'><summary><b>➕ Ajouter une question</b></summary><form onsubmit='ADG_RT.addQ(event)'><input id='qc' placeholder='Critère visé (ex. Leadership)' required><textarea id='qp' placeholder='Question' required></textarea><select id='qk'><option value='choice'>Choix multiple</option><option value='text'>Réponse écrite (notée à la main)</option></select><textarea id='qo' placeholder='Choix : un par ligne (pour le choix multiple)'></textarea><input id='qr' type='number' min='1' placeholder='N° de la bonne réponse (1, 2, 3…)'><textarea id='qe' placeholder='Éléments attendus (réponse écrite) : laissez vide pour les générer automatiquement'></textarea><button type='button' class='s' onclick='ADG_RT.fillExp()'>✨ Générer les éléments attendus</button><input id='qs' type='number' min='10' max='900' value='45' placeholder='Durée en secondes'><input id='qt' type='number' min='1' value='10' placeholder='Points'><label style='display:block;margin:8px 0'><input type='checkbox' id='qb' style='width:auto'> Ajouter aussi à la banque de génération</label><button class='p'>Ajouter</button></form></details></div>`;
    return h;
  }

  const paint = () => { const b = $q('#rtbox'); if (b) b.innerHTML = render(); };
  const reload = async () => { await load(); paint(); };

  function open(id) {
    const a = st.atts.find(x => x.id === id); if (!a) return;
    const test = st.tests.find(x => x.id === a.test_id);
    const qs = st.qs.filter(x => x.test_id === a.test_id && (x.active !== false || st.ans.some(r => r.attempt_id === a.id && r.question_id === x.id)));
    const list = (typeof D !== 'undefined' && D.univ || []).filter(u => u.active !== false);
    const uopts = '<option value="">— Université —</option>' + list.map(u => `<option value='${E(u.id)}'${u.id === a.university_id ? ' selected' : ''}>${E(u.name)}</option>`).join('');
    const rows = qs.map((q, qi) => {
      const r = st.ans.find(x => x.attempt_id === a.id && x.question_id === q.id);
      if (!r) return `<div class='row'><div><small class='mu'>${qi + 1}. ${E(q.criterion)}</small><br>${E(q.prompt)}<br><small class='mu'>Non posée</small></div></div>`;
      let ans;
      if (q.kind === 'choice') {
        const i = r.answer === '' || r.answer == null ? null : parseInt(r.answer, 10);
        ans = (i == null ? '<i>Pas de réponse</i>' : E((q.options || [])[i] || '?')) + ' ' + (r.score > 0 ? '✅' : '❌');
        if (!(r.score > 0)) ans += `<div style='margin-top:4px;padding:6px 8px;border-radius:8px;background:rgba(22,163,74,.12)'><small>✔ Bonne réponse : <b>${E((q.options || [])[q.correct] || '—')}</b></small></div>`;
      } else {
        ans = (r.answer ? `<div style='white-space:pre-wrap;background:var(--bg);padding:8px;border-radius:8px'>${E(r.answer)}</div>` : '<i>Pas de réponse</i>') +
          (r.late ? '' : `<div style='margin-top:6px'>Note : <input type='number' min='0' max='${q.points}' step='0.5' value='${r.score == null ? '' : r.score}' style='width:70px' id='g-${r.id}'> / ${q.points} <button class='s' data-a='${r.id}' data-t='${a.id}' onclick='ADG_RT.gradeBtn(this)'>Noter</button></div>`) + (q.expected ? `<div style='margin-top:6px;padding:6px 8px;border-radius:8px;background:rgba(37,99,235,.10)'><small>📌 Éléments attendus : ${E(q.expected)}</small></div>` : '');
      }
      const dur = r.late ? 'hors délai' : Math.max(0, Math.round((new Date(r.answered_at) - new Date(r.served_at)) / 1000)) + ' s / ' + q.seconds + ' s';
      return `<div class='row' style='align-items:flex-start'><div style='width:100%'><small class='mu'>${qi + 1}. ${E(q.criterion)} · ${dur}</small><br>${E(q.prompt)}<div style='margin-top:6px'>${ans}</div></div></div>`;
    }).join('');
    const lastIv = (() => { try { return JSON.parse(localStorage.getItem('adg_rt_iv') || '{}'); } catch (e) { return {}; } })();
    const ivDt = a.interview_at ? new Date(a.interview_at) : null;
    const btn = (cls, label, d, r, m) => `<button class='${cls}' data-id='${a.id}' data-d='${d}' data-r='${r}' data-m='${m}' onclick='ADG_RT.decideBtn(this)'>${label}</button>`;
    const html = `<h2>${E(a.full_name)}</h2><p class='mu'><small>${test ? 'Test ' + kindLabel(test.kind) + ' · ' : ''}${a.position ? 'Poste : ' + E(a.position) + ' · ' : ''}${E(a.phone)}${a.email ? ' · ' + E(a.email) : ' · pas d\'e-mail'}<br>Score : <b>${a.score == null ? '—' : Math.round(a.score) + '%'}</b> · ${a.leaves} sortie(s) de page</small></p>${a.interview_at ? `<p class='mu'><small>${ivInfo(a)}</small></p>` : ''}<a class='p' href='${waLink(a.phone)}' target='_blank' rel='noopener' style='display:block;text-align:center;padding:12px;border-radius:12px;text-decoration:none;margin:6px 0 10px'>💬 Ouvrir WhatsApp</a>${rows}<span class='lb'>Université d'affectation (managers)</span><select id='rtu'>${uopts}</select><span class='lb'>Rendez-vous d'entretien (obligatoire pour « Retenu + e-mail / WhatsApp »)</span><input id='ivd' type='date' value='${ivDt ? dstr(ivDt) : ''}'><input id='ivt' type='time' value='${ivDt ? tstr(ivDt) : E(lastIv.t || '')}'><input id='ivp' placeholder='Lieu précis (adresse, repère)' value='${E(a.interview_place || lastIv.p || '')}'><div class='acts' style='flex-wrap:wrap'>${a.email ? btn('ok', '✅ Retenu + e-mail', 'retained', '', '1') : ''}${btn('ok', '✅ Retenu + WhatsApp', 'retained', '', 'w')}${a.email ? btn('ko', '❌ Refusé + e-mail', 'rejected', '', '1') : ''}${btn('ko', '❌ Refusé + WhatsApp', 'rejected', '', 'w')}</div><div class='acts' style='flex-wrap:wrap'>${btn('p', '➕ Manager', 'retained', 'manager', '0')}${btn('p', '➕ Ambassadeur', 'retained', 'ambassador', '0')}</div><p class='mu'><small>Si la personne n'a pas encore de compte, demandez-lui de s'inscrire avec <b>${E(a.email || a.phone)}</b>, puis recliquez sur Manager / Ambassadeur.</small></p><button class='s' style='width:100%;margin-top:6px' data-id='${a.id}' onclick='ADG_RT.reset(this.dataset.id)'>🗑 Supprimer ce candidat définitivement (coordonnées, réponses et lien)</button><button class='s' style='width:100%;margin-top:8px' onclick='closeModal()'>Fermer</button>`;
    if (typeof openModal === 'function') openModal(html); else alert('Fenêtre indisponible');
  }

  async function gradeBtn(b) {
    const ansId = b.dataset.a, attId = b.dataset.t;
    const v = parseFloat(String(($q('#g-' + ansId) || {}).value || '').replace(',', '.'));
    if (isNaN(v)) return alert('Entrez une note.');
    const r = await sb.rpc('rt_grade', { p_answer: ansId, p_score: v });
    if (r.error) return alert(r.error.message);
    T('Note enregistrée'); await load(); paint(); open(attId);
  }

  function mailto(a, decision, iv) {
    if (decision === 'retained' && iv) return 'mailto:' + encodeURIComponent(a.email) + '?subject=' + encodeURIComponent('Answer Digital — Votre entretien du ' + dateLong(iv.at)) + '&body=' + encodeURIComponent(interviewText(a, iv));
    const first = (a.full_name || '').split(' ')[0];
    const test = st.tests.find(x => x.id === a.test_id);
    const role = test ? kindLabel(test.kind) : 'ambassadeur';
    const app = location.origin + location.pathname;
    const ok = decision === 'retained';
    const sub = ok ? 'Answer Digital — Vous êtes retenu(e)' : 'Answer Digital — Résultat de votre test';
    const lines = ok
      ? ['Bonjour ' + first + ',', '', 'Félicitations ! Vous avez été retenu(e) à l\'issue de notre test de recrutement (poste : ' + role + ').', '', 'Pour la suite, créez votre compte sur ADG Ambassadeurs avec cette adresse e-mail :', app, '', 'L\'équipe Answer Digital']
      : ['Bonjour ' + first + ',', '', 'Merci d\'avoir passé notre test de recrutement. Après étude de votre dossier, nous ne pouvons pas donner suite pour le moment. Nous vous encourageons à retenter votre chance lors de nos prochains recrutements.', '', 'L\'équipe Answer Digital'];
    return 'mailto:' + encodeURIComponent(a.email) + '?subject=' + encodeURIComponent(sub) + '&body=' + lines.map(encodeURIComponent).join('%0A');
  }

  function decideBtn(b) { return decide(b.dataset.id, b.dataset.d, b.dataset.r || null, b.dataset.m); }

  function interviewText(a, iv) {
    const first = (a.full_name || '').split(' ')[0];
    const test = st.tests.find(x => x.id === a.test_id);
    const role = a.position || (test ? kindLabel(test.kind) : 'ambassadeur');
    const app = location.origin + location.pathname;
    return [
      `Bonjour ${first},`, '',
      `Félicitations ! À l'issue de notre test de recrutement, votre candidature au poste de ${role} chez Answer Digital a été retenue pour un entretien.`, '',
      `📅 Date : ${dateLong(iv.at)}`, `🕐 Heure : ${hourLong(iv.at)}`, `📍 Lieu : ${iv.place}`, '',
      `⏰ Le respect de l'heure est essentiel chez Answer Digital : merci d'être présent(e) à l'heure précise, de préférence quelques minutes à l'avance.`, '',
      `✅ Pour CONFIRMER ce rendez-vous, créez dès maintenant votre compte sur ADG Ambassadeurs : ${app}`,
      `Utilisez ${a.email ? `l'adresse e-mail et ` : ''}le numéro WhatsApp indiqués lors du test (${a.phone}). C'est en créant ce compte que vous confirmez votre rendez-vous.`, '',
      `📄 Après l'entretien, vous aurez besoin, dans votre téléphone, d'une photo de l'une de vos pièces d'identité : passeport, carte d'électeur, carte d'étudiant, carte d'élève (pour les nouveaux diplômés) ou permis de conduire en cours de validité.`, '',
      `Merci, et à très bientôt.`, `L'équipe Answer Digital`
    ].join(NL);
  }

  function waMessage(a, decision, iv) {
    if (decision === 'retained' && iv) return interviewText(a, iv);
    const first = (a.full_name || '').split(' ')[0];
    const test = st.tests.find(x => x.id === a.test_id);
    const role = test ? kindLabel(test.kind) : 'ambassadeur';
    const app = location.origin + location.pathname;
    return decision === 'retained'
      ? `Bonjour ${first}, félicitations ! Vous avez été retenu(e) à l'issue de notre test de recrutement (poste : ${role}). Pour la suite, créez votre compte sur ADG Ambassadeurs avec ce numéro WhatsApp : ${app} — L'équipe Answer Digital`
      : `Bonjour ${first}, merci d'avoir passé notre test de recrutement. Après étude de votre dossier, nous ne pouvons pas donner suite pour le moment. Nous vous encourageons à retenter votre chance lors de nos prochains recrutements. — L'équipe Answer Digital`;
  }

  async function decide(id, decision, role, mail) {
    let iv = null;
    if (decision === 'retained' && (mail === '1' || mail === 'w')) {
      const d = ($q('#ivd') || {}).value, t = ($q('#ivt') || {}).value, p = (($q('#ivp') || {}).value || '').trim();
      if (!d || !t || p.length < 3) return alert(`Indiquez la date, l'heure et le lieu précis du rendez-vous avant d'envoyer le message.`);
      iv = { at: new Date(d + 'T' + t), place: p };
      if (isNaN(iv.at)) return alert('Date ou heure invalide.');
    }
    let w = null; if (mail === 'w') w = window.open('', '_blank');
    const a = st.atts.find(x => x.id === id); if (!a) return;
    if (decision === 'rejected' && !confirm('Marquer ' + a.full_name + ' comme refusé(e) ?')) { if (w) w.close(); return; }
    const r = await sb.rpc('rt_decide', { p_attempt: id, p_decision: decision, p_role: role, p_univ: ($q('#rtu') || {}).value || null });
    if (r.error && w) w.close();
    if (r.error) return alert(r.error.message);
    if (iv) { await sb.from('rt_attempts').update({ interview_at: iv.at.toISOString(), interview_place: iv.place }).eq('id', id); try { localStorage.setItem('adg_rt_iv', JSON.stringify({ t: ($q('#ivt') || {}).value, p: iv.place })); } catch (x) { /* ignore */ } }
    const m = { ok: 'Décision enregistrée', applied: role === 'manager' ? 'Manager nommé ✔' : 'Ambassadeur confirmé ✔', pending_signup: 'Enregistré. Pas encore de compte avec cet e-mail : la personne doit s\'inscrire avec ' + (a.email || a.phone) + ', puis recliquez.', univ_has_manager: 'Cette université a déjà un manager.', need_univ: 'Choisissez d\'abord l\'université d\'affectation.', is_admin: 'Ce compte est administrateur.' }[r.data] || 'OK';
    T(m);
    await load(); paint();
    if (typeof closeModal === 'function') closeModal();
    if (mail === '1') location.href = mailto(a, decision, iv);
    if (mail === 'w' && w) w.location.href = waLink(a.phone, waMessage(a, decision, iv));
  }

  async function reset(id) {
    if (!confirm('Supprimer définitivement ce candidat : ses coordonnées, ses réponses et son lien ? Cette action est irréversible.')) return;
    await sb.from('rt_invites').delete().eq('attempt_id', id);
    const r = await sb.from('rt_attempts').delete().eq('id', id);
    if (r.error) return alert(r.error.message);
    if (typeof closeModal === 'function') closeModal();
    await load(); paint();
  }

  function pickTest(id) { st.sel = id; paint(); }
  async function savePositions() {
    const t = curTest();
    const positions = Array.from(new Set((($q('#rtpos') || {}).value || '').split(NL).map(s => s.trim()).filter(Boolean)));
    if (!positions.length) return alert('Il faut au moins un poste : sans poste disponible, personne ne peut commencer le test.');
    const r = await sb.from('rt_tests').update({ positions }).eq('id', t.id);
    if (r.error) return alert(r.error.message);
    T('Postes enregistrés'); await reload();
  }
  async function toggle() { const t = curTest(); await sb.from('rt_tests').update({ active: !t.active }).eq('id', t.id); await reload(); }

  async function copyText(txt) { try { await navigator.clipboard.writeText(txt); return true; } catch (e) { prompt('Copiez le lien :', txt); return false; } }
  async function newLink() {
    const t = curTest();
    const pos = ($q('#rtlp') || {}).value || '';
    if (!pos) return alert(`Choisissez le poste du candidat (ou définissez d'abord les postes de ce test).`);
    const r = await sb.from('rt_invites').insert({ test_id: t.id, label: ($q('#rtl') || {}).value || '', position: pos }).select().single();
    if (r.error) return alert(r.error.message);
    const ok = await copyText(linkOf(r.data));
    if (ok) T('Lien créé et copié (usage unique)');
    await reload();
  }
  async function copyLink(id) { const v = st.invs.find(x => x.id === id); if (v && await copyText(linkOf(v))) T('Lien copié'); }
  async function delInv(id) { const v0 = st.invs.find(x => x.id === id); if (!confirm(v0 && v0.used_at ? `Supprimer ce lien déjà utilisé ? Il disparaît de la liste, mais la tentative du candidat n'est pas supprimée.` : 'Supprimer ce lien ?')) return; const r = await sb.from('rt_invites').delete().eq('id', id); if (r.error) return alert(r.error.message); await reload(); }

  async function clearUsed() {
    const t = curTest();
    if (!confirm('Effacer tous les liens déjà utilisés de ce test ? Les candidats et leurs réponses ne sont pas supprimés.')) return;
    const r = await sb.from('rt_invites').delete().eq('test_id', t.id).not('used_at', 'is', null);
    if (r.error) return alert(r.error.message);
    T('Liens utilisés effacés'); await reload();
  }

  async function secs(id, v) { const n = parseInt(v, 10); if (!(n >= 10 && n <= 900)) return alert('Entre 10 et 900 secondes.'); const r = await sb.from('rt_questions').update({ seconds: n }).eq('id', id); if (r.error) return alert(r.error.message); T('Durée mise à jour'); await load(); }
  async function delQ(id) { if (!confirm('Supprimer cette question ?')) return; const r = await sb.from('rt_questions').delete().eq('id', id); if (r.error) return alert(r.error.message); await reload(); }
  async function addQ(e) {
    e.preventDefault();
    const t = curTest(), kind = $q('#qk').value;
    const opts = $q('#qo').value.split(String.fromCharCode(10)).map(s => s.trim()).filter(Boolean);
    const corr = parseInt($q('#qr').value, 10);
    if (kind === 'choice' && (opts.length < 2 || !(corr >= 1 && corr <= opts.length))) return alert('Choix multiple : au moins 2 choix et un numéro de bonne réponse valide.');
    const pos = st.qs.filter(x => x.test_id === t.id).reduce((m, x) => Math.max(m, x.position), 0) + 1;
    const crit = $q('#qc').value.trim(), prm = $q('#qp').value.trim();
    const expected = kind === 'text' ? ((($q('#qe') || {}).value || '').trim() || genExpected(crit, prm)) : null;
    const r = await sb.from('rt_questions').insert({ test_id: t.id, position: pos, criterion: crit, prompt: prm, kind, options: kind === 'choice' ? opts : [], correct: kind === 'choice' ? corr - 1 : null, expected, seconds: parseInt($q('#qs').value, 10) || 45, points: parseInt($q('#qt').value, 10) || 10 });
    if (r.error) return alert(r.error.message);
    if ($q('#qb') && $q('#qb').checked) { await sb.from('rt_bank').insert({ kind: t.kind, criterion: crit, prompt: prm, qkind: kind, options: kind === 'choice' ? opts : [], correct: kind === 'choice' ? corr - 1 : null, seconds: parseInt($q('#qs').value, 10) || 45, points: parseInt($q('#qt').value, 10) || 10 }); }
    T('Question ajoutée'); await reload();
  }

  async function generate() {
    const t = curTest();
    if (!confirm(`Générer une nouvelle série de questions pour le test ${kindLabel(t.kind)} ? Les 2 questions d'ouverture sont conservées, les autres sont remplacées par une nouvelle sélection (environ 30 % à choix, 70 % rédigées). Les réponses déjà enregistrées ne sont pas touchées.`)) return;
    const r = await sb.rpc('rt_generate', { p_test: t.id });
    if (r.error) return alert(r.error.message);
    T(r.data + ' nouvelles questions générées');
    await reload();
  }

  /* Rafraîchissement automatique de l'onglet (nouveaux candidats) */
  setInterval(() => {
    try {
      if (typeof tab !== 'undefined' && tab === 'rec' && !document.querySelector('.modal') && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) reload();
    } catch (e) { /* ignore */ }
  }, 20000);

  window.ADG_RT = {
    isTest: () => !!Q,
    run, start, pick, submit, saveDraft, saveAns,
    adminHtml: () => '<div id="rtbox">' + (st.loaded ? render() : '<p class="mu">Chargement…</p>') + '</div>',
    adminMount: () => { load().then(paint); },
    open, generate, clearUsed, savePositions, gradeBtn, decideBtn, reset, pickTest, toggle, newLink, copyLink, delInv, secs, delQ, addQ,
    fillExp, fillMissing, setMin, admisCsv, admisPrint
  };
})();
