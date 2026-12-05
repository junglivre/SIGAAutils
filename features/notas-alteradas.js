/* =========================================================
   Notas alteradas na home do discente.

   O botão da engrenagem dispara uma varredura que usa a mesma
   navegação JSF do chevron "Ver notas" (features/notas-home.js):
   para cada matéria da home, faz os 2 POSTs, lê a tabela de notas
   e guarda um retrato em localStorage.

   A primeira varredura salva a base. As seguintes comparam com a
   base anterior, atualizam a base e gravam o resultado. A tabela
   fica sempre acima de "Componente Curricular" e mostra a última
   varredura; sem varredura, mostra o convite para usar o painel.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const VERSAO = 1;
  const CHAVE_BASE = 'sigaa_utils_notas_base';
  const CHAVE_RESULTADO = 'sigaa_utils_notas_resultado';
  const CHAVE_NOTIF = 'sigaa_utils_notas_notif';
  const CHAVE_SCAN = 'sigaa_utils_notas_scan';
  const ID_PAINEL = 'sigaa-notas-alteradas';
  const ID_STATUS = 'sigaa-notas-scan-status';
  const ID_STATUS_TEXTO = 'sigaa-notas-scan-status-texto';
  const CAMINHO_HOME = /\/portais\/discente\/discente\.jsf$/;
  const TTL_SCAN_MS = 5 * 60 * 1000;

  let varrendo = false;
  let ultimoResultado = null;
  let observer = null;
  let statusTimer = 0;

  function naHome() {
    try {
      if (!CAMINHO_HOME.test(String(location.pathname || ''))) return false;
      // O postback da Turma Virtual mantém o pathname da home; a mesma
      // guarda estrutural do painel-home evita tratar a Turma Virtual como home.
      if (document.getElementById('baseLayout') && document.getElementById('barraEsquerda')) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function lerJson(chave) {
    try {
      const bruto = localStorage.getItem(chave);
      return bruto ? JSON.parse(bruto) : null;
    } catch (e) {
      return null;
    }
  }

  function salvarJson(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      return true;
    } catch (e) {
      return false;
    }
  }

  // Bases/resultados antigos podem ter campos aninhados como strings
  // (JSON dentro de JSON). Desembrulha até 4 níveis antes de consumir.
  function desembrulhar(valor) {
    let atual = valor;
    let niveis = 0;
    while (typeof atual === 'string' && niveis < 4) {
      try {
        atual = JSON.parse(atual);
      } catch (e) {
        break;
      }
      niveis++;
    }
    return atual;
  }

  function normalizarMateria(materia) {
    if (!materia || typeof materia !== 'object') return materia;
    materia.colunas = desembrulhar(materia.colunas);
    materia.parsed = desembrulhar(materia.parsed);
    if (materia.parsed && typeof materia.parsed === 'object') {
      ['cabecalhos', 'colunas', 'avaliacoes', 'linha'].forEach((campo) => {
        if (typeof materia.parsed[campo] === 'string') {
          materia.parsed[campo] = desembrulhar(materia.parsed[campo]);
        }
      });
    }
    return materia;
  }

  function lerBase() {
    let obj = desembrulhar(lerJson(CHAVE_BASE));
    if (!obj || typeof obj !== 'object' || obj.v !== VERSAO) return null;
    obj.materias = desembrulhar(obj.materias);
    if (!Array.isArray(obj.materias) || !obj.materias.length) return null;
    obj.materias = obj.materias.map(normalizarMateria);
    return obj;
  }

  function lerResultado() {
    let obj = desembrulhar(lerJson(CHAVE_RESULTADO));
    if (!obj || typeof obj !== 'object' || obj.v !== VERSAO) return null;
    obj.materias = desembrulhar(obj.materias);
    obj.removidas = desembrulhar(obj.removidas);
    obj.erros = desembrulhar(obj.erros);
    if (!Array.isArray(obj.materias)) obj.materias = [];
    if (!Array.isArray(obj.removidas)) obj.removidas = [];
    if (!Array.isArray(obj.erros)) obj.erros = [];
    obj.materias.forEach((materia) => {
      materia.mudancas = desembrulhar(materia.mudancas);
      if (!Array.isArray(materia.mudancas)) materia.mudancas = [];
      normalizarMateria(materia);
    });
    return obj;
  }

  function temBase() {
    return !!lerBase();
  }

  function aceitouNotificacoes() {
    try { return localStorage.getItem(CHAVE_NOTIF) === 'true'; } catch (e) { return false; }
  }

  function limparFlagScan() {
    try { sessionStorage.removeItem(CHAVE_SCAN); } catch (e) { /* sem sessionStorage */ }
  }

  function lerFlagScan() {
    try {
      const bruto = sessionStorage.getItem(CHAVE_SCAN);
      if (!bruto) return false;
      const quando = Number(bruto);
      if (!quando || Date.now() - quando > TTL_SCAN_MS) {
        sessionStorage.removeItem(CHAVE_SCAN);
        return false;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function formatarData(ts) {
    try {
      return new Date(ts).toLocaleString('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      });
    } catch (e) {
      return String(new Date(ts));
    }
  }

  function rotuloDaColuna(coluna, indice) {
    const rotulo = [coluna.grupo, coluna.sub].filter(Boolean).join(' — ');
    return rotulo || ('Coluna ' + (indice + 1));
  }

  // Retrato comparável de uma tabela lida pelo notas-home.js.
  function snapshot(parsed) {
    if (!parsed || !parsed.linha || !Array.isArray(parsed.colunas)) return null;
    const valores = parsed.linha.celulas.slice(2, 2 + parsed.colunas.length);
    const colunas = parsed.colunas.map((coluna, i) => ({
      rotulo: rotuloDaColuna(coluna, i),
      valor: String(valores[i] || '').trim(),
    })).filter((coluna) => !/(resultado|faltas|situa|sit\.)/i.test(coluna.rotulo));
    return {
      matricula: String(parsed.linha.matricula || ''),
      colunas,
      parsed,
    };
  }

  // Compara o retrato anterior com o atual, coluna a coluna.
  function comparar(anterior, atual) {
    const mudancas = [];
    if (!atual || !Array.isArray(atual.colunas)) return mudancas;

    if (!anterior || !Array.isArray(anterior.colunas)) {
      atual.colunas.forEach((coluna) => {
        mudancas.push({ rotulo: coluna.rotulo, de: '—', para: coluna.valor, novo: true });
      });
      return mudancas;
    }

    const porRotulo = new Map();
    anterior.colunas.forEach((coluna) => porRotulo.set(coluna.rotulo, coluna.valor));
    const usados = new Set();

    atual.colunas.forEach((coluna) => {
      if (!porRotulo.has(coluna.rotulo)) {
        mudancas.push({ rotulo: coluna.rotulo, de: '—', para: coluna.valor, novo: true });
        return;
      }
      const de = porRotulo.get(coluna.rotulo);
      if (de !== coluna.valor) {
        mudancas.push({ rotulo: coluna.rotulo, de, para: coluna.valor });
      }
      usados.add(coluna.rotulo);
    });

    anterior.colunas.forEach((coluna) => {
      if (!usados.has(coluna.rotulo)) {
        mudancas.push({ rotulo: coluna.rotulo, de: coluna.valor, para: '—', removida: true });
      }
    });

    return mudancas;
  }

  function materiaDosFormularios() {
    return Array.from(document.querySelectorAll('form[id^="form_acessarTurmaVirtual"]'))
      .map((form) => {
        const row = form.closest ? form.closest('tr') : null;
        if (!row) return null;
        const desc = row.querySelector('td.descricao') || row.cells[0] || null;
        const nome = String(desc ? desc.textContent : '').replace(/\s+/g, ' ').trim();
        const api = window.SIGAAUtilsNotasHome;
        const mapa = api && typeof api.extrairMapaOnclick === 'function'
          ? api.extrairMapaOnclick(form)
          : null;
        const id = mapa && mapa.frontEndIdTurma ? String(mapa.frontEndIdTurma) : '';
        if (!nome || !id) return null;
        return { form, row, nome, id };
      })
      .filter(Boolean);
  }

  // ---- interface da tabela ----

  function el(tag, classe, texto) {
    const node = document.createElement(tag);
    if (classe) node.className = classe;
    if (texto != null) node.textContent = texto;
    return node;
  }

  function instalarEstilo() {
    if (document.getElementById('notas-alteradas-css')) return;
    const style = document.createElement('style');
    style.id = 'notas-alteradas-css';
    style.textContent = [
      '#sigaa-notas-alteradas { margin: 0 0 14px; padding: 12px 14px; border: 1px solid #c7d4e6; border-radius: 8px; background: #fff; max-width: 100%; box-sizing: border-box; }',
      '#sigaa-notas-alteradas .na-header { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }',
      '#sigaa-notas-alteradas .na-title { margin: 0; font-size: 15px; color: #15428b; }',
      '#sigaa-notas-alteradas .na-data { font-size: 11px; color: #666; }',
      '#sigaa-notas-alteradas .na-table { width: 100%; max-width: 100%; table-layout: fixed; border-collapse: collapse; margin: 4px 0 6px; }',
      '#sigaa-notas-alteradas .na-table th, #sigaa-notas-alteradas .na-table td { border: 1px solid #d7dde5; padding: 6px 8px; font-size: 12.5px; line-height: 1.35; vertical-align: top; text-align: left; }',
      '#sigaa-notas-alteradas .na-table th { background: #eef2f8; color: #15428b; font-size: 12px; }',
      '#sigaa-notas-alteradas .na-table th:first-child { width: 34%; }',
      '#sigaa-notas-alteradas .na-table th:last-child { width: 34px; }',
      '#sigaa-notas-alteradas .na-nome { width: 34%; font-weight: 700; color: #222; }',
      '#sigaa-notas-alteradas .na-mudanca { display: block; margin: 1px 0; }',
      '#sigaa-notas-alteradas .na-mudanca .na-de { color: #b91c1c; text-decoration: line-through; }',
      '#sigaa-notas-alteradas .na-mudanca .na-para { color: #15803d; font-weight: 700; }',
      '#sigaa-notas-alteradas .na-mudanca.na-nova .na-para { color: #1d4ed8; }',
      '#sigaa-notas-alteradas .na-acao { width: 34px; text-align: center; }',
      '#sigaa-notas-alteradas .na-expandir { border: 0; background: none; color: #15428b; cursor: pointer; font-size: 16px; line-height: 1; padding: 2px 4px; }',
      '#sigaa-notas-alteradas .na-expandir:hover { background: #eef2f8; border-radius: 3px; }',
      '#sigaa-notas-alteradas .na-detalhe > td { background: #f7f9fc; padding: 8px 10px; }',
      '#sigaa-notas-alteradas .na-detalhe .notas-home-tabela { max-width: 100%; overflow-x: auto; }',
      '#sigaa-notas-alteradas .na-vazio { font-size: 12.5px; color: #555; padding: 4px 0 2px; }',
      '#sigaa-notas-alteradas .na-erro { margin-top: 4px; font-size: 11.5px; color: #92400e; }',
      '#sigaa-notas-alteradas .na-msg { margin-top: 10px; padding-top: 8px; border-top: 1px solid #e5eaf1; font-size: 12px; color: #555; }',
      '#sigaa-notas-alteradas .na-msg strong { color: #15428b; }',
      '#sigaa-notas-alteradas .na-engrenagem { font-size: 14px; }',
      '#sigaa-notas-scan-status { position: fixed; left: 16px; bottom: 16px; z-index: 2147483647; width: min(360px, 90vw); padding: 10px 12px; border-radius: 8px; background: #1f4e79; color: #fff; font: 12.5px/1.4 system-ui, -apple-system, sans-serif; box-shadow: 0 8px 24px rgba(0,0,0,.25); }',
      '#sigaa-notas-scan-status .na-status-track { height: 6px; margin-top: 7px; border-radius: 999px; background: rgba(255,255,255,.25); overflow: hidden; }',
      '#sigaa-notas-scan-status .na-status-fill { height: 100%; width: 0; border-radius: 999px; background: #8bb8e8; transition: width .2s ease; }',
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  function garantirPainel() {
    if (!naHome()) return null;
    const existente = document.getElementById(ID_PAINEL);
    if (existente) return existente;

    const tabela = document.querySelector('#turmas-lista table')
      || (() => {
        const form = document.querySelector('form[id^="form_acessarTurmaVirtual"]');
        return form && form.closest ? form.closest('table') : null;
      })();
    if (!tabela) return null;

    const painel = el('div', 'na-painel');
    painel.id = ID_PAINEL;
    const lista = document.getElementById('turmas-lista');
    if (lista) {
      lista.insertBefore(painel, lista.firstChild);
    } else if (tabela.parentNode) {
      tabela.parentNode.insertBefore(painel, tabela);
    } else {
      return null;
    }
    return painel;
  }

  function mensagemCta(comBase) {
    const msg = el('div', 'na-msg');
    msg.appendChild(document.createTextNode('Vá na engrenagem '));
    msg.appendChild(el('span', 'na-engrenagem', '⚙'));
    msg.appendChild(document.createTextNode(' e clique em '));
    msg.appendChild(el('strong', null, comBase ? 'Verificar notas alteradas' : 'Salvar notas'));
    msg.appendChild(document.createTextNode(
      comBase ? ' para ver novos resultados.' : ' para criar a primeira varredura.'
    ));
    return msg;
  }

  function tabelaAlteracoes(resultado) {
    const tabela = el('table', 'na-table');
    const thead = document.createElement('thead');
    const trCab = document.createElement('tr');
    ['Matéria', 'Notas alteradas', ''].forEach((texto) => {
      const th = document.createElement('th');
      th.textContent = texto;
      trCab.appendChild(th);
    });
    thead.appendChild(trCab);
    tabela.appendChild(thead);

    const tbody = document.createElement('tbody');
    resultado.materias.forEach((materia) => {
      const tr = el('tr', 'na-materia');
      const tdNome = el('td', 'na-nome', materia.nome
        + (materia.primeiraLeitura ? ' (primeira leitura)' : materia.novo ? ' (nova)' : ''));
      const tdMudancas = el('td', 'na-mudancas');
      (materia.mudancas || []).forEach((mudanca) => {
        const linha = el('div', 'na-mudanca'
          + (mudanca.novo || mudanca.primeiraLeitura ? ' na-nova' : '')
          + (mudanca.removida ? ' na-removida' : ''));
        if (mudanca.primeiraLeitura) {
          linha.appendChild(el('span', 'na-para', 'Primeira leitura desta matéria — notas salvas.'));
          tdMudancas.appendChild(linha);
          return;
        }
        linha.appendChild(el('span', 'na-rotulo', mudanca.rotulo + ': '));
        if (mudanca.novo) {
          linha.appendChild(el('span', 'na-para', mudanca.para || '—'));
          linha.appendChild(document.createTextNode(' (novo)'));
        } else if (mudanca.removida) {
          linha.appendChild(el('span', 'na-de', mudanca.de || '—'));
          linha.appendChild(document.createTextNode(' (removida)'));
        } else {
          linha.appendChild(el('span', 'na-de', mudanca.de || '—'));
          linha.appendChild(document.createTextNode(' → '));
          linha.appendChild(el('span', 'na-para', mudanca.para || '—'));
        }
        tdMudancas.appendChild(linha);
      });

      const tdAcao = el('td', 'na-acao');
      const btn = el('button', 'na-expandir', '▾');
      btn.type = 'button';
      btn.title = 'Ver todas as notas desta matéria';
      btn.setAttribute('aria-expanded', 'false');
      tdAcao.appendChild(btn);
      tr.appendChild(tdNome);
      tr.appendChild(tdMudancas);
      tr.appendChild(tdAcao);
      tbody.appendChild(tr);

      const trDetalhe = el('tr', 'na-detalhe');
      trDetalhe.hidden = true;
      const tdDetalhe = el('td');
      tdDetalhe.colSpan = 3;
      trDetalhe.appendChild(tdDetalhe);
      tbody.appendChild(trDetalhe);

      btn.addEventListener('click', () => {
        const aberto = !trDetalhe.hidden;
        trDetalhe.hidden = aberto;
        btn.setAttribute('aria-expanded', String(!aberto));
        btn.textContent = aberto ? '▾' : '▴';
        if (!aberto && !tdDetalhe.firstChild) {
          if (materia.parsed && window.SIGAAUtilsNotasHome
            && typeof window.SIGAAUtilsNotasHome.montarTabela === 'function') {
            tdDetalhe.appendChild(window.SIGAAUtilsNotasHome.montarTabela(materia.parsed));
          } else {
            tdDetalhe.textContent = 'Não foi possível montar a tabela completa desta matéria.';
          }
        }
      });
    });

    tabela.appendChild(tbody);
    return tabela;
  }

  function renderizar() {
    if (!naHome()) return;
    const painel = garantirPainel();
    if (!painel) return;

    painel.textContent = '';
    const resultado = ultimoResultado || lerResultado();
    const header = el('div', 'na-header');
    header.appendChild(el('h4', 'na-title', 'Notas alteradas'));
    const data = el('span', 'na-data', resultado && resultado.timestamp
      ? 'Última varredura: ' + formatarData(resultado.timestamp)
      : 'Nenhuma varredura ainda');
    header.appendChild(data);
    painel.appendChild(header);

    if (!resultado) {
      painel.appendChild(el('div', 'na-vazio', 'Nenhuma varredura ainda.'));
      painel.appendChild(mensagemCta(temBase()));
      return;
    }

    if (resultado.primeira) {
      if (resultado.salvou === false) {
        painel.appendChild(el('div', 'na-vazio',
          'Nenhuma nota pôde ser lida; a varredura não foi salva.'));
      } else {
        painel.appendChild(el('div', 'na-vazio',
          'Notas salvas em ' + formatarData(resultado.timestamp) + '. A partir de agora, use Verificar notas alteradas para comparar.'));
      }
    } else if (Array.isArray(resultado.materias) && resultado.materias.length) {
      painel.appendChild(tabelaAlteracoes(resultado));
    } else {
      painel.appendChild(el('div', 'na-vazio', 'Nenhuma nota alterada desde a última varredura.'));
    }

    if (Array.isArray(resultado.removidas) && resultado.removidas.length) {
      painel.appendChild(el('div', 'na-erro',
        'Saíram da lista: ' + resultado.removidas.map((m) => m.nome).join(', ')));
    }
    if (Array.isArray(resultado.erros) && resultado.erros.length) {
      painel.appendChild(el('div', 'na-erro',
        'Não foi possível ler: ' + resultado.erros.map((m) => m.nome).join(', ')));
    }

    painel.appendChild(mensagemCta(temBase()));
  }

  function status(texto, progresso) {
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = 0; }
    let caixa = document.getElementById(ID_STATUS);
    if (!caixa) {
      caixa = document.createElement('div');
      caixa.id = ID_STATUS;
      caixa.setAttribute('role', 'status');
      const textoEl = document.createElement('div');
      textoEl.id = ID_STATUS_TEXTO;
      const trilha = el('div', 'na-status-track');
      const preenchida = el('div', 'na-status-fill');
      trilha.appendChild(preenchida);
      caixa.appendChild(textoEl);
      caixa.appendChild(trilha);
      (document.documentElement || document.body).appendChild(caixa);
    }
    const textoEl = document.getElementById(ID_STATUS_TEXTO);
    if (textoEl) textoEl.textContent = texto;
    const preenchida = caixa.querySelector('.na-status-fill');
    if (preenchida) {
      const pct = Math.max(0, Math.min(1, Number(progresso) || 0));
      preenchida.style.width = Math.round(pct * 100) + '%';
    }
  }

  function removerStatus() {
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = 0; }
    const caixa = document.getElementById(ID_STATUS);
    if (caixa && typeof caixa.remove === 'function') caixa.remove();
  }

  function agendarRemocaoStatus(ms) {
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusTimer = 0;
      removerStatus();
    }, ms);
  }

  function notificar(mensagem) {
    const runtime = (typeof chrome !== 'undefined' && chrome.runtime) ? chrome.runtime : null;
    if (!runtime || !runtime.id || typeof runtime.sendMessage !== 'function') return false;
    try {
      runtime.sendMessage({ tipo: 'sigaa-utils-notas', mensagem });
      return true;
    } catch (e) {
      return false;
    }
  }

  function mensagemDoResultado(resultado) {
    if (resultado.primeira) {
      if (resultado.salvou === false) {
        return 'Nenhuma nota pôde ser lida; a varredura não foi salva.';
      }
      return 'Notas salvas. A partir de agora, use Verificar notas alteradas para comparar.';
    }
    if (Array.isArray(resultado.materias) && resultado.materias.length) {
      const nomes = resultado.materias.map((m) => m.nome);
      const resumo = nomes.slice(0, 3).join(', ') + (nomes.length > 3 ? '…' : '');
      const erros = resultado.erros && resultado.erros.length
        ? ' (' + resultado.erros.length + ' matéria(s) não lidas)'
        : '';
      return resultado.materias.length
        + (resultado.materias.length === 1 ? ' matéria com notas alteradas: ' : ' matérias com notas alteradas: ')
        + resumo + erros + '.';
    }
    const erros = resultado.erros && resultado.erros.length
      ? ' ' + resultado.erros.length + ' matéria(s) não puderam ser lidas.'
      : '';
    return 'Nenhuma nota alterada desde a última varredura.' + erros;
  }

  async function varrer() {
    if (varrendo) return null;
    if (!naHome()) return null;
    const api = window.SIGAAUtilsNotasHome;
    if (!api || typeof api.enfileirar !== 'function' || typeof api.buscarNotas !== 'function') return null;

    const itens = materiaDosFormularios();
    if (!itens.length) {
      status('Nenhuma matéria encontrada na home.', 1);
      agendarRemocaoStatus(6000);
      return null;
    }

    varrendo = true;
    const baseAnterior = lerBase();
    const basePorId = new Map();
    const basePorNome = new Map();
    if (baseAnterior) {
      (baseAnterior.materias || []).forEach((materia) => {
        basePorId.set(materia.id, materia);
        basePorNome.set(materia.nome, materia);
      });
    }

    const atuais = [];
    const materias = [];
    const erros = [];
    let anterior = baseAnterior;
    let primeira = !baseAnterior || !(baseAnterior.materias || []).length;
    let matriculaAtual = '';

    try {
      for (let i = 0; i < itens.length; i++) {
        const item = itens[i];
        status('Lendo ' + (i + 1) + '/' + itens.length + ': ' + item.nome, i / itens.length);

        let resposta;
        try {
          resposta = await api.enfileirar(() => api.buscarNotas(item.form));
        } catch (e) {
          resposta = { ok: false, motivo: 'fetch_erro' };
        }
        if (!resposta || !resposta.ok) {
          erros.push({ id: item.id, nome: item.nome });
          continue;
        }

        let parsed = null;
        try {
          const doc = new DOMParser().parseFromString(resposta.html, 'text/html');
          parsed = api.parsearTabelaNotas(doc);
        } catch (e) {
          parsed = null;
        }
        const retrato = snapshot(parsed);
        const registro = retrato || { matricula: '', colunas: [], parsed: null };

        if (!matriculaAtual) matriculaAtual = registro.matricula;
        if (anterior && anterior.matricula && matriculaAtual
          && String(anterior.matricula) !== String(matriculaAtual)) {
          // outro aluno no mesmo navegador: não compare com a base antiga
          anterior = null;
          primeira = true;
        }

        atuais.push({ id: item.id, nome: item.nome, ...registro });

        if (!primeira) {
          const antes = basePorId.get(item.id) || basePorNome.get(item.nome);
          if (!antes) {
            // primeira leitura desta matéria (inclusive quando a 1ª varredura
            // falhou nela): não despeje todas as colunas como "novo".
            materias.push({
              id: item.id,
              nome: item.nome,
              novo: true,
              primeiraLeitura: true,
              mudancas: [{ primeiraLeitura: true }],
              parsed: registro.parsed,
            });
          } else {
            const mudancas = comparar(antes, registro);
            if (mudancas.length) {
              materias.push({
                id: item.id,
                nome: item.nome,
                novo: false,
                mudancas,
                parsed: registro.parsed,
              });
            }
          }
        }
      }

      const salvou = atuais.length > 0;
      const idsAtuais = new Set(itens.map((item) => item.id));
      const nomesAtuais = new Set(itens.map((item) => item.nome));
      const removidas = primeira || !anterior
        ? []
        : (anterior.materias || [])
          .filter((materia) => !idsAtuais.has(materia.id) && !nomesAtuais.has(materia.nome))
          .map((materia) => ({ id: materia.id, nome: materia.nome }));

      const timestamp = Date.now();
      const resultado = {
        v: VERSAO,
        timestamp,
        baseTimestamp: baseAnterior ? baseAnterior.timestamp : null,
        primeira,
        salvou,
        materias,
        removidas,
        erros,
      };

      ultimoResultado = resultado;
      salvarJson(CHAVE_RESULTADO, resultado);

      if (salvou) {
        const mapaBase = new Map(atuais.map((materia) => [materia.id, materia]));
        if (!primeira && baseAnterior) {
          const idsErros = new Set(erros.map((erro) => erro.id));
          (baseAnterior.materias || []).forEach((materia) => {
            if (idsErros.has(materia.id) && !mapaBase.has(materia.id)) {
              mapaBase.set(materia.id, materia);
            }
          });
        }
        salvarJson(CHAVE_BASE, {
          v: VERSAO,
          timestamp,
          matricula: matriculaAtual || (baseAnterior && baseAnterior.matricula) || '',
          materias: Array.from(mapaBase.values()),
        });
      }

      renderizar();
      try { document.dispatchEvent(new CustomEvent('sigaa-utils-notas-atualizadas')); } catch (e) { /* sem CustomEvent */ }
      if (aceitouNotificacoes()) notificar(mensagemDoResultado(resultado));

      status('Verificação concluída.', 1);
      agendarRemocaoStatus(6000);
      return resultado;
    } catch (e) {
      status('Não foi possível concluir a verificação de notas.', 1);
      agendarRemocaoStatus(8000);
      return null;
    } finally {
      varrendo = false;
    }
  }

  function iniciarVarredura() {
    limparFlagScan();
    if (varrendo) return false;
    if (!naHome()) return false;
    varrer().catch(() => { /* o status já cobre o erro */ });
    return true;
  }

  function observarPainel() {
    if (observer || !window.MutationObserver) return;
    const alvo = document.getElementById('conteudo') || document.body;
    if (!alvo) return;
    observer = new MutationObserver(() => {
      if (!document.getElementById(ID_PAINEL)) {
        garantirPainel();
        renderizar();
      }
    });
    observer.observe(alvo, { childList: true, subtree: true });
  }

  function init() {
    if (!naHome()) return;
    instalarEstilo();
    garantirPainel();
    renderizar();
    observarPainel();
    if (lerFlagScan()) {
      limparFlagScan();
      setTimeout(iniciarVarredura, 0);
    }
  }

  window.SIGAAUtilsNotasAlteradas = {
    VERSAO,
    CHAVES: {
      base: CHAVE_BASE,
      resultado: CHAVE_RESULTADO,
      notificacao: CHAVE_NOTIF,
      scan: CHAVE_SCAN,
    },
    ID_PAINEL,
    ID_STATUS,
    ID_STATUS_TEXTO,
    naHome,
    temBase,
    lerBase,
    lerResultado,
    salvarJson,
    lerFlagScan,
    limparFlagScan,
    snapshot,
    comparar,
    rotuloDaColuna,
    formatarData,
    mensagemDoResultado,
    materiaDosFormularios,
    garantirPainel,
    renderizar,
    status,
    removerStatus,
    notificar,
    varrer,
    iniciarVarredura,
    estaVarrendo: () => varrendo,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
