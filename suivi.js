/* ADG — Suivi des targets, du lancement au jour de la paie : jour par jour et semaine par semaine. Aucun montant d'argent.
   Ambassadeurs et managers : onglet « 🎯 Objectifs ». Responsable Commercial & Marketing (Bureau) : onglet « 🎯 Targets ». */
(function () {
  'use strict';
  const C = { back: 0, mgr: null, amb: null, data: {}, busy: {}, at: {}, open: {} };
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const D0 = s => new Date(s + 'T12:00:00Z');
  const iso = d => d.toISOString().slice(0, 10);
  const fr = (s, o) => D0(s).toLocaleDateString('fr-FR', Object.assign({ timeZone: 'UTC' }, o || { day: 'numeric', month: 'short' }));
  const isSun = s => D0(s).getUTCDay() === 0;
  const per = (r, t) => Math.round(100 * r / t);
  const pc = (r, t) => (t > 0 ? `<b class='${r >= t ? 'up' : 'mu'}'>${per(r, t)}%</b>` : "<span class='mu'>—</span>");
  const line = (r, t) => (t > 0 ? `<div style='background:var(--bd);border-radius:8px;height:8px;margin:6px 0'><div style='width:${Math.min(100, per(r, t))}%;height:8px;border-radius:8px;background:${r >= t ? 'var(--ok)' : 'var(--ac)'}'></div></div>` : '');
  const role = () => (window.BU ? 'commercial' : (typeof me !== 'undefined' && me ? me.role : ''));

  function redraw() { const el = document.getElementById('suivi'); if (el) el.outerHTML = html(); }
  async function load(back) {
    if (C.busy[back]) return C.busy[back];
    C.busy[back] = (async () => {
      try { const r = await sb.rpc('follow_cycle', { p_back: back }); C.data[back] = r.error || !r.data ? { error: true } : r.data; }
      catch (e) { C.data[back] = { error: true }; }
      C.at[back] = Date.now(); C.busy[back] = null;
    })();
    return C.busy[back];
  }

  /* ---------- Calculs ---------- */
  const work = list => list.filter(d => d.c && !isSun(d.d)).length;
  function stats(x, people) {
    const s = { target: 0, total: 0, expected: 0, week: 0, weekTarget: 0, today: 0, todayTarget: 0 };
    const mon = D0(x.today); mon.setUTCDate(mon.getUTCDate() - ((mon.getUTCDay() || 7) - 1));
    const sat = D0(iso(mon)); sat.setUTCDate(sat.getUTCDate() + 6);
    const share = n => (x.target && x.workdays ? x.target * n / x.workdays : 0);
    people.forEach(p => {
      const wk = p.days.filter(d => d.d >= iso(mon) && d.d <= iso(sat));
      s.target += Math.ceil(share(work(p.days)));
      s.expected += Math.round(share(work(p.days.filter(d => d.d <= x.today))));
      s.weekTarget += Math.round(share(work(wk)));
      p.days.forEach(d => { if (d.c) s.total += d.r; });
      wk.forEach(d => { if (d.c) s.week += d.r; });
      const t = p.days.find(d => d.d === x.today);
      if (t && t.c) { s.today += t.r; s.todayTarget += t.t || 0; }
    });
    return s;
  }
  /* Cumul jour par jour des personnes affichées, à partir du jour de lancement */
  function merge(people) {
    if (!people.length) return [];
    return people[0].days.map((d, i) => people.reduce((a, p) => {
      const q = p.days[i]; if (q.c) { a.c = true; a.r += q.r; if (q.t != null) { a.t += q.t; a.has = true; } } return a;
    }, { d: d.d, r: 0, t: 0, has: false, c: false })).filter(d => d.c);
  }
  function weeks(days) {
    const out = [];
    days.forEach(d => {
      const m = D0(d.d); m.setUTCDate(m.getUTCDate() - ((m.getUTCDay() || 7) - 1));
      const k = iso(m); let w = out[out.length - 1];
      if (!w || w.k !== k) out.push(w = { k, list: [] });
      w.list.push(d);
    });
    return out;
  }

  /* ---------- Détail d'une équipe ou d'une personne ---------- */
  function detail(x, people) {
    const s = stats(x, people), days = merge(people), past = days.filter(d => d.d <= x.today);
    const withT = past.filter(d => d.has && d.t > 0), met = withT.filter(d => d.r >= d.t).length;
    const summary = s.target
      ? `<div style='display:flex;justify-content:space-between;align-items:baseline'><b style='font-size:26px'>${s.total} / ${s.target} <small>vente(s)</small></b>${pc(s.total, s.target)}</div>${line(s.total, s.target)}
         <small class='mu'>${x.back === 0 ? `Attendu à ce jour : ${s.expected} · ${s.total >= s.expected ? '▲ en avance de ' + (s.total - s.expected) : '▼ en retard de ' + (s.expected - s.total)} · ` : ''}Jours où le target est atteint : ${met}/${withT.length}</small>`
      : `<div><b style='font-size:26px'>${s.total} <small>vente(s)</small></b></div><small class='mu'>Aucun target pour cette période.</small>`;
    const blocks = weeks(days).filter(w => w.list[0].d <= x.today).reverse().map(w => {
      const first = w.list[0].d, last = w.list[w.list.length - 1].d, now = x.today >= first && x.today <= last;
      const r = w.list.reduce((a, d) => a + d.r, 0);
      const t = people.reduce((a, p) => a + (x.target && x.workdays ? Math.round(x.target * work(p.days.filter(d => d.d >= first && d.d <= last)) / x.workdays) : 0), 0);
      const open = C.open[w.k] === undefined ? now : C.open[w.k];
      return `<details ${open ? 'open' : ''} ontoggle="ADG_SUIVI.open('${w.k}',this.open)" style='border-top:1px solid var(--bd);padding:8px 0'>
        <summary style='cursor:pointer'><b>Semaine du ${fr(first)} au ${fr(last)}</b>${now ? " <small class='mu'>(en cours)</small>" : ''}<br><span>${r}${t ? ' / ' + t : ''} vente(s) · ${pc(r, t)}</span>${line(r, t)}</summary>
        <table><tr><th>Jour</th><th>Target</th><th>Ventes</th><th>%</th></tr>${w.list.filter(d => d.d <= x.today).reverse().map(d => `<tr><td>${d.d === x.today ? "Aujourd'hui" : fr(d.d, { weekday: 'short', day: 'numeric' })}</td><td>${d.has ? d.t : (isSun(d.d) ? "<small class='mu'>repos</small>" : '—')}</td><td><b>${d.r}</b></td><td>${pc(d.r, d.has ? d.t : 0)}</td></tr>`).join('')}</table></details>`;
    }).join('');
    return summary + `<div style='margin-top:10px'>${blocks || "<p class='mu'>Aucun jour à afficher pour le moment.</p>"}</div>`;
  }
  function ambList(x, people) {
    return `<div style='border-top:1px solid var(--bd);padding-top:8px'><b>👥 Détail par ambassadeur (${people.length})</b>${people.map(p => {
      const s = stats(x, [p]);
      return `<div class='row' style='cursor:pointer' onclick="ADG_SUIVI.amb('${p.id}')"><div><b>${h(p.name)}</b><br><small class='mu'>Voir jour par jour ›</small></div><div style='text-align:right'><b>${s.total}${s.target ? ' / ' + s.target : ''}</b><br>${pc(s.total, s.target)}</div></div>`;
    }).join('')}</div>`;
  }
  /* Responsable commerciale : tableau de tous les managers */
  function mgrTable(x) {
    const by = ids => x.people.filter(p => ids.includes(p.id));
    return `<div style='border-top:1px solid var(--bd);padding-top:8px'><b>🧑‍💼 Tous les managers (${x.managers.length})</b><div style='overflow-x:auto'><table><tr><th>Manager</th><th>Période</th><th>Semaine</th><th>Aujourd'hui</th></tr>${x.managers.map(m => {
      const s = stats(x, by(m.ambs)), cell = (r, t) => `<b>${r}${t ? '/' + t : ''}</b><br>${pc(r, t)}`;
      return `<tr style='cursor:pointer' onclick="ADG_SUIVI.mgr('${m.id}')"><td><b>${h(m.name)}</b> ›<br><small class='mu'>${h(m.zones || 'Sans zone')} · ${m.ambs.length} amb.</small></td><td>${cell(s.total, s.target)}</td><td>${x.back === 0 ? cell(s.week, s.weekTarget) : '—'}</td><td>${x.back === 0 ? cell(s.today, s.todayTarget) : '—'}</td></tr>`;
    }).join('')}</table></div><small class='mu'>Touchez un manager pour son détail complet.</small></div>`;
  }

  function html() {
    const x = C.data[C.back], r = role();
    if (!x || Date.now() - C.at[C.back] > 60000) { const b = C.back; load(b).then(() => { if (C.back === b) redraw(); }); }
    const title = `<h2>📅 ${r === 'commercial' ? 'Targets des managers' : 'Suivi jusqu’à la paie'}</h2>`;
    if (!x) return `<div class='card' id='suivi'>${title}<p class='mu'>Chargement…</p></div>`;
    if (x.error) return `<div class='card' id='suivi'>${title}<p class='mu'>Suivi indisponible pour le moment.</p></div>`;

    const start = x.launched && x.first > x.start ? x.first : x.start;
    const nav = `<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px'>
      <button class='s' ${x.back < x.maxback ? '' : 'disabled'} onclick="ADG_SUIVI.cycle(1)">◀</button>
      <div style='text-align:center'><b>${fr(start)} → ${fr(x.end)}</b><br><small class='mu'>💰 Jour de paie : ${fr(x.payday, { day: 'numeric', month: 'long' })}</small></div>
      <button class='s' ${x.back > 0 ? '' : 'disabled'} onclick="ADG_SUIVI.cycle(-1)">▶</button></div>`;
    const waiting = x.launched ? '' : `<p style='margin:0 0 8px;padding:8px;border:1px solid var(--wa);border-radius:8px'><small>⏳ <b>Lancement pas encore fait</b> : ceci est un aperçu de la période en cours. Le suivi officiel partira du jour du lancement par la direction ADG.</small></p>`;

    let body = '';
    const all = x.people || [];
    if (r === 'commercial') {
      const mgrs = x.managers || [], m = mgrs.find(z => z.id === C.mgr);
      if (!m) {
        body = `${mgrs.length ? mgrTable(Object.assign({}, x, { managers: mgrs })) : "<p class='mu'>Aucun manager actif.</p>"}<p style='margin:14px 0 4px'><b>Total de tous les managers</b></p>${detail(x, all)}`;
      } else {
        const team = all.filter(p => m.ambs.includes(p.id)), one = team.find(p => p.id === C.amb);
        const back = `<button class='s' onclick="ADG_SUIVI.${one ? "amb('')" : "mgr('')"}" style='margin-bottom:8px'>‹ ${one ? h(m.name) : 'Tous les managers'}</button>`;
        const head = `<h3 style='margin:4px 0'>${h(one ? one.name : m.name)}</h3><p class='mu' style='margin:0 0 6px'><small>${one ? 'Ambassadeur de ' + h(m.name) : h(m.zones || 'Sans zone')}</small></p>`;
        body = back + head + (team.length ? detail(x, one ? [one] : team) + (one ? '' : ambList(x, team)) : "<p class='mu'>Aucun ambassadeur actif dans son équipe.</p>");
      }
    } else if (!all.length) {
      body = "<p class='mu'>Aucun ambassadeur actif à suivre pour le moment.</p>";
    } else {
      const one = r === 'manager' ? all.find(p => p.id === C.amb) : null;
      const picker = r === 'manager' ? `<select style='margin:0 0 8px' onchange="ADG_SUIVI.amb(this.value)"><option value=''>Toute mon équipe (${all.length})</option>${all.map(p => `<option value='${p.id}' ${one === p ? 'selected' : ''}>${h(p.name)}</option>`).join('')}</select>` : '';
      body = picker + detail(x, one ? [one] : all) + (r === 'manager' && !one ? ambList(x, all) : '');
    }
    const note = `<p class='mu' style='margin:8px 0 0'><small>Jour : le target affiché ce jour-là. Semaine et période : la part du target mensuel selon les jours de travail (lundi au samedi). Seules les ventes validées comptent.</small></p><p style='margin:8px 0 0;padding:8px;border:1px solid var(--bd);border-radius:8px'><small>🔁 <b>Réabonnements</b> : ils comptent pour l’ambassadeur <b>et pour son manager</b> pendant les 3 mois qui suivent le premier paiement, si le client se réabonne chaque mois sans en sauter. S’il saute un mois, ni l’ambassadeur ni le manager ne reçoivent quoi que ce soit, même s’il revient ensuite.</small></p>`;
    return `<div class='card' id='suivi'>${title}${waiting}${nav}${body}${note}</div>`;
  }

  window.ADG_SUIVI = {
    cycle(n) { C.back = Math.max(0, C.back + n); C.open = {}; redraw(); },
    mgr(v) { C.mgr = v || null; C.amb = null; C.open = {}; redraw(); },
    amb(v) { C.amb = v || null; C.open = {}; redraw(); },
    open(k, v) { C.open[k] = v; },
    html,
    async bureauHtml() { if (!C.data[C.back] || Date.now() - C.at[C.back] > 60000) await load(C.back); return html(); }
  };

  if (window.BU === undefined) {
    /* Ambassadeur : en tête de l'onglet Objectifs */
    if (typeof goalsHtml === 'function') {
      const _g = goalsHtml;
      window.goalsHtml = function () { const r = _g.apply(this, arguments); return me && me.role === 'ambassador' ? html() + r : r; };
    }
    /* Manager : en tête du suivi de son équipe (pas pour la direction ni l'ambassadeur en chef) */
    if (typeof teamGoalsHtml === 'function') {
      const _t = teamGoalsHtml;
      window.teamGoalsHtml = function (T, univs, adm) { const r = _t.apply(this, arguments); return me && me.role === 'manager' && !adm ? html() + r : r; };
    }
  }
})();
