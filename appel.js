/* ADG — appels audio 1 à 1 (WebRTC via PeerJS). SANS ENREGISTREMENT : seuls le début, la fin et la durée sont notés dans le suivi. */
(function () {
  'use strict';
  if (window.ADG_CALL) return;
  var ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' },
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }];
  var S = { sb: null, uid: null, peer: null, stream: null, id: null, t0: 0, tm: null, ring: null, ctx: null, busy: false, muted: false, seen: {}, to: null };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var client = function () { return S.sb || (typeof sb !== 'undefined' ? sb : null); };
  var myId = function () { return S.uid || (typeof me !== 'undefined' && me ? me.id : null); };
  /* Ouverture depuis la notification native d'appel : ?answer=<id> répond tout de suite, ?decline=<id> refuse. */
  var AUTO = (function () { try { var p = new URLSearchParams(location.search), o = { answer: p.get('answer'), decline: p.get('decline') }; if (o.answer || o.decline) history.replaceState(null, '', location.pathname); return o; } catch (e) { return {}; } })();
  function lib() {
    return new Promise(function (ok, ko) {
      if (window.Peer) return ok();
      var s = document.createElement('script'); s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; s.onload = ok; s.onerror = function () { ko(new Error('Appel indisponible (réseau).')); }; document.head.appendChild(s);
    });
  }
  function ringStart() {
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return; S.ctx = new C(); if (S.ctx.resume) S.ctx.resume();
      var beep = function () { var o = S.ctx.createOscillator(), g = S.ctx.createGain(); o.frequency.value = 440; g.gain.value = 0.08; o.connect(g); g.connect(S.ctx.destination); o.start(); setTimeout(function () { try { o.stop(); } catch (e) {} }, 400); };
      beep(); S.ring = setInterval(beep, 1500);
    } catch (e) { /* sonnerie facultative */ }
  }
  function ringStop() { try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {} if (S.ring) clearInterval(S.ring); S.ring = null; try { if (S.ctx) S.ctx.close(); } catch (e) {} S.ctx = null; }
  function ui(html) {
    var d = document.getElementById('adgCall');
    if (!d) { d = document.createElement('div'); d.id = 'adgCall'; d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(7,20,42,.96);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:system-ui,sans-serif;text-align:center;padding:20px'; document.body.appendChild(d); }
    d.innerHTML = html; return d;
  }
  var BTN = 'border:0!important;border-radius:50px;padding:18px 30px;font-size:18px;font-weight:800;cursor:pointer;width:auto;min-width:130px;margin:6px;';
  function cleanup() {
    clearInterval(S.tm); clearTimeout(S.to); ringStop();
    try { if (S.peer) S.peer.destroy(); } catch (e) {} S.peer = null;
    try { if (S.stream) S.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} S.stream = null;
    var d = document.getElementById('adgCall'); if (d) d.remove();
    S.busy = false; S.id = null; S.muted = false;
  }
  function ended(why) { var id = S.id; cleanup(); if (id) client().rpc('call_end', { p_id: id }).then(function () {}, function () {}); if (why) alert(why); }
  function inCall(name) {
    ringStop(); S.t0 = Date.now(); clearTimeout(S.to);
    var draw = function () {
      var s = Math.round((Date.now() - S.t0) / 1000), t = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
      ui('<div style="font-size:46px">📞</div><div style="font-size:22px;font-weight:700">' + E(name) + '</div><div style="color:#a3e635">En communication · ' + t + '</div><div style="font-size:12px;opacity:.7">Appel audio privé, non enregistré</div><div><button style="' + BTN + 'background:#334155!important;color:#fff!important;box-shadow:0 2px 10px rgba(0,0,0,.4)" onclick="ADG_CALL.mute()">' + (S.muted ? '🔇 Micro coupé' : '🎤 Couper le micro') + '</button><button style="' + BTN + 'background:#dc2626!important;color:#fff!important;box-shadow:0 2px 10px rgba(0,0,0,.4)" onclick="ADG_CALL.hang()">Raccrocher</button></div>');
      var a = document.getElementById('adgRemote'); if (!a) { a = document.createElement('audio'); a.id = 'adgRemote'; a.autoplay = true; document.getElementById('adgCall').appendChild(a); if (S.remote) a.srcObject = S.remote; }
    };
    draw(); S.tm = setInterval(function () { if (document.getElementById('adgCall')) { var keep = document.getElementById('adgRemote'); var s = Math.round((Date.now() - S.t0) / 1000); var el = document.getElementById('adgCall').children[2]; if (el) el.textContent = 'En communication · ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); } }, 1000);
  }
  function attach(mc, name) {
    mc.on('stream', function (rs) { S.remote = rs; inCall(name); var a = document.getElementById('adgRemote'); if (a) a.srcObject = rs; });
    mc.on('close', function () { if (S.id) ended(); });
    mc.on('error', function () { if (S.id) ended('La communication a été interrompue.'); });
  }
  function mic() { return navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.reject(new Error('Micro indisponible')); }

  /* ---- Appeler ---- */
  function call(o) {
    if (S.busy) return; if (!client()) return alert('Appel indisponible.');
    S.busy = true;
    mic().then(function (stream) {
      S.stream = stream;
      return client().rpc('call_start', { p_profile: o.profile || null, p_member: o.member || null });
    }).then(function (r) {
      if (r.error) throw r.error;
      var c = r.data, name = c.name || o.label || ''; S.id = c.id;
      ui('<div style="font-size:46px">📞</div><div style="font-size:22px;font-weight:700">' + E(name) + '</div><div style="color:#a3e635">Appel en cours… ça sonne</div><div><button style="' + BTN + 'background:#dc2626!important;color:#fff!important;box-shadow:0 2px 10px rgba(0,0,0,.4)" onclick="ADG_CALL.hang()">Annuler</button></div>');
      ringStart();
      return lib().then(function () {
        S.peer = new window.Peer(c.id + '-c', { config: { iceServers: ICE } });
        S.peer.on('call', function (mc) { mc.answer(S.stream); attach(mc, name); });
        S.peer.on('error', function () { if (S.id && !S.t0) ended('Appel impossible pour le moment.'); });
        S.to = setTimeout(function () { if (S.id && !document.getElementById('adgRemote')) ended('Pas de réponse.'); }, 80000);
      });
    }).catch(function (e) { var m = (e && e.message) || 'Appel impossible.'; var id = S.id; cleanup(); if (id) client().rpc('call_end', { p_id: id }); alert(/Permission|NotAllowed|denied/i.test(m) ? 'Micro refusé : autorisez le micro pour appeler.' : m); });
  }

  /* ---- Recevoir ---- */
  function incoming(c) {
    if (S.busy || S.seen[c.id]) return; S.seen[c.id] = 1; S.busy = true; S.id = c.id;
    ui('<div style="font-size:46px">📞</div><div style="font-size:22px;font-weight:700">' + E(c.caller_name) + '</div><div style="color:#a3e635">vous appelle…</div><div><button style="' + BTN + 'background:#16a34a!important;color:#fff!important;box-shadow:0 2px 10px rgba(0,0,0,.4)" onclick="ADG_CALL.answer()">Répondre</button><button style="' + BTN + 'background:#dc2626!important;color:#fff!important;box-shadow:0 2px 10px rgba(0,0,0,.4)" onclick="ADG_CALL.decline()">Refuser</button></div>');
    ringStart(); S.callerName = c.caller_name; try { if (navigator.vibrate) navigator.vibrate([700, 400, 700, 400, 700, 400, 700, 400, 700]); } catch (e) {}
    S.to = setTimeout(function () { if (S.id === c.id && !S.t0) { cleanup(); } }, 85000);
  }
  function answer() {
    var id = S.id; if (!id) return; ringStop(); clearTimeout(S.to);
    mic().then(function (stream) {
      S.stream = stream;
      return client().rpc('call_answer', { p_id: id });
    }).then(function (r) {
      if (r.error || r.data === false) throw new Error('Cet appel n\u2019est plus disponible.');
      ui('<div style="font-size:46px">📞</div><div style="font-size:22px;font-weight:700">' + E(S.callerName) + '</div><div style="color:#a3e635">Connexion…</div>');
      return lib().then(function () {
        S.peer = new window.Peer(id + '-r', { config: { iceServers: ICE } });
        S.peer.on('open', function () { var mc = S.peer.call(id + '-c', S.stream); attach(mc, S.callerName); });
        S.peer.on('error', function () { if (S.id && !S.t0) ended('Connexion impossible.'); });
        S.to = setTimeout(function () { if (S.id && !S.t0) ended('Connexion impossible.'); }, 25000);
      });
    }).catch(function (e) { var m = (e && e.message) || 'Impossible de répondre.'; var i = S.id; cleanup(); if (i) client().rpc('call_end', { p_id: i }); alert(/Permission|NotAllowed|denied/i.test(m) ? 'Micro refusé : autorisez le micro pour répondre.' : m); });
  }
  function decline() { var id = S.id; cleanup(); if (id) client().rpc('call_decline', { p_id: id }); }
  function poll() {
    if (S.busy || !myId() || !client()) return;
    client().rpc('call_incoming').then(function (r) {
      if (r.error) return;
      var list = r.data || [];
      if (AUTO.decline) { var di = AUTO.decline; AUTO.decline = null; if (list.some(function (x) { return x.id === di; })) { S.seen[di] = 1; client().rpc('call_decline', { p_id: di }); } try { if (window.AdgNative && AdgNative.toBack) AdgNative.toBack(); } catch (e) {} return; }
      if (AUTO.answer) { var ai = AUTO.answer; AUTO.answer = null; var hit = list.filter(function (x) { return x.id === ai; })[0]; if (hit) { incoming(hit); answer(); return; } }
      if (list.length) incoming(list[0]);
    });
  }

  /* ---- Historique privé : chacun ne voit que ses propres appels ---- */
  function history() {
    if (!client()) return;
    var d = document.getElementById('adgCallHist'); if (d) d.remove();
    d = document.createElement('div'); d.id = 'adgCallHist';
    d.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(7,20,42,.75);display:flex;align-items:flex-end;justify-content:center;font-family:system-ui,sans-serif';
    d.innerHTML = '<div style="background:#fff;color:#0b1f3c;width:100%;max-width:520px;border-radius:16px 16px 0 0;padding:16px;max-height:85vh;overflow:auto"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">📞 Historique de mes appels</b><button id="chx" style="border:0!important;background:none!important;font-size:22px;color:#0b1f3c!important;width:auto;margin:0;padding:0 6px">✕</button></div><div style="font-size:12px;color:#64748b;margin:4px 0 10px">🔒 Privé : seuls vos propres appels sont affichés. Touchez un appel pour rappeler. Les conversations ne sont jamais enregistrées.</div><div id="chl" style="font-size:14px">Chargement…</div></div>';
    document.body.appendChild(d);
    d.onclick = function (e) { if (e.target === d) d.remove(); };
    d.querySelector('#chx').onclick = function () { d.remove(); };
    var L = { ended: 'Terminé', missed: 'Manqué', declined: 'Refusé', ringing: 'Sans réponse', active: 'En cours' };
    var fmt = function (t) { try { var x = new Date(t); return x.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'Africa/Kinshasa' }) + ' ' + x.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' }); } catch (e) { return ''; } };
    client().rpc('call_history', { p_limit: 80 }).then(function (r) {
      var box = d.querySelector('#chl');
      if (r.error) { box.textContent = 'Impossible de charger l\u2019historique.'; return; }
      var rows = r.data || [];
      if (!rows.length) { box.textContent = 'Aucun appel pour le moment.'; return; }
      box.innerHTML = rows.map(function (c) {
        var out = c.direction === 'out', bad = c.status === 'missed' || c.status === 'declined' || c.status === 'ringing';
        var dur = c.duration_sec > 0 ? ' · ' + Math.floor(c.duration_sec / 60) + ' min ' + (c.duration_sec % 60) + ' s' : '';
        var can = c.other_member || c.other_profile;
        return '<div class="chrow" data-m="' + E(c.other_member || '') + '" data-p="' + E(c.other_profile || '') + '" data-n="' + E(c.other_name) + '" style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #e2e8f0;' + (can ? 'cursor:pointer' : '') + '"><div style="font-size:20px">' + (out ? '↗️' : (bad ? '🔴' : '↙️')) + '</div><div style="flex:1;min-width:0"><b>' + E(c.other_name) + '</b><div style="font-size:12px;color:' + (bad && !out ? '#b91c1c' : '#64748b') + '">' + (out ? 'Appel sortant' : 'Appel entrant') + ' · ' + (L[c.status] || E(c.status)) + dur + '</div></div><div style="text-align:right;white-space:nowrap"><div style="font-size:12px;color:#64748b">' + fmt(c.started_at) + '</div>' + (can ? '<div style="font-size:12px;font-weight:700;color:#16a34a">📞 Rappeler</div>' : '') + '</div></div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('.chrow'), function (row) {
        var m = row.getAttribute('data-m'), p = row.getAttribute('data-p'); if (!m && !p) return;
        row.onclick = function () { d.remove(); call(m ? { member: m, label: row.getAttribute('data-n') } : { profile: p, label: row.getAttribute('data-n') }); };
      });
    });
  }
  window.ADG_CALL = {
    init: function (c, u) { S.sb = c; S.uid = u; },
    call: call, history: history, answer: answer, decline: decline, hang: function () { ended(); },
    mute: function () { S.muted = !S.muted; if (S.stream) S.stream.getAudioTracks().forEach(function (t) { t.enabled = !S.muted; }); }
  };
  setInterval(poll, 2500);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
  window.addEventListener('focus', poll);
  window.addEventListener('pageshow', poll);
  document.addEventListener('resume', poll);
  setTimeout(poll, 800);
})();
