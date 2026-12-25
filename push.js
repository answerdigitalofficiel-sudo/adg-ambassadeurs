/* ADG — notifications push (comme WhatsApp) : écran éteint, application fermée, avec choix de la vibration et du son dans l'application. */
(function () {
  'use strict';
  if (window.ADG_PUSH) return;
  var K = { pat: 'adg-push-pattern', tone: 'adg-push-tone' };
  var PATS = [['standard', 'Standard'], ['court', 'Court'], ['double', 'Double'], ['long', 'Long'], ['insistant', 'Insistant'], ['aucune', 'Aucune vibration']];
  var TONES = [['cloche', 'Cloche'], ['bip', 'Bip double'], ['marimba', 'Marimba'], ['sonnerie', 'Sonnerie'], ['aucun', 'Silence']];
  var VIB = { standard: [200, 100, 200], court: [120], double: [150, 80, 150], long: [600, 150, 600], insistant: [300, 100, 300, 100, 300, 100, 300], aucune: [] };
  var ready = false, lastUid = null;
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var get = function (k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* facultatif */ } };
  var NAT = function () { return !!(window.AdgNative && window.AdgNative.isNative && window.AdgNative.isNative()); };
  var supported = function () { return NAT() || ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window); };
  var client = function () { return typeof sb !== 'undefined' ? sb : null; };
  var user = function () { return typeof me !== 'undefined' && me && me.id ? me : null; };

  function b64(s) { var p = '='.repeat((4 - s.length % 4) % 4), b = (s + p).replace(/-/g, '+').replace(/_/g, '/'), r = atob(b), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; }
  function ab2b64(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

  /* ---- sons dans l'application (générés, sans fichier) ---- */
  function tone(name) {
    name = name || get(K.tone, 'cloche'); if (name === 'aucun') return;
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return; var ctx = new C(), t = ctx.currentTime;
      var note = function (f, at, dur, type, vol) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol || 0.25, t + at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur); o.connect(g); g.connect(ctx.destination); o.start(t + at); o.stop(t + at + dur + 0.05); };
      if (name === 'cloche') { note(1318, 0, 1.2, 'sine', 0.3); note(1976, 0, 0.8, 'sine', 0.12); }
      else if (name === 'bip') { note(880, 0, 0.14, 'square', 0.12); note(880, 0.22, 0.14, 'square', 0.12); }
      else if (name === 'marimba') { note(523, 0, 0.4, 'triangle', 0.3); note(659, 0.15, 0.4, 'triangle', 0.3); note(784, 0.3, 0.6, 'triangle', 0.3); }
      else if (name === 'sonnerie') { for (var i = 0; i < 4; i++) { note(740, i * 0.35, 0.16, 'sawtooth', 0.1); note(988, i * 0.35 + 0.17, 0.16, 'sawtooth', 0.1); } }
      setTimeout(function () { try { ctx.close(); } catch (e) { /* ok */ } }, 2500);
    } catch (e) { /* son facultatif */ }
  }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(VIB[p || get(K.pat, 'standard')] || []); } catch (e) { /* facultatif */ } }

  /* ---- abonnement ---- */
  function reg() { return navigator.serviceWorker.ready; }
  async function subscribe() {
    var c = client(); if (!c || !user()) throw new Error('Connectez-vous d\'abord.');
    var perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Notifications refusées dans le navigateur. Autorisez-les dans les réglages du site.');
    var r = await reg(), sub = await r.pushManager.getSubscription();
    if (!sub) {
      var k = await c.rpc('push_public_key'); if (k.error || !k.data) throw new Error('Clé indisponible.');
      sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(k.data) });
    }
    set('adg-push-off', '');
    var j = sub.toJSON(), s = await c.rpc('push_save', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_pattern: get(K.pat, 'standard') });
    if (s.error) throw new Error(s.error.message);
    return sub;
  }
  async function unsubscribe() {
    var r = await reg(), sub = await r.pushManager.getSubscription();
    if (sub) { var c = client(); try { if (c) await c.rpc('push_remove', { p_endpoint: sub.endpoint }); } catch (e) { /* ok */ } await sub.unsubscribe(); }
  }
  async function state() {
    if (!supported()) return 'non';
    if (Notification.permission === 'denied') return 'refuse';
    try { var r = await reg(), sub = await r.pushManager.getSubscription(); return sub && Notification.permission === 'granted' ? 'actif' : 'inactif'; } catch (e) { return 'inactif'; }
  }

  /* ---- interface ---- */
  function bell() { var o = document.getElementById('adgBell'); if (o) o.remove(); }
  function opts(list, cur) { return list.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === cur ? ' selected' : '') + '>' + E(x[1]) + '</option>'; }).join(''); }
  function nativePanel() {
    var d = document.getElementById('adgPushP'); if (d) d.remove();
    d = document.createElement('div'); d.id = 'adgPushP';
    d.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(7,20,42,.7);display:flex;align-items:flex-end;justify-content:center';
    var row = function (cat, label) {
      return '<div style="border:1px solid #e2e8f0;border-radius:12px;padding:10px;margin:8px 0"><b style="font-size:14px">' + label + '</b><div style="font-size:13px;margin:4px 0 8px">Sonnerie : <b>' + E(AdgNative.ringtoneName(cat)) + '</b></div>' +
        '<div style="display:flex;gap:6px"><button class="p" data-pick="' + cat + '" style="margin:0;flex:1">Choisir la sonnerie</button><button class="s" data-test="' + cat + '" style="margin:0">▶ Tester</button></div></div>';
    };
    d.innerHTML = '<div style="background:#fff;color:#0b1f3c;width:100%;max-width:520px;border-radius:16px 16px 0 0;padding:16px 16px 22px;max-height:88vh;overflow:auto">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">🔔 Sonneries</b><button id="pk_x" style="border:0;background:none;font-size:22px">✕</button></div>' +
      '<p style="font-size:13px;margin:8px 0;color:#475569">Choisissez la sonnerie de votre téléphone pour chaque type de notification. Elle sonne même écran éteint et application fermée, tant que vous êtes connecté.</p>' +
      '<div id="pk_st" style="font-size:12px;margin:6px 0;color:#475569">' + E(tokState) + '</div>' +
      row('chat', '💬 Messages (discussions, groupes)') + row('notif', '🔔 Autres notifications (ventes, objectifs, Bureau…)') +
      '<button id="pk_reg" class="p" style="margin:6px 0 0">📲 Enregistrer ce téléphone</button><button id="pk_sys" class="s" style="margin:6px 0 0">Réglages de notification du téléphone</button></div>';
    document.body.appendChild(d);
    d.onclick = function (e) { if (e.target === d) d.remove(); };
    try { AdgNative.requestToken(); } catch (e) { /* ok */ }
    d.querySelector('#pk_x').onclick = function () { d.remove(); };
    d.querySelector('#pk_reg').onclick = function () { tokState = 'Enregistrement en cours…'; showTok(); try { AdgNative.requestToken(); } catch (e) { tokState = '⚠ ' + e; showTok(); } };
    d.querySelector('#pk_sys').onclick = function () { AdgNative.openSystemSettings(); };
    Array.prototype.forEach.call(d.querySelectorAll('[data-pick]'), function (b) { b.onclick = function () { AdgNative.pickRingtone(b.getAttribute('data-pick')); }; });
    Array.prototype.forEach.call(d.querySelectorAll('[data-test]'), function (b) { b.onclick = function () { AdgNative.test(b.getAttribute('data-test')); }; });
  }
  window.adgOnRingtone = function () { if (document.getElementById('adgPushP')) nativePanel(); };
  var tokState = 'Enregistrement de cet appareil…';
  function showTok() { var e = document.getElementById('pk_st'); if (e) e.textContent = tokState; }
  function retryLater() { setTimeout(function () { lastUid = null; }, 20000); }
  window.adgOnToken = function (t, err) {
    var c = client();
    if (!t) { tokState = '⚠ Firebase : ' + (err || 'jeton vide') + ' (nouvel essai dans 20 s)'; showTok(); retryLater(); return; }
    if (!c) { tokState = '⚠ Pas de connexion au serveur'; showTok(); retryLater(); return; }
    Promise.resolve(c.rpc('fcm_save', { p_token: t })).then(function (r) {
      if (r && r.error) { tokState = '⚠ Serveur : ' + r.error.message; retryLater(); } else tokState = '✔ Appareil enregistré, les notifications arriveront ici';
      showTok();
    }, function (x) { tokState = '⚠ Serveur : ' + x; showTok(); retryLater(); });
  };

  async function panel() {
    if (NAT()) return nativePanel();
    var st = await state(), d = document.getElementById('adgPushP'); if (d) d.remove();
    d = document.createElement('div'); d.id = 'adgPushP';
    d.style.cssText = 'position:fixed;inset:0;z-index:100001;background:rgba(7,20,42,.7);display:flex;align-items:flex-end;justify-content:center';
    var msg = { actif: '✅ Activées sur cet appareil : vous recevez les notifications même écran éteint et application fermée.', inactif: 'Désactivées sur cet appareil.', refuse: '⛔ Bloquées dans le navigateur. Ouvrez les réglages du site (cadenas dans la barre d\'adresse) puis autorisez les notifications.', non: 'Ce navigateur ne gère pas les notifications. Sur iPhone, installez d\'abord l\'application sur l\'écran d\'accueil (Partager → Sur l\'écran d\'accueil).' }[st];
    d.innerHTML = '<div style="background:#fff;color:#0b1f3c;width:100%;max-width:520px;border-radius:16px 16px 0 0;padding:16px 16px 22px;max-height:88vh;overflow:auto">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">🔔 Notifications</b><button id="pk_x" style="border:0;background:none;font-size:22px">✕</button></div>' +
      '<p style="font-size:14px;margin:8px 0">' + msg + '</p>' +
      (st === 'actif' ? '<button id="pk_off" class="s" style="margin:4px 0 10px">Désactiver sur cet appareil</button>' : (st === 'non' || st === 'refuse') ? '' : '<button id="pk_on" class="p" style="margin:4px 0 10px">Activer les notifications</button>') +
      '<label style="font-size:13px;font-weight:600">Vibration</label><select id="pk_pat" style="width:100%;margin:4px 0 10px">' + opts(PATS, get(K.pat, 'standard')) + '</select>' +
      '<label style="font-size:13px;font-weight:600">Son quand l\'application est ouverte</label><div style="display:flex;gap:6px;margin:4px 0 10px"><select id="pk_tone" style="flex:1;margin:0">' + opts(TONES, get(K.tone, 'cloche')) + '</select><button id="pk_play" class="s" style="margin:0">▶</button></div>' +
      '<button id="pk_test" class="s" style="margin:0 0 10px">Envoyer une notification de test</button>' +
      '<p style="font-size:12px;color:#64748b;margin:0">🔊 <b>Sonnerie quand l\'application est fermée :</b> c\'est celle de votre téléphone. Pour la changer : Paramètres du téléphone → Applications → ' + 'Chrome (ou ADG) → Notifications → choisissez la catégorie de ce site → Son.</p>' +
      '<p id="pk_err" style="color:#b91c1c;font-size:13px;margin:8px 0 0"></p></div>';
    document.body.appendChild(d);
    var $ = function (id) { return document.getElementById(id); }, er = function (m) { $('pk_err').textContent = m || ''; };
    d.onclick = function (e) { if (e.target === d) d.remove(); }; $('pk_x').onclick = function () { d.remove(); };
    $('pk_pat').onchange = async function () { set(K.pat, this.value); vib(this.value); var s = await state(); if (s === 'actif') { try { await subscribe(); } catch (e) { er(e.message); } } };
    $('pk_tone').onchange = function () { set(K.tone, this.value); tone(this.value); };
    $('pk_play').onclick = function () { tone($('pk_tone').value); };
    if ($('pk_on')) $('pk_on').onclick = async function () { er(''); try { await subscribe(); d.remove(); panel(); } catch (e) { er(e.message); } };
    if ($('pk_off')) $('pk_off').onclick = async function () { set('adg-push-off', '1'); await unsubscribe(); d.remove(); panel(); };
    $('pk_test').onclick = async function () {
      er(''); try {
        if (Notification.permission !== 'granted') throw new Error('Activez d\'abord les notifications.');
        var r = await reg(); await r.showNotification('ADG', { body: 'Notification de test : tout fonctionne ✅', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'adg-test', renotify: true, vibrate: VIB[get(K.pat, 'standard')] });
      } catch (e) { er(e.message); }
    };
  }

  /* ---- messages reçus pendant que l'application est ouverte ---- */
  if (!NAT() && 'serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
    if (!e.data || e.data.type !== 'adg-push') return;
    tone(); vib();
    try { if (typeof toast === 'function') toast((e.data.d.title || 'ADG') + ' : ' + (e.data.d.body || '')); } catch (x) { /* ok */ }
  });

  /* ---- démarrage après connexion ---- */
  function tick() {
    var u = user(); if (!supported()) return;
    if (!u) { var b0 = document.getElementById('adgBell'); if (b0) b0.remove(); lastUid = null; return; }
    bell();
    if (lastUid === u.id) return; lastUid = u.id;
    if (NAT()) { try { AdgNative.requestToken(); } catch (e) { /* ok */ } return; }
    /* À chaque ouverture : tant que les notifications ne sont pas actives sur cet appareil, on les demande. */
    state().then(function (s) {
      if (s === 'actif') subscribe().catch(function () { /* silencieux */ });
      else if (s === 'inactif' && !get('adg-push-off', '')) {
        if (Notification.permission === 'granted') subscribe().catch(function () { setTimeout(panel, 2500); });
        else setTimeout(panel, 2500);
      } else if (s === 'refuse' && get('adg-push-refus', '') !== new Date().toDateString()) { set('adg-push-refus', new Date().toDateString()); setTimeout(panel, 2500); }
    });
  }
  window.ADG_PUSH = { open: panel, tone: tone };
  ready = true; setInterval(tick, 1500); tick();
})();
