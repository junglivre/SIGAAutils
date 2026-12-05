/* =========================================================
   Overlay de carregamento do login automático.
   Entra em document_start (antes da primeira pintura) para
   cobrir a tela enquanto o SIGAA carrega e o login-auto.js
   autentica. Não sobrevive à navegação: a página seguinte
   recria o overlay enquanto a flag sigaa_utils_login_pendente
   (sessionStorage) estiver fresca. Filho de documentElement
   pelo mesmo motivo do botão/painel: o filter do modo escuro
   no body quebraria o position: fixed. Registrado no
   manifest.json; expõe window.SIGAAUtilsCarregando para o
   login-auto.js mostrar a camada antes do submit.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const ID = 'sigaa-utils-loading';
  const LS_AUTO = 'sigaa_utils_login_auto';
  const LS_USER = 'sigaa_utils_login_user';
  const LS_SENHA = 'sigaa_utils_login_senha';
  const SS_PENDENTE = 'sigaa_utils_login_pendente';
  const PENDENTE_TTL_MS = 30 * 1000;
  const MIN_VISIVEL_MS = 600;
  const MAX_LOGIN_MS = 5000;
  const MAX_PAGINA_MS = 6000;
  const FRASES = [
    'SIGAAutils à caminho...',
    'SIGAAutils carregando...',
    'Preparando seu SIGAA...',
    'Quase lá...',
  ];

  let mostradoEm = 0;

  function isLoginPage() {
    return /verTelaLogin/.test(location.pathname);
  }

  // Campos padrão da tela de login; sem eles não há o que o login-auto submeter.
  function temFormularioLogin() {
    return !!document.querySelector('input[name="user.login"]');
  }

  // Mesmas condições do login-auto.js: sem as três, ele não submete nada.
  function autoConfigurado() {
    try {
      return localStorage.getItem(LS_AUTO) === 'true'
        && !!localStorage.getItem(LS_USER)
        && !!localStorage.getItem(LS_SENHA);
    } catch (e) {
      return false;
    }
  }

  // Texto de erro do SIGAA na tela de login: mesma heurística do login-auto.js.
  function temErroLogin() {
    return /(inv[aá]lid|incorret|erro|falhou|n[aã]o (foi )?poss[ií]vel)/i.test(
      document.body ? document.body.textContent : ''
    );
  }

  function pendenteAgora() {
    try {
      const ms = Number(sessionStorage.getItem(SS_PENDENTE)) || 0;
      return !!ms && Date.now() - ms <= PENDENTE_TTL_MS;
    } catch (e) {
      return false;
    }
  }

  function limparPendente() {
    try { sessionStorage.removeItem(SS_PENDENTE); } catch (e) { /* sem sessionStorage */ }
  }

  function criar() {
    let src;
    try {
      src = chrome.runtime.getURL('images/logo.webp');
    } catch (e) {
      return null; // contexto da extensão invalidado
    }

    const overlay = document.createElement('div');
    overlay.id = ID;
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');

    const caixa = document.createElement('div');
    caixa.className = 'sigaa-loading-caixa';

    const logo = document.createElement('img');
    logo.className = 'sigaa-loading-logo';
    logo.src = src;
    logo.alt = '';

    const nome = document.createElement('div');
    nome.className = 'sigaa-loading-nome';
    nome.textContent = 'SIGAAutils';

    const frase = document.createElement('div');
    frase.className = 'sigaa-loading-frase';
    frase.textContent = FRASES[Math.floor(Math.random() * FRASES.length)];

    const barra = document.createElement('div');
    barra.className = 'sigaa-loading-barra';
    barra.appendChild(document.createElement('span'));

    caixa.appendChild(logo);
    caixa.appendChild(nome);
    caixa.appendChild(frase);
    caixa.appendChild(barra);
    overlay.appendChild(caixa);
    return overlay;
  }

  function mostrar() {
    if (document.getElementById(ID)) return;
    const overlay = criar();
    if (!overlay) return;
    mostradoEm = Date.now();
    document.documentElement.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('sigaa-loading-visivel'));
  }

  function esconder() {
    const overlay = document.getElementById(ID);
    if (!overlay) return;
    const espera = Math.max(0, MIN_VISIVEL_MS - (Date.now() - mostradoEm));
    setTimeout(() => {
      overlay.classList.remove('sigaa-loading-visivel');
      setTimeout(() => overlay.remove(), 320); // igual ao transition do CSS
    }, espera);
  }

  window.SIGAAUtilsCarregando = { mostrar, esconder };

  function iniciar() {
    if (isLoginPage()) {
      limparPendente(); // tentativa anterior falhou
      if (!autoConfigurado()) return;
      mostrar();
      // Sem campos de login ou com erro do SIGAA a camada não pode ficar presa.
      const checarErro = () => { if (temErroLogin() || !temFormularioLogin()) esconder(); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checarErro);
      else checarErro();
      // O submit do login-auto derruba a página antes disto; se não derrubar,
      // a camada não pode ficar presa cobrindo o formulário.
      setTimeout(esconder, MAX_LOGIN_MS);
      return;
    }

    if (!pendenteAgora()) return;
    mostrar();
    const fim = () => {
      // Só a home encerra o fluxo; páginas intermediárias do login seguem cobertas.
      if (/\/sigaa\/portais\//.test(location.pathname)) limparPendente();
      esconder();
    };
    if (document.readyState === 'complete') fim();
    else window.addEventListener('load', fim, { once: true });
    setTimeout(esconder, MAX_PAGINA_MS);
  }

  iniciar();
})();
