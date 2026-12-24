/* ADG — Target mensuel unique, réparti en target de la semaine et du jour (lundi au samedi, pas le dimanche).
   Chargé après l'application principale. Tant qu'aucun target mensuel n'est fixé, rien ne change à l'affichage. */
(function () {
  'use strict';
  const okP = P => !!(P && P.month_target);

  async function load() {
    try { const r = await sb.rpc('my_period_targets'); D.per = r.error ? null : r.data; } catch (e) { D.per = null; }
  }
  let lz = false;
  function lazy() {
    if (lz) return; lz = true;
    load().then(() => {
      lz = false;
      if (me && me.role === 'ambassador' && typeof renderAmb === 'function' && !(typeof typing === 'function' && typing())) renderAmb();
    });
  }

  function line(lbl, r, t, extra) {
    const p = pct(r, t);
    return `<div style="margin:12px 0 4px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span>${lbl}</span><b>${r} / ${t} <small class="${p >= 100 ? 'up' : 'mu'}">${p}%</small></b></div>${bar(p)}${extra ? `<small class="mu">${extra}</small>` : ''}</div>`;
  }
  function cheer(P) {
    const m = [];
    if (!P.is_sunday && P.day_target && P.day_reached >= P.day_target) {
      m.push(`✅ Objectif du jour atteint : bien joué !${P.day_reached > P.day_target ? ' Vous avez dépassé de ' + (P.day_reached - P.day_target) + ' vente(s).' : ''} Chaque vente en plus avance vos objectifs de la semaine et du mois.`);
    }
    if (P.week_target && P.week_reached >= P.week_target) m.push('🎉 Objectif de la semaine atteint, bravo ! Gardez la même rigueur jusqu’à samedi.');
    if (P.month_reached >= P.month_target) m.push('🏆 Objectif du mois atteint : félicitations ! Continuez sur cette lancée.');
    return m.length ? `<p style="margin:10px 0 0;font-weight:600">${m.join('<br>')}</p>` : '';
  }
  function block(P) {
    let d = '';
    if (P.day_target) d = line('Aujourd’hui', P.day_reached, P.day_target, 'Target recalculé chaque matin sur ce qu’il reste à faire.');
    else if (P.is_sunday) d = `<div style="margin:12px 0 4px">Aujourd’hui : <b>dimanche, jour de repos</b> (pas de target)</div>`;
    const w = P.week_target ? line('Semaine (lundi au samedi)', P.week_reached, P.week_target, `${P.days_left_week} jour(s) de travail restant(s) cette semaine.`) : '';
    const m = line('Mois', P.month_reached, P.month_target, `Il reste ${Math.max(0, P.month_target - P.month_reached)} vente(s) à réaliser · ${P.days_left_month} jour(s) de travail restant(s) (lundi au samedi).`);
    return d + w + m + cheer(P);
  }

  /* Accueil de l'ambassadeur */
  window.perCard = function () {
    const P = D.per;
    if (P === undefined) { lazy(); return ''; }
    if (!okP(P)) return '';
    return `<div class="card"><h2>🎯 Mes targets</h2>${block(P)}<button class="s" onclick="tab='goals';renderAmb()">Voir mon message du jour</button></div>`;
  };

  /* Chargement des targets avec les données de l'ambassadeur */
  if (typeof loadAmb === 'function') {
    const _la = loadAmb;
    window.loadAmb = async function () { const r = await _la.apply(this, arguments); await load(); return r; };
  }

  /* Onglet Objectifs de l'ambassadeur : mois / semaine / jour à la place de l'ancien bloc « jour » */
  if (typeof goalsHtml === 'function') {
    const _g = goalsHtml;
    window.goalsHtml = function () {
      const h = _g.apply(this, arguments), P = D.per;
      if (!okP(P)) return h;
      const card = `<div class="card"><h2>🎯 Mes targets</h2>${block(P)}</div>`;
      const a = h.indexOf('<div class="card"><h2>🎯 '), b = h.indexOf('<div class="card"><h2>📈');
      const out = (a >= 0 && b > a) ? h.slice(0, a) + card + h.slice(b) : card + h;
      return out.replace('💬 Message de votre leader', '💬 Message du jour');
    };
  }

  /* La direction ADG : fixer le target du mois */
  if (typeof loadAdmin === 'function') {
    const _lad = loadAdmin;
    window.loadAdmin = async function () {
      const r = await _lad.apply(this, arguments);
      try { const x = await sb.from('monthly_targets').select('*').order('month', { ascending: false }).limit(6); D.mt = x.error ? [] : (x.data || []); } catch (e) { D.mt = []; }
      return r;
    };
  }
  function monthCard() {
    const k = todayK().slice(0, 7) + '-01', rows = D.mt || [], cur = rows.find(r => r.month === k), last = rows[0];
    const lbl = new Date(k + 'T12:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const note = cur ? '' : (last ? ` Aucun target saisi pour ce mois : celui du mois précédent (${last.target}) est reconduit.` : ' Aucun target mensuel fixé pour le moment : l’ancien calcul automatique reste actif.');
    return `<div class="card"><h2>🎯 Target du mois (tous les ambassadeurs)</h2><p class="mu" style="margin:0 0 8px"><small>Un seul target mensuel, identique pour tous, fixé par vous. Il est réparti automatiquement en target de la semaine et du jour (lundi au samedi, pas le dimanche) et recalculé chaque jour sur ce qu’il reste à faire.${note}</small></p><span class="lb">Target de ${lbl} (ventes validées)</span><input id="mt-v" type="number" min="1" value="${cur ? cur.target : (last ? last.target : '')}"><button class="p" onclick="saveMonthTarget()">Enregistrer</button></div>`;
  }
  if (typeof adminGoalsHtml === 'function') {
    const _ag = adminGoalsHtml;
    window.adminGoalsHtml = function () { return monthCard() + _ag.apply(this, arguments); };
  }
  window.saveMonthTarget = function () {
    const v = parseInt($('#mt-v').value, 10);
    if (!(v >= 1)) return alert(`Entrez un target mensuel d’au moins 1 vente.`);
    if (!confirm(`Fixer le target du mois à ${v} vente(s) pour tous les ambassadeurs ? Les targets du jour seront recalculés maintenant.`)) return;
    gcall('admin_set_monthly_target', { p_target: v }, '🎯 Target du mois enregistré');
  };
})();
