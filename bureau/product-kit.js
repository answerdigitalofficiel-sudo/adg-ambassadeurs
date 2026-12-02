/* ADG Bureau — kit à insérer dans CHAQUE produit (cahier numérique, etc.) : abonnés, fréquence d'utilisation et bouton d'aide.
   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
   <script src="https://answerdigitalofficiel-sudo.github.io/adg-ambassadeurs/bureau/product-kit.js"></script>
   <script>
     const adg = ADG_KIT.init({ product: 'Cahier numérique' });
     // à l'inscription / au paiement de l'abonnement :
     adg.registerSubscriber({ name, email, phone, starts: '2026-12-02', ends: '2027-01-02' });
     // à chaque ouverture de l'application (un jour d'utilisation compté par jour) :
     adg.touch();
   </script> */
(function () {
  const W = window, K = (W.ADG_KIT = {});
  const URL = 'https://kearpnvypzztnnltmrpp.supabase.co', KEY = 'sb_publishable_whfpzyuXH1Qup_q2h5wPdg_QY9uKqpA';
  let sb, product = '', sub = null, who = { name: '', email: '', phone: '' };
  const ls = { g: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, s: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignoré */ } } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PROBLEMS = [
    ['Je n\u2019arrive pas à me connecter', 'Je n\u2019arrive pas à me connecter à mon compte.'],
    ['Mon abonnement ou mon paiement', 'J\u2019ai une question sur mon abonnement ou mon paiement.'],
    ['Mes données ou mes notes ont disparu', 'Certaines de mes données ont disparu.'],
    ['L\u2019application est lente ou plante', 'L\u2019application est lente ou se ferme toute seule.'],
    ['Je veux un conseil pour l\u2019utiliser', 'J\u2019aimerais de l\u2019aide pour bien utiliser l\u2019application.'],
    ['Autre préoccupation', '']
  ];
  K.init = function (o) {
    product = o.product || 'Produit ADG'; sb = o.client || W.supabase.createClient(o.url || URL, o.key || KEY);
    sub = ls.g('adg_sub_' + product); try { who = Object.assign(who, JSON.parse(ls.g('adg_who_' + product) || '{}')); } catch (e) { /* ignoré */ }
    if (o.button !== false) mount();
    return K;
  };
  K.registerSubscriber = async function (p) {
    const { data, error } = await sb.rpc('bureau_register_subscriber', { p_product: product, p_name: p.name || '', p_email: p.email, p_phone: p.phone || '', p_starts: p.starts || null, p_ends: p.ends || null });
    if (error) throw error; sub = data; who = { name: p.name || '', email: p.email, phone: p.phone || '' };
    ls.s('adg_sub_' + product, sub); ls.s('adg_who_' + product, JSON.stringify(who)); return sub;
  };
  K.touch = async function () { if (!sub) return; const k = 'adg_touch_' + product + new Date().toDateString(); if (ls.g(k)) return; ls.s(k, '1'); try { await sb.rpc('bureau_touch_usage', { p_sub: sub }); } catch (e) { /* ignoré */ } };
  K.openSupport = function () {
    const m = document.createElement('div'); m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px;font-family:system-ui,sans-serif';
    const lastT = ls.g('adg_tk_' + product);
    m.innerHTML = `<div style="background:#fff;color:#0b1f3c;border-radius:16px;padding:18px;max-width:440px;width:100%;max-height:92vh;overflow:auto"><h3 style="margin:0 0 6px">💬 Besoin d\u2019aide ?</h3><p style="margin:0 0 10px;font-size:14px;color:#475569">Choisissez votre situation ou écrivez votre préoccupation : notre équipe clientèle vous répond.</p><div id="adgAns"></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">${PROBLEMS.map((p, i) => `<button type="button" data-i="${i}" style="border:1px solid #cbd5e1;background:#f8fafc;border-radius:20px;padding:6px 10px;font-size:13px;cursor:pointer">${esc(p[0])}</button>`).join('')}</div>
      <form id="adgF"><input id="adgN" placeholder="Votre nom" value="${esc(who.name)}" style="width:100%;padding:10px;margin-bottom:6px;border:1px solid #cbd5e1;border-radius:10px"><input id="adgE" type="email" placeholder="Votre email" value="${esc(who.email)}" required style="width:100%;padding:10px;margin-bottom:6px;border:1px solid #cbd5e1;border-radius:10px"><input id="adgP" type="tel" placeholder="Votre numéro de téléphone" value="${esc(who.phone)}" style="width:100%;padding:10px;margin-bottom:6px;border:1px solid #cbd5e1;border-radius:10px">
      <textarea id="adgM" rows="4" required placeholder="Décrivez votre préoccupation…" style="width:100%;padding:10px;margin-bottom:6px;border:1px solid #cbd5e1;border-radius:10px;font-family:inherit"></textarea><p id="adgR" style="margin:0 0 6px;font-size:14px"></p>
      <button id="adgB" style="width:100%;padding:12px;border:0;border-radius:10px;background:#a3e635;color:#0b1f3c;font-weight:700;font-size:15px;cursor:pointer">Envoyer</button><button type="button" id="adgX" style="width:100%;padding:10px;margin-top:6px;border:1px solid #cbd5e1;background:#fff;border-radius:10px;cursor:pointer">Fermer</button></form></div>`;
    document.body.appendChild(m); let cat = '';
    const q = s => m.querySelector(s);
    m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const p = PROBLEMS[+b.dataset.i]; cat = p[0]; q('#adgM').value = p[1]; q('#adgM').focus(); });
    q('#adgX').onclick = () => m.remove();
    if (lastT) sb.rpc('bureau_ticket_status', { p_id: lastT }).then(r => { const d = r.data; if (d && d.answer) q('#adgAns').innerHTML = `<div style="background:#ecfccb;border-radius:10px;padding:10px;margin-bottom:10px;font-size:14px"><b>Réponse de notre équipe :</b><br>${esc(d.answer)}</div>`; else if (d && d.status === 'open') q('#adgAns').innerHTML = '<div style="background:#fef9c3;border-radius:10px;padding:10px;margin-bottom:10px;font-size:14px">Votre dernière préoccupation est en cours de traitement. Merci de votre patience.</div>'; });
    q('#adgF').onsubmit = async e => {
      e.preventDefault(); const b = q('#adgB'); b.disabled = true; b.textContent = 'Envoi…';
      const { data, error } = await sb.rpc('bureau_submit_ticket', { p_product: product, p_sub: sub, p_name: q('#adgN').value, p_email: q('#adgE').value, p_phone: q('#adgP').value, p_category: cat, p_message: q('#adgM').value });
      if (error) { q('#adgR').style.color = '#dc2626'; q('#adgR').textContent = error.message; b.disabled = false; b.textContent = 'Envoyer'; return; }
      ls.s('adg_tk_' + product, data.id); who = { name: q('#adgN').value, email: q('#adgE').value, phone: q('#adgP').value }; ls.s('adg_who_' + product, JSON.stringify(who));
      q('#adgF').innerHTML = `<p style="font-size:15px;line-height:1.5">💚 ${esc(data.message)}</p><button type="button" id="adgX2" style="width:100%;padding:12px;border:0;border-radius:10px;background:#a3e635;color:#0b1f3c;font-weight:700;cursor:pointer">Fermer</button>`; q('#adgX2').onclick = () => m.remove();
    };
  };
  function mount() {
    if (document.getElementById('adgHelp')) return; const b = document.createElement('button'); b.id = 'adgHelp'; b.textContent = '💬 Aide'; b.setAttribute('aria-label', 'Besoin d\u2019aide ?');
    b.style.cssText = 'position:fixed;right:12px;bottom:80px;z-index:9999;border:0;border-radius:24px;padding:10px 16px;background:#0b1f3c;color:#a3e635;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer';
    b.onclick = K.openSupport; document.body.appendChild(b);
  }
})();
