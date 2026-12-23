/* =========================================================
   Destaque de notas nos boletins do SIGAA utils.
   Pinta as notas (classe .nota), as faltas (penúltima nota
   de cada linha — marcação .nota por engano do SIGAA) e a
   situação (última nota) em cada linha da tabela. Na home,
   esconde o bloco #noticias-portal quando não há notícias.
   As cores ficam no core/style.css sob html.sigaa-melhor-boletim;
   a opção "Exibir melhor boletim" da engrenagem liga/desliga.
   Módulo independente: não usa SIGAAUtils, roda sozinho.
   Registrado no manifest.json (document_idle).
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  function init() {
    // Home: esconde o bloco de notícias quando não há nada cadastrado
    // (finge de destaque com o texto "Não há notícias cadastradas").
    const noticias = document.getElementById('noticias-portal');
    if (noticias && noticias.textContent.includes('N\u00e3o h\u00e1 not\u00edcias cadastradas')) {
      noticias.style.display = 'none';
    }

    // Notas: verde (8 e 9), laranja, tomate, ameixa (10).
    // A cor é aplicada pelo core/style.css sob html.sigaa-melhor-boletim;
    // a engrenagem liga/desliga essa classe.
    document.querySelectorAll('.nota').forEach((element) => {
      let cor = 'lime';
      const nota = Number(element.textContent.trim().replace(',', '.')); // o SIGAA usa vírgula

      if (nota < 6) {
        cor = 'tomato';
      } else if (nota < 8) {
        cor = 'orange';
      } else if (nota === 10) {
        cor = 'plum';
      }

      element.style.setProperty('--sigaa-nota-cor', cor);
    });

    // Faltas: penúltima nota de cada linha (classe .nota por engano do SIGAA).
    // Gradiente RGB verde (0 faltas) → vermelho (FALTAS_MAX faltas).
    const FALTAS_MAX = 25; // ponytail: ~25% de faltas numa disciplina de 80 aulas; ajuste se precisar
    document.querySelectorAll('tr').forEach((tr) => {
      const notas = tr.querySelectorAll('.nota');
      if (notas.length < 2) return;
      const faltas = Number(notas[notas.length - 2].textContent);
      if (Number.isNaN(faltas)) return;
      const t = Math.min(faltas / FALTAS_MAX, 1);
      notas[notas.length - 2].style.setProperty(
        '--sigaa-nota-cor',
        `rgb(${Math.round(255 * t)}, ${Math.round(255 * (1 - t))}, 0)`
      );
    });

    // Situação (última nota da linha): primeiro caractere "R" (REP/REC/REPF...)
    // → vermelho; qualquer outra (APR, APRN, APC...) → verde.
    document.querySelectorAll('tr').forEach((tr) => {
      const notas = tr.querySelectorAll('.nota');
      if (notas.length < 1) return;
      const situacao = notas[notas.length - 1];
      const s = situacao.textContent.trim();
      situacao.style.setProperty('--sigaa-nota-cor', s.charAt(0) === 'R' ? 'tomato' : 'lime');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();