/* =========================================================
   Silencia o alerta de sessão expirada do SIGAA.
   /sigaa/expirada.jsp responde com um script inline:
     alert('Sua sessão foi expirada...');
     document.location.href = '/sigaa?modo=classico';
   Este content script roda em world:"MAIN" + document_start
   (manifest.json) para trocar window.alert ANTES do inline.
   Só a mensagem de sessão expirada é suprimida; os demais
   alertas (ex.: versão do SIGAA) continuam. O redirecionamento
   da página não é alterado.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const original = window.alert;
  window.alert = function (msg) {
    if (typeof msg === 'string' && /sess[aã]o foi expirada/i.test(msg) && /autenticar-se novamente/i.test(msg)) {
      return;
    }
    return original.apply(window, arguments);
  };
})();
