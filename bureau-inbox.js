/* ADG Bureau — onglet « Bureau » des managers (et des ambassadeurs qui ont reçu un message) :
   texte, images et vocaux (4 min max) avec le Bureau. Les preuves de paiement arrivent ici. */
(function () {
  var st = { list: [], cur: null, thread: [], req: [] }, ROLE = { ceo: 'CEO', assistant: 'Assistant de direction', dept_head: 'Responsable', dept_member: 'Membre' };
  var $b = function () { return document.getElementById('bi'); };
  var T = function (d) { return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  var rec = null;
  function loadList() { return sb.rpc('bureau_inbox_contacts').then(function (r) { st.list = r.data || []; }); }
  function loadReq() { return sb.rpc('my_bureau_requests').then(function (r) { st.req = r.data || []; }); }
  function loadThread() { if (!st.cur) return Promise.resolve(); return sb.rpc('bureau_inbox_thread', { p_member: st.cur }).then(function (r) { st.thread = r.data || []; }); }
  function sign() { var els = document.querySelectorAll('#bi [data-p]'); els.forEach(function (el) { sb.storage.from('bureau').createSignedUrl(el.getAttribute('data-p'), 900).then(function (r) { if (r.data) el.src = r.data.signedUrl; }); }); }
  function draw() {
    var b = $b(); if (!b) return;
    var cur = st.list.find(function (x) { return x.member_id === st.cur; });
    var list = st.list.map(function (x) {
      return '<button class="s" style="display:block;width:100%;text-align:left;margin:4px 0;' + (x.member_id === st.cur ? 'border-color:var(--ac);' : '') + '" onclick="ADG_BI.open(\'' + x.member_id + '\')"><b>' + esc(x.full_name) + '</b> <small class="mu">' + esc(x.department_name || '') + ' · ' + esc(ROLE[x.bureau_role] || '') + '</small>' + (x.unread ? '<span class="bd">' + x.unread + '</span>' : '') + '</button>';
    }).join('') || '<p class="mu">Aucun contact du Bureau pour le moment.</p>';
    var thread = '';
    if (cur) {
      /* un ambassadeur lit les messages de la direction mais ne peut ni répondre ni appeler */
      var lock = typeof me !== 'undefined' && me && me.role === 'ambassador' && (cur.bureau_role === 'ceo' || cur.bureau_role === 'assistant');
      thread = '<h2 style="margin-top:14px">' + esc(cur.full_name) + '</h2><div style="max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:8px" id="biM">' + (st.thread.map(function (m) {
        var media = m.kind === 'image' && m.file_path ? '<br><img data-p="' + esc(m.file_path) + '" style="max-width:100%;border-radius:10px;margin-top:4px" alt="Image">' : (m.kind === 'audio' && m.file_path ? '<br><audio controls preload="none" data-p="' + esc(m.file_path) + '" style="max-width:100%"></audio> <small class="mu">' + (m.duration_sec || 0) + ' s</small>' : '');
        return '<div style="max-width:88%;padding:8px 10px;border-radius:12px;border:1px solid var(--bd);background:' + (m.from_bureau ? 'var(--bg)' : 'rgba(163,230,53,.18)') + ';align-self:' + (m.from_bureau ? 'flex-start' : 'flex-end') + '"><small class="mu">' + (m.from_bureau ? esc(cur.full_name) : 'Vous') + ' · ' + T(m.created_at) + '</small><br><span style="white-space:pre-line">' + esc(m.body) + '</span>' + media + '</div>';
      }).join('') || '<p class="mu">Aucun message. Écrivez le premier.</p>') + '</div>' + (lock ? '<p class="mu"><small>La direction peut vous écrire. Vous ne pouvez pas répondre à cette conversation.</small></p>' : '<textarea id="biT" rows="2" placeholder="Écrire un message…" style="margin-top:8px"></textarea><div class="acts"><button class="p" style="width:auto" onclick="ADG_BI.send()">Envoyer</button><button class="s" onclick="document.getElementById(\'biF\').click()">📷 Image</button><button class="s" id="biR" onclick="ADG_BI.rec()">🎤 Vocal</button><button class="s" onclick="ADG_BI.call()">📞 Appeler</button><input id="biF" type="file" accept="image/*" style="display:none" onchange="ADG_BI.img(this)"></div>');
    }
    var rq = st.req.length ? '<h2>📋 Demandes du département Commercial</h2><p class="mu" style="margin:0 0 6px"><small>Le département Commercial vous demande des comptes. Répondez-lui ci-dessous ; il clôture la demande lorsqu\u2019il a sa réponse.</small></p>' + st.req.map(function (r) {
      return '<div style="border:1px solid var(--bd);border-radius:10px;padding:8px 10px;margin:6px 0"><span class="tag ' + (r.status === 'open' ? 't-pending' : 't-validated') + '">' + (r.status === 'open' ? 'Ouverte' : 'Clôturée') + '</span> <small class="mu">' + esc(r.from_name || 'Commercial') + ' · ' + T(r.created_at) + '</small><br><span style="white-space:pre-line">' + esc(r.message) + '</span></div>';
    }).join('') + '<hr style="border:0;border-top:1px solid var(--bd);margin:12px 0">' : '';
    b.innerHTML = rq + '<h2>📨 Messages du Bureau</h2><p class="mu" style="margin:0 0 6px"><small>Vous pouvez écrire au département Commercial et répondre à toute personne du Bureau qui vous a écrit. Textes, images et vocaux (4 minutes maximum).</small></p>' + list + thread;
    var m = document.getElementById('biM'); if (m) m.scrollTop = m.scrollHeight;
    sign();
  }
  function refresh() { return Promise.all([loadList(), loadReq()]).then(loadThread).then(draw); }
  function upload(file, tag) {
    var ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
    var path = me.id + '/' + tag + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    return sb.storage.from('bureau').upload(path, file, { contentType: file.type || 'application/octet-stream' }).then(function (r) { if (r.error) throw new Error('Envoi du fichier impossible (10 Mo maximum).'); return path; });
  }
  function fail(e) { alert((e && e.message) || 'Erreur'); }
  window.ADG_BI = {
    has: false,
    call: function () { var c = st.list.find(function (x) { return x.member_id === st.cur; }); if (window.ADG_CALL && st.cur) ADG_CALL.call({ member: st.cur, label: c ? c.full_name : '' }); },
    html: function () { setTimeout(function () { refresh().catch(function () { var b = $b(); if (b) b.innerHTML = '<p class="mu">Messagerie du Bureau indisponible pour le moment.</p>'; }); }, 0); return '<div class="card" id="bi"><p class="mu">Chargement…</p></div>'; },
    open: function (id) { st.cur = id; loadThread().then(loadList).then(draw); },
    send: function () {
      var t = document.getElementById('biT'), v = t && t.value.trim(); if (!v) return;
      sb.rpc('bureau_inbox_send', { p_member: st.cur, p_body: v }).then(function (r) { if (r.error) return alert(r.error.message); return refresh(); });
    },
    img: function (inp) {
      var f = inp.files[0]; if (!f) return;
      upload(f, 'img').then(function (p) { return sb.rpc('bureau_inbox_send_media', { p_member: st.cur, p_kind: 'image', p_path: p, p_dur: null }); }).then(function (r) { if (r.error) throw r.error; return refresh(); }).catch(fail);
    },
    rec: function () {
      var btn = document.getElementById('biR');
      if (rec) { rec.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) return alert('L\u2019enregistrement audio n\u2019est pas disponible sur ce navigateur.');
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        var types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'], mime = types.find(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); }) || '';
        var mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 }), chunks = [], t0 = Date.now(), target = st.cur;
        var tm = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000); if (btn) btn.textContent = '⏹ ' + s + ' s'; if (s >= 240) mr.stop(); }, 500);
        mr.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        mr.onstop = function () {
          clearInterval(tm); stream.getTracks().forEach(function (t) { t.stop(); }); rec = null;
          var dur = Math.min(240, Math.max(1, Math.round((Date.now() - t0) / 1000))), bt = (mr.mimeType || 'audio/webm').split(';')[0], ext = bt.indexOf('mp4') >= 0 ? 'm4a' : bt.indexOf('ogg') >= 0 ? 'ogg' : 'webm';
          upload(new File([new Blob(chunks, { type: bt })], 'v.' + ext, { type: bt }), 'audio').then(function (p) { return sb.rpc('bureau_inbox_send_media', { p_member: target, p_kind: 'audio', p_path: p, p_dur: dur }); }).then(function (r) { if (r.error) throw r.error; return refresh(); }).catch(fail);
        };
        rec = mr; mr.start(); if (btn) btn.textContent = '⏹ 0 s';
      }).catch(function () { alert('Micro refusé ou indisponible.'); });
    }
  };
  setInterval(function () { if (!$b() || document.hidden || (typeof typing === 'function' && typing())) return; refresh().catch(function () {}); }, 25000);
  /* Les ambassadeurs voient l'onglet Bureau seulement quand le Bureau leur a écrit (ex. preuve de paiement). */
  setInterval(function () {
    if (typeof me === 'undefined' || !me || me.role !== 'ambassador' || document.hidden) return;
    loadList().then(function () {
      var h = st.list.some(function (x) { return x.last_at; });
      if (h !== window.ADG_BI.has) { window.ADG_BI.has = h; if (!$b() && !(typeof typing === 'function' && typing()) && typeof renderAmb === 'function') renderAmb(); }
    }).catch(function () {});
  }, 60000);
})();
/* Managers : messages échangés avec le DRH (migration 019), affichés au-dessus des messages du Bureau. */
(function () {
  var box = null, at = 0, ok = false;
  function h(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function load() {
    at = Date.now();
    return sb.rpc('drh_my_thread').then(function (r) {
      ok = !r.error && !!r.data && r.data.length > 0;
      if (!ok) return;
      if (!box) {
        box = document.createElement('div'); box.className = 'card';
        box.innerHTML = '<h2>💼 Messages du DRH</h2><div style="max-height:40vh;overflow:auto;display:flex;flex-direction:column;gap:8px"></div><textarea rows="2" placeholder="Répondre au DRH…" style="margin-top:8px"></textarea><button class="p">Envoyer</button>';
        box.querySelector('button').onclick = function () {
          var t = box.querySelector('textarea'), v = t.value.trim(); if (!v) return;
          sb.rpc('drh_reply', { p_body: v }).then(function (x) { if (x.error) return alert(x.error.message); t.value = ''; load(); });
        };
      }
      var l = box.children[1];
      l.innerHTML = r.data.map(function (m) { return '<div style="max-width:88%;padding:8px 10px;border-radius:12px;border:1px solid var(--bd);align-self:' + (m.from_drh ? 'flex-start' : 'flex-end') + '"><small class="mu">' + h(m.from_drh ? m.sender_name : 'Vous') + ' · ' + new Date(m.created_at).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</small><br><span style="white-space:pre-line">' + h(m.body) + '</span></div>'; }).join('');
      l.scrollTop = l.scrollHeight;
    });
  }
  setInterval(function () {
    var bi = document.getElementById('bi');
    if (!bi || document.hidden || typeof me === 'undefined' || !me || me.role !== 'manager') return;
    if (Date.now() - at > 20000) load().catch(function () {});
    if (box && ok && box.nextSibling !== bi) bi.parentNode.insertBefore(box, bi);
  }, 1000);
})();
