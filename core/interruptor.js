/* =========================================================
   Interruptor geral do SIGAA utils.
   Roda em document_start (antes da primeira pintura) e marca
   o <html> com a classe sigaa-utils-ativo — o core/style.css
   só aplica os ajustes do próprio SIGAA sob essa classe.
   Com a chave sigaa_utils_desativado = 'true' (checkbox
   "Desativar SIGAAutils" da engrenagem) nada é marcado e todos
   os módulos saem antes de tocar na página; só o botão ⚙ e o
   painel continuam, para poder reativar.
   Fora do namespace: roda antes dos módulos.
   ========================================================= */
(function () {
  'use strict';

  try {
    if (localStorage.getItem('sigaa_utils_desativado') === 'true') return;
  } catch (e) {
    // sem localStorage: segue ativo (padrão)
  }
  const root = document.documentElement;
  if (root) root.classList.add('sigaa-utils-ativo');
})();
