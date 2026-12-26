/* ADG — « Alerte du jour » de la direction : accueil de l'administration et accueil Bureau du président.
   La même alerte part chaque matin à 7 h en notification. */
(function () {
  'use strict';
  const C = { l: null, at: 0, busy: null };
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function load() {
    if (C.busy) return C.busy;
    C.busy = (async () => {
      try { const r = await sb.rpc('direction_alert_items'); if (!r.error && Array.isArray(r.data)) C.l = r.data; } catch (e) { /* affichage facultatif */ }
      C.at = Date.now(); C.busy = null;
    })();
    return C.busy;
  }
  /* Alerte repliée : la pastille rouge reste tant qu'on ne l'a pas ouverte ; elle sonne une fois par jour. */
  const lire = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const garder = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignoré */ } };
  const cle = () => new Date().toDateString() + '|' + (C.l || []).map(x => x.k + x.id + x.g).join('|');
  const vue = () => C.vue === cle() || lire('adg-alerte-vue') === cle();
  function inner() {
    if (!C.l || !C.l.length) return '';
    return `<details id='aljd' ${C.open ? 'open' : ''} style='border:2px solid var(--wa);border-radius:14px;padding:12px 14px;margin-bottom:22px;background:var(--card)'><summary style='cursor:pointer;display:flex;align-items:center;gap:8px;list-style:none'><b>🚨 Alerte du jour</b>${vue() ? '' : `<span id='aljn' style='background:var(--ko);color:#fff;border-radius:20px;padding:0 7px;font-size:12px'>${C.l.length}</span>`}<span style='margin-left:auto'>▾</span></summary>${C.l.map((x, i) => `${i && C.l[i - 1].g === x.g ? '' : `<div style='margin:12px 0 2px;font-size:12px;color:var(--mu);font-weight:700'>${h(x.g)} (${C.l.filter(y => y.g === x.g).length})</div>`}<button type='button' data-al='${i}' style='display:flex;width:100%;justify-content:space-between;gap:8px;text-align:left;background:none;border:0;border-bottom:1px solid var(--bd);padding:10px 0;color:var(--tx);font:inherit;cursor:pointer'><span>${h(x.n)}</span><span style='color:var(--mu)'>›</span></button>`).join('')}</details>`;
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
  /* Chaque ligne ouvre la fiche de la personne concernée. */
  const fermer = () => { const m = document.getElementById('aljf'); if (m) m.remove(); };
  const onglet = k => k === 'sale' ? 'sales' : k === 'zone' ? 'univ' : 'ambs';
  function fiche(x) {
    fermer();
    const num = String(x.tel || '').replace(/\D/g, ''), b = 'display:block;width:100%;box-sizing:border-box;text-align:center;margin-top:8px;padding:11px;border-radius:10px;border:1px solid var(--bd);background:none;color:var(--tx);font:inherit;text-decoration:none;cursor:pointer';
    const m = document.createElement('div'); m.id = 'aljf';
    m.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(7,20,42,.65);display:flex;align-items:flex-end;justify-content:center';
    m.innerHTML = `<div style='background:var(--card);color:var(--tx);width:100%;max-width:520px;max-height:88vh;overflow:auto;border-radius:16px 16px 0 0;padding:18px'><small style='color:var(--mu)'>${h(x.g)}</small><h2 style='margin:4px 0'>${h(x.n)}</h2><p style='margin:0 0 6px;color:var(--mu)'>${h(x.d)}</p>${x.tel ? `<p style='margin:4px 0'>📞 ${h(x.tel)}</p>` : ''}${x.mail ? `<p style='margin:4px 0;overflow-wrap:anywhere'>✉️ ${h(x.mail)}</p>` : ''}${num ? `<a style='${b}' href='https://wa.me/${num}' target='_blank'>💬 Écrire sur WhatsApp</a><a style='${b}' href='tel:${h(x.tel)}'>📞 Appeler</a>` : ''}${x.k === 'com' ? '' : `<button type='button' data-voir style='${b}'>➡️ Voir dans l’administration</button>`}<button type='button' data-fermer style='${b}'>Fermer</button></div>`;
    m.addEventListener('click', e => {
      if (e.target === m || e.target.closest('[data-fermer]')) return fermer();
      if (!e.target.closest('[data-voir]')) return;
      fermer();
      garder('adg-focus', JSON.stringify({ k: x.k, n: x.n, at: Date.now() }));
      if (window.BU === undefined) { tab = onglet(x.k); if (x.k === 'sale') { F.amb = ''; F.status = ''; } renderAdmin(); }
      else { garder('adg-open-tab', onglet(x.k)); location.href = '../'; }
    });
    document.body.appendChild(m);
  }
  document.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-al]');
    if (b && C.l && C.l[+b.dataset.al]) fiche(C.l[+b.dataset.al]);
  });
  /* Fait défiler jusqu'à la ligne de la personne et la met en évidence. */
  function viser() {
    let f; try { f = JSON.parse(lire('adg-focus') || 'null'); } catch (e) { f = null; }
    if (!f) return;
    if (Date.now() - f.at > 20000) { garder('adg-focus', ''); if (typeof toast === 'function') toast(f.n + ' n’apparaît pas dans cet écran.'); return; }
    if (tab !== onglet(f.k)) return;
    const el = [...document.querySelectorAll('#app .row, #app tr, #app .card[data-q]')].find(r => { const t = r.querySelector('b, h2, td'); return t && t.textContent.includes(f.n); });
    if (!el || !el.offsetParent) return;
    garder('adg-focus', '');
    el.style.outline = '3px solid var(--wa)'; el.style.borderRadius = '8px';
    el.scrollIntoView({ block: 'center' });
    setTimeout(() => { el.style.outline = ''; }, 6000);
  }

  const html = () => `<div class='sec' id='alj' style='grid-column:1/-1;text-transform:none;letter-spacing:normal;font-weight:400;font-size:14px;color:var(--tx)'>${inner()}</div>`;
  const refresh = () => load().then(() => { const el = document.getElementById('alj'); if (el) el.innerHTML = inner(); sonner(); });

  window.ADG_ALERT = { async bureauHtml() { if (!C.l || Date.now() - C.at > 60000) await load(); sonner(); return html(); } };

  /* Application principale : la carte est posée en haut de l'accueil de la direction dès qu'il est affiché. */
  function ensure() {
    if (window.BU !== undefined || typeof me === 'undefined' || !me || me.role !== 'admin') return;
    viser();
    if (tab !== 'home') return;
    const main = document.querySelector('#app main') || document.getElementById('app');
    if (!main || document.getElementById('alj') || !main.querySelector('.kpi')) return;
    main.insertAdjacentHTML('afterbegin', html());
    if (!C.l || Date.now() - C.at > 60000) refresh();
  }
  if (window.BU === undefined) setInterval(ensure, 800);
})();
