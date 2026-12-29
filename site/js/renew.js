/* DARK SMART RENEW: vitrine e filme guiado pela rolagem. Carrega antes de site.js. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const raiz = document.documentElement, limite = v => Math.min(1, Math.max(0, v));
  const novo = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto) e.textContent = texto; return e; };

  /* ---- vitrine: só vira loja com o site ativo e aparelho cadastrado ---- */
  const cat = window.DARK_SMART_RENEW || {}, linhas = cat.linhas || [], vitrine = $('#renew-fichas');
  const itens = (cat.aparelhos || []).filter(a => a && linhas.some(l => l.id === a.linha));
  if (vitrine && itens.length && raiz.classList.contains('ativo')) {
    raiz.classList.add('renew-on');
    const linhaDe = a => linhas.find(l => l.id === a.linha), txt = v => (Array.isArray(v) ? v.join(', ') : String(v || '')).trim();
    itens.forEach(a => {
      const l = linhaDe(a), nome = txt(a.modelo) || l.nome, estado = txt(a.disponibilidade) || 'Consulte', livre = /^dispon/i.test(estado);
      const art = novo('article', 'ficha'); art.dataset.linha = l.id;
      if (txt(a.foto)) { const f = new Image(); f.src = txt(a.foto); f.loading = 'lazy'; f.alt = `${nome}${a.cor ? ', cor ' + txt(a.cor) : ''}`; f.className = 'ficha-foto'; art.append(f); }
      const cab = novo('div', 'ficha-cab'); cab.append(novo('h4', '', nome), novo('p', 'ficha-estado', estado)); art.append(cab);
      const dl = novo('dl', 'ficha-dados');
      [['Armazenamento', a.armazenamento], ['Cor', a.cor], ['Condição estética', a.condicao], ['Saúde da bateria', a.bateria], ['Peças substituídas', a.pecas], ['Garantia', a.garantia]]
        .forEach(([k, v]) => { const d = novo('div'); d.append(novo('dt', '', k), novo('dd', '', txt(v) || 'Não informado')); dl.append(d); });
      const pe = novo('div', 'ficha-pe'); pe.append(novo('p', 'ficha-preco', /^vend/i.test(estado) ? '' : txt(a.preco) || 'Consulte'));
      if (livre) {
        const b = novo('a', 'btn', 'Consultar este aparelho'); b.href = '#orcamento';
        Object.assign(b.dataset, { servico: 'Comprar smartphone seminovo', nome: `${nome} Renew`, marca: l.marca, modelo: ['Renew', nome, txt(a.armazenamento), txt(a.cor)].filter(Boolean).join(' ').slice(0, 60) });
        pe.append(b);
      }
      art.append(dl, pe); vitrine.append(art);
    });
    // os modelos viram filtro
    const botoes = $$('#renew-modelos li').map(li => {
      const id = li.dataset.linha, qtd = itens.filter(a => a.linha === id).length, b = novo('button', 'ren-modelo'); b.type = 'button';
      b.append(...li.childNodes); $('.ren-estado', b).textContent = qtd ? `${qtd} ${qtd > 1 ? 'aparelhos' : 'aparelho'}` : 'Em preparação';
      b.disabled = !qtd; b.setAttribute('aria-pressed', 'false'); li.append(b);
      b.addEventListener('click', () => {
        const liga = b.getAttribute('aria-pressed') !== 'true';
        botoes.forEach(x => x.setAttribute('aria-pressed', String(x === b && liga)));
        $$('.ficha', vitrine).forEach(f => { f.hidden = liga && f.dataset.linha !== id; });
      });
      return b;
    });
  }

  /* ---- filme: seleção, restauração, validação ---- */
  const filme = $('#renew-filme');
  if (!filme || matchMedia('(prefers-reduced-motion: reduce)').matches || !window.createImageBitmap || (navigator.connection && navigator.connection.saveData)) return;
  raiz.classList.add('filmando');
  const TOTAL = 84, JANELA = 8, CORTES = [.305, .70];
  const cv = $('canvas', filme), cx = cv.getContext('2d', { alpha: false }), atos = $$('.ato', filme);
  const blobs = [], prontos = new Map(), pedindo = new Set();
  let v = null, rodando = false, antes = 0, feito = -1, atoVivo = -1, perto = false;
  cx.fillStyle = '#050505'; cx.fillRect(0, 0, cv.width, cv.height);

  // guarda os arquivos comprimidos e só mantém abertos os quadros em volta da posição atual, para não pesar no celular
  const abrir = i => {
    if (!blobs[i] || prontos.has(i) || pedindo.has(i)) return;
    pedindo.add(i);
    createImageBitmap(blobs[i]).then(b => { pedindo.delete(i); if (!perto) return b.close(); prontos.set(i, b); feito = -1; rolar(); }, () => pedindo.delete(i));
  };
  const cuidar = n => {
    for (const [k, b] of prontos) if (Math.abs(k - n) > JANELA + 3) { b.close(); prontos.delete(k); }
    for (let d = 0; d <= JANELA; d++) { if (n + d < TOTAL) abrir(n + d); if (n - d >= 0) abrir(n - d); }
  };
  const maisPerto = n => { for (let d = 0; d < TOTAL; d++) { if (prontos.has(n - d)) return n - d; if (prontos.has(n + d)) return n + d; } return -1; };
  const pintar = (x, parado) => {
    const q = x * (TOTAL - 1), n = Math.min(TOTAL - 1, parado ? Math.round(q) : Math.floor(q)), f = parado ? 0 : Math.round(limite((q - n - .3) / .4) * 6) / 6;
    cuidar(n);
    const chave = n + f; if (chave !== feito) {
      const a = prontos.has(n) ? n : maisPerto(n);
      if (a >= 0) {
        cx.globalAlpha = 1; cx.drawImage(prontos.get(a), 0, 0, cv.width, cv.height);
        if (f && a === n && prontos.has(n + 1)) { cx.globalAlpha = f; cx.drawImage(prontos.get(n + 1), 0, 0, cv.width, cv.height); }
        feito = a === n ? chave : -1;
      }
    }
    const ato = x < CORTES[0] ? 0 : x < CORTES[1] ? 1 : 2;
    if (ato !== atoVivo) { atoVivo = ato; atos.forEach((e, i) => e.classList.toggle('vivo', i === ato)); }
    filme.style.setProperty('--andou', x.toFixed(4));
  };
  const medir = () => {
    const r = filme.getBoundingClientRect(), h = innerHeight;
    if (r.top > h * 1.3 || r.bottom < -h * .3) return null;
    return limite((h * .45 - r.top) / (r.height - h + h * .35)); // começa ainda subindo, termina antes de soltar
  };
  const passo = agora => {
    const alvo = medir(), dt = Math.min(.05, Math.max(.001, (agora - antes) / 1000)); antes = agora;
    if (alvo === null) { v = null; rodando = false; for (const b of prontos.values()) b.close(); prontos.clear(); perto = false; return; }
    perto = true;
    const d = alvo - (v === null ? (v = alvo) : v);
    v = Math.abs(d) < .001 ? alvo : v + Math.sign(d) * Math.min(Math.abs(d) * (1 - Math.exp(-dt * 11)), dt / 1.25);
    pintar(v, v === alvo);
    if (v !== alvo) requestAnimationFrame(passo); else rodando = false;
  };
  function rolar() { if (!rodando) { rodando = true; antes = performance.now(); requestAnimationFrame(passo); } }
  addEventListener('scroll', rolar, { passive: true }); addEventListener('resize', rolar); rolar();

  new IntersectionObserver(async (e, o) => {
    if (!e.some(x => x.isIntersecting)) return; o.disconnect();
    const pasta = `assets/renew2/${matchMedia('(max-width: 899px)').matches ? 'm' : 'g'}/`;
    const todos = [...Array(TOTAL).keys()], fila = [...todos.filter(i => i % 6 === 0), ...todos.filter(i => i % 6)];
    const baixar = async () => { while (fila.length) { const i = fila.shift(); try { const r = await fetch(`${pasta}${String(i).padStart(2, '0')}.webp`); if (r.ok) { blobs[i] = await r.blob(); if (perto) { feito = -1; rolar(); } } } catch (x) { /* fica o quadro mais próximo */ } } };
    await Promise.all([baixar(), baixar(), baixar(), baixar()]);
  }, { rootMargin: '220% 0px' }).observe(filme);
})();
