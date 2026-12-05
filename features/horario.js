/* =========================================================
   Horários acadêmicos — mostra o horário das aulas na home.
   Independente (não usa SIGAAUtils). Lê content/horarios/index.json
   (gerado por tools/horarios/fatiar_horarios.py) e injeta, acima de
   #noticias-portal, um bloco com <select> (turma), dois botões
   externos (horários acadêmicos e Central de Eventos) + <img>
   (imagem fatiada do PDF). A turma escolhida fica salva em
   localStorage (sigaa_utils_horario_turma) e é restaurada na
   próxima carga. Preciso do web_accessible_resources no
   manifest para as imagens e o índice.
   ========================================================= */
(() => {
  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const ALVO = document.getElementById('noticias-portal');
  if (!ALVO || document.getElementById('horario-portal')) return;

  const botao_redirect_horarios = document.createElement('button');
  botao_redirect_horarios.textContent = 'Abrir Horários Academicos ↗';
  botao_redirect_horarios.onclick = () => {
    window.open("https://concordia.ifc.edu.br/horarios-academicos/");
  }
  botao_redirect_horarios.id = "horarios-academicos-button";

  const botao_eventos = document.createElement('button');
  botao_eventos.textContent = 'Abrir página de Eventos IFC ↗';
  botao_eventos.onclick = () => {
    window.open("https://centraldeeventos.ifc.edu.br/participante/home/");
  }
  botao_eventos.id = "eventos-ifc-button";

  const acoes = document.createElement('div');
  acoes.className = 'horario-acoes';

  const CHAVE_TURMA = 'sigaa_utils_horario_turma';

  const div = document.createElement('div');
  div.id = 'horario-portal';
  const select = document.createElement('select');
  const img = document.createElement('img');
  img.alt = 'Horário das aulas';
  img.loading = 'lazy';

  const css = document.createElement('style');
  css.id = 'horario-css';
  css.textContent = `
    #horario-portal { background: #fff; border: 1px solid #c9c9c9; border-radius: 6px;
      padding: 10px; margin: 15px 0; }
    #horario-portal select { max-width: 100%; font-size: 13px; padding: 4px 6px; }
    #horario-portal .horario-acoes { display: inline-flex; flex-wrap: nowrap; align-items: stretch;
      gap: 6px; margin-left: 6px; vertical-align: middle; white-space: nowrap; }
    #horario-portal .horario-acoes button { cursor: pointer; }
    #horario-portal img { display: block; max-width: 100%; height: auto; margin-top: 8px; }`;

  document.head.appendChild(css);
  ALVO.parentNode.insertBefore(div, ALVO);
  div.appendChild(select);
  acoes.appendChild(botao_redirect_horarios);
  acoes.appendChild(botao_eventos);
  div.appendChild(acoes);
  div.appendChild(img);

  let turmas = [];
  fetch(chrome.runtime.getURL('content/horarios/index.json'))
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(lista => {
      turmas = lista;
      if (!turmas.length) throw new Error('índice vazio');
      const nenhum = document.createElement('option');
      nenhum.value = '';
      nenhum.textContent = '--- Nenhum ---';
      select.appendChild(nenhum);
      for (const t of turmas) {
        const op = document.createElement('option');
        op.value = t.turma;
        op.textContent = t.turma;
        select.appendChild(op);
      }
      const salva = localStorage.getItem(CHAVE_TURMA);
      // '' (Nenhum) é estado válido; turma inexistente (PDF trocado) -> 1ª do índice
      select.value = salva === ''
        ? ''
        : turmas.some(t => t.turma === salva) ? salva : turmas[0].turma;
      aplicar();
    })
    .catch(() => div.parentNode && div.remove()); // sem índice, sem bloco

  function aplicar() {
    if (select.value === '') {
      img.src = '';
      img.style.display = 'none';
    } else {
      const t = turmas.find(x => x.turma === select.value);
      if (!t) return;
      img.src = chrome.runtime.getURL('content/horarios/fotos/' + t.arquivo);
      img.style.display = 'block';
    }
    localStorage.setItem(CHAVE_TURMA, select.value);
  }

  select.addEventListener('change', aplicar);
})();