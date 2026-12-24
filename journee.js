/* ADG — « Ma journée » : organisation avec points obligatoires, tâches, notes au fil de la journée et rapport complet.
   Manager (application ADG) : rapport envoyé à la responsable Commercial & Marketing, et à elle seule.
   Responsable Commercial & Marketing (Bureau) : rapport envoyé à la direction ADG. Les brouillons restent privés. */
(function () {
  'use strict';
  const MGR = { table: 'manager_days', col: 'manager_id', rpc: 'manager_day_save', to: 'à la responsable Commercial & Marketing',
    PLAN: [['priorite', 'Ma priorité n°1 aujourd’hui'], ['objectif', 'Mon objectif chiffré (contacts, ventes, recrutements)'],
    ['programme', 'Mon programme : heures et lieux'], ['accompagner', 'L’ambassadeur que j’accompagne sur le terrain'], ['relancer', 'Les personnes que je dois relancer']],
    MUST: [['consignes', 'J’ai donné les consignes du jour à mon équipe'], ['dossiers', 'J’ai traité les inscriptions et dossiers en attente'],
    ['terrain', 'J’ai accompagné au moins un ambassadeur sur le terrain'], ['relances', 'J’ai relancé mes contacts et mes pistes'], ['ventes', 'J’ai contrôlé les ventes en attente avec mes ambassadeurs']],
    REPORT: [['realise', 'Activités réalisées', 'area'], ['contacts', 'Nombre de contacts qualifiés', 'num'], ['ventes', 'Nombre de ventes de l’équipe', 'num'],
    ['equipe', 'Mon équipe : présents, absents, performances', 'area'], ['difficultes', 'Difficultés rencontrées (écrivez « aucune » s’il n’y en a pas)', 'area'],
    ['solutions', 'Solutions apportées ou besoin d’aide (facultatif)', 'area'], ['demain', 'Plan pour demain', 'area'], ['autre', 'Autres remarques (facultatif)', 'area']] };
  const COM = { table: 'commercial_days', col: 'member_id', rpc: 'commercial_day_save', to: 'à la direction ADG',
    PLAN: [['priorite', 'Ma priorité n°1 aujourd’hui'], ['objectif', 'Mon objectif chiffré (ventes, managers actifs, actions)'],
      ['programme', 'Mon programme : heures et activités'], ['suivre', 'Les managers que je dois suivre en priorité'], ['relancer', 'Les personnes et partenaires que je dois relancer']],
    MUST: [['consignes', 'J’ai donné les consignes du jour aux managers'], ['rapports', 'J’ai lu les rapports des managers reçus'],
      ['relances', 'J’ai relancé les managers qui n’ont pas envoyé leur rapport'], ['ventes', 'J’ai suivi les ventes et les objectifs'], ['marketing', 'J’ai mené au moins une action marketing ou communication']],
    REPORT: [['realise', 'Activités réalisées', 'area'], ['ventes', 'Nombre de ventes du jour', 'num'], ['recus', 'Nombre de rapports de managers reçus', 'num'],
      ['managers', 'Synthèse sur les managers et leurs équipes', 'area'], ['marketing', 'Actions marketing et communication', 'area'],
      ['difficultes', 'Difficultés rencontrées (écrivez « aucune » s’il n’y en a pas)', 'area'], ['solutions', 'Solutions apportées ou besoin d’aide (facultatif)', 'area'],
      ['demain', 'Plan pour demain', 'area'], ['autre', 'Autres remarques (facultatif)', 'area']] };
  const conf = () => window.BU ? COM : MGR;
  // le Bureau n'expose pas les fonctions de l'application principale : versions locales
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10);
  const say = m => (typeof toast === 'function' ? toast : alert)(m);
  const OPTIONAL = ['solutions', 'autre'];
  const C = { uid: null, rows: null, at: 0, busy: false, err: '', day: null, data: null, sub: null, dirty: false, timer: null, saving: null, task: '', note: '' };

  const css = document.createElement('style');
  css.textContent = '.dj textarea,.dj input:not([type=checkbox]){width:100%;box-sizing:border-box}.dj .lb{display:block;margin:10px 0 4px}' +
    '.dj .dc{padding:8px 0;border-bottom:1px solid var(--bd)}.dj .dc label{display:flex;gap:10px;align-items:flex-start;margin:0}.dj .dc input[type=checkbox]{width:22px;height:22px;flex:none;margin:0}' +
    '.dj .dc label:has(input:checked)+input{display:none}.dj .dc label+input{margin-top:6px}.dj .it{display:flex;gap:10px;align-items:flex-start;padding:7px 0;border-bottom:1px solid var(--bd)}' +
    '.dj .it span{flex:1;overflow-wrap:anywhere;white-space:pre-line}.dj .it input[type=checkbox]{width:22px;height:22px;flex:none;margin:0}.dj .it button{margin:0;border:0;background:none;color:var(--mu);font-size:18px;padding:0 6px}';
  document.head.appendChild(css);

  const blank = d => Object.assign({ plan: {}, done: {}, why: {}, tasks: [], notes: [], report: {} }, d || {});
  const yesterday = () => new Date(Date.parse(today() + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
  const long = d => { const s = new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); return s.charAt(0).toUpperCase() + s.slice(1); };
  const hm = iso => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' });
  const key = () => 'adg-journee:' + C.uid + ':' + C.day;
  const store = { get() { try { return JSON.parse(localStorage.getItem(key())); } catch (e) { return null; } }, set(v) { try { if (v) localStorage.setItem(key(), JSON.stringify(v)); else localStorage.removeItem(key()); } catch (e) { /* ignore */ } } };
  const redraw = () => { const el = document.getElementById('djMine'); if (el) el.outerHTML = html(); };

  function text(day, data, name, c = conf()) {
    const { PLAN, MUST, REPORT } = c, d = blank(data), L = [];
    L.push('RAPPORT DE JOURNÉE — ' + long(day) + (name ? ' — ' + name : ''));
    L.push('', 'ORGANISATION'); PLAN.forEach(([k, l]) => L.push('• ' + l + ' : ' + (d.plan[k] || '—')));
    L.push('', 'POINTS OBLIGATOIRES'); MUST.forEach(([k, l]) => L.push((d.done[k] ? '✅ ' : '❌ ') + l + (d.done[k] ? '' : ' — ' + (d.why[k] || 'non expliqué'))));
    if (d.tasks.length) { L.push('', 'MES TÂCHES'); d.tasks.forEach(t => L.push((t.done ? '✅ ' : '⬜ ') + t.text)); }
    if (d.notes.length) { L.push('', 'NOTES'); d.notes.forEach(n => L.push('• ' + hm(n.at) + ' ' + n.text)); }
    L.push('', 'BILAN'); REPORT.forEach(([k, l]) => { if (d.report[k]) L.push('• ' + l.replace(/ \(.*\)$/, '') + ' : ' + d.report[k]); });
    return L.join('\n');
  }

  function open(day) {
    C.day = day; C.task = ''; C.note = '';
    const row = (C.rows || []).find(r => r.day === day);
    C.sub = row ? row.submitted_at : null;
    const local = store.get();
    C.data = blank(!C.sub && local ? local : row && row.data);
    C.dirty = !C.sub && !!local;
  }
  async function load() {
    if (C.busy) return;
    C.busy = true;
    const uid = me.id;
    const r = await sb.from(conf().table).select('day,data,submitted_at').eq(conf().col, uid).order('day', { ascending: false }).limit(15);
    C.busy = false; C.at = Date.now();
    if (uid !== C.uid) return;
    C.err = r.error ? 'Impossible de charger votre journée. Vérifiez votre connexion.' : '';
    if (!r.error) { const first = !C.rows; C.rows = r.data || []; if (first || !C.dirty) open(C.day || today()); }
    redraw();
  }

  function status(t) { const el = document.getElementById('djSt'); if (el) el.textContent = t; }
  async function save(submit) {
    clearTimeout(C.timer);
    while (C.saving) await C.saving;
    if (C.sub || (!C.dirty && !submit)) return true;
    const day = C.day, data = JSON.parse(JSON.stringify(C.data)), uid = C.uid;
    C.dirty = false;
    C.saving = sb.rpc(conf().rpc, { p_day: day, p_data: data, p_submit: !!submit });
    const r = await C.saving;
    C.saving = null;
    if (uid !== C.uid) return false;
    if (r.error) {
      C.dirty = true; status('⚠️ Pas encore enregistré en ligne : gardé sur ce téléphone.');
      if (submit) alert(r.error.message);
      return false;
    }
    const row = { day, data, submitted_at: r.data || null };
    C.rows = [row, ...(C.rows || []).filter(x => x.day !== day)].sort((a, b) => b.day.localeCompare(a.day));
    if (day === C.day) {
      if (!C.dirty) { const k = key(); try { localStorage.removeItem(k); } catch (e) { /* ignore */ } status('✓ Enregistré'); }
      if (submit) C.sub = row.submitted_at || new Date().toISOString();
    }
    return true;
  }
  function changed() {
    C.dirty = true; store.set(C.data); status('Enregistrement…');
    clearTimeout(C.timer); C.timer = setTimeout(() => save(false), 1500);
  }

  function done(day, data, sub) {
    return `<div class="card"><h2>✅ Rapport remis</h2><p class="mu" style="margin:0 0 8px">${h(long(day))} · envoyé ${conf().to} à ${hm(sub)}. Il ne peut plus être modifié.</p>
      <p style="white-space:pre-line;overflow-wrap:anywhere">${h(text(day, data))}</p><button type="button" class="s" data-dj="copy" data-day="${h(day)}">Copier le rapport</button></div>`;
  }
  const wrap = inner => `<div class="dj" id="djMine">${inner}</div>`;
  function html() {
    const { PLAN, MUST, REPORT } = conf();
    if (C.uid !== me.id) Object.assign(C, { uid: me.id, rows: null, at: 0, err: '', day: null, data: null, sub: null, dirty: false });
    if (C.day && C.day !== today() && C.day !== yesterday()) { C.day = null; C.rows = null; }
    if (Date.now() - C.at > 60000 || !C.rows && !C.err) setTimeout(load, 0);
    if (!C.rows) return wrap(`<div class="card"><p class="mu">${h(C.err || 'Chargement…')}</p></div>`);
    if (!C.day) open(today());
    const d = C.data, y = C.rows.find(r => r.day === yesterday() && !r.submitted_at);
    const switcher = C.day !== today() ? `<div class="card"><p style="margin:0 0 8px">Vous complétez le rapport d’<b>hier</b>.</p><button type="button" class="s" data-dj="day" data-day="${today()}">Revenir à aujourd’hui</button></div>`
      : y ? `<div class="card"><p style="margin:0 0 8px">⚠️ Le rapport d’hier n’est pas remis.</p><button type="button" class="s" data-dj="day" data-day="${yesterday()}">Compléter le rapport d’hier</button></div>` : '';
    const old = C.rows.filter(r => r.submitted_at && r.day !== C.day);
    const history = old.length ? `<details class="card"><summary><b>🗂️ Mes rapports remis (${old.length})</b></summary>${old.map(r => `<details><summary style="padding:8px 0">${h(long(r.day))}</summary><p style="white-space:pre-line;overflow-wrap:anywhere">${h(text(r.day, r.data))}</p></details>`).join('')}</details>` : '';
    if (C.sub) return wrap(`${switcher}${done(C.day, d, C.sub)}${history}`);
    const planLeft = PLAN.filter(([k]) => !String(d.plan[k] || '').trim()).length;
    return wrap(`${switcher}
      <div class="card"><h2>🗓️ 1. Organiser ma journée</h2><p class="mu" style="margin:0">${h(long(C.day))} · ${planLeft ? planLeft + ' réponse(s) obligatoire(s) manquante(s)' : '✓ organisation complète'}</p>
        ${PLAN.map(([k, l]) => `<span class="lb">${h(l)} *</span><textarea rows="2" data-f="plan.${k}">${h(d.plan[k] || '')}</textarea>`).join('')}</div>
      <div class="card"><h2>📌 Mes points obligatoires</h2><p class="mu" style="margin:0 0 4px">Cochez au fil de la journée. Un point non fait doit être expliqué.</p>
        ${MUST.map(([k, l]) => `<div class="dc"><label><input type="checkbox" data-f="done.${k}"${d.done[k] ? ' checked' : ''}><span>${h(l)}</span></label><input data-f="why.${k}" placeholder="Si non fait : pourquoi ?" value="${h(d.why[k] || '')}"></div>`).join('')}</div>
      <div class="card"><h2>☑️ Mes autres tâches</h2>${d.tasks.map((t, i) => `<div class="it"><input type="checkbox" data-task="${i}"${t.done ? ' checked' : ''} aria-label="Tâche faite"><span>${h(t.text)}</span><button type="button" data-dj="deltask" data-i="${i}" aria-label="Retirer">×</button></div>`).join('')}
        <span class="lb">Ajouter une tâche</span><input data-in="task" maxlength="200" value="${h(C.task)}"><button type="button" class="s" data-dj="addtask">Ajouter</button></div>
      <div class="card"><h2>📝 2. Mes notes de la journée</h2>${d.notes.map((n, i) => `<div class="it"><small class="mu">${hm(n.at)}</small><span>${h(n.text)}</span><button type="button" data-dj="delnote" data-i="${i}" aria-label="Retirer">×</button></div>`).join('')}
        <span class="lb">Noter maintenant (l’heure est ajoutée)</span><textarea rows="2" data-in="note" maxlength="2000">${h(C.note)}</textarea><button type="button" class="s" data-dj="addnote">Ajouter la note</button></div>
      <div class="card"><h2>📑 3. Mon rapport de fin de journée</h2>
        ${REPORT.map(([k, l, t]) => `<span class="lb">${h(l)}${OPTIONAL.includes(k) ? '' : ' *'}</span>` + (t === 'num' ? `<input type="number" min="0" inputmode="numeric" data-f="report.${k}" value="${h(d.report[k] || '')}">` : `<textarea rows="3" data-f="report.${k}">${h(d.report[k] || '')}</textarea>`)).join('')}
        <p class="mu" id="djSt" style="margin:10px 0 6px">${C.dirty ? 'Gardé sur ce téléphone.' : 'Enregistrement automatique.'}</p>
        <button type="button" class="p" data-dj="submit">Envoyer mon rapport</button></div>${history}`);
  }

  function missing() {
    const { PLAN, MUST, REPORT } = conf();
    const d = C.data, empty = v => !String(v || '').trim();
    const p = PLAN.find(([k]) => empty(d.plan[k])); if (p) return ['Complétez l’organisation : ' + p[1] + '.', 'plan.' + p[0]];
    const m = MUST.find(([k]) => !d.done[k] && empty(d.why[k])); if (m) return ['Point non fait à expliquer : ' + m[1] + '.', 'why.' + m[0]];
    const r = REPORT.find(([k]) => !OPTIONAL.includes(k) && empty(d.report[k])); if (r) return ['Complétez le rapport : ' + r[1] + '.', 'report.' + r[0]];
    return null;
  }
  async function submit(btn) {
    const m = missing();
    if (m) { alert(m[0]); const el = document.querySelector('.dj [data-f="' + m[1] + '"]'); if (el) el.focus(); return; }
    if (!confirm('Envoyer ce rapport ' + conf().to + ' ? Il ne sera plus modifiable.')) return;
    btn.disabled = true;
    const ok = await save(true);
    btn.disabled = false;
    if (ok) { say('Rapport envoyé ' + conf().to); redraw(); window.scrollTo(0, 0); }
  }
  function copy(t) { navigator.clipboard.writeText(t).then(() => say('Rapport copié'), () => alert('Copie impossible sur cet appareil.')); }

  document.addEventListener('input', e => {
    const el = e.target;
    if (!el.closest || !el.closest('.dj') || !C.data) return;
    if (el.dataset.in) { C[el.dataset.in] = el.value; return; }
    if (el.dataset.task !== undefined) { C.data.tasks[+el.dataset.task].done = el.checked; changed(); return; }
    if (!el.dataset.f) return;
    const [group, k] = el.dataset.f.split('.');
    C.data[group][k] = el.type === 'checkbox' ? el.checked : el.value;
    changed();
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-dj]');
    if (!b) return;
    const act = b.dataset.dj;
    if (act === 'copy') { const r = (C.rows || []).find(x => x.day === b.dataset.day); if (r) copy(text(r.day, r.data)); return; }
    if (act === 'submit') return submit(b);
    if (act === 'day') { const target = b.dataset.day; await save(false); open(target); redraw(); return; }
    if (act === 'addtask') { const v = C.task.trim(); if (!v) return; C.data.tasks.push({ text: v, done: false }); C.task = ''; }
    else if (act === 'addnote') { const v = C.note.trim(); if (!v) return; C.data.notes.push({ at: new Date().toISOString(), text: v }); C.note = ''; }
    else if (act === 'deltask') C.data.tasks.splice(+b.dataset.i, 1);
    else if (act === 'delnote') { if (!confirm('Retirer cette note ?')) return; C.data.notes.splice(+b.dataset.i, 1); }
    changed(); redraw();
  });
  window.addEventListener('online', () => { if (C.uid && C.dirty) save(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && C.uid && C.dirty) save(false); });

  /* ---------- Lecture des rapports reçus (direction ADG : la responsable ; responsable : les managers) ---------- */
  let R = [], RC = MGR;
  const cards = () => R.map((x, i) => x.submitted_at
    ? `<div class="card"><h2>${h(x.full_name)}</h2><p class="mu" style="margin:0">Reçu à ${hm(x.submitted_at)}</p><p style="white-space:pre-line;overflow-wrap:anywhere">${h(text(x.day, x.data, '', RC))}</p><button type="button" class="s" data-djr="${i}">Copier le rapport</button></div>`
    : `<div class="card"><h2>${h(x.full_name)}</h2><p class="mu" style="margin:0">⏳ Pas encore de rapport.</p></div>`).join('');
  async function fetchReports(fn, day, c) {
    const r = await sb.rpc(fn, { p_day: day });
    if (r.error) throw r.error;
    R = r.data || []; RC = c;
  }
  const picker = (id, title, day, extra) => `<div class="card"><h2>${title}</h2><span class="mu">Jour affiché</span><input type="date" id="${id}" value="${h(day)}">${extra || ''}</div>`;

  async function bureauHtml(day) {
    day = day || today();
    await fetchReports('bureau_manager_reports', day, MGR);
    const got = R.filter(x => x.submitted_at).length;
    return picker('djBDay', 'Rapports des managers', day, `<p class="mu" style="margin:6px 0 0">${got} rapport(s) reçu(s) sur ${R.length} manager(s).</p>`) + cards();
  }

  const A = { day: null, html: '', at: 0, busy: false };
  async function loadAd() {
    if (A.busy) return;
    A.busy = true;
    const day = A.day;
    try { await fetchReports('direction_commercial_reports', day, COM); A.html = cards() || '<div class="card"><p class="mu">Aucune responsable Commercial & Marketing active.</p></div>'; }
    catch (e) { A.html = '<div class="card"><p class="mu">Chargement impossible. Vérifiez votre connexion.</p></div>'; }
    A.busy = false; A.at = Date.now();
    if (day !== A.day) return loadAd();
    const el = document.getElementById('djAd'); if (el) el.innerHTML = A.html;
  }
  function adminHtml() {
    if (!A.day) A.day = today();
    if (Date.now() - A.at > 60000) setTimeout(loadAd, 0);
    return picker('djDay', '📑 Rapport Commercial & Marketing', A.day) + `<div id="djAd">${A.html || '<div class="card"><p class="mu">Chargement…</p></div>'}</div>`;
  }
  document.addEventListener('change', e => {
    if (e.target.id === 'djBDay' && window.BU) window.BU.flt('rd', e.target.value);
    else if (e.target.id === 'djDay') { A.day = e.target.value || today(); A.html = ''; A.at = Date.now(); document.getElementById('djAd').innerHTML = '<div class="card"><p class="mu">Chargement…</p></div>'; loadAd(); }
  });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-djr]'); if (b) { const x = R[+b.dataset.djr]; if (x) copy(text(x.day, x.data, x.full_name, RC)); } });

  window.ADG_DAY = { html, adminHtml, bureauHtml };
})();
