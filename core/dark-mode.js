/* =========================================================
   Modo claro/escuro do SIGAA Utils.
   O escuro é um tema próprio, sem filter: invert:
   1. core/tema.css troca as variáveis --su-* sob
      html.sigaa-escuro;
   2. este módulo cobre o que o tema não conhece (style inline,
      telas raras, Turma Virtual): lê a cor calculada de cada
      elemento e, se for clara demais, grava a versão escura do
      mesmo tom em --su-ad-* + data-su-ad. Avisos amarelos
      continuam amarelados, erros continuam avermelhados.
   Fotos, vídeos e canvas não são alterados.
   Estado = classe sigaa-escuro no <html>; a preferência fica em
   sigaa_utils_modo_escuro ('true' | 'false' | 'auto').
   Roda em document_start. Expõe SIGAAUtils.setModo, getModo,
   setDarkMode e isDarkMode.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const CLASSE = 'sigaa-escuro';
  const LENDO = 'sigaa-escuro-lendo';
  const LS_DARK = 'sigaa_utils_modo_escuro';
  const ATTR = 'data-su-ad';
  const PROPS = ['--su-ad-f', '--su-ad-t', '--su-ad-bt', '--su-ad-br', '--su-ad-bb', '--su-ad-bl'];
  const LADOS = [['Top', '--su-ad-bt'], ['Right', '--su-ad-br'], ['Bottom', '--su-ad-bb'], ['Left', '--su-ad-bl']];
  const PULAR = /^(SCRIPT|STYLE|LINK|META|HEAD|TITLE|IMG|VIDEO|CANVAS|PICTURE|SOURCE|BR|IFRAME|OBJECT|EMBED|OPTION)$/i;
  // Têm cores próprias para os dois modos (ou são o próprio fundo).
  const FORA = '#wallpaper-layer, #fire-layer, #sigaa-fundo-veu, #settings-panel, #button-mode, #sigaa-utils-loading, #sigaa-painel-home, #sigaa-topbar, .swal2-container, .sigaa-turma-action-exit, #sigaa-turma-drawer-toggle, [data-su-icone], #su-boletim-barra, svg';
  const root = document.documentElement;

  /* ---------- conversão de cor ---------- */

  function lerCor(texto) {
    const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?/.exec(texto || '');
    if (!m) return null;
    const [r, g, b] = [m[1] / 255, m[2] / 255, m[3] / 255];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    const l = (max + min) / 2;
    let h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d + 6) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
    }
    return {
      h: h * 60,
      s: d ? d / (1 - Math.abs(2 * l - 1)) : 0,
      l,
      a: m[4] == null ? 1 : Number(m[4]),
      lum: 0.2126 * r + 0.7152 * g + 0.0722 * b,
      croma: d,
    };
  }

  function hsl(h, s, l, a) {
    return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}% / ${a})`;
  }

  // Quase cinza vira o neutro do tema; o resto mantém o tom.
  function tom(c, maxS) {
    return c.croma < 0.09 ? [240, 0.07] : [c.h, Math.min(c.s, maxS)];
  }

  function fundoEscuro(c) {
    if (!c || c.a === 0 || (c.l <= 0.6 && c.lum <= 0.62)) return null;
    const [h, s] = tom(c, 0.4);
    return hsl(h, s, 0.045 + (1 - c.l) * 0.42, c.a);
  }

  // Gradiente só com cores claras vira uma cor lisa escura do primeiro tom.
  function gradienteClaro(imagem) {
    if (!/gradient\(/.test(imagem) || /url\(/.test(imagem)) return null;
    const cores = (imagem.match(/rgba?\([^)]*\)/g) || []).map(lerCor).filter((c) => c && c.a > 0);
    const escuras = cores.map(fundoEscuro);
    return escuras.length && escuras.every(Boolean) ? escuras[0] : null;
  }

  function textoClaro(c) {
    if (!c || c.a === 0 || c.l >= 0.62 || c.lum >= 0.5) return null;
    const [h, s] = tom(c, 0.85);
    return hsl(h, c.croma < 0.09 ? 0.06 : s, 0.93 - c.l * 0.42, c.a);
  }

  function bordaEscura(c) {
    if (!c || c.a === 0 || c.l <= 0.6) return null;
    const [h, s] = tom(c, 0.35);
    return hsl(h, s, 0.14 + (1 - c.l) * 0.3, c.a);
  }

  /* ---------- varredura ---------- */

  function limpar(el) {
    if (!el.hasAttribute(ATTR)) return;
    el.removeAttribute(ATTR);
    PROPS.forEach((p) => el.style.removeProperty(p));
    if (!el.getAttribute('style')) el.removeAttribute('style');
  }

  function elegivel(el) {
    return el.nodeType === 1 && el !== root && !PULAR.test(el.tagName) && !(el.closest && el.closest(FORA));
  }

  // Limpa, lê tudo e só então grava: um único recálculo de estilo.
  function adaptar(elementos) {
    const lista = elementos.filter(elegivel);
    if (!lista.length) return;
    // Com transição ligada, a cor lida seria a do meio do caminho.
    root.classList.add(LENDO);
    lista.forEach(limpar);
    const mudancas = [];
    lista.forEach((el) => {
      const cs = getComputedStyle(el);
      const props = {};
      let marcas = '';
      const gradiente = gradienteClaro(cs.backgroundImage);
      if (gradiente) marcas += 'g';
      const fundo = gradiente || fundoEscuro(lerCor(cs.backgroundColor));
      if (fundo) { props['--su-ad-f'] = fundo; marcas += 'f'; }
      const texto = textoClaro(lerCor(cs.color));
      if (texto) { props['--su-ad-t'] = texto; marcas += 't'; }
      let temBorda = false;
      const bordas = {};
      LADOS.forEach(([lado, prop]) => {
        const cor = cs['border' + lado + 'Color'];
        const nova = parseFloat(cs['border' + lado + 'Width']) > 0 ? bordaEscura(lerCor(cor)) : null;
        if (nova) temBorda = true;
        bordas[prop] = nova || cor;
      });
      if (temBorda) { Object.assign(props, bordas); marcas += 'b'; }
      if (marcas) mudancas.push([el, marcas, props]);
    });
    mudancas.forEach(([el, marcas, props]) => {
      Object.keys(props).forEach((p) => el.style.setProperty(p, props[p]));
      el.setAttribute(ATTR, marcas);
    });
    void getComputedStyle(lista[0]).color; // assenta as cores antes de religar as transições
    root.classList.remove(LENDO);
  }

  let observer = null;
  let pendentes = new Set();
  let agendado = false;

  function processar() {
    agendado = false;
    const raizes = Array.from(pendentes).filter((el) => el.isConnected);
    pendentes = new Set();
    if (!observer || !raizes.length) return;
    const todos = new Set();
    raizes.forEach((el) => {
      if (todos.has(el)) return; // já entrou com um ancestral
      todos.add(el);
      el.querySelectorAll('*').forEach((f) => todos.add(f));
    });
    adaptar(Array.from(todos));
    observer.takeRecords(); // descarta as mudanças que nós mesmos fizemos
  }

  function agendar(el) {
    if (!el || el.nodeType !== 1 || el === root || el === document.head) return;
    pendentes.add(el);
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(processar);
  }

  function iniciar() {
    if (observer || !document.body) return;
    observer = new MutationObserver((lista) => {
      lista.forEach((m) => {
        if (m.type === 'attributes') { agendar(m.target); return; }
        m.addedNodes.forEach((no) => {
          // <style>/<link> novo pode recolorir a página inteira
          if (/^(STYLE|LINK)$/.test(no.nodeName)) {
            if (no.nodeName === 'LINK') no.addEventListener('load', () => agendar(document.body), { once: true });
            agendar(document.body);
          } else {
            agendar(no);
          }
        });
      });
    });
    adaptar(Array.from(root.querySelectorAll('*')));
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'bgcolor'] });
  }

  function parar() {
    if (observer) observer.disconnect();
    observer = null;
    pendentes = new Set();
    root.querySelectorAll('[' + ATTR + ']').forEach(limpar);
  }

  /* ---------- API ---------- */

  const sistema = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

  function getModo() {
    const v = localStorage.getItem(LS_DARK);
    return v === 'true' ? 'escuro' : v === 'auto' ? 'auto' : 'claro';
  }

  function isDarkMode() {
    return root.classList.contains(CLASSE);
  }

  function aplicar(escuro) {
    root.classList.toggle(CLASSE, escuro);
    if (escuro) iniciar();
    else parar();
  }

  function setModo(modo) {
    localStorage.setItem(LS_DARK, modo === 'escuro' ? 'true' : modo === 'auto' ? 'auto' : 'false');
    aplicar(modo === 'escuro' || (modo === 'auto' && !!sistema && sistema.matches));
  }

  function setDarkMode(ativo) {
    setModo(ativo ? 'escuro' : 'claro');
  }

  // Outro ajuste (visual moderno, cor) mudou a base: refaz a leitura.
  function readaptar() {
    if (!isDarkMode()) return;
    parar();
    iniciar();
  }

  if (sistema && sistema.addEventListener) {
    sistema.addEventListener('change', (e) => { if (getModo() === 'auto') aplicar(e.matches); });
  }

  function boot() {
    if (isDarkMode()) iniciar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  // Folhas de estilo carregadas por script (JAWR) podem chegar depois do DOM.
  window.addEventListener('load', () => agendarTudo());
  function agendarTudo() { if (observer) agendar(document.body); }

  window.SIGAAUtils = window.SIGAAUtils || {};
  Object.assign(window.SIGAAUtils, { setModo, getModo, setDarkMode, isDarkMode, readaptar });
})();
