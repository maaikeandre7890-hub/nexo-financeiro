// Liga o Dark Smart OS ao banco próprio (Supabase) e à IA (Vercel). A chave abaixo é pública por natureza: quem protege os dados é o login e as regras do banco.
(() => {
'use strict';
const URL_SB = 'https://vqvfxuzhuwuneazbcapf.supabase.co', CHAVE = 'sb_publishable_NxlszbHCo_n-qkz_j-Cqlw_79WahZcr';
const sb = window.supabase.createClient(URL_SB, CHAVE), $ = s => document.querySelector(s);
const tela = $('#entrar'), form = $('#entrar form'), msg = $('#ent-msg'); let modo = 'entrar', dentro = false;
const MODOS = {
  entrar: ['Entrar', 'Use o e-mail autorizado da loja.', 'Entrar', 1, 1],
  criar: ['Criar acesso', 'Só o e-mail autorizado da loja consegue criar.', 'Criar acesso', 1, 1],
  esqueci: ['Recuperar senha', 'Você recebe um link no e-mail para criar outra senha.', 'Enviar link', 1, 0],
  nova: ['Nova senha', 'Crie a senha que você vai usar daqui em diante.', 'Salvar senha', 0, 1],
};
function mostra(m, aviso = '', ruim) {
  modo = m; const [t, s, b, e, p] = MODOS[m]; tela.hidden = false; $('#app').hidden = true; $('#ent-t').textContent = t; $('#ent-s').textContent = s; $('#ent-b').textContent = b;
  $('#ent-le').hidden = !e; $('#ent-ls').hidden = !p; form.email.required = !!e; form.senha.required = !!p; form.senha.minLength = m === 'entrar' ? 1 : 10; form.senha.autocomplete = m === 'entrar' ? 'current-password' : 'new-password';
  $('#ent-d').hidden = m !== 'criar' && m !== 'nova'; msg.textContent = aviso; msg.className = aviso ? (ruim ? 'erro' : 'ent-ok') : ''; document.querySelectorAll('#entrar [data-m]').forEach(x => { x.hidden = x.dataset.m === m || m === 'nova'; });
}
document.querySelectorAll('#entrar [data-m]').forEach(b => { b.onclick = () => mostra(b.dataset.m); });
const erroPt = e => { const t = `${e?.code || ''} ${e?.message || ''}`; return /invalid_credentials|Invalid login/i.test(t) ? 'E-mail ou senha não conferem. Se é a primeira vez, toque em Criar acesso.' : /not_confirmed|not confirmed/i.test(t) ? 'Falta confirmar o e-mail. Abra a mensagem que chegou na sua caixa de entrada.' : /Database error|nao autorizado|unexpected_failure/i.test(t) ? 'Este e-mail não está autorizado a criar acesso.' : /weak|at least|password/i.test(t) ? 'Escolha uma senha mais forte, com 10 caracteres ou mais.' : /rate|429/i.test(t) ? 'Muitas tentativas. Espere alguns minutos e tente de novo.' : 'Não consegui conectar. Confira a internet e tente de novo.'; };
form.addEventListener('submit', async ev => {
  ev.preventDefault(); const b = $('#ent-b'); b.disabled = true; msg.textContent = ''; msg.className = ''; const email = form.email.value.trim().toLowerCase(), password = form.senha.value, volta = { emailRedirectTo: location.origin };
  try {
    if (modo === 'entrar') { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; await abre(); }
    if (modo === 'criar') { const { data, error } = await sb.auth.signUp({ email, password, options: volta }); if (error) throw error; form.senha.value = ''; if (data.session) await abre(); else mostra('entrar', 'Enviamos um e-mail. Toque no link dele para confirmar e depois volte aqui para entrar.'); }
    if (modo === 'esqueci') { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin }); if (error) throw error; mostra('entrar', 'Se este e-mail tiver acesso, o link chega em instantes.'); }
    if (modo === 'nova') { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; form.senha.value = ''; await abre(); }
  } catch (e) { msg.textContent = erroPt(e); msg.className = 'erro'; }
  b.disabled = false;
});
async function abre() {
  if (dentro) return; const { data, error } = await sb.rpc('sou_da_equipe');
  if (error) { mostra('entrar', 'Não consegui conectar ao banco. Tente de novo em instantes.', 1); return; }
  if (!data) { await sb.auth.signOut(); mostra('entrar', 'Este e-mail não está autorizado.', 1); return; }
  dentro = true; form.reset(); tela.hidden = true; $('#app').hidden = false; const s = document.createElement('script'); s.src = 'app.js'; document.body.append(s);
}

/* ---------- dados ---------- */
let mapa = new Map(), rev = 0, carregado = false, lendo = null; const ouve = [];
const falha = (e, st) => Object.assign(new Error(e?.message || 'falhou'), { code: !st || st >= 500 ? 'unavailable' : e?.code || 'erro' });
const foto = c => ({ docs: [...mapa.values()].filter(r => r.col === c).map(r => ({ id: r.id, data: () => r.dados, exists: true })), metadata: { fromCache: false } });
const avisa = c => { if (carregado) ouve.forEach(o => { if (!c || o.c === c) o.f(foto(o.c)); }); };
const guarda = r => { const k = r.col + '/' + r.id, v = mapa.get(k); if (v && Date.parse(v.mexido) > Date.parse(r.mexido)) return; mapa.set(k, r); rev++; avisa(r.col); };
const tira = (col, id) => { if (mapa.delete(col + '/' + id)) { rev++; avisa(col); } };
async function le() {
  for (let t = 0; t < 4; t++) {
    const ini = rev, m = new Map();
    for (let de = 0; ; de += 1000) { const { data, error, status } = await sb.from('registros').select('col,id,dados,mexido').order('col').order('id').range(de, de + 999); if (error) throw falha(error, status); data.forEach(r => m.set(r.col + '/' + r.id, r)); if (data.length < 1000) break; }
    if (ini !== rev && t < 3) continue; // alguém gravou durante a leitura: lê de novo
    mapa = m; carregado = true; avisa(); return;
  }
}
const recarrega = () => lendo || (lendo = le().catch(e => { if (!carregado) ouve.forEach(o => o.e?.(e)); setTimeout(recarrega, 5000); }).finally(() => { lendo = null; }));
let ligado = false;
function liga() {
  if (ligado) return; ligado = true; recarrega();
  sb.channel('registros').on('postgres_changes', { event: '*', schema: 'public', table: 'registros' }, p => p.eventType === 'DELETE' ? tira(p.old.col, p.old.id) : p.new.dados ? guarda(p.new) : recarrega()).subscribe(s => { if (s === 'SUBSCRIBED' && carregado) recarrega(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recarrega(); }); addEventListener('online', recarrega);
}
const db = {
  collection: c => ({ onSnapshot: (f, e) => { ouve.push({ c, f, e }); if (carregado) f(foto(c)); liga(); } }),
  doc: p => { const [col, id] = p.split('/'); return {
    set: async o => { const r = { col, id, dados: o, mexido: new Date().toISOString() }, { error, status } = await sb.from('registros').upsert(r); if (error) throw falha(error, status); guarda(r); },
    delete: async () => { const { error, status } = await sb.from('registros').delete().eq('col', col).eq('id', id); if (error) throw falha(error, status); tira(col, id); },
  }; },
};

/* ---------- fotos, arquivos e IA ---------- */
const VAZIO = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=', links = {};
window.srcFoto = id => {
  const l = links[id]; if (l?.u && l.ate > Date.now()) return l.u; if (l?.indo) return VAZIO; links[id] = { indo: 1 };
  sb.storage.from('fotos').createSignedUrl(id, 3600).then(({ data }) => { if (!data) { delete links[id]; return; } links[id] = { u: data.signedUrl, ate: Date.now() + 3e6 }; document.querySelectorAll('img[data-foto]').forEach(i => { if (i.dataset.foto === id) i.src = data.signedUrl; }); });
  return VAZIO;
};
const assets = {
  upload: async b => { const id = crypto.randomUUID() + '.jpg', { error } = await sb.storage.from('fotos').upload(id, b, { contentType: 'image/jpeg' }); if (error) throw error; return { id }; },
  delete: async id => { const { error } = await sb.storage.from('fotos').remove([id]); if (error) throw error; },
};
const downloads = { save: async ({ filename, data }) => { const a = document.createElement('a'), u = URL.createObjectURL(data); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } };
const em64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
const sample = async (hist, { signal, onText, images = [] } = {}) => {
  const { data: { session } } = await sb.auth.getSession(); let text = '';
  const r = await fetch('/api/auxiliar', { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (session?.access_token || '') }, body: JSON.stringify({ hist, fotos: await Promise.all(images.map(em64)) }) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error('ia'), { code: j.erro || 'erro' }); }
  const l = r.body.getReader(), d = new TextDecoder(); let corte = false;
  try { for (;;) { const { done, value } = await l.read(); if (done) break; text += d.decode(value, { stream: true }); if (text.includes('\u0000')) { corte = true; text = text.replace(/\u0000/g, ''); } onText?.({ text }); } } catch (e) { throw Object.assign(e, { text }); }
  if (!text) throw new Error('vazio'); return { text, truncated: corte, sources: [] };
};
sample.limits = async () => ({ images: true, webSearch: false });
const M = { db, assets, downloads, sample };
window.claude = { use: async n => M[n] || null };
window.sairDaConta = async () => { await sb.auth.signOut({ scope: 'local' }); location.replace(location.pathname); };

/* ---------- entrada ---------- */
let rec = /type=recovery/.test(location.hash); const errLink = /error_code=/.test(location.hash);
sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { rec = true; mostra('nova'); } if (ev === 'SIGNED_OUT' && dentro) location.reload(); });
sb.auth.getSession().then(({ data }) => { if (errLink) history.replaceState(null, '', location.pathname); if (rec && data.session) return mostra('nova'); if (data.session) return abre(); mostra('entrar', errLink ? 'Este link venceu ou já foi usado. Tente entrar com a sua senha.' : '', errLink); });
})();
