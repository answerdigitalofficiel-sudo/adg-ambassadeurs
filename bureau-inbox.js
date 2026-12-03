/* ADG Bureau — onglet « Bureau » du manager : écrire au département Commercial et répondre aux messages du Bureau. */
(function () {
  var st = { list: [], cur: null, thread: [] }, ROLE = { ceo: 'CEO', assistant: 'Assistant de direction', dept_head: 'Responsable', dept_member: 'Membre' };
  var $b = function () { return document.getElementById('bi'); };
  var T = function (d) { return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  function loadList() { return sb.rpc('bureau_inbox_contacts').then(function (r) { st.list = r.data || []; }); }
  function loadThread() { if (!st.cur) return Promise.resolve(); return sb.rpc('bureau_inbox_thread', { p_member: st.cur }).then(function (r) { st.thread = r.data || []; }); }
  function draw() {
    var b = $b(); if (!b) return;
    var cur = st.list.find(function (x) { return x.member_id === st.cur; });
    var list = st.list.map(function (x) {
      return '<button class="s" style="display:block;width:100%;text-align:left;margin:4px 0;' + (x.member_id === st.cur ? 'border-color:var(--ac);' : '') + '" onclick="ADG_BI.open(\'' + x.member_id + '\')"><b>' + esc(x.full_name) + '</b> <small class="mu">' + esc(x.department_name || '') + ' · ' + esc(ROLE[x.bureau_role] || '') + '</small>' + (x.unread ? '<span class="bd">' + x.unread + '</span>' : '') + '</button>';
    }).join('') || '<p class="mu">Aucun contact du Bureau pour le moment.</p>';
    var thread = '';
    if (cur) {
      thread = '<h2 style="margin-top:14px">' + esc(cur.full_name) + '</h2><div style="max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:8px" id="biM">' + (st.thread.map(function (m) {
        return '<div style="max-width:88%;padding:8px 10px;border-radius:12px;border:1px solid var(--bd);background:' + (m.from_bureau ? 'var(--bg)' : 'rgba(163,230,53,.18)') + ';align-self:' + (m.from_bureau ? 'flex-start' : 'flex-end') + '"><small class="mu">' + (m.from_bureau ? esc(cur.full_name) : 'Vous') + ' · ' + T(m.created_at) + '</small><br><span style="white-space:pre-line">' + esc(m.body) + '</span></div>';
      }).join('') || '<p class="mu">Aucun message. Écrivez le premier.</p>') + '</div><textarea id="biT" rows="2" placeholder="Écrire un message…" style="margin-top:8px"></textarea><button class="p" onclick="ADG_BI.send()">Envoyer</button>';
    }
    b.innerHTML = '<h2>📨 Messages du Bureau</h2><p class="mu" style="margin:0 0 6px"><small>Vous pouvez écrire au département Commercial et répondre à toute personne du Bureau qui vous a écrit.</small></p>' + list + thread;
    var m = document.getElementById('biM'); if (m) m.scrollTop = m.scrollHeight;
  }
  window.ADG_BI = {
    html: function () { setTimeout(function () { loadList().then(loadThread).then(draw).catch(function () { var b = $b(); if (b) b.innerHTML = '<p class="mu">Messagerie du Bureau indisponible pour le moment.</p>'; }); }, 0); return '<div class="card" id="bi"><p class="mu">Chargement…</p></div>'; },
    open: function (id) { st.cur = id; loadThread().then(loadList).then(draw); },
    send: function () {
      var t = document.getElementById('biT'), v = t && t.value.trim(); if (!v) return;
      sb.rpc('bureau_inbox_send', { p_member: st.cur, p_body: v }).then(function (r) { if (r.error) return alert(r.error.message); return loadThread().then(loadList).then(draw); });
    }
  };
  setInterval(function () { if (!$b() || document.hidden || (typeof typing === 'function' && typing())) return; loadList().then(loadThread).then(draw).catch(function () {}); }, 25000);
})();
