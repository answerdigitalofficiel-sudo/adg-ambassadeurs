/* ADG — Journal d'activité (espace administration) : tout ce qui se passe dans l'application, classé par jour et par catégorie. */
(function () {
  var st = { period: '7', cat: '', actor: '', q: '', rows: [], total: 0, cats: [], off: 0, open: {} };
  var $j = function () { return document.getElementById('jr'); };
  var COL = ['#0e7490', '#16a34a', '#d97706', '#7c3aed', '#dc2626', '#0369a1', '#be185d', '#4d7c0f', '#b45309', '#475569'];
  var color = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return COL[h % COL.length]; };
  var T = function (d) { return new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
  var D = function (d) { return new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  function from() { var p = st.period; if (p === 'all') return null; var d = new Date(); if (p === '0') d.setHours(0, 0, 0, 0); else d.setTime(d.getTime() - (+p) * 864e5); return d.toISOString(); }
  function load(more) {
    if (more) st.off += 100; else { st.off = 0; st.open = {}; }
    var f = from();
    return Promise.all([
      sb.rpc('activity_feed', { p_from: f, p_to: null, p_category: st.cat || null, p_actor: st.actor || null, p_search: st.q || null, p_limit: 100, p_offset: st.off }),
      sb.rpc('activity_categories', { p_from: f })
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      var rows = r[0].data || []; st.rows = more ? st.rows.concat(rows) : rows; st.total = rows.length ? +rows[0].total : (more ? st.total : 0); st.cats = r[1].data || []; draw();
    }).catch(function (e) { var b = $j(); if (b) b.innerHTML = '<p class="err">' + esc(e.message || 'Journal indisponible') + '</p>'; });
  }
  function val(v) { if (v === null || v === undefined) return '∅'; var s = typeof v === 'object' ? JSON.stringify(v) : String(v); return esc(s.length > 220 ? s.slice(0, 220) + '…' : s); }
  function details(r) {
    var d = r.details || {}, keys = Object.keys(d); if (!keys.length) return '<small class="mu">Pas de détail.</small>';
    return keys.map(function (k) {
      var x = d[k];
      var t = r.action === 'update' && x && typeof x === 'object' && 'apres' in x ? val(x.avant) + ' → <b>' + val(x.apres) + '</b>' : val(x);
      return '<div style="display:flex;gap:8px;padding:2px 0;border-bottom:1px dashed var(--bd)"><span class="mu" style="min-width:34%;word-break:break-word">' + esc(k) + '</span><span style="word-break:break-word">' + t + '</span></div>';
    }).join('');
  }
  function draw() {
    var b = $j(); if (!b) return;
    var per = [['0', 'Aujourd\u2019hui'], ['7', '7 derniers jours'], ['30', '30 derniers jours'], ['all', 'Tout']];
    var h = '<h2>📜 Journal d\u2019activité</h2><p class="mu" style="margin:0 0 8px"><small>Tout ce qui se passe dans l\u2019application, du plus récent au plus ancien. Touchez une ligne pour voir le détail. Pour les salons de département et les préoccupations clients, seuls le fait, l\u2019auteur et l\u2019heure sont affichés (pas le contenu).</small></p>';
    h += '<div class="grid" style="margin-bottom:8px"><select data-k="period" onchange="ADG_JR.set(this.dataset.k,this.value)">' + per.map(function (p) { return '<option value="' + p[0] + '"' + (st.period === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select><input data-k="actor" placeholder="Personne…" value="' + esc(st.actor) + '" onchange="ADG_JR.set(this.dataset.k,this.value)"><input data-k="q" placeholder="Rechercher un mot, un nom, un montant…" value="' + esc(st.q) + '" onchange="ADG_JR.set(this.dataset.k,this.value)"></div>';
    var all = st.cats.reduce(function (a, c) { return a + (+c.n); }, 0);
    h += '<div class="acts" style="margin-bottom:10px"><button class="' + (st.cat ? 's' : 'ok') + '" data-k="cat" data-v="" onclick="ADG_JR.set(this.dataset.k,this.dataset.v)">Tout (' + all + ')</button>' + st.cats.map(function (c) { return '<button class="' + (st.cat === c.category ? 'ok' : 's') + '" data-k="cat" data-v="' + esc(c.category) + '" onclick="ADG_JR.set(this.dataset.k,this.dataset.v)">' + esc(c.category) + ' (' + c.n + ')</button>'; }).join('') + '</div>';
    var day = '', rows = st.rows.map(function (r, i) {
      var dk = D(r.at), head = dk !== day ? '<div style="margin:14px 0 4px;font-weight:700;text-transform:capitalize">' + dk + '</div>' : ''; day = dk;
      return head + '<div class="row" style="align-items:flex-start;cursor:pointer" data-i="' + i + '" onclick="ADG_JR.toggle(this.dataset.i)"><div style="min-width:0"><small class="mu">' + T(r.at) + '</small> <b>' + esc(r.actor_name || 'Système') + '</b>' + (r.actor_role ? ' <small class="mu">' + esc(r.actor_role) + '</small>' : '') + ' <span class="tag" style="background:' + color(r.category) + '">' + esc(r.category) + '</span> <small class="mu">' + esc(r.action) + '</small><br>' + esc(r.summary || '') + (st.open[i] ? '<div class="box" style="margin-top:6px;font-size:12px">' + details(r) + '</div>' : '') + '</div></div>';
    }).join('');
    h += '<p class="mu" style="margin:0 0 4px"><small>' + st.total + ' événement(s) pour ces filtres · ' + st.rows.length + ' affiché(s)</small></p>' + (rows || '<p class="mu">Rien pour ces filtres.</p>');
    if (st.rows.length < st.total) h += '<button class="s" style="width:100%;margin-top:10px" onclick="ADG_JR.more()">Voir plus (' + (st.total - st.rows.length) + ' restants)</button>';
    b.innerHTML = h;
  }
  window.ADG_JR = {
    html: function () { return '<div class="card" id="jr"><p class="mu">Chargement…</p></div>'; },
    mount: function () { load(); },
    set: function (k, v) { st[k] = v; load(); },
    more: function () { load(true); },
    toggle: function (i) { st.open[i] = !st.open[i]; draw(); }
  };
})();
