/* ADG — « Alerte du jour » de la direction : accueil de l'administration et accueil Bureau du président.
   La même alerte part chaque matin à 7 h en notification. */
(function () {
  'use strict';
  const C = { l: null, at: 0, busy: null };
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function load() {
    if (C.busy) return C.busy;
    C.busy = (async () => {
      try { const r = await sb.rpc('direction_alert'); if (!r.error && Array.isArray(r.data)) C.l = r.data; } catch (e) { /* affichage facultatif */ }
      C.at = Date.now(); C.busy = null;
    })();
    return C.busy;
  }
  function inner() {
    if (!C.l || !C.l.length) return '';
    return `<div style='border:2px solid var(--wa);border-radius:14px;padding:12px 14px;margin-bottom:22px;background:var(--card)'><b>🚨 Alerte du jour</b><ul style='margin:8px 0 0;padding-left:18px'>${C.l.map(x => `<li style='margin:4px 0'>${h(x)}</li>`).join('')}</ul></div>`;
  }
  const html = () => `<div class='sec' id='alj' style='grid-column:1/-1;text-transform:none;letter-spacing:normal;font-weight:400;font-size:14px;color:var(--tx)'>${inner()}</div>`;
  const refresh = () => load().then(() => { const el = document.getElementById('alj'); if (el) el.innerHTML = inner(); });

  window.ADG_ALERT = { async bureauHtml() { if (!C.l || Date.now() - C.at > 60000) await load(); return html(); } };

  /* Application principale : la carte est posée en haut de l'accueil de la direction dès qu'il est affiché. */
  function ensure() {
    if (window.BU !== undefined || typeof me === 'undefined' || !me || me.role !== 'admin' || tab !== 'home') return;
    const main = document.querySelector('#app main') || document.getElementById('app');
    if (!main || document.getElementById('alj') || !main.querySelector('.kpi')) return;
    main.insertAdjacentHTML('afterbegin', html());
    if (!C.l || Date.now() - C.at > 60000) refresh();
  }
  if (window.BU === undefined) setInterval(ensure, 800);
})();
