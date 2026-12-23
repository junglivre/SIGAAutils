/* =========================================================
   Tela de carregamento.
   Abertura: cobre toda página do SIGAA desde document_start até
   o core/pronto.js avisar que os módulos terminaram, para o
   layout antigo não aparecer. Dá para desligar no painel
   (sigaa_utils_loading).
   Login automático: a mesma tela, com frase, enquanto o
   login-auto.js autentica; a flag sigaa_utils_login_pendente
   (sessionStorage) leva a frase para a página seguinte.
   Nunca prende a página: há um tempo máximo para cada caso.
   Ao sair, marca o <html> com sigaa-pronto, que dispara as
   animações de entrada (core/animacoes.css). Expõe
   window.SIGAAUtilsCarregando.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const ID = 'sigaa-utils-loading';
  const LS_AUTO = 'sigaa_utils_login_auto';
  const LS_SALVO = 'sigaa_utils_login_salvo'; // só a marca; a senha fica no cofre
  const LS_FALHOU = 'sigaa_utils_login_falhou'; // a última tentativa voltou para o formulário
  const SS_PENDENTE = 'sigaa_utils_login_pendente';
  const PENDENTE_TTL_MS = 30 * 1000;
  const LS_LOADING = 'sigaa_utils_loading';
  const MIN_LOGIN_MS = 600;
  const MIN_ABERTURA_MS = 150; // evita um piscar quando a página já estava em cache
  const MAX_LOGIN_MS = 5000;
  const MAX_PAGINA_MS = 8000;
  const root = document.documentElement;
  const FRASES = [
    'SIGAAutils à caminho...',
    'SIGAAutils carregando...',
    'Preparando seu SIGAA...',
    'Quase lá...',
  ];

  let mostradoEm = 0;
  let minimo = MIN_ABERTURA_MS;
  let segurar = false; // login automático em andamento: o pronto() não tira a tela

  // null fora da tela de login; 'auto' entra sozinho; 'perguntar' só com clique:
  // depois de sair (logOff), na resposta de um login recusado (logOn) ou se a
  // última tentativa falhou, para não repetir uma senha errada sem parar.
  function modoLogin() {
    if (!/^\/sigaa\/(verTelaLogin|logar)\.do/.test(location.pathname)) return null;
    if (/^log(Off|On)$/i.test(new URLSearchParams(location.search).get('dispatch') || '')) return 'perguntar';
    try { if (localStorage.getItem(LS_FALHOU) === 'true') return 'perguntar'; } catch (e) { /* sem localStorage */ }
    return 'auto';
  }

  // Campos padrão da tela de login; sem eles não há o que o login-auto submeter.
  function temFormularioLogin() {
    return !!document.querySelector('input[name="user.login"]');
  }

  // Mesmas condições do login-auto.js: sem as três, ele não submete nada.
  function autoConfigurado() {
    try {
      return localStorage.getItem(LS_AUTO) === 'true'
        && localStorage.getItem(LS_SALVO) === 'true';
    } catch (e) {
      return false;
    }
  }

  // Só as áreas de mensagem: a página inteira sempre tem a palavra "erro", no
  // painel oculto de informar problemas, e #painel-erros também traz comunicados.
  // O <center> vermelho é a mensagem que fica logo acima do formulário.
  function temErroLogin() {
    return Array.from(document.querySelectorAll('ul.erros, center[style*="#922"]'))
      .some((el) => el.textContent.trim());
  }

  function pendenteAgora() {
    try {
      const ms = Number(sessionStorage.getItem(SS_PENDENTE)) || 0;
      return !!ms && Date.now() - ms <= PENDENTE_TTL_MS;
    } catch (e) {
      return false;
    }
  }

  // Voltar ao formulário logo após uma tentativa nossa quer dizer que ela falhou.
  function anotarFalha() {
    if (!temFormularioLogin()) return;
    limparPendente();
    try { localStorage.setItem(LS_FALHOU, 'true'); } catch (e) { /* sem localStorage */ }
  }

  function limparPendente() {
    try { sessionStorage.removeItem(SS_PENDENTE); } catch (e) { /* sem sessionStorage */ }
  }

  function criar(comFrase) {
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
    if (comFrase) {
      caixa.appendChild(nome);
      caixa.appendChild(frase);
    }
    caixa.appendChild(barra);
    overlay.appendChild(caixa);
    return overlay;
  }

  function mostrar(comFrase) {
    const atual = document.getElementById(ID);
    if (atual) {
      if (!comFrase || atual.querySelector('.sigaa-loading-frase')) return;
      atual.remove();
    }
    const overlay = criar(comFrase);
    if (!overlay) return;
    mostradoEm = Date.now();
    minimo = comFrase ? MIN_LOGIN_MS : MIN_ABERTURA_MS;
    root.appendChild(overlay);
  }

  function esconder() {
    segurar = false;
    const overlay = document.getElementById(ID);
    if (!overlay) {
      root.classList.add('sigaa-pronto');
      return;
    }
    setTimeout(() => {
      root.classList.add('sigaa-pronto');
      overlay.classList.add('sigaa-loading-saindo');
      setTimeout(() => overlay.remove(), 320); // igual ao transition do CSS
    }, Math.max(0, minimo - (Date.now() - mostradoEm)));
  }

  function pronto() {
    if (!segurar) esconder();
  }

  // Chamado pelo login-auto.js logo antes do submit.
  function mostrarLogin() {
    segurar = true;
    mostrar(true);
    setTimeout(esconder, MAX_LOGIN_MS);
  }

  window.SIGAAUtilsCarregando = { mostrar: mostrarLogin, esconder, pronto, modoLogin, temErroLogin };

  function aberturaLigada() {
    try { return localStorage.getItem(LS_LOADING) !== 'false'; } catch (e) { return true; }
  }

  function iniciar() {
    if (document.contentType !== 'text/html') return; // PDF, imagem, XML

    const modo = modoLogin();
    if (modo) {
      if (pendenteAgora()) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', anotarFalha);
        else anotarFalha();
      } else if (modo === 'auto' && autoConfigurado()) {
        mostrarLogin();
        // Sem campos de login ou com erro do SIGAA a tela não pode ficar presa.
        const checarErro = () => { if (temErroLogin() || !temFormularioLogin()) esconder(); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checarErro);
        else checarErro();
        return;
      }
    }

    const doLogin = pendenteAgora();
    // Só a home encerra o fluxo; páginas intermediárias do login seguem com a frase.
    if (doLogin && /\/sigaa\/portais\//.test(location.pathname)) {
      limparPendente();
      try { localStorage.removeItem(LS_FALHOU); } catch (e) { /* sem localStorage */ }
    }
    if (doLogin || aberturaLigada()) {
      mostrar(doLogin);
      setTimeout(esconder, MAX_PAGINA_MS);
    } else {
      root.classList.add('sigaa-pronto'); // sem tela, o conteúdo entra direto
    }
  }

  iniciar();
})();
