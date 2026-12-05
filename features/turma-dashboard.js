/* =========================================================
   Turma Virtual em dashboard.
   Redesenha a página da Turma Virtual (postback em
   /sigaa/portais/discente/discente.jsf, ações em
   /sigaa/ava/index.jsf): menu esquerdo de 300px com marca e
   grupos animados, centro em cards com chips de data e a
   coluna direita em uma gaveta sobreposta com accordion.
   A detecção é estrutural (#baseLayout + #barraEsquerda +
   #conteudo + #formMenu); #barraDireita e o centro são
   opcionais. O layout usa o myLayout da própria página, com
   fallback CSS. O estado do dark mode é o <style
   id="my-dark-mode"> no documentElement; a gaveta fica no body
   (para o filter inverter os painéis) e o backdrop/botão <
   ficam fora do body. Módulo independente, sem SIGAAUtils.
   Registrado no manifest.json (document_idle).
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  var ROOT_CLASS = 'sigaa-turma-dashboard';
  var STYLE_ID = 'sigaa-turma-dashboard-css';
  var BRAND_ID = 'sigaa-turma-brand';
  var DRAWER_ID = 'sigaa-turma-drawer';
  var BACKDROP_ID = 'sigaa-turma-backdrop';
  var TOGGLE_ID = 'sigaa-turma-drawer-toggle';
  var GROUP_ATTR = 'data-sigaa-turma-accent';
  var TOPIC_ATTR = 'data-sigaa-turma-topic';

  var ACCENTS = {
    itemMenuHeaderTurma: 'turma',
    itemMenuHeaderAlunos: 'alunos',
    itemMenuHeaderMateriais: 'materiais',
    itemMenuHeaderAtividades: 'atividades',
    itemMenuHeaderRelatorios: 'estatistica',
    itemMenuHeaderAjuda: 'ajuda'
  };

  var CSS = `
    /* ---------- shell ---------- */
    html.${ROOT_CLASS},
    html.${ROOT_CLASS} body {
      height: 100% !important;
      overflow: hidden !important;
    }
    html.${ROOT_CLASS} #baseLayout {
      height: 100vh !important;
      min-height: 0 !important;
    }
    html.${ROOT_CLASS} #baseLayout > .ui-layout-resizer-west,
    html.${ROOT_CLASS} #baseLayout > .ui-layout-resizer-east,
    html.${ROOT_CLASS} #baseLayout > .ui-layout-resizer-north,
    html.${ROOT_CLASS} #baseLayout > .ui-layout-resizer-south { display: none !important; }

    html.${ROOT_CLASS} #rodape,
    html.${ROOT_CLASS} #cabecalho { display: none !important; }
    /* Papel de parede/fogo não rodam na Turma Virtual (página pesada). */
    html.${ROOT_CLASS} #wallpaper-layer,
    html.${ROOT_CLASS} #fire-layer { display: none !important; }
    html.${ROOT_CLASS} #info-sistema h1,
    html.${ROOT_CLASS} #info-sistema h3,
    html.${ROOT_CLASS} #painelDadosUsuario,
    html.${ROOT_CLASS} #nomeTurma,
    html.${ROOT_CLASS} #menuTurmaVirtual,
    html.${ROOT_CLASS} #sair-sistema { display: none !important; }

    html.${ROOT_CLASS} #barraEsquerda {
      display: flex !important;
      flex-direction: column;
      top: 0 !important;
      bottom: 0 !important;
      height: auto !important;
      width: 300px !important;
      padding: 0 !important;
      background: #F4F7FB !important;
      border: 0 !important;
      border-right: 1px solid #D6E0EE !important;
      box-sizing: border-box;
      overflow: hidden !important;
    }
    html.${ROOT_CLASS} #barraEsquerda > .rich-panelbar {
      flex: 1 1 auto;
      min-height: 0;
      height: auto !important;
      overflow-y: auto !important;
      overflow-x: hidden !important;
    }
    html.${ROOT_CLASS} #conteudo {
      top: 0 !important;
      bottom: 0 !important;
      height: auto !important;
      left: 300px !important;
      right: 0 !important;
      width: auto !important;
      min-width: 0;
      padding: 18px 22px !important;
      background: #F7F9FC !important;
      border: 0 !important;
      box-sizing: border-box;
      overflow: auto !important;
    }
    html.${ROOT_CLASS} #barraDireita { display: none !important; }

    /* ---------- marca ---------- */
    #${BRAND_ID} {
      flex: 0 0 auto;
      padding: 16px 16px 15px;
      background: linear-gradient(135deg, #15428B 0%, #245CA6 100%);
      color: #fff;
      border-bottom: 1px solid #D6E0EE;
    }
    #${BRAND_ID} .sigaa-turma-brand-user {
      font-size: 11px;
      font-weight: 700;
      line-height: 1.3;
      letter-spacing: .2px;
      text-transform: uppercase;
    }
    #${BRAND_ID} .sigaa-turma-brand-meta {
      margin-top: 2px;
      font-size: 10px;
      line-height: 1.35;
      color: #D7E4F7;
    }
    #${BRAND_ID} .sigaa-turma-brand-title {
      margin-top: 9px;
      font-size: 15px;
      font-weight: 700;
      line-height: 1.3;
      letter-spacing: .1px;
    }
    #${BRAND_ID} .sigaa-turma-brand-sub {
      margin-top: 6px;
      font-size: 11px;
      line-height: 1.35;
      color: #D7E4F7;
    }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-menu-title { display: none !important; }

    /* ---------- ações do menu ---------- */
    .sigaa-turma-menu-actions {
      flex: 0 0 auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px 12px 12px;
      border-top: 1px solid #D6E0EE;
      background: #F4F7FB;
    }
    .sigaa-turma-action {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 36px;
      border-radius: 8px;
      border: 1px solid transparent;
      box-sizing: border-box;
      font-size: 12.5px;
      font-weight: 700;
      line-height: 1;
      text-decoration: none;
      cursor: pointer;
      transition: background-color .15s ease, border-color .15s ease, color .15s ease;
    }
    .sigaa-turma-action:focus-visible {
      outline: 2px solid #15428B;
      outline-offset: 2px;
    }
    .sigaa-turma-action-back {
      color: #15428B;
      background: #fff;
      border-color: #C7D4E6;
    }
    .sigaa-turma-action-back:hover { background: #EEF4FF; }
    .sigaa-turma-action-exit,
    .sigaa-turma-action-exit:visited,
    .sigaa-turma-action-exit:hover,
    .sigaa-turma-action-exit:focus {
      color: #fff !important;
    }
    .sigaa-turma-action-exit {
      background: #15428B;
      border-color: #15428B;
    }
    .sigaa-turma-action-exit:hover { background: #1E5AA8; border-color: #1E5AA8; }

    /* ---------- menu ---------- */
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar,
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-interior {
      background: transparent !important;
      height: auto !important;
    }
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-header,
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-header-act {
      position: relative;
      height: auto !important;
      min-height: 42px;
      line-height: 40px;
      padding: 0 38px 0 44px !important;
      text-indent: 0 !important;
      font-size: 12.5px !important;
      font-weight: 700 !important;
      color: #1E293B !important;
      background-color: #EAF0F9 !important;
      background-size: 18px 18px !important;
      background-position: 14px center !important;
      background-repeat: no-repeat !important;
      border: 0 !important;
      border-bottom: 1px solid #DCE5F1 !important;
      border-left: 3px solid transparent !important;
      cursor: pointer;
      box-sizing: border-box;
    }
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-header:hover,
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-header-act:hover {
      background-color: #DFE8F5 !important;
    }
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-header:focus-visible,
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-header-act:focus-visible,
    html.${ROOT_CLASS} #barraEsquerda .itemMenu:focus-visible {
      outline: 2px solid #15428B;
      outline-offset: -2px;
    }
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-header::after,
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-header-act::after {
      content: '⌄';
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 14px;
      color: #64748B;
      transition: transform .2s ease;
    }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-header::after,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-header-act::after {
      transform: translateY(-50%) rotate(180deg);
    }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group > .rich-panelbar-header { display: block !important; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group > .rich-panelbar-header-act { display: none !important; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-header { display: none !important; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-header-act { display: block !important; }

    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group > .rich-panelbar-content-exterior {
      display: block !important;
      height: auto !important;
      max-height: 0;
      overflow: hidden !important;
      visibility: hidden;
      transition: max-height .28s ease, visibility 0s linear .28s;
    }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior {
      max-height: 1600px;
      visibility: visible;
      transition: max-height .28s ease, visibility 0s;
    }
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-content-exterior .itemMenu {
      opacity: 0;
      transform: translateY(-6px);
      transition: opacity .22s ease, transform .22s ease, background-color .15s ease, color .15s ease;
    }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior .itemMenu {
      opacity: 1;
      transform: translateY(0);
    }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior td > a:nth-child(1) .itemMenu { transition-delay: .03s; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior td > a:nth-child(2) .itemMenu { transition-delay: .045s; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior td > a:nth-child(3) .itemMenu { transition-delay: .06s; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior td > a:nth-child(4) .itemMenu { transition-delay: .075s; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior td > a:nth-child(5) .itemMenu { transition-delay: .09s; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior td > a:nth-child(6) .itemMenu { transition-delay: .105s; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group.sigaa-turma-group-open > .rich-panelbar-content-exterior td > a:nth-child(7) .itemMenu { transition-delay: .12s; }
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-content { padding: 0 !important; }
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-content a { display: block; text-decoration: none; }
    html.${ROOT_CLASS} #barraEsquerda .itemMenu {
      height: auto !important;
      min-height: 34px;
      padding: 8px 12px 8px 44px !important;
      text-indent: 0 !important;
      font-size: 12.5px !important;
      line-height: 18px;
      color: #334155 !important;
      background: #F8FAFD !important;
      border-bottom: 1px solid #E6ECF5 !important;
      border-left: 3px solid transparent !important;
      box-sizing: border-box;
      cursor: pointer;
    }
    html.${ROOT_CLASS} #barraEsquerda .rich-panelbar-content a:hover .itemMenu {
      background: #EEF4FF !important;
      color: #1D4ED8 !important;
    }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-active .itemMenu {
      background: #EEF4FF !important;
      color: #1D4ED8 !important;
      font-weight: 700 !important;
    }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="turma"] > .rich-panelbar-header,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="turma"] > .rich-panelbar-header-act,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="turma"] .itemMenu { border-left-color: #2563EB !important; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="alunos"] > .rich-panelbar-header,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="alunos"] > .rich-panelbar-header-act,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="alunos"] .itemMenu { border-left-color: #0D9488 !important; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="materiais"] > .rich-panelbar-header,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="materiais"] > .rich-panelbar-header-act,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="materiais"] .itemMenu { border-left-color: #D97706 !important; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="atividades"] > .rich-panelbar-header,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="atividades"] > .rich-panelbar-header-act,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="atividades"] .itemMenu { border-left-color: #E11D48 !important; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="estatistica"] > .rich-panelbar-header,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="estatistica"] > .rich-panelbar-header-act,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="estatistica"] .itemMenu { border-left-color: #7C3AED !important; }
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="ajuda"] > .rich-panelbar-header,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="ajuda"] > .rich-panelbar-header-act,
    html.${ROOT_CLASS} #barraEsquerda .sigaa-turma-group[${GROUP_ATTR}="ajuda"] .itemMenu { border-left-color: #64748B !important; }

    /* ---------- centro ---------- */
    html.${ROOT_CLASS} #conteudo #ultimaNoticia {
      margin: 0 0 18px !important;
      padding: 16px 18px !important;
      background: #fff !important;
      border: 1px solid #DCE6F2 !important;
      border-radius: 12px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .06);
    }
    html.${ROOT_CLASS} #conteudo #ultimaNoticia h4 {
      margin: 0 0 8px !important;
      padding: 0 !important;
      font-size: 15px !important;
      line-height: 1.35;
      color: #15428B !important;
      border: 0 !important;
      background: none !important;
    }
    html.${ROOT_CLASS} #conteudo #ultimaNoticia .conteudoNoticia p {
      text-indent: 0 !important;
      margin: 0 0 8px !important;
    }
    html.${ROOT_CLASS} #conteudo #ultimaNoticia small { color: #64748B; }
    html.${ROOT_CLASS} #conteudo .topico-aula {
      margin: 0 0 10px !important;
      padding: 14px 16px !important;
      background: #fff !important;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
    }
    html.${ROOT_CLASS} #conteudo .topico-aula .titulo {
      font-size: 13px !important;
      line-height: 1.45;
      color: #1E293B !important;
      border-bottom: 0 !important;
      letter-spacing: 0 !important;
      padding: 0 !important;
      font-weight: 600 !important;
    }
    html.${ROOT_CLASS} #conteudo .topico-aula .conteudotopico {
      margin-left: 0 !important;
      color: #475569;
      font-size: 12.5px;
      line-height: 1.5;
    }
    html.${ROOT_CLASS} #conteudo .topico-aula .drag_indicator { display: none !important; }
    .sigaa-turma-data {
      display: inline-block;
      margin-left: 8px;
      padding: 2px 8px;
      border-radius: 999px;
      background: #EEF4FF;
      color: #1D4ED8;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: .2px;
      white-space: nowrap;
    }

    /* ---------- gaveta ---------- */
    #${DRAWER_ID} {
      position: fixed;
      top: 0;
      right: 0;
      z-index: 8001;
      display: none;
      flex-direction: column;
      width: 340px;
      max-width: 92vw;
      height: 100vh;
      background: #F7F9FC;
      border-left: 1px solid #D6E0EE;
      box-shadow: -12px 0 30px rgba(15, 23, 42, .18);
    }
    html.${ROOT_CLASS}.sigaa-turma-drawer-open #${DRAWER_ID} {
      display: flex;
    }
    #${DRAWER_ID} .sigaa-turma-drawer-title {
      padding: 16px 18px 12px;
      font-size: 13px;
      font-weight: 700;
      color: #15428B;
      border-bottom: 1px solid #DCE6F2;
    }
    #${DRAWER_ID} .sigaa-turma-drawer-body {
      flex: 1;
      overflow-y: auto;
      padding: 12px 14px 20px;
    }
    #${BACKDROP_ID} {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100vh;
      z-index: 8000;
      background: rgba(15, 23, 42, .45);
      opacity: 0;
      pointer-events: none;
    }
    html.${ROOT_CLASS}.sigaa-turma-drawer-open #${BACKDROP_ID} {
      opacity: 1;
      pointer-events: auto;
    }
    #${TOGGLE_ID} {
      position: fixed;
      top: 50%;
      right: 0;
      z-index: 8002;
      width: 34px;
      height: 54px;
      margin-top: -27px;
      border: 1px solid #C7D4E6;
      border-right: 0;
      border-radius: 10px 0 0 10px;
      background: #15428B;
      color: #fff;
      font-size: 20px;
      line-height: 1;
      cursor: pointer;
    }
    #${TOGGLE_ID}:hover { background: #1E5AA8; }
    html.${ROOT_CLASS}.sigaa-turma-drawer-open #${TOGGLE_ID} {
      right: 340px;
      transform: rotate(180deg);
    }

    #${DRAWER_ID} .rich-stglpanel {
      margin: 0 0 10px !important;
      background: #fff;
      border: 1px solid #DCE6F2;
      border-radius: 10px;
      overflow: hidden;
    }
    #${DRAWER_ID} .rich-stglpanel-header {
      position: relative;
      padding: 10px 34px 10px 12px !important;
      font-size: 12px !important;
      color: #15428B !important;
      background: #EAF0F9 !important;
      border: 0 !important;
      cursor: pointer;
    }
    #${DRAWER_ID} .rich-stglpanel-header:focus-visible {
      outline: 2px solid #15428B;
      outline-offset: -2px;
    }
    #${DRAWER_ID} .rich-stglpanel-header .rich-stglpanel-marker { display: none !important; }
    #${DRAWER_ID} .rich-stglpanel-header::after {
      content: '⌄';
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      font-size: 14px;
      color: #64748B;
    }
    #${DRAWER_ID} .sigaa-turma-panel-open .rich-stglpanel-header::after {
      transform: translateY(-50%) rotate(180deg);
    }
    #${DRAWER_ID} .rich-stglpanel-body {
      display: block !important;
      max-height: 0;
      overflow: hidden !important;
      visibility: hidden;
      padding: 0 12px !important;
    }
    #${DRAWER_ID} .sigaa-turma-panel-open .rich-stglpanel-body {
      max-height: 3000px;
      visibility: visible;
      padding: 12px !important;
    }

    /* ---------- temas ---------- */
    html.${ROOT_CLASS}.sigaa-turma-dark #${TOGGLE_ID} {
      background: #0F172A;
      color: #E2E8F0;
      border-color: #334155;
    }
    html.${ROOT_CLASS}.sigaa-turma-dark #${BACKDROP_ID} { background: rgba(248, 250, 252, .45); }

    @media (max-width: 1100px) {
      #${DRAWER_ID} { width: 320px; }
      html.${ROOT_CLASS}.sigaa-turma-drawer-open #${TOGGLE_ID} { right: 320px; }
    }
  `;

  function byId(id) {
    return document.getElementById(id);
  }

  function isDark() {
    return !!byId('my-dark-mode');
  }

  function injectStyle() {
    if (byId(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  /* ---------- layout ---------- */
  var layoutTries = 0;

  function applyLayout() {
    var l = window.myLayout;
    if (l && typeof l.sizePane === 'function') {
      try { l.sizePane('west', 300); } catch (e) { /* layout antigo */ }
    }
    if (l && typeof l.hide === 'function') {
      try { l.hide('east'); } catch (e) { /* layout antigo */ }
      try { l.hide('south'); } catch (e) { /* layout antigo */ }
      try { l.hide('north'); } catch (e) { /* layout antigo */ }
    }
    var base = byId('baseLayout');
    if (base) base.classList.add('sigaa-turma-base');
    if (!l && layoutTries++ < 20 && typeof window.setTimeout === 'function') {
      window.setTimeout(applyLayout, 250);
    }
  }

  /* ---------- marca ---------- */
  function normalizeCourseTitle(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  function addBrand() {
    var left = byId('barraEsquerda');
    if (!left || byId(BRAND_ID)) return;

    var nome = byId('nomeTurma');
    var course = nome ? normalizeCourseTitle(nome.textContent) : '';
    if (!course) course = 'Turma Virtual';

    var userName = '';
    var meta = '';
    var dados = byId('painelDadosUsuario');
    if (dados) {
      var userP = dados.querySelector('p');
      if (userP) userName = normalizeCourseTitle(userP.textContent);
      var dadosChildren = dados.children;
      for (var d = 0; d < dadosChildren.length; d++) {
        var child = dadosChildren[d];
        if (child.tagName === 'DIV' && child.id !== 'nomeTurma' && child.id !== 'menuTurmaVirtual') {
          meta = normalizeCourseTitle(child.textContent);
          break;
        }
      }
    }

    var author = '';
    var ultima = byId('ultimaNoticia');
    if (ultima) {
      var italics = ultima.querySelectorAll('i');
      if (italics.length) author = normalizeCourseTitle(italics[0].textContent);
    }

    var brand = document.createElement('div');
    brand.id = BRAND_ID;
    brand.className = 'sigaa-turma-brand';

    if (userName) {
      var user = document.createElement('div');
      user.className = 'sigaa-turma-brand-user';
      user.textContent = userName;
      brand.appendChild(user);
    }
    if (meta) {
      var metaEl = document.createElement('div');
      metaEl.className = 'sigaa-turma-brand-meta';
      metaEl.textContent = meta;
      brand.appendChild(metaEl);
    }

    var title = document.createElement('div');
    title.className = 'sigaa-turma-brand-title';
    title.textContent = course;
    brand.appendChild(title);

    if (author) {
      var sub = document.createElement('div');
      sub.className = 'sigaa-turma-brand-sub';
      sub.textContent = 'Última notícia por ' + author;
      brand.appendChild(sub);
    }

    var table = null;
    for (var i = 0; i < left.children.length; i++) {
      if (left.children[i].tagName === 'TABLE') { table = left.children[i]; break; }
    }
    if (table) table.classList.add('sigaa-turma-menu-title');

    left.insertBefore(brand, left.children[0] || null);
  }

  /* ---------- ações do menu ---------- */
  function addMenuActions() {
    var left = byId('barraEsquerda');
    if (!left || byId('sigaa-turma-menu-actions')) return;

    var actions = document.createElement('div');
    actions.id = 'sigaa-turma-menu-actions';
    actions.className = 'sigaa-turma-menu-actions';

    var back = document.createElement('button');
    back.type = 'button';
    back.className = 'sigaa-turma-action sigaa-turma-action-back';
    back.textContent = 'Voltar';
    back.addEventListener('click', function () {
      if (window.history && window.history.length > 1) {
        window.history.back();
      } else {
        window.location.href = '/sigaa/portais/discente/discente.jsf';
      }
    });

    var source = byId('sair-sistema');
    var link = source ? source.querySelector('a') : null;
    var exit = document.createElement('a');
    exit.className = 'sigaa-turma-action sigaa-turma-action-exit';
    exit.textContent = 'Sair';
    exit.href = link ? link.getAttribute('href') : '/sigaa/logar.do?dispatch=logOff';

    actions.appendChild(back);
    actions.appendChild(exit);
    left.appendChild(actions);
  }

  /* ---------- menu ---------- */
  function findGroupHeader(node, root) {
    var n = node;
    while (n && n !== root) {
      if (n.classList && (n.classList.contains('rich-panelbar-header') || n.classList.contains('rich-panelbar-header-act'))) {
        return n;
      }
      n = n.parentNode;
    }
    return null;
  }

  function findGroup(node, root) {
    var n = node;
    while (n && n !== root) {
      if (n.classList && n.classList.contains('rich-panelbar-interior')) return n;
      n = n.parentNode;
    }
    return null;
  }

  function setGroupOpen(group, open) {
    group.classList.toggle('sigaa-turma-group-open', !!open);
    var content = group.querySelector('.rich-panelbar-content-exterior');
    if (content && !content.id) {
      content.id = 'sigaa-turma-group-' + (Array.prototype.indexOf.call(group.parentNode.children, group) + 1);
    }
    var headers = group.children;
    for (var i = 0; i < headers.length; i++) {
      var h = headers[i];
      if (!h.classList || (!h.classList.contains('rich-panelbar-header') && !h.classList.contains('rich-panelbar-header-act'))) continue;
      h.setAttribute('role', 'button');
      h.setAttribute('tabindex', '0');
      h.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (content && content.id) h.setAttribute('aria-controls', content.id);
    }
  }

  function initMenu() {
    var left = byId('barraEsquerda');
    if (!left || left.getAttribute('data-sigaa-turma-menu')) return;
    left.setAttribute('data-sigaa-turma-menu', '1');

    var groups = Array.from(left.querySelectorAll('.rich-panelbar-interior'));
    groups.forEach(function (group) {
      var content = group.querySelector('.rich-panelbar-content-exterior');
      if (!content) return;
      group.classList.add('sigaa-turma-group');

      var header = group.querySelector('.rich-panelbar-header') || group.querySelector('.rich-panelbar-header-act');
      var match = header && /itemMenuHeader\w+/.exec(header.className || '');
      var accent = match && ACCENTS[match[0]] ? ACCENTS[match[0]] : 'turma';
      group.setAttribute(GROUP_ATTR, accent);

      var act = group.querySelector('.rich-panelbar-header-act');
      var open = act && act.style.display !== 'none';
      if (accent === 'alunos') open = false;
      setGroupOpen(group, open);
    });

    left.addEventListener('click', function (e) {
      var header = findGroupHeader(e.target, left);
      if (!header) return;
      e.preventDefault();
      e.stopPropagation();
      var group = findGroup(header, left);
      if (!group) return;
      setGroupOpen(group, !group.classList.contains('sigaa-turma-group-open'));
    }, true);

    left.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var header = findGroupHeader(e.target, left);
      if (!header) return;
      e.preventDefault();
      e.stopPropagation();
      var group = findGroup(header, left);
      if (!group) return;
      setGroupOpen(group, !group.classList.contains('sigaa-turma-group-open'));
    }, true);

    if (byId('ultimaNoticia') || (byId('conteudo') && byId('conteudo').querySelector('.topico-aula'))) {
      var anchors = Array.from(left.querySelectorAll('a'));
      anchors.forEach(function (a) {
        if (a.textContent.replace(/\s+/g, ' ').trim() === 'Principal') a.classList.add('sigaa-turma-active');
      });
    }
  }

  /* ---------- centro ---------- */
  function parseTopicTitle(text) {
    var value = String(text || '').replace(/\s+/g, ' ').trim();
    var match = value.match(/\(([^()]*\d{1,2}\/\d{1,2}\/\d{2,4}[^()]*)\)\s*$/);
    if (!match) return null;
    return {
      title: value.slice(0, match.index).trim(),
      date: match[1].trim()
    };
  }

  function decorateTopics(center) {
    var topics = center.querySelectorAll('.topico-aula');
    Array.from(topics).forEach(function (topic) {
      if (topic.getAttribute(TOPIC_ATTR)) return;
      var title = topic.querySelector('.titulo');
      if (!title) return;
      var parsed = parseTopicTitle(title.textContent);
      if (!parsed) return;

      title.textContent = parsed.title ? parsed.title + ' ' : '';
      var chip = document.createElement('span');
      chip.className = 'sigaa-turma-data';
      chip.textContent = parsed.date;
      title.appendChild(chip);
      topic.setAttribute(TOPIC_ATTR, '1');
    });
  }

  function initCenter() {
    var center = byId('conteudo');
    if (!center) return;
    var ultima = byId('ultimaNoticia');
    if (ultima) ultima.classList.add('sigaa-turma-card');
    decorateTopics(center);

    if (typeof MutationObserver !== 'function') return;
    var observer = new MutationObserver(function () { decorateTopics(center); });
    observer.observe(center, { childList: true, subtree: true });
  }

  /* ---------- gaveta ---------- */
  function findPanelHeader(node, root) {
    var n = node;
    while (n && n !== root) {
      if (n.classList && n.classList.contains('rich-stglpanel-header')) return n;
      n = n.parentNode;
    }
    return null;
  }

  function findPanel(node, root) {
    var n = node;
    while (n && n !== root) {
      if (n.classList && n.classList.contains('rich-stglpanel')) return n;
      n = n.parentNode;
    }
    return null;
  }

  function setPanelOpen(panel, open) {
    panel.classList.toggle('sigaa-turma-panel-open', !!open);
    var header = panel.querySelector('.rich-stglpanel-header');
    var body = panel.querySelector('.rich-stglpanel-body');
    if (header) {
      header.setAttribute('role', 'button');
      header.setAttribute('tabindex', '0');
      header.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (body && body.id) header.setAttribute('aria-controls', body.id);
    }
    if (body) body.setAttribute('aria-hidden', open ? 'false' : 'true');
  }

  function initDrawer() {
    var right = byId('barraDireita');
    if (!right || byId(DRAWER_ID)) return;
    var panels = Array.from(right.querySelectorAll('.rich-stglpanel.blocoDireita'));
    if (!panels.length) return;

    var drawer = document.createElement('aside');
    drawer.id = DRAWER_ID;
    drawer.className = 'sigaa-turma-drawer';
    drawer.setAttribute('aria-label', 'Informações da turma');
    drawer.setAttribute('aria-hidden', 'true');

    var heading = document.createElement('div');
    heading.className = 'sigaa-turma-drawer-title';
    heading.textContent = 'Painéis da turma';
    drawer.appendChild(heading);

    var body = document.createElement('div');
    body.className = 'sigaa-turma-drawer-body';
    drawer.appendChild(body);

    panels.forEach(function (panel) { body.appendChild(panel); });
    document.body.appendChild(drawer);

    var backdrop = document.createElement('div');
    backdrop.id = BACKDROP_ID;
    backdrop.className = 'sigaa-turma-backdrop';
    document.body.appendChild(backdrop);

    var toggle = document.createElement('button');
    toggle.id = TOGGLE_ID;
    toggle.className = 'sigaa-turma-drawer-toggle';
    toggle.type = 'button';
    toggle.textContent = '<';
    toggle.setAttribute('aria-label', 'Abrir painéis da turma');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', DRAWER_ID);
    document.documentElement.appendChild(toggle);

    panels.forEach(function (panel, index) { setPanelOpen(panel, index === 0); });

    function setDrawer(open) {
      var root = document.documentElement;
      root.classList.toggle('sigaa-turma-drawer-open', !!open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Fechar painéis da turma' : 'Abrir painéis da turma');
      if ('inert' in drawer) {
        drawer.inert = !open;
      } else if (open) {
        drawer.removeAttribute('inert');
      } else {
        drawer.setAttribute('inert', '');
      }
      if (open) {
        var first = drawer.querySelector('.rich-stglpanel-header');
        if (first && first.focus) first.focus();
      } else if (toggle.focus) {
        toggle.focus();
      }
    }

    function togglePanel(e) {
      var header = findPanelHeader(e.target, drawer);
      if (!header) return;
      e.preventDefault();
      e.stopPropagation();
      var panel = findPanel(header, drawer);
      if (!panel) return;
      var open = !panel.classList.contains('sigaa-turma-panel-open');
      panels.forEach(function (p) { setPanelOpen(p, p === panel ? open : false); });
    }

    drawer.addEventListener('click', togglePanel, true);
    drawer.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') togglePanel(e);
    }, true);

    toggle.addEventListener('click', function () {
      setDrawer(!document.documentElement.classList.contains('sigaa-turma-drawer-open'));
    });
    backdrop.addEventListener('click', function () { setDrawer(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.documentElement.classList.contains('sigaa-turma-drawer-open')) {
        setDrawer(false);
      }
    });
  }

  /* ---------- tema ---------- */
  function syncDark() {
    document.documentElement.classList.toggle('sigaa-turma-dark', isDark());
  }

  function observeDark() {
    if (typeof MutationObserver !== 'function' || !document.documentElement) return;
    var observer = new MutationObserver(syncDark);
    observer.observe(document.documentElement, { childList: true });
  }

  /* ---------- boot ---------- */
  function init() {
    var root = document.documentElement;
    if (!root || root.classList.contains(ROOT_CLASS)) return;
    if (!byId('baseLayout') || !byId('barraEsquerda') || !byId('conteudo') || !byId('formMenu')) return;

    root.classList.add(ROOT_CLASS);
    injectStyle();
    applyLayout();
    addBrand();
    initMenu();
    addMenuActions();
    initCenter();
    initDrawer();
    syncDark();
    observeDark();
  }

  // ponytail: export só para o check Node (tests/turma-dashboard-check.js); browser ignora
  if (typeof process === 'undefined') {
    // no browser não expõe nada
  } else {
    window.SIGAAUtilsTurmaDashboard = { parseTopicTitle, normalizeCourseTitle };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
