/* =========================================================
   Menu do SIGAA: original, lateral ou no topo.
   Move os botões do #cabecalho (Módulos, Menu Discente, Abrir
   Chamado, Alterar senha, tempo de sessão e SAIR) para uma
   barra própria, esconde o cabeçalho e replica o menu do
   portal (Ensino, Pesquisa, ...) em pastas (<details>).
     lateral  #sigaa-painel-home, fixa à esquerda, com largura
              ajustável (200–340px). Só na home do discente.
     topo     #sigaa-topbar, fixa no topo, com as pastas em
              menus suspensos. Em toda página com #cabecalho e
              usuário logado; fora da home não há menu do
              portal, então os botões ficam direto na barra.
   Escolha em sigaa_utils_menu ('padrao' | 'lateral' | 'topo'),
   feita no painel (core/settings-ui.js), que avisa pelo evento
   sigaa-utils-menu. Fora da Turma Virtual, que tem menu
   próprio. Módulo independente: não usa SIGAAUtils e devolve
   os nós ao lugar quando desativado.
   As barras ficam fora do body e usam as variáveis --su-* do
   core/tema.css, que já respondem ao modo escuro.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const LS_MENU = 'sigaa_utils_menu';
  const LS_ANTIGA = 'sigaa_utils_painel_home'; // versões até 1.7.1: só o painel lateral
  const LS_W = 'sigaa_utils_painel_home_w';
  const EVENTO = 'sigaa-utils-menu';
  const ROOT_CLASS = 'sigaa-painel-home';
  const TOPO_CLASS = 'sigaa-menu-topo';
  const SIDEBAR_ID = 'sigaa-painel-home';
  const TOPO_ID = 'sigaa-topbar';
  const HOME_URL = '/sigaa/portais/discente/discente.jsf';
  const CSS_ID = 'sigaa-painel-home-css';
  const MENU_ID = 'menu_form_menu_discente_j_id_jsp_1861693203_99_menu';
  const MIN_W = 200;
  const MAX_W = 340;
  const DEFAULT_W = 250;
  const MENU_TEXT = [
    '.ThemeOfficeMainFolderText', '.ThemeOfficeMainItemText',
    '.ThemeOfficeMenuFolderText', '.ThemeOfficeMenuItemText',
  ];
  const MENU_ICON = [
    '.ThemeOfficeMainFolderLeft', '.ThemeOfficeMainItemLeft',
    '.ThemeOfficeMenuFolderLeft', '.ThemeOfficeMenuItemLeft',
  ];

  let moves = [];
  let resizerAtual = null;
  let arrastando = false;
  let startX = 0;
  let startW = 0;

  function isTurmaVirtual() {
    return !!(
      document.getElementById('baseLayout') &&
      document.getElementById('barraEsquerda') &&
      document.getElementById('conteudo') &&
      document.getElementById('formMenu')
    );
  }

  function isHome() {
    return /\/portais\/discente\/discente\.jsf$/.test(location.pathname) && !isTurmaVirtual();
  }

  function getMenu() {
    const v = localStorage.getItem(LS_MENU);
    if (v === 'padrao' || v === 'lateral' || v === 'topo') return v;
    return localStorage.getItem(LS_ANTIGA) === 'true' ? 'lateral' : 'padrao';
  }

  function limparTexto(el) {
    return (el && el.textContent ? el.textContent : '').replace(/\s+/g, ' ').trim();
  }

  function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto != null) el.textContent = texto;
    return el;
  }

  function primeiro(el, seletores) {
    for (let i = 0; i < seletores.length; i++) {
      const achado = el.querySelector(seletores[i]);
      if (achado) return achado;
    }
    return null;
  }

  function htmlCelula(el, seletores) {
    const celula = primeiro(el, seletores);
    return celula ? celula.innerHTML : '';
  }

  function submenuId(el) {
    const attr = el && el.getAttribute ? (el.getAttribute('onmouseover') || '') : '';
    const m = /'(cmSubMenuID\d+)'/.exec(attr);
    return m ? m[1] : null;
  }

  // O menu original continua na página (oculto); o clique aqui dispara os
  // mesmos eventos inline (cmItemMouseOver/Down/Up) no item original, para
  // a ação JSF funcionar sem reimplementar o jsfcljs.
  function acionarOriginal(el) {
    if (!el || typeof el.dispatchEvent !== 'function') return;
    for (const tipo of ['mouseover', 'mousedown', 'mouseup']) {
      let ev = null;
      if (typeof MouseEvent === 'function') {
        ev = new MouseEvent(tipo, { bubbles: true });
      } else if (typeof document.createEvent === 'function') {
        ev = document.createEvent('MouseEvents');
        if (ev && ev.initEvent) ev.initEvent(tipo, true, true);
      }
      if (ev) el.dispatchEvent(ev);
    }
  }

  function pastaMenu(titulo, icone, corpo, nivel) {
    const pasta = criar('details', 'sigaa-painel-folder' + (nivel ? ' sigaa-painel-folder--nested' : ''));
    const resumo = criar('summary', 'sigaa-painel-folder-summary');
    const icon = criar('span', 'sigaa-painel-menu-icon');
    icon.innerHTML = icone || '';
    resumo.appendChild(icon);
    const texto = criar('span', 'sigaa-painel-folder-text');
    texto.innerHTML = titulo || '';
    resumo.appendChild(texto);
    pasta.appendChild(resumo);
    pasta.appendChild(corpo);
    return pasta;
  }

  function itemMenu(el, nivel) {
    const subId = submenuId(el);
    const sub = subId ? document.getElementById(subId) : null;
    const titulo = htmlCelula(el, MENU_TEXT);
    const icone = htmlCelula(el, MENU_ICON);

    if (sub) {
      const rows = sub.querySelectorAll('tr');
      const corpo = criar('div', 'sigaa-painel-folder-body');
      let tem = false;
      Array.from(rows).forEach((row) => {
        const filho = itemMenu(row, nivel + 1);
        if (filho) {
          corpo.appendChild(filho);
          tem = true;
        }
      });
      return tem ? pastaMenu(titulo, icone, corpo, nivel) : null;
    }

    if (!titulo.trim()) return null;
    const botao = criar('button', 'sigaa-painel-menu-link');
    botao.type = 'button';
    const icon = criar('span', 'sigaa-painel-menu-icon');
    icon.innerHTML = icone || '';
    botao.appendChild(icon);
    const texto = criar('span', 'sigaa-painel-menu-link-text');
    texto.innerHTML = titulo;
    botao.appendChild(texto);
    botao.addEventListener('click', () => acionarOriginal(el));
    return botao;
  }

  function montarMenu() {
    const container = document.getElementById(MENU_ID);
    if (!container) return null;
    const celulas = container.querySelectorAll('.ThemeOfficeMainItem');
    if (!celulas.length) return null;

    const secao = criar('div', 'sigaa-painel-section');
    secao.appendChild(criar('div', 'sigaa-painel-label', 'Menu do portal'));
    const menu = criar('div', 'sigaa-painel-menu');
    let tem = false;
    Array.from(celulas).forEach((celula) => {
      const item = itemMenu(celula, 0);
      if (item) {
        menu.appendChild(item);
        tem = true;
      }
    });
    if (!tem) return null;
    secao.appendChild(menu);
    return secao;
  }

  // Guarda o pai/próximo irmão para devolver os nós ao desativar.
  function mover(no, destino) {
    if (!no || !destino) return;
    moves.push({ no, pai: no.parentNode, proximo: no.nextSibling });
    destino.appendChild(no);
  }

  function restaurar() {
    for (let i = moves.length - 1; i >= 0; i--) {
      const m = moves[i];
      if (!m.pai) continue;
      if (m.proximo && m.proximo.parentNode === m.pai) {
        m.pai.insertBefore(m.no, m.proximo);
      } else {
        m.pai.appendChild(m.no);
      }
    }
    moves = [];
  }

  /* ---------- largura ajustável ---------- */

  function lerLargura() {
    const raw = localStorage.getItem(LS_W);
    if (raw === null || raw === '') return DEFAULT_W;
    const n = Number(raw);
    if (!Number.isFinite(n)) return DEFAULT_W;
    return Math.max(MIN_W, Math.min(MAX_W, n));
  }

  function larguraAtual() {
    const v = parseInt(document.documentElement.style.getPropertyValue('--sigaa-painel-w'), 10);
    return Number.isFinite(v) ? v : DEFAULT_W;
  }

  function aplicarLargura(w) {
    const largura = Math.round(Math.max(MIN_W, Math.min(MAX_W, w)));
    document.documentElement.style.setProperty('--sigaa-painel-w', largura + 'px');
    if (resizerAtual) resizerAtual.setAttribute('aria-valuenow', String(largura));
    return largura;
  }

  function iniciarResize(e) {
    if (e && e.button != null && e.button !== 0) return;
    arrastando = true;
    startX = e ? e.clientX : 0;
    startW = larguraAtual();
    document.documentElement.classList.add('sigaa-painel-resizing');
    if (e && e.preventDefault) e.preventDefault();
  }

  function moverResize(e) {
    if (!arrastando || !e) return;
    aplicarLargura(startW + (e.clientX - startX));
    if (e.preventDefault) e.preventDefault();
  }

  function fimResize() {
    if (!arrastando) return;
    arrastando = false;
    document.documentElement.classList.remove('sigaa-painel-resizing');
    try { localStorage.setItem(LS_W, String(larguraAtual())); } catch (err) { /* ignore */ }
  }

  function soltarResize() {
    document.removeEventListener('pointermove', moverResize);
    document.removeEventListener('pointerup', fimResize);
    document.removeEventListener('pointercancel', fimResize);
    document.documentElement.classList.remove('sigaa-painel-resizing');
    resizerAtual = null;
    arrastando = false;
  }

  function ligarResize(resizer) {
    resizerAtual = resizer;
    resizer.setAttribute('role', 'separator');
    resizer.setAttribute('aria-orientation', 'vertical');
    resizer.setAttribute('aria-label', 'Ajustar largura do painel');
    resizer.setAttribute('aria-valuemin', String(MIN_W));
    resizer.setAttribute('aria-valuemax', String(MAX_W));
    resizer.setAttribute('tabindex', '0');
    aplicarLargura(larguraAtual());
    resizer.addEventListener('pointerdown', iniciarResize);
    resizer.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const passo = e.key === 'ArrowRight' ? 10 : -10;
      const largura = aplicarLargura(larguraAtual() + passo);
      try { localStorage.setItem(LS_W, String(largura)); } catch (err) { /* ignore */ }
    });
    document.addEventListener('pointermove', moverResize);
    document.addEventListener('pointerup', fimResize);
    document.addEventListener('pointercancel', fimResize);
  }

  /* ---------- CSS ---------- */

  function css() {
    return `
      html.${ROOT_CLASS} #cabecalho,
      html.${ROOT_CLASS} #menu-dropdown { display: none !important; }
      html.${ROOT_CLASS} body {
        padding-left: var(--sigaa-painel-w, 250px) !important;
        box-sizing: border-box;
      }

      #${SIDEBAR_ID} {
        position: fixed;
        top: 0;
        left: 0;
        width: var(--sigaa-painel-w, 250px);
        min-width: ${MIN_W}px;
        max-width: ${MAX_W}px;
        height: 100vh;
        z-index: 9000;
        display: flex;
        flex-direction: column;
        padding-top: 48px;
        box-sizing: border-box;
        background: var(--su-fundo);
        border-right: 1px solid var(--su-borda);
        box-shadow: 8px 0 24px rgba(0, 0, 0, .12);
        color: var(--su-texto);
        font-family: var(--su-fonte);
      }
      #${SIDEBAR_ID}::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 48px;
        background: var(--su-topo);
      }
      #${SIDEBAR_ID} .sigaa-painel-user {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin: 0 0 14px;
        padding: 8px 14px;
        background: var(--su-sup2);
        border: 0;
        border-bottom: 1px solid var(--su-borda);
        border-radius: 0;
      }
      #${SIDEBAR_ID} .sigaa-painel-user-name {
        font-size: 12px;
        color: var(--su-texto);
        overflow-wrap: anywhere;
      }
      #${SIDEBAR_ID} .sigaa-painel-user-meta {
        font-size: 11.5px;
        color: var(--su-suave);
        line-height: 1.3;
      }
      #${SIDEBAR_ID} .sigaa-painel-nav {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: 0 14px 12px;
        scrollbar-width: thin;
        scrollbar-color: var(--su-borda) transparent;
      }
      #${SIDEBAR_ID} .sigaa-painel-section { margin-bottom: 16px; }
      #${SIDEBAR_ID} .sigaa-painel-label {
        margin-bottom: 6px;
        font-size: 11px;
        font-weight: 700;
        color: var(--su-link);
        text-transform: uppercase;
        letter-spacing: .7px;
      }
      #${SIDEBAR_ID} .sigaa-painel-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      #${SIDEBAR_ID} .sigaa-painel-actions li {
        width: auto !important;
        margin: 0;
        padding: 0;
        float: none !important;
      }
      #${SIDEBAR_ID} .sigaa-painel-actions a {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 34px;
        padding: 6px 7px;
        box-sizing: border-box;
        background: var(--su-sup);
        border: 1px solid var(--su-borda);
        border-radius: 7px;
        color: var(--su-suave);
        font-size: 11px;
        font-weight: 700;
        line-height: 1.2;
        text-align: center;
        text-decoration: none;
      }
      #${SIDEBAR_ID} .sigaa-painel-actions a:hover {
        background: var(--su-realce);
        border-color: var(--su-acento);
        color: var(--su-link);
      }
      #${SIDEBAR_ID} .sigaa-painel-menu {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder {
        background: var(--su-sup);
        border: 1px solid var(--su-borda);
        border-radius: 7px;
        overflow: hidden;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder-summary {
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 7px 8px;
        color: var(--su-texto);
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.25;
        cursor: pointer;
        list-style: none;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder-summary::-webkit-details-marker { display: none; }
      #${SIDEBAR_ID} .sigaa-painel-folder-summary::after {
        content: '›';
        margin-left: auto;
        color: var(--su-link);
        font-size: 15px;
        line-height: 1;
        transition: transform .15s ease;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder[open] > .sigaa-painel-folder-summary::after {
        transform: rotate(90deg);
      }
      #${SIDEBAR_ID} .sigaa-painel-menu-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        flex: 0 0 16px;
      }
      #${SIDEBAR_ID} .sigaa-painel-menu-icon img {
        width: 16px;
        height: 16px;
        object-fit: contain;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder-text { white-space: normal; }
      #${SIDEBAR_ID} .sigaa-painel-folder-body {
        display: flex;
        flex-direction: column;
        gap: 1px;
        padding: 0 4px 5px 8px;
        background: var(--su-fundo);
        border-top: 1px solid var(--su-borda);
      }
      #${SIDEBAR_ID} .sigaa-painel-menu-link {
        display: flex;
        align-items: center;
        gap: 6px;
        width: 100%;
        padding: 5px 6px;
        border: 0;
        border-radius: 5px;
        background: none;
        color: var(--su-texto);
        font-size: 11px;
        line-height: 1.25;
        text-align: left;
        cursor: pointer;
      }
      #${SIDEBAR_ID} .sigaa-painel-menu-link:hover {
        background: var(--su-realce);
        color: var(--su-link);
      }
      #${SIDEBAR_ID} .sigaa-painel-menu-link-text { white-space: normal; }
      #${SIDEBAR_ID} .sigaa-painel-folder--nested {
        background: transparent;
        border: 0;
        border-radius: 0;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder--nested > .sigaa-painel-folder-summary {
        padding: 5px 6px;
        font-size: 11px;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder--nested > .sigaa-painel-folder-body {
        padding-left: 10px;
        border-top: 0;
      }
      #${SIDEBAR_ID} .sigaa-painel-footer {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px 14px 14px;
        background: var(--su-fundo);
        border-top: 1px solid var(--su-borda);
      }
      #${SIDEBAR_ID} .sigaa-painel-footer .sair-sistema a {
        display: block;
        padding: 8px;
        border-radius: 7px;
        background: var(--su-acento);
        color: var(--su-no-acento);
        font-size: 11px;
        font-weight: 800;
        letter-spacing: .6px;
        text-align: center;
        text-decoration: none;
      }
      #${SIDEBAR_ID} .sigaa-painel-footer .sair-sistema a:hover { filter: brightness(1.12); }

      #${SIDEBAR_ID} .sigaa-painel-resizer {
        position: absolute;
        top: 0;
        right: -3px;
        bottom: 0;
        width: 6px;
        z-index: 2;
        cursor: col-resize;
        background: transparent;
      }
      #${SIDEBAR_ID} .sigaa-painel-resizer::after {
        content: '';
        position: absolute;
        top: 50%;
        left: 2px;
        width: 2px;
        height: 44px;
        margin-top: -22px;
        border-radius: 2px;
        background: var(--su-borda);
      }
      #${SIDEBAR_ID} .sigaa-painel-resizer:hover::after,
      #${SIDEBAR_ID} .sigaa-painel-resizer:focus-visible::after { background: var(--su-acento); }
      #${SIDEBAR_ID} .sigaa-painel-resizer:focus-visible {
        outline: 2px solid var(--su-acento);
        outline-offset: -2px;
      }
      html.sigaa-painel-resizing body { user-select: none; }

      /* ---------- barra no topo ---------- */
      html.${TOPO_CLASS} #cabecalho,
      html.${TOPO_CLASS} #menu-dropdown { display: none !important; }
      html.${TOPO_CLASS} body { padding-top: var(--sigaa-topo-h, 52px) !important; }
      html.${TOPO_CLASS} { scroll-padding-top: calc(var(--sigaa-topo-h, 52px) + 8px); }

      #${TOPO_ID}, #${TOPO_ID} * { box-sizing: border-box; }
      #${TOPO_ID} {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        z-index: 9000;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 10px;
        min-height: 52px;
        padding: 6px 14px 6px 56px;
        background: var(--su-topo);
        box-shadow: 0 2px 12px rgba(10, 20, 40, .22);
        color: #fff;
        font: 500 13px/1.3 var(--su-fonte);
        text-align: left;
      }
      #${TOPO_ID} a, #${TOPO_ID} summary, #${TOPO_ID} button { font: inherit; text-decoration: none; cursor: pointer; }
      #${TOPO_ID} .sigaa-topo-marca {
        padding: 7px 6px;
        border-radius: 7px;
        color: #fff;
        font-size: 15px;
        font-weight: 700;
      }
      #${TOPO_ID} .sigaa-topo-nav {
        display: flex;
        flex: 1 1 auto;
        flex-wrap: wrap;
        gap: 2px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      #${TOPO_ID} .sigaa-topo-fim { display: flex; align-items: center; gap: 6px; margin-left: auto; }
      #${TOPO_ID} ul.sigaa-topo-nav li { width: auto !important; margin: 0; padding: 0; float: none; }

      /* itens de primeiro nível */
      #${TOPO_ID} .sigaa-topo-nav > .sigaa-painel-folder > summary,
      #${TOPO_ID} .sigaa-topo-nav > .sigaa-painel-menu-link,
      #${TOPO_ID} ul.sigaa-topo-nav a,
      #${TOPO_ID} .sigaa-topo-usuario > summary,
      #${TOPO_ID} .sair-sistema a {
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 8px 10px;
        background: transparent;
        border: 0;
        border-radius: 7px;
        color: #fff;
        list-style: none;
        white-space: nowrap;
      }
      #${TOPO_ID} summary::-webkit-details-marker { display: none; }
      #${TOPO_ID} .sigaa-topo-nav > .sigaa-painel-folder > summary:hover,
      #${TOPO_ID} .sigaa-topo-nav > .sigaa-painel-menu-link:hover,
      #${TOPO_ID} ul.sigaa-topo-nav a:hover,
      #${TOPO_ID} .sigaa-topo-marca:hover,
      #${TOPO_ID} .sigaa-topo-usuario > summary:hover,
      #${TOPO_ID} .sair-sistema a:hover,
      #${TOPO_ID} .sigaa-topo-nav > details[open] > summary,
      #${TOPO_ID} .sigaa-topo-usuario[open] > summary { background: rgba(255, 255, 255, .16); }
      #${TOPO_ID} :is(a, summary, button):focus-visible { outline: 2px solid #fff; outline-offset: -2px; }

      #${TOPO_ID} summary::after {
        content: '';
        width: 6px;
        height: 6px;
        margin: -3px 2px 0 auto;
        border: solid currentColor;
        border-width: 0 1.6px 1.6px 0;
        opacity: .75;
        transform: rotate(45deg);
        transition: transform .15s ease;
      }
      #${TOPO_ID} details[open] > summary::after { transform: translateY(3px) rotate(225deg); }

      /* menus suspensos */
      #${TOPO_ID} details { position: relative; }
      #${TOPO_ID} .sigaa-topo-nav > details > .sigaa-painel-folder-body,
      #${TOPO_ID} .sigaa-topo-suspenso {
        position: absolute;
        top: calc(100% + 6px);
        left: 0;
        display: flex;
        flex-direction: column;
        gap: 1px;
        width: max-content;
        min-width: 220px;
        max-width: min(360px, calc(100vw - 24px));
        max-height: calc(100vh - 90px);
        overflow-y: auto;
        padding: 6px;
        background: var(--su-fundo);
        border: 1px solid var(--su-borda);
        border-radius: 10px;
        box-shadow: 0 12px 34px rgba(10, 20, 40, .28);
        color: var(--su-texto);
      }
      #${TOPO_ID} .sigaa-topo-suspenso { right: 0; left: auto; }
      #${TOPO_ID} .sigaa-painel-folder-body .sigaa-painel-menu-link,
      #${TOPO_ID} .sigaa-painel-folder--nested > summary,
      #${TOPO_ID} .sigaa-topo-suspenso li a {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        padding: 7px 9px;
        background: none;
        border: 0;
        border-radius: 6px;
        color: var(--su-texto);
        list-style: none;
        text-align: left;
      }
      #${TOPO_ID} .sigaa-painel-folder-body .sigaa-painel-menu-link:hover,
      #${TOPO_ID} .sigaa-painel-folder--nested > summary:hover,
      #${TOPO_ID} .sigaa-topo-suspenso li a:hover { background: var(--su-realce); color: var(--su-link); }
      #${TOPO_ID} .sigaa-painel-folder--nested > .sigaa-painel-folder-body {
        margin: 2px 0 4px 16px;
        padding-left: 6px;
        border-left: 2px solid var(--su-borda);
      }
      #${TOPO_ID} .sigaa-painel-menu-icon { display: inline-flex; flex: 0 0 16px; }
      #${TOPO_ID} .sigaa-painel-menu-icon:empty { display: none; }
      #${TOPO_ID} .sigaa-painel-menu-icon img { width: 16px; height: 16px; object-fit: contain; }

      /* usuário, sessão e sair */
      #${TOPO_ID} .sigaa-topo-nome { max-width: 150px; overflow: hidden; text-overflow: ellipsis; }
      #${TOPO_ID} .sigaa-topo-dados {
        padding: 6px 9px 10px;
        margin-bottom: 4px;
        border-bottom: 1px solid var(--su-borda);
      }
      #${TOPO_ID} .sigaa-topo-dados strong { display: block; font-weight: 700; }
      #${TOPO_ID} .sigaa-topo-dados span { display: block; color: var(--su-suave); font-size: 12px; }
      #${TOPO_ID} .sigaa-topo-suspenso ul { margin: 0; padding: 0; list-style: none; }
      #${TOPO_ID} .sigaa-topo-suspenso li { width: auto !important; margin: 0; float: none; }
      #${TOPO_ID} #tempoSessao {
        position: static;
        width: auto;
        height: auto;
        padding: 0 4px;
        color: rgba(255, 255, 255, .88);
        font-size: 12px;
        white-space: nowrap;
      }
      #${TOPO_ID} .sair-sistema a { border: 1px solid rgba(255, 255, 255, .4); font-weight: 600; }
      @media print {
        #${TOPO_ID}, #${SIDEBAR_ID} { display: none !important; }
        html.${TOPO_CLASS} body, html.${ROOT_CLASS} body { padding: 0 !important; }
      }
    `;
  }

  function injetarCss() {
    if (document.getElementById(CSS_ID)) return;
    const style = document.createElement('style');
    style.id = CSS_ID;
    style.textContent = css();
    document.head.appendChild(style);
  }

  function montar() {
    const aside = criar('aside');
    aside.id = SIDEBAR_ID;

    const infoUsuario = document.getElementById('info-usuario');
    const nome = limparTexto(infoUsuario && infoUsuario.querySelector('.usuario'));
    const unidade = limparTexto(infoUsuario && infoUsuario.querySelector('.unidade'));
    const periodo = limparTexto(infoUsuario && infoUsuario.querySelector('.periodo-atual'));
    if (nome || unidade || periodo) {
      const user = criar('div', 'sigaa-painel-user');
      if (nome) user.appendChild(criar('strong', 'sigaa-painel-user-name', nome));
      if (unidade) user.appendChild(criar('span', 'sigaa-painel-user-meta', unidade));
      if (periodo) user.appendChild(criar('span', 'sigaa-painel-user-meta', periodo));
      aside.appendChild(user);
    }

    const nav = criar('nav', 'sigaa-painel-nav');

    const menuUsuario = document.getElementById('menu-usuario');
    const itens = menuUsuario ? Array.from(menuUsuario.querySelectorAll('li')) : [];
    if (itens.length) {
      const secao = criar('div', 'sigaa-painel-section');
      secao.appendChild(criar('div', 'sigaa-painel-label', 'Acesso rápido'));
      const lista = criar('ul', 'sigaa-painel-actions');
      itens.forEach((li) => mover(li, lista));
      secao.appendChild(lista);
      nav.appendChild(secao);
    }

    const menu = montarMenu();
    if (menu) nav.appendChild(menu);

    aside.appendChild(nav);

    const infoSistema = document.getElementById('info-sistema');
    const sair = infoSistema ? infoSistema.querySelector('.sair-sistema') : null;
    if (sair) {
      const footer = criar('div', 'sigaa-painel-footer');
      mover(sair, footer);
      aside.appendChild(footer);
    }

    aside.appendChild(criar('div', 'sigaa-painel-resizer'));
    return aside;
  }

  /* ---------- barra no topo ---------- */

  function ligado() {
    return !!document.getElementById('cabecalho') && !!document.getElementById('menu-usuario') && !isTurmaVirtual();
  }

  function nomeCurto(nome) {
    const partes = nome.toLowerCase().split(' ').filter(Boolean);
    const curto = partes.length > 1 ? [partes[0], partes[partes.length - 1]] : partes;
    return curto.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  }

  function montarTopo() {
    const barra = criar('header');
    barra.id = TOPO_ID;
    const marca = criar('a', 'sigaa-topo-marca', 'SIGAA');
    marca.href = HOME_URL;
    marca.title = 'Página inicial';
    barra.appendChild(marca);

    const itens = Array.from(document.querySelectorAll('#menu-usuario li'));
    const secaoMenu = montarMenu();
    const fim = criar('div', 'sigaa-topo-fim');

    // Com menu do portal, os botões vão para o menu do usuário; sem ele,
    // ocupam a barra.
    let listaUsuario = null;
    if (secaoMenu) {
      const nav = secaoMenu.querySelector('.sigaa-painel-menu');
      const alvo = criar('nav', 'sigaa-topo-nav');
      Array.from(nav.children).forEach((item) => alvo.appendChild(item));
      barra.appendChild(alvo);
      listaUsuario = criar('ul');
      itens.forEach((li) => mover(li, listaUsuario));
    } else {
      const lista = criar('ul', 'sigaa-topo-nav');
      itens.forEach((li) => mover(li, lista));
      barra.appendChild(lista);
    }

    const sessao = document.getElementById('tempoSessao');
    if (sessao) mover(sessao, fim);

    const info = document.getElementById('info-usuario');
    const nome = limparTexto(info && info.querySelector('.usuario'));
    const dados = [info && info.querySelector('.unidade'), info && info.querySelector('.periodo-atual')]
      .map(limparTexto).filter(Boolean);
    if (nome || listaUsuario) {
      const usuario = criar('details', 'sigaa-topo-usuario');
      const resumo = criar('summary');
      resumo.appendChild(criar('span', 'sigaa-topo-nome', nome ? nomeCurto(nome) : 'Conta'));
      usuario.appendChild(resumo);
      const caixa = criar('div', 'sigaa-topo-suspenso');
      const cartao = criar('div', 'sigaa-topo-dados');
      if (nome) cartao.appendChild(criar('strong', '', nome));
      dados.forEach((d) => cartao.appendChild(criar('span', '', d)));
      caixa.appendChild(cartao);
      if (listaUsuario) caixa.appendChild(listaUsuario);
      usuario.appendChild(caixa);
      fim.appendChild(usuario);
    }

    const sair = document.querySelector('#info-sistema .sair-sistema');
    if (sair) mover(sair, fim);
    barra.appendChild(fim);
    return barra;
  }

  function fecharMenus(exceto) {
    const barra = document.getElementById(TOPO_ID);
    if (!barra) return;
    barra.querySelectorAll('details[open]').forEach((d) => {
      if (!exceto || !d.contains(exceto)) d.open = false;
    });
  }

  function aoClicar(e) {
    // Clique num item final também fecha: a ação do SIGAA pode não recarregar.
    const alvo = e.target;
    const acao = alvo && alvo.closest && alvo.closest('.sigaa-painel-menu-link, a');
    fecharMenus(acao ? null : alvo);
  }

  function aoTeclar(e) {
    if (e.key !== 'Escape') return;
    const barra = document.getElementById(TOPO_ID);
    const aberto = barra && barra.querySelector('details[open]');
    if (!aberto) return;
    fecharMenus(null);
    aberto.querySelector('summary').focus();
  }

  let medidor = null;

  function ativarTopo() {
    if (!ligado() || document.getElementById(TOPO_ID)) return;
    injetarCss();
    const root = document.documentElement;
    const barra = montarTopo();
    root.appendChild(barra);
    root.classList.add(TOPO_CLASS);
    // A barra quebra em duas linhas em janelas estreitas: o body acompanha.
    const medir = () => root.style.setProperty('--sigaa-topo-h', barra.offsetHeight + 'px');
    medir();
    if (typeof ResizeObserver === 'function') {
      medidor = new ResizeObserver(medir);
      medidor.observe(barra);
    }
    document.addEventListener('click', aoClicar);
    document.addEventListener('keydown', aoTeclar);
  }

  function ativarLateral() {
    if (!isHome() || document.getElementById(SIDEBAR_ID)) return;
    if (!document.getElementById('cabecalho')) return;
    injetarCss();
    document.documentElement.style.setProperty('--sigaa-painel-w', lerLargura() + 'px');
    const aside = montar();
    document.documentElement.appendChild(aside);
    document.documentElement.classList.add(ROOT_CLASS);
    const resizer = aside.querySelector('.sigaa-painel-resizer');
    if (resizer) ligarResize(resizer);
  }

  function desativar() {
    soltarResize();
    if (medidor) medidor.disconnect();
    medidor = null;
    document.removeEventListener('click', aoClicar);
    document.removeEventListener('keydown', aoTeclar);
    restaurar();
    [SIDEBAR_ID, TOPO_ID].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    const root = document.documentElement;
    root.classList.remove(ROOT_CLASS, TOPO_CLASS);
    root.style.removeProperty('--sigaa-painel-w');
    root.style.removeProperty('--sigaa-topo-h');
  }

  function aplicar() {
    desativar();
    const menu = getMenu();
    if (menu === 'lateral') ativarLateral();
    else if (menu === 'topo') ativarTopo();
  }

  function init() {
    aplicar();
    document.addEventListener(EVENTO, aplicar);
  }

  // ponytail: export só para o check Node; no browser não expõe nada
  if (typeof process === 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  } else {
    window.SIGAAUtilsPainelHome = { aplicar, desativar, isHome };
    init();
  }
})();
