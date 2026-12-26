/* Direction : chaque indicateur de l'accueil ouvre son détail. */
(function () {
  var css = document.createElement('style');
  css.textContent = '.kpi{cursor:pointer}#kd{position:fixed;inset:0;z-index:999;background:var(--bg);color:var(--tx);overflow:auto;padding:16px}';
  document.head.appendChild(css);
  function close() { var o = document.getElementById('kd'); if (o) o.remove(); }
  function day(d) { return d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : ''; }
  function ambName(id) {
    var a = D.ambs.filter(function (x) { return x.id === id; })[0];
    return a ? a.full_name : (id ? 'Ambassadeur' : 'Client direct');
  }
  function sale(s) {
    return '<div class="row"><div><b>' + esc(s.client_name || 'Client') + '</b><br><small>' + esc(usd(+s.amount || 0)) + ' · ' + esc(s.payment_method || '') + '<br>' + esc(s.client_phone || '') + '<br>Par : ' + esc(ambName(s.ambassador_id)) + '<br>Enregistrée : ' + day(s.created_at) + (s.validated_at ? '<br>Validée : ' + day(s.validated_at) : '') + '</small></div></div>';
  }
  function person(a) {
    return '<div class="row"><div><b>' + esc(a.full_name) + '</b><br><small>' + esc(a.phone || '') + ' · ' + esc(stageTxt[a.stage] || 'Candidat manager') + '<br>Inscrit : ' + day(a.created_at) + '</small></div>' + (a.stage ? '<div class="acts"><button class="s" data-kyc="' + esc(a.id) + '">Voir le dossier</button></div>' : '') + '</div>';
  }
  function show(label) {
    var val = D.sales.filter(function (s) { return s.status === 'validated'; });
    var now = mk(new Date()), list, render = sale, go = 'sales', status = 'validated';
    if (label === 'Ventes à valider') { list = D.sales.filter(function (s) { return s.status === 'pending'; }); status = 'pending'; }
    else if (label === 'Ventes validées' || label === 'Montant validé') list = val;
    else if (label === 'Via ambassadeurs') list = val.filter(function (s) { return s.ambassador_id; });
    else if (label === 'Ventes validées ce mois') list = val.filter(function (s) { return mk(s.validated_at || s.created_at) === now; });
    else if (label === 'Ambassadeurs actifs') { list = D.ambs.filter(function (a) { return a.stage === 'active'; }); render = person; go = 'ambs'; }
    else if (label === 'Ambassadeurs à valider') {
      list = D.ambs.filter(function (a) { return a.stage === 'submitted' || ((a.stage === 'pending' || a.stage === 'review') && !hasMgr(a)); }).concat(D.cands);
      render = person; go = 'ambs';
    } else return;
    close();
    var total = list.reduce(function (t, s) { return t + (+s.amount || 0); }, 0);
    var o = document.createElement('div');
    o.id = 'kd';
    o.innerHTML = '<button class="s" data-close>‹ Retour</button><h2>' + esc(label) + ' (' + list.length + ')</h2>' + (go === 'sales' ? '<p class="mu">Total : ' + esc(usd(total)) + '</p>' : '') + '<button class="ok" data-go>' + (go === 'sales' ? 'Ouvrir les ventes' : 'Ouvrir l’équipe pour valider') + '</button><div class="card" style="margin-top:12px">' + (list.map(render).join('') || '<p class="mu">Rien pour le moment.</p>') + '</div>';
    o.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      close();
      if (b.hasAttribute('data-kyc')) viewKyc(b.getAttribute('data-kyc'));
      else if (b.hasAttribute('data-go')) {
        tab = go;
        if (go === 'sales') { F.status = status; F.amb = ''; }
        renderAdmin();
      }
    });
    document.documentElement.appendChild(o);
  }
  document.addEventListener('click', function (e) {
    if (window.BU || typeof me === 'undefined' || !me || me.role !== 'admin' || !e.target.closest) return;
    var tile = e.target.closest('#mk .mk-t'), kpi = e.target.closest('.kpi');
    var small = kpi && kpi.querySelector('small');
    var label = tile ? (tile.getAttribute('data-mk') || '').replace(/^b:/, '') : small ? small.textContent.trim() : '';
    if (label) show(label);
  }, true);
})();
