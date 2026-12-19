/* ADG — mode hors connexion : écran clair si l'application est ouverte sans réseau, bandeau si le réseau tombe en cours d'utilisation,
   rechargement automatique au retour du réseau. Les données (Supabase) restent indisponibles sans Internet. */
(function () {
  'use strict';
  if (window.ADG_OFFLINE) return;
  window.ADG_OFFLINE = true;
  var PROBE = 'https://kearpnvypzztnnltmrpp.supabase.co/auth/v1/health';
  var ov = null, bar = null, timer = null;

  function ready(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn); }
  // Vrai test du réseau : une requête qui aboutit (même sans lire la réponse) prouve que Internet répond
  function reachable() { return fetch(PROBE, { mode: 'no-cors', cache: 'no-store' }).then(function () { return true; }, function () { return false; }); }

  function showScreen() {
    ready(function () {
      if (ov) return;
      ov = document.createElement('div'); ov.id = 'adgOffline';
      ov.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#0b1f3c;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;font-family:system-ui,sans-serif';
      ov.innerHTML = '<div style="font-size:54px">📴</div><div style="font-size:22px;font-weight:700">Vous êtes hors connexion</div>' +
        '<div style="max-width:320px;line-height:1.5;opacity:.85">ADG s’est ouvert, mais vos données, vos selfies et vos appels demandent Internet. Dès que le réseau revient, l’application se recharge toute seule.</div>' +
        '<button id="adgOffRetry" style="border:0;border-radius:50px;padding:14px 26px;font-size:16px;font-weight:700;background:#a3e635;color:#0b1f3c;cursor:pointer;width:auto">🔄 Réessayer</button>' +
        '<div id="adgOffMsg" style="font-size:13px;opacity:.7;min-height:18px"></div>';
      document.body.appendChild(ov);
      document.getElementById('adgOffRetry').onclick = retry;
      clearInterval(timer); timer = setInterval(retry, 8000);
    });
  }
  function retry() {
    var m = document.getElementById('adgOffMsg'); if (m) m.textContent = 'Vérification du réseau…';
    reachable().then(function (ok) {
      if (ok) { clearInterval(timer); location.reload(); }
      else { var x = document.getElementById('adgOffMsg'); if (x) x.textContent = 'Toujours pas de réseau.'; }
    });
  }

  function showBar() {
    ready(function () {
      if (bar || ov) return;
      bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99997;background:#c0392b;color:#fff;padding:8px 12px;text-align:center;font:600 14px system-ui,sans-serif';
      bar.textContent = '📴 Hors connexion : certaines actions sont indisponibles';
      document.body.appendChild(bar);
    });
  }
  function hideBar() { if (bar) { bar.remove(); bar = null; } }

  window.addEventListener('offline', function () { if (!ov) showBar(); });
  window.addEventListener('online', function () { hideBar(); if (ov) retry(); });

  if (navigator.onLine === false) showScreen();
})();
