/* ADG — données hors connexion.
   Chaque lecture réussie (tables et fonctions « lecture seule ») est gardée sur le téléphone ; sans réseau, l'application affiche les
   dernières données connues. Les ACTIONS (pointage, vente, envoi...) ne sont jamais gardées ni rejouées : elles demandent le réseau.
   Rien ne change tant que le réseau fonctionne. Les données gardées sont effacées à la déconnexion. */
(function () {
  'use strict';
  if (window.ADG_DATA) return;
  var SB = window.supabase;
  if (!SB || typeof SB.createClient !== 'function') return;
  window.ADG_DATA = true;

  var DB_NAME = 'adg-offline', STORE = 'r';
  var MAX_BODY = 3000000, MAX_AGE = 30 * 864e5, SLOW = 6000, STORE_WAIT = 1500;

  /* Fonctions de la base déclarées « lecture seule » (STABLE) : seules celles-ci peuvent être servies depuis la copie gardée.
     Exclues volontairement : celles qui dépendent de l'instant (contrôle de présence en cours, réunion, appels, statuts de vente). */
  var READ_RPC = {};
  ('activity_categories activity_feed admin_field_overview admin_onboarding_get admin_pay_overview app_today can_see_targets can_see_team ' +
   'ceo_site_inbox_list ceo_site_live_list ceo_site_posts_list ceo_site_stats chat_allowed chat_directory field_amb_state field_state ' +
   'get_app_info get_payment_numbers in_team_room is_active_member is_admin is_manager_of list_ambassadors list_ambassadors_by_univ ' +
   'list_projects_signup list_universities my_pay my_period_targets needs_university public_site_posts site_is_ceo team_members team_progress team_targets')
    .split(' ').forEach(function (n) { READ_RPC[n] = 1; });

  /* ---------- stockage (IndexedDB), jamais bloquant ---------- */
  function idbStore() {
    var dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        try {
          var rq = indexedDB.open(DB_NAME, 1);
          rq.onupgradeneeded = function () { rq.result.createObjectStore(STORE, { keyPath: 'k' }); };
          rq.onsuccess = function () { res(rq.result); };
          rq.onerror = function () { rej(rq.error); };
        } catch (e) { rej(e); }
      });
      return dbp;
    }
    function tx(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          var t = db.transaction(STORE, mode), out = fn(t.objectStore(STORE));
          t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
          t.onerror = t.onabort = function () { rej(t.error); };
        });
      });
    }
    return {
      get: function (k) { return tx('readonly', function (s) { return s.get(k); }); },
      put: function (o) { return tx('readwrite', function (s) { return s.put(o); }); },
      clear: function () { return tx('readwrite', function (s) { return s.clear(); }); },
      prune: function () {
        return tx('readwrite', function (s) {
          var cut = Date.now() - MAX_AGE, rq = s.openCursor();
          rq.onsuccess = function () { var c = rq.result; if (c) { if (c.value.at < cut) c.delete(); c.continue(); } };
          return rq;
        });
      }
    };
  }
  var store = window.__adgStore || idbStore();
  var quiet = function () { return null; };
  try { store.prune().catch(quiet); } catch (e) { /* ignore */ }

  /* ---------- quelles requêtes peut-on garder ? ---------- */
  function hash(s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + s.length; }
  function userKey(h) {
    try {
      var p = (h.get('authorization') || '').split('.')[1];
      if (!p) return 'anon';
      return JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))).sub || 'anon';
    } catch (e) { return 'anon'; }
  }
  function classify(input, init, base) {
    try {
      if (typeof input !== 'string' || input.indexOf(base + '/rest/v1/') !== 0) return null;
      var u = new URL(input), method = String((init && init.method) || 'GET').toUpperCase(), body = init && init.body;
      if (method !== 'GET' && method !== 'HEAD' && method !== 'POST') return null;
      if (u.pathname.indexOf('/rest/v1/rpc/') === 0) {
        if (!READ_RPC[u.pathname.slice(13)]) return null;
        if (method === 'POST' && typeof body !== 'string') return null;
      } else if (method === 'POST') return null; // écriture dans une table : jamais gardée
      var h = new Headers((init && init.headers) || {});
      return {
        method: method,
        k: [userKey(h), method, input, h.get('accept') || '', h.get('range') || '', h.get('prefer') || '', typeof body === 'string' ? hash(body) : ''].join('|')
      };
    } catch (e) { return null; }
  }

  /* ---------- sauvegarde / lecture ---------- */
  function save(meta, res) {
    if (res.status !== 200 && res.status !== 206) return;
    res.text().then(function (t) {
      if (t.length > MAX_BODY) return;
      return store.put({ k: meta.k, status: res.status, body: t, ct: res.headers.get('content-type'), cr: res.headers.get('content-range'), method: meta.method, at: Date.now() });
    }).catch(quiet);
  }
  function lookup(k) {
    return Promise.race([
      Promise.resolve().then(function () { return store.get(k); }).catch(quiet),
      new Promise(function (r) { setTimeout(function () { r(null); }, STORE_WAIT); })
    ]);
  }
  var lastStale = 0;
  function ui() { return window.ADG_OFFLINE_UI || null; }
  function serve(rec) {
    lastStale = Date.now();
    try { if (ui()) ui().stale(rec.at); } catch (e) { /* ignore */ }
    var h = new Headers();
    if (rec.ct) h.set('content-type', rec.ct);
    if (rec.cr) h.set('content-range', rec.cr);
    h.set('x-adg-offline', '1');
    return new Response(rec.method === 'HEAD' ? null : rec.body, { status: rec.status, headers: h });
  }
  function friendly(err) {
    if (err && err.name === 'AbortError') return err;
    return new TypeError('Pas de connexion Internet : réessayez quand le réseau est revenu.');
  }
  function fresh() { if (Date.now() - lastStale > 3000) { try { if (ui()) ui().fresh(); } catch (e) { /* ignore */ } } }

  function makeFetch(real, base) {
    return function (input, init) {
      var meta = classify(input, init, base);
      if (!meta) return real(input, init).catch(function (e) { throw friendly(e); });
      var net = real(input, init).then(function (res) { if (res.ok) { save(meta, res.clone()); fresh(); } return res; });
      return lookup(meta.k).then(function (hit) {
        if (!hit) return net.catch(function (e) { throw friendly(e); });
        return Promise.race([
          net.catch(function () { return serve(hit); }),
          new Promise(function (r) { setTimeout(function () { r(serve(hit)); }, SLOW); })
        ]);
      });
    };
  }

  /* ---------- session : l'application démarre aussi sans réseau ---------- */
  function storedSession(key) {
    try {
      var j = JSON.parse(localStorage.getItem(key) || 'null');
      if (j && j.currentSession) j = j.currentSession;
      return j && j.access_token && j.user ? j : null;
    } catch (e) { return null; }
  }
  function patchAuth(c, base) {
    var key = 'sb-' + new URL(base).hostname.split('.')[0] + '-auth-token';
    var og = c.auth.getSession.bind(c.auth);
    c.auth.getSession = function () {
      if (navigator.onLine === false) { var s0 = storedSession(key); if (s0) return Promise.resolve({ data: { session: s0 }, error: null }); }
      var late = new Promise(function (r) { setTimeout(function () { r('timeout'); }, 5000); });
      return Promise.race([og().then(function (r) { return r; }, function () { return 'fail'; }), late]).then(function (r) {
        if (r && typeof r === 'object' && r.data && r.data.session) return r;
        var s = storedSession(key), netProblem = r === 'timeout' || r === 'fail' || (r && r.error);
        if (s && netProblem) return { data: { session: s }, error: null };
        return (r && typeof r === 'object') ? r : { data: { session: null }, error: null };
      });
    };
    c.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') { try { store.clear().catch(quiet); } catch (e) { /* ignore */ } } });
  }

  var orig = SB.createClient;
  try {
    SB.createClient = function (url, key, opts) {
      opts = opts || {}; opts.global = opts.global || {};
      var base = String(url).replace(/\/+$/, '');
      var real = opts.global.fetch || function (a, b) { return window.fetch(a, b); };
      opts.global.fetch = makeFetch(real, base);
      var c = orig.call(SB, url, key, opts);
      try { patchAuth(c, base); } catch (e) { /* l'application reste utilisable en ligne */ }
      return c;
    };
  } catch (e) { /* bibliothèque verrouillée : rien ne change */ }
})();
