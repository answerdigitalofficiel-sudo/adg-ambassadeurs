/* ADG — Suivi du mois : progression du target, jour par jour et semaine par semaine.
   Onglet « 🎯 Objectifs » des ambassadeurs (eux-mêmes) et des managers (leur équipe). Aucun montant d'argent.
   Chargé après periodes.js. */
(function () {
  'use strict';
  const C = { m: null, who: 'all', data: {}, busy: {}, at: {}, open: {} };
  const D0 = s => new Date(s + 'T12:00:00Z');
  const iso = d => d.toISOString().slice(0, 10);
  const fr = (s, o) => D0(s).toLocaleDateString('fr-FR', Object.assign({ timeZone: 'UTC' }, o));
  const curMonth = () => todayK().slice(0, 7) + '-01';
  const shift = (m, n) => { const d = D0(m); d.setUTCMonth(d.getUTCMonth() + n, 1); return iso(d); };
  const isSun = s => D0(s).getUTCDay() === 0;
  const pc = (r, t) => (t > 0 ? `<b class='${r >= t ? 'up' : 'mu'}'>${pct(r, t)}%</b>` : "<span class='mu'>—</span>");

  function draw() {
    if (!me || tab !== 'goals' || (typeof typing === 'function' && typing())) return;
    if (me.role === 'manager') renderMgr(); else if (me.role === 'ambassador') renderAmb();
  }
  async function load(m) {
    if (C.busy[m]) return; C.busy[m] = true;
    try { const r = await sb.rpc('follow_month', { p_month: m }); C.data[m] = r.error || !r.data ? { error: true } : r.data; }
    catch (e) { C.data[m] = { error: true }; }
    C.busy[m] = false; C.at[m] = Date.now(); draw();
  }

  /* Jours ouvrables (lundi au samedi) entre deux dates incluses */
  function workDays(a, b) {
    let n = 0; for (let d = D0(a); iso(d) <= b; d.setUTCDate(d.getUTCDate() + 1)) if (d.getUTCDay() !== 0) n++;
    return n;
  }
  function weeks(from, to) {
    const out = [];
    for (let s = from; s <= to;) {
      const d = D0(s); d.setUTCDate(d.getUTCDate() + (7 - (d.getUTCDay() || 7)));
      const e = iso(d) < to ? iso(d) : to; out.push({ from: s, to: e });
      d.setUTCDate(d.getUTCDate() + 1); s = iso(d);
    }
    return out;
  }

  function html() {
    const m = C.m || curMonth(), x = C.data[m];
    if (!x || Date.now() - C.at[m] > 60000) load(m);
    const title = `<h2>📅 Suivi du mois</h2>`;
    const first = (x && x.first_month) || (C.data[curMonth()] || {}).first_month || curMonth();
    const nav = `<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px'>
      <button class='s' ${m > first ? '' : 'disabled'} onclick="ADG_SUIVI.month(-1)">◀</button>
      <b style='text-transform:capitalize'>${fr(m, { month: 'long', year: 'numeric' })}</b>
      <button class='s' ${m < curMonth() ? '' : 'disabled'} onclick="ADG_SUIVI.month(1)">▶</button></div>`;
    if (!x) return `<div class='card' id='suivi'>${title}${nav}<p class='mu'>Chargement…</p></div>`;
    if (x.error) return `<div class='card' id='suivi'>${title}${nav}<p class='mu'>Suivi indisponible pour le moment.</p></div>`;
    const people = x.people || [], mgr = me.role === 'manager';
    if (!people.length) return `<div class='card' id='suivi'>${title}<p class='mu'>Aucun ambassadeur actif à suivre pour le moment.</p></div>`;
    if (C.who !== 'all' && !people.some(p => p.id === C.who)) C.who = 'all';
    const sel = mgr && C.who !== 'all' ? people.filter(p => p.id === C.who) : people;

    /* Cumul des personnes affichées, jour par jour */
    const days = (sel[0].days || []).map((d, i) => sel.reduce((a, p) => {
      const q = p.days[i]; a.r += q.r; if (q.t != null) { a.t += q.t; a.has = true; } return a;
    }, { d: d.d, r: 0, t: 0, has: false }));
    const mTarget = x.target ? x.target * sel.length : 0;
    const total = days.reduce((a, d) => a + d.r, 0), monthWd = workDays(x.month, x.month_end);
    const worked = days.filter(d => !isSun(d.d)).length;
    const expected = mTarget && monthWd ? Math.round(mTarget * worked / monthWd) : 0;
    const met = days.filter(d => d.has && d.t > 0 && d.r >= d.t).length, withT = days.filter(d => d.has && d.t > 0).length;

    const picker = mgr ? `<select style='margin:0 0 8px' onchange="ADG_SUIVI.who(this.value)"><option value='all'>Toute mon équipe (${people.length})</option>${people.map(p => `<option value='${p.id}' ${C.who === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : '';
    const summary = mTarget
      ? `<div style='display:flex;justify-content:space-between;align-items:baseline'><b style='font-size:26px'>${total} / ${mTarget} <small>vente(s)</small></b>${pc(total, mTarget)}</div>${bar(pct(total, mTarget))}
         <small class='mu'>${m === curMonth() ? `Attendu à ce jour : ${expected} · ${total >= expected ? '▲ en avance de ' + (total - expected) : '▼ en retard de ' + (expected - total)} · ` : ''}Jours où le target est atteint : ${met}/${withT}</small>`
      : `<div><b style='font-size:26px'>${total} <small>vente(s)</small></b></div><small class='mu'>Aucun target mensuel pour ce mois.</small>`;

    const wk = weeks(x.month, x.month_end).filter(w => w.from <= x.today).reverse().map(w => {
      const list = days.filter(d => d.d >= w.from && d.d <= w.to);
      const r = list.reduce((a, d) => a + d.r, 0);
      const t = mTarget ? Math.round(mTarget * workDays(w.from, w.to) / monthWd) : 0;
      const key = w.from, now = x.today >= w.from && x.today <= w.to;
      const open = C.open[key] === undefined ? now : C.open[key];
      return `<details ${open ? 'open' : ''} ontoggle="ADG_SUIVI.open('${key}',this.open)" style='border-top:1px solid var(--bd);padding:8px 0'>
        <summary style='cursor:pointer'><b>Semaine du ${fr(w.from, { day: 'numeric' })} au ${fr(w.to, { day: 'numeric', month: 'short' })}</b>${now ? ' <small class="mu">(en cours)</small>' : ''}<br><span>${r}${t ? ' / ' + t : ''} vente(s) · ${pc(r, t)}</span>${t ? bar(pct(r, t)) : ''}</summary>
        <table><tr><th>Jour</th><th>Target</th><th>Ventes</th><th>%</th></tr>${list.slice().reverse().map(d => `<tr><td>${d.d === x.today ? "Aujourd'hui" : fr(d.d, { weekday: 'short', day: 'numeric' })}</td><td>${d.has ? d.t : (isSun(d.d) ? '<small class="mu">repos</small>' : '—')}</td><td><b>${d.r}</b></td><td>${pc(d.r, d.has ? d.t : 0)}</td></tr>`).join('')}</table></details>`;
    }).join('');

    const team = mgr && C.who === 'all' ? `<details ${C.open.team ? 'open' : ''} ontoggle="ADG_SUIVI.open('team',this.open)" style='border-top:1px solid var(--bd);padding:8px 0'><summary style='cursor:pointer'><b>👥 Détail par ambassadeur (${people.length})</b></summary>${people.map(p => {
      const r = p.days.reduce((a, d) => a + d.r, 0);
      return `<div class='row' style='cursor:pointer' onclick="ADG_SUIVI.who('${p.id}')"><div><b>${esc(p.name)}</b><br><small class='mu'>Voir jour par jour ›</small></div><div style='text-align:right'><b>${r}${x.target ? ' / ' + x.target : ''}</b><br>${pc(r, x.target || 0)}</div></div>`;
    }).join('')}</details>` : '';

    const note = `<p class='mu' style='margin:8px 0 0'><small>Jour : le target affiché ce jour-là. Semaine : la part normale du target du mois selon les jours de travail (lundi au samedi). Seules les ventes validées comptent.</small></p>`;
    return `<div class='card' id='suivi'>${title}${picker}${nav}${summary}<div style='margin-top:10px'>${wk}${team}</div>${note}</div>`;
  }

  window.ADG_SUIVI = {
    month(n) { C.m = shift(C.m || curMonth(), n); C.open = {}; draw(); },
    who(v) { C.who = v; draw(); },
    open(k, v) { C.open[k] = v; },
    html
  };

  /* Ambassadeur : en tête de l'onglet Objectifs */
  if (typeof goalsHtml === 'function') {
    const _g = goalsHtml;
    window.goalsHtml = function () { const h = _g.apply(this, arguments); return me && me.role === 'ambassador' ? html() + h : h; };
  }
  /* Manager : en tête du suivi de son équipe (pas pour la direction ni l'ambassadeur en chef) */
  if (typeof teamGoalsHtml === 'function') {
    const _t = teamGoalsHtml;
    window.teamGoalsHtml = function (T, univs, adm) { const h = _t.apply(this, arguments); return me && me.role === 'manager' && !adm ? html() + h : h; };
  }
})();
