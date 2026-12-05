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

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const DESCRICAO = 'Imagem exibida pelo SIGAA Utils: github.com/zebedelu/SIGAAutils';
  const RE_ANGLE = /<!\s*\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\s*>/i;
  const RE_TAG = /<sigaautils>\s*!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\s*<\/sigaautils>/i;
  const RE_BBCODE = /\[sigaautils\]\s*!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\s*\[\/sigaautils\]/i;
  const RE_PLAIN = /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/i;

  function findSnippet(texto) {
    const t = texto || '';
    const candidatos = [];
    [RE_ANGLE, RE_TAG, RE_BBCODE, RE_PLAIN].forEach((re) => {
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
    a.referrerPolicy = 'no-referrer';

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
      '.sigaa-forum-img { display: block; max-width: 100%; height: auto; margin: 8px 0; cursor: pointer; }',
      '.sigaa-forum-img-link { display: inline-block; max-width: 60%; }',
      '.sigaa-forum-composer { margin: 6px 0; padding: 8px 0 0; border-top: 1px solid #ddd; text-align: left; }',
      '.sigaa-forum-composer label { display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px; }',
      '.sigaa-forum-img-url { width: 100%; box-sizing: border-box; padding: 4px; font-size: 13px; }',
      '.sigaa-forum-composer small { display: block; color: #666; font-size: 11px; margin-top: 2px; }',
      '.sigaa-forum-img-preview { margin-top: 6px; }',
      '.sigaa-forum-img-preview img { max-width: 200px; max-height: 120px; object-fit: contain; border: 1px solid #ccc; }',
      '.sigaa-forum-err { color: #b91c1c; font-size: 12px; margin-top: 4px; }',
    ].join(' ');
    document.head.appendChild(style);

    const cells = document.querySelectorAll('table.formulario td[colspan="2"][valign="top"]');
    Array.from(cells).forEach((cell) => renderPost(cell));
  }

  function initComposer() {
    const forms = document.querySelectorAll('form');
    Array.from(forms).forEach((form) => {
      const action = form.getAttribute('action') || '';
      if (!/\/ForumCurso\//.test(action)) return;
      const textarea = form.querySelector('textarea');
      const submit = Array.from(form.querySelectorAll('input[type="submit"]'))
        .find((b) => /Cadastrar Tópico|Postar Mensagem/i.test(b.value || ''));
      if (!textarea || !submit || form.querySelector('.sigaa-forum-composer')) return;

      const wrap = document.createElement('div');
      wrap.className = 'sigaa-forum-composer';

      const label = document.createElement('label');
      label.textContent = 'Link da imagem (opcional)';
      const input = document.createElement('input');
      input.className = 'sigaa-forum-img-url';
      input.type = 'text';
      input.inputMode = 'url';
      input.placeholder = 'https://exemplo.com/imagem.png';
      input.autocomplete = 'off';
      label.appendChild(input);

      const hint = document.createElement('small');
      hint.textContent = 'A imagem aparece no post com crédito ao SIGAA Utils.';

      const prev = document.createElement('div');
      prev.className = 'sigaa-forum-img-preview';
      prev.hidden = true;
      const prevImg = document.createElement('img');
      prevImg.alt = 'Prévia da imagem';
      prev.appendChild(prevImg);

      const err = document.createElement('div');
      err.className = 'sigaa-forum-err';
      err.setAttribute('role', 'alert');
      err.hidden = true;

      wrap.appendChild(label);
      wrap.appendChild(hint);
      wrap.appendChild(prev);
      wrap.appendChild(err);
      textarea.insertAdjacentElement('afterend', wrap);

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') e.preventDefault();
      });

      input.addEventListener('input', () => {
        const v = input.value.trim();
        err.hidden = true;
        if (!v || !isHttpUrl(v)) {
          prev.hidden = true;
          prevImg.removeAttribute('src');
          return;
        }
        prevImg.src = v;
        prev.hidden = false;
      });

      prevImg.addEventListener('error', () => {
        prev.hidden = true;
        err.textContent = 'Não foi possível carregar essa imagem.';
        err.hidden = false;
      });

      form.addEventListener('submit', (e) => {
        const submitter = e.submitter;
        if (submitter && !/Cadastrar Tópico|Postar Mensagem/i.test(submitter.value || '')) return;
        const url = input.value.trim();
        if (!url) return;
        if (!isHttpUrl(url)) {
          e.preventDefault();
          err.textContent = 'Use um link https válido.';
          err.hidden = false;
          input.focus();
          return;
        }
        const novo = buildSnippet(url);
        const existente = findSnippet(textarea.value);
        if (existente) {
          textarea.value = textarea.value.slice(0, existente.index) + novo
            + textarea.value.slice(existente.index + existente.length);
        } else {
          const texto = textarea.value.replace(/\s+$/, '');
          textarea.value = (texto ? texto + '\n\n' : '') + novo;
        }
      });
    });
  }

  function init() {
    initRenderer();
    initComposer();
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
