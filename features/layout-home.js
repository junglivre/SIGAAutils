/* =========================================================
   Layout da home do discente em largura total.
   Move #turmas-portal, #participantes, #formAtividades e
   #forum-portal para um wrapper #sigaa-full depois de
   #noticias-portal, deixando horário/notícias à esquerda e
   Dados Institucionais à direita no topo. O wrapper compensa
   o margin-right:310px do #main-docente e limpa o float.
   Módulo independente: não usa SIGAAUtils, roda sozinho.
   Registrado no manifest.json (document_idle).
   ========================================================= */
(function () {
  'use strict';

  function init() {
    if (!/\/portais\/discente\//.test(location.pathname)) return;
    if (document.getElementById('sigaa-full')) return;

    const main = document.getElementById('main-docente');
    const noticias = document.getElementById('noticias-portal');
    if (!main || !noticias || !document.getElementById('turmas-portal') || !document.getElementById('perfil-docente')) return;

    const full = document.createElement('div');
    full.id = 'sigaa-full';
    noticias.insertAdjacentElement('afterend', full);

    ['turmas-portal', 'participantes', 'formAtividades', 'forum-portal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) full.appendChild(el);
    });

    const style = document.createElement('style');
    style.id = 'sigaa-layout-css';
    style.textContent = [
      '#main-docente > #sigaa-full { clear: both; width: calc(100% + 310px); margin-top: 16px; }',
      '#main-docente > #sigaa-full > .simple-panel,',
      '#main-docente > #sigaa-full > #formAtividades > .simple-panel { margin-left: 0; margin-right: 0; }',
      '#main-docente > #sigaa-full > #turmas-portal { margin-top: 0; }',
    ].join(' ');
    document.head.appendChild(style);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
