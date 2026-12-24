/* ADG — Pause des comptes : la direction ADG bloque d'un coup les managers et ambassadeurs, avec une date de
   réouverture automatique. Le blocage est fait par le serveur ; ce fichier affiche l'écran de pause et le réglage. */
(function () {
  'use strict';
  const KEY = 'adg-pause';
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = iso => new Date(iso).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' });
  // Kinshasa est à UTC+1 toute l'année
  const toLocal = iso => iso ? new Date(Date.parse(iso) + 3600000).toISOString().slice(0, 16) : '';
  const fromLocal = v => v ? new Date(v + ':00+01:00').toISOString() : null;
  const remember = s => { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };
  const recall = uid => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.uid === uid && (!s.reopen_at || Date.parse(s.reopen_at) > Date.now()) ? s : null; } catch (e) { return null; } };

  /* ---------- Écran de pause (managers et ambassadeurs) ---------- */
  let timer = null, shownFor = null;
  async function check(uid) {
    try {
      const r = await sb.rpc('adg_pause_state');
      if (r.error || !r.data) return recall(uid);
      const s = r.data.blocked ? { uid, reopen_at: r.data.reopen_at, message: r.data.message } : null;
      remember(s);
      return s;
    } catch (e) { return recall(uid); }
  }
  function show(s) {
    let w = document.getElementById('adgPause');
    if (!w) {
      w = document.createElement('div');
      w.id = 'adgPause';
      w.style.cssText = 'position:fixed;inset:0;z-index:90000;background:var(--bg,#f6f5f1);color:var(--tx,#0b1f3c);overflow:auto;display:flex;align-items:center;justify-content:center;padding:18px';
      document.body.appendChild(w);
    }
    const sig = JSON.stringify([s.reopen_at, s.message]);
    if (w.dataset.sig === sig) return;
    w.dataset.sig = sig;
    w.innerHTML = `<div class="card" style="max-width:440px;width:100%;text-align:center"><div style="font-size:52px">⏸️</div><h2>Votre compte est en pause</h2>
      <p>La direction ADG a temporairement suspendu l’accès des managers et des ambassadeurs.</p>
      ${s.message ? `<p style="white-space:pre-line;overflow-wrap:anywhere"><b>${h(s.message)}</b></p>` : ''}
      <p>${s.reopen_at ? 'Réouverture automatique :<br><b>' + h(when(s.reopen_at)) + '</b>' : 'La date de réouverture vous sera annoncée.'}</p>
      <p class="mu">Activez les notifications pour être prévenu dès que votre compte rouvre.</p>
      <button type="button" class="p" data-pz="push">🔔 Activer les notifications</button>
      <button type="button" class="s" data-pz="again">Vérifier maintenant</button>
      <button type="button" class="s" data-pz="out">Déconnexion</button></div>`;
  }
  function block(s, uid) {
    shownFor = uid;
    if (typeof pollT !== 'undefined') clearInterval(pollT);
    if (typeof chan !== 'undefined' && chan) { sb.removeChannel(chan); chan = null; }
    show(s);
    clearInterval(timer);
    timer = setInterval(recheck, 30000);
  }
  async function recheck() {
    if (!shownFor) return;
    const s = await check(shownFor);
    if (s) show(s); else location.reload();
  }
  async function gate(uid) {
    const s = await check(uid);
    if (s) { block(s, uid); return true; }
    return false;
  }
  async function watch() {
    if (shownFor || document.hidden || typeof me === 'undefined' || !me || (me.role !== 'manager' && me.role !== 'ambassador')) return;
    const uid = me.id, s = await check(uid);
    if (s) block(s, uid);
  }
  setInterval(watch, 45000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (shownFor) recheck(); else watch(); } });

  /* ---------- Réglage (direction ADG) ---------- */
  const A = { s: null, at: 0, busy: false, err: '' };
  const REMIND = [[0, 'Aucun rappel'], [60, '1 heure avant'], [1440, '1 jour avant'], [2880, '2 jours avant']];
  const redraw = () => { const el = document.getElementById('pzAd'); if (el) el.outerHTML = adminHtml(); };
  async function load() {
    if (A.busy) return;
    A.busy = true;
    try { const r = await sb.rpc('adg_pause_state'); A.err = r.error ? 'Chargement impossible.' : ''; if (!r.error) A.s = r.data; }
    catch (e) { A.err = 'Chargement impossible.'; }
    A.busy = false; A.at = Date.now(); redraw();
  }
  function adminHtml() {
    if (Date.now() - A.at > 30000) setTimeout(load, 0);
    const s = A.s;
    if (!s) return `<div id="pzAd"><div class="card"><p class="mu">${h(A.err || 'Chargement…')}</p></div></div>`;
    const on = s.paused;
    return `<div id="pzAd"><div class="card"><h2>${on ? '⏸️ Accès en pause' : '✅ Accès ouverts'}</h2><p style="margin:0">${on
      ? 'Les managers et ambassadeurs sont bloqués. ' + (s.reopen_at ? 'Réouverture automatique : <b>' + h(when(s.reopen_at)) + '</b>.' : 'Aucune date de réouverture : vous rouvrez à la main.')
      : 'Les managers et ambassadeurs utilisent l’application normalement.'}</p>
      ${on ? '<button type="button" class="p" data-pz="open" style="margin-top:10px">▶️ Rouvrir maintenant</button>' : ''}</div>
      <div class="card"><h2>${on ? 'Modifier la pause' : 'Mettre en pause'}</h2>
      <span class="lb">Réouverture automatique le (heure de Kinshasa)</span><input type="datetime-local" id="pzAt" value="${toLocal(on ? s.reopen_at : null)}">
      <span class="lb">Message affiché sur leur écran (facultatif)</span><textarea id="pzMsg" rows="3" maxlength="500">${on ? h(s.message) : ''}</textarea>
      <span class="lb">Les prévenir avant la réouverture</span><select id="pzRem">${REMIND.map(([v, l]) => `<option value="${v}"${(on ? s.remind_minutes : 1440) === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <button type="button" class="${on ? 's' : 'p'}" data-pz="set">${on ? 'Enregistrer les changements' : '⏸️ Bloquer les managers et ambassadeurs'}</button></div>
      <div class="card"><h2>📣 Envoyer une annonce</h2><p class="mu" style="margin:0 0 6px">Notification à tous les managers et ambassadeurs, pour les avertir à l’avance.</p>
      <textarea id="pzAnn" rows="3" maxlength="500" placeholder="Ex. : L’application sera en pause à partir de vendredi soir."></textarea><button type="button" class="s" data-pz="ann">Envoyer l’annonce</button></div></div>`;
  }
  async function call(fn, args, ok, btn) {
    btn.disabled = true;
    const r = await sb.rpc(fn, args);
    btn.disabled = false;
    if (r.error) { alert(r.error.message); return; }
    toast(ok);
    A.at = 0; await load();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-pz]');
    if (!b) return;
    const act = b.dataset.pz, val = id => (document.getElementById(id) || {}).value || '';
    if (act === 'push') { if (window.ADG_PUSH) ADG_PUSH.open(); else alert('Notifications indisponibles sur cet appareil.'); }
    else if (act === 'again') recheck();
    else if (act === 'out') { remember(null); sb.auth.signOut().finally(() => location.reload()); }
    else if (act === 'open') { if (confirm('Rouvrir maintenant l’accès de tous les managers et ambassadeurs ? Ils seront prévenus.')) call('admin_pause_open', {}, 'Accès rouverts', b); }
    else if (act === 'ann') { const t = val('pzAnn').trim(); if (t.length < 3) return alert('Écrivez votre annonce.'); if (confirm('Envoyer cette annonce à tous les managers et ambassadeurs ?')) call('admin_pause_announce', { p_text: t }, 'Annonce envoyée', b); }
    else if (act === 'set') {
      const at = fromLocal(val('pzAt'));
      if (at && Date.parse(at) <= Date.now() + 60000) return alert('La date de réouverture doit être dans le futur.');
      const q = A.s && A.s.paused ? 'Enregistrer ces changements ?' : 'Bloquer maintenant tous les managers et ambassadeurs' + (at ? ' jusqu’au ' + when(at) : ' sans date de réouverture') + ' ?';
      if (confirm(q)) call('admin_pause_set', { p_reopen: at, p_message: val('pzMsg'), p_remind: +val('pzRem') }, 'Pause enregistrée', b);
    }
  });

  window.ADG_PAUSE = { gate, adminHtml };
})();
