/* =========================================================
   Imagens no Fórum do Curso do SIGAA.
   Lê o snippet <![descrição](url)> (e as variantes
   <sigaautils>...</sigaautils> / markdown puro) nos posts de
   table.formulario e troca pela imagem. Só roda quando existe
   um form com action /ForumCurso/ (nunca a Turma Virtual).
   Uma imagem por post; a descrição fica só em alt/title.
   Módulo independente: não usa SIGAAUtils, roda sozinho.
   Registrado no manifest.json (document_idle).
   ========================================================= */
(function () {
  'use strict';

  const DESCRICAO = 'Imagem exibida pelo SIGAA Utils: github.com/zebedelu/SIGAAutils';
  const RE_ANGLE = /<!\s*\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\s*>/i;
  const RE_TAG = /<sigaautils>\s*!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\s*<\/sigaautils>/i;
  const RE_PLAIN = /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/i;

  function findSnippet(texto) {
    const t = texto || '';
    const candidatos = [];
    [RE_ANGLE, RE_TAG, RE_PLAIN].forEach((re) => {
      const m = re.exec(t);
      if (m) candidatos.push({ alt: m[1] || '', url: m[2], index: m.index, length: m[0].length });
    });
    candidatos.sort((a, b) => a.index - b.index || b.length - a.length);
    return candidatos[0] || null;
  }

  function parseSnippet(texto) {
    const s = findSnippet(texto);
    return s ? { alt: s.alt, url: s.url } : null;
  }

  function isHttpUrl(valor) {
    if (!/^https:\/\/[^)\s]+$/i.test(valor || '')) return false;
    try {
      return new URL(valor).protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  function buildSnippet(url) {
    return `<![${DESCRICAO}](${url})>`;
  }

  function renderText(node) {
    const texto = node.nodeValue || '';
    const s = findSnippet(texto);
    if (!s) return false;

    const a = document.createElement('a');
    a.className = 'sigaa-forum-img-link';
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';

    const img = document.createElement('img');
    img.className = 'sigaa-forum-img';
    img.src = s.url;
    img.alt = s.alt;
    img.title = s.alt;
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => a.remove());
    a.appendChild(img);

    const frag = document.createDocumentFragment();
    if (s.index > 0) frag.appendChild(document.createTextNode(texto.slice(0, s.index)));
    frag.appendChild(a);
    const fim = s.index + s.length;
    if (fim < texto.length) frag.appendChild(document.createTextNode(texto.slice(fim)));
    node.parentNode.replaceChild(frag, node);
    return true;
  }

  function renderPost(cell) {
    function walk(node) {
      if (!node) return false;
      if (node.nodeType === 3) return renderText(node);
      if (node.nodeType !== 1) return false;
      if (/^(A|CODE|PRE|SCRIPT|STYLE|TEXTAREA|IMG)$/i.test(node.tagName)) return false;
      return Array.from(node.childNodes || []).some((c) => walk(c));
    }
    return walk(cell);
  }

  function initRenderer() {
    if (!document.querySelector('form[action*="/ForumCurso/"]')) return;

    const style = document.createElement('style');
    style.id = 'sigaa-forum-css';
    style.textContent = [
      '.sigaa-forum-img { display: block; max-width: 100%; height: auto; margin: 8px 0; cursor: zoom-in; }',
      '.sigaa-forum-img-link { display: inline-block; max-width: 100%; }',
    ].join(' ');
    document.head.appendChild(style);

    const cells = document.querySelectorAll('table.formulario td[colspan="2"][valign="top"]');
    Array.from(cells).forEach((cell) => renderPost(cell));
  }

  function init() {
    initRenderer();
  }

  // ponytail: export só para o check Node (tests/forum-imagens-check.js); browser ignora
  if (typeof process === 'undefined') {
    // no browser não expõe nada
  } else {
    window.SIGAAUtilsForumImagens = { DESCRICAO, findSnippet, parseSnippet, isHttpUrl, buildSnippet };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
