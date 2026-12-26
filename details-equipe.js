/* ADG — managers et ambassadeurs : toucher un chiffre de l'accueil affiche sa liste.
   La direction a son propre écran (details.js). */
(function () {
  'use strict';
  const somme = l => l.reduce((a, s) => a + (+s.amount || 0), 0);
  const tri = l => l.slice().sort((a, b) => new Date(b.validated_at || b.created_at) - new Date(a.validated_at || a.created_at));
  const tel = p => p ? `<a href="${wa(p)}" target="_blank">${esc(p)}</a>` : '';
  const ligne = (titre, ...infos) => `<div class="row"><div style="min-width:0;overflow-wrap:anywhere"><b style="font-size:15px">${titre}</b>${infos.filter(Boolean).map(i => `<br><small>${i}</small>`).join('')}</div></div>`;
  const liste = (l, fn, vide) => l.length ? l.slice(0, 100).map(fn).join('') + (l.length > 100 ? `<p class="mu">Les 100 premiers sur ${l.length}.</p>` : '') : `<p class="mu">${vide}</p>`;
  const titre = t => `<div style="margin:14px 0 2px;font-weight:700;font-size:13px;color:var(--mu)">${t}</div>`;
  const par = (l, cle) => { const m = new Map(); l.forEach(s => { const k = cle(s); m.set(k, (m.get(k) || []).concat(s)); }); return [...m]; };
  const vente = s => ligne(esc(s.client_name), [esc(s.apps?.name || ''), s.amount ? usd(s.amount) : '', fmtD(s.validated_at || s.created_at)].filter(Boolean).join(' · '),
    s.profiles ? '👤 ' + esc(s.profiles.full_name) : '', tel(s.client_phone));
  const ventes = (l, vide) => liste(tri(l), vente, vide || 'Aucune vente.');
  const zone = a => (typeof zoneName === 'function' && zoneName(a.university_id)) || (D.zones || []).find(z => z.id === a.university_id)?.name || 'Sans zone';
  const personne = (a, info) => ligne(esc(a.full_name), info, tel(a.phone));
  const mois = () => months()[5];
  const ceMois = l => l.filter(s => mk(s.validated_at || s.created_at) === mois());

  const vues = {
    manager: {
      'Ambassadeurs actifs': v => liste(D.ambs.filter(a => a.stage === 'active'), a => personne(a, esc(a.referral_code) + ' · ' + esc(zone(a)) + ' · ' + v.filter(s => s.ambassador_id === a.id).length + ' vente(s) validée(s)'), 'Aucun ambassadeur actif.'),
      'Ventes validées': v => ventes(v)
    },
    ambassador: {
      'Clients validés': v => ventes(v, 'Aucun client validé.'),
      'En attente': () => ventes(D.sales.filter(s => s.status === 'pending'), 'Aucun client en attente.'),
      'Ventes ce mois vs dernier': v => titre('Ce mois') + ventes(ceMois(v), 'Aucune vente ce mois.') + titre('Mois dernier') + ventes(v.filter(s => mk(s.validated_at || s.created_at) === months()[4]), 'Aucune vente le mois dernier.')
    }
  };

  function show(el) {
    try {
      if (!el || el.querySelector(':scope > .kd') || typeof me === 'undefined' || !me || typeof D === 'undefined' || !D || tab !== 'home') return;
      const nom = el.querySelector(':scope > small')?.textContent.trim(), fn = (vues[me.role] || {})[nom];
      if (!fn) return;
      const d = document.createElement('div'); d.className = 'kd'; d.style.cssText = 'margin-top:8px;text-align:left;cursor:auto';
      d.innerHTML = fn(D.sales.filter(s => s.status === 'validated'));
      el.appendChild(d);
    } catch (e) { console.warn('détails', e); }
  }
  /* Ordinateur (sans tuiles) : un clic sur le chiffre ouvre ou referme la liste. */
  document.addEventListener('click', e => {
    if (document.body.classList.contains('mk-on') || e.target.closest('.kd')) return;
    const k = e.target.closest('#app .kpi'); if (!k) return;
    const d = k.querySelector(':scope > .kd');
    if (d) { d.remove(); k.style.gridColumn = ''; } else { show(k); if (k.querySelector(':scope > .kd')) k.style.gridColumn = '1/-1'; }
  });
  window.ADG_KPI = { show };
})();
