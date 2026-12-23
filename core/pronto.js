/* =========================================================
   Último script da lista: o layout novo já está montado.
   Avisa o core/carregamento.js para tirar a tela de abertura.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  if (window.SIGAAUtilsCarregando) window.SIGAAUtilsCarregando.pronto();
})();
