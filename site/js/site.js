(() => {
  'use strict';
  const cfg = window.DARK_SMART || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const raiz = document.documentElement;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const estreito = matchMedia('(max-width: 899px)');

  /* ---- contatos e logo vindos da configuração ---- */
  const insta = String(cfg.instagram || '').replace(/[^\w.]/g, '');
  if (insta) {
    $$('[data-insta]').forEach(a => { a.href = `https://www.instagram.com/${insta}/`; });
    $$('[data-arroba]').forEach(e => { e.textContent = '@' + insta; });
  }
  if (cfg.logoHorizontal) {
    const alvo = $('[data-logo]'), img = new Image();
    img.alt = ''; img.onload = () => alvo.replaceChildren(img); img.src = cfg.logoHorizontal;
  }

  addEventListener('hashchange', () => { if (location.hash === '#previa' && cfg.permitirPrevia) location.reload(); });

  /* ---- topo e menu ---- */
  const topo = $('#topo'), botao = $('.menu-btn');
  const menu = abrir => {
    topo.classList.toggle('aberto', abrir);
    botao.setAttribute('aria-expanded', abrir);
    botao.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
    document.body.style.overflow = abrir ? 'hidden' : '';
  };
  botao.addEventListener('click', () => menu(!topo.classList.contains('aberto')));
  $$('.nav a').forEach(a => a.addEventListener('click', () => menu(false)));
  document.addEventListener('click', e => { if (topo.classList.contains('aberto') && !topo.contains(e.target)) { e.preventDefault(); e.stopPropagation(); menu(false); } }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && topo.classList.contains('aberto')) { menu(false); botao.focus(); } });
  estreito.addEventListener('change', () => menu(false));

  /* ---- cenas: cada foto tem 20 quadros em uma folha só (5 x 4); a rolagem escolhe o quadro ---- */
  const COL = 5, LIN = 4, Q = COL * LIN;
  const limite = v => Math.min(1, Math.max(0, v));
  const passosConf = $$('.conf-texto li');
  // cenas que ficam paradas na tela no computador medem o progresso pelo bloco que as segura
  const fixas = { tela: '.srv-tela', acessorios: '.srv-acess', macro: '.confianca' };
  const cenas = $$('canvas[data-seq]').map(c => {
    const nome = c.dataset.seq, foto = c.closest('.foto');
    return { nome, c, foto, ctx: c.getContext('2d'), bloco: fixas[nome] ? $(fixas[nome]) : null, folha: null, v: null, quadro: -1 };
  });
  // acessórios: quadros soltos com fundo transparente, uma versão para celular (m) e outra para computador (g)
  const EXTRA = 37, extras = [], acess = cenas.find(s => s.nome === 'acessorios');
  const pastaAcess = () => `assets/kit/${estreito.matches ? 'm' : 'g'}/`;
  if (acess) $('img', acess.foto).dataset.parada = pastaAcess() + '36.webp';
  const celPreso = () => estreito.matches && matchMedia('(orientation:portrait) and (min-height:600px)').matches;
  const pintarExtra = (v, parado) => {
    let [i, f] = partir(v, EXTRA, parado);
    while (i > 0 && !extras[i]) { i--; f = 0; }
    if (!extras[i + 1]) f = 0;
    if (f === 1) { i++; f = 0; }
    if (!extras[i] || acess.quadro === 'e' + (i + f)) return;
    const { ctx, c } = acess, por = (n, op) => { ctx.globalAlpha = op; ctx.drawImage(extras[n], 0, 0, c.width, c.height); };
    ctx.clearRect(0, 0, c.width, c.height); por(i, 1 - f);
    if (f) { ctx.globalCompositeOperation = 'lighter'; por(i + 1, f); ctx.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = 1; acess.quadro = 'e' + (i + f);
  };
  /* ritmo único do site: RITMO = segundos que uma cena inteira leva, no mínimo, por mais rápido que se role */
  const RITMO = 1.25;
  const andar = (v, alvo, dt, dur, pega = 8) => {
    const d = alvo - v;
    if (Math.abs(d) < .0015) return alvo;
    return v + Math.sign(d) * Math.min(Math.abs(d) * (1 - Math.exp(-dt * pega)), dt / dur);
  };
  // entre um quadro e o seguinte há uma passagem curta, para o movimento lento não dar soquinho
  // parou de rolar: firma no quadro mais próximo, sempre nítido
  const partir = (v, total, parado) => { const q = v * (total - 1); if (parado) return [Math.round(q), 0]; const n = Math.min(total - 1, Math.floor(q)), f = limite((q - n - .37) / .26); return [n, n < total - 1 ? Math.round(f * 6) / 6 : 0]; };
  let sobeOuDesce = 1, ultimaRolagem = scrollY;
  addEventListener('scroll', () => { if (scrollY !== ultimaRolagem) sobeOuDesce = scrollY > ultimaRolagem ? 1 : -1; ultimaRolagem = scrollY; }, { passive: true });
  const medir = (s, h) => {
    if (s === acess && celPreso()) {
      const r = s.bloco.getBoundingClientRect(), fim = r.height - s.foto.offsetHeight - 250;
      if (r.bottom < 0 || r.top > h * 1.2) return null;
      return limite((h * .74 - r.top) / (fim * .82 + h * .74 - 84));
    }
    if (s === acess && !estreito.matches) {
      // começa enquanto a seção ainda está subindo e termina antes de ela soltar
      const r = s.bloco.getBoundingClientRect();
      if (r.bottom < 0 || r.top > h * 1.2) return null;
      return limite((h * .60 - r.top) / (h * .60 + (r.height - h) * .84));
    }
    if (s.bloco && !estreito.matches) {
      const r = s.bloco.getBoundingClientRect();
      if (r.bottom < 0 || r.top > h * 1.2) return null;
      return limite((h * .22 - r.top) / (r.height - h * .92));
    }
    const r = s.foto.getBoundingClientRect();
    if (r.bottom < 0 || r.top > h * 1.2) return null;
    const ini = h * (estreito.matches ? .80 : .82), fim = estreito.matches ? h * .20 : Math.min(h * .36 - r.height / 2, h * .06);
    return limite((ini - r.top) / (ini - fim));
  };
  const pintar = (s, v, parado = true) => {
    if (s.nome === 'bancada') s.foto.style.setProperty('--abre', limite(v * 2.6).toFixed(3));
    if (s.nome === 'macro') passosConf.forEach((li, i) => li.classList.toggle('feito', v > .12 + i * .22));
    if (!s.folha) return;
    if (s === acess) return pintarExtra(v, parado);
    const [n, f] = partir(v, Q, parado), chave = n + f;
    if (chave === s.quadro) return;
    const w = s.folha.naturalWidth / COL, a = s.folha.naturalHeight / LIN;
    const por = (k, op) => { s.ctx.globalAlpha = op; s.ctx.drawImage(s.folha, (k % COL) * w + .5, Math.floor(k / COL) * a + .5, w - 1, a - 1, 0, 0, s.c.width, s.c.height); };
    por(n, 1); if (f) por(n + 1, f); s.ctx.globalAlpha = 1;
    s.quadro = chave;
  };
  let filmando = false;
  let antes = 0;
  const filmar = agora => {
    const dt = Math.min(.05, Math.max(.001, (agora - antes) / 1000)); antes = agora;
    let falta = false; const h = innerHeight, alvos = cenas.map(s => medir(s, h));
    cenas.forEach((s, i) => {
      const alvo = alvos[i];
      if (alvo === null) { s.v = null; return; }
      s.v = andar(s.v === null ? (sobeOuDesce > 0 ? 0 : 1) : s.v, alvo, dt, s === acess ? RITMO * .85 : RITMO, s === acess ? 16 : 8);
      if (s.v !== alvo) falta = true;
      pintar(s, s.v, s.v === alvo);
    });
    if (falta) requestAnimationFrame(filmar); else filmando = false;
  };
  const rodarCenas = () => { if (!filmando) { filmando = true; antes = performance.now(); requestAnimationFrame(filmar); } };
  const pararCenas = () => cenas.forEach(s => { const img = $('img', s.foto); if (img.dataset.parada) img.src = img.dataset.parada; });

  const carregarCenas = async () => {
    // baixa na ordem em que aparecem, uma atrás da outra, para nunca deixar foto vazia
    cenas.forEach(s => { $('img', s.foto).loading = 'eager'; });
    for (const s of cenas) {
      const img = new Image(); img.src = s === acess ? pastaAcess() + '00.webp' : `assets/seq/${s.nome}-${estreito.matches ? 'm' : 'g'}.webp`;
      try { await img.decode(); } catch (e) { continue; }
      if (s === acess) { extras[0] = img; s.c.width = img.naturalWidth; s.c.height = img.naturalHeight; }
      else if (estreito.matches) { s.c.width = Math.round(img.naturalWidth / COL); s.c.height = Math.round(img.naturalHeight / LIN); }
      s.folha = img; s.quadro = -1;
      const v = medir(s, innerHeight); pintar(s, v === null ? 0 : v); s.foto.classList.add('pronta');
    }
  };
  if (acess && !calmo.matches) new IntersectionObserver(async (e, o) => {
    if (!e.some(x => x.isIntersecting)) return; o.disconnect();
    const fila = [...Array(EXTRA).keys()].sort((a, b) => (a % 4 > 0) - (b % 4 > 0) || a - b), pasta = pastaAcess();
    const baixar = async () => { while (fila.length) { const i = fila.shift(), m = new Image(); m.src = `${pasta}${String(i).padStart(2, '0')}.webp`; try { await m.decode(); extras[i] = m; rodarCenas(); } catch (x) { /* fica o quadro anterior */ } } };
    await Promise.all([baixar(), baixar(), baixar()]);
  }, { rootMargin: '250% 0px' }).observe(acess.bloco);
  if (calmo.matches) pararCenas();
  else {
    addEventListener('scroll', rodarCenas, { passive: true });
    addEventListener('resize', rodarCenas);
    rodarCenas();
    if (document.readyState === 'complete') carregarCenas(); else addEventListener('load', carregarCenas);
  }

  /* ---- aparelho: a rolagem monta as camadas ---- */
  const hero = $('.hero'), palco = $('.hero-aparelho'), tela = $('canvas', palco), ctx = tela.getContext('2d');
  const TOTAL = 21, quadros = [];
  let alvo = 0, atual = 0, desenhado = -1, rodando = false;

  const desenhar = (v, parado = true) => {
    const [n, f] = partir(v, TOTAL, parado);
    if (!quadros[n] || n + f === desenhado) return;
    ctx.drawImage(quadros[n], 0, 0, tela.width, tela.height);
    if (f) { ctx.globalAlpha = f; ctx.drawImage(quadros[n + 1], 0, 0, tela.width, tela.height); ctx.globalAlpha = 1; }
    desenhado = n + f;
  };
  const progresso = () => {
    let p;
    if (estreito.matches) {
      const c = palco.getBoundingClientRect();
      p = (innerHeight * .52 - c.top) / (innerHeight * .54);
    } else {
      p = scrollY / Math.max(1, (hero.offsetHeight - innerHeight) * .82);
    }
    return Math.min(1, Math.max(0, p));
  };
  let antesHero = 0;
  const passo = agora => {
    atual = andar(atual, alvo, Math.min(.05, Math.max(.001, (agora - antesHero) / 1000)), RITMO); antesHero = agora;
    desenhar(atual, atual === alvo);
    if (atual !== alvo) requestAnimationFrame(passo); else rodando = false;
  };
  const rolar = () => {
    topo.classList.toggle('rolou', scrollY > 24);
    if (quadros.length !== TOTAL || calmo.matches) return;
    alvo = progresso();
    if (!rodando && alvo !== atual) { rodando = true; antesHero = performance.now(); requestAnimationFrame(passo); }
  };
  addEventListener('scroll', rolar, { passive: true });
  addEventListener('resize', rolar);
  rolar();

  const carregarQuadros = async () => {
    if (calmo.matches || (navigator.connection && navigator.connection.saveData)) return;
    const pasta = estreito.matches ? 'm' : 'g';
    if (pasta === 'm') { tela.width = 720; tela.height = 800; }
    try {
      const prontos = await Promise.all(Array.from({ length: TOTAL }, async (_, i) => {
        const img = new Image(); img.src = `assets/hero/${pasta}/${String(i).padStart(2, '0')}.webp`;
        await img.decode(); return img;
      }));
      quadros.push(...prontos);
      desenhar(0); palco.classList.add('pronto'); rolar();
    } catch (e) { /* sem os quadros, a imagem parada continua no lugar */ }
  };
  if (document.readyState === 'complete') carregarQuadros(); else addEventListener('load', carregarQuadros);

  /* ---- acessórios: o topo acompanha o laranja da seção ---- */
  if (acess) {
    const pintarTopo = () => { const r = acess.bloco.getBoundingClientRect(); raiz.classList.toggle('em-acess', r.top <= 32 && r.bottom >= 32); };
    addEventListener('scroll', pintarTopo, { passive: true }); addEventListener('resize', pintarTopo); pintarTopo();
  }

  /* ---- smartphones: cada modelo pinta a tela inteira; ao sair da seção volta o preto ---- */
  const show = $('#show');
  if (show && !calmo.matches) {
    raiz.classList.add('tocando');
    const GIRO = 14, TOT = GIRO * 4 + 1, folhas = [], tema = $('meta[name="theme-color"]');
    const cor = $$('.cor', show), bolas = $$('.paleta a', show), cv = $('canvas', show), cx = cv.getContext('2d');
    const estilo = getComputedStyle($('.revenda')), PRETO = [8, 8, 8];
    const rgb = cor.map(a => { const h = estilo.getPropertyValue('--' + a.dataset.cor).trim(); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); });
    const suave = (a, b, v) => { const t = limite((v - a) / (b - a)); return t * t * (3 - 2 * t); };
    const claridade = c => { const [r, g, b] = c.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
    const mistura = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
    let visto = -1, viva = -2, pos = null, girando = false, temaAtual = '';
    // posição: -0.6 (preto) | 0 a 4 (um modelo em cada número) | 4.6 (preto)
    const lerPos = () => {
      const r = show.getBoundingClientRect(), h = innerHeight;
      if (r.top > 0) return -.6 + .35 * (1 - limite(r.top / (h * .75)));            // a cor nasce enquanto a seção entra
      if (r.bottom < h) return 4.25 + .35 * limite((h - r.bottom) / (h * .75));     // e apaga enquanto ela sai
      return -.25 + 4.5 * limite(-r.top / (r.height - h));
    };
    const pintarShow = p => {
      const dentro = Math.min(4, Math.max(0, p)), i = Math.min(3, Math.floor(dentro)), u = suave(.2, .8, dentro - i);
      const luz = suave(-.6, -.38, p); // a cor vai embora junto com a seção, sem apagar antes
      const fundo = mistura(PRETO, mistura(rgb[i], rgb[i + 1], suave(.3, .7, u)), luz), css = `rgb(${fundo})`;
      raiz.style.setProperty('--cena', css);
      show.style.setProperty('--luz', luz.toFixed(3));
      show.style.setProperty('--entra', ((1 - suave(-.6, -.2, p)) * 18).toFixed(2) + 'vh');
      const r = show.getBoundingClientRect(), cena = r.top <= 40 && r.bottom >= 64 && luz > .02;
      raiz.classList.toggle('em-cena', cena);
      raiz.classList.toggle('claro', cena && claridade(fundo) > .179); // preto ou branco, o que tiver mais contraste
      const t = cena ? css : '#080808'; if (t !== temaAtual) { temaAtual = t; tema.setAttribute('content', t); }
      const n = Math.round(p), v = p > -.42 && Math.abs(p - Math.min(4, n)) < (p > 4 || p < 0 ? 1 : .38) ? Math.min(4, Math.max(0, n)) : -1;
      if (v !== viva) { viva = v; cor.forEach((a, k) => a.classList.toggle('viva', k === v)); bolas.forEach((a, k) => a.classList.toggle('viva', k === v)); }
      let q = Math.round((i + u) * GIRO);
      while (q > 0 && !folhas[q]) q--;
      if (folhas[q] && q !== visto) { cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(folhas[q], 0, 0, cv.width, cv.height); visto = q; }
    };
    let antesShow = 0, mexeu = 0;
    const girar = agora => {
      const dt = Math.min(.05, Math.max(.001, (agora - antesShow) / 1000)), r = show.getBoundingClientRect(); antesShow = agora;
      // se a pessoa para no meio de uma troca, o giro se completa sozinho até o modelo mais próximo
      const preso = r.top <= 0 && r.bottom >= innerHeight, parada = performance.now() - mexeu > 170, cru = lerPos();
      const alvo = preso && parada ? Math.min(4, Math.max(0, Math.round(cru))) : cru;
      // preso na tela segue o ritmo; quando a seção está indo embora, alcança a rolagem
      pos = pos === null ? alvo : andar(pos, alvo, dt, preso ? RITMO * .5 : .25);
      pintarShow(pos);
      if (pos !== alvo || (preso && !parada)) requestAnimationFrame(girar); else girando = false;
    };
    const rolarShow = () => {
      const r = show.getBoundingClientRect();
      if (r.top > innerHeight * 1.2 || r.bottom < -innerHeight * .2) { if (raiz.classList.contains('em-cena')) pintarShow(r.top > 0 ? -.6 : 4.6); pos = null; return; }
      if (!girando) { girando = true; antesShow = performance.now(); requestAnimationFrame(girar); }
    };
    addEventListener('scroll', () => { mexeu = performance.now(); rolarShow(); }, { passive: true }); addEventListener('resize', rolarShow);
    bolas.forEach((a, k) => a.addEventListener('click', e => {
      e.preventDefault(); const r = show.getBoundingClientRect();
      scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * (k + .25) / 4.5, behavior: 'smooth' });
    }));
    // os quadros só baixam quando a pessoa está chegando perto; primeiro um a cada sete, depois o resto
    new IntersectionObserver(async (e, o) => {
      if (!e.some(x => x.isIntersecting)) return; o.disconnect();
      const ordem = [...Array(TOT).keys()], fila = [...ordem.filter(i => i % 7 === 0), ...ordem.filter(i => i % 7)];
      const pasta = estreito.matches ? 'm' : 'g'; if (pasta === 'm') { cv.width = 400; cv.height = 506; }
      const baixar = async () => { while (fila.length) { const i = fila.shift(), m = new Image(); m.src = `assets/desfile/${pasta}/${String(i).padStart(2, '0')}.webp`; try { await m.decode(); folhas[i] = m; visto = -1; rolarShow(); } catch (x) { /* fica o quadro anterior */ } } };
      await Promise.all([baixar(), baixar(), baixar(), baixar()]);
    }, { rootMargin: '250% 0px' }).observe(show);
    rolarShow();
  }

  /* ---- escolher um serviço preenche o orçamento ---- */
  const form = $('#form'), problema = $('#f-problema'), escolhido = $('[data-escolhido]');
  $$('[data-servico]').forEach(a => a.addEventListener('click', () => {
    const s = a.dataset.servico;
    problema.value = s; limpar(problema);
    // nos smartphones, a marca e o modelo tocados já entram no pedido
    [['marca', a.dataset.marca], ['modelo', a.dataset.modelo]].forEach(([n, v]) => {
      if (a.dataset.nome) { const c = form.elements[n]; c.value = v || ''; limpar(c); }
    });
    escolhido.textContent = `Você escolheu: ${a.dataset.nome || s}.`; escolhido.hidden = false;
  }));

  /* ---- formulário ---- */
  const numero = String(cfg.whatsapp || '').replace(/\D/g, '');
  const temNumero = /^55\d{10,11}$/.test(numero);
  const enviar = $('#enviar'), estado = $('#estado');
  if (!temNumero) { enviar.disabled = true; $('#indisp').hidden = false; }

  const erroDe = c => $('.erro', c.closest('.campo'));
  function limpar(c) { c.removeAttribute('aria-invalid'); erroDe(c).textContent = ''; }
  const conferir = c => {
    if (c.value.trim()) { limpar(c); return true; }
    const e = erroDe(c); c.setAttribute('aria-invalid', 'true'); e.textContent = e.dataset.msg; return false;
  };
  const campos = $$('input,select,textarea', form);
  campos.forEach(c => c.addEventListener('input', () => { if (c.getAttribute('aria-invalid')) conferir(c); }));

  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const ruins = campos.filter(c => !conferir(c));
    if (ruins.length) { estado.textContent = ruins.length === 1 ? 'Falta preencher um campo.' : `Faltam ${ruins.length} campos.`; ruins[0].focus(); return; }
    if (!temNumero) return;
    const v = n => form.elements[n].value.trim();
    const texto = [`Olá, Dark Smart! ${v('problema').startsWith('Comprar smartphone') ? 'Quero consultar um smartphone.' : 'Gostaria de solicitar um orçamento.'}`, '',
      `Nome: ${v('nome')}`, `Marca: ${v('marca')}`, `Modelo: ${v('modelo')}`, `Assunto: ${v('problema')}`, `Descrição: ${v('descricao')}`].join('\n');
    const a = document.createElement('a');
    a.href = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = 'Toque aqui para abrir a conversa';
    estado.replaceChildren('Sua mensagem está pronta. Se o WhatsApp não abriu: ', a, '.');
    a.click();
  });

  /* ---- atendente flutuante: Instagram por enquanto; com o número na configuração, vira WhatsApp sozinho ---- */
  const atende = $('#atende');
  if (atende) {
    if (temNumero) {
      atende.href = `https://wa.me/${numero}?text=${encodeURIComponent('Olá, Dark Smart! Vim pelo site e quero falar com vocês.')}`;
      $('[data-atende-canal]').textContent = 'pelo WhatsApp';
    }
    // o convite aparece no começo e se recolhe ao rolar; volta quando a pessoa para por alguns segundos
    let volta = 0, yAnt = scrollY;
    addEventListener('scroll', () => {
      if (Math.abs(scrollY - yAnt) < 40) return; yAnt = scrollY;
      atende.classList.add('quieto'); clearTimeout(volta);
      if (scrollY < 200) volta = setTimeout(() => atende.classList.remove('quieto'), 600);
    }, { passive: true });
    // sai da frente do pedido de orçamento, do rodapé e do menu aberto
    const tapa = new Set(), ver = () => atende.classList.toggle('some', tapa.size > 0 || topo.classList.contains('aberto'));
    const olho = new IntersectionObserver(l => { l.forEach(x => x.isIntersecting ? tapa.add(x.target) : tapa.delete(x.target)); ver(); }, { rootMargin: '0px 0px -35% 0px' });
    ['#orcamento', '.rodape'].forEach(q => { const e = $(q); if (e) olho.observe(e); });
    // some durante a rolagem e, quando a página para, volta num ponto sem texto nem botão embaixo
    let parou = 0;
    const acomodar = () => {
      atende.style.setProperty('--sobe', '0px');
      if (scrollY >= 200) {
        const b = $('.atende-boneco', atende), L = b.offsetWidth, A = b.offsetHeight, x = innerWidth - L - parseFloat(getComputedStyle(atende).right), y = innerHeight - A - parseFloat(getComputedStyle(atende).bottom);
        const caixas = [], faixa = document.createRange();
        for (const e of $$('main :is(h2,h3,h4,p,a,li,dt,dd,strong,summary,.d,.ren-num,.ren-estado,.ren-familia)')) {
          const r = e.getBoundingClientRect(); if (r.bottom < 60 || r.top > innerHeight || r.right < x || !r.width) continue;
          if (e.matches('.btn')) { caixas.push(r); continue; }
          if (getComputedStyle(e).visibility === 'hidden') continue;
          for (const n of e.childNodes) if (n.nodeType === 3 && n.data.trim()) { faixa.selectNodeContents(n); caixas.push(...faixa.getClientRects()); }
        }
        let melhor = 0, menor = Infinity;
        for (let s = 0; s <= innerHeight * .6; s += 12) {
          const t = y - s, soma = caixas.reduce((k, r) => k + Math.max(0, Math.min(r.right, x + L) - Math.max(r.left, x)) * Math.max(0, Math.min(r.bottom, t + A + 4) - Math.max(r.top, t + 4)), 0);
          if (soma < menor - 1) { menor = soma; melhor = s; } if (!soma) break;
        }
        atende.style.setProperty('--sobe', -melhor + 'px');
      }
      atende.classList.remove('andando');
    };
    addEventListener('scroll', () => { if (scrollY > 120) atende.classList.add('andando'); clearTimeout(parou); parou = setTimeout(acomodar, 650); }, { passive: true });
    new MutationObserver(ver).observe(topo, { attributes: true, attributeFilter: ['class'] });
    // giro lento em 3D
    if (!calmo.matches) {
      const cv = $('canvas', atende), cx = cv.getContext('2d'), folha = new Image(), N = 72, LADO = 228; let ult = -1;
      const viver = agora => {
        const n = Math.floor(agora / 1000 * 11) % N;
        if (n !== ult && !document.hidden && !atende.classList.contains('some')) {
          cx.clearRect(0, 0, LADO, LADO); cx.drawImage(folha, (n % 9) * LADO, Math.floor(n / 9) * LADO, LADO, LADO, 0, 0, LADO, LADO); ult = n;
        }
        requestAnimationFrame(viver);
      };
      const nascer = async () => { folha.src = 'assets/atendente-giro.webp'; try { await folha.decode(); $('.atende-boneco', atende).classList.add('vivo'); requestAnimationFrame(viver); } catch (e) { /* fica a imagem parada */ } };
      if (document.readyState === 'complete') nascer(); else addEventListener('load', nascer);
    }
  }
})();
