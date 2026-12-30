/* Tuile RH : managers et ambassadeurs classés par équipe. L'accès est contrôlé par la base (bureau_rh_equipes).
   bureau.js est isolé : seuls window.sb et window.BU_ME sont accessibles d'ici. */
(function () {
  /* Espace DRH (bureau/drh.js) : il remplace cette tuile pour le DRH. */
  var sc = document.createElement('script'); sc.src = 'drh.js?v=3'; document.body.appendChild(sc);
  var sp = document.createElement('script'); sp.src = 'drh-plus.js?v=2'; document.body.appendChild(sp);
  var data = null, busy = false, denied = null, q = '', last = 0, card = null;
  var ST = { active: 'Actif', approved: 'Validé, à activer', submitted: 'Soumis à la direction', review: 'Dossier à vérifier', kyc: 'Dossier à envoyer', pending: 'Inscription à valider' };
  var RANK = ['active', 'approved', 'submitted', 'review', 'kyc', 'pending'];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function rank(s) { var i = RANK.indexOf(s); return i < 0 ? RANK.length : i; }
  function line(p, n) {
    var st = p.actif === false ? 'Bloqué' : ST[p.stage] || p.stage || '';
    return '<div class="row"><div><b>' + n + '. ' + esc(p.nom || 'Sans nom') + (p.chef ? ' ⭐' : '') + '</b><br><small>' + esc(st) + (p.univ ? ' · ' + esc(p.univ) : '') + (p.tel ? ' · <a href="https://wa.me/' + String(p.tel).replace(/\D/g, '') + '" target="_blank">' + esc(p.tel) + '</a>' : '') + '</small></div></div>';
  }
  function sortAmb(a, b) { return (b.chef ? 1 : 0) - (a.chef ? 1 : 0) || rank(a.stage) - rank(b.stage) || String(a.nom).localeCompare(String(b.nom), 'fr'); }
  function list() {
    var mgrs = data.filter(function (p) { return p.role === 'manager'; }), ambs = data.filter(function (p) { return p.role === 'ambassador'; });
    var f = q.toLowerCase(), match = function (p) { return !f || (p.nom + ' ' + (p.univ || '') + ' ' + (p.tel || '')).toLowerCase().indexOf(f) >= 0; };
    var seen = {}, h = '';
    mgrs.forEach(function (m, i) {
      var team = ambs.filter(function (a) { return !seen[a.id] && m.zones.indexOf(a.uid) >= 0; }).sort(sortAmb);
      team.forEach(function (a) { seen[a.id] = 1; });
      var shown = match(m) ? team : team.filter(match);
      if (!match(m) && !shown.length) return;
      h += '<div class="sec">Manager ' + (i + 1) + ' · ' + team.length + ' ambassadeur(s)</div>' + line(m, i + 1) + '<div style="margin-left:18px">' + (shown.map(function (a, j) { return line(a, j + 1); }).join('') || '<p class="mu">Aucun ambassadeur.</p>') + '</div>';
    });
    var alone = ambs.filter(function (a) { return !seen[a.id] && match(a); }).sort(sortAmb);
    if (alone.length) h += '<div class="sec">Ambassadeurs sans manager (' + alone.length + ')</div>' + alone.map(function (a, j) { return line(a, j + 1); }).join('');
    return h || '<p class="mu">Aucun résultat.</p>';
  }
  function render() {
    var m = data.filter(function (p) { return p.role === 'manager'; }).length;
    card = document.createElement('div');
    card.className = 'card'; card.id = 'rh';
    card.innerHTML = '<h2>Managers & ambassadeurs</h2><p class="mu">' + m + ' manager(s) · ' + (data.length - m) + ' ambassadeur(s)</p><input type="search" placeholder="Rechercher un nom, une zone, un numéro…"><div>' + list() + '</div>';
    var input = card.querySelector('input'), box = card.lastChild;
    input.value = q;
    input.oninput = function () { q = input.value; box.innerHTML = list(); };
  }
  /* La page d'accueil du Bureau est celle qui commence par « Bonjour » */
  function home() {
    var hello = document.querySelector('main#bm .hello');
    return hello && /^Bonjour/.test(hello.textContent) ? hello.closest('main') : null;
  }
  async function tick() {
    var me = window.BU_ME && window.BU_ME();
    if (window.ADG_DRH_ON) return;
    if (!me || !window.sb || denied === me.id || busy || !home()) return;
    if (!data || Date.now() - last > 120000) {
      busy = true;
      var r = await window.sb.rpc('bureau_rh_equipes');
      busy = false;
      if (r.error) { if (/réservé/.test(r.error.message)) denied = me.id; return; }
      last = Date.now(); data = r.data || [];
      if (card) card.remove();
      render();
    }
    var main = home();
    if (main && card && !main.contains(card)) main.appendChild(card);
  }
  setInterval(function () { tick().catch(function () { busy = false; }); }, 1000);
})();
