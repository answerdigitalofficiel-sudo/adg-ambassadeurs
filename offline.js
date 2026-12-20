/* ADG — hors connexion (interface) : petite pastille « Hors connexion · données du … » (l'application reste utilisable avec les dernières données),
   invitation à actualiser au retour du réseau, et écran de secours si l'application n'arrive pas à s'afficher (jamais de page blanche). */
(function () {
  'use strict';
  if (window.ADG_OFFLINE) return;
  window.ADG_OFFLINE = true;
  var PROBE = 'https://kearpnvypzztnnltmrpp.supabase.co/auth/v1/health';
  var ov = null, bar = null, timer = null, staleAt = 0, mode = '';

  function ready(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn); }
  function reachable() { return fetch(PROBE, { mode: 'no-cors', cache: 'no-store' }).then(function () { return true; }, function () { return false; }); }
  function fmt(at) {
    try {
      var d = new Date(at), z = { timeZone: 'Africa/Kinshasa' };
      return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: z.timeZone }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: z.timeZone });
    } catch (e) { return ''; }
  }

  /* ----- pastille ----- */
  function draw() {
    return; /* pastille supprimée */
    ready(function () {
      if (ov) return;
      if (!bar) {
        bar = document.createElement('div');
        bar.style.cssText = 'position:fixed;top:3px;right:3px;z-index:99997;border-radius:10px;padding:1px 6px;color:#fff;font:700 10px/1.5 system-ui,sans-serif;opacity:.85;pointer-events:none;white-space:nowrap';
        bar.onclick = function () { if (mode === 'back') location.reload(); };
        document.body.appendChild(bar);
      }
      if (mode === 'back') { bar.style.background = '#15803d'; bar.style.pointerEvents = 'auto'; bar.style.cursor = 'pointer'; bar.textContent = '↻ en ligne'; bar.title = 'Connexion revenue : toucher pour actualiser'; }
      else { bar.style.background = '#c0392b'; bar.style.pointerEvents = 'none'; bar.textContent = '📴 off'; bar.title = 'Hors connexion' + (staleAt ? ' · données du ' + fmt(staleAt) : ''); }
    });
  }
  function hide() { mode = ''; staleAt = 0; if (bar) { bar.remove(); bar = null; } }

  window.ADG_OFFLINE_UI = {
    stale: function (at) { staleAt = staleAt ? Math.min(staleAt, at) : at; if (mode !== 'back') mode = 'off'; draw(); },
    fresh: function () { if (mode === 'off' && navigator.onLine !== false) hide(); }
  };
  window.addEventListener('offline', function () { mode = 'off'; draw(); });
  window.addEventListener('online', function () { if (mode === 'off') { mode = 'back'; draw(); } });
  if (navigator.onLine === false) { mode = 'off'; draw(); }

  /* ----- écran de secours : seulement si l'application n'a rien pu afficher ----- */
  function showScreen(why) {
    ready(function () {
      if (ov) return;
      ov = document.createElement('div'); ov.id = 'adgOffline';
      ov.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#0b1f3c;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;font-family:system-ui,sans-serif';
      ov.innerHTML = '<div style="font-size:54px">📴</div><div style="font-size:22px;font-weight:700">ADG n’a pas pu s’afficher</div>' +
        '<div style="max-width:320px;line-height:1.5;opacity:.85">' + why + '</div>' +
        '<button id="adgOffRetry" style="border:0;border-radius:50px;padding:14px 26px;font-size:16px;font-weight:700;background:#a3e635;color:#0b1f3c;cursor:pointer;width:auto">🔄 Réessayer</button>' +
        '<div id="adgOffMsg" style="font-size:13px;opacity:.7;min-height:18px"></div>';
      document.body.appendChild(ov);
      document.getElementById('adgOffRetry').onclick = retry;
      clearInterval(timer); timer = setInterval(retry, 8000);
    });
  }
  function retry() {
    var m = document.getElementById('adgOffMsg'); if (m) m.textContent = 'Vérification…';
    reachable().then(function (ok) {
      if (ok) { clearInterval(timer); location.reload(); }
      else { var x = document.getElementById('adgOffMsg'); if (x) x.textContent = 'Toujours pas de réseau.'; }
    });
  }
  var t0 = Date.now(), wd = setInterval(function () {
    var age = Date.now() - t0, a = document.getElementById('app');
    if (age > 90000 || (a && a.children.length)) return clearInterval(wd);
    if (!document.body || !a) return;
    var splashGone = !document.getElementById('splash');
    if ((splashGone && age > 2500) || age > 20000) {
      clearInterval(wd);
      showScreen(window.supabase
        ? 'Un problème est survenu au démarrage. Appuyez sur Réessayer.'
        : 'L’application n’a pas pu charger ses composants. Ouvrez-la une première fois avec Internet, puis elle fonctionnera aussi sans réseau.');
    }
  }, 1000);
})();
