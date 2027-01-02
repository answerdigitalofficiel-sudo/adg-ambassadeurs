/* Demande un nouveau mot de passe quand le compte a un mot de passe temporaire. */
(function () {
  async function check() {
    if (document.getElementById('mdp')) return;
    var r = await sb.auth.getUser();
    var u = r.data && r.data.user;
    if (!u || !u.user_metadata || !u.user_metadata.must_change_password) return;
    var o = document.createElement('div');
    o.id = 'mdp';
    o.style.cssText = 'position:fixed;inset:0;z-index:2000;background:rgba(11,31,60,.9);display:flex;align-items:center;justify-content:center;padding:20px';
    o.innerHTML = '<div style="background:#fff;color:#0b1f3c;border-radius:16px;padding:20px;width:100%;max-width:360px">' +
      '<h2 style="margin-top:0">🔐 Changez votre mot de passe</h2><p>Vous utilisez un mot de passe temporaire. Choisissez-en un nouveau, connu de vous seul (8 caractères minimum).</p>' +
      '<input id="mdp1" type="password" placeholder="Nouveau mot de passe" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:12px;margin-bottom:8px">' +
      '<input id="mdp2" type="password" placeholder="Répétez le mot de passe" autocomplete="new-password" style="width:100%;box-sizing:border-box;padding:12px;margin-bottom:8px">' +
      '<p id="mdpe" style="color:#dc2626;min-height:1em"></p>' +
      '<button id="mdpb" type="button" style="width:100%;padding:13px;border:0;border-radius:12px;background:#a3e635;font-weight:700">Enregistrer</button></div>';
    document.documentElement.appendChild(o);
    var err = o.querySelector('#mdpe'), b = o.querySelector('#mdpb');
    b.onclick = async function () {
      var a = o.querySelector('#mdp1').value, c = o.querySelector('#mdp2').value;
      if (a.length < 8) { err.textContent = 'Au moins 8 caractères.'; return; }
      if (a !== c) { err.textContent = 'Les deux mots de passe sont différents.'; return; }
      b.disabled = true;
      var x = await sb.auth.updateUser({ password: a, data: { must_change_password: false } });
      if (x.error) { err.textContent = x.error.message; b.disabled = false; return; }
      o.remove();
      alert('Mot de passe modifié ✅');
    };
  }
  function run() { check().catch(function () {}); }
  sb.auth.onAuthStateChange(function () { setTimeout(run, 0); });
  setInterval(run, 30000);
  run();
})();

/* Onglet « Cahier numérique » */
(function () { var s = document.createElement('script'); s.src = 'cahier.js?v=1'; document.body.appendChild(s); })();
