/* ADG — Bureau, responsable Administratif & Financier : target de chaque ambassadeur et manager, en % et en argent.
   Actualisation automatique toutes les 20 secondes tant que l'écran est ouvert. */
(function () {
  'use strict';
  const C = { x: null, at: 0, busy: null, err: false };
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => Math.round(+n || 0).toLocaleString('fr-FR');
  const fc = n => num(n) + ' FC';
  const pt = n => (+n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %';
  const fr = s => new Date(s + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });

  async function load() {
    if (C.busy) return C.busy;
    C.busy = (async () => {
      try { const r = await sb.rpc('finance_targets'); if (r.error || !r.data) C.err = true; else { C.x = r.data; C.err = false; } }
      catch (e) { C.err = true; }
      C.at = Date.now(); C.busy = null;
    })();
    return C.busy;
  }
  function card(p) {
    const bonus = (+p.pdt || 0) + (+p.prc || 0), sales = [+p.sales_fc ? fc(p.sales_fc) : '', +p.sales_usd ? num(p.sales_usd) + ' $' : ''].filter(Boolean).join(' + ') || '0 FC';
    return `<div class='card'><div style='display:flex;justify-content:space-between;gap:8px;align-items:baseline'><b>${h(p.name)}</b><small class='mu'>${p.role === 'manager' ? 'Manager · ' + p.team + ' amb.' : 'Ambassadeur'}</small></div>
      <div style='display:flex;justify-content:space-between;align-items:baseline;margin-top:6px'><span style='font-size:24px;font-weight:800'>${pt(p.pct)}</span><span style='font-size:20px;font-weight:800'>${fc(p.earned)}</span></div>
      <div style='background:var(--bd);border-radius:8px;height:8px;margin:6px 0'><div style='width:${Math.min(100, +p.pct || 0)}%;height:8px;border-radius:8px;background:${p.pct >= 100 ? 'var(--ok)' : 'var(--ac)'}'></div></div>
      <small class='mu'>${num(p.reached)} / ${num(p.target)} vente(s) · sur un salaire de ${fc(p.base)}<br>Argent des ventes : ${sales}${bonus ? ' · Primes : ' + fc(bonus) : ''}${p.paid ? ' · ✅ Payé' : ''}</small></div>`;
  }
  function html() {
    if (!C.x) return `<div id='salv'><div class='card'><p class='mu'>${C.err ? 'Affichage indisponible pour le moment.' : 'Chargement…'}</p></div></div>`;
    const x = C.x, L = x.people || [], amb = L.filter(p => p.role === 'ambassador'), mgr = L.filter(p => p.role === 'manager');
    const total = L.reduce((a, p) => a + (+p.earned || 0), 0), est = L.some(p => p.estimate);
    const block = (title, list) => `<p style='margin:14px 0 6px'><b>${title} (${list.length})</b></p>${list.map(card).join('') || "<p class='mu'>Personne pour le moment.</p>"}`;
    return `<div id='salv'><p class='hello'>Targets et salaires</p>
      <div class='card'><small class='mu'>Cycle du ${fr(x.start)} au ${fr(x.end)} · paie le ${fr(x.payday)}</small><div style='font-size:28px;font-weight:800;margin-top:4px'>${fc(total)}</div><small class='mu'>${est ? 'Total estimé' : 'Total des salaires acquis à cette heure'} · actualisé à ${new Date(C.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Kinshasa' })}${C.err ? ' · connexion interrompue' : ''}</small>
      ${est ? `<p style='margin:8px 0 0;padding:8px;border:1px solid var(--wa);border-radius:8px'><small>⏳ <b>Estimation</b> : le comptage de la rémunération n’est pas lancé. Ces montants ne sont pas encore dus.</small></p>` : ''}</div>
      ${block('🧑‍💼 Managers', mgr)}${block('🎓 Ambassadeurs', amb)}</div>`;
  }
  setInterval(async () => {
    if (document.hidden || !document.getElementById('salv')) return;
    await load(); const el = document.getElementById('salv'); if (el) el.outerHTML = html();
  }, 20000);
  window.ADG_SALV = { async bureauHtml() { if (!C.x || Date.now() - C.at > 15000) await load(); return html(); } };
})();
