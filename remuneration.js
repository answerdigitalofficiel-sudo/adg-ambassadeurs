/* ADG — Nouveau système de rémunération : salaire fixe au prorata du target + primes PDT / PRC décidées par la direction.
   Onglet « 💼 Salaire » (ambassadeurs, managers) et « 💰 Rémunération » (administration). */
(function () {
  'use strict';
  const C = { me: null, meAt: 0, meBusy: false, adm: null, admAt: 0, admBusy: false, dirty: false, m: null, back: 0 };
  const num = n => Math.round(+n || 0).toLocaleString('fr-FR');
  const fc = n => (n === null || n === undefined) ? '—' : num(n) + ' FC';
  const dfr = d => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', timeZone: 'UTC' }) : '—';
  const mfr = d => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const isTyping = () => typeof typing === 'function' && typing();
  function rerender() {
    if (!me || (tab !== 'pay' && tab !== 'remu') || isTyping()) return;
    if (me.role === 'admin') renderAdmin(); else if (me.role === 'manager') renderMgr(); else renderAmb();
  }
  const ratePct = (r, t) => (t > 0 ? pct(r, t) : 0);

  /* ---------- Blocs communs : targets mois / semaine / jour ---------- */
  function line(lbl, r, t, extra) {
    const p = ratePct(r, t);
    return `<div style='margin:12px 0 4px'><div style='display:flex;justify-content:space-between;align-items:baseline'><span>${lbl}</span><b>${num(r)} / ${num(t)} <small class='${p >= 100 ? 'up' : 'mu'}'>${p}%</small></b></div>${bar(p)}${extra ? `<small class='mu'>${extra}</small>` : ''}</div>`;
  }
  function cheer(P) {
    const m = [];
    if (!P.is_sunday && P.day_target && P.day_reached >= P.day_target) m.push('✅ Objectif du jour atteint : bien joué !');
    if (P.week_target && P.week_reached >= P.week_target) m.push('🎉 Objectif de la semaine atteint, bravo !');
    if (P.month_reached >= P.month_target) m.push('🏆 Objectif du mois atteint : félicitations !');
    return m.length ? `<p style='margin:10px 0 0;font-weight:600'>${m.join('<br>')}</p>` : '';
  }
  function targetsCard(P, isMgr) {
    if (!P) return '';
    let today = '';
    if (P.day_target) today = `<p style='margin:0 0 4px;font-weight:600'>📅 Aujourd’hui, vous devez réaliser : ${num(P.day_target)} vente(s)${isMgr ? ' pour votre équipe' : ''}.</p>`;
    else if (P.is_sunday) today = `<p style='margin:0 0 4px'>Aujourd’hui : <b>dimanche, jour de repos</b> (pas de target).</p>`;
    const d = P.day_target ? line('Aujourd’hui', P.day_reached, P.day_target, 'Recalculé chaque jour sur ce qu’il reste à faire.') : '';
    const w = P.week_target ? line('Semaine (lundi au samedi)', P.week_reached, P.week_target, `${P.days_left_week} jour(s) de travail restant(s) cette semaine.`) : '';
    const mo = line('Mois', P.month_reached, P.month_target, `Il reste ${num(Math.max(0, P.month_target - P.month_reached))} vente(s) · ${P.days_left_month} jour(s) de travail restant(s).`);
    return `<div class='card'><h2>🎯 ${isMgr ? 'Targets de mon équipe' : 'Mes targets'}</h2>${today}${d}${w}${mo}${cheer(P)}</div>`;
  }
  const box = (title, v) => `<div style='flex:1;min-width:140px;border:1px solid var(--bd);border-radius:10px;padding:10px'><div><small class='mu'>${title}</small></div><div style='font-size:1.15em;font-weight:700;margin-top:4px'>${v === null || v === undefined ? "<span class='mu'>—</span>" : fc(v)}</div><small class='mu'>${v === null || v === undefined ? 'En attente de décision de la direction' : 'Décidé par la direction'}</small></div>`;

  /* ---------- Ambassadeurs et managers : leur onglet Salaire ---------- */
  async function loadMe() {
    if (C.meBusy) return; C.meBusy = true;
    try { const r = await sb.rpc('my_pay'); C.me = r.error ? { error: r.error.message } : (r.data || { none: true }); } catch (e) { C.me = { error: 'Chargement impossible' }; }
    C.meBusy = false; C.meAt = Date.now(); rerender();
  }
  function userHtml() {
    if (C.me === null || Date.now() - C.meAt > 30000) loadMe();
    const P = C.me; if (!P) return `<div class='card'><p class='mu'>Chargement…</p></div>`;
    if (P.error) return `<div class='card'><p class='mu'>${esc(P.error)}</p></div>`;
    if (P.none) return `<div class='card'><p class='mu'>Non disponible.</p></div>`;
    const rt = P.rates || {}, isMgr = P.role === 'manager', m = P.month || {};
    const fixed = isMgr ? rt.manager_full : rt.ambassador_full;
    if (!P.counting && !m.first_from) {
      return `<div class='card'><h2>💼 Ma rémunération</h2><p style='margin:0 0 8px'>Votre salaire fixe est de <b>${fc(fixed)}</b> par mois${isMgr ? ` (<b>${fc(rt.manager_stage)}</b> pour le premier mois, mois de stage)` : ''}.</p><p class='mu' style='margin:0'><small>Il est versé en entier si vous atteignez le target du mois, sinon au prorata de ce que vous avez réalisé. La direction peut y ajouter deux primes : la PDT (dépassement de target) et la PRC (réabonnement client). Le comptage n’a pas encore démarré : vous serez prévenu(e) dès qu’il commencera.</small></p></div>`;
    }
    const ratio = Math.round((m.ratio || 0) * 100);
    const stopped = !P.counting ? `<p class='mu' style='margin:6px 0 0'><small>⏸ Le comptage est arrêté.</small></p>` : '';
    const stage = (isMgr && m.stage_active) ? `<p class='mu' style='margin:6px 0 0'><small>🎓 Mois de stage : votre salaire est calculé sur ${fc(rt.manager_stage)} jusqu’au ${dfr(m.intern_until)}, puis sur ${fc(rt.manager_full)} si vous êtes retenu.</small></p>` : '';
    const over = m.over > 0 ? `<p style='margin:8px 0 0'>🎯 Target dépassé : <b>${num(m.reached)} / ${num(m.target)}</b> (+${num(m.over)}). Le salaire reste au montant fixe ; la prime de dépassement (PDT) est décidée par la direction.</p>` : '';
    const team = isMgr ? `<small class='mu'>Équipe : ${m.team_size} ambassadeur(s) × ${num(m.monthly_target_per_ambassador)} = target de ${num(m.target)} sur ce mois de travail.</small><br>` : '';
    const head = `<div class='card'><h2>💼 Mon salaire · ${esc(dfr(m.month) + ' → ' + dfr(m.month_end))}</h2>
      <div style='font-size:1.5em;font-weight:800'>${fc(m.salary_due)}</div>
      <small class='mu'>sur un salaire de base de ${fc(m.base_full)} pour ce mois</small>${bar(ratio)}
      ${team}<small class='mu'>Réalisé ${num(m.reached)} sur un target de ${num(m.target)} (${m.pct == null ? 0 : m.pct} %). Salaire = base × réalisé ÷ target, plafonné à la base.</small>${over}${stage}${stopped}</div>`;
    const prizes = `<div class='card'><h2>🎁 Mes primes · ${esc(dfr(m.month) + ' → ' + dfr(m.month_end))}</h2><div style='display:flex;gap:8px;flex-wrap:wrap'>${box('PDT · Prime de dépassement de target', m.pdt)}${box('PRC · Prime de réabonnement client', m.prc)}</div>${m.bonus_note ? `<p style='margin:8px 0 0;white-space:pre-line'><small>${esc(m.bonus_note)}</small></p>` : ''}</div>`;
    const traj = (P.trajectory || []);
    const trajCard = traj.length ? `<div class='card'><h2>📈 Ma trajectoire du mois</h2>${traj.map(t => {
      const diff = t.cum_reached === null || t.cum_reached === undefined ? null : t.cum_reached - t.expected_cum;
      return `<div class='row'><div><b>${dfr(t.from)} – ${dfr(t.to)}</b><br><small class='mu'>Cumul réalisé : ${t.cum_reached === null || t.cum_reached === undefined ? '—' : num(t.cum_reached)} · attendu : ${num(t.expected_cum)}${diff === null ? '' : (diff >= 0 ? ' · ▲ en avance de ' + num(diff) : ' · ▼ en retard de ' + num(-diff))}</small></div><div style='text-align:right'><small class='mu'>Salaire cumulé</small><br><b>${t.salary_cum === null || t.salary_cum === undefined ? '—' : fc(t.salary_cum)}</b></div></div>`;
    }).join('')}</div>` : '';
    const hist = (P.history || []).length ? `<div class='card'><h2>🧾 Salaires payés</h2>${P.history.map(h => `<div class='row'><div><b>Cycle du ${esc(dfr(h.month))}</b><br><small class='mu'>Salaire ${fc(h.salary)}${h.pdt > 0 ? ' · PDT ' + fc(h.pdt) : ''}${h.prc > 0 ? ' · PRC ' + fc(h.prc) : ''}</small></div><div style='text-align:right'><b>${fc(h.total)}</b></div></div>`).join('')}</div>` : '';
    return head + targetsCard(P.periods, isMgr) + prizes + trajCard + hist;
  }

  /* Les ambassadeurs déjà comptés voient leurs targets du nouveau système partout (accueil et onglet Objectifs) */
  if (typeof loadAmb === 'function') {
    const _la = loadAmb;
    window.loadAmb = async function () {
      const r = await _la.apply(this, arguments);
      try { const x = await sb.rpc('my_pay'); if (!x.error && x.data) { C.me = x.data; C.meAt = Date.now(); if (x.data.counting && x.data.periods) D.per = x.data.periods; } } catch (e) { /* ignore */ }
      return r;
    };
  }

  /* ---------- La direction ADG ---------- */
  async function loadAdm() {
    if (C.admBusy) return; C.admBusy = true;
    if (!C.m) C.m = todayK().slice(0, 7);
    try {
      const [ov, st, sc] = await Promise.all([
        sb.rpc('admin_pay_overview', { p_back: C.back || 0 }),
        sb.from('pay_settings').select('*').eq('id', 1).maybeSingle(),
        sb.from('pay_schedule').select('*, profiles(full_name)').order('run_at', { ascending: false }).limit(10)]);
      C.adm = { rows: ov.data || [], err: ov.error ? ov.error.message : null, s: st.data || {}, sched: sc.data || [] };
    } catch (e) { C.adm = C.adm || { rows: [], err: 'Chargement impossible', s: {}, sched: [] }; }
    C.admBusy = false; C.admAt = Date.now(); rerender();
  }
  function personCard(p) {
    const c = p.calc || {}, id = p.id, mgr = p.role === 'manager';
    const state = p.counting ? `▶ comptage en cours depuis le ${dfr(c.first_from)}` : (c.first_from ? '⏸ comptage arrêté' : '⏳ comptage non démarré');
    const perf = c.target == null ? `<p class='mu' style='margin:6px 0'><small>Aucun target mensuel fixé.</small></p>` : `<div style='margin:8px 0'>Target ${num(c.target)} · réalisé ${num(c.reached)} (${c.pct == null ? 0 : c.pct} %)${bar(ratePct(c.reached, c.target))}</div>`;
    const paid = c.paid ? `<p style='margin:6px 0'>✅ Payé le ${dfr(String(c.paid_at).slice(0, 10))} : <b>${fc(c.paid_total)}</b></p>` : '';
    const stageTxt = mgr ? (c.stage_active ? ` · 🎓 stage jusqu’au ${dfr(c.intern_until)}` : '') : '';
    return `<div class='card'><h2>${esc(p.name)} <small class='mu'>· ${mgr ? 'Manager' : 'Ambassadeur'}${p.team ? ' · ' + esc(p.team) : ''}</small></h2>
      <small class='mu'>Cycle du ${dfr(c.month)} au ${dfr(c.month_end)} · ${state}${stageTxt}${mgr ? ' · équipe de ' + c.team_size : ''}</small>${perf}
      ${p.info ? `<div><small class='mu'>ℹ️ ${esc(p.info)}</small></div>` : ''}<div>💰 Salaire dû : <b>${fc(c.salary_due)}</b> sur ${fc(c.base_full)}</div>${p.field ? `<div style='margin-top:4px'>📍 Terrain : <b>${num(p.field.cycle_reached)} / ${num(p.field.cycle_target)}</b> contacts qualifiés${p.field.over > 0 ? ' · 🎯 dépassement +' + num(p.field.over) + ' (base de la PDT)' : ''}</div>` : ''}
      <small class='mu'>Argent généré : ${fc(c.revenue_fc)} · Réabonnements : ${c.renewals || 0} (${fc(c.renewals_fc)})${c.over > 0 ? ' · 🎯 dépassement : +' + num(c.over) : ''}</small>${paid}
      <div class='grid' style='margin-top:8px'><div><span class='lb'>PDT (FC)</span><input id=pd-${id} type=number min=0 value='${c.pdt == null ? '' : c.pdt}' placeholder='vide'></div><div><span class='lb'>PRC (FC)</span><input id=pr-${id} type=number min=0 value='${c.prc == null ? '' : c.prc}' placeholder='vide'></div></div>
      <textarea id=pn-${id} rows=1 placeholder='Note pour la personne (facultatif)'>${esc(c.bonus_note || '')}</textarea>
      <div class='acts'><button class=s onclick=paySaveBonus('${id}')>Enregistrer les primes</button>${p.counting ? `<button class=s onclick=payPerson('${id}','stop')>⏸ Arrêter</button>` : `<button class=s onclick=payPerson('${id}','start')>▶ Démarrer</button>`}${mgr && c.stage_active ? `<button class=s onclick=payIntern('${id}')>Fin de stage (retenu)</button>` : ''}${c.paid ? '' : `<button class=p onclick=payPay('${id}')>Payer le salaire</button>`}</div></div>`;
  }
  function adminHtml() {
    if (C.adm === null || (Date.now() - C.admAt > 60000 && !C.dirty)) loadAdm();
    const a = C.adm; if (!a) return `<div class='card'><p class='mu'>Chargement…</p></div>`;
    if (!C.m) C.m = todayK().slice(0, 7);
    const rows = a.rows || [], s = a.s || {};
    const counted = rows.filter(r => r.counting).length;
    const tot = rows.reduce((t, r) => { const c = r.calc || {}; t.sal += +c.salary_due || 0; t.pdt += +c.pdt || 0; t.prc += +c.prc || 0; t.rev += +c.revenue_fc || 0; t.ren += +c.renewals || 0; return t; }, { sal: 0, pdt: 0, prc: 0, rev: 0, ren: 0 });
    const people = rows.map(r => `<option value='${r.id}'>${esc(r.name)} (${r.role === 'manager' ? 'manager' : 'ambassadeur'})</option>`).join('');
    const dflt = new Date(Date.now() + 75 * 60000).toISOString().slice(0, 16);
    const sched = (a.sched || []).map(x => `<div class='row'><div><b>${x.action === 'start' ? '▶ Démarrer' : '⏸ Arrêter'}</b> · ${x.scope === 'all' ? 'tout le monde' : esc((x.profiles && x.profiles.full_name) || 'une personne')}<br><small class='mu'>${new Date(x.run_at).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' })} · ${({ pending: '🕒 programmé', done: '✅ fait', cancelled: '✖ annulé', failed: '⚠️ échec' })[x.status] || x.status}${x.result ? ' · ' + esc(x.result) : ''}</small></div>${x.status === 'pending' ? `<button class=s onclick=payCancelSched('${x.id}')>Annuler</button>` : ''}</div>`).join('');
    const control = `<div class='card' oninput=payDirty() onchange=payDirty()><h2>▶️ Comptage de la nouvelle rémunération</h2>
      <p class='mu' style='margin:0 0 8px'><small>${counted} personne(s) comptée(s) sur ${rows.length}. Tant que le comptage n’est pas démarré, rien n’est calculé pour la personne. Le mois de rémunération va du 5 d’un mois au 4 du mois suivant, pour tout le monde. Une personne qui arrive en cours de cycle a un target et un salaire calculés au prorata de ses jours de travail restants. Le stage d’un manager dure son premier mois.</small></p>
      <div class='acts'><button class=p onclick=payStartAll()>▶ Démarrer pour tous</button><button class=s onclick=payStopAll()>⏸ Arrêter pour tous</button></div>
      <p class='mu' style='margin:12px 0 4px'><small>Programmer un démarrage ou un arrêt (tous ou une personne) :</small></p>
      <div class='grid'><div><span class='lb'>Pour qui</span><select id=ps-w><option value=all>Tout le monde</option>${people}</select></div><div><span class='lb'>Action</span><select id=ps-a><option value=start>Démarrer</option><option value=stop>Arrêter</option></select></div></div>
      <span class='lb'>Quand (heure de Kinshasa)</span><input id=ps-d type=datetime-local value='${dflt}'><button class=s onclick=paySched()>Programmer</button>${sched}</div>`;
    const totals = `<div class='card'><h2>📊 Cycles de rémunération</h2><span class='lb'>Cycle affiché (chaque personne a le sien)</span><select id=pm-m onchange=payMonth()><option value=0 ${(C.back || 0) === 0 ? 'selected' : ''}>Cycle en cours</option><option value=1 ${C.back === 1 ? 'selected' : ''}>Cycle précédent</option><option value=2 ${C.back === 2 ? 'selected' : ''}>Il y a 2 cycles</option></select>
      <div style='margin-top:8px'>Salaires dûs : <b>${fc(tot.sal)}</b> · PDT décidées : <b>${fc(tot.pdt)}</b> · PRC décidées : <b>${fc(tot.prc)}</b></div><small class='mu'>Argent généré (ventes validées des personnes comptées) : ${fc(tot.rev)} · réabonnements : ${tot.ren}</small>${a.err ? `<p style='color:#c0392b'>${esc(a.err)}</p>` : ''}</div>`;
    const settings = `<div class='card' oninput=payDirty() onchange=payDirty()><h2>⚙️ Montants de base</h2>
      <div class='grid'><div><span class='lb'>Manager (FC / mois)</span><input id=ps-mf type=number value='${s.manager_full || 1610000}'></div><div><span class='lb'>Manager, 1er mois de stage</span><input id=ps-ms type=number value='${s.manager_stage || 1000000}'></div></div>
      <div class='grid'><div><span class='lb'>Ambassadeur (FC / mois)</span><input id=ps-af type=number value='${s.ambassador_full || 600000}'></div></div>
      <button class=s onclick=paySaveSettings()>Enregistrer les montants</button></div>`;
    return control + totals + rows.map(personCard).join('') + settings;
  }

  /* ---------- Actions de la direction ADG ---------- */
  async function ctl(scope, person, action, at, msg) {
    if (!confirm(msg)) return;
    const { data, error } = await sb.rpc('admin_pay_control', { p_scope: scope, p_person: person, p_action: action, p_run_at: at });
    if (error) return alert(error.message);
    toast(data && data.done ? '✅ ' + data.count + ' personne(s) concernée(s)' : '🕒 Programmé'); C.dirty = false; loadAdm();
  }
  window.payDirty = () => { C.dirty = true; };
  window.payStartAll = () => ctl('all', null, 'start', null, 'Démarrer le comptage de la nouvelle rémunération pour TOUS les managers et ambassadeurs actifs, maintenant ?');
  window.payStopAll = () => ctl('all', null, 'stop', null, 'Arrêter le comptage pour TOUT LE MONDE, maintenant ?');
  window.payPerson = (id, action) => ctl('person', id, action, null, action === 'start' ? 'Démarrer le comptage pour cette personne maintenant ?' : 'Arrêter le comptage pour cette personne maintenant ?');
  window.paySched = () => {
    const who = $('#ps-w').value, action = $('#ps-a').value, at = $('#ps-d').value;
    if (!at) return alert('Choisissez le jour et l’heure.');
    const run = new Date(at + ':00+01:00'); if (isNaN(run.getTime())) return alert('Date invalide.');
    ctl(who === 'all' ? 'all' : 'person', who === 'all' ? null : who, action, run.toISOString(), (action === 'start' ? 'Programmer le démarrage' : 'Programmer l’arrêt') + ' du comptage à la date choisie ?');
  };
  window.payCancelSched = async id => { const { error } = await sb.rpc('admin_pay_cancel_schedule', { p_id: id }); if (error) return alert(error.message); toast('Programmation annulée'); loadAdm(); };
  window.payMonth = () => { C.back = +$('#pm-m').value || 0; C.dirty = false; C.adm = null; loadAdm(); };
  window.paySaveBonus = async id => {
    const v = k => { const x = ($('#' + k + '-' + id).value || '').trim(); return x === '' ? null : +x; };
    const { error } = await sb.rpc('admin_pay_bonus', { p_person: id, p_month: (((C.adm && C.adm.rows) || []).find(x => x.id === id) || { calc: {} }).calc.month || null, p_pdt: v('pd'), p_prc: v('pr'), p_note: ($('#pn-' + id).value || '').trim() || null });
    if (error) return alert(error.message);
    C.dirty = false; toast('🎁 Primes enregistrées'); loadAdm();
  };
  window.payIntern = async id => {
    if (!confirm('Cette personne est retenue : son salaire sera calculé sur le montant complet à partir d’aujourd’hui. Confirmer ?')) return;
    const { error } = await sb.rpc('admin_pay_intern', { p_person: id, p_until: todayK() });
    if (error) return alert(error.message);
    toast('🎓 Fin de stage enregistrée'); loadAdm();
  };
  window.payPay = async id => {
    const p = ((C.adm && C.adm.rows) || []).find(x => x.id === id); if (!p) return;
    const c = p.calc || {}, total = Math.round((+c.salary_due || 0) + (+c.pdt || 0) + (+c.prc || 0));
    if (total <= 0) return alert('Rien à payer pour ce mois.');
    const ended = new Date(c.month_end + 'T23:59:59+01:00') < new Date();
    const method = prompt('Moyen de paiement pour ' + p.name + ' (ex. M-Pesa, Airtel Money, Orange Money) :', String(p.momo || '').trim().split(' ')[0] || ''); if (method === null) return;
    const ref = prompt('Référence du paiement (facultatif) :', ''); if (ref === null) return;
    if (!confirm('Payer ' + p.name + ' : ' + fc(total) + ' (salaire ' + fc(c.salary_due) + ', PDT ' + fc(c.pdt || 0) + ', PRC ' + fc(c.prc || 0) + ') pour le cycle du ' + dfr(c.month) + ' au ' + dfr(c.month_end) + ' ?' + (ended ? '' : ' ATTENTION : le mois n’est pas terminé.') + ' Les dettes ouvertes seront déduites.')) return;
    const { error } = await sb.rpc('admin_pay_salary', { p_person: id, p_month: c.month, p_method: method, p_reference: ref, p_expected: total, p_allow_open: !ended });
    if (error) return alert(error.message);
    toast('✅ Salaire payé'); loadAdm();
  };
  window.paySaveSettings = async () => {
    const { error } = await sb.rpc('admin_pay_settings_save', { p_manager_full: +$('#ps-mf').value, p_manager_stage: +$('#ps-ms').value, p_ambassador_full: +$('#ps-af').value, p_stage_days: (C.adm && C.adm.s && C.adm.s.stage_days) || 30 });
    if (error) return alert(error.message);
    C.dirty = false; toast('✅ Montants enregistrés'); loadAdm();
  };

  window.ADG_PAY = { userHtml, adminHtml };
})();
