/* =========================================================
   Diálogos do SIGAA utils (SweetAlert2, em lib/).
   SIGAAUtils.avisar(texto) e SIGAAUtils.confirmar(texto)
   devolvem Promise e entram numa fila: um por vez.
   Também atende os alert/confirm do próprio SIGAA, que chegam
   do core/dialogos-pagina.js (world MAIN) por evento.
   O alert nativo trava a página; o modal não. Se o SIGAA
   navegar logo depois do alert, a mensagem fica guardada no
   sessionStorage e reaparece na página seguinte.
   As mensagens entram sempre como texto, nunca como HTML.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const SS_AVISOS = 'sigaa_utils_avisos';
  const TTL_MS = 2 * 60 * 1000;
  let fila = Promise.resolve();

  function comBody() {
    if (document.body) return Promise.resolve();
    return new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
  }

  function abrir(opcoes) {
    const vez = fila.then(comBody).then(() => window.Swal.fire(Object.assign({
      heightAuto: false,
      scrollbarPadding: false,
      reverseButtons: true,
      confirmButtonText: 'OK',
      cancelButtonText: 'Cancelar',
      customClass: { container: 'sigaa-dialogo' },
    }, opcoes)));
    fila = vez.catch(() => {});
    return vez;
  }

  function avisar(texto, opcoes) {
    return abrir(Object.assign({ icon: 'info', text: String(texto) }, opcoes));
  }

  function confirmar(texto, opcoes) {
    return abrir(Object.assign({
      icon: 'question', text: String(texto), showCancelButton: true, confirmButtonText: 'Confirmar',
    }, opcoes)).then((r) => !!r.isConfirmed);
  }

  /* ---------- mensagens do SIGAA ---------- */

  function lerAvisos() {
    try {
      const lista = JSON.parse(sessionStorage.getItem(SS_AVISOS) || '[]');
      return Array.isArray(lista) ? lista.filter((a) => a && Date.now() - a.em < TTL_MS) : [];
    } catch (e) {
      return [];
    }
  }

  function gravarAvisos(lista) {
    try {
      if (lista.length) sessionStorage.setItem(SS_AVISOS, JSON.stringify(lista));
      else sessionStorage.removeItem(SS_AVISOS);
    } catch (e) { /* sem sessionStorage: só não sobrevive à navegação */ }
  }

  function icone(texto) {
    if (/sucesso|conclu[ií]d/i.test(texto)) return 'success';
    if (/erro|inv[aá]lid|obrigat[oó]ri|n[aã]o (foi|[eé]) poss[ií]vel|aten[cç][aã]o|informe|preencha|selecione/i.test(texto)) return 'warning';
    return 'info';
  }

  function mostrarAviso(aviso) {
    avisar(aviso.texto, { icon: icone(aviso.texto) }).then(() => {
      gravarAvisos(lerAvisos().filter((a) => a.id !== aviso.id));
    });
  }

  // preventDefault = "recebi"; sem isso a página usa o diálogo nativo.
  document.addEventListener('sigaa-utils-alerta', (e) => {
    if (typeof e.detail !== 'string') return;
    e.preventDefault();
    const aviso = { id: Date.now() + '-' + Math.random().toString(36).slice(2), texto: e.detail, em: Date.now() };
    gravarAvisos(lerAvisos().concat(aviso));
    mostrarAviso(aviso);
  });

  document.addEventListener('sigaa-utils-confirma', (e) => {
    let pedido = null;
    try { pedido = JSON.parse(e.detail); } catch (err) { return; }
    if (!pedido || typeof pedido.texto !== 'string') return;
    e.preventDefault();
    confirmar(pedido.texto).then((ok) => {
      document.dispatchEvent(new CustomEvent('sigaa-utils-resposta', { detail: JSON.stringify({ id: pedido.id, ok }) }));
    });
  });

  lerAvisos().forEach(mostrarAviso); // ficaram da página anterior

  window.SIGAAUtils = window.SIGAAUtils || {};
  Object.assign(window.SIGAAUtils, { avisar, confirmar });
})();
