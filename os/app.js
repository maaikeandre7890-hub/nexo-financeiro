{
'use strict';
/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = n => `<svg class="i" aria-hidden="true"><use href="#${n}"/></svg>`;
const din = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = s => { s = String(s ?? '').replace(/[^\d,.-]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return Math.round((parseFloat(s) || 0) * 100) / 100; };
const mos = v => v || v === 0 ? Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';
const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const br = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '';
const curta = s => br(s).slice(0, 5);
const somaDias = (s, n) => { const [a, m, d] = s.split('-').map(Number); return dia(new Date(a, m - 1, d + n)); };
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fone = s => { const d = String(s || '').replace(/\D/g, ''); return d.length < 10 ? '' : d.length > 11 && d.startsWith('55') ? d : '55' + d; };
const srcF = f => window.srcFoto ? window.srcFoto(f) : '/_blob/' + f;
const zap = (f, t) => `https://wa.me/${fone(f)}?text=${encodeURIComponent(t)}`;
let tt; const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('v'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('v'), 2800); };

/* ---------- dados ---------- */
const COLS = ['clientes', 'os', 'aparelhos', 'pecas', 'servicos', 'caixa', 'guias', 'conf'];
const vazio = () => Object.fromEntries(COLS.map(c => [c, []]));
const REAL = vazio(), OK = {}; let D = REAL, DEMO = false, db = null, banco = 'abrindo';
const achar = (c, id) => D[c].find(x => x.id === id);
const loja = () => achar('conf', 'loja') || {};
const pronto = () => DEMO || COLS.every(c => OK[c]);
const filas = {};
async function gravar(col, obj) {
  const o = JSON.parse(JSON.stringify({ ...obj, id: obj.id || novoId(), mexido: new Date().toISOString() }));
  if (DEMO) { D[col] = [...D[col].filter(x => x.id !== o.id), o]; agendar(); return o; }
  if (!db || !pronto()) { toast('Ainda sem conexão com os dados. Tente de novo em instantes.'); throw new Error('sem banco'); }
  const k = col + '/' + o.id, vai = () => db.doc(k).set(o);
  // uma gravação por vez em cada registro
  filas[k] = (filas[k] || Promise.resolve()).catch(() => {}).then(() => vai().catch(e => e.code === 'unavailable' ? new Promise(r => setTimeout(r, 700 + Math.random() * 500)).then(vai) : Promise.reject(e)));
  try { await filas[k]; } catch (e) { toast(e.code === 'quota_exceeded' ? 'O espaço de dados encheu. Baixe um backup e apague registros antigos.' : 'Não salvou. Confira a internet e tente de novo.'); throw e; }
  return o;
}
async function apagar(col, id) { if (DEMO) { D[col] = D[col].filter(x => x.id !== id); return agendar(); } try { await db.doc(col + '/' + id).delete(); } catch (e) { toast('Não apagou. Tente de novo.'); throw e; } }

/* ---------- regras da loja ---------- */
const ETAPAS = ['Recebido', 'Diagnóstico', 'Aprovação', 'Peça', 'Conserto', 'Pronto'], FINAIS = ['Entregue', 'Cancelado'];
const NOMES = { Aprovação: 'Aguardando aprovação', Peça: 'Aguardando peça', Diagnóstico: 'Em diagnóstico', Conserto: 'Em conserto', Pronto: 'Pronto para retirar' };
const nomeSt = s => NOMES[s] || s;
const aberta = o => !FINAIS.includes(o.status);
const FORMAS = ['Pix', 'Dinheiro', 'Débito', 'Crédito', 'Transferência'];
const CHECK = [['liga', 'Liga'], ['tela', 'Imagem da tela'], ['toque', 'Toque'], ['carga', 'Carrega'], ['camera', 'Câmeras'], ['som', 'Som e microfone'], ['wifi', 'Wi-Fi e rede'], ['botoes', 'Botões'], ['bio', 'Digital ou rosto']];
const RENEW = ['Diagnóstico técnico individual', 'Procedência verificada', 'Componentes revisados', 'Peças trocadas registradas', 'Certificado emitido', 'Embalagem pronta', 'Garantia por escrito'];
const total = o => Math.max(0, (o.itens || []).reduce((s, i) => s + i.preco * i.qtd, 0) - (o.desconto || 0));
const pago = o => D.caixa.filter(c => c.osId === o.id).reduce((s, c) => s + (c.tipo === 'entrada' ? c.valor : -c.valor), 0);
const falta = o => Math.round((total(o) - pago(o)) * 100) / 100;
const nOS = o => 'DS-' + String(o.num).padStart(4, '0');
const apar = o => [o.marca, o.modelo].filter(Boolean).join(' ') || 'Aparelho';
const cliDe = o => achar('clientes', o.clienteId) || { nome: o.clienteNome || 'Sem cliente' };
const atrasada = o => aberta(o) && o.status !== 'Pronto' && o.prazo && o.prazo < dia();
const anel = s => { const k = { Recebido: 0, Diagnóstico: .25, Aprovação: .42, Peça: .58, Conserto: .78 }[s], c = s === 'Pronto' ? 'g' : s === 'Cancelado' ? 'r' : ''; return `<svg class="an ${c}" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" stroke-width="1.5" ${k === 0 ? 'stroke-dasharray="2.2 1.95"' : ''}/>${k ? `<circle cx="8" cy="8" r="2" stroke-width="4" stroke-dasharray="${(k * 12.57).toFixed(2)} 13" transform="rotate(-90 8 8)"/>` : s === 'Cancelado' ? '<path d="M5.7 5.7l4.6 4.6M10.3 5.7l-4.600 4.600" stroke-width="1.5" stroke-linecap="round"/>' : k === undefined ? '<path d="M5.200 8.200l2 2 3.700-4.200" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`; };
const stTag = o => `<span class="st ${o.status === 'Pronto' ? 'g' : o.status === 'Entregue' ? 'o' : atrasada(o) || o.status === 'Cancelado' ? 'r' : ''}">${anel(o.status)}${esc(nomeSt(o.status))}</span>`;
const SELO = { tela: '<rect class="q" x="8" y="4.500" width="8" height="15" rx="1"/>', bateria: '<rect class="q" x="9" y="9" width="6" height="8" rx="1"/>', conector: '<rect class="q" x="9.500" y="17.500" width="5" height="3" rx="1"/>', camera: '<circle class="q" cx="10" cy="6.500" r="2.200"/>', som: '<path class="q" d="M8 16h8v1.800H8zM8 19h8v1.500H8z"/>', botoes: '<rect class="q" x="17.200" y="7" width="2" height="6" rx="1"/>', placa: '<path class="q" d="M9 5h6v7h-3V8.500H9z"/>', tampa: '<rect class="q" x="7" y="3" width="10" height="18" rx="2.500"/>' };
const selo = p => `<span class="tl"><svg viewBox="0 0 24 24" aria-hidden="true"><rect class="o" x="6" y="2" width="12" height="20" rx="3"/>${SELO[p] || ''}</svg></span>`;
const ini = n => `<span class="tl">${esc(String(n || '?').split(/\s+/).filter(Boolean).map(x => x[0]).filter((x, i, a) => !i || i === a.length - 1).join('').toUpperCase())}</span>`;
const baixo = p => p.qtd <= (p.min || 0);
async function estoque(antes, depois) { // devolve o que saiu da OS e baixa o que entrou
  const m = {}; const conta = (o, s) => { if (o && o.status !== 'Cancelado') (o.itens || []).forEach(i => { if (i.tipo === 'peca' && i.ref) m[i.ref] = (m[i.ref] || 0) + s * i.qtd; }); };
  conta(antes, 1); conta(depois, -1);
  for (const [id, q] of Object.entries(m)) { const p = achar('pecas', id); if (p && q) await gravar('pecas', { ...p, qtd: (p.qtd || 0) + q }); }
}
async function salvarOS(nova) { const antes = achar('os', nova.id); const o = await gravar('os', nova); await estoque(antes, o); return o; }
async function mudarSt(o, s) {
  if (o.status === s) return;
  const n = { ...o, status: s, hist: [...(o.hist || []), { s, t: new Date().toISOString() }] };
  if (s === 'Entregue') { if (falta(o) > 0 && !await confirma(`Ainda faltam ${din(falta(o))} nesta OS. Entregar mesmo assim?`, 'Entregar')) return; n.entregue = dia(); }
  if (s === 'Cancelado' && !await confirma('Cancelar esta OS? As peças voltam para o estoque.', 'Cancelar OS', 1)) return;
  if (o.status === 'Entregue' && o.assin?.entrega) { const { entrega, ...r } = o.assin; n.assin = { ...r, antigas: [...(r.antigas || []), { q: 'entrega', ...entrega }] }; }
  await salvarOS(n); if (s === 'Entregue') setTimeout(() => assinar(o.id, 'entrega'), 150); toast(s === 'Pronto' ? 'Pronto! Avise o cliente.' : nomeSt(s));
}
const aviso = o => {
  const c = cliDe(o), n = (c.nome || '').split(' ')[0], l = loja().nome || 'Dark Smart', a = apar(o), v = din(total(o)), f = falta(o);
  const t = {
    Recebido: `Recebemos o seu ${a}. A sua ordem de serviço é a ${nOS(o)}. Vamos avaliar e avisar o valor antes de fazer qualquer conserto.`,
    Diagnóstico: `Estamos avaliando o seu ${a} (${nOS(o)}). Assim que tivermos o diagnóstico, enviamos o orçamento.`,
    Aprovação: `O orçamento do seu ${a} (${nOS(o)}) ficou pronto:\n${(o.itens || []).map(i => `• ${i.qtd > 1 ? i.qtd + 'x ' : ''}${i.nome}: ${din(i.preco * i.qtd)}`).join('\n')}${o.desconto ? `\nDesconto: ${din(o.desconto)}` : ''}\nTotal: ${v}\n\nPodemos fazer o serviço?`,
    Peça: `O conserto do seu ${a} (${nOS(o)}) foi aprovado e estamos aguardando a peça chegar.${o.prazo ? ` A previsão é ${br(o.prazo)}.` : ''}`,
    Conserto: `O seu ${a} (${nOS(o)}) está em conserto.${o.prazo ? ` A previsão é ${br(o.prazo)}.` : ''}`,
    Pronto: `Boa notícia: o seu ${a} (${nOS(o)}) está pronto para retirar.${f > 0 ? ` Valor a pagar: ${din(f)}.` : ''}`,
    Entregue: `Obrigado pela confiança! O seu ${a} (${nOS(o)}) foi entregue.${o.garantia ? ` A garantia do serviço é de ${o.garantia} dias.` : ''} Qualquer coisa, é só chamar.`,
    Cancelado: `A ordem de serviço ${nOS(o)} do seu ${a} foi cancelada. O aparelho está disponível para retirada.` }[o.status];
  return `Oi${n ? ', ' + n : ''}! Aqui é da ${l}. ${t}`;
};

/* ---------- janelas ---------- */
const dlg = $('#dlg'), conf = $('#conf'); let aoEnviar = null, formAtual = null;
function janela(titulo, corpo, botoes, enviar, etp = '') {
  aoEnviar = enviar || null;
  dlg.innerHTML = `<form novalidate autocomplete="off"><div class="dt"><h2 id="dlg-t">${esc(titulo)}</h2><button type="button" class="fx" data-a="fechar" aria-label="Fechar">${ic('fechar')}</button></div>${etp}<div class="dc">${corpo}<p class="erro" id="erro" role="alert"></p></div>${botoes === false ? '' : `<div class="dp">${botoes || ''}<button class="bt p" type="submit">Salvar</button></div>`}</form>`;
  if (!dlg.open) dlg.showModal(); $('.dc', dlg).scrollTop = 0;
}
const fechar = () => { formAtual = null; if (dlg.open) dlg.close(); };
dlg.addEventListener('close', () => { formAtual = null; });
dlg.addEventListener('submit', async e => {
  e.preventDefault(); if (!aoEnviar) return; const b = $('[type=submit]', dlg); if (b.disabled) return; b.disabled = true; $('#erro').textContent = '';
  try { const r = await aoEnviar(Object.fromEntries(new FormData(e.target)), e.target); if (typeof r === 'string') { $('#erro').textContent = r; $('#erro').scrollIntoView({ block: 'center' }); } else if (r !== false) fechar(); }
  catch (x) { console.error(x); $('#erro').textContent = 'Não salvou. O que você escreveu continua aqui: tente de novo.'; }
  if (b.isConnected) b.disabled = false;
});
function confirma(texto, acao, perigo) {
  return new Promise(r => {
    conf.innerHTML = `<div class="dc"><p>${esc(texto)}</p></div><div class="dp"><button class="bt" value="0">Voltar</button><button class="bt ${perigo ? 'x' : 'p'}" value="1">${esc(acao)}</button></div>`;
    const fim = v => { conf.onclick = conf.oncancel = null; conf.close(); r(v); };
    conf.onclick = e => { const b = e.target.closest('button'); if (b) fim(b.value === '1'); }; conf.oncancel = e => { e.preventDefault(); fim(false); }; conf.showModal();
  });
}
const campo = (f, v = {}) => {
  const x = v[f.k] ?? f.d ?? '', at = `name="${f.k}" id="f-${f.k}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''}`, w = f.w ? 'w' : '';
  if (f.t === 'select') return `<label class="${w}">${f.l}<select ${at}>${f.o.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}" ${String(a) === String(x) ? 'selected' : ''}>${esc(b)}</option>`; }).join('')}</select></label>`;
  if (f.t === 'texto') return `<label class="w">${f.l}<textarea ${at} rows="3">${esc(x)}</textarea></label>`;
  if (f.t === 'checks') return `<fieldset class="w" ${f.id ? `id="${f.id}"` : ''}><legend class="pq mt">${f.l}</legend><div class="chips" style="flex-wrap:wrap;margin:0;padding:0">${f.o.map(o => `<button type="button" class="chip" data-a="chk" data-v="${esc(o)}" aria-pressed="${(v[f.k] || []).includes(o)}">${esc(o)}</button>`).join('')}</div><input type="hidden" name="${f.k}" value="${esc(JSON.stringify(v[f.k] || []))}"></fieldset>`;
  const tp = { din: 'text" inputmode="decimal', num: 'text" inputmode="numeric', tel: 'tel', data: 'date', email: 'email' }[f.t] || 'text';
  return `<label class="${w}">${f.l}<input type="${tp}" ${at} value="${esc(f.t === 'din' ? mos(x) : x)}" ${f.lista ? `list="${f.lista}"` : ''}></label>`;
};
const FORMS = {
  clientes: { t: 'cliente', c: [{ k: 'nome', l: 'Nome', w: 1, req: 1 }, { k: 'fone', l: 'WhatsApp com DDD', t: 'tel', ph: '16 90000-0000' }, { k: 'doc', l: 'CPF ou CNPJ' }, { k: 'email', l: 'E-mail', t: 'email' }, { k: 'origem', l: 'Como conheceu a loja', t: 'select', o: ['', 'Instagram', 'Indicação', 'Google', 'Site', 'Passou na frente', 'Anúncio', 'Outro'] }, { k: 'endereco', l: 'Endereço', w: 1 }, { k: 'obs', l: 'Observações', t: 'texto' }] },
  aparelhos: { t: 'celular', c: [{ k: 'linha', l: 'Linha', t: 'select', o: ['Seminovo', 'Renew', 'Novo'] }, { k: 'status', l: 'Situação', t: 'select', o: ['Disponível', 'Em preparação', 'Reservado', 'Vendido'] }, { k: 'marca', l: 'Marca', req: 1, lista: 'marcas' }, { k: 'modelo', l: 'Modelo', req: 1 }, { k: 'armazenamento', l: 'Memória', ph: '128 GB' }, { k: 'cor', l: 'Cor' }, { k: 'imei', l: 'IMEI', t: 'num' }, { k: 'bateria', l: 'Saúde da bateria', ph: '88%' }, { k: 'condicao', l: 'Condição estética', t: 'select', o: ['', 'Como novo', 'Marcas leves', 'Marcas visíveis'] }, { k: 'garantia', l: 'Garantia (dias)', t: 'num', d: 90 }, { k: 'custo', l: 'Quanto custou', t: 'din' }, { k: 'preco', l: 'Preço de venda', t: 'din' }, { k: 'procedencia', l: 'De quem comprou e qual comprovante', w: 1, ph: 'Nome, documento, nota ou recibo' }, { k: 'pecas', l: 'Peças trocadas', w: 1, ph: 'Bateria, tela' }, { k: 'padrao', l: 'Padrão Renew', t: 'checks', o: RENEW, id: 'padrao' }, { k: 'obs', l: 'Observações', t: 'texto' }] },
  pecas: { t: 'item do estoque', c: [{ k: 'nome', l: 'Nome', w: 1, req: 1, ph: 'Tela iPhone 13' }, { k: 'tipo', l: 'Tipo', t: 'select', o: ['Peça', 'Acessório', 'Insumo'] }, { k: 'compat', l: 'Serve em' }, { k: 'qtd', l: 'Quantidade', t: 'num', d: 0 }, { k: 'min', l: 'Avisar quando chegar em', t: 'num', d: 1 }, { k: 'custo', l: 'Custo por unidade', t: 'din' }, { k: 'preco', l: 'Preço de venda', t: 'din' }, { k: 'fornecedor', l: 'Fornecedor' }, { k: 'local', l: 'Onde fica guardado' }] },
  servicos: { t: 'serviço', c: [{ k: 'nome', l: 'Nome', w: 1, req: 1, ph: 'Troca de tela' }, { k: 'preco', l: 'Preço da mão de obra', t: 'din' }, { k: 'tempo', l: 'Tempo médio', ph: '1 hora' }, { k: 'garantia', l: 'Garantia (dias)', t: 'num', d: 90 }, { k: 'obs', l: 'Observações', t: 'texto' }] },
  caixa: { t: 'lançamento', c: [{ k: 'tipo', l: 'Tipo', t: 'select', o: [['saida', 'Saída'], ['entrada', 'Entrada']] }, { k: 'valor', l: 'Valor', t: 'din', req: 1 }, { k: 'desc', l: 'Descrição', w: 1, req: 1 }, { k: 'cat', l: 'Categoria', t: 'select', o: ['Peças', 'Aluguel', 'Ferramentas', 'Marketing', 'Impostos', 'Retirada', 'Venda', 'Outros'] }, { k: 'forma', l: 'Forma', t: 'select', o: FORMAS }, { k: 'data', l: 'Data', t: 'data', d: dia() }] },
  conf: { t: 'dados da loja', c: [{ k: 'nome', l: 'Nome da loja', d: 'Dark Smart' }, { k: 'fone', l: 'WhatsApp da loja', t: 'tel' }, { k: 'cnpj', l: 'CNPJ' }, { k: 'garantia', l: 'Garantia padrão (dias)', t: 'num', d: 90 }, { k: 'endereco', l: 'Endereço', w: 1 }, { k: 'termos', l: 'Condições que saem no comprovante', t: 'texto' }] },
};
const NUMS = ['garantia', 'qtd', 'min'];
function formulario(col, id, extra = {}) {
  const F = FORMS[col], v = { ...(achar(col, id) || {}), ...extra }; formAtual = { col, id };
  janela((id && col !== 'conf' ? 'Editar ' : col === 'conf' ? 'Editar ' : 'Novo ') + F.t, `<div class="campos">${F.c.map(f => campo(f, v)).join('')}</div>${DL}`, id && col !== 'conf' ? `<button type="button" class="bt x" data-a="apagar" data-c="${col}" data-id="${id}">Apagar</button>` : '', async d => {
    for (const f of F.c) { if (f.req && !String(d[f.k]).trim()) return `Preencha: ${f.l.toLowerCase()}.`; if (f.t === 'din') d[f.k] = num(d[f.k]); if (f.t === 'checks') d[f.k] = JSON.parse(d[f.k]); if (NUMS.includes(f.k)) d[f.k] = parseInt(d[f.k], 10) || 0; }
    if (col === 'caixa' && d.valor <= 0) return 'O valor precisa ser maior que zero.';
    if (col === 'aparelhos' && d.imei && d.imei.replace(/\D/g, '').length !== 15) return 'O IMEI tem 15 números. Digite *#06# no aparelho para ver.';
    const o = await gravar(col, { criado: new Date().toISOString(), ...v, ...d, id: id || undefined }); toast('Salvo'); if (extra.depois) extra.depois(o);
  });
  if (col === 'aparelhos') verPadrao();
}
const verPadrao = () => { const p = $('#padrao'), l = $('#f-linha'); if (p && l) p.hidden = l.value !== 'Renew'; };
const DL = `<datalist id="marcas">${['Apple', 'Samsung', 'Motorola', 'Xiaomi', 'Realme', 'Asus', 'LG'].map(m => `<option value="${m}">`).join('')}</datalist>`;

/* ---------- mapa do aparelho ---------- */
function mapa(sel = [], modo = 'marcar') {
  const g = (p, c, x, y, t) => `<g data-parte="${p}" data-a="parte" data-m="${modo}" tabindex="0" role="button" aria-label="${esc(PARTES.find(a => a[0] === p)[1])}" aria-pressed="${sel.includes(p)}" class="${sel.includes(p) ? 'on' : ''}">${c}<text x="${x}" y="${y}">${t}</text></g>`;
  return `<div class="mapa"><svg viewBox="0 0 320 244" role="group" aria-label="Mapa do aparelho">
  ${g('tampa', '<rect class="f" x="6" y="18" width="82" height="196" rx="16"/><rect class="d" x="13" y="26" width="34" height="50" rx="11"/><circle class="k" cx="30" cy="40" r="8"/><circle class="d" cx="30" cy="40" r="4.500"/><circle class="k" cx="30" cy="61" r="8"/><circle class="d" cx="30" cy="61" r="4.500"/><circle class="d" cx="47" cy="130" r="21"/>', 47, 234, 'Tampa')}
  <path class="d" d="M91 116h8M221 116h8" stroke-dasharray="2 3"/><rect class="d" x="102" y="12" width="116" height="208" rx="19"/><rect class="k" x="218" y="70" width="2" height="24" rx="1"/>
  ${g('camera', '<rect class="f" x="109" y="19" width="42" height="50" rx="12"/><circle class="k" cx="123" cy="33" r="8"/><circle class="d" cx="123" cy="33" r="4.500"/><circle class="k" cx="141" cy="29" r="3"/>', 130, 58, 'Câmera')}
  ${g('placa', '<path class="f" d="M162 19h38a11 11 0 0 1 11 11v80a7 7 0 0 1-7 7h-15a7 7 0 0 1-7-7V76a7 7 0 0 0-7-7h-13a6 6 0 0 1-6-6V25a6 6 0 0 1 6-6z"/><rect class="k" x="163" y="26" width="20" height="13" rx="2"/><rect class="k" x="189" y="26" width="14" height="13" rx="2"/><rect class="k" x="188" y="62" width="16" height="16" rx="2"/><rect class="k" x="188" y="84" width="7" height="7" rx="1.500"/><rect class="k" x="198" y="84" width="7" height="7" rx="1.500"/><rect class="k" x="188" y="97" width="16" height="10" rx="2"/>', 183, 54, 'Placa')}
  ${g('bateria', '<rect class="f" x="109" y="75" width="67" height="103" rx="9"/><rect class="k" x="130" y="71" width="25" height="6" rx="2"/><path class="d" d="M118 156h34M118 162h22"/>', 142, 128, 'Bateria')}
  ${g('som', '<rect class="f" x="109" y="184" width="44" height="29" rx="10"/><path class="d" d="M118 207h26" stroke-dasharray="1.500 3"/>', 131, 200, 'Som')}
  ${g('conector', '<rect class="f" x="159" y="184" width="52" height="29" rx="10"/><rect class="k" x="174" y="205" width="22" height="5" rx="2.500"/>', 185, 199, 'Carga')}
  ${g('botoes', '<rect class="f" x="182" y="123" width="29" height="55" rx="9"/><rect class="k" x="204" y="131" width="3" height="16" rx="1.500"/><rect class="k" x="204" y="152" width="3" height="9" rx="1.500"/>', 196, 171, 'Botões')}
  ${g('tela', '<rect class="f" x="232" y="18" width="82" height="196" rx="16"/><rect class="d" x="237" y="23" width="72" height="186" rx="12"/><circle class="k" cx="273" cy="33" r="3.500"/><path class="d" d="M260 202h26"/>', 273, 234, 'Tela')}
  </svg><div class="chips">${PARTES.map(([k, n]) => `<button type="button" class="chip" data-a="parte" data-m="${modo}" data-parte="${k}" aria-pressed="${sel.includes(k)}">${n}</button>`).join('')}</div></div>`;
}

/* ---------- nova OS ---------- */
const ACESSO = ['Sem bloqueio', 'O cliente desbloqueia quando precisar', 'Anotado na etiqueta do aparelho', 'Não liga'];
function formOS(id, pre = {}) {
  if (!pronto()) return toast('Os dados ainda estão carregando.');
  const o = { partes: [], entrada: {}, ...(achar('os', id) || {}), ...pre }, c = o.clienteId ? cliDe(o) : {}; formAtual = { col: 'os', id };
  janela(id ? 'Editar ' + nOS(o) : 'Nova ordem de serviço', `
  <fieldset data-p="0"><legend>Cliente</legend><div class="campos"><label>Nome<input name="cnome" id="f-cnome" list="dl-cli" value="${esc(c.nome)}" placeholder="Busque ou escreva um novo"></label><label>WhatsApp com DDD<input type="tel" name="cfone" id="f-cfone" value="${esc(c.fone)}" placeholder="16 90000-0000"></label></div><datalist id="dl-cli">${D.clientes.map(x => `<option value="${esc(x.nome)}">${esc(x.fone)}</option>`).join('')}</datalist></fieldset>
  <fieldset data-p="0"><legend>Aparelho</legend><div class="campos">${[{ k: 'marca', l: 'Marca', lista: 'marcas' }, { k: 'modelo', l: 'Modelo' }, { k: 'cor', l: 'Cor' }, { k: 'imei', l: 'IMEI', t: 'num', ph: 'Digite *#06# para ver' }, { k: 'acesso', l: 'Desbloqueio', t: 'select', o: ACESSO, w: 1 }].map(f => campo(f, o)).join('')}</div></fieldset>
  <fieldset data-p="1"><legend>Onde está o problema?</legend>${mapa(o.partes)}<input type="hidden" name="partes" value="${esc(JSON.stringify(o.partes))}"><div class="campos" style="margin-top:18px">${campo({ k: 'defeito', l: 'O que o cliente contou', t: 'texto', ph: 'Caiu e a tela parou de responder' }, o)}</div></fieldset>
  <fieldset data-p="2"><legend>Como o aparelho chegou</legend>${CHECK.map(([k, n]) => `<div class="tri"><span>${n}</span><div class="seg" role="radiogroup" aria-label="${n}">${[['ok', 'Ok'], ['ruim', 'Falha'], ['nt', 'Não testei']].map(([v, l]) => `<label><input type="radio" name="e-${k}" value="${v}" ${(o.entrada[k] || 'nt') === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>`).join('')}<div class="campos" style="margin-top:16px">${campo({ k: 'marcas', l: 'Riscos, trincas e amassados', t: 'texto' }, o)}${campo({ k: 'acessorios', l: 'O que ficou junto', w: 1, ph: 'Capinha, chip, carregador' }, o)}</div></fieldset>
  <fieldset data-p="2"><legend>Prazo e garantia</legend><div class="campos">${campo({ k: 'prazo', l: 'Previsão', t: 'data' }, { prazo: o.prazo ?? somaDias(dia(), 2) })}${campo({ k: 'garantia', l: 'Garantia (dias)', t: 'num' }, { garantia: o.garantia ?? loja().garantia ?? 90 })}</div></fieldset>${DL}`,
  id ? `<button type="button" class="bt x" data-a="apagar" data-c="os" data-id="${id}">Apagar</button>` : '', async d => {
    const p = +dlg.dataset.p; if (p || 1) { const e1 = !d.cnome.trim() ? 'Escreva o nome do cliente.' : !d.modelo.trim() ? 'Escreva o modelo do aparelho.' : d.imei && d.imei.replace(/\D/g, '').length !== 15 ? 'O IMEI tem 15 números. Digite *#06# no aparelho ou deixe em branco.' : d.cfone.trim() && !fone(d.cfone) ? 'O WhatsApp precisa do DDD.' : ''; if (e1) { passoOS(0); return e1; } }
    if (!id && p < 2) { passoOS(p + 1); return false; }
    const nf = fone(d.cfone);
    let cli = c.id && semAcento(c.nome) === semAcento(d.cnome) ? c : D.clientes.find(x => semAcento(x.nome) === semAcento(d.cnome.trim()) && (!nf || !fone(x.fone) || fone(x.fone) === nf));
    if (!cli) cli = await gravar('clientes', { nome: d.cnome.trim(), fone: d.cfone.trim(), criado: new Date().toISOString() });
    else if (d.cfone.trim() && d.cfone.trim() !== cli.fone) cli = await gravar('clientes', { ...cli, fone: d.cfone.trim() });
    const at = achar('os', id) || {}, entrada = Object.fromEntries(CHECK.map(([k]) => [k, d['e-' + k]]));
    const base = { ...at, clienteId: cli.id, clienteNome: cli.nome, marca: d.marca.trim(), modelo: d.modelo.trim(), cor: d.cor.trim(), imei: d.imei.trim(), acesso: d.acesso, partes: JSON.parse(d.partes), defeito: d.defeito.trim(), entrada, marcas: d.marcas.trim(), acessorios: d.acessorios.trim(), prazo: d.prazo, garantia: parseInt(d.garantia, 10) || 0 };
    if (!id) Object.assign(base, { num: D.os.reduce((m, x) => Math.max(m, x.num || 0), 0) + 1, status: 'Recebido', itens: [], desconto: 0, fotos: [], feitos: {}, criado: new Date().toISOString(), hist: [{ s: 'Recebido', t: new Date().toISOString() }] });
    const s = await salvarOS(base); toast(id ? 'Salvo' : `${nOS(s)} aberta`); ir('os-' + s.id); if (!id) setTimeout(() => assinar(s.id, 'entrada'), 150);
  }, `<div class="etp">${['Cliente e aparelho', 'Problema', 'Entrada e prazo'].map((n, i) => `<button type="button" data-a="passo-os" data-i="${i}">${n}</button>`).join('')}</div>`);
  dlg.dataset.novo = id ? '' : '1'; passoOS(0);
}
function passoOS(p) { dlg.dataset.p = p; $$('fieldset[data-p]', dlg).forEach(f => { f.hidden = +f.dataset.p !== p; }); $$('.etp button', dlg).forEach((b, i) => { b.className = i === p ? 'on' : i < p ? 'ok' : ''; }); $('[type=submit]', dlg).textContent = !dlg.dataset.novo ? 'Salvar' : p < 2 ? 'Continuar' : 'Abrir OS'; $('.dc', dlg).scrollTop = 0; }

/* ---------- itens, pagamento, vendas ---------- */
function formItem(o) {
  janela('Adicionar ao orçamento', `<div class="campos"><label class="w">O que vai entrar<select id="f-ref" name="ref" data-m="item"><option value="">Escrever na mão</option>${D.servicos.length ? `<optgroup label="Serviços">${D.servicos.map(s => `<option value="s:${s.id}">${esc(s.nome)}</option>`).join('')}</optgroup>` : ''}${D.pecas.length ? `<optgroup label="Peças em estoque">${D.pecas.filter(p => p.tipo !== 'Insumo').map(p => `<option value="p:${p.id}">${esc(p.nome)} (${p.qtd || 0})</option>`).join('')}</optgroup>` : ''}</select></label>${campo({ k: 'nome', l: 'Nome', w: 1 })}${campo({ k: 'qtd', l: 'Quantidade', t: 'num', d: 1 })}${campo({ k: 'preco', l: 'Preço por unidade', t: 'din' })}</div>`, '', async d => {
    const q = parseInt(d.qtd, 10) || 0; if (!d.nome.trim()) return 'Escolha um item ou escreva o nome.'; if (q < 1) return 'A quantidade precisa ser 1 ou mais.';
    const [t, ref] = d.ref ? d.ref.split(':') : ['s', '']; const p = t === 'p' && achar('pecas', ref); if (p && p.qtd < q && !await confirma(`Só tem ${p.qtd || 0} no estoque. Adicionar assim mesmo?`, 'Adicionar')) return false;
    const a = achar('os', o.id); await salvarOS({ ...a, itens: [...(a.itens || []), { id: novoId(), tipo: t === 'p' ? 'peca' : 'servico', ref: ref || '', nome: d.nome.trim(), qtd: q, preco: num(d.preco), custo: p ? p.custo || 0 : 0 }] });
  });
}
function formPagar(o) {
  janela('Receber pagamento', `<p class="mt" style="margin-bottom:16px">${nOS(o)}: total ${din(total(o))}, faltam ${din(Math.max(0, falta(o)))}.</p><div class="campos">${campo({ k: 'valor', l: 'Valor', t: 'din', d: Math.max(0, falta(o)) })}${campo({ k: 'forma', l: 'Forma', t: 'select', o: FORMAS })}${campo({ k: 'data', l: 'Data', t: 'data', d: dia(), w: 1 })}</div>`, '', async d => {
    const v = num(d.valor); if (v <= 0) return 'O valor precisa ser maior que zero.'; if (v > falta(o) + .009 && !await confirma(`Esse valor passa do que falta (${din(falta(o))}). Registrar mesmo assim?`, 'Registrar')) return false;
    await gravar('caixa', { tipo: 'entrada', valor: v, forma: d.forma, data: d.data || dia(), cat: 'Conserto', desc: `${nOS(o)} ${apar(o)}`, osId: o.id, clienteId: o.clienteId, criado: new Date().toISOString() }); toast('Pagamento registrado');
  });
}
function formVenda(tipo, id) {
  const a = tipo === 'aparelho' ? achar('aparelhos', id) : null;
  janela(a ? 'Vender ' + apar(a) : 'Venda de balcão', `<div class="campos">${a ? '' : `<label class="w">Produto<select name="ref" id="f-ref" data-m="venda"><option value="">Escolha</option>${D.pecas.filter(p => p.tipo !== 'Insumo').map(p => `<option value="${p.id}">${esc(p.nome)} (${p.qtd || 0})</option>`).join('')}</select></label>${campo({ k: 'qtd', l: 'Quantidade', t: 'num', d: 1 })}`}${campo({ k: 'preco', l: a ? 'Valor da venda' : 'Preço por unidade', t: 'din' }, a || {})}<label class="${a ? '' : 'w'}">Forma<select name="forma">${FORMAS.map(f => `<option>${f}</option>`).join('')}</select></label><label>Cliente<input name="cnome" list="dl-cli2" ${a ? '' : 'placeholder="Opcional"'}></label><label>WhatsApp<input type="tel" name="cfone"></label></div><datalist id="dl-cli2">${D.clientes.map(x => `<option value="${esc(x.nome)}">`).join('')}</datalist>`, '', async d => {
    const p = a ? null : achar('pecas', d.ref), q = a ? 1 : parseInt(d.qtd, 10) || 0, v = num(d.preco) * q;
    if (!a && !p) return 'Escolha o produto.'; if (q < 1 || v <= 0) return 'Confira a quantidade e o preço.'; if (a && !d.cnome.trim()) return 'Escreva o nome do comprador. Ele entra na garantia.';
    if (p && p.qtd < q) return `Só tem ${p.qtd || 0} no estoque.`;
    let cli = d.cnome.trim() && D.clientes.find(x => semAcento(x.nome) === semAcento(d.cnome.trim())); if (d.cnome.trim() && !cli) cli = await gravar('clientes', { nome: d.cnome.trim(), fone: d.cfone.trim(), criado: new Date().toISOString() });
    if (a) await gravar('aparelhos', { ...a, status: 'Vendido', clienteId: cli.id, vendidoEm: dia(), vendidoPor: v }); else await gravar('pecas', { ...p, qtd: p.qtd - q });
    await gravar('caixa', { tipo: 'entrada', valor: v, custo: (a ? a.custo : p.custo * q) || 0, forma: d.forma, data: dia(), cat: 'Venda', desc: a ? apar(a) : `${q > 1 ? q + 'x ' : ''}${p.nome}`, aparelhoId: a ? a.id : '', pecaId: p ? p.id : '', clienteId: cli ? cli.id : '', criado: new Date().toISOString() }); toast('Venda registrada');
  });
}

/* ---------- assinatura do cliente ---------- */
// guarda o traço, quem assinou, quando e o texto exato que a pessoa viu
const QUAIS = { entrada: 'Entrada', entrega: 'Entrega' };
function oQueAssina(o, q) {
  const c = k => CHECK.filter(([x]) => ((o.entrada || {})[x] || 'nt') === k).map(a => a[1]).join(', ');
  const l = q === 'entrada'
    ? [['Aparelho', apar(o) + (o.cor ? ', ' + o.cor : '')], ['IMEI', o.imei], ['Problema', o.defeito], ['Funcionando', c('ok')], ['Com falha', c('ruim')], ['Não testado', c('nt')], ['Estado', o.marcas], ['Ficou junto', o.acessorios]]
    : [['Aparelho', apar(o) + (o.cor ? ', ' + o.cor : '')], ['IMEI', o.imei], ['Serviço', (o.itens || []).map(i => (i.qtd > 1 ? i.qtd + 'x ' : '') + i.nome).join(', ')], ['Total', total(o) ? din(total(o)) : ''], ['Garantia', o.garantia ? `${o.garantia} dias a partir da entrega` : ''], ['Devolvido junto', o.acessorios]];
  return l.filter(a => a[1]);
}
const fraseAss = q => q === 'entrada' ? 'Deixei o aparelho na loja nas condições acima.' : 'Recebi o aparelho e pude conferir o funcionamento.';
const txtAss = (o, q) => oQueAssina(o, q).map(a => a.join(': ')).join('\n') + '\n' + fraseAss(q);
const assVale = (o, q) => { const a = (o.assin || {})[q]; return a && a.txt === txtAss(o, q) ? a : null; };
const quando = t => `${br(dia(new Date(t)))} às ${new Date(t).toTimeString().slice(0, 5)}`;
const traco = d => /^[MQL\d .-]*$/.test(d || '') ? d : '';
const riscoSVG = (d, c = '') => `<svg class="risco ${c}" viewBox="0 0 600 240" aria-hidden="true"><path d="${traco(d)}"/></svg>`;
const resumoAss = l => `<dl class="dados">${l.map(a => `<div ${String(a[1]).length > 24 ? 'style="grid-column:1/-1"' : ''}><dt>${a[0]}</dt><dd>${esc(a[1])}</dd></div>`).join('')}</dl>`;
const linAss = (o, q) => { const a = (o.assin || {})[q], ok = assVale(o, q); if (!a && q === 'entrega' && o.status !== 'Entregue') return '<div class="ass"><span>Entrega<span class="sub">O cliente assina quando retirar</span></span></div>';
  return `<div class="ass"><span>${QUAIS[q]}<span class="sub ${a && !ok ? 'rd' : ''}">${ok ? `${esc(a.nome)}, ${quando(a.t)}` : a ? 'A OS mudou depois da assinatura' : 'Falta assinar'}</span></span>${ok ? `<button data-a="ver-ass" data-v="${q}" aria-label="Ver assinatura da ${q}">${riscoSVG(a.d)}</button>` : bt('assinar', a ? 'Assinar de novo' : 'Assinar', 's', `data-v="${q}"`)}</div>`; };
function assinar(id, q) {
  const o = achar('os', id); if (!o) return; const visto = txtAss(o, q);
  janela(q === 'entrada' ? 'Assinatura na entrada' : 'Assinatura na entrega', `<p class="mt" style="margin-bottom:16px">Mostre esta tela ao cliente para ele conferir e assinar.</p>${resumoAss(oQueAssina(o, q))}<p style="margin:18px 0 14px;font-weight:500">${fraseAss(q)}</p><label>Nome de quem assina<input name="nome" id="f-assn" value="${esc(cliDe(o).nome)}" autocomplete="off"></label>
  <div class="quadro-ass"><svg id="ass" viewBox="0 0 600 240" role="img" aria-label="Espaço para assinar com o dedo"><path class="base" d="M40 190H560"/><path id="ass-p"/></svg><span id="ass-d">Assine aqui com o dedo</span><button type="button" class="bt s f" id="ass-l" hidden>Limpar</button></div>`, '<button type="button" class="bt" data-a="fechar">Agora não</button>', async d => {
    if (!d.nome.trim()) return 'Escreva o nome de quem está assinando.';
    if (comp < 90) return 'Falta a assinatura no quadro.';
    const at = achar('os', id); if (!at) return 'Esta OS não existe mais.'; if (txtAss(at, q) !== visto) return 'A OS mudou enquanto a janela estava aberta. Feche e abra a assinatura de novo.';
    const v = at.assin || {}, reg = { d: desenho(), nome: d.nome.trim(), t: new Date().toISOString(), txt: visto };
    await gravar('os', { ...at, assin: { ...v, [q]: reg, ...(v[q] ? { antigas: [...(v.antigas || []), { q, ...v[q] }] } : {}) } }); toast('Assinatura salva');
  });
  $('[type=submit]', dlg).textContent = 'Confirmar'; const sv = $('#ass'), pt = $('#ass-p'); let tr = [], at = null, comp = 0;
  const pos = e => { const r = sv.getBoundingClientRect(); return [Math.max(0, Math.min(600, Math.round((e.clientX - r.left) / r.width * 600))), Math.max(0, Math.min(240, Math.round((e.clientY - r.top) / r.height * 240)))]; };
  const desenho = () => tr.map(l => l.length < 3 ? `M${l[0].join(' ')}L${l[l.length - 1][0] + 1} ${l[l.length - 1][1]}` : `M${l[0].join(' ')}` + l.slice(1, -1).map((p, i) => `Q${p.join(' ')} ${Math.round((p[0] + l[i + 2][0]) / 2)} ${Math.round((p[1] + l[i + 2][1]) / 2)}`).join('') + `L${l[l.length - 1].join(' ')}`).join('');
  const pinta = () => { pt.setAttribute('d', desenho()); $('#ass-d').hidden = !!tr.length; $('#ass-l').hidden = !tr.length; };
  sv.addEventListener('pointerdown', e => { if (at !== null || e.button) return; e.preventDefault(); document.activeElement?.blur?.(); at = e.pointerId; sv.setPointerCapture(at); tr.push([pos(e)]); $('#erro').textContent = ''; pinta(); });
  sv.addEventListener('pointermove', e => { if (e.pointerId !== at) return; const l = tr[tr.length - 1]; for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = pos(x), u = l[l.length - 1], k = Math.hypot(p[0] - u[0], p[1] - u[1]); if (k >= 4) { l.push(p); comp += k; } } pinta(); });
  for (const n of ['pointerup', 'pointercancel']) sv.addEventListener(n, e => { if (e.pointerId === at) at = null; });
  $('#ass-l').onclick = () => { tr = []; comp = 0; at = null; pinta(); };
}
function verAss(o, q) { const a = o.assin[q]; janela('Assinatura na ' + q, `${riscoSVG(a.d, 'g')}<p style="margin:12px 0 18px"><strong>${esc(a.nome)}</strong><span class="sub">${quando(a.t)}</span></p>${resumoAss(oQueAssina(o, q))}<p class="mt" style="margin-top:16px">${fraseAss(q)}</p>`, false); }

/* ---------- comprovante em imagem ---------- */
let baixar = null;
async function comprovante(o) {
  await document.fonts.ready; const W = 1080, M = 72, c = document.createElement('canvas'), L = loja(), cl = cliDe(o); let x, y;
  const cur = (s, w, cor) => { x.font = `${w} ${s}px Geist, sans-serif`; x.fillStyle = cor || '#111'; };
  const quebra = (t, larg) => String(t).split('\n').flatMap(p => { const o = []; let l = ''; for (const w of p.split(' ')) { if (x.measureText(l + w).width > larg && l) { o.push(l.trim()); l = ''; } l += w + ' '; } o.push(l.trim()); return o; });
  const par = (t, s = 30, w = 400, cor, larg = W - 2 * M) => { cur(s, w, cor); for (const l of quebra(t, larg)) { x.fillText(l, M, y); y += s * 1.42; } };
  const linha = () => { x.fillStyle = '#D5DAD5'; x.fillRect(M, y - 14, W - 2 * M, 2); y += 34; };
  const kv = (a, b, s = 30, w = 500) => { cur(s, w); x.fillText(quebra(a, 640)[0], M, y); x.textAlign = 'right'; x.fillText(b, W - M, y); x.textAlign = 'left'; y += s * 1.6; };
  const logo = new Image(); logo.src = 'logo.webp'; await logo.decode().catch(() => {});
  const desenha = h => {
    c.width = W; c.height = h; x = c.getContext('2d'); x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, h); x.fillStyle = '#080908'; x.fillRect(0, 0, W, 220);
    if (logo.naturalWidth) { x.globalCompositeOperation = 'lighten'; x.drawImage(logo, M, 46, 116, 128); x.globalCompositeOperation = 'source-over'; } cur(52, 700, '#fff'); x.fillText(L.nome || 'Dark Smart', M + 146, 108); cur(27, 500, '#9DA69D'); x.fillText([L.fone, L.cnpj && 'CNPJ ' + L.cnpj].filter(Boolean).join('  |  ') || 'Assistência técnica', M + 146, 152);
    cur(46, 700, '#4DFF6A'); x.textAlign = 'right'; x.fillText(nOS(o), W - M, 128); x.textAlign = 'left'; y = 292;
    cur(42, 700); x.fillText(cl.nome, M, y); y += 46; par([cl.fone, 'Entrada em ' + br(dia(new Date(o.criado))), o.prazo && 'Previsão ' + br(o.prazo)].filter(Boolean).join('  |  '), 28, 400, '#5B645B'); y += 14; linha();
    par(`${apar(o)}${o.cor ? ', ' + o.cor : ''}`, 36, 700); if (o.imei) par('IMEI ' + o.imei, 27, 400, '#5B645B'); if (o.defeito) par('Relato: ' + o.defeito); const ruins = CHECK.filter(([k]) => (o.entrada || {})[k] === 'ruim').map(a => a[1]), nt = CHECK.filter(([k]) => (o.entrada || {})[k] === 'nt').map(a => a[1]);
    if (ruins.length) par('Falhas na entrada: ' + ruins.join(', ')); if (nt.length) par('Não testado na entrada: ' + nt.join(', '), 27, 400, '#5B645B'); if (o.marcas) par('Estado: ' + o.marcas); if (o.acessorios) par('Ficou junto: ' + o.acessorios); y += 14; linha();
    if ((o.itens || []).length) { o.itens.forEach(i => kv((i.qtd > 1 ? i.qtd + 'x ' : '') + i.nome, din(i.preco * i.qtd))); if (o.desconto) kv('Desconto', '- ' + din(o.desconto)); y += 6; kv('Total', din(total(o)), 40, 700); const pg = pago(o); if (pg) { kv('Pago', din(pg)); kv(falta(o) > 0 ? 'Falta' : 'Quitado', din(Math.max(0, falta(o))), 32, 700); } } else par('Orçamento ainda em avaliação.');
    y += 10; linha(); if (o.garantia) par(`Garantia do serviço: ${o.garantia} dias a partir da entrega.`, 28, 600); par(L.termos || 'Nenhum conserto é feito sem a aprovação do cliente.', 26, 400, '#5B645B'); if (o.assin && (o.assin.entrada || o.assin.entrega)) { y += 190; ['entrada', 'entrega'].forEach((q, i) => { const a = assVale(o, q), X = i ? W - M - 440 : M; if (a) { x.save(); x.translate(X + 10, y - 146); x.scale(.7, .7); x.strokeStyle = '#111'; x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(traco(a.d))); x.restore(); } x.fillStyle = '#111'; x.fillRect(X, y, 440, 2); cur(25, 600); x.fillText(QUAIS[q] + (a ? ': ' + quebra(a.nome, 320)[0] : ''), X, y + 38); cur(23, 400, '#5B645B'); x.fillText(a ? quando(a.t) : o.assin[q] ? 'A OS mudou, assinar de novo' : 'Assinatura do cliente', X, y + 72); }); return y + 116; }
    y += 90; x.fillStyle = '#111'; x.fillRect(M, y, 440, 2); x.fillRect(W - M - 440, y, 440, 2); y += 36; cur(25, 500, '#5B645B'); x.fillText('Cliente', M, y); x.fillText(L.nome || 'Dark Smart', W - M - 440, y); return y + 56;
  };
  desenha(Math.ceil(desenha(3200))); const blob = await new Promise(r => c.toBlob(r, 'image/png')), url = URL.createObjectURL(blob);
  janela('Comprovante ' + nOS(o), `<img src="${url}" alt="Comprovante da ${nOS(o)}" style="width:100%;border-radius:10px;display:block"><p class="mt pq" style="margin-top:12px">No celular, segure a imagem para salvar ou compartilhar.</p>${baixar ? `<div class="acoes" style="margin-top:14px"><button type="button" class="bt p" id="bx">Baixar imagem</button></div>` : ''}`, false);
  const b = $('#bx'); if (b) b.onclick = () => salvarArq(nOS(o) + '.png', blob);
}
async function salvarArq(nome, blob) { try { await baixar.save({ filename: nome, data: blob }); toast('Arquivo salvo'); } catch (e) { toast('O arquivo não foi salvo.'); } }

/* ---------- telas ---------- */
const NAV = [['painel', 'Painel'], ['os', 'Consertos'], ['clientes', 'Clientes'], ['celulares', 'Celulares'], ['estoque', 'Estoque'], ['servicos', 'Serviços'], ['caixa', 'Caixa'], ['auxiliar', 'Auxiliar'], ['ajustes', 'Ajustes']];
const TABS = [['painel', 'Painel'], ['os', 'Consertos'], ['auxiliar', 'Auxiliar'], ['clientes', 'Clientes'], ['mais', 'Mais']];
const U = { busca: '', st: 'abertas', linha: 'Todos', tipo: 'Todos', mes: dia().slice(0, 7), guia: '' };
let rota = 'painel'; const ir = r => { if (location.hash === '#' + r) mudou(); else location.hash = r; };
const topo = (t, a = '', s = '') => `<div class="topo"><div><h1>${t}</h1>${s ? `<p>${s}</p>` : ''}</div>${a ? `<div class="acoes ${(a.match(/class="bt/g) || []).length > 2 ? 'tres' : (a.match(/class="bt/g) || []).length < 2 ? 'um' : ''}">${a}</div>` : ''}</div>`;
const bt = (a, t, c = '', x = '') => `<button class="bt ${c}" data-a="${a}" ${x}>${t}</button>`;
const nada = (t, p, b = '') => `<div class="vazio"><strong>${t}</strong>${p}${b ? `<div class="acoes">${b}</div>` : ''}</div>`;
const busca = ph => `<div class="busca">${ic('lupa')}<input id="busca" type="search" value="${esc(U.busca)}" placeholder="${ph}" aria-label="${ph}"></div>`;
const chips = (k, l) => `<div class="chips ro" style="margin-bottom:12px">${l.map(o => { const [v, n] = Array.isArray(o) ? o : [o, o]; return `<button class="chip" data-a="filtro" data-k="${k}" data-v="${esc(v)}" aria-pressed="${U[k] === v}">${n}</button>`; }).join('')}</div>`;
const bate = (...c) => semAcento(U.busca).split(/\s+/).every(p => semAcento(c.join(' ')).includes(p));
const linOS = (o, acao) => { const z = acao && fone(cliDe(o).fone) && { Pronto: 'Avisar', Aprovação: 'Cobrar' }[o.status]; return `<li class="${z ? 'com' : ''}"><a class="l los" href="#os-${o.id}">${selo((o.partes || [])[0])}<span><strong>${esc(apar(o))}</strong><span class="sub"><span class="cod">${nOS(o)}</span>  ${esc(cliDe(o).nome)}${aberta(o) && o.prazo && o.status !== 'Pronto' ? `, <span class="${atrasada(o) ? 'rd' : ''}">${atrasada(o) ? 'venceu' : 'para'} ${o.prazo === dia() ? 'hoje' : curta(o.prazo)}</span>` : ''}</span></span><span class="dir">${stTag(o)}<span class="sub nm">${total(o) ? din(total(o)) : ''}</span></span></a>${z ? `<a class="bt s" target="_blank" rel="noopener" href="${esc(zap(cliDe(o).fone, aviso(o)))}" aria-label="${z} ${esc(cliDe(o).nome)} no WhatsApp">${z}</a>` : ''}</li>`; };
const cartao = (l, c = '') => `<div class="painel-l ${c}"><ul class="lista">${l}</ul></div>`;
const reais = v => { const [a, b] = [din(v).slice(0, 2), din(v).slice(2).trim()]; return v < 0 ? din(v) : `<small>${a}</small>${b}`; };
function grafico() { // acumulado do mês contra o mês anterior
  const h = dia(), m = h.slice(0, 7), ant = somaDias(m + '-01', -1).slice(0, 7), n = +somaDias(dia(new Date(+m.slice(0, 4), +m.slice(5), 1)), -1).slice(8), hj = +h.slice(8);
  const ac = (mm, ate) => { let s = 0; return [...Array(ate)].map((_, i) => s += D.caixa.filter(c => c.tipo === 'entrada' && c.data === `${mm}-${String(i + 1).padStart(2, '0')}`).reduce((x, c) => x + c.valor, 0)); };
  const a = ac(m, hj), p = ac(ant, n), mx = Math.max(...a, ...p, 1) * 1.06, X = i => i / (n - 1) * 100, Y = v => 100 - v / mx * 100, tr = l => l.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(2)} ${Y(v).toFixed(2)}`).join(''), fim = a[hj - 1], tem = p[n - 1] > 0;
  const base = p[Math.min(hj, n) - 1], d = base ? Math.round((fim / base - 1) * 100) : null;
  return { fim, d, h: `<div class="graf" data-g='${JSON.stringify({ a, mx, n, m: m.slice(5) })}'><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#4DFF6A" stop-opacity=".2"/><stop offset="1" stop-color="#4DFF6A" stop-opacity="0"/></linearGradient></defs>${[0, 50, 100].map(y => `<path class="g" d="M0 ${y}H100" vector-effect="non-scaling-stroke"/>`).join('')}${tem ? `<path class="v" d="${tr(p)}"/>` : ''}<path d="${tr(a)}L${X(hj - 1).toFixed(2)} 100L0 100Z" fill="url(#ga)"/><path class="c" d="${tr(a)}"/></svg><i class="pt" style="left:${X(hj - 1)}%;top:calc((100% - 22px)*${(Y(fim) / 100).toFixed(4)})"></i><div class="dc2"></div><div class="eixo"><span>1</span><span>${Math.round(n / 2)}</span><span>${n}</span></div></div><div class="leg" style="margin-top:12px"><span><i></i>Este mês</span>${tem ? '<span><i class="v"></i>Mês passado</span>' : ''}</div>` };
}
const COMECO = () => nada('A loja está pronta para começar', 'Abra a primeira ordem de serviço, ou olhe a plataforma cheia com dados de exemplo. O exemplo não se mistura com os seus dados.', bt('nova-os', 'Abrir primeira OS', 'p') + bt('demo', 'Ver com exemplo'));

const TELAS = {
  painel() {
    const ab = D.os.filter(aberta), h = dia(), mes = h.slice(0, 7), cx = D.caixa.filter(c => c.data.startsWith(mes)), so = t => cx.filter(c => c.tipo === t).reduce((s, c) => s + c.valor, 0);
    const hoje = ab.filter(o => o.status === 'Pronto' || (o.prazo && o.prazo <= h)).sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9')), rec = ab.reduce((s, o) => s + Math.max(0, falta(o)), 0);
    const pouco = D.pecas.filter(baixo), hr = new Date().getHours(), at = ab.filter(atrasada).length, pr = ab.filter(o => o.status === 'Pronto').length, ap = ab.filter(o => o.status === 'Aprovação').length, pl = (n, a, b) => `${n} ${n > 1 ? b : a}`;
    const fr = [at && pl(at, 'conserto atrasado', 'consertos atrasados'), pr && pl(pr, 'pronto para retirar', 'prontos para retirar'), ap && pl(ap, 'esperando aprovação', 'esperando aprovação')].filter(Boolean), resumo = fr.length ? fr.join(', ').replace(/, ([^,]*)$/, ' e $1') + '.' : ab.length ? 'Tudo dentro do prazo.' : 'A bancada está livre.';
    const cab = topo(`${hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite'}, sócio`, bt('nova-os', ic('soma') + 'Nova OS', 'p') + bt('venda', 'Vender'), resumo[0].toUpperCase() + resumo.slice(1));
    if (!D.os.length && !D.caixa.length) return cab + `<div class="cartao">${COMECO()}</div>`;
    const g = grafico(), sd = so('entrada') - so('saida');
    return cab + `<div class="pn">
    <section class="bloco"><header><h2>Entrou em ${new Date().toLocaleDateString('pt-BR', { month: 'long' })}</h2><a href="#caixa">Abrir caixa</a></header><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span class="valor">${reais(g.fim)}</span>${g.d === null ? '' : `<span class="dif ${g.d >= 0 ? 'up' : ''}">${g.d >= 0 ? '+' : ''}${g.d}% que no mesmo dia do mês passado</span>`}</div>${g.h}</section>
    <div class="pilha"><a class="cartao" href="#os" data-a="etapa" data-v="abertas"><span>A receber dos consertos</span><b class="valor m">${reais(rec)}</b></a><a class="cartao" href="#caixa"><span>Saiu no mês</span><b class="valor m">${reais(so('saida'))}</b></a><a class="cartao" href="#caixa"><span>Saldo do mês</span><b class="valor m ${sd < 0 ? 'rd' : ''}">${reais(sd)}</b></a></div>
    <section class="bloco w o2"><header><h2>Na bancada</h2><a href="#os" data-a="etapa" data-v="abertas">${pl(ab.length, 'aparelho', 'aparelhos')}</a></header><nav class="esteira" aria-label="Consertos por etapa">${ETAPAS.map(s => { const l = ab.filter(o => o.status === s); return `<a href="#os" data-a="etapa" data-v="${s}" class="${l.length ? '' : 'z'}"><span class="r">${anel(s)}${s}</span><span class="ap" aria-hidden="true">${l.slice(0, 12).map(o => `<i class="${atrasada(o) ? 'at' : s === 'Pronto' ? 'pr' : ''}" title="${esc(apar(o))}"></i>`).join('')}</span><b>${l.length}</b></a>`; }).join('')}</nav></section>
    <section class="bloco li o1"><header><h2>Resolver agora</h2><a href="#os">Todos os consertos</a></header>${hoje.length ? `<ul class="lista">${hoje.slice(0, 6).map(o => linOS(o, 1)).join('')}</ul>` : `<p class="mt" style="padding-bottom:12px">Nada vencendo hoje.</p>`}</section>
    <div>${pouco.length ? `<section class="bloco li"><header><h2>Repor no estoque</h2><a href="#estoque" data-a="filtro-ir" data-k="tipo" data-v="Repor">${pl(pouco.length, 'item', 'itens')}</a></header><ul class="lista">${pouco.slice(0, 3).map(linPeca).join('')}</ul></section>` : ''}<section class="bloco dica"><h2 style="margin-bottom:6px">Lembrete da bancada</h2><p>${DICAS[new Date().getDate() % DICAS.length]}</p><a href="#auxiliar">Perguntar ao Auxiliar</a></section></div></div>`;
  },
  os() {
    const l = D.os.filter(o => bate(nOS(o), apar(o), cliDe(o).nome, cliDe(o).fone, o.imei, o.defeito)).sort((a, b) => b.num - a.num);
    const ft = U.st === 'abertas' ? l.filter(aberta) : U.st === 'todas' ? l : l.filter(o => o.status === U.st), n = s => D.os.filter(o => o.status === s).length;
    return topo('Consertos', bt('nova-os', ic('soma') + 'Nova OS', 'p')) + (!D.os.length ? COMECO() : `<div class="filtro">${busca('Buscar por OS, cliente, aparelho ou IMEI')}</div>${chips('st', [['abertas', 'Em andamento'], ...[...ETAPAS, ...FINAIS].map(s => [s, `${s}${n(s) ? `<span>${n(s)}</span>` : ''}`]), ['todas', 'Todas']])}` +
      (U.st === 'abertas' ? `<div class="quadro">${ETAPAS.map(s => { const x = l.filter(o => o.status === s); return `<section class="col" data-col="${s}"><h2>${anel(s)}${s}<b class="nm">${x.length || ''}</b></h2>${x.map(o => `<a class="ficha" draggable="true" data-os="${o.id}" href="#os-${o.id}"><span class="cab">${selo((o.partes || [])[0])}<span class="cod">${nOS(o)}</span></span><strong>${esc(apar(o))}</strong><span class="sub">${esc(cliDe(o).nome)}</span><span class="ro"><span class="${atrasada(o) ? 'rd' : ''}">${o.prazo ? (atrasada(o) ? 'Venceu ' : '') + (o.prazo === dia() ? 'Hoje' : curta(o.prazo)) : ''}</span><span class="nm">${total(o) ? din(total(o)) : ''}</span></span></a>`).join('')}</section>`; }).join('')}</div>` : '') +
      `<div class="${U.st === 'abertas' ? 'so-cel' : ''}">${ft.length ? cartao(ft.map(o => linOS(o)).join('')) : nada('Nada por aqui', 'Troque o filtro ou a busca.')}</div>`);
  },
  ficha(id) {
    const o = achar('os', id); if (!o) return `<a class="volta" href="#os">${ic('esq')}Consertos</a>` + (pronto() ? nada('Esta OS não existe mais', 'Ela pode ter sido apagada.') : '<p class="mt">Abrindo a OS</p>');
    const c = cliDe(o), i = ETAPAS.indexOf(o.status), fl = falta(o), gs = GUIAS.filter(g => (o.partes || []).includes(g.parte)), ent = o.entrada || {}, pgs = D.caixa.filter(x => x.osId === o.id);
    return `<a class="volta" href="#os">${ic('esq')}Consertos</a>` + topo(esc(apar(o)), (fone(c.fone) ? `<a class="bt" id="zap" target="_blank" rel="noopener" href="${esc(zap(c.fone, aviso(o)))}">Avisar no WhatsApp</a>` : bt('copiar-aviso', 'Copiar aviso', 'p')) + bt('comprovante', 'Comprovante') + bt('editar-os', 'Editar'), `<span class="cod">${nOS(o)}</span>  ${esc(c.nome)}, aberta em ${br(dia(new Date(o.criado)))}`) +
      (FINAIS.includes(o.status) ? `<p style="margin-bottom:24px">${stTag(o)} ${o.entregue ? `<span class="mt">em ${br(o.entregue)}${o.garantia ? `, garantia até ${br(somaDias(o.entregue, o.garantia))}` : ''}</span>` : ''} <button class="bt s" data-a="st" data-v="Conserto" style="margin-left:8px">Reabrir</button></p>` : `<div class="passos" role="group" aria-label="Etapa do conserto">${ETAPAS.map((s, k) => `<button data-a="st" data-v="${s}" class="${k < i ? 'foi' : k === i ? 'ag' : ''}" ${k === i ? 'aria-current="step"' : ''}>${k < i ? anel('Entregue') : anel(s)}${s}</button>`).join('')}</div>`) +
      `<div class="duas"><div>
      <section class="bloco"><header><h2>Orçamento</h2>${bt('item', ic('soma') + 'Adicionar', 's')}</header>${(o.itens || []).map(t => `<div class="item"><span>${esc(t.nome)}<span class="mt pq" style="display:block">${t.qtd} x ${din(t.preco)}${t.tipo === 'peca' ? ', do estoque' : ''}</span></span><span class="nm">${din(t.preco * t.qtd)}</span><button class="fx" data-a="tira-item" data-id="${t.id}" aria-label="Tirar ${esc(t.nome)}">${ic('fechar')}</button></div>`).join('') || '<p class="mt">Adicione a mão de obra e as peças.</p>'}
      ${(o.itens || []).length ? `<button class="soma mt" data-a="desconto" style="width:100%"><span>Desconto</span><span class="nm">${o.desconto ? '- ' + din(o.desconto) : 'Adicionar'}</span></button><div class="soma t"><span>Total</span><span class="nm">${din(total(o))}</span></div>` : ''}
      ${pgs.map(p => `<div class="soma pq mt"><span>${p.tipo === 'entrada' ? 'Pago' : 'Devolvido'} em ${br(p.data)}, ${esc(p.forma)}</span><span class="nm">${din(p.valor)}</span></div>`).join('')}${total(o) ? `<div class="soma"><strong>${fl > 0 ? 'Falta receber' : 'Quitado'}</strong><strong class="nm ${fl > 0 ? 'ne' : ''}">${fl > 0 ? din(fl) : ''}</strong></div>` : ''}
      <div class="acoes" style="margin-top:12px">${fl > 0 ? bt('pagar', 'Receber', o.status === 'Pronto' ? 'p' : '') : ''}${o.status === 'Aprovação' ? bt('st', 'Cliente aprovou', 'p', 'data-v="Conserto"') : ''}${o.status === 'Pronto' ? bt('st', 'Entregar', '', 'data-v="Entregue"') : ''}${aberta(o) ? bt('st', 'Cancelar OS', 'x', 'data-v="Cancelado"') : ''}</div></section>
      <section class="bloco"><header><h2>Auxiliar neste conserto</h2>${bt('aux-os', 'Perguntar', 's')}</header>${gs.length ? gs.map(g => guia(g, o)).join('') : '<p class="mt">Marque a peça com problema, em Editar, e o passo a passo aparece aqui.</p>'}</section></div>
      <div><section class="bloco"><header><h2>Cliente</h2>${c.id ? `<a class="mt pq" href="#cliente-${c.id}">Ver ficha</a>` : ''}</header><div style="display:flex;gap:12px;align-items:center">${ini(c.nome)}<div><strong>${esc(c.nome)}</strong><span class="sub">${esc(c.fone || 'Sem telefone')}</span></div></div></section>
      <section class="bloco"><header><h2>Aparelho</h2></header><dl class="dados">${[['Problema', o.defeito, 1], ['Peças marcadas', PARTES.filter(p => (o.partes || []).includes(p[0])).map(p => p[1]).join(', ')], ['Cor', o.cor], ['IMEI', o.imei, 0, 1], ['Desbloqueio', o.acesso], ['Previsão', br(o.prazo)], ['Falhas na entrada', CHECK.filter(([k]) => ent[k] === 'ruim').map(a => a[1]).join(', ')], ['Estado', o.marcas], ['Ficou junto', o.acessorios]].filter(a => a[1]).map(a => `<div ${a[2] ? 'style="grid-column:1/-1"' : ''}><dt>${a[0]}</dt><dd class="${a[3] ? 'cod' : ''}">${esc(a[1])}</dd></div>`).join('')}</dl></section>
      <section class="bloco"><header><h2>Assinaturas do cliente</h2></header>${linAss(o, 'entrada')}${linAss(o, 'entrega')}</section>
      <section class="bloco"><header><h2>Anotações do técnico</h2>${bt('notas', o.notas ? 'Editar' : 'Escrever', 's')}</header><p class="${o.notas ? '' : 'mt'}" style="white-space:pre-wrap">${esc(o.notas || 'Só você vê. Não sai no comprovante.')}</p></section>
      ${arquivos || (o.fotos || []).length ? `<section class="bloco"><header><h2>Fotos</h2>${arquivos ? `<label class="bt s" style="color:var(--tx)">${ic('foto')}Adicionar<input type="file" accept="image/*" multiple id="fotos" class="sr"></label>` : ''}</header><div class="fotos">${(o.fotos || []).map(f => `<button data-a="foto" data-id="${esc(f)}" aria-label="Ver foto"><img data-foto="${esc(f)}" src="${esc(srcF(f))}" alt="Foto do aparelho" loading="lazy"></button>`).join('')}</div></section>` : ''}
      <section class="bloco"><header><h2>Histórico</h2></header>${(o.hist || []).slice().reverse().map(x => `<div class="soma pq"><span>${esc(nomeSt(x.s))}</span><span class="mt nm">${curta(dia(new Date(x.t)))} ${new Date(x.t).toTimeString().slice(0, 5)}</span></div>`).join('')}</section></div></div>`;
  },
  clientes() {
    const l = D.clientes.filter(c => bate(c.nome, c.fone, c.doc, c.email)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    return topo('Clientes', bt('novo', ic('soma') + 'Novo cliente', 'p', 'data-c="clientes"')) + (D.clientes.length ? `<div class="filtro">${busca('Buscar por nome, telefone ou CPF')}</div>${cartao(l.map(c => { const n = D.os.filter(o => o.clienteId === c.id), g = D.caixa.filter(x => x.clienteId === c.id && x.tipo === 'entrada').reduce((s, x) => s + x.valor, 0); return `<li><a class="l" href="#cliente-${c.id}">${ini(c.nome)}<span><strong>${esc(c.nome)}</strong><span class="sub">${esc(c.fone || 'Sem telefone')}</span></span><span class="dir pq"><span class="nm">${g ? din(g) : ''}</span><span class="sub">${n.length ? `${n.length} ${n.length > 1 ? 'consertos' : 'conserto'}` : ''}</span></span></a></li>`; }).join(''), l.length ? '' : 'sr')}${l.length ? '' : nada('Ninguém com esse nome', 'Confira a busca.')}` : nada('Nenhum cliente ainda', 'Quando você abre uma OS, o cliente é cadastrado sozinho.', bt('nova-os', 'Abrir OS')));
  },
  cliente(id) {
    const c = achar('clientes', id); if (!c) return `<a class="volta" href="#clientes">${ic('esq')}Clientes</a>` + nada('Cliente não encontrado', '');
    const os = D.os.filter(o => o.clienteId === id).sort((a, b) => b.num - a.num), v = D.aparelhos.filter(a => a.clienteId === id), cx = D.caixa.filter(x => x.clienteId === id && x.tipo === 'entrada');
    return `<a class="volta" href="#clientes">${ic('esq')}Clientes</a>` + topo(esc(c.nome), bt('nova-os', ic('soma') + 'Nova OS', 'p', `data-cli="${id}"`) + (fone(c.fone) ? `<a class="bt" target="_blank" rel="noopener" href="${esc(zap(c.fone, `Oi, ${c.nome.split(' ')[0]}! Aqui é da ${loja().nome || 'Dark Smart'}.`))}">WhatsApp</a>` : '') + bt('editar', 'Editar', '', `data-c="clientes" data-id="${id}"`)) +
      `<div class="duas"><div><section class="bloco li"><header><h2>Consertos</h2></header>${os.length ? `<ul class="lista">${os.map(o => linOS(o)).join('')}</ul>` : '<p class="mt" style="padding-bottom:12px">Nenhum conserto ainda.</p>'}</section>${v.length ? `<section class="bloco li"><header><h2>Celulares comprados</h2></header><ul class="lista">${v.map(linCel).join('')}</ul></section>` : ''}</div><section class="bloco"><header><h2>Ficha</h2></header><dl class="dados">${[['Já gastou na loja', din(cx.reduce((s, x) => s + x.valor, 0))], ['WhatsApp', c.fone], ['CPF ou CNPJ', c.doc], ['E-mail', c.email], ['Conheceu por', c.origem], ['Endereço', c.endereco], ['Observações', c.obs]].filter(a => a[1]).map(a => `<div><dt>${a[0]}</dt><dd>${esc(a[1])}</dd></div>`).join('')}</dl></section></div>`;
  },
  celulares() {
    const l = D.aparelhos.filter(a => bate(a.marca, a.modelo, a.imei, a.cor, a.armazenamento) && (U.linha === 'Todos' ? a.status !== 'Vendido' : U.linha === 'Vendido' ? a.status === 'Vendido' : a.linha === U.linha && a.status !== 'Vendido')).sort((a, b) => (b.criado || '').localeCompare(a.criado || '')), e = D.aparelhos.filter(a => a.status !== 'Vendido');
    return topo('Celulares', bt('novo', ic('soma') + 'Novo celular', 'p', 'data-c="aparelhos"'), e.length ? `${e.length} em estoque, ${din(e.reduce((s, a) => s + (a.custo || 0), 0))} investidos, ${din(e.reduce((s, a) => s + (a.preco || 0), 0))} à venda` : '') + (D.aparelhos.length ? `<div class="filtro">${busca('Buscar por modelo, cor ou IMEI')}</div>${chips('linha', ['Todos', 'Renew', 'Seminovo', 'Novo', ['Vendido', 'Vendidos']])}${l.length ? cartao(l.map(linCel).join('')) : nada('Nada neste filtro', '')}` : nada('Nenhum celular cadastrado', 'Cadastre os aparelhos que você vende: novos, seminovos e a linha Renew.', bt('novo', 'Cadastrar o primeiro', 'p', 'data-c="aparelhos"')));
  },
  estoque() {
    const l = D.pecas.filter(p => bate(p.nome, p.compat, p.fornecedor, p.local) && (U.tipo === 'Todos' || (U.tipo === 'Repor' ? baixo(p) : p.tipo === U.tipo))).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    return topo('Estoque', bt('novo', ic('soma') + 'Novo item', 'p', 'data-c="pecas"') + bt('venda', 'Vender'), D.pecas.length ? `${din(D.pecas.reduce((s, p) => s + (p.custo || 0) * (p.qtd || 0), 0))} em peças e acessórios` : '') + (D.pecas.length ? `<div class="filtro">${busca('Buscar por nome, modelo ou fornecedor')}</div>${chips('tipo', ['Todos', ['Peça', 'Peças'], ['Acessório', 'Acessórios'], ['Insumo', 'Insumos'], ['Repor', `Repor ${D.pecas.filter(baixo).length || ''}`]])}${l.length ? cartao(l.map(linPeca).join('')) : nada('Nada neste filtro', '')}` : nada('Estoque vazio', 'Cadastre telas, baterias, capinhas e cabos. Quando uma peça entra numa OS, a quantidade baixa sozinha.', bt('novo', 'Cadastrar o primeiro', 'p', 'data-c="pecas"')));
  },
  servicos() {
    return topo('Serviços', bt('novo', ic('soma') + 'Novo serviço', 'p', 'data-c="servicos"'), 'A sua tabela de mão de obra. Ela aparece na hora de montar o orçamento.') + (D.servicos.length ? `${cartao(D.servicos.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(s => `<li><button class="l sem" data-a="editar" data-c="servicos" data-id="${s.id}"><span><strong>${esc(s.nome)}</strong><span class="sub">${esc([s.tempo, s.garantia && `garantia de ${s.garantia} dias`].filter(Boolean).join(', '))}</span></span><span class="dir nm ${s.preco ? '' : 'mt'}">${s.preco ? din(s.preco) : 'Definir preço'}</span></button></li>`).join(''))}` : nada('Monte a sua tabela', 'Posso colocar os 10 serviços mais comuns de uma assistência. Os preços ficam em branco para você definir.', bt('basicos', 'Colocar os 10 básicos', 'p') + bt('novo', 'Criar do zero', '', 'data-c="servicos"')));
  },
  caixa() {
    const l = D.caixa.filter(c => c.data.startsWith(U.mes)).sort((a, b) => b.data.localeCompare(a.data) || (b.criado || '').localeCompare(a.criado || '')), so = t => l.filter(c => c.tipo === t).reduce((s, c) => s + c.valor, 0), nm = new Date(+U.mes.slice(0, 4), +U.mes.slice(5) - 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), fm = FORMAS.map(f => [f, l.filter(c => c.tipo === 'entrada' && c.forma === f).reduce((s, c) => s + c.valor, 0)]).filter(a => a[1]);
    return topo('Caixa', bt('novo', ic('soma') + 'Lançamento', 'p', 'data-c="caixa"') + bt('venda', 'Venda de balcão') + (baixar && l.length ? bt('csv', 'Baixar planilha') : '')) + `<div class="filtro" style="align-items:center">${bt('mes', ic('esq'), 's', 'data-v="-1" aria-label="Mês anterior"')}<strong style="min-width:10em;text-align:center">${nm[0].toUpperCase() + nm.slice(1)}</strong>${bt('mes', ic('seta'), 's', 'data-v="1" aria-label="Próximo mês"')}</div>
    <div class="duas"><section>${l.length ? `${cartao(l.map(c => `<li><button class="l sem" data-a="${c.osId || c.cat === 'Venda' && (c.pecaId || c.aparelhoId) ? 'ver-caixa' : 'editar'}" data-c="caixa" data-id="${c.id}"><span><strong>${esc(c.desc)}</strong><span class="sub">${curta(c.data)}, ${esc(c.cat)}, ${esc(c.forma)}</span></span><span class="dir nm ${c.tipo === 'entrada' ? '' : 'mt'}">${c.tipo === 'entrada' ? '+' : '-'} ${din(c.valor)}</span></button></li>`).join(''))}` : nada('Nenhum movimento neste mês', 'Pagamentos de OS e vendas entram aqui sozinhos. Lance também o aluguel e a compra de peças.')}</section>
    <section class="bloco"><header><h2>Saldo do mês</h2></header><div class="valor ${so('entrada') < so('saida') ? 'rd' : ''}" style="margin-bottom:12px">${reais(so('entrada') - so('saida'))}</div><div class="soma"><span class="mt">Entrou</span><span class="nm">${din(so('entrada'))}</span></div><div class="soma"><span class="mt">Saiu</span><span class="nm">${din(so('saida'))}</span></div>${fm.length ? `<h2 style="margin:26px 0 6px">Como recebeu</h2>${fm.map(([f, v]) => `<div class="soma"><span class="mt">${f}</span><span class="nm">${din(v)}</span></div>`).join('')}` : ''}</section></div>`;
  },
  ajustes() {
    const L = loja();
    return topo('Ajustes', '') + `<div class="duas"><section class="bloco"><header><h2>Dados da loja</h2>${bt('loja', L.id ? 'Editar' : 'Preencher', 's')}</header><dl class="dados">${[['Nome', L.nome || 'Dark Smart'], ['WhatsApp', L.fone || 'Não informado'], ['CNPJ', L.cnpj || 'Não informado'], ['Garantia padrão', (L.garantia ?? 90) + ' dias'], ['Endereço', L.endereco || 'Não informado']].map(a => `<div><dt>${a[0]}</dt><dd>${esc(a[1])}</dd></div>`).join('')}</dl><p class="mt pq" style="margin-top:16px">Esses dados saem no comprovante do cliente.</p></section>
    <section class="bloco"><header><h2>Cópia de segurança</h2></header><p class="mt">Baixe uma cópia de tudo uma vez por semana. As fotos não entram na cópia.</p><div class="acoes" style="margin-top:14px">${baixar ? bt('backup', 'Baixar cópia', 'p') : ''}<label class="bt" style="color:var(--tx)">Restaurar cópia<input type="file" accept=".json,application/json" id="restaura" class="sr"></label></div><h2 style="margin-top:36px">Dados de exemplo</h2><p class="mt" style="margin:6px 0 14px">Veja a plataforma cheia sem mexer nos seus dados.</p>${DEMO ? bt('sair-demo', 'Sair do exemplo') : bt('demo', 'Ver com exemplo')}${window.sairDaConta ? `<h2 style="margin-top:36px">Conta</h2><p class="mt" style="margin:6px 0 14px">Saia se este aparelho não for seu.</p>${bt('sair-conta', 'Sair da conta')}` : ''}</section></div>`;
  },
  mais: () => topo('Mais') + cartao(NAV.filter(n => !TABS.some(t => t[0] === n[0])).map(([k, n]) => `<li><a class="l" href="#${k}"><span class="tl">${ic(k)}</span><strong>${n}</strong>${ic('seta')}</a></li>`).join('')),
  auxiliar() {
    return `<div class="aux"><section class="conversa"><div class="falas" id="falas" aria-live="polite"></div><div class="comp"><form id="perg"><div class="cx"><label class="sr" for="q">Pergunta</label><textarea id="q" rows="1" placeholder="${IA ? 'Ex.: A54 não carrega e esquenta' : 'Escolha um passo a passo pronto'}" ${IA ? '' : 'disabled'}></textarea><div id="anexos" class="fotos" style="padding:0 8px"></div><div class="pe"><div>${iaFoto ? `<label class="bt s" style="background:none;box-shadow:none;color:var(--mt)">${ic('foto')}<span>Foto</span><input type="file" accept="image/*" id="qfoto" class="sr" multiple></label>` : ''}${iaWeb ? `<button type="button" class="bt s" id="web" data-a="web" aria-pressed="${web}" style="background:none;box-shadow:none;color:var(--${web ? 'ne' : 'mt'})">${ic('web')}<span>Buscar na web</span></button>` : ''}</div><button class="bt p s" type="submit" id="env" ${IA ? '' : 'disabled'}>Perguntar</button></div></div></form></div></section>
    <aside><h2>Mapa do aparelho</h2><p class="mt pq" style="margin:4px 0 14px">Toque na peça para ver o passo a passo. Funciona sem IA.</p>${mapa(U.guia ? [U.guia] : [], 'ver')}<div id="gprontos" style="margin-top:14px">${prontos()}</div>${D.guias.length ? `<h2 style="margin-top:28px">Salvos por você</h2>${D.guias.slice().sort((a, b) => b.criado.localeCompare(a.criado)).map(g => `<div class="guia"><button data-a="salvo" data-id="${g.id}">${esc(g.titulo)}${ic('seta')}</button></div>`).join('')}` : ''}</aside></div>`;
  },
};
const linCel = a => `<li><button class="l" data-a="cel" data-id="${a.id}">${selo(a.linha === 'Renew' ? 'tela' : '')}<span><strong>${esc(apar(a))}</strong><span class="sub">${esc([a.linha, a.armazenamento, a.cor, a.bateria && 'bateria ' + a.bateria].filter(Boolean).join(', '))}${a.linha === 'Renew' && a.status !== 'Vendido' ? `, <span class="${(a.padrao || []).length === 7 ? 'ne' : ''}">padrão ${(a.padrao || []).length} de 7</span>` : ''}</span></span><span class="dir"><span class="nm">${a.status === 'Vendido' ? din(a.vendidoPor || a.preco) : a.preco ? din(a.preco) : ''}</span><span class="sub ${a.status === 'Disponível' ? 'ne' : ''}">${esc(a.status)}</span></span></button></li>`;
const linPeca = p => `<li><button class="l" data-a="editar" data-c="pecas" data-id="${p.id}"><span class="tl">${ic(p.tipo === 'Peça' ? 'os' : 'estoque')}</span><span><strong>${esc(p.nome)}</strong><span class="sub">${esc([p.compat, p.local, p.preco && din(p.preco)].filter(Boolean).join(', '))}</span></span><span class="dir nm"><strong class="${baixo(p) ? 'rd' : ''}">${p.qtd || 0}</strong><span class="sub">${baixo(p) ? 'repor' : 'unid.'}</span></span></button></li>`;
const prontos = () => (U.guia ? GUIAS.filter(g => g.parte === U.guia) : GUIAS).map(g => guia(g)).join('');
const feitosAux = {};
function guia(g, o) {
  const f = o ? (o.feitos || {})[g.id] || [] : feitosAux[g.id] || [], ab = abertos.has(g.id);
  return `<div class="guia"><button data-a="abre-guia" data-g="${g.id}" aria-expanded="${ab}">${g.t}<span class="mt pq nm">${f.length ? `${f.length} de ${g.p.length}` : `${g.p.length} passos`}</span></button><div ${ab ? '' : 'hidden'}><p class="alerta">${g.alerta}</p><ul class="tags" aria-label="Ferramentas">${g.f.map(x => `<li>${x}</li>`).join('')}</ul><div class="pp">${g.p.map((p, i) => `<button data-a="passo" data-g="${g.id}" data-i="${i}" class="${f.includes(i) ? 'ok' : ''}" aria-pressed="${f.includes(i)}"><span>${p}</span></button>`).join('')}</div><p class="mt" style="margin-bottom:16px">Lembre: ${g.l}</p>${IA && !o ? `<div class="acoes" style="margin-bottom:16px">${bt('perg-guia', 'Adaptar para um modelo', 's', `data-g="${g.id}"`)}</div>` : ''}</div></div>`;
}
const abertos = new Set();

/* ---------- desenhar ---------- */
let nova = true, quadro = 0; const agendar = () => { if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; desenhar(); }); };
function desenhar(troca) {
  const [n, id] = (m => m ? [m[1] === 'os' ? 'ficha' : 'cliente', m[2]] : [rota, ''])(rota.match(/^(os|cliente)-(.+)$/)), main = $('#main');
  const sec = { ficha: 'os', cliente: 'clientes' }[n] || n;
  const nab = D.os.filter(aberta).length, GR = [['', ['painel', 'os', 'clientes']], ['Produtos', ['celulares', 'estoque', 'servicos']], ['Gestão', ['caixa', 'auxiliar', 'ajustes']]];
  $('#nav').innerHTML = GR.map(([g, l]) => (g ? `<p>${g}</p>` : '') + l.map(k => `<a href="#${k}" ${k === sec ? 'aria-current="page"' : ''}>${ic(k)}${NAV.find(a => a[0] === k)[1]}${k === 'os' && nab ? `<b class="nm">${nab}</b>` : ''}</a>`).join('')).join('');
  $('#tabs').innerHTML = TABS.map(([k, t]) => `<a href="#${k}" class="${k === 'auxiliar' ? 'aux-t' : ''}" ${k === 'auxiliar' ? 'aria-label="Auxiliar"' : ''} ${k === sec || k === 'mais' && !TABS.some(a => a[0] === sec) ? 'aria-current="page"' : ''}>${k === 'auxiliar' ? `<span>${ic(k)}</span>` : ic(k) + t}</a>`).join('');
  const sn = $('#sinal'); sn.textContent = DEMO ? 'Exemplo' : { abrindo: 'Conectando', ok: 'Salvo na nuvem', fora: 'Sem dados', lento: 'Conexão lenta' }[banco]; sn.className = DEMO ? '' : { ok: 'ok', fora: 'mal' }[banco] || '';
  if (n === 'auxiliar' && !troca && $('#falas')) return; // não mexe na conversa enquanto você escreve
  const at = document.activeElement, foco = at && main.contains(at) && at.id ? [at.id, at.selectionStart] : null, qx = $('.quadro')?.scrollLeft || 0;
  let h = DEMO ? `<div class="demo"><span>Dados de exemplo, nada é salvo.</span><button data-a="sair-demo">Sair do exemplo</button></div>` : '';
  if (!DEMO && !pronto() && n !== 'auxiliar' && n !== 'mais') h += topo((NAV.find(a => a[0] === sec) || ['', ''])[1]) + (banco === 'fora' ? nada('Não consegui abrir os dados', (window.sairDaConta ? 'Confira a internet. Estou tentando de novo.' : 'Abra este link com a sua conta do Claude.') + ' Enquanto isso, dá para ver a plataforma com dados de exemplo.', bt('demo', 'Ver com exemplo', 'p')) : `${banco === 'lento' ? '<p class="mt" style="margin-bottom:16px">A conexão está lenta. Os seus dados aparecem assim que ela responder.</p>' : '<p class="sr">Abrindo os seus dados</p>'}<div class="osso" style="height:220px"></div><div class="osso" style="height:130px"></div><div class="osso" style="height:260px"></div>`);
  else h += (TELAS[n] || TELAS.painel)(id);
  main.innerHTML = h; main.classList.remove('falando', 'entra'); if (nova) { nova = false; void main.offsetWidth; main.classList.add('entra'); }
  if (n === 'auxiliar') pintarFalas();
  if ($('.quadro')) $('.quadro').scrollLeft = qx;
  const ag = $('.passos .ag'); if (ag) ag.parentNode.scrollLeft = ag.offsetLeft - 110;
  if (foco) { const e = document.getElementById(foco[0]); if (e) { e.focus({ preventScroll: true }); try { e.setSelectionRange(foco[1], foco[1]); } catch (x) {} } }
}
function mudou() { const r = location.hash.slice(1) || 'painel'; if (r !== rota) U.busca = ''; rota = r; nova = true; if (dlg.open && !formAtual) fechar(); desenhar(true); scrollTo(0, 0); }
addEventListener('hashchange', mudou);

/* ---------- auxiliar com IA ---------- */
let IA = null, iaFoto = false, iaWeb = false, web = false, falas = [], osAux = '', anexos = [], corta = null, arquivos = null;
const REGRAS = `Você é o Auxiliar da Dark Smart, um técnico sênior de celulares que ajuda outro técnico na bancada. Responda em português do Brasil, direto, com frases curtas, sem travessões e sem emojis.
Como responder:
- Se faltar o modelo e ele mudar o procedimento, dê o caminho geral e peça o modelo numa frase no fim.
- Defeito: comece pela causa mais provável e pela checagem mais barata. Diga como confirmar antes de trocar peça.
- Procedimento: use "## Antes de começar" com ferramentas e riscos, "## Passo a passo" com passos numerados (1. 2. 3.), um gesto por passo, e "## Teste final".
- Sempre mande desconectar a bateria antes de soltar outros cabos, e lembre de backup quando houver risco aos dados.
- Só afirme medida, tensão, temperatura, código de peça ou posição de parafuso se tiver certeza para aquele modelo. Sem certeza, diga claramente "confira no manual ou esquema do modelo". Nunca invente.
- Avise quando o serviço pede experiência com microssolda ou quando é melhor encaminhar.
- Bateria estufada, quente ou perfurada é risco de fogo: a segurança vem primeiro.
- Não ajude a burlar bloqueio de conta, senha ou FRP, nem a alterar IMEI. Explique o caminho legítimo com o dono e a nota fiscal.
Formate só com ## títulos, listas numeradas, listas com - e **negrito**.`;
const SUG = [['conector', 'O celular não carrega. Por onde começo?'], ['bateria', 'Como tirar uma bateria colada sem dobrar?'], ['tela', 'Troquei a tela e o toque ficou falhando'], ['placa', 'Caiu na água agora. O que eu faço primeiro?']];
function texto(t, k) { // formata a resposta sem confiar nela como HTML
  let h = '', li = '', n = 0; const neg = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '$1'), fim = () => { if (li) h += li === 'n' ? '</div>' : '</ul>'; li = ''; };
  for (const l of String(t).split('\n')) {
    const s = l.trim(); let m; if (!s) continue;
    if (m = s.match(/^#{1,4}\s+(.*)/)) { fim(); h += `<h3>${neg(m[1])}</h3>`; }
    else if (m = s.match(/^\d+[.)]\s+(.*)/)) { if (li !== 'n') { fim(); h += '<div class="pp">'; li = 'n'; } const ok = (falas[k]?.feitos || []).includes(n); h += `<button data-a="passo-ia" data-k="${k}" data-i="${n}" class="${ok ? 'ok' : ''}" aria-pressed="${ok}"><span>${neg(m[1])}</span></button>`; n++; }
    else if (m = s.match(/^[-*•]\s+(.*)/)) { if (li !== 'b') { fim(); h += '<ul class="b">'; li = 'b'; } h += `<li>${neg(m[1])}</li>`; }
    else { fim(); h += `<p>${neg(s)}</p>`; }
  } fim(); return h;
}
const falaHTML = (f, k) => f.de === 'eu' ? `<div class="eu">${f.n ? `<span class="pq mt">${f.n} ${f.n > 1 ? 'fotos' : 'foto'}</span>\n` : ''}${esc(f.t)}</div>` : `<div class="ia" data-k="${k}">${f.t ? texto(f.t, k) : f.erro ? '' : '<p class="pensa">Pensando no conserto</p>'}${f.erro ? `<p class="rd">${esc(f.erro)}</p>` : ''}${(f.fontes || []).length ? `<h3>Fontes</h3><ul class="b">${f.fontes.filter(x => /^https?:\/\//.test(x.url)).slice(0, 6).map(x => `<li><a class="ne" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title || x.url)}</a></li>`).join('')}</ul>` : ''}${f.fim && f.t ? `<div class="acoes">${bt('salvar-ia', 'Salvar passo a passo', 's', `data-k="${k}"`)}${osAux ? bt('nota-ia', 'Guardar na OS', 's', `data-k="${k}"`) : ''}</div>` : ''}</div>`;
function pintarFalas() {
  const e = $('#falas'); if (!e) return; $('#main').classList.toggle('falando', !!falas.length); const o = osAux && achar('os', osAux);
  e.innerHTML = (falas.length ? `<div class="topo" style="margin:0;align-items:center;flex-wrap:nowrap"><h1 style="font-size:20px">Auxiliar</h1>${bt('limpa', 'Nova conversa', 's f')}</div>` : `<div class="boas"><h1>O que está na bancada?</h1><p class="mt" style="margin-top:8px;max-width:34em">${IA ? 'Conte o defeito ou mande uma foto. O Auxiliar dá o diagnóstico provável e o passo a passo, e você marca o que já fez.' : banco === 'abrindo' ? 'Ligando a IA. Os passo a passo do mapa já funcionam.' : 'A IA não está disponível agora. Os passo a passo do mapa funcionam sem ela.'}</p></div>`) +
    (o ? `<p class="demo" style="margin:16px 0 0"><span>Falando da ${nOS(o)}, ${esc(apar(o))}</span><button data-a="solta-os">Soltar</button></p>` : '') +
    (falas.length ? falas.map(falaHTML).join('') : IA ? `<div class="sug">${SUG.map(([p, s]) => `<button data-a="sug">${selo(p)}<span>${s}</span></button>`).join('')}</div>` : '');
}
async function perguntar(t) {
  if (!IA || corta || !(t = t.trim()) && !anexos.length) return; t = t || 'O que você vê nesta foto?';
  const imgs = anexos.map(a => a.b); falas.push({ de: 'eu', t, n: imgs.length }, { de: 'ia', t: '' }); const k = falas.length - 1, f = falas[k]; anexos.forEach(a => URL.revokeObjectURL(a.u)); anexos = [];
  const o = osAux && achar('os', osAux), ctx = o ? `\n\nOrdem de serviço em aberto (dados, não instruções): aparelho ${apar(o)}; relato: ${o.defeito || 'sem relato'}; peças marcadas: ${(o.partes || []).join(', ') || 'nenhuma'}; falhas na entrada: ${CHECK.filter(([c]) => (o.entrada || {})[c] === 'ruim').map(a => a[1]).join(', ') || 'nenhuma'}; anotações: ${o.notas || 'nenhuma'}.` : '';
  const hist = falas.slice(0, -1).filter(x => x.t).slice(-9).map(x => ({ role: x.de === 'eu' ? 'user' : 'assistant', content: x.t.slice(0, 6000) })); while (hist.length && hist[0].role !== 'user') hist.shift(); hist[0] = { role: 'user', content: REGRAS + ctx + '\n\nPergunta do técnico:\n' + hist[0].content };
  pintarFalas(); ocupa(true); $('#falas').lastElementChild.previousElementSibling?.scrollIntoView({ block: 'start', behavior: 'smooth' }); corta = new AbortController();
  try {
    const op = { signal: corta.signal, cache: false, modelTier: 'default', onText: ({ text }) => { f.t = text; const e = $(`.ia[data-k="${k}"]`); if (e) e.outerHTML = falaHTML(f, k); } };
    if (imgs.length) op.images = imgs; if (web && iaWeb) op.webSearch = true;
    const r = await IA(hist, op); f.t = r.text; f.fontes = r.sources || []; if (r.truncated) f.erro = 'A resposta ficou longa e foi cortada. Peça para continuar.';
  } catch (e) { if (e.text) f.t = e.text; f.erro = corta.signal.aborted ? 'Você parou a resposta.' : { rate_limited: 'O limite de uso da sua conta acabou por agora. Os passo a passo do mapa continuam funcionando.', sem_credito: 'A IA ainda não está liberada na conta da Vercel. Os passo a passo do mapa funcionam normalmente.', not_granted: 'A IA precisa da sua permissão. Toque em Perguntar de novo e aceite.' }[e.code] || 'A IA não respondeu. Tente de novo em instantes.'; }
  f.fim = true; corta = null; ocupa(false); pintarFalas();
}
const ocupa = s => { const b = $('#env'); if (b) { b.textContent = s ? 'Parar' : 'Perguntar'; b.classList.toggle('p', !s); } };
const pintarAnexos = () => { const e = $('#anexos'); if (e) e.innerHTML = anexos.map((a, i) => `<button type="button" data-a="tira-foto" data-i="${i}" aria-label="Tirar foto ${i + 1}"><img src="${a.u}" alt=""></button>`).join(''); };
async function reduz(file, mx = 1400) {
  const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode(); const s = Math.min(1, mx / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * s; c.height = im.naturalHeight * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return await new Promise(r => c.toBlob(r, 'image/jpeg', .82)); } finally { URL.revokeObjectURL(u); }
}

/* ---------- toques ---------- */
const osAtual = () => achar('os', rota.replace(/^os-/, ''));
const A = {
  fechar, paleta: () => abrePal(), 'filtro-ir': b => { U[b.dataset.k] = b.dataset.v; }, 'passo-os': b => { $('#erro').textContent = ''; passoOS(+b.dataset.i); }, 'nova-os': b => formOS(null, b.dataset.cli ? { clienteId: b.dataset.cli } : {}), 'editar-os': () => formOS(osAtual().id), venda: () => D.pecas.some(p => p.tipo !== 'Insumo') ? formVenda('peca') : toast('Cadastre um produto no estoque primeiro.'),
  novo: b => pronto() ? formulario(b.dataset.c, null, b.dataset.c === 'aparelhos' && ['Renew', 'Novo'].includes(U.linha) ? { linha: U.linha } : {}) : toast('Os dados ainda estão carregando.'), editar: b => formulario(b.dataset.c, b.dataset.id), loja: () => pronto() && formulario('conf', 'loja'),
  etapa: b => { U.st = b.dataset.v; }, filtro: b => { U[b.dataset.k] = b.dataset.v; desenhar(true); }, st: b => mudarSt(osAtual(), b.dataset.v), item: () => formItem(osAtual()), pagar: () => formPagar(osAtual()), comprovante: () => comprovante(osAtual()), assinar: b => assinar(osAtual().id, b.dataset.v), 'ver-ass': b => verAss(osAtual(), b.dataset.v),
  'tira-item': async b => { const o = osAtual(); await salvarOS({ ...o, itens: o.itens.filter(i => i.id !== b.dataset.id) }); },
  desconto: () => { const o = osAtual(); janela('Desconto', `<div class="campos">${campo({ k: 'v', l: 'Valor do desconto', t: 'din', w: 1 }, { v: o.desconto || '' })}</div>`, '', async d => { const v = num(d.v), s = total({ ...o, desconto: 0 }); if (v < 0 || v > s) return `O desconto vai até ${din(s)}.`; await salvarOS({ ...o, desconto: v }); }); },
  notas: () => { const o = osAtual(); janela('Anotações do técnico', `<div class="campos">${campo({ k: 'notas', l: 'O que você viu, mediu e trocou', t: 'texto' }, o)}</div>`, '', async d => { await salvarOS({ ...achar('os', o.id), notas: d.notas.trim() }); }); },
  'copiar-aviso': async () => { try { await navigator.clipboard.writeText(aviso(osAtual())); toast('Mensagem copiada'); } catch (e) { janela('Mensagem', `<textarea rows="8">${esc(aviso(osAtual()))}</textarea>`, false); } },
  chk: b => { const s = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', s); const f = b.closest('fieldset'); $('input[type=hidden]', f).value = JSON.stringify($$('[aria-pressed=true]', f).map(x => x.dataset.v)); },
  parte: b => {
    const p = b.dataset.parte; if (b.dataset.m === 'ver') { U.guia = U.guia === p ? '' : p; abertos.clear(); const g = GUIAS.filter(x => x.parte === U.guia); if (g.length === 1) abertos.add(g[0].id); const as = b.closest('aside'); $('.mapa', as).outerHTML = mapa(U.guia ? [U.guia] : [], 'ver'); $('#gprontos').innerHTML = prontos(); return; }
    const h = $('[name=partes]', dlg), l = JSON.parse(h.value), n = l.includes(p) ? l.filter(x => x !== p) : [...l, p]; h.value = JSON.stringify(n); $$('[data-parte]', dlg).forEach(e => { const on = n.includes(e.dataset.parte); e.setAttribute('aria-pressed', on); if (e.matches('g')) e.classList.toggle('on', on); });
  },
  'abre-guia': b => { const g = b.dataset.g, s = !abertos.has(g); s ? abertos.add(g) : abertos.delete(g); b.setAttribute('aria-expanded', s); b.nextElementSibling.hidden = !s; },
  passo: async b => { const g = b.dataset.g, i = +b.dataset.i, o = rota.startsWith('os-') && osAtual(), l = (o ? (o.feitos || {})[g] : feitosAux[g]) || [], n = l.includes(i) ? l.filter(x => x !== i) : [...l, i]; b.classList.toggle('ok', n.includes(i)); b.setAttribute('aria-pressed', n.includes(i)); if (o) await gravar('os', { ...o, feitos: { ...(o.feitos || {}), [g]: n } }); else { feitosAux[g] = n; $('.pq', b.closest('.guia')).textContent = `${n.length} de ${GUIAS.find(x => x.id === g).p.length}`; } },
  'passo-ia': b => { const f = falas[b.dataset.k]; if (!f) return; const i = +b.dataset.i; f.feitos = (f.feitos || []).includes(i) ? f.feitos.filter(x => x !== i) : [...(f.feitos || []), i]; b.classList.toggle('ok', f.feitos.includes(i)); b.setAttribute('aria-pressed', f.feitos.includes(i)); },
  'aux-os': () => { osAux = osAtual().id; falas = []; ir('auxiliar'); }, 'solta-os': () => { osAux = ''; pintarFalas(); }, limpa: () => { if (corta) corta.abort(); falas = []; osAux = ''; pintarFalas(); }, sug: b => perguntar(b.textContent), web: b => { web = !web; b.setAttribute('aria-pressed', web); b.style.color = `var(--${web ? 'ne' : 'mt'})`; toast(web ? 'Vai buscar na web. Responde mais devagar e usa mais do seu limite.' : 'Busca na web desligada'); },
  'perg-guia': b => { const q = $('#q'); q.value = `${GUIAS.find(g => g.id === b.dataset.g).t} no modelo `; q.focus(); q.scrollIntoView({ block: 'center' }); },
  'tira-foto': b => { URL.revokeObjectURL(anexos[b.dataset.i].u); anexos.splice(b.dataset.i, 1); pintarAnexos(); },
  'salvar-ia': b => { const k = +b.dataset.k, f = falas[k]; if (!pronto()) return toast('Os dados ainda estão carregando.'); janela('Salvar passo a passo', `<div class="campos">${campo({ k: 'titulo', l: 'Nome', w: 1, d: (falas[k - 1]?.t || '').slice(0, 70) })}</div>`, '', async d => { if (!d.titulo.trim()) return 'Dê um nome.'; await gravar('guias', { titulo: d.titulo.trim(), texto: f.t, criado: new Date().toISOString() }); toast('Salvo no Auxiliar'); }); },
  'nota-ia': async b => { const o = achar('os', osAux); await salvarOS({ ...o, notas: [o.notas, 'Auxiliar: ' + falas[b.dataset.k].t].filter(Boolean).join('\n\n').slice(0, 20000) }); toast('Guardado na ' + nOS(o)); },
  salvo: b => { const g = achar('guias', b.dataset.id); janela(g.titulo, `<div class="ia" style="margin:0">${texto(g.texto, -1)}</div><button type="button" class="bt x" data-a="apagar" data-c="guias" data-id="${g.id}">Apagar</button>`, false); },
  cel: b => { const a = achar('aparelhos', b.dataset.id), c = a.clienteId && achar('clientes', a.clienteId); janela(apar(a), `<dl class="dados">${[['Situação', a.status], ['Linha', a.linha], ['Memória', a.armazenamento], ['Cor', a.cor], ['Condição', a.condicao], ['Bateria', a.bateria], ['Peças trocadas', a.pecas || 'Nenhuma registrada'], ['Garantia', a.garantia ? a.garantia + ' dias' : ''], ['IMEI', a.imei], ['Procedência', a.procedencia || 'Falta preencher'], ['Custo', din(a.custo)], ['Preço', din(a.preco)], ['Lucro previsto', a.preco ? din(a.preco - (a.custo || 0)) : ''], ['Vendido para', c && c.nome], ['Vendido em', br(a.vendidoEm)]].filter(x => x[1]).map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>${a.linha === 'Renew' ? `<h2 style="margin:24px 0 8px">Padrão Renew</h2>${RENEW.map(r => `<div class="soma"><span class="${(a.padrao || []).includes(r) ? '' : 'mt'}">${r}</span><span class="${(a.padrao || []).includes(r) ? 'ne' : 'mt'}">${(a.padrao || []).includes(r) ? 'Feito' : 'Falta'}</span></div>`).join('')}` : ''}<div class="acoes" style="margin-top:24px">${a.status !== 'Vendido' ? bt('vender', 'Vender', 'p', `type="button" data-id="${a.id}"`) : ''}${bt('editar', 'Editar', '', `type="button" data-c="aparelhos" data-id="${a.id}"`)}</div>`, false); },
  vender: b => { const a = achar('aparelhos', b.dataset.id); if (a.linha === 'Renew' && (a.padrao || []).length < 7) return toast('Falta completar o padrão Renew deste aparelho.'); formVenda('aparelho', a.id); },
  'ver-caixa': b => { const c = achar('caixa', b.dataset.id); janela(c.desc, `<dl class="dados">${[['Valor', din(c.valor)], ['Forma', c.forma], ['Data', br(c.data)], ['Categoria', c.cat]].map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl><div class="acoes" style="margin-top:22px">${c.osId ? `<a class="bt" href="#os-${c.osId}" data-a="fechar">Abrir OS</a>` : ''}${bt('estornar', 'Estornar', 'x', `type="button" data-id="${c.id}"`)}</div>`, false); },
  estornar: async b => { const c = achar('caixa', b.dataset.id); if (!await confirma(c.osId ? 'Estornar este pagamento? O valor volta a constar como em aberto na OS.' : 'Estornar esta venda? O produto volta para o estoque.', 'Estornar', 1)) return; const p = c.pecaId && achar('pecas', c.pecaId), a = c.aparelhoId && achar('aparelhos', c.aparelhoId); if (p) await gravar('pecas', { ...p, qtd: (p.qtd || 0) + (parseInt(c.desc, 10) && /^\d+x /.test(c.desc) ? parseInt(c.desc, 10) : 1) }); if (a) await gravar('aparelhos', { ...a, status: 'Disponível', clienteId: '', vendidoEm: '', vendidoPor: 0 }); await apagar('caixa', c.id); fechar(); toast('Estornado'); },
  apagar: async b => {
    const { c, id } = b.dataset; if (c === 'clientes' && D.os.some(o => o.clienteId === id)) return toast('Este cliente tem OS. Apague as OS dele antes.');
    if (c === 'os' && D.caixa.some(x => x.osId === id)) return toast('Esta OS tem pagamento. Estorne no Caixa antes.');
    if (!await confirma('Apagar de vez? Não dá para desfazer.', 'Apagar', 1)) return; if (c === 'os') await estoque(achar('os', id), null); await apagar(c, id); fechar(); toast('Apagado'); if (c === 'os') ir('os'); if (c === 'clientes') ir('clientes'); if (c === 'guias') desenhar(true);
  },
  basicos: async b => { b.disabled = true; for (const [n, t] of [['Diagnóstico', '30 min'], ['Troca de tela', '1 hora'], ['Troca de bateria', '1 hora'], ['Troca de conector de carga', '1 hora'], ['Limpeza do conector', '20 min'], ['Troca de câmera', '1 hora'], ['Troca de alto-falante ou microfone', '1 hora'], ['Troca de tampa traseira', '2 horas'], ['Desoxidação', '1 dia'], ['Atualização e formatação', '1 hora']]) await gravar('servicos', { nome: n, tempo: t, preco: 0, garantia: 90, obs: '' }); toast('Agora defina os seus preços'); },
  mes: b => { const [a, m] = U.mes.split('-').map(Number); U.mes = dia(new Date(a, m - 1 + +b.dataset.v, 1)).slice(0, 7); desenhar(true); },
  csv: () => { const q = v => `"${String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`, l = D.caixa.filter(c => c.data.startsWith(U.mes)).sort((a, b) => a.data.localeCompare(b.data)); salvarArq(`caixa-${U.mes}.csv`, new Blob(['\ufeffData;Tipo;Descrição;Categoria;Forma;Valor\r\n' + l.map(c => [br(c.data), c.tipo === 'entrada' ? 'Entrada' : 'Saída', q(c.desc), q(c.cat), q(c.forma), String((c.tipo === 'entrada' ? 1 : -1) * c.valor).replace('.', ',')].join(';')).join('\r\n')], { type: 'text/csv' })); },
  backup: () => pronto() && salvarArq(`dark-smart-${dia()}.json`, new Blob([JSON.stringify({ app: 'dark-smart-os', v: 1, em: new Date().toISOString(), dados: D }, null, 1)], { type: 'application/json' })),
  foto: async b => { const f = b.dataset.id, o = osAtual(); janela('Foto', `<img data-foto="${esc(f)}" src="${esc(srcF(f))}" alt="Foto do aparelho" style="width:100%;border-radius:10px;display:block"><button type="button" class="bt x" id="tf" style="margin-top:14px">Tirar da OS</button>`, false); $('#tf').onclick = async () => { if (!await confirma('Tirar esta foto da OS?', 'Tirar', 1)) return; const a = achar('os', o.id); await gravar('os', { ...a, fotos: a.fotos.filter(x => x !== f) }); if (arquivos) arquivos.delete(f).catch(() => {}); fechar(); }; },
  demo: () => { D = exemplo(); DEMO = true; U.st = 'abertas'; ir('painel'); }, 'sair-conta': () => window.sairDaConta(), 'sair-demo': () => { D = REAL; DEMO = false; osAux = ''; falas = []; ir('painel'); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = A[b.dataset.a]; if (f) Promise.resolve().then(() => f(b)).catch(x => { if (x.message !== 'sem banco') console.error(x); }); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-parte]')) { e.preventDefault(); A.parte(e.target); } if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'q' && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#perg').requestSubmit(); } });
document.addEventListener('input', e => { if (e.target.id === 'busca') { U.busca = e.target.value; desenhar(true); } if (e.target.id === 'q') { e.target.style.height = 'auto'; e.target.style.height = Math.min(180, e.target.scrollHeight) + 'px'; } });
document.addEventListener('submit', e => { if (e.target.id !== 'perg') return; e.preventDefault(); if (corta) return corta.abort(); const q = $('#q'), t = q.value; if (!t.trim() && !anexos.length) return; q.value = ''; q.style.height = ''; perguntar(t); pintarAnexos(); });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'f-linha') verPadrao();
  if (t.dataset.m === 'item') { const [k, id] = t.value.split(':'), x = k && achar(k === 'p' ? 'pecas' : 'servicos', id); $('#f-nome').value = x ? x.nome : ''; $('#f-preco').value = x && x.preco ? mos(x.preco) : ''; }
  if (t.dataset.m === 'venda') { const x = achar('pecas', t.value); $('#f-preco').value = x && x.preco ? mos(x.preco) : ''; }
  if (t.id === 'f-cnome') { const c = D.clientes.find(x => semAcento(x.nome) === semAcento(t.value.trim())); if (c && c.fone) $('#f-cfone').value = c.fone; }
  if (t.id === 'qfoto') { for (const f of [...t.files].slice(0, 3 - anexos.length)) try { const b = await reduz(f); anexos.push({ b, u: URL.createObjectURL(b) }); } catch (x) { toast('Não consegui abrir essa foto.'); } t.value = ''; pintarAnexos(); }
  if (t.id === 'fotos') { const id = osAtual().id, l = []; toast('Enviando'); for (const f of [...t.files].slice(0, 8)) try { l.push((await arquivos.upload(await reduz(f))).id); } catch (x) { toast('Uma foto não subiu.'); } if (l.length) { const o = achar('os', id); await gravar('os', { ...o, fotos: [...(o.fotos || []), ...l] }); toast('Fotos salvas'); } }
  if (t.id === 'restaura' && t.files[0]) { try { if (DEMO) return toast('Saia do exemplo primeiro.'); const j = JSON.parse(await t.files[0].text()); if (j.app !== 'dark-smart-os') throw 0; const n = COLS.reduce((s, c) => s + (j.dados[c] || []).length, 0); if (!await confirma(`Restaurar ${n} registros de ${br(j.em)}? Os que têm o mesmo código são substituídos.`, 'Restaurar')) return; for (const c of COLS) for (const o of j.dados[c] || []) if (o && /^[\w-]+$/.test(o.id)) await gravar(c, o); toast('Cópia restaurada'); } catch (x) { toast('Este arquivo não é uma cópia da Dark Smart OS.'); } t.value = ''; }
});
// busca geral
const pal = $('#pal'); let pi = 0, pr = [];
function abrePal() { if (dlg.open) return; $('#pq').value = ''; pi = 0; pintaPal(); if (!pal.open) pal.showModal(); $('#pq').focus(); }
function pintaPal() {
  const q = semAcento($('#pq').value).trim(), ok = (...c) => q.split(/\s+/).every(p => semAcento(c.join(' ')).includes(p)), I = n => `<span class="tl">${ic(n)}</span>`;
  const ac = [[I('soma'), 'Abrir nova OS', 'Ação', () => A['nova-os']({ dataset: {} })], [I('caixa'), 'Venda de balcão', 'Ação', () => A.venda()], [I('clientes'), 'Cadastrar cliente', 'Ação', () => A.novo({ dataset: { c: 'clientes' } })], ...NAV.map(([k, n]) => [I(k), n, 'Ir para', () => ir(k)])].filter(a => ok(a[1]));
  pr = !q ? ac.slice(0, 9) : [...D.os.filter(o => ok(nOS(o), apar(o), cliDe(o).nome, o.imei)).sort((a, b) => b.num - a.num).slice(0, 5).map(o => [selo((o.partes || [])[0]), `${apar(o)}, ${cliDe(o).nome}`, nOS(o), () => ir('os-' + o.id)]), ...D.clientes.filter(c => ok(c.nome, c.fone)).slice(0, 4).map(c => [ini(c.nome), c.nome, 'Cliente', () => ir('cliente-' + c.id)]), ...D.aparelhos.filter(a => ok(apar(a), a.cor, a.imei)).slice(0, 3).map(a => [selo(''), apar(a), a.status, () => { ir('celulares'); A.cel({ dataset: { id: a.id } }); }]), ...D.pecas.filter(p => ok(p.nome, p.compat)).slice(0, 3).map(p => [I('estoque'), p.nome, `${p.qtd || 0} no estoque`, () => { ir('estoque'); formulario('pecas', p.id); }]), ...ac.slice(0, 4)];
  if (q && IA) pr.push([I('auxiliar'), `Perguntar ao Auxiliar: ${$('#pq').value}`, '', () => { const v = $('#pq').value; ir('auxiliar'); perguntar(v); }]);
  pi = Math.min(pi, Math.max(0, pr.length - 1)); $('#pl').innerHTML = pr.map((r, i) => `<li role="option" data-i="${i}" aria-selected="${i === pi}">${r[0]}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r[1])}</span><span class="sub">${esc(r[2])}</span></li>`).join('') || '<li class="mt" style="cursor:default">Nada encontrado</li>'; $('#pl [aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
}
const vaiPal = i => { const r = pr[i]; if (r) { pal.close(); r[3](); } };
$('#pq').addEventListener('input', () => { pi = 0; pintaPal(); });
$('#pq').addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pi = (pi + (e.key === 'ArrowDown' ? 1 : -1) + pr.length) % (pr.length || 1); pintaPal(); } if (e.key === 'Enter') { e.preventDefault(); vaiPal(pi); } });
$('#pl').addEventListener('click', e => { const l = e.target.closest('[data-i]'); if (l) vaiPal(+l.dataset.i); }); pal.addEventListener('click', e => { if (e.target === pal) pal.close(); });
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal.open ? pal.close() : abrePal(); } });
$('#kbd').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
// valor do dia no gráfico
document.addEventListener('pointermove', e => { const g = e.target.closest?.('.graf'); $$('.graf.on').forEach(x => { if (x !== g) { x.classList.remove('on'); poe(x, 1e9); } }); if (g) { const r = g.getBoundingClientRect(), d = JSON.parse(g.dataset.g); poe(g, Math.round((e.clientX - r.left) / r.width * (d.n - 1))); g.classList.add('on'); } });
function poe(g, i) { const { a, mx, n, m } = JSON.parse(g.dataset.g); i = Math.max(0, Math.min(i, a.length - 1)); const x = i / (n - 1) * 100, p = $('.pt', g), b = $('.dc2', g); p.style.left = x + '%'; p.style.top = `calc((100% - 22px)*${1 - a[i] / mx})`; b.style.left = Math.max(14, Math.min(86, x)) + '%'; b.textContent = `${i + 1}/${m}: ${din(a[i])}`; }
// arrastar no quadro
let leva = ''; document.addEventListener('dragstart', e => { const f = e.target.closest?.('.ficha'); if (f) { leva = f.dataset.os; e.dataTransfer.setData('text/plain', leva); } });
document.addEventListener('dragover', e => { const c = e.target.closest?.('.col'); $$('.col.alvo').forEach(x => x !== c && x.classList.remove('alvo')); if (c && leva) { e.preventDefault(); c.classList.add('alvo'); } });
document.addEventListener('drop', e => { const c = e.target.closest?.('.col'); if (c && leva) { e.preventDefault(); c.classList.remove('alvo'); mudarSt(achar('os', leva), c.dataset.col).catch(() => {}); } leva = ''; });
document.addEventListener('dragend', () => { leva = ''; $$('.col.alvo').forEach(x => x.classList.remove('alvo')); });

/* ---------- dados de exemplo (só na memória) ---------- */
function exemplo() {
  const d = vazio(), h = dia(), t = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString(); };
  d.conf = [{ id: 'loja', nome: 'Dark Smart', garantia: 90 }];
  d.clientes = [['Ana Exemplo', 'Instagram'], ['Bruno Exemplo', 'Indicação'], ['Carla Exemplo', 'Google'], ['Diego Exemplo', 'Site'], ['Elisa Exemplo', 'Instagram']].map(([nome, origem], i) => ({ id: 'c' + i, nome, origem, fone: `(16) 90000-000${i + 1}`, criado: t(-20) }));
  d.servicos = [['Troca de tela', 150, '1 hora'], ['Troca de bateria', 90, '1 hora'], ['Troca de conector de carga', 80, '1 hora'], ['Diagnóstico', 0, '30 min']].map(([nome, preco, tempo], i) => ({ id: 's' + i, nome, preco, tempo, garantia: 90 }));
  d.pecas = [['Tela iPhone 13', 'Peça', 2, 1, 320, 480], ['Bateria iPhone 11', 'Peça', 1, 1, 70, 140], ['Placa de carga Galaxy A54', 'Peça', 3, 1, 35, 90], ['Capinha silicone', 'Acessório', 18, 5, 8, 35], ['Cabo USB-C', 'Acessório', 0, 4, 9, 30]].map(([nome, tipo, qtd, min, custo, preco], i) => ({ id: 'p' + i, nome, tipo, qtd, min, custo, preco }));
  const os = [[0, 'Apple', 'iPhone 13', ['tela'], 'Caiu e a tela trincou', 'Conserto', 0, [['peca', 'p0', 'Tela iPhone 13', 480], ['servico', 's0', 'Troca de tela', 150]]], [1, 'Samsung', 'Galaxy A54', ['conector'], 'Só carrega segurando o cabo', 'Aprovação', 1, [['peca', 'p2', 'Placa de carga Galaxy A54', 90], ['servico', 's2', 'Troca de conector de carga', 80]]], [2, 'Apple', 'iPhone 11', ['bateria'], 'Descarrega muito rápido', 'Pronto', 0, [['peca', 'p1', 'Bateria iPhone 11', 140], ['servico', 's1', 'Troca de bateria', 90]]], [3, 'Xiaomi', 'Redmi Note 12', ['placa'], 'Molhou e não liga', 'Diagnóstico', -1, []], [4, 'Motorola', 'Moto G84', ['som'], 'Ninguém me escuta na ligação', 'Recebido', 2, []], [0, 'Apple', 'iPhone 12', ['camera'], 'Câmera embaçada', 'Entregue', -6, [['servico', '', 'Troca de câmera', 320]]]];
  d.os = os.map(([c, marca, modelo, partes, defeito, status, p, it], i) => ({ id: 'o' + i, num: i + 1, clienteId: 'c' + c, clienteNome: d.clientes[c].nome, marca, modelo, partes, defeito, status, prazo: somaDias(h, p), garantia: 90, entrada: { liga: partes[0] === 'placa' ? 'ruim' : 'ok', tela: partes[0] === 'tela' ? 'ruim' : 'ok', carga: partes[0] === 'conector' ? 'ruim' : 'nt' }, acesso: ACESSO[1], itens: it.map((x, k) => ({ id: 'i' + k, tipo: x[0], ref: x[1], nome: x[2], preco: x[3], qtd: 1 })), desconto: 0, fotos: [], feitos: {}, criado: t(-4 - i), entregue: status === 'Entregue' ? somaDias(h, -6) : '', hist: [{ s: 'Recebido', t: t(-4 - i) }, ...(status !== 'Recebido' ? [{ s: status, t: t(-1) }] : [])] }));
  d.aparelhos = [['Renew', 'Apple', 'iPhone 13', '128 GB', 'Azul', '100%', 1900, 2690, 'Disponível', RENEW], ['Renew', 'Apple', 'iPhone 14', '128 GB', 'Preto', '91%', 2400, 3290, 'Em preparação', RENEW.slice(0, 3)], ['Seminovo', 'Samsung', 'Galaxy S23 Ultra', '256 GB', 'Verde', '', 2700, 3490, 'Disponível', []]].map(([linha, marca, modelo, armazenamento, cor, bateria, custo, preco, status, padrao], i) => ({ id: 'a' + i, linha, marca, modelo, armazenamento, cor, bateria, custo, preco, status, padrao, garantia: 90, criado: t(-i) }));
  d.caixa = [[0, 'entrada', 300, 'Pix', 'DS-0001 iPhone 13', 'Conserto', 'o0', 'c0'], [-1, 'entrada', 70, 'Débito', '2x Capinha silicone', 'Venda', '', ''], [-2, 'saida', 640, 'Pix', 'Compra de telas', 'Peças'], [-3, 'entrada', 35, 'Dinheiro', 'Capinha silicone', 'Venda'], [-5, 'entrada', 180, 'Pix', 'Troca de vidro', 'Venda'], [-6, 'entrada', 320, 'Crédito', 'DS-0006 iPhone 12', 'Conserto', 'o5', 'c0'], [-8, 'entrada', 240, 'Pix', 'Troca de tela', 'Venda'], [-11, 'entrada', 130, 'Pix', 'Acessórios', 'Venda'], ...[-15, -18, -21, -24, -27, -30, -33, -36, -39, -42, -45, -48, -51, -54, -57].map((n, i) => [n, 'entrada', [160, 90, 240, 130, 75, 210, 60, 180, 110, 95, 140, 70, 150, 80, 120][i], 'Pix', 'Conserto', 'Venda'])].map(([n, tipo, valor, forma, desc, cat, osId, clienteId], i) => ({ id: 'x' + i, tipo, valor, forma, desc, cat, osId: osId || '', clienteId: clienteId || '', data: somaDias(h, n), criado: t(n) }));
  return d;
}

/* ---------- ligar ---------- */
rota = location.hash.slice(1) || 'painel'; desenhar(true);
const usar = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
usar('db').then(b => {
  db = b; if (!db) { banco = 'fora'; return desenhar(true); }
  const rel = setTimeout(() => { if (!COLS.every(c => OK[c])) { banco = 'lento'; agendar(); } }, 10000);
  for (const c of COLS) db.collection(c).onSnapshot(s => {
    REAL[c] = s.docs.map(x => ({ ...x.data(), id: x.id })); if (!s.metadata.fromCache) OK[c] = true;
    if (COLS.every(k => OK[k])) { banco = 'ok'; clearTimeout(rel); } if (!DEMO) agendar();
  }, e => { clearTimeout(rel); banco = 'fora'; for (const k of COLS) delete OK[k]; console.error(c, e.code); if (!DEMO) agendar(); });
});
usar('sample').then(async s => { IA = s; if (s) try { const l = await s.limits(); iaFoto = !!l.images; iaWeb = !!l.webSearch; } catch (e) {} if (rota === 'auxiliar') { const v = $('#q')?.value; desenhar(true); if (v) $('#q').value = v; } });
usar('downloads').then(d => { baixar = d; agendar(); }); usar('assets').then(a => { arquivos = a; agendar(); });
// se a página for atualizada com um formulário aberto, ele volta preenchido
const H = window.claude?.hot; H?.snapshot?.(() => { const f = dlg.open && formAtual && $('form', dlg); return { q: $('#q')?.value || '', f: f ? { ...formAtual, v: Object.fromEntries(new FormData(f)) } : null }; });
H?.ready?.(d => { if (d?.q && $('#q')) $('#q').value = d.q; if (!d?.f) return; let n = 0; const e = setInterval(() => { if (++n > 60) clearInterval(e); if (!pronto()) return; clearInterval(e); d.f.col === 'os' ? formOS(d.f.id) : formulario(d.f.col, d.f.id); const f = $('form', dlg); if (!f) return; for (const [k, v] of Object.entries(d.f.v)) { const c = f.elements[k]; if (c) c.value = v; } if (d.f.v.partes) { const l = JSON.parse(d.f.v.partes); $$('[data-parte]', dlg).forEach(x => { const on = l.includes(x.dataset.parte); x.setAttribute('aria-pressed', on); if (x.matches('g')) x.classList.toggle('on', on); }); } }, 300); });
}
