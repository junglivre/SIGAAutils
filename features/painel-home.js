/* =========================================================
   Painel lateral da home do discente.
   Move os botões do #cabecalho (Módulos, Menu Discente, Abrir
   Chamado, Alterar senha e SAIR) para uma barra fixa à
   esquerda, esconde o cabeçalho e o menu do portal
   e replica o menu (Ensino, Pesquisa, ...) em pastas
   expansíveis. A largura é ajustável pelo puxador da borda
   direita (200–340px) e o body acompanha, mantendo o conteúdo
   centralizado. Ativado pelo checkbox "Painel lateral na
   página inicial" (core/settings-ui.js, LS
   sigaa_utils_painel_home). Só roda em
   /portais/discente/discente.jsf; a Turma Virtual é excluída
   pela guarda estrutural (#baseLayout+#barraEsquerda+#conteudo+
   #formMenu), porque o postback mantém o pathname da home.
   Módulo independente: não usa SIGAAUtils e devolve os nós ao
   lugar quando desativado.
   O painel fica fora do body (como o botão ⚙) para o filter do
   modo escuro não prendê-lo ao scroll; usa a paleta clara do
   SIGAA (#FFF, #C4D2EB, #E6ECF7, #EFEBDE, #404E82, #D99C44) e,
   no escuro, o mesmo filter invert/hue-rotate do body.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const LS_KEY = 'sigaa_utils_painel_home';
  const LS_W = 'sigaa_utils_painel_home_w';
  const EVENTO = 'sigaa-utils-painel-home';
  const ROOT_CLASS = 'sigaa-painel-home';
  const DARK_CLASS = 'sigaa-painel-dark';
  const SIDEBAR_ID = 'sigaa-painel-home';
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

  function getAtivo() {
    return localStorage.getItem(LS_KEY) === 'true';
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
        background: #FFFFFF;
        border-right: 1px solid #C4D2EB;
        box-shadow: 8px 0 24px rgba(0, 0, 0, .12);
        color: #222222;
        font-family: Arial, Helvetica, sans-serif;
      }
      #${SIDEBAR_ID}::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 48px;
        box-sizing: border-box;
        background: #404E82 url('/shared/img/images/barra_fundo.png') repeat-x top;
        border-bottom: 3px solid #D99C44;
      }
      #${SIDEBAR_ID} .sigaa-painel-user {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin: 0 0 14px;
        padding: 8px 14px;
        background: #C4D2EB;
        border: 0;
        border-bottom: 1px solid #B5C5E2;
        border-radius: 0;
      }
      #${SIDEBAR_ID} .sigaa-painel-user-name {
        font-size: 12px;
        color: #222222;
        overflow-wrap: anywhere;
      }
      #${SIDEBAR_ID} .sigaa-painel-user-meta {
        font-size: 10.5px;
        color: #444444;
        line-height: 1.3;
      }
      #${SIDEBAR_ID} .sigaa-painel-nav {
        flex: 1 1 auto;
        overflow-y: auto;
        padding: 0 14px 12px;
        scrollbar-width: thin;
        scrollbar-color: #3A4A6B transparent;
      }
      #${SIDEBAR_ID} .sigaa-painel-section { margin-bottom: 16px; }
      #${SIDEBAR_ID} .sigaa-painel-label {
        margin-bottom: 6px;
        font-size: 10px;
        font-weight: 700;
        color: #404E82;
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
        background: #E6ECF7;
        border: 1px solid #C4D2EB;
        border-radius: 7px;
        color: #444444;
        font-size: 11px;
        font-weight: 700;
        line-height: 1.2;
        text-align: center;
        text-decoration: none;
      }
      #${SIDEBAR_ID} .sigaa-painel-actions a:hover {
        background: #EFF3FA;
        border-color: #C4D2EB;
        color: #003395;
      }
      #${SIDEBAR_ID} .sigaa-painel-menu {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder {
        background: #EFEBDE;
        border: 1px solid #D8D2C0;
        border-radius: 7px;
        overflow: hidden;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder-summary {
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 7px 8px;
        color: #222222;
        font-size: 11.5px;
        font-weight: 700;
        line-height: 1.25;
        cursor: pointer;
        list-style: none;
      }
      #${SIDEBAR_ID} .sigaa-painel-folder-summary::-webkit-details-marker { display: none; }
      #${SIDEBAR_ID} .sigaa-painel-folder-summary::after {
        content: '›';
        margin-left: auto;
        color: #404E82;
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
        background: #FFFFFF;
        border-top: 1px solid #D8D2C0;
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
        color: #222222;
        font-size: 11px;
        line-height: 1.25;
        text-align: left;
        cursor: pointer;
      }
      #${SIDEBAR_ID} .sigaa-painel-menu-link:hover {
        background: #C6D3EF;
        color: #003395;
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
        background: #FFFFFF;
        border-top: 1px solid #C4D2EB;
      }
      #${SIDEBAR_ID} .sigaa-painel-footer .sair-sistema a {
        display: block;
        padding: 8px;
        border-radius: 7px;
        background: #404E82;
        color: #FEF9DC;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: .6px;
        text-align: center;
        text-decoration: none;
      }
      #${SIDEBAR_ID} .sigaa-painel-footer .sair-sistema a:hover { background: #4E5E9A; }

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
        background: #C4D2EB;
      }
      #${SIDEBAR_ID} .sigaa-painel-resizer:hover::after,
      #${SIDEBAR_ID} .sigaa-painel-resizer:focus-visible::after { background: #404E82; }
      #${SIDEBAR_ID} .sigaa-painel-resizer:focus-visible {
        outline: 2px solid #404E82;
        outline-offset: -2px;
      }
      html.${DARK_CLASS} #${SIDEBAR_ID} {
        filter: invert(1) hue-rotate(180deg);
      }
      html.${DARK_CLASS} #${SIDEBAR_ID} .sigaa-painel-nav {
        scrollbar-color: #555 #111;
      }
      html.sigaa-painel-resizing body { user-select: none; }
    `;
  }

  function injetarCss() {
    if (document.getElementById(CSS_ID)) return;
    const style = document.createElement('style');
    style.id = CSS_ID;
    style.textContent = css();
    document.head.appendChild(style);
  }

  function syncDark() {
    document.documentElement.classList.toggle(DARK_CLASS, !!document.getElementById('my-dark-mode'));
  }

  function observarDark() {
    syncDark();
    if (typeof MutationObserver !== 'function') return;
    new MutationObserver(syncDark).observe(document.documentElement, { childList: true });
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

  function ativar() {
    if (!isHome() || document.getElementById(SIDEBAR_ID)) return;
    if (!document.getElementById('cabecalho')) return;
    injetarCss();
    document.documentElement.style.setProperty('--sigaa-painel-w', lerLargura() + 'px');
    const aside = montar();
    document.documentElement.appendChild(aside);
    document.documentElement.classList.add(ROOT_CLASS);
    syncDark();
    const resizer = aside.querySelector('.sigaa-painel-resizer');
    if (resizer) ligarResize(resizer);
  }

  function desativar() {
    soltarResize();
    const aside = document.getElementById(SIDEBAR_ID);
    if (aside) {
      restaurar();
      aside.remove();
    }
    document.documentElement.classList.remove(ROOT_CLASS);
    document.documentElement.style.removeProperty('--sigaa-painel-w');
  }

  function init() {
    if (!isHome()) return;
    observarDark();
    if (getAtivo()) ativar();
    document.addEventListener(EVENTO, (e) => {
      if (e && e.detail && e.detail.ativo) ativar();
      else desativar();
    });
  }

  // ponytail: export só para o check Node; no browser não expõe nada
  if (typeof process === 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  } else {
    window.SIGAAUtilsPainelHome = { ativar, desativar, isHome };
    init();
  }
})();
