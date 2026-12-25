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
  if (cfg.logoSimbolo) {
    const img = $('[data-simbolo]');
    img.removeAttribute('srcset'); img.src = cfg.logoSimbolo; img.parentElement.classList.add('oficial');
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
  addEventListener('keydown', e => { if (e.key === 'Escape' && topo.classList.contains('aberto')) { menu(false); botao.focus(); } });
  estreito.addEventListener('change', () => menu(false));

  /* ---- cenas: cada foto tem 20 quadros em uma folha só (5 x 4); a rolagem escolhe o quadro ---- */
  const COL = 5, LIN = 4, Q = COL * LIN;
  const limite = v => Math.min(1, Math.max(0, v));
  const passosConf = $$('.conf-texto li');
  // cenas que ficam paradas na tela no computador medem o progresso pelo bloco que as segura
  const fixas = { tela: '.srv-tela', acessorios: '.srv-acess', macro: '.confianca', monograma: '.fim' };
  const cenas = $$('canvas[data-seq]').map(c => {
    const nome = c.dataset.seq, foto = c.closest('.foto');
    return { nome, c, foto, ctx: c.getContext('2d'), bloco: fixas[nome] ? $(fixas[nome]) : null, folha: null, v: null, quadro: -1 };
  });
  const medir = (s, h) => {
    if (s.bloco && !estreito.matches) {
      const r = s.bloco.getBoundingClientRect();
      if (r.bottom < 0 || r.top > h * 1.2) return null;
      return limite((h * .22 - r.top) / (r.height - h * .92));
    }
    const r = s.foto.getBoundingClientRect();
    if (r.bottom < 0 || r.top > h * 1.2) return null;
    const ini = h * (estreito.matches ? .74 : .82), fim = estreito.matches ? h * .1 : Math.min(h * .36 - r.height / 2, h * .06);
    return limite((ini - r.top) / (ini - fim));
  };
  const pintar = (s, v) => {
    if (s.nome === 'bancada') s.foto.style.setProperty('--abre', limite(v * 2.6).toFixed(3));
    if (s.nome === 'macro') passosConf.forEach((li, i) => li.classList.toggle('feito', v > .12 + i * .22));
    if (!s.folha) return;
    const n = Math.round(v * (Q - 1));
    if (n === s.quadro) return;
    const w = s.folha.naturalWidth / COL, a = s.folha.naturalHeight / LIN;
    s.ctx.drawImage(s.folha, (n % COL) * w + .5, Math.floor(n / COL) * a + .5, w - 1, a - 1, 0, 0, s.c.width, s.c.height);
    s.quadro = n;
  };
  let filmando = false;
  const filmar = () => {
    let falta = false; const h = innerHeight, alvos = cenas.map(s => medir(s, h));
    cenas.forEach((s, i) => {
      const alvo = alvos[i];
      if (alvo === null) { s.v = null; return; }
      s.v = s.v === null ? alvo : s.v + (alvo - s.v) * .2;
      if (Math.abs(alvo - s.v) < .002) s.v = alvo; else falta = true;
      pintar(s, s.v);
    });
    if (falta) requestAnimationFrame(filmar); else filmando = false;
  };
  const rodarCenas = () => { if (!filmando) { filmando = true; requestAnimationFrame(filmar); } };
  const pararCenas = () => cenas.forEach(s => { const img = $('img', s.foto); if (img.dataset.parada && !cfg.logoSimbolo) img.src = img.dataset.parada; });

  const carregarCenas = async () => {
    // baixa na ordem em que aparecem, uma atrás da outra, para nunca deixar foto vazia
    cenas.forEach(s => { $('img', s.foto).loading = 'eager'; });
    for (const s of cenas) {
      const img = new Image(); img.src = `assets/seq/${s.nome}-${estreito.matches ? 'm' : 'g'}.webp`;
      try { await img.decode(); } catch (e) { continue; }
      if (estreito.matches) { s.c.width = Math.round(img.naturalWidth / COL); s.c.height = Math.round(img.naturalHeight / LIN); }
      s.folha = img; s.quadro = -1;
      const v = medir(s, innerHeight); pintar(s, v === null ? 0 : v); s.foto.classList.add('pronta');
    }
  };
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

  const desenhar = i => {
    const q = quadros[i];
    if (!q || i === desenhado) return;
    ctx.drawImage(q, 0, 0, tela.width, tela.height); desenhado = i;
  };
  const progresso = () => {
    let p;
    if (estreito.matches) {
      const c = palco.getBoundingClientRect();
      p = (innerHeight * .52 - c.top) / (innerHeight * .5);
    } else {
      p = scrollY / Math.max(1, (hero.offsetHeight - innerHeight) * .82);
    }
    return Math.min(1, Math.max(0, p));
  };
  const passo = () => {
    atual += (alvo - atual) * .2;
    if (Math.abs(alvo - atual) < .002) atual = alvo;
    desenhar(Math.round(atual * (TOTAL - 1)));
    if (atual !== alvo) requestAnimationFrame(passo); else rodando = false;
  };
  const rolar = () => {
    topo.classList.toggle('rolou', scrollY > 24);
    if (quadros.length !== TOTAL || calmo.matches) return;
    alvo = progresso();
    if (!rodando && alvo !== atual) { rodando = true; requestAnimationFrame(passo); }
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
    const texto = [`Olá, Dark Smart! ${v('problema') === 'Comprar smartphone' ? 'Quero consultar um smartphone.' : 'Gostaria de solicitar um orçamento.'}`, '',
      `Nome: ${v('nome')}`, `Marca: ${v('marca')}`, `Modelo: ${v('modelo')}`, `Assunto: ${v('problema')}`, `Descrição: ${v('descricao')}`].join('\n');
    const a = document.createElement('a');
    a.href = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = 'Toque aqui para abrir a conversa';
    estado.replaceChildren('Sua mensagem está pronta. Se o WhatsApp não abriu: ', a, '.');
    a.click();
  });
})();
