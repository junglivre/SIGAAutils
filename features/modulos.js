/* =========================================================
   Popup "Módulos" do SIGAA: fecha com Esc ou clicando fora.
   O popup é do próprio SIGAA (PainelModulos, em
   sigaa_base.js); aqui só se aciona o botão de fechar dele.
   Visual em core/modulos.css. Independente.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const NAO_FECHA = '#painel-modulos, .swal2-container, #settings-panel, #button-mode';

  function aberto() {
    const janela = document.getElementById('painel-modulos');
    return janela && getComputedStyle(janela).visibility === 'visible' && janela.offsetWidth ? janela : null;
  }

  function fechar() {
    const janela = aberto();
    const botao = janela && janela.querySelector('.ydlg-close');
    if (botao) botao.click();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest && !e.target.closest(NAO_FECHA)) fechar();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('.swal2-container')) fechar();
  });
})();
