/* =========================================================
   Layout da home do discente: #turmas-portal fica na coluna
   esquerda (674px) com o h4 "Turmas do Semestre" e o
   table.subFormulario (Últimas Atualizações + rotator). A
   tabela de matérias e os dois span.mais (incluindo o link
   "Ver turmas anteriores") vão para um #turmas-lista
   full-width, dentro do wrapper #sigaa-full inserido logo
   depois do #turmas-portal. O wrapper também recebe
   #participantes, #formAtividades e #forum-portal, compensa o
   margin-right:310px do #main-docente e limpa o float. Sem a
   segunda tabela, nada é criado e o portal fica intacto.
   Módulo independente: não usa SIGAAUtils, roda sozinho.
   Registrado no manifest.json (document_idle).
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  function init() {
    if (!/\/portais\/discente\/discente\.jsf$/.test(location.pathname)) return;
    if (document.getElementById('sigaa-full')) return;

    const main = document.getElementById('main-docente');
    const turmas = document.getElementById('turmas-portal');
    if (!main || !turmas || !document.getElementById('perfil-docente')) return;

    // Filho direto: a 1ª <table> é o subFormulario do rotator e há outras aninhadas.
    const tabela = Array.from(turmas.children).find(
      (el) => el.tagName === 'TABLE' && !el.classList.contains('subFormulario')
    );
    if (!tabela) return;

    const full = document.createElement('div');
    full.id = 'sigaa-full';
    turmas.insertAdjacentElement('afterend', full);

    const lista = document.createElement('div');
    lista.id = 'turmas-lista';
    lista.className = 'simple-panel';
    full.appendChild(lista);
    lista.appendChild(tabela);

    // São dois spans: um vazio antes e o do link "Ver turmas anteriores".
    Array.from(turmas.querySelectorAll('span.mais')).forEach((span) => lista.appendChild(span));

    ['participantes', 'formAtividades', 'forum-portal'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) full.appendChild(el);
    });

    const style = document.createElement('style');
    style.id = 'sigaa-layout-css';
    style.textContent = [
      '#main-docente > #sigaa-full { clear: both; width: calc(100% + 310px); margin-top: 16px; }',
      '#turmas-lista { margin-top: 0; }',
      '#turmas-lista > table { width: 100%; }',
      '#turmas-lista .descricao { width: 60%; font-size: 0.9em; }',
      '#turmas-lista .info { padding: 1px 2px 3px; }',
      '#main-docente > #sigaa-full > .simple-panel,',
      '#main-docente > #sigaa-full > #formAtividades > .simple-panel { margin-left: 0; margin-right: 0; }',
    ].join(' ');
    document.head.appendChild(style);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
