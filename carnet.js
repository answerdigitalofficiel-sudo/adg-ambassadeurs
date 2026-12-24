/* ADG — Carnet de prospects de l'ambassadeur : contacts classés par jour de prospection, WhatsApp en un clic,
   appui long sur un nom pour sélectionner (une ou plusieurs personnes), puis Supprimer. */
(function () {
  'use strict';
  const C = { uid: null, rows: null, at: 0, busy: false, err: '', name: '', phone: '', sel: new Set() };
  const HOLD_MS = 500;

  const css = document.createElement('style');
  css.textContent = '.pr{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 8px;border-bottom:1px solid var(--bd);border-radius:10px;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    '.pr b{overflow-wrap:anywhere}.pr.sel{background:rgba(45,212,191,.22);box-shadow:inset 0 0 0 2px #2dd4bf}.pr.sel b:before{content:"✓ "}' +
    '.pr a{flex:none;background:#25d366;color:#04331a;font-weight:700;text-decoration:none;padding:8px 12px;border-radius:999px;font-size:13px;-webkit-touch-callout:none}' +
    '#prBar{position:fixed;left:12px;right:12px;bottom:12px;z-index:40;display:none;align-items:center;gap:8px;padding:10px 12px;background:var(--card);border:1px solid var(--bd);border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.25)}' +
    '#prBar.on{display:flex}#prBar span{flex:1;font-weight:700}#prBar button{margin:0}#prBar [data-pr=del]{background:#c0392b;color:#fff;border:0;border-radius:999px;padding:10px 16px;font-weight:700}' +
    '@media(min-width:1024px){#prBar{left:240px}}';
  document.head.appendChild(css);

  /* Numéro au format WhatsApp : 0812345678 ou 812345678 deviennent 243812345678 */
  function intl(v) {
    let d = String(v || '').replace(/\D/g, '');
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.length === 13 && d.indexOf('2430') === 0) d = '243' + d.slice(4);
    else if (d.length === 10 && d[0] === '0') d = '243' + d.slice(1);
    else if (d.length === 9 && d[0] !== '0') d = '243' + d;
    return d.length >= 10 && d.length <= 15 && d[0] !== '0' ? d : '';
  }
  const shown = p => p.length === 12 && p.indexOf('243') === 0 ? '0' + p.slice(3) : '+' + p;
  function dayLabel(d) {
    if (d === todayK()) return 'Aujourd’hui';
    if (d === new Date(Date.parse(todayK() + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10)) return 'Hier';
    const s = new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  const redraw = () => { if (me && me.role === 'ambassador' && tab === 'carnet') renderAmb(); };
  async function load() {
    if (C.busy) return;
    C.busy = true;
    const uid = me.id;
    const r = await sb.from('prospects').select('id,day,name,phone,created_at').order('day', { ascending: false }).order('created_at', { ascending: false }).limit(2000);
    C.busy = false; C.at = Date.now();
    if (uid !== C.uid) return;
    C.err = r.error ? 'Impossible de charger le carnet. Vérifiez votre connexion.' : '';
    if (!r.error) C.rows = r.data || [];
    redraw();
  }

  function html() {
    if (C.uid !== me.id) Object.assign(C, { uid: me.id, rows: null, at: 0, err: '', name: '', phone: '', sel: new Set() });
    if (Date.now() - C.at > 30000) setTimeout(load, 0);
    const rows = C.rows || [];
    const days = [];
    rows.forEach(p => { const g = days[days.length - 1]; if (g && g.day === p.day) g.list.push(p); else days.push({ day: p.day, list: [p] }); });
    const list = days.map(g => `<div class="card"><h2>${esc(dayLabel(g.day))} <small class="mu">(${g.list.length})</small></h2>${g.list.map(p =>
      `<div class="pr${C.sel.has(p.id) ? ' sel' : ''}" data-id="${esc(p.id)}"><div><b>${esc(p.name)}</b><br><small class="mu">${esc(shown(p.phone))}</small></div><a href="https://wa.me/${esc(p.phone)}" target="_blank" rel="noopener" draggable="false">WhatsApp</a></div>`).join('')}</div>`).join('');
    return `<div class="card"><h2>📒 Nouveau prospect</h2>
      <form id="prForm"><input id="prName" placeholder="Nom du prospect" maxlength="80" autocomplete="off" required value="${esc(C.name)}">
      <input id="prPhone" type="tel" inputmode="tel" placeholder="Numéro WhatsApp (ex. 0812345678)" autocomplete="off" required value="${esc(C.phone)}">
      <button class="p">Enregistrer</button></form></div>
      ${C.err ? `<p class="mu">${esc(C.err)}</p>` : ''}
      ${list || (C.rows ? '<p class="mu">Aucun prospect pour le moment. Enregistrez le premier ci-dessus.</p>' : C.err ? '' : '<p class="mu">Chargement…</p>')}
      ${rows.length ? '<p class="mu" style="margin:8px 0 70px">Appuyez longuement sur un nom pour le sélectionner et le supprimer.</p>' : ''}
      <div id="prBar" class="${C.sel.size ? 'on' : ''}"><span>${label()}</span><button type="button" class="s" data-pr="cancel">Annuler</button><button type="button" data-pr="del">Supprimer</button></div>`;
  }
  const label = () => C.sel.size + (C.sel.size > 1 ? ' sélectionnés' : ' sélectionné');

  function paint() {
    document.querySelectorAll('.pr').forEach(el => el.classList.toggle('sel', C.sel.has(el.dataset.id)));
    const bar = document.getElementById('prBar');
    if (bar) { bar.classList.toggle('on', C.sel.size > 0); bar.querySelector('span').textContent = label(); }
  }
  function toggle(id) { if (C.sel.has(id)) C.sel.delete(id); else C.sel.add(id); paint(); }

  async function add(form) {
    const name = C.name.trim().replace(/\s+/g, ' '), phone = intl(C.phone), btn = form.querySelector('button');
    if (!name) return alert('Écrivez le nom du prospect.');
    if (!phone) return alert('Numéro WhatsApp incomplet. Exemple : 0812345678 (ou avec l’indicatif : +243812345678).');
    btn.disabled = true;
    const r = await sb.from('prospects').insert({ name, phone });
    btn.disabled = false;
    if (r.error) {
      const same = (C.rows || []).find(p => p.phone === phone);
      return alert(r.error.code === '23505' ? 'Ce numéro est déjà dans votre carnet' + (same ? ' : ' + same.name + ' (' + dayLabel(same.day) + ')' : '') + '.' : 'Enregistrement impossible. Vérifiez votre connexion et réessayez.');
    }
    C.name = ''; C.phone = '';
    document.activeElement && document.activeElement.blur();
    toast('Prospect enregistré');
    await load();
  }

  async function remove() {
    const ids = [...C.sel];
    if (!ids.length || !confirm(ids.length > 1 ? 'Supprimer ces ' + ids.length + ' personnes du carnet ?' : 'Supprimer cette personne du carnet ?')) return;
    const r = await sb.from('prospects').delete().in('id', ids);
    if (r.error) return alert('Suppression impossible. Vérifiez votre connexion et réessayez.');
    C.rows = (C.rows || []).filter(p => !C.sel.has(p.id));
    C.sel.clear();
    toast(ids.length > 1 ? ids.length + ' personnes supprimées' : 'Personne supprimée');
    redraw();
  }

  /* Appui long (tactile ou souris) : sélectionne ; un défilement du doigt annule. */
  let timer = null, start = null, held = false;
  const stop = () => { clearTimeout(timer); timer = null; };
  document.addEventListener('pointerdown', e => {
    stop(); held = false;
    const row = e.target.closest && e.target.closest('.pr');
    if (!row || e.button > 0) return;
    start = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => { timer = null; held = true; toggle(row.dataset.id); if (navigator.vibrate) navigator.vibrate(30); }, HOLD_MS);
  });
  document.addEventListener('pointermove', e => { if (timer && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) stop(); });
  document.addEventListener('pointerup', stop);
  document.addEventListener('pointercancel', stop);
  document.addEventListener('scroll', stop, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.pr')) e.preventDefault(); });
  document.addEventListener('click', e => {
    if (!e.target.closest) return;
    const row = e.target.closest('.pr');
    if (row) {
      // le « clic » qui suit un appui long ne doit ni désélectionner ni ouvrir WhatsApp
      if (held) { held = false; e.preventDefault(); return; }
      if (C.sel.size) { e.preventDefault(); toggle(row.dataset.id); }
      return;
    }
    held = false;
    const b = e.target.closest('[data-pr]');
    if (b) { if (b.dataset.pr === 'del') remove(); else { C.sel.clear(); paint(); } return; }
    if (e.target.closest('[data-t], #mkBack')) C.sel.clear();
  }, true);
  document.addEventListener('input', e => { if (e.target.id === 'prName') C.name = e.target.value; else if (e.target.id === 'prPhone') C.phone = e.target.value; });
  document.addEventListener('submit', e => { if (e.target.id === 'prForm') { e.preventDefault(); add(e.target); } });

  window.ADG_CARNET = { html };
})();
