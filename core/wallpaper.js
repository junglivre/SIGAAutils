/* =========================================================
   Fundos do SIGAA Utils.
   Dono único da escolha de fundo e das camadas atrás da
   página: #wallpaper-layer (imagem, gradiente, padrão ou
   animação CSS), #fire-layer (core/fire.js) e
   #sigaa-fundo-veu (escurecimento). Os desenhos ficam no
   core/fundos.css, na classe su-fundo-<id>, que também gera as
   miniaturas do painel: fundo novo = item em FUNDOS + classe.
   Escolha em sigaa_utils_fundo: 'nenhum', id de FUNDOS, 'url'
   (sigaa_utils_papel_url) ou 'arquivo' (imagem do computador,
   guardada no cofre do background, fora do site).
   Roda em document_start para o fundo não piscar entre páginas.
   Na Turma Virtual nenhuma camada fica (página pesada).
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const LAYER_ID = 'wallpaper-layer';
  const VEU_ID = 'sigaa-fundo-veu';
  const CLASSE = 'sigaa-com-fundo';
  const LS_FUNDO = 'sigaa_utils_fundo';
  const LS_URL = 'sigaa_utils_papel_url';
  const root = document.documentElement;

  const FUNDOS = [
    { id: 'nenhum', label: 'Nenhum', grupo: 'Cores' },
    { id: 'oceano', label: 'Oceano', grupo: 'Cores' },
    { id: 'amanhecer', label: 'Amanhecer', grupo: 'Cores' },
    { id: 'floresta', label: 'Floresta', grupo: 'Cores' },
    { id: 'lavanda', label: 'Lavanda', grupo: 'Cores' },
    { id: 'grafite', label: 'Grafite', grupo: 'Cores' },
    { id: 'pessego', label: 'Pêssego', grupo: 'Cores' },
    { id: 'pontos', label: 'Pontos', grupo: 'Padrões' },
    { id: 'caderno', label: 'Caderno', grupo: 'Padrões' },
    { id: 'diagonal', label: 'Diagonal', grupo: 'Padrões' },
    { id: 'relevo', label: 'Relevo', grupo: 'Padrões' },
    { id: 'aurora', label: 'Aurora', grupo: 'Animados' },
    { id: 'estrelas', label: 'Estrelas', grupo: 'Animados' },
    { id: 'ondas', label: 'Ondas', grupo: 'Animados' },
    { id: 'fogo_roxo', label: 'Fogo Roxo', grupo: 'Animados' },
  ];

  // Ajustes finos: [chave, mínimo, máximo, padrão]
  const AJUSTES = {
    desfoque: ['sigaa_utils_fundo_desfoque', 0, 24, 0],
    escurecer: ['sigaa_utils_fundo_escurecer', 0, 80, 0],
    opacidade: ['sigaa_utils_fundo_opacidade', 50, 100, 96],
  };

  let pedido = 0; // descarta a resposta de uma imagem que já não é a escolhida

  function isTurmaVirtual() {
    return !!(
      document.getElementById('baseLayout') &&
      document.getElementById('barraEsquerda') &&
      document.getElementById('conteudo') &&
      document.getElementById('formMenu')
    );
  }

  function urlValida(url) {
    return /^https?:\/\/.+/.test(url);
  }

  function getUrlFundo() {
    return localStorage.getItem(LS_URL) || '';
  }

  function getFundo() {
    const v = localStorage.getItem(LS_FUNDO);
    if (v === 'url' || v === 'arquivo' || FUNDOS.some((f) => f.id === v)) return v;
    // Primeira execução depois da versão antiga: aproveita a escolha que já existia.
    if (localStorage.getItem('sigaa_utils_papel_enabled') === 'true' && urlValida(getUrlFundo())) return 'url';
    return localStorage.getItem('sigaa_utils_papel_preset') === 'fogo_roxo' ? 'fogo_roxo' : 'nenhum';
  }

  function getAjuste(nome) {
    const [chave, min, max, padrao] = AJUSTES[nome];
    const bruto = localStorage.getItem(chave);
    const n = bruto === null || bruto === '' ? NaN : Number(bruto);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
  }

  function setAjuste(nome, valor) {
    localStorage.setItem(AJUSTES[nome][0], String(valor));
    aplicarAjustes();
  }

  function aplicarAjustes() {
    root.style.setProperty('--su-fundo-desfoque', getAjuste('desfoque') + 'px');
    root.style.setProperty('--su-fundo-escurecer', String(getAjuste('escurecer') / 100));
    root.style.setProperty('--su-opacidade', getAjuste('opacidade') + '%');
  }

  function camada(id) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.setAttribute('aria-hidden', 'true');
      root.appendChild(el);
    }
    return el;
  }

  function remover(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function pintarImagem(url) {
    const el = camada(LAYER_ID);
    el.className = 'su-fundo-imagem';
    // Escapa aspas, barras e quebras para não sair da string do CSS
    el.style.backgroundImage = `url("${url.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;
  }

  // Conversa com o background/cofre.js; sem runtime, responde null.
  function cofre(op, dados) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(Object.assign({ tipo: 'sigaa-utils-cofre', op }, dados), (r) => {
          resolve(chrome.runtime.lastError ? null : r);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }

  function aplicarFundo() {
    const escolha = isTurmaVirtual() ? 'nenhum' : getFundo();
    const meu = ++pedido;
    aplicarAjustes();
    root.classList.toggle(CLASSE, escolha !== 'nenhum');
    if (window.SIGAAUtils.setFogo) window.SIGAAUtils.setFogo(escolha === 'fogo_roxo');

    if (escolha === 'nenhum' || escolha === 'fogo_roxo') {
      remover(LAYER_ID);
    } else if (escolha === 'url') {
      if (urlValida(getUrlFundo())) pintarImagem(getUrlFundo());
      else { remover(LAYER_ID); root.classList.remove(CLASSE); }
    } else if (escolha === 'arquivo') {
      cofre('ler-fundo').then((r) => {
        if (meu !== pedido) return;
        if (r && typeof r.imagem === 'string' && /^data:image\//.test(r.imagem)) pintarImagem(r.imagem);
        else { remover(LAYER_ID); root.classList.remove(CLASSE); }
      });
    } else {
      const el = camada(LAYER_ID);
      el.style.backgroundImage = '';
      el.className = 'su-fundo-' + escolha;
    }

    // O véu precisa vir depois das outras camadas (mesmo z-index).
    remover(VEU_ID);
    if (escolha !== 'nenhum') camada(VEU_ID);
  }

  function setFundo(id) {
    localStorage.setItem(LS_FUNDO, id);
    aplicarFundo();
  }

  function setUrlFundo(url) {
    if (!urlValida(url)) return false;
    localStorage.setItem(LS_URL, url);
    setFundo('url');
    return true;
  }

  // Reduz a imagem para no máximo 1920px antes de guardar.
  function setArquivoFundo(arquivo) {
    if (!arquivo || !/^image\//.test(arquivo.type)) return Promise.resolve(false);
    return createImageBitmap(arquivo).then((bmp) => {
      const escala = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bmp.width * escala));
      canvas.height = Math.max(1, Math.round(bmp.height * escala));
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      return cofre('salvar-fundo', { imagem: canvas.toDataURL('image/webp', 0.85) });
    }).then((r) => {
      if (!r || !r.ok) return false;
      setFundo('arquivo');
      return true;
    }).catch(() => false);
  }

  window.SIGAAUtils = window.SIGAAUtils || {};
  Object.assign(window.SIGAAUtils, {
    FUNDOS, AJUSTES, getFundo, setFundo, getUrlFundo, setUrlFundo, setArquivoFundo,
    getAjuste, setAjuste, aplicarFundo, urlValida, isTurmaVirtual, cofre,
  });

  // O fogo (core/fire.js) carrega logo depois: o próprio módulo chama aplicarFundo.
  function reconferir() {
    if (isTurmaVirtual()) aplicarFundo();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reconferir);
})();
