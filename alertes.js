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
  /* Alerte repliée : la pastille rouge reste tant qu'on ne l'a pas ouverte ; elle sonne une fois par jour. */
  const lire = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const garder = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignoré */ } };
  const cle = () => new Date().toDateString() + '|' + (C.l || []).join('|');
  const vue = () => C.vue === cle() || lire('adg-alerte-vue') === cle();
  function inner() {
    if (!C.l || !C.l.length) return '';
    return `<details id='aljd' ${C.open ? 'open' : ''} style='border:2px solid var(--wa);border-radius:14px;padding:12px 14px;margin-bottom:22px;background:var(--card)'><summary style='cursor:pointer;display:flex;align-items:center;gap:8px;list-style:none'><b>🚨 Alerte du jour</b>${vue() ? '' : `<span id='aljn' style='background:var(--ko);color:#fff;border-radius:20px;padding:0 7px;font-size:12px'>${C.l.length}</span>`}<span style='margin-left:auto'>▾</span></summary><ul style='margin:8px 0 0;padding-left:18px'>${C.l.map(x => `<li style='margin:4px 0'>${h(x)}</li>`).join('')}</ul></details>`;
  }
  function sonner() {
    const jour = new Date().toDateString();
    if (!C.l || !C.l.length || C.attente || vue() || lire('adg-alerte-sonnee') === jour) return;
    const go = () => { C.attente = false; if (vue() || !window.ADG_PUSH) return; garder('adg-alerte-sonnee', jour); ADG_PUSH.tone(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); };
    /* Le navigateur n'autorise le son qu'après un premier toucher. */
    if (navigator.userActivation && navigator.userActivation.hasBeenActive) go();
    else { C.attente = true; document.addEventListener('click', go, { once: true, capture: true }); }
  }
  async function marquerLue() {
    try {
      const s = await sb.auth.getSession(), u = s.data.session && s.data.session.user;
      if (u) await sb.from('notifications').update({ read: true }).eq('ambassador_id', u.id).eq('read', false).like('message', '🚨%');
    } catch (e) { /* facultatif */ }
  }
  document.addEventListener('toggle', e => {
    if (!e.target || e.target.id !== 'aljd') return;
    C.open = e.target.open;
    if (!C.open || vue()) return;
    C.vue = cle(); garder('adg-alerte-vue', C.vue);
    const n = document.getElementById('aljn'); if (n) n.remove();
    marquerLue();
  }, true);
  const html = () => `<div class='sec' id='alj' style='grid-column:1/-1;text-transform:none;letter-spacing:normal;font-weight:400;font-size:14px;color:var(--tx)'>${inner()}</div>`;
  const refresh = () => load().then(() => { const el = document.getElementById('alj'); if (el) el.innerHTML = inner(); sonner(); });

  window.ADG_ALERT = { async bureauHtml() { if (!C.l || Date.now() - C.at > 60000) await load(); sonner(); return html(); } };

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
