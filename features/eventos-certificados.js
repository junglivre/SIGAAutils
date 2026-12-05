/* =========================================================
   Certificados da Central de Eventos (Even3/IFC).
   Na página /participante/certificates/, coleta os links
   a.downloadCertificado e troca cada um pelo endpoint antigo
   /documentos/Imprimir_v1/?i=...&cc=... (PDF de verdade).
   Baixa os PDFs com a sessão da página, monta um ZIP e baixa
   por blob + âncora. Sem service worker e sem chrome.debugger.

   Também mantém um "ZIP geral": uma lista, no localStorage,
   dos links dos eventos visitados (só metadados, nunca os
   PDFs). O ZIP geral baixa os eventos guardados, com uma
   pasta por evento.

   O "Baixar todos os eventos" é um job na mesma aba: no clique
   do botão, ainda dentro do gesto do usuário, abre o modal "Meus
   eventos", captura os inscritos e grava o passo em
   sessionStorage; só então navega para /participante/. Lá clica
   no cartão de cada evento, coleta os certificados e baixa tudo
   num ZIP só. O clique sintético no "Meus eventos" não abre o
   modal depois de uma navegação completa, por isso a lista é
   capturada antes. O job sobrevive às navegações completas; o
   estado do ZIP geral continua separado.

   Depende de lib/zip.js (window.SIGAAUtilsZip), carregado
   antes no manifest.json.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const SELETOR = 'a.downloadCertificado';
  const CAMINHO_PDF = '/documentos/Imprimir_v1/';
  const CHAVE = 'sigaa_utils_certificados_eventos';
  const VERSAO = 1;
  const CHAVE_JOB = 'sigaa_utils_certificados_job';
  const VERSAO_JOB = 1;
  const FASES = ['lista', 'evento', 'certificado', 'final'];
  const JOB_MAX_MS = 120000;
  const ESPERA_MODAL_MS = 12000;
  const ESPERA_LINK_MS = 10000;
  const ESPERA_TABELA_MS = 4000;
  const ESPERA_APP_MS = 4000;
  const ESPERA_TRADUCAO_MS = 6000;
  const INTERVALO_MS = 250;
  const CAMINHO_PARTICIPANTE = '/participante/';
  const CAMINHO_HOME = '/participante/home/';
  const HASH_TODOS = '#sigaa-utils-baixar-todos';
  const PARAM_AUTO = 'sigaa-utils-baixar-todos';
  const CHAVE_RESULTADO = 'sigaa_utils_certificados_resultado';
  const ZIP_GERAL = 'certificados-eventos-ifc.zip';
  const PASTA_MAX = 80;
  const ID_BARRA = 'sigaa-utils-eventos-certificados';
  const ID_BOTAO = 'sigaa-utils-eventos-certificados-botao';
  const ID_TODOS = 'sigaa-utils-eventos-certificados-todos';
  const ID_ADICIONAR = 'sigaa-utils-eventos-certificados-adicionar';
  const ID_GERAL = 'sigaa-utils-eventos-certificados-geral';
  const ID_LIMPAR = 'sigaa-utils-eventos-certificados-limpar';
  const ID_LISTA = 'sigaa-utils-eventos-certificados-lista';
  const ID_STATUS = 'sigaa-utils-eventos-certificados-status';
  const ID_TOAST = 'sigaa-utils-eventos-job-status';
  const ID_TOAST_TEXTO = 'sigaa-utils-eventos-job-status-texto';
  const ID_CANCELAR = 'sigaa-utils-eventos-job-cancelar';
  const ID_OVERLAY = 'sigaa-utils-eventos-job-overlay';
  const ID_OVERLAY_EVENTO = 'sigaa-utils-eventos-job-overlay-evento';
  const ID_OVERLAY_EVENTOS = 'sigaa-utils-eventos-job-overlay-eventos';
  const ID_OVERLAY_CERTIFICADOS = 'sigaa-utils-eventos-job-overlay-certificados';
  const ID_OVERLAY_TEMPO = 'sigaa-utils-eventos-job-overlay-tempo';
  const ID_OVERLAY_BARRA = 'sigaa-utils-eventos-job-overlay-barra';
  const ID_OVERLAY_LISTA_TITULO = 'sigaa-utils-eventos-job-overlay-lista-titulo';
  const ID_OVERLAY_LISTA = 'sigaa-utils-eventos-job-overlay-lista';
  const ID_OVERLAY_MARCA = 'sigaa-utils-eventos-job-overlay-marca';
  const ID_AVISO_LOGIN = 'sigaa-utils-eventos-login-aviso';
  const SELETORES_MODAL = [
    '[role="dialog"]', '[aria-modal="true"]', '[class*="modal"]', '[class*="Modal"]',
    '[class*="dialog"]', '[class*="popup"]', '[id*="modal"]', '[id*="Modal"]',
  ];

  let emAndamento = false;
  let rodandoJob = false;
  let cancelado = false;
  let overlayAssinatura = null;
  const ui = { botao: null, todos: null, adicionar: null, geral: null, limpar: null, lista: null, status: null };

  function sanitizar(texto) {
    const limpo = String(texto || '')
      .replace(/[:]/g, ' - ')
      .replace(/[<>"/\\|?*\u0000-\u001F]/g, '-')
      .replace(/\s+/g, ' ')
      .replace(/^[.\s]+|[.\s]+$/g, '')
      .trim();
    return (limpo || 'certificado').slice(0, 150).replace(/[.\s]+$/g, '') || 'certificado';
  }

  // O AngularJS do site renderiza a tabela antes de resolver os bindings: se a
  // linha for lida nesse intervalo, o texto vem {{'Titulo' | translate}}. Aqui
  // cada placeholder vira o texto entre aspas, em linha própria, e o rótulo do
  // botão (Titulo_DownloadDoCertificado) sai fora.
  const PLACEHOLDER = /\{\{([\s\S]*?)\}\}/g;

  function rotuloDoPlaceholder(conteudo) {
    const aspas = /(['"])(.*?)\1/.exec(String(conteudo || ''));
    if (!aspas) return '';
    const rotulo = String(aspas[2] || '').replace(/\s+/g, ' ').trim();
    if (!rotulo) return '';
    // rótulo do próprio link de download: nunca é título nem tipo
    if (/^(?:titulo_)?downloaddocertificado$/i.test(rotulo)) return '';
    // chave de tradução sem espaços (Titulo_CertificadoDeAtividade) não é texto
    if (!/\s/.test(rotulo) && /^titulo_[a-z0-9]+$/i.test(rotulo)) return '';
    return rotulo;
  }

  function textoTraduzido(texto) {
    const bruto = String(texto || '');
    if (bruto.indexOf('{{') === -1) return bruto;
    return bruto.replace(PLACEHOLDER, (todo, conteudo) => {
      const rotulo = rotuloDoPlaceholder(conteudo);
      return rotulo ? '\n' + rotulo + '\n' : ' ';
    });
  }

  function nomeDoCertificado(texto, indice) {
    const linhas = textoTraduzido(texto)
      .split(/\r?\n/)
      .map((linha) => linha.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .filter((linha) => !/^Download do Certificado$/i.test(linha))
      .filter((linha) => !/^[-–—|]+$/.test(linha));
    const titulo = linhas[0] || 'certificado';
    const tipo = linhas.length > 1 ? linhas[linhas.length - 1] : '';
    const base = tipo && tipo !== titulo ? titulo + ' - ' + tipo : titulo;
    return String(indice + 1).padStart(2, '0') + ' - ' + sanitizar(base) + '.pdf';
  }

  function slugDoTitulo(titulo) {
    const m = /Certificados\s*[–—-]\s*([^\s–—]+)/i.exec(String(titulo || ''));
    if (!m) return null;
    let slug = m[1].trim();
    try { slug = decodeURIComponent(slug); } catch (e) { /* mantém como veio */ }
    if (!slug || /^evento$/i.test(slug)) return null;
    // slugs reais são minúsculos; "INSTITUTO FEDERAL..." (sem evento) não é chave
    if (!/[a-z]/.test(slug) || slug !== slug.toLowerCase()) return null;
    return slug;
  }

  function nomeDoEvento(slug) {
    if (!slug) return '';
    let alvos = [];
    try { alvos = Array.from(document.querySelectorAll('a[href]')); } catch (e) { alvos = []; }
    let codificado = slug;
    try { codificado = encodeURIComponent(slug); } catch (e) { /* mantém como veio */ }
    for (const a of alvos) {
      const href = String((a.getAttribute && a.getAttribute('href')) || a.href || '');
      if (!href || (href.indexOf(slug) === -1 && href.indexOf(codificado) === -1)) continue;
      const nome = String(a.innerText || a.textContent || '').replace(/\s+/g, ' ').trim();
      if (nome) return nome.slice(0, 120);
    }
    return slug;
  }

  function nomeZip() {
    const slug = slugDoTitulo(document.title);
    return 'certificados-' + (slug ? sanitizar(slug) : 'evento') + '.zip';
  }

  function urlPdf(link) {
    const href = link.getAttribute('href');
    if (!href) return null;
    let origem;
    try {
      origem = new URL(href, location.href);
    } catch (e) {
      return null;
    }
    const i = origem.searchParams.get('i');
    const cc = origem.searchParams.get('cc');
    if (!i || !cc) return null;
    const pdf = new URL(CAMINHO_PDF, location.origin);
    pdf.searchParams.set('i', i);
    pdf.searchParams.set('cc', cc);
    return pdf.href;
  }

  function linkCertificado(link) {
    if (!link) return null;
    try { return typeof link.closest === 'function' ? link.closest('tr') : null; } catch (e) { return null; }
  }

  // Texto da linha; se a linha vier vazia, tenta o title/aria-label do link.
  function textoDoCertificado(link) {
    const linha = linkCertificado(link);
    const texto = (linha ? (linha.innerText || linha.textContent) : '') || '';
    if (String(texto).trim()) return texto;
    if (typeof link.getAttribute !== 'function') return '';
    return String(link.getAttribute('title') || link.getAttribute('aria-label') || '');
  }

  function coletar(links) {
    const itens = [];
    links.forEach((link) => {
      const url = urlPdf(link);
      if (!url) return;
      const texto = textoDoCertificado(link);
      itens.push({ url, nome: nomeDoCertificado(texto, itens.length) });
    });
    return itens;
  }

  // ---------- job do "Baixar todos os eventos" ----------

  function normalizarTexto(valor) {
    return String(valor || '').replace(/\s+/g, ' ').trim();
  }

  function normalizarCertificados(lista) {
    const saida = [];
    if (!Array.isArray(lista)) return saida;
    lista.forEach((c) => {
      if (!c || typeof c !== 'object') return;
      const url = typeof c.url === 'string' ? c.url.trim() : '';
      const nome = typeof c.nome === 'string' ? c.nome.trim() : '';
      if (!/^https?:\/\//i.test(url) || !nome) return;
      saida.push({ url, nome: /\.pdf$/i.test(nome) ? nome : nome + '.pdf' });
    });
    return saida;
  }

  function storageSessao() {
    try {
      if (typeof sessionStorage === 'undefined' || !sessionStorage) return null;
      return sessionStorage;
    } catch (e) {
      return null;
    }
  }

  function novoJob() {
    return {
      v: VERSAO_JOB,
      fase: 'lista',
      eventos: [],
      indice: 0,
      certificados: [],
      inicio: Date.now(),
    };
  }

  function normalizarEventosJob(lista) {
    const eventos = [];
    if (!Array.isArray(lista)) return eventos;
    lista.forEach((ev) => {
      if (!ev || typeof ev !== 'object') return;
      const nome = typeof ev.nome === 'string' ? normalizarTexto(ev.nome) : '';
      if (!nome) return;
      eventos.push({
        nome: nome.slice(0, 160),
        certificados: normalizarCertificados(ev.certificados),
      });
    });
    return eventos;
  }

  function normalizarJob(dados) {
    if (!dados || typeof dados !== 'object' || dados.v !== VERSAO_JOB) return null;
    if (FASES.indexOf(dados.fase) === -1) return null;
    const eventos = normalizarEventosJob(dados.eventos);
    if (dados.fase !== 'lista' && !eventos.length) return null;
    let indice = Number.isInteger(dados.indice) && dados.indice >= 0 ? dados.indice : 0;
    if (eventos.length && indice >= eventos.length) indice = eventos.length - 1;
    if (!eventos.length) indice = 0;
    return {
      v: VERSAO_JOB,
      fase: dados.fase,
      eventos,
      indice,
      certificados: normalizarCertificados(dados.certificados),
      inicio: typeof dados.inicio === 'number' && isFinite(dados.inicio) ? dados.inicio : Date.now(),
    };
  }

  function lerJob(storage) {
    const s = storage || storageSessao();
    if (!s) return null;
    let bruto = null;
    try { bruto = s.getItem(CHAVE_JOB); } catch (e) { return null; }
    if (!bruto) return null;
    let dados = null;
    try { dados = JSON.parse(bruto); } catch (e) { limparJob(s); return null; }
    const job = normalizarJob(dados);
    if (!job) { limparJob(s); return null; }
    return job;
  }

  function salvarJob(job, storage) {
    const s = storage || storageSessao();
    const normal = normalizarJob(job);
    if (!s || !normal) return false;
    try {
      s.setItem(CHAVE_JOB, JSON.stringify(normal));
      atualizarOverlay(normal);
      return true;
    } catch (e) {
      return false;
    }
  }

  function limparJob(storage) {
    const s = storage || storageSessao();
    if (!s) return false;
    try {
      s.removeItem(CHAVE_JOB);
      removerOverlay();
      return true;
    } catch (e) {
      return false;
    }
  }

  function expirouJob(job, agora) {
    const referencia = typeof agora === 'number' ? agora : Date.now();
    return !!job && typeof job.inicio === 'number' && referencia - job.inicio > JOB_MAX_MS;
  }

  function gruposDoJob(job) {
    if (!job || !Array.isArray(job.eventos)) return [];
    const comCertificados = job.eventos.filter(
      (e) => e && Array.isArray(e.certificados) && e.certificados.length
    );
    return itensDosEventos(comCertificados);
  }

  function registrarCertificados(job, certificados) {
    if (!job || !Array.isArray(job.eventos)) return job;
    const lista = normalizarCertificados(certificados);
    job.certificados = lista;
    const atual = job.eventos[job.indice];
    if (atual) atual.certificados = lista;
    if (job.indice + 1 < job.eventos.length) {
      job.indice += 1;
      job.fase = 'lista';
    } else {
      job.fase = 'final';
    }
    return job;
  }

  function paginaAtual() {
    let caminho = '';
    try { caminho = String(location.pathname || ''); } catch (e) { caminho = ''; }
    if (!caminho) {
      try { caminho = new URL(location.href).pathname; } catch (e) { caminho = ''; }
    }
    return /^\/participante\/certificates\//.test(caminho) ? 'certificados' : 'participante';
  }

  function decidirPasso(pagina, job) {
    const fase = job && job.fase;
    if (FASES.indexOf(fase) === -1) return 'abortar';
    if (pagina === 'certificados') {
      if (fase === 'certificado') return 'coletar';
      if (fase === 'final') return 'baixar';
      return 'ir-para-participante';
    }
    if (fase === 'lista') return 'abrir-modal';
    if (fase === 'evento' || fase === 'certificado') return 'abrir-certificados';
    return 'baixar';
  }

  function visivel(no) {
    if (!no || no.hidden) return false;
    if (typeof no.getBoundingClientRect === 'function') {
      const ret = no.getBoundingClientRect();
      if (ret && ret.width === 0 && ret.height === 0) return false;
    }
    return true;
  }

  // Texto do nó sem innerText: em nó oculto o innerText não devolve layout.
  function textoDoNo(no) {
    if (!no) return '';
    const conteudo = normalizarTexto(no.textContent || '');
    return conteudo || normalizarTexto(no.innerText || '');
  }

  // <strong> de um cartão. A árvore falsa dos testes não tem querySelectorAll
  // no cartão; nesse caso desce pelos children.
  function fortesDe(no) {
    if (!no) return [];
    if (typeof no.querySelectorAll === 'function') {
      try { return Array.from(no.querySelectorAll('strong')); } catch (e) { /* árvore falsa */ }
    }
    const achados = [];
    const visitar = (atual) => {
      Array.from((atual && atual.children) || []).forEach((filho) => {
        if (String(filho.tagName || filho.tag || '').toLowerCase() === 'strong') achados.push(filho);
        visitar(filho);
      });
    };
    visitar(no);
    return achados;
  }

  // Cartões reais do modal "Meus eventos": div[ng-click="redirectToEvent(id)"]
  // com <strong> no nome e o status no texto. Os blocos "Últimos acessados" e
  // "Todos os eventos" repetem os mesmos cartões; o dedupe fica em extrairEventos.
  function cartoesDeEvento(raiz) {
    if (!raiz || typeof raiz.querySelectorAll !== 'function') return [];
    let nos = [];
    try { nos = Array.from(raiz.querySelectorAll('div[ng-click*="redirectToEvent"]')); } catch (e) { nos = []; }
    if (!nos.length) {
      try { nos = Array.from(raiz.querySelectorAll('[ng-click*="redirectToEvent"]')); } catch (e) { nos = []; }
    }
    return nos.filter(visivel);
  }

  function cartaoInscrito(cartao) {
    const texto = textoDoNo(cartao);
    if (!texto || /n[ãa]o\s+inscrito/i.test(texto)) return false;
    return /inscrito/i.test(texto);
  }

  function nomeDoCartao(cartao) {
    const fortes = fortesDe(cartao);
    for (const forte of fortes) {
      const nome = textoDoNo(forte);
      if (nome) return nome;
    }
    return '';
  }

  // Lista os eventos inscritos do modal. Prefere os cartões com ng-click de
  // redirectToEvent (formato real) e cai no <strong> dentro de um div com
  // "Inscrito" quando o modal não tem esses cartões. O alvo do clique é o
  // cartão, não o strong. `somenteCartoes` restringe ao primeiro caminho, para
  // varrer o documento sem pegar <strong> solto de outras áreas da página.
  function extrairEventos(raiz, somenteCartoes) {
    const eventos = [];
    if (!raiz || typeof raiz.querySelectorAll !== 'function') return eventos;
    const vistos = [];
    const nomes = [];
    const guardar = (cartao, nome) => {
      if (!cartao || vistos.indexOf(cartao) >= 0) return;
      const limpo = normalizarTexto(nome).slice(0, 160);
      if (!limpo) return;
      const chave = limpo.toLowerCase();
      if (nomes.indexOf(chave) >= 0) return;
      vistos.push(cartao);
      nomes.push(chave);
      eventos.push({ nome: limpo, elemento: cartao });
    };

    cartoesDeEvento(raiz).forEach((cartao) => {
      if (!cartaoInscrito(cartao)) return;
      guardar(cartao, nomeDoCartao(cartao));
    });
    if (eventos.length || somenteCartoes) return eventos;

    let fortes = [];
    try { fortes = Array.from(raiz.querySelectorAll('strong')); } catch (e) { return eventos; }
    fortes.forEach((forte) => {
      const nome = normalizarTexto(forte.innerText || forte.textContent || '');
      if (!nome) return;
      let alvo = forte.parentNode || null;
      let cartao = null;
      for (let nivel = 0; alvo && nivel < 8; nivel++) {
        const tag = String(alvo.tagName || alvo.tag || '').toLowerCase();
        const texto = normalizarTexto(alvo.innerText || alvo.textContent || '');
        if (tag === 'div' && /inscrito/i.test(texto)) {
          cartao = /n[ãa]o\s+inscrito/i.test(texto) ? null : alvo;
          break;
        }
        alvo = alvo.parentNode || null;
      }
      guardar(cartao, nome);
    });
    return eventos;
  }

  function eventosEmModais() {
    // os cartões com redirectToEvent identificam o "Meus eventos" sozinhos; a
    // página também tem o diálogo "Contato com o Organizador", sem cartões.
    const diretos = extrairEventos(document, true);
    if (diretos.length) return diretos;
    for (let i = 0; i < SELETORES_MODAL.length; i++) {
      let nos = [];
      try { nos = Array.from(document.querySelectorAll(SELETORES_MODAL[i])); } catch (e) { continue; }
      for (const no of nos) {
        if (!visivel(no)) continue;
        const eventos = extrairEventos(no);
        if (eventos.length) return eventos;
      }
    }
    return [];
  }

  function eventosNoModal() {
    const lista = eventosEmModais();
    return lista.length ? lista : null;
  }

  function acharMeusEventos() {
    let nos = [];
    try { nos = Array.from(document.querySelectorAll('a, button, [role="button"]')); } catch (e) { return null; }
    // a página pode ter um "Meus eventos" escondido (menu mobile): clicar nele
    // não abre o modal, então os visíveis têm prioridade
    const visiveis = nos.filter(visivel);
    const candidatos = visiveis.length ? visiveis : nos;
    for (const no of candidatos) {
      if (normalizarTexto(no.innerText || no.textContent || '').toLowerCase() === 'meus eventos') return no;
    }
    for (const no of candidatos) {
      if (/meus eventos/i.test(normalizarTexto(no.innerText || no.textContent || ''))) return no;
    }
    return null;
  }

  function acharLinkCertificados() {
    let nos = [];
    try { nos = Array.from(document.querySelectorAll('a[href]')); } catch (e) { return null; }
    for (const no of nos) {
      const href = String((no.getAttribute && no.getAttribute('href')) || no.href || '');
      if (!href) continue;
      let url = null;
      try { url = new URL(href, location.href); } catch (e) { continue; }
      if (url.origin !== location.origin) continue;
      if (url.pathname === '/participante/certificates/' || url.pathname === '/participante/certificates') return no;
    }
    return null;
  }

  function acharEvento(job, eventos) {
    const evento = job.eventos[job.indice];
    if (evento) {
      const porNome = eventos.find((e) => e.nome === evento.nome);
      if (porNome) return porNome;
    }
    return eventos[job.indice] || null;
  }

  function esperarPor(fn, limite) {
    return new Promise((resolve) => {
      const fim = Date.now() + limite;
      let timer = 0;
      const tentar = () => {
        let valor = null;
        try { valor = fn(); } catch (e) { valor = null; }
        if (valor) { if (timer) clearTimeout(timer); resolve(valor); return; }
        if (Date.now() > fim) { if (timer) clearTimeout(timer); resolve(null); return; }
        timer = setTimeout(tentar, INTERVALO_MS);
      };
      tentar();
    });
  }

  // Linha ainda não traduzida: o texto tem o binding cru ou a chave do botão.
  function linhaTraduzida(link) {
    const linha = linkCertificado(link);
    const texto = String((linha ? (linha.innerText || linha.textContent) : '') || '');
    return texto.indexOf('{{') === -1 && texto.indexOf('Titulo_DownloadDoCertificado') === -1;
  }

  // Espera a tradução da tabela antes de coletar, com teto. Se a tradução não
  // vier, devolve a tabela como está: nomeDoCertificado lê os placeholders.
  function esperarTraducao(links) {
    const lista = Array.isArray(links) ? links : [];
    if (!lista.length) return Promise.resolve(lista);
    if (lista.every(linhaTraduzida)) return Promise.resolve(lista);
    const atuais = () => Array.from(document.querySelectorAll(SELETOR));
    return esperarPor(() => {
      const achados = atuais();
      return achados.length && achados.every(linhaTraduzida) ? achados : null;
    }, ESPERA_TRADUCAO_MS).then((achados) => achados || atuais());
  }

  function navegar(url) {
    try {
      if (typeof location.assign === 'function') { location.assign(url); return; }
    } catch (e) { /* tenta o fallback */ }
    try { location.href = url; } catch (e) { /* sem navegação */ }
  }

  // O AngularJS do site monta o header depois do load (o console mostra o
  // bootstrap por volta de 2 s): o link "Meus eventos" já está no HTML, mas
  // sem handler até lá, e clicar antes não abre o modal. Espera o bootstrap
  // com teto; se o sinal não vier, o clique acontece mesmo assim.
  function esperarApp() {
    if (typeof document.querySelector !== 'function') return Promise.resolve(false);
    return esperarPor(() => {
      try { return document.querySelector('.ng-scope, .ng-binding') || null; } catch (e) { return null; }
    }, ESPERA_APP_MS).then(Boolean);
  }

  function esquecerEventos() {
    try { localStorage.removeItem(CHAVE); } catch (e) { /* sem localStorage */ }
  }

  function lerEventos() {
    let bruto;
    try { bruto = localStorage.getItem(CHAVE); } catch (e) { return []; }
    if (!bruto) return [];
    let dados;
    try { dados = JSON.parse(bruto); } catch (e) { esquecerEventos(); return []; }
    if (!dados || dados.v !== VERSAO || !Array.isArray(dados.eventos)) {
      esquecerEventos();
      return [];
    }
    const vistos = {};
    const eventos = [];
    dados.eventos.forEach((ev) => {
      if (!ev || typeof ev !== 'object') return;
      const slug = typeof ev.slug === 'string' ? ev.slug.trim() : '';
      if (!slug || /^evento$/i.test(slug) || vistos[slug]) return;
      if (!Array.isArray(ev.certificados)) return;
      const certificados = normalizarCertificados(ev.certificados);
      if (!certificados.length) return;
      vistos[slug] = true;
      eventos.push({
        slug,
        nome: typeof ev.nome === 'string' && ev.nome.trim() ? ev.nome.trim() : slug,
        certificados,
      });
    });
    return eventos;
  }

  function salvarEventos(eventos) {
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ v: VERSAO, eventos }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function totalDeCertificados(eventos) {
    return eventos.reduce((soma, evento) => soma + evento.certificados.length, 0);
  }

  function pastasDosEventos(eventos) {
    const usadas = [];
    return eventos.map((evento, indice) => {
      const prefixo = String(indice + 1).padStart(2, '0') + ' - ';
      const limite = PASTA_MAX - prefixo.length;
      let base = sanitizar((evento && (evento.nome || evento.slug)) || 'evento')
        .slice(0, limite)
        .replace(/[.\s]+$/g, '') || 'evento';
      let pasta = prefixo + base;
      let n = 2;
      while (usadas.indexOf(pasta) !== -1) {
        const sufixo = ' (' + n + ')';
        base = base.slice(0, Math.max(1, limite - sufixo.length)).replace(/[.\s]+$/g, '') || 'evento';
        pasta = prefixo + base + sufixo;
        n++;
      }
      usadas.push(pasta);
      return pasta;
    });
  }

  function itensDosEventos(eventos) {
    const pastas = pastasDosEventos(eventos);
    return eventos.map((evento, indice) => ({
      nome: evento.nome || evento.slug,
      pasta: pastas[indice],
      certificados: evento.certificados.map((c) => {
        const nome = sanitizar(c.nome);
        return {
          url: c.url,
          nome: pastas[indice] + '/' + (/\.pdf$/i.test(nome) ? nome : nome + '.pdf'),
        };
      }),
    }));
  }

  function baixarBlob(bytes, nome) {
    const blob = new Blob([bytes], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function pareceLogin(resp) {
    if (typeof resp.text !== 'function') return true;
    try {
      const texto = String(await resp.text()).slice(0, 4000);
      return /login|sess[aã]o\s*expir|expirou|autentic|entrar/i.test(texto);
    } catch (e) {
      return true;
    }
  }

  function botoesDaBarra(botao) {
    const botoes = [];
    const barra = document.getElementById(ID_BARRA);
    if (barra) {
      if (typeof barra.querySelectorAll === 'function') {
        Array.prototype.forEach.call(barra.querySelectorAll('button'), (b) => botoes.push(b));
      } else {
        Array.prototype.forEach.call(barra.children || [], (b) => {
          if (b && b.tag === 'button') botoes.push(b);
        });
      }
    }
    if (botao && botoes.indexOf(botao) === -1) botoes.push(botao);
    return botoes;
  }

  async function baixarItens(grupos, arquivoZip, botoes, status, aoProgresso) {
    if (emAndamento) return { ok: false, status: 'Já existe um download em andamento.' };
    const lista = (grupos || []).filter((g) => g && Array.isArray(g.certificados) && g.certificados.length);
    if (!lista.length) {
      if (status) status.textContent = 'Nenhum certificado para baixar.';
      return { ok: false, status: 'Nenhum certificado para baixar.' };
    }

    emAndamento = true;
    const alvos = Array.from(new Set((botoes || []).filter(Boolean)));
    alvos.forEach((b) => { b.disabled = true; });

    const total = lista.reduce((soma, g) => soma + g.certificados.length, 0);
    const entradas = [];
    const falhas = new Map();
    let processados = 0;
    let sessaoExpirada = false;

    try {
      for (let g = 0; g < lista.length && !sessaoExpirada; g++) {
        if (cancelado) break;
        const grupo = lista[g];
        for (let n = 0; n < grupo.certificados.length; n++) {
          if (cancelado) break;
          if (status) {
            status.textContent = lista.length > 1
              ? 'Evento ' + (g + 1) + '/' + lista.length + ' — ' + (processados + 1) + '/' + total + '…'
              : 'Baixando ' + (processados + 1) + '/' + total + '…';
          }
          const item = grupo.certificados[n];
          try {
            const resp = await fetch(item.url, { credentials: 'include' });
            if (!resp.ok) {
              if (resp.status === 401) {
                sessaoExpirada = true;
                throw new Error('sessão expirada');
              }
              throw new Error('HTTP ' + resp.status);
            }
            const tipo = resp.headers.get('content-type') || '';
            if (!/application\/pdf/i.test(tipo)) {
              if (await pareceLogin(resp)) {
                sessaoExpirada = true;
                throw new Error('sessão expirada');
              }
              throw new Error('resposta não é PDF');
            }
            const dados = new Uint8Array(await resp.arrayBuffer());
            entradas.push({ nome: item.nome, dados });
          } catch (e) {
            const chave = grupo.nome || 'Evento';
            falhas.set(chave, (falhas.get(chave) || 0) + 1);
            if (sessaoExpirada) break;
          }
          processados++;
          if (aoProgresso) {
            try { aoProgresso(processados, total, item.nome); } catch (e) { /* overlay opcional */ }
          }
        }
      }

      if (cancelado) {
        if (status) status.textContent = 'Download cancelado.';
        return { ok: false, status: 'Download cancelado.' };
      }

      if (sessaoExpirada) {
        if (status) status.textContent = 'Sessão expirada. Entre novamente na Central de Eventos e tente de novo.';
        return { ok: false, status: 'Sessão expirada. Entre novamente na Central de Eventos e tente de novo.' };
      }

      const totalFalhas = Array.from(falhas.values()).reduce((soma, n) => soma + n, 0);
      const resumoFalhas = Array.from(falhas.entries())
        .map(([nome, n]) => nome + ': ' + n)
        .join(', ');

      if (!entradas.length) {
        const mensagem = 'Nenhum PDF baixado: links inválidos ou endpoint mudou.'
          + (resumoFalhas ? ' (' + resumoFalhas + ')' : '');
        if (status) status.textContent = mensagem;
        return { ok: false, status: mensagem };
      }

      if (status) status.textContent = 'Montando o ZIP…';
      const zip = window.SIGAAUtilsZip.criarZip(entradas);
      baixarBlob(zip, arquivoZip);

      let mensagem;
      if (!totalFalhas) {
        mensagem = lista.length > 1
          ? entradas.length + ' certificados de ' + lista.length + ' eventos no ZIP.'
          : total + ' certificados no ZIP.';
      } else {
        mensagem = entradas.length + ' de ' + total + ' certificados no ZIP; '
          + totalFalhas + (totalFalhas === 1 ? ' falhou' : ' falharam')
          + ' (' + resumoFalhas + ').';
      }
      if (status) status.textContent = mensagem;
      return { ok: true, status: mensagem, entradas: entradas.length, total, falhas: totalFalhas };
    } catch (e) {
      const mensagem = 'Falha: ' + e.message;
      if (status) status.textContent = mensagem;
      return { ok: false, status: mensagem };
    } finally {
      emAndamento = false;
      alvos.forEach((b) => { b.disabled = false; });
    }
  }

  async function baixarCertificados(botao, status) {
    if (emAndamento) return;
    const itens = coletar(Array.from(document.querySelectorAll(SELETOR)));
    if (!itens.length) {
      if (status) status.textContent = 'Nenhum certificado encontrado nesta página.';
      return;
    }
    const slug = slugDoTitulo(document.title);
    const grupos = [{
      nome: (slug && nomeDoEvento(slug)) || slug || 'Evento',
      certificados: itens,
    }];
    return baixarItens(grupos, nomeZip(), botoesDaBarra(botao), status);
  }

  async function baixarZipGeral(botao, status) {
    if (emAndamento) return;
    const eventos = lerEventos();
    if (!eventos.length) {
      if (status) status.textContent = 'Nenhum evento salvo no ZIP geral. Adicione um evento primeiro.';
      return;
    }
    return baixarItens(itensDosEventos(eventos), ZIP_GERAL, botoesDaBarra(botao), status);
  }

  function avisar(texto) {
    if (ui.status) ui.status.textContent = texto;
  }

  function adicionarEventoAtual() {
    const slug = slugDoTitulo(document.title);
    if (!slug) {
      avisar('Não foi possível identificar o evento: o título da página não tem um identificador estável. Nada foi adicionado ao ZIP geral.');
      return false;
    }
    const certificados = coletar(Array.from(document.querySelectorAll(SELETOR)));
    if (!certificados.length) {
      avisar('Nenhum certificado encontrado nesta página. Nada foi adicionado ao ZIP geral.');
      return false;
    }
    const eventos = lerEventos();
    const evento = { slug, nome: nomeDoEvento(slug) || slug, certificados };
    const indice = eventos.findIndex((e) => e.slug === slug);
    if (indice >= 0) eventos[indice] = evento;
    else eventos.push(evento);
    if (!salvarEventos(eventos)) {
      avisar('Não foi possível salvar o ZIP geral neste navegador.');
      return false;
    }
    atualizarInterface();
    avisar('ZIP geral com ' + eventos.length + ' evento' + (eventos.length === 1 ? '' : 's')
      + ' e ' + totalDeCertificados(eventos) + ' certificado'
      + (totalDeCertificados(eventos) === 1 ? '' : 's') + '.');
    return true;
  }

  function removerEvento(slug) {
    const eventos = lerEventos();
    const restantes = eventos.filter((e) => e.slug !== slug);
    if (restantes.length === eventos.length) return false;
    salvarEventos(restantes);
    atualizarInterface();
    avisar('Evento removido do ZIP geral.');
    return true;
  }

  function limparEventos() {
    salvarEventos([]);
    atualizarInterface();
    avisar('ZIP geral limpo.');
  }

  // ---------- interface e passos do "Baixar todos os eventos" ----------

  function garantirToast() {
    let toast = document.getElementById(ID_TOAST);
    if (toast) return toast;

    toast = document.createElement('div');
    toast.id = ID_TOAST;
    toast.setAttribute('role', 'status');
    toast.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;'
      + 'display:flex;align-items:center;gap:10px;max-width:min(440px,90vw);'
      + 'padding:10px 12px;border-radius:6px;background:#1f2937;color:#fff;'
      + 'font:13px/1.4 system-ui,-apple-system,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.3);';

    const texto = document.createElement('span');
    texto.id = ID_TOAST_TEXTO;
    texto.style.cssText = 'flex:1;';

    const cancelar = document.createElement('button');
    cancelar.id = ID_CANCELAR;
    cancelar.type = 'button';
    cancelar.textContent = 'Cancelar';
    cancelar.style.cssText = 'cursor:pointer;border:1px solid rgba(255,255,255,.5);'
      + 'background:transparent;color:#fff;border-radius:4px;padding:2px 8px;font:inherit;';
    cancelar.addEventListener('click', () => {
      cancelado = true;
      limparJob();
      statusJob('Download de todos os eventos cancelado.');
      esconderCancelar();
    });

    toast.appendChild(texto);
    toast.appendChild(cancelar);
    (document.body || document.documentElement).appendChild(toast);
    return toast;
  }

  function garantirToastTexto() {
    garantirToast();
    let texto = document.getElementById(ID_TOAST_TEXTO);
    if (!texto) {
      texto = document.createElement('span');
      texto.id = ID_TOAST_TEXTO;
      garantirToast().appendChild(texto);
    }
    return texto;
  }

  function garantirOverlay() {
    let overlay = document.getElementById(ID_OVERLAY);
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = ID_OVERLAY;
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483640;'
      + 'background:radial-gradient(circle at 50% 0,#f2f7fc 0,#fff 58%);'
      + 'display:flex;align-items:center;justify-content:center;padding:24px;'
      + 'font:14px/1.5 system-ui,-apple-system,sans-serif;color:#111;overflow:auto;';

    const estilo = document.createElement('style');
    estilo.textContent = '@keyframes sigaa-utils-eventos-spin{to{transform:rotate(360deg)}}';
    overlay.appendChild(estilo);

    const caixa = document.createElement('div');
    caixa.style.cssText = 'width:min(560px,100%);max-height:calc(100vh - 48px);'
      + 'overflow:auto;box-sizing:border-box;padding:28px 26px 18px;'
      + 'border:1px solid #e2e8f0;border-radius:16px;background:#fff;'
      + 'box-shadow:0 24px 60px rgba(15,23,42,.14);text-align:center;';

    const spinner = document.createElement('div');
    spinner.setAttribute('aria-hidden', 'true');
    spinner.style.cssText = 'width:36px;height:36px;margin:0 auto 14px;'
      + 'border:3px solid #dbeafe;border-top-color:#2563eb;border-radius:50%;'
      + 'animation:sigaa-utils-eventos-spin .9s linear infinite;';

    const titulo = document.createElement('h2');
    titulo.textContent = 'Baixando certificados';
    titulo.style.cssText = 'margin:0 0 6px;font-size:21px;line-height:1.25;color:#0f2742;';

    const subtitulo = document.createElement('div');
    subtitulo.textContent = 'Isso pode levar até dois minutos.';
    subtitulo.style.cssText = 'font-size:13px;color:#6b7280;';

    const evento = document.createElement('div');
    evento.id = ID_OVERLAY_EVENTO;
    evento.style.cssText = 'margin-top:18px;font-weight:600;color:#1f4e79;';

    const stats = document.createElement('div');
    stats.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));'
      + 'gap:8px;margin:14px 0 0;';

    const eventos = document.createElement('div');
    eventos.id = ID_OVERLAY_EVENTOS;
    const certificados = document.createElement('div');
    certificados.id = ID_OVERLAY_CERTIFICADOS;
    const tempo = document.createElement('div');
    tempo.id = ID_OVERLAY_TEMPO;
    [eventos, certificados, tempo].forEach((el) => {
      el.style.cssText = 'padding:9px 8px;border:1px solid #e5e7eb;border-radius:8px;'
        + 'background:#f8fafc;font-size:12px;color:#4b5563;text-align:center;';
      stats.appendChild(el);
    });

    const barra = document.createElement('div');
    barra.style.cssText = 'height:10px;background:#e8edf3;border-radius:999px;'
      + 'overflow:hidden;margin:18px auto 0;';
    const preenchida = document.createElement('div');
    preenchida.id = ID_OVERLAY_BARRA;
    preenchida.style.cssText = 'height:100%;width:0;border-radius:999px;'
      + 'background:linear-gradient(90deg,#2e6da4,#2563eb);transition:width .3s ease;';
    barra.appendChild(preenchida);

    const listaTitulo = document.createElement('div');
    listaTitulo.id = ID_OVERLAY_LISTA_TITULO;
    listaTitulo.textContent = 'Certificados encontrados';
    listaTitulo.style.cssText = 'margin:18px 0 6px;font-size:12px;font-weight:600;'
      + 'color:#374151;text-align:left;';
    listaTitulo.hidden = true;

    const lista = document.createElement('ul');
    lista.id = ID_OVERLAY_LISTA;
    lista.style.cssText = 'list-style:none;margin:0;padding:0;max-height:150px;'
      + 'overflow:auto;text-align:left;border:1px solid #e5e7eb;'
      + 'border-radius:8px;background:#fbfcfe;';
    lista.hidden = true;

    const marca = document.createElement('div');
    marca.id = ID_OVERLAY_MARCA;
    marca.textContent = 'Trabalho sendo feito pelo SIGAAutils';
    marca.style.cssText = 'margin-top:18px;padding-top:12px;border-top:1px solid #eef1f5;'
      + 'font-size:11px;color:#6b7280;letter-spacing:.02em;';

    caixa.appendChild(spinner);
    caixa.appendChild(titulo);
    caixa.appendChild(subtitulo);
    caixa.appendChild(evento);
    caixa.appendChild(stats);
    caixa.appendChild(barra);
    caixa.appendChild(listaTitulo);
    caixa.appendChild(lista);
    caixa.appendChild(marca);
    overlay.appendChild(caixa);
    (document.body || document.documentElement).appendChild(overlay);
    overlayAssinatura = null;
    return overlay;
  }

  function removerOverlay() {
    const overlay = document.getElementById(ID_OVERLAY);
    if (overlay && typeof overlay.remove === 'function') overlay.remove();
    overlayAssinatura = null;
  }

  function atualizarOverlay(job, progresso) {
    if (!job) {
      removerOverlay();
      return;
    }
    garantirOverlay();
    const nomes = [];
    job.eventos.forEach((evento) => {
      (evento.certificados || []).forEach((cert) => {
        if (cert && cert.nome) nomes.push(cert.nome);
      });
    });
    const assinatura = nomes.join('\n');
    if (assinatura !== overlayAssinatura) {
      overlayAssinatura = assinatura;
      const listaTitulo = document.getElementById(ID_OVERLAY_LISTA_TITULO);
      const lista = document.getElementById(ID_OVERLAY_LISTA);
      if (listaTitulo && lista) {
        const temItens = nomes.length > 0;
        listaTitulo.hidden = !temItens;
        lista.hidden = !temItens;
        listaTitulo.textContent = 'Certificados encontrados (' + nomes.length + ')';
        lista.textContent = '';
        if (Array.isArray(lista.children)) lista.children.length = 0;
        nomes.forEach((nome) => {
          const item = document.createElement('li');
          item.textContent = '✓ ' + nome;
          item.title = nome;
          item.style.cssText = 'padding:6px 10px;font-size:12px;color:#374151;'
            + 'border-bottom:1px solid #eef1f5;white-space:nowrap;overflow:hidden;'
            + 'text-overflow:ellipsis;';
          lista.appendChild(item);
        });
      }
    }
    const total = job.eventos.length;
    const atual = Math.min(job.indice + 1, total);
    const restantes = job.fase === 'final' ? 0 : Math.max(0, total - job.indice);
    const certificados = job.eventos.reduce(
      (soma, evento) => soma + (Array.isArray(evento.certificados) ? evento.certificados.length : 0),
      0
    );
    const feitos = job.indice;
    const baixando = job.fase === 'final' && progresso && progresso.totalArquivos > 0;
    const baixados = baixando
      ? Math.min(Math.max(0, progresso.baixados || 0), progresso.totalArquivos)
      : 0;
    const totalArquivos = baixando ? progresso.totalArquivos : 0;

    let eta = 'calculando…';
    if (baixando) {
      if (baixados > 0) {
        const decorridoDownload = Math.max(0, Date.now() - (progresso.inicio || Date.now()));
        const restanteDownload = (decorridoDownload / baixados) * (totalArquivos - baixados);
        eta = Math.max(1, Math.round(restanteDownload / 1000)) + ' s';
      }
    } else if (job.fase !== 'final' && feitos > 0) {
      const decorrido = Math.max(0, Date.now() - job.inicio);
      const media = decorrido / feitos;
      const restanteMs = media * Math.max(0, total - feitos);
      eta = Math.max(1, Math.round(restanteMs / 1000)) + ' s';
    }
    const set = (id, texto) => {
      const el = document.getElementById(id);
      if (el) el.textContent = texto;
    };
    const preenchida = document.getElementById(ID_OVERLAY_BARRA);

    if (total === 0) {
      // antes de o modal revelar os inscritos não existe "Evento 0 de 0"
      set(ID_OVERLAY_EVENTO, 'Preparando os eventos…');
      set(ID_OVERLAY_EVENTOS, 'Buscando os eventos inscritos…');
      set(ID_OVERLAY_CERTIFICADOS, 'Certificados encontrados: 0');
      set(ID_OVERLAY_TEMPO, 'Tempo estimado: calculando…');
      if (preenchida) preenchida.style.width = '0%';
      return;
    }

    let linhaEvento;
    if (baixando) {
      linhaEvento = 'Baixando os PDFs… ' + baixados + '/' + totalArquivos;
    } else if (job.fase === 'final') {
      linhaEvento = 'Baixando os PDFs…';
    } else {
      linhaEvento = 'Evento ' + atual + ' de ' + total;
    }
    set(ID_OVERLAY_EVENTO, linhaEvento);
    set(ID_OVERLAY_EVENTOS, 'Eventos restantes: ' + restantes);
    set(ID_OVERLAY_CERTIFICADOS, baixando
      ? 'Certificados baixados: ' + baixados + ' de ' + totalArquivos
      : 'Certificados encontrados: ' + certificados);
    set(ID_OVERLAY_TEMPO, 'Tempo estimado: ' + eta);

    let fracao = 0;
    if (job.fase === 'final') {
      const base = Math.max(0, total - 1);
      const dentro = baixando && totalArquivos ? baixados / totalArquivos : 0;
      fracao = (base + dentro) / total;
    } else {
      fracao = feitos / total;
    }
    if (preenchida) preenchida.style.width = Math.round(Math.min(1, Math.max(0, fracao)) * 100) + '%';
  }

  function statusJob(texto) {
    garantirToastTexto().textContent = texto;
    atualizarOverlay(lerJob());
  }

  function esconderCancelar() {
    const botao = document.getElementById(ID_CANCELAR);
    if (botao) botao.hidden = true;
  }

  function statusDoEvento(job, sufixo) {
    const total = job.eventos.length;
    if (!total) {
      statusJob(sufixo || 'Abrindo a lista de eventos…');
      return;
    }
    const atual = Math.min(job.indice + 1, total);
    statusJob('Evento ' + atual + '/' + total + (sufixo ? ' — ' + sufixo : '…'));
  }

  function abortarJob(mensagem) {
    limparJob();
    if (ui.status) ui.status.textContent = mensagem;
    statusJob(mensagem);
    esconderCancelar();
  }

  // Abre o "Meus eventos" nesta página e devolve só os nomes dos inscritos.
  // Precisa rodar no clique do botão: depois de uma navegação completa o mesmo
  // link.click() não abre o modal. Devolve [] quando o modal não abre.
  async function capturarEventosDoModal() {
    let eventos = eventosEmModais();
    if (!eventos.length) {
      const link = acharMeusEventos() || await esperarPor(acharMeusEventos, ESPERA_LINK_MS);
      if (!link) return [];
      try { link.click(); } catch (e) { /* link sem handler */ }
      eventos = (await esperarPor(eventosNoModal, ESPERA_MODAL_MS)) || [];
      if (!eventos.length) {
        eventos = await esperarPor(() => {
          const lista = extrairEventos(document);
          return lista.length ? lista : null;
        }, INTERVALO_MS * 8) || [];
      }
    }
    return eventos.map((e) => e.nome);
  }

  function hashTodos() {
    try { return String(location.hash || '') === HASH_TODOS; } catch (e) { return false; }
  }

  function paginaDeLogin() {
    try { return /^\/evento\/login\/?$/i.test(String(location.pathname || '')); } catch (e) { return false; }
  }

  function autoNaUrl() {
    try {
      const params = new URLSearchParams(String(location.search || ''));
      if (params.get(PARAM_AUTO) === '1') return true;
      const retorno = params.get('ReturnUrl') || params.get('returnUrl') || '';
      return retorno.indexOf(PARAM_AUTO + '=1') !== -1;
    } catch (e) {
      return /[?&]sigaa-utils-baixar-todos=1(?:[&#]|$)/.test(String(location.search || ''));
    }
  }

  function autoPendente() {
    return hashTodos() || autoNaUrl();
  }

  function limparAuto() {
    try {
      const base = String(location.origin || location.href || 'https://centraldeeventos.ifc.edu.br');
      const url = new URL(String(location.pathname || '/') + String(location.search || ''), base);
      url.searchParams.delete(PARAM_AUTO);
      url.hash = '';
      history.replaceState(null, '', url.pathname + url.search);
    } catch (e) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e2) { /* sem history */ }
    }
  }

  // A Central de Eventos manda para /evento/login quando a sessão não existe.
  // A intenção do auto-download viaja no ReturnUrl; aqui só avisamos que a
  // automação espera o login (o login recarrega /participante/certificates/
  // com o parâmetro e o fluxo normal assume).
  function criarAvisoLogin() {
    if (document.getElementById(ID_AVISO_LOGIN)) return;
    const aviso = document.createElement('div');
    aviso.id = ID_AVISO_LOGIN;
    aviso.setAttribute('role', 'status');
    aviso.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;'
      + 'max-width:min(420px,90vw);padding:12px 14px;border-radius:8px;'
      + 'background:#1f4e79;color:#fff;font:13px/1.45 system-ui,-apple-system,sans-serif;'
      + 'box-shadow:0 8px 24px rgba(0,0,0,.25);';
    const titulo = document.createElement('strong');
    titulo.textContent = 'SIGAA Utils';
    const texto = document.createElement('div');
    texto.textContent = 'Faça login para continuar. A automação dos certificados vai executar sozinha depois do login.';
    aviso.appendChild(titulo);
    aviso.appendChild(texto);
    (document.body || document.documentElement).appendChild(aviso);
  }

  // Auto-início vindo do botão do painel do SIGAA: não há gesto do usuário
  // nesta página, então usa o job vazio + passoModal (que espera o AngularJS),
  // e não o iniciarJob (que exige o clique no botão).
  async function iniciarAuto() {
    if (emAndamento) return false;
    cancelado = false;
    limparAuto();
    limparJob();
    const job = novoJob();
    if (!salvarJob(job)) return false;
    statusJob('Abrindo os eventos…');
    await tocarJob();
    return true;
  }

  async function iniciarJob() {
    if (emAndamento) {
      avisar('Aguarde o download atual terminar antes de baixar todos os eventos.');
      return false;
    }
    cancelado = false;
    limparJob();
    let job = novoJob();
    if (!salvarJob(job)) {
      avisar('Não foi possível iniciar o download de todos os eventos neste navegador.');
      return false;
    }
    if (ui.status) ui.status.textContent = 'Abrindo os eventos…';
    statusJob('Abrindo os eventos…');

    // o modal só abre com o clique feito agora, dentro do gesto do usuário
    let nomes = [];
    try {
      nomes = await capturarEventosDoModal();
    } catch (e) {
      nomes = [];
    }
    if (cancelado) return false;
    if (!nomes.length) {
      abortarJob('A lista de eventos não abriu ou não tem nenhum evento inscrito. Nada foi baixado.');
      return false;
    }

    job = novoJob();
    job.eventos = nomes.map((nome) => ({ nome, certificados: [] }));
    if (!salvarJob(job)) {
      abortarJob('Não foi possível salvar o andamento do download neste navegador.');
      return false;
    }
    if (cancelado) return false;
    navegar(CAMINHO_PARTICIPANTE);
    return true;
  }

  async function tocarJob() {
    if (rodandoJob) return;
    const job = lerJob();
    if (!job) return;
    if (cancelado) return;
    rodandoJob = true;
    try {
      if (expirouJob(job)) {
        abortarJob('O download de todos os eventos passou de 2 minutos e foi cancelado.');
        return;
      }
      const acao = decidirPasso(paginaAtual(), job);
      if (cancelado) return;
      if (acao === 'ir-para-participante') {
        statusJob('Abrindo os eventos…');
        navegar(CAMINHO_PARTICIPANTE);
        return;
      }
      if (acao === 'abrir-modal') {
        await passoModal(job);
        return;
      }
      if (acao === 'abrir-certificados') {
        await passoCertificados(job);
        return;
      }
      if (acao === 'coletar') {
        await passoColetar(job);
        return;
      }
      if (acao === 'baixar') {
        await passoBaixar(job);
        return;
      }
      abortarJob('Não sei como continuar o download de todos os eventos nesta página. Nada foi baixado.');
    } catch (e) {
      abortarJob('Falha no download de todos os eventos: ' + (e && e.message ? e.message : e));
    } finally {
      rodandoJob = false;
    }
  }

  async function passoModal(job) {
    if (cancelado) return;
    let eventos = eventosEmModais();
    if (!eventos.length) {
      const link = await esperarPor(acharMeusEventos, ESPERA_LINK_MS);
      if (cancelado) return;
      if (!link) {
        abortarJob('Não encontrei o link "Meus eventos" na página. Nada foi baixado.');
        return;
      }
      statusJob('Abrindo a lista de eventos…');
      await esperarApp();
      if (cancelado) return;
      link.click();
      // o AngularJS monta os cartões depois do clique: espera de fato (lista
      // vazia é truthy e resolveria o esperarPor na primeira tentativa)
      eventos = (await esperarPor(eventosNoModal, ESPERA_MODAL_MS)) || [];
      if (cancelado) return;
      if (!eventos.length) {
        // modal sem classe reconhecível: aceita a extração da página inteira
        eventos = await esperarPor(() => {
          const lista = extrairEventos(document);
          return lista.length ? lista : null;
        }, INTERVALO_MS * 8);
        if (cancelado) return;
      }
    }
    eventos = eventos || [];
    if (!eventos.length) {
      abortarJob('A lista de eventos não abriu ou não tem nenhum evento inscrito. Nada foi baixado.');
      return;
    }
    if (!job.eventos.length) {
      job.eventos = eventos.map((e) => ({ nome: e.nome, certificados: [] }));
      job.indice = 0;
    }
    if (!salvarJob(job)) {
      abortarJob('Não foi possível salvar o andamento do download neste navegador.');
      return;
    }
    const escolhido = acharEvento(job, eventos);
    if (!escolhido || !escolhido.elemento || typeof escolhido.elemento.click !== 'function') {
      const nome = job.eventos[job.indice] ? job.eventos[job.indice].nome : '';
      abortarJob('Não encontrei o evento "' + nome + '" na lista de eventos. Nada foi baixado.');
      return;
    }
    statusDoEvento(job);
    job.fase = 'evento';
    if (!salvarJob(job)) {
      abortarJob('Não foi possível salvar o andamento do download neste navegador.');
      return;
    }
    if (cancelado) return;
    escolhido.elemento.click();
  }

  async function passoCertificados(job) {
    if (cancelado) return;
    const link = await esperarPor(acharLinkCertificados, ESPERA_LINK_MS);
    if (cancelado) return;
    if (!link) {
      abortarJob('Não encontrei o link "Certificados" na página do evento. Nada foi baixado.');
      return;
    }
    statusDoEvento(job);
    job.fase = 'certificado';
    if (!salvarJob(job)) {
      abortarJob('Não foi possível salvar o andamento do download neste navegador.');
      return;
    }
    if (cancelado) return;
    if (String(link.target || '') === '_blank') {
      const href = String((link.getAttribute && link.getAttribute('href')) || link.href || '');
      let url = null;
      try { url = new URL(href, location.href); } catch (e) { url = null; }
      if (url) {
        navegar(url.href);
        return;
      }
    }
    link.click();
  }

  async function passoColetar(job) {
    if (cancelado) return;
    // a tabela pode renderizar depois do document_idle; espera um pouco antes de
    // considerar o evento sem certificados
    let links = await esperarPor(() => {
      const achados = Array.from(document.querySelectorAll(SELETOR));
      return achados.length ? achados : null;
    }, ESPERA_TABELA_MS) || [];
    if (cancelado) return;
    // e pode renderizar antes de o AngularJS traduzir a linha: espera a
    // tradução para o nome do PDF não sair com {{'Titulo' | translate}}
    links = await esperarTraducao(links);
    if (cancelado) return;
    const certificados = coletar(links);
    registrarCertificados(job, certificados);
    if (!salvarJob(job)) {
      abortarJob('Não foi possível salvar o andamento do download neste navegador.');
      return;
    }
    if (job.fase === 'final') {
      await passoBaixar(job);
      return;
    }
    if (cancelado) return;
    statusDoEvento(job, 'abrindo…');
    navegar(CAMINHO_PARTICIPANTE);
  }

  async function passoBaixar(job) {
    if (cancelado) return;
    const grupos = gruposDoJob(job);
    if (!grupos.length) {
      abortarJob('Nenhum certificado foi encontrado nos eventos inscritos. Nada foi baixado.');
      return;
    }
    const total = grupos.reduce((soma, g) => soma + g.certificados.length, 0);
    statusJob('Baixando ' + total + ' certificados de ' + grupos.length
      + (grupos.length === 1 ? ' evento…' : ' eventos…'));
    const alvo = ui.status || garantirToastTexto();
    const inicioDownload = Date.now();
    const aoProgresso = (baixados, totalArquivos) => {
      if (cancelado || !lerJob()) return;
      atualizarOverlay(job, { baixados, totalArquivos, inicio: inicioDownload });
    };
    atualizarOverlay(job, { baixados: 0, totalArquivos: total, inicio: inicioDownload });
    const resultado = await baixarItens(
      grupos, ZIP_GERAL, botoesDaBarra(ui.todos || ui.botao), alvo, aoProgresso
    );
    if (!resultado || !resultado.ok) {
      const mensagem = (resultado && resultado.status) || 'Não foi possível concluir o download de todos os eventos.';
      limparJob();
      removerOverlay();
      statusJob(mensagem);
      esconderCancelar();
      return;
    }
    if (cancelado) return;
    const mensagem = resultado.status || 'Download de todos os eventos concluído.';
    try {
      sessionStorage.setItem(CHAVE_RESULTADO, JSON.stringify({ mensagem, timestamp: Date.now() }));
    } catch (e) { /* sem sessionStorage */ }
    limparJob();
    removerOverlay();
    statusJob(mensagem);
    esconderCancelar();
    // deixa o download do blob começar/estabilizar antes de trocar de página
    await new Promise((resolve) => setTimeout(resolve, 1500));
    navegar(CAMINHO_HOME);
  }

  function atualizarInterface() {
    if (!ui.adicionar || !ui.geral || !ui.limpar || !ui.lista) return;
    const eventos = lerEventos();
    const total = totalDeCertificados(eventos);
    const slug = slugDoTitulo(document.title);
    const salvo = slug ? eventos.some((e) => e.slug === slug) : false;

    ui.adicionar.textContent = salvo ? 'Atualizar ZIP geral' : 'Adicionar ao ZIP geral';
    ui.geral.textContent = 'Baixar ZIP geral (' + eventos.length + ' eventos, ' + total + ' certificados)';
    const mostrar = eventos.length > 0;
    ui.geral.hidden = !mostrar;
    ui.geral.style.display = mostrar ? '' : 'none';
    ui.limpar.hidden = !mostrar;
    ui.limpar.style.display = mostrar ? '' : 'none';
    ui.lista.hidden = !mostrar;
    ui.lista.style.display = mostrar ? 'flex' : 'none';
    ui.lista.innerHTML = '';
    if (Array.isArray(ui.lista.children)) ui.lista.children.length = 0;
    if (!eventos.length) return;

    ui.lista.setAttribute('aria-label', 'Eventos salvos no ZIP geral');
    eventos.forEach((evento, indice) => {
      const item = document.createElement('span');
      item.style.cssText = 'display:inline-flex;align-items:center;gap:2px;font-size:12px;color:#555;';
      const rotulo = String(indice + 1).padStart(2, '0') + ' - ' + evento.nome
        + ' (' + evento.certificados.length + ')';
      const texto = document.createElement('span');
      texto.textContent = rotulo.length > 70 ? rotulo.slice(0, 69) + '…' : rotulo;
      texto.title = rotulo;
      const remover = document.createElement('button');
      remover.type = 'button';
      remover.textContent = '×';
      remover.title = 'Remover ' + evento.nome + ' do ZIP geral';
      remover.setAttribute('aria-label', remover.title);
      remover.style.cssText = 'cursor:pointer;border:none;background:transparent;'
        + 'color:#888;font-size:14px;line-height:1;padding:0 2px;';
      remover.addEventListener('click', () => removerEvento(evento.slug));
      item.appendChild(texto);
      item.appendChild(remover);
      ui.lista.appendChild(item);
    });
  }

  function criarInterface(links) {
    if (document.getElementById(ID_BARRA)) return;
    const tabela = links[0].closest ? links[0].closest('table') : null;
    if (!tabela || !tabela.parentNode) return;

    const coletados = coletar(links);
    const barra = document.createElement('div');
    barra.id = ID_BARRA;
    barra.style.cssText = 'display:flex;align-items:center;gap:10px;margin:12px 0;flex-wrap:wrap;';

    const botao = document.createElement('button');
    botao.id = ID_BOTAO;
    botao.type = 'button';
    botao.className = 'btn btn-info';
    botao.textContent = 'Baixar ' + coletados.length
      + (coletados.length === 1 ? ' certificado (ZIP)' : ' certificados (ZIP)');
    botao.style.cursor = 'pointer';

    const todos = document.createElement('button');
    todos.id = ID_TODOS;
    todos.type = 'button';
    todos.className = 'btn btn-primary';
    todos.textContent = 'Baixar todos os eventos (ZIP)';
    todos.title = 'Percorre a lista "Meus eventos", entra em cada evento inscrito e baixa um ZIP com uma pasta por evento';
    todos.style.cursor = 'pointer';

    const adicionar = document.createElement('button');
    adicionar.id = ID_ADICIONAR;
    adicionar.type = 'button';
    adicionar.className = 'btn btn-default';
    adicionar.textContent = 'Adicionar ao ZIP geral';
    adicionar.style.cursor = 'pointer';

    const geral = document.createElement('button');
    geral.id = ID_GERAL;
    geral.type = 'button';
    geral.className = 'btn btn-success';
    geral.textContent = 'Baixar ZIP geral (0 eventos, 0 certificados)';
    geral.style.cursor = 'pointer';
    geral.hidden = true;

    const limpar = document.createElement('button');
    limpar.id = ID_LIMPAR;
    limpar.type = 'button';
    limpar.className = 'btn btn-link';
    limpar.textContent = 'Limpar ZIP geral';
    limpar.style.cursor = 'pointer';
    limpar.hidden = true;

    const status = document.createElement('span');
    status.id = ID_STATUS;
    status.setAttribute('aria-live', 'polite');
    status.style.cssText = 'font-size:13px;color:#555;';

    const lista = document.createElement('div');
    lista.id = ID_LISTA;
    lista.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;width:100%;';
    lista.hidden = true;

    barra.appendChild(botao);
    barra.appendChild(todos);
    barra.appendChild(adicionar);
    barra.appendChild(geral);
    barra.appendChild(limpar);
    barra.appendChild(status);
    barra.appendChild(lista);
    tabela.parentNode.insertBefore(barra, tabela);

    ui.botao = botao;
    ui.todos = todos;
    ui.adicionar = adicionar;
    ui.geral = geral;
    ui.limpar = limpar;
    ui.lista = lista;
    ui.status = status;

    botao.addEventListener('click', () => baixarCertificados(botao, status));
    todos.addEventListener('click', () => {
      iniciarJob().catch((e) => {
        abortarJob('Falha no download de todos os eventos: ' + (e && e.message ? e.message : e));
      });
    });
    adicionar.addEventListener('click', () => adicionarEventoAtual());
    geral.addEventListener('click', () => baixarZipGeral(geral, status));
    limpar.addEventListener('click', () => limparEventos());

    atualizarInterface();
  }

  function mostrarResultadoHome() {
    let resultado = null;
    try { resultado = JSON.parse(sessionStorage.getItem(CHAVE_RESULTADO) || 'null'); } catch (e) { resultado = null; }
    const agora = Date.now();
    const valido = resultado && typeof resultado.mensagem === 'string' && resultado.mensagem
      && typeof resultado.timestamp === 'number'
      && resultado.timestamp <= agora
      && agora - resultado.timestamp < JOB_MAX_MS;
    try { sessionStorage.removeItem(CHAVE_RESULTADO); } catch (e) { /* sem sessionStorage */ }
    if (!valido) return;
    statusJob(resultado.mensagem);
    esconderCancelar();
  }

  function init() {
    if (paginaDeLogin()) {
      if (autoNaUrl()) criarAvisoLogin();
      return;
    }
    let caminho = '';
    try { caminho = String(location.pathname || ''); } catch (e) { caminho = ''; }
    const links = Array.from(document.querySelectorAll(SELETOR));
    if (links.length) criarInterface(links);
    if (autoPendente()) {
      iniciarAuto();
      return;
    }
    if (!lerJob()) {
      if (/^\/participante\/home\/?$/.test(caminho)) mostrarResultadoHome();
      return;
    }
    tocarJob().catch((e) => {
      abortarJob('Falha no download de todos os eventos: ' + (e && e.message ? e.message : e));
    });
  }

  // ponytail: export só para o check Node (tests/eventos-certificados-check.js); browser ignora
  if (typeof process === 'undefined') {
    // no browser não expõe nada
  } else {
    window.SIGAAUtilsEventosCertificados = {
      SELETOR, CHAVE, VERSAO, CHAVE_JOB, VERSAO_JOB, FASES, JOB_MAX_MS, ZIP_GERAL, PASTA_MAX,
      CAMINHO_PARTICIPANTE, CAMINHO_HOME, HASH_TODOS, PARAM_AUTO, CHAVE_RESULTADO,
      ID_TODOS, ID_TOAST, ID_OVERLAY, ID_OVERLAY_EVENTO, ID_OVERLAY_EVENTOS,
      ID_OVERLAY_CERTIFICADOS, ID_OVERLAY_TEMPO, ID_OVERLAY_BARRA,
      ID_OVERLAY_LISTA_TITULO, ID_OVERLAY_LISTA, ID_OVERLAY_MARCA, ID_AVISO_LOGIN,
      sanitizar, nomeDoCertificado, slugDoTitulo, nomeDoEvento, nomeZip,
      urlPdf, coletar, normalizarCertificados, lerEventos, salvarEventos,
      rotuloDoPlaceholder, textoTraduzido, linhaTraduzida, esperarTraducao,
      pastasDosEventos, itensDosEventos,
      novoJob, normalizarJob, lerJob, salvarJob, limparJob, expirouJob,
      hashTodos, paginaDeLogin, autoNaUrl, autoPendente, limparAuto, criarAvisoLogin, iniciarAuto, mostrarResultadoHome,
      garantirOverlay, removerOverlay, atualizarOverlay,
      extrairEventos, eventosEmModais, cartoesDeEvento,
      registrarCertificados, gruposDoJob, decidirPasso, paginaAtual,
      iniciarJob, capturarEventosDoModal, tocarJob,
      adicionarEventoAtual, removerEvento, limparEventos, atualizarInterface,
      baixarItens, baixarCertificados, baixarZipGeral,
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
