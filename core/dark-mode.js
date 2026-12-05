/* =========================================================
   Modo Escuro/Claro do SIGAA utils.
   Injeta um <style id="my-dark-mode"> que aplica
   filter: invert(1) hue-rotate(180deg) no body (não em
   html > *: botão, painel e camadas vivem fora do body
   filtrado) e regras próprias de tema escuro para o painel
   e o toast. A logo do botão mantém as cores naturais.
   Estado salvo em sigaa_utils_modo_escuro.
   Registrado no manifest.json. Expõe SIGAAUtils.setDarkMode
   e SIGAAUtils.isDarkMode (usados pelo settings-ui.js).
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const STYLE_ID = 'my-dark-mode';
  const LS_DARK = 'sigaa_utils_modo_escuro';

  function aplicarEstilo() {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      /* ponytail: filtra só o body — botão/painel/camada vivem fora dele
         (html > * casaria com eles agora que são filhos do documentElement) */
      body {
          background: #111 !important;
          filter: invert(1) hue-rotate(180deg) !important;
      }

      /* Só re-inverte as mídias dentro do body: a logo do botão e o canvas do
         fogo ficam fora dele e precisam manter as cores naturais. */
      body img,
      body video,
      body picture,
      body canvas,
      body svg {
          filter: invert(1) hue-rotate(180deg) !important;
      }

      /* Só re-inverte o boletim quando as cores estão ativas; sem a classe,
         o filtro do body já deixa o número claro no escuro. */
      html.sigaa-melhor-boletim .nota {
          filter: invert(1) hue-rotate(180deg) !important;
      }

      /* Painel e toast vivem fora do body filtrado — estiliza para o escuro.
         O botão usa a logo e mantém o fundo transparente. */
      #settings-panel,
      #update-toast {
          background: #222 !important;
          color: #eee !important;
          border-color: #555 !important;
      }
      #settings-panel {
          box-shadow: none !important;
      }
      #settings-panel .settings-item:hover {
          background: #333 !important;
      }
      #settings-panel .settings-section-title {
          color: #8bb8e8 !important;
          border-bottom-color: #444 !important;
      }
      #settings-panel .settings-section-title::before {
          background: #8bb8e8 !important;
      }
      #settings-panel .settings-action {
          background: #2b2b2b !important;
          color: #eee !important;
          border-color: #555 !important;
      }
      #settings-panel .settings-action:hover {
          background: #383838 !important;
          border-color: #6b8fb5 !important;
      }
      #settings-panel .settings-action:active {
          background: #444 !important;
      }
      #settings-panel .settings-action:focus-visible {
          outline-color: #8bb8e8 !important;
      }
      #settings-panel .settings-action-icon {
          filter: none !important;
          color: #8bb8e8 !important;
      }
      #settings-panel .settings-github {
          color: #fff !important;
          border-top-color: #444 !important;
      }
      #settings-panel .settings-github-icon {
          filter: none !important;
          fill: #fff !important;
      }
      #settings-panel .url-input {
          background: #1b1b1b !important;
          color: #eee !important;
          border: 1px solid #555 !important;
      }
      #update-toast .update-toast-text {
          color: #eee !important;
      }
      #update-toast .update-toast-fechar {
          color: #aaa !important;
      }
      #update-toast .update-toast-fechar:hover {
          color: #fff !important;
      }

      /* Fogo roxo (vive fora do body) — sem re-inversão */
      #fire-layer,
      #fire-layer canvas {
          filter: none !important;
      }
    `;
    document.documentElement.appendChild(style);
  }

  function isDarkMode() {
    return !!document.getElementById(STYLE_ID);
  }

  function setDarkMode(ativo) {
    // Já está no estado desejado
    if (ativo === isDarkMode()) return;

    if (ativo) aplicarEstilo();
    else document.getElementById(STYLE_ID).remove();

    localStorage.setItem(LS_DARK, ativo ? 'true' : 'false');
    // Reconcilia o fogo roxo. Só roda depois de todos os módulos
    // carregados (settings-ui.js é o último do manifest).
    SIGAAUtils.updateFire();
  }

  window.SIGAAUtils = window.SIGAAUtils || {};
  Object.assign(window.SIGAAUtils, { setDarkMode, isDarkMode });
})();