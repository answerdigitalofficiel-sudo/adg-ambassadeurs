/* reunion.js — ADG : salle de réunion (appel audio de groupe), enregistrement côté administration,
   transcription par téléphone et procès-verbal. Seule la direction ADG lance une réunion ; les archives (PV) sont lisibles par tous.
   Appel : WebRTC via PeerJS (gratuit). Chargé en dernier dans index.html. */
(function () {
  'use strict';
  if (window.__rm) return; window.__rm = 1;
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }];
  var S = { open: false, cur: null, peer: null, calls: {}, streams: {}, local: null, rec: {}, recog: null, poll: null, recordOn: false, muted: false, present: [], liveCount: 0, closing: false, srOk: true };
  var isAdmin = function () { try { return me && me.role === 'admin'; } catch (e) { return false; } };
  var allowed = function () { try { return !!(me && me.active && (me.role === 'admin' || me.role === 'manager' || (me.role === 'ambassador' && me.stage === 'active'))); } catch (e) { return false; } };
  var pidOf = function (mid, uid) { return 'adg' + String(mid).replace(/-/g, '') + String(uid).replace(/-/g, ''); };
  var rl = function (r) { return r === 'admin' ? 'La direction ADG' : r === 'manager' ? 'Manager' : 'Ambassadeur'; };
  var say = function (m) { try { toast(m); } catch (e) { alert(m); } };

  /* ---------- bouton flottant ---------- */
  var st = document.createElement('style');
  st.textContent = '#rmFab{position:fixed;right:14px;bottom:136px;z-index:20;border-radius:999px;border:1px solid var(--bd);background:var(--card);color:var(--tx);padding:11px 14px;font-size:15px;box-shadow:0 6px 18px rgba(0,0,0,.35);display:none}' +
    '#rmFab.live{border-color:#e74c3c}#rmFab b{color:#e74c3c}' +
    '#rmBox pre{white-space:pre-wrap;word-break:break-word;font-family:inherit;font-size:13px;line-height:1.5;background:var(--bg);border:1px solid var(--bd);border-radius:10px;padding:10px;max-height:55vh;overflow:auto}' +
    '#rmBox .rec{color:#e74c3c;font-weight:700}#rmBox .chkrow{display:flex;gap:8px;align-items:center;padding:5px 0;font-size:14px}#rmBox .chkrow input{width:auto;margin:0}';
  document.head.appendChild(st);
  var fab = document.createElement('button'); fab.id = 'rmFab'; fab.onclick = function () { S.open = true; render(); };
  document.body.appendChild(fab);
  var audios = document.createElement('div'); audios.style.display = 'none'; document.body.appendChild(audios);

  function setFab() {
    if (!allowed()) { fab.style.display = 'none'; return; }
    fab.style.display = 'block';
    fab.className = (S.cur || S.liveCount) ? 'live' : '';
    fab.innerHTML = S.cur ? '<b>●</b> En réunion' : S.liveCount ? '<b>●</b> Réunion en cours' : '🎥 Salle de réunion';
  }
  async function checkLive() {
    if (!allowed()) return;
    try {
      var r = await sb.from('meetings').select('id').eq('status', 'live');
      S.liveCount = (r.data || []).length;
    } catch (e) { }
    setFab();
    if (S.open && !S.cur) render();
  }
  setInterval(function () { setFab(); }, 4000);
  setInterval(checkLive, 15000);
  setTimeout(checkLive, 2500);

  /* ---------- fenêtre ---------- */
  function box() {
    var m = document.getElementById('rmBox');
    if (!S.open) { if (m) m.remove(); return null; }
    if (!m) { m = document.createElement('div'); m.className = 'modal'; m.id = 'rmBox'; m.style.zIndex = 60; m.innerHTML = '<div></div>'; document.body.appendChild(m); }
    return m.firstChild;
  }
  window.rmClose = function () { S.open = false; box(); setFab(); };
  async function render() {
    var b = box(); if (!b) return;
    if (S.cur) return renderRoom(b);
    b.innerHTML = '<h2>🎥 Salle de réunion</h2><p class="mu">Chargement…</p>';
    var lv = await sb.from('meetings').select('id,title,agenda,created_at,record_on').eq('status', 'live').order('created_at', { ascending: false });
    var ar = await sb.from('meetings').select('id,title,created_at,ended_at').eq('status', 'ended').order('created_at', { ascending: false }).limit(30);
    S.liveCount = (lv.data || []).length; setFab();
    var h = '<h2>🎥 Salle de réunion</h2><p class="mu" style="font-size:13px">Réunions fermées : seule la direction ADG en lance une et choisit les participants. Les archives (procès-verbaux) sont consultables par tous.</p>';
    if (isAdmin()) h += '<button class="p" onclick="rmLaunchForm()">➕ Lancer une réunion</button>';
    h += '<div class="sec">En cours</div>';
    h += (lv.data || []).map(function (m) {
      return '<div class="row"><div><b>' + E(m.title) + '</b><br><small>' + new Date(m.created_at).toLocaleString('fr-FR') + (m.record_on ? ' · 🔴 enregistrée' : '') + '</small></div><div class="acts"><button class="ok" onclick="rmJoin(\'' + m.id + '\')">Rejoindre</button>' +
        (isAdmin() ? '<button class="ko" onclick="rmEndOnly(\'' + m.id + '\')">Terminer</button>' : '') + '</div></div>';
    }).join('') || '<p class="mu">Aucune réunion en cours.</p>';
    h += '<div class="sec">Archives</div>';
    h += (ar.data || []).map(function (m) {
      return '<div class="row"><div><b>' + E(m.title) + '</b><br><small>' + new Date(m.created_at).toLocaleString('fr-FR') + '</small></div><div class="acts"><button class="s" onclick="rmPv(\'' + m.id + '\')">📄 PV</button></div></div>';
    }).join('') || '<p class="mu">Aucune archive pour le moment.</p>';
    h += '<button class="s" style="width:100%;margin-top:10px" onclick="rmClose()">Fermer</button>';
    b.innerHTML = h;
  }

  /* ---------- lancement (administration) ---------- */
  window.rmLaunchForm = async function () {
    if (!isAdmin()) return;
    var b = box(); b.innerHTML = '<h2>Lancer une réunion</h2><p class="mu">Chargement des personnes…</p>';
    var p = await sb.from('profiles').select('id,full_name,role,stage,active,university_id').in('role', ['manager', 'ambassador']).eq('active', true).order('full_name');
    var u = await sb.from('universities').select('id,name');
    var un = {}; (u.data || []).forEach(function (x) { un[x.id] = x.name; });
    var ppl = (p.data || []).filter(function (x) { return x.role === 'manager' || x.stage === 'active'; });
    var grp = function (title, cls, list) {
      return '<div class="lb" style="display:flex;justify-content:space-between;margin-top:10px"><b>' + title + ' (' + list.length + ')</b><a href="#" onclick="rmAll(\'' + cls + '\');return false">Tout cocher / décocher</a></div>' +
        list.map(function (x) { return '<label class="chkrow"><input type="checkbox" class="' + cls + '" value="' + x.id + '"> ' + E(x.full_name) + (x.university_id && un[x.university_id] ? ' <small class="mu">· ' + E(un[x.university_id]) + '</small>' : '') + '</label>'; }).join('');
    };
    b.innerHTML = '<h2>Lancer une réunion</h2><input id="rmT" placeholder="Titre de la réunion" maxlength="120"><textarea id="rmA" rows="3" placeholder="Ordre du jour (facultatif)"></textarea>' +
      '<label class="chkrow"><input type="checkbox" id="rmR" checked> Enregistrer la réunion (voix + transcription pour le PV)</label>' +
      grp('Managers', 'rmM', ppl.filter(function (x) { return x.role === 'manager'; })) + grp('Ambassadeurs', 'rmB', ppl.filter(function (x) { return x.role === 'ambassador'; })) +
      '<p class="err" id="rmE"></p><button class="p" onclick="rmStart()">🎥 Lancer et rejoindre</button><button class="s" style="width:100%;margin-top:8px" onclick="render0()">Retour</button>';
  };
  window.render0 = function () { render(); };
  window.rmAll = function (cls) { var l = document.querySelectorAll('.' + cls); var on = Array.prototype.some.call(l, function (x) { return !x.checked; }); l.forEach(function (x) { x.checked = on; }); };
  window.rmStart = async function () {
    var ids = Array.prototype.map.call(document.querySelectorAll('#rmBox .rmM:checked, #rmBox .rmB:checked'), function (x) { return x.value; });
    var er = document.getElementById('rmE'); er.textContent = '';
    var r = await sb.rpc('meeting_create', { p_title: document.getElementById('rmT').value, p_agenda: document.getElementById('rmA').value, p_invitees: ids, p_record: document.getElementById('rmR').checked });
    if (r.error) { er.textContent = r.error.message; return; }
    rmJoin(r.data);
  };

  /* ---------- appel ---------- */
  function loadPeer() {
    return new Promise(function (res, rej) {
      if (window.Peer) return res();
      var s = document.createElement('script'); s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
      s.onload = res; s.onerror = function () { rej(new Error('Impossible de charger le module d’appel. Vérifiez votre connexion.')); };
      document.head.appendChild(s);
    });
  }
  window.rmJoin = async function (id) {
    if (S.cur) return alert('Vous êtes déjà dans une réunion.');
    var b = box(); if (b) b.innerHTML = '<h2>Connexion à la réunion…</h2><p class="mu">Autorisez le micro si le téléphone le demande.</p>';
    try {
      var r = await sb.rpc('meeting_join', { p_id: id }); if (r.error) throw r.error;
      await loadPeer();
      S.local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch (e) { S.local = null; await sb.rpc('meeting_leave', { p_id: id }); S.open = true; render(); return alert('Impossible de rejoindre : ' + (e.message || e.name || e)); }
    S.cur = { id: id, title: '' }; S.muted = false; S.calls = {}; S.streams = {}; S.present = []; S.closing = false;
    S.open = true; setFab();
    var tries = 0;
    var open = function () {
      var p = new Peer(pidOf(id, me.id), { config: { iceServers: ICE } });
      S.peer = p;
      p.on('open', function () { tick(); S.poll = setInterval(tick, 4000); });
      p.on('call', function (call) { call.answer(S.local); attach(call, null); });
      p.on('error', function (e) {
        if (e.type === 'unavailable-id' && tries++ < 6) { try { p.destroy(); } catch (x) { } return setTimeout(open, 2500); }
        if (e.type === 'peer-unavailable') return; // l'autre n'est pas encore prêt : nouvel essai au prochain passage
        if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') { say('Connexion au serveur d’appel instable…'); }
      });
      p.on('disconnected', function () { try { p.reconnect(); } catch (e) { } });
    };
    open();
    render();
  };
  function attach(call, uid) {
    var who = uid || call.peer;
    call.on('stream', function (rs) {
      // retrouve l'identifiant utilisateur à partir du peer id
      var u = who; if (!uid) { var tail = String(call.peer).slice(3 + 32); u = tail.slice(0, 8) + '-' + tail.slice(8, 12) + '-' + tail.slice(12, 16) + '-' + tail.slice(16, 20) + '-' + tail.slice(20); }
      if (S.streams[u] === rs) return;
      S.calls[u] = call; S.streams[u] = rs;
      var a = document.getElementById('rma-' + u) || document.createElement('audio'); a.id = 'rma-' + u; a.autoplay = true; a.setAttribute('playsinline', ''); a.srcObject = rs; audios.appendChild(a);
      try { a.play(); } catch (e) { }
      if (isAdmin() && S.recordOn) startRec(u, rs);
    });
    call.on('close', function () { dropPeer(uid || null, call); });
    call.on('error', function () { dropPeer(uid || null, call); });
  }
  function dropPeer(uid, call) {
    Object.keys(S.calls).forEach(function (k) { if (S.calls[k] === call || k === uid) { stopRec(k); delete S.calls[k]; delete S.streams[k]; var a = document.getElementById('rma-' + k); if (a) a.remove(); } });
  }
  async function tick() {
    if (!S.cur) return;
    var id = S.cur.id;
    var r = await sb.rpc('meeting_state', { p_id: id });
    if (r.error || !r.data || !r.data.length) return;
    var st0 = r.data[0];
    if (st0.status === 'ended' && !S.closing) { say('La réunion est terminée.'); return leave(false); }
    var was = S.recordOn; S.recordOn = !!st0.record_on;
    S.present = r.data.filter(function (x) { return x.user_id; });
    if (S.recordOn !== was) onRecordChange();
    // l'identifiant le plus petit appelle l'autre (évite les doubles appels)
    S.present.forEach(function (x) {
      if (x.user_id === me.id || S.calls[x.user_id]) return;
      if (String(me.id) < String(x.user_id) && S.peer && S.peer.open && S.local) {
        var c = S.peer.call(pidOf(id, x.user_id), S.local); if (c) { S.calls[x.user_id] = c; attach(c, x.user_id); }
      }
    });
    // un appel resté sans flux après 12 s est relancé
    Object.keys(S.calls).forEach(function (k) { if (!S.streams[k] && !S.present.some(function (x) { return x.user_id === k; })) { try { S.calls[k].close(); } catch (e) { } delete S.calls[k]; } });
    if (S.open) renderRoom(box());
  }
  function onRecordChange() {
    if (S.recordOn) { startSpeech(); if (isAdmin()) { Object.keys(S.streams).forEach(function (k) { startRec(k, S.streams[k]); }); startRec(me.id, S.local); } }
    else { stopSpeech(); if (isAdmin()) stopAllRec(); }
  }

  /* ---------- enregistrement (administration) ---------- */
  function startRec(uid, stream) {
    if (!isAdmin() || !stream || S.rec[uid] || !window.MediaRecorder) return;
    try {
      var mr = new MediaRecorder(stream), chunks = [], mid = S.cur.id;
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = function () { upload(mid, uid, chunks, mr.mimeType); };
      mr.start(5000); S.rec[uid] = mr;
    } catch (e) { }
  }
  function stopRec(uid) { var mr = S.rec[uid]; if (mr) { try { mr.stop(); } catch (e) { } delete S.rec[uid]; } }
  function stopAllRec() { Object.keys(S.rec).forEach(stopRec); }
  async function upload(mid, uid, chunks, mime) {
    if (!chunks.length) return;
    try { await sb.storage.from('meetings').upload(mid + '/' + uid + '-' + Date.now() + '.webm', new Blob(chunks, { type: mime || 'audio/webm' }), { contentType: mime || 'audio/webm' }); } catch (e) { }
  }

  /* ---------- transcription (chaque téléphone transcrit sa propre voix) ---------- */
  function startSpeech() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { S.srOk = false; return; }
    if (S.recog || !S.recordOn || S.muted || !S.cur) return;
    var rc = new SR(); rc.lang = 'fr-FR'; rc.continuous = true; rc.interimResults = false;
    rc.onresult = function (e) {
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal && S.cur) { var t = e.results[i][0].transcript.trim(); if (t) sb.rpc('meeting_say', { p_id: S.cur.id, p_text: t }); }
      }
    };
    rc.onend = function () { S.recog = null; if (S.cur && S.recordOn && !S.muted) setTimeout(startSpeech, 400); };
    rc.onerror = function (e) { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { S.srOk = false; } };
    try { rc.start(); S.recog = rc; } catch (e) { S.recog = null; }
  }
  function stopSpeech() { var rc = S.recog; S.recog = null; if (rc) { try { rc.stop(); } catch (e) { } } }

  /* ---------- salle ---------- */
  function renderRoom(b) {
    if (!b || !S.cur) return;
    var h = '<h2>🎥 Réunion en cours</h2>' + (S.recordOn ? '<p class="rec">🔴 Enregistrement et transcription en cours</p>' : '<p class="mu">Enregistrement désactivé</p>');
    if (S.recordOn && !(window.SpeechRecognition || window.webkitSpeechRecognition)) h += '<p class="mu" style="font-size:13px">Votre navigateur ne transcrit pas votre voix : utilisez Chrome pour apparaître dans le procès-verbal.</p>';
    h += '<div class="sec">Présents (' + S.present.length + ')</div>' + S.present.map(function (x) {
      return '<div class="row"><div><b>' + E(x.full_name) + '</b> <small class="mu">· ' + rl(x.role) + '</small></div><small>' + (x.user_id === me.id ? 'vous' : (S.streams[x.user_id] ? '🔊 connecté' : '… connexion')) + '</small></div>';
    }).join('') || '<p class="mu">Connexion…</p>';
    h += '<button class="' + (S.muted ? 'ko' : 's') + '" style="width:100%;margin-top:10px" onclick="rmMute()">' + (S.muted ? '🔇 Micro coupé — réactiver' : '🎤 Couper mon micro') + '</button>';
    if (isAdmin()) {
      h += '<button class="s" style="width:100%;margin-top:8px" onclick="rmRec()">' + (S.recordOn ? '⏸ Arrêter l’enregistrement' : '🔴 Démarrer l’enregistrement') + '</button>';
      h += '<button class="ko" style="width:100%;margin-top:8px" onclick="rmEnd()">⏹ Terminer la réunion pour tous</button>';
    }
    h += '<button class="s" style="width:100%;margin-top:8px" onclick="rmLeave()">Quitter la réunion</button><button class="s" style="width:100%;margin-top:8px" onclick="rmClose()">Réduire (rester en appel)</button>';
    b.innerHTML = h;
  }
  window.rmMute = function () {
    S.muted = !S.muted;
    if (S.local) S.local.getAudioTracks().forEach(function (t) { t.enabled = !S.muted; });
    if (S.muted) stopSpeech(); else startSpeech();
    renderRoom(box());
  };
  window.rmRec = async function () {
    var r = await sb.rpc('meeting_set_record', { p_id: S.cur.id, p_on: !S.recordOn });
    if (r.error) return alert(r.error.message);
    tick();
  };
  function cleanup() {
    clearInterval(S.poll); S.poll = null;
    stopSpeech(); stopAllRec();
    Object.keys(S.calls).forEach(function (k) { try { S.calls[k].close(); } catch (e) { } });
    try { if (S.peer) S.peer.destroy(); } catch (e) { }
    if (S.local) S.local.getTracks().forEach(function (t) { t.stop(); });
    audios.innerHTML = '';
    S.peer = null; S.local = null; S.calls = {}; S.streams = {}; S.present = []; S.recordOn = false; S.cur = null;
  }
  async function leave(notify) {
    var id = S.cur && S.cur.id;
    if (isAdmin()) await new Promise(function (r) { stopAllRec(); setTimeout(r, 1500); });
    cleanup();
    if (id && notify !== false) { try { await sb.rpc('meeting_leave', { p_id: id }); } catch (e) { } }
    setFab(); if (S.open) render();
  }
  window.rmLeave = function () { leave(true); };
  window.rmEnd = async function () {
    if (!isAdmin() || !S.cur) return;
    if (!confirm('Terminer la réunion pour tous les participants et générer le procès-verbal ?')) return;
    var id = S.cur.id, b = box(); S.closing = true;
    if (b) b.innerHTML = '<h2>Clôture de la réunion…</h2><p class="mu">Fin des transcriptions puis génération du procès-verbal. Patientez environ 10 secondes.</p>';
    await sb.rpc('meeting_set_record', { p_id: id, p_on: false });
    await new Promise(function (r) { setTimeout(r, 7000); });
    stopAllRec(); await new Promise(function (r) { setTimeout(r, 1500); });
    var e1 = await sb.rpc('meeting_end', { p_id: id }); if (e1.error) alert(e1.error.message);
    var e2 = await sb.rpc('meeting_make_minutes', { p_id: id }); if (e2.error) alert(e2.error.message);
    cleanup(); S.closing = false; setFab();
    rmPv(id);
  };
  window.rmEndOnly = async function (id) {
    if (!confirm('Terminer cette réunion et générer le procès-verbal ?')) return;
    var r = await sb.rpc('meeting_end', { p_id: id }); if (r.error) return alert(r.error.message);
    var m = await sb.rpc('meeting_make_minutes', { p_id: id }); if (m.error) alert(m.error.message);
    rmPv(id);
  };

  /* ---------- procès-verbal ---------- */
  window.rmPv = async function (id) {
    S.open = true; var b = box(); b.innerHTML = '<h2>📄 Procès-verbal</h2><p class="mu">Chargement…</p>';
    var r = await sb.from('meeting_minutes').select('content').eq('meeting_id', id).maybeSingle();
    var txt = r.data && r.data.content;
    b.innerHTML = '<h2>📄 Procès-verbal</h2>' + (txt ? '<pre id="rmPre">' + E(txt) + '</pre><button class="s" style="width:100%;margin-top:8px" onclick="rmCopy()">📋 Copier le texte</button>' : '<p class="mu">Aucun procès-verbal disponible pour cette réunion.</p>') +
      (isAdmin() ? '<button class="s" style="width:100%;margin-top:8px" onclick="rmRegen(\'' + id + '\')">↻ Régénérer le PV</button>' : '') +
      '<button class="s" style="width:100%;margin-top:8px" onclick="render0()">Retour</button>';
  };
  window.rmCopy = function () { var t = document.getElementById('rmPre'); if (t && navigator.clipboard) navigator.clipboard.writeText(t.textContent).then(function () { say('PV copié'); }); };
  window.rmRegen = async function (id) { var r = await sb.rpc('meeting_make_minutes', { p_id: id }); if (r.error) return alert(r.error.message); rmPv(id); };
})();
