/* =========================================================
   Notas na home do discente: chevron "Ver notas" por matéria.
   Reescreve a navegação JSF da home em 2 POSTs (fetch
   same-origin): abrir Turma Virtual -> Ver Notas, e injeta
   a tabela de notas abaixo da linha da matéria, com cabeçalho
   de 2 níveis (grupos + sub-cabeçalhos do #trAval), o bloco
   "Andamento das Aulas" (extraído do 1º POST) e o banner de
   aprovação (soma das médias parciais; 18 pontos passa) acima.
   Módulo independente: não usa SIGAAUtils, roda sozinho.
   Registrado no manifest.json (document_idle).
   ========================================================= */
(function () {
  'use strict';

  // Um POST por vez: o POST1 muda a "turma selecionada" da sessão
  // no servidor; flows paralelos misturariam as respostas.
  // ponytail: fila global simples; se um flow travar, o próximo
  // espera — aceitável, são 16 matérias no máximo.
  let fila = Promise.resolve();
  const cache = new Map(); // frontEndIdTurma -> resultado (2º ciclo não refaz os POSTs)
  let viewStatePost1 = ''; // ViewState devolvido pelo último POST 1 (reuso no lote)

  function extrairMapaOnclick(form) {
    const a = form.querySelector('a');
    const onclick = a && a.getAttribute('onclick');
    if (!onclick) return null;
    const mapa = {};
    const re = /'([^']+)':'([^']+)'/g;
    let m;
    while ((m = re.exec(onclick)) !== null) mapa[m[1]] = m[2];
    return Object.keys(mapa).length ? mapa : null;
  }

  function postForm(url, params) {
    const body = new URLSearchParams();
    Object.keys(params).forEach((k) => body.append(k, params[k]));
    return fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    }).then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
  }

  // Serializa qualquer fluxo que use a mesma turma selecionada na sessão.
  // A varredura em lote usa isto para não cruzar com um clique no chevron.
  function enfileirar(tarefa) {
    const p = fila.then(tarefa);
    fila = p.then(() => {}, () => {});
    return p;
  }

  function buscarNotas(form) {
    const mapa = extrairMapaOnclick(form);
    if (!mapa) return Promise.resolve({ ok: false, motivo: 'link_turma_nao_encontrado' });
    const action = form.getAttribute('action') || '';
    // O jsfcljs real submete o form inteiro + os params do onclick.
    // Sem o javax.faces.ViewState o JSF não processa o comando e só
    // re-renderiza a home — por isso os hidden inputs vão junto.
    const params = Object.assign({}, mapa);
    form.querySelectorAll('input[type="hidden"]').forEach((inp) => {
      const nome = inp.getAttribute('name');
      if (nome) params[nome] = inp.getAttribute('value') || '';
    });
    // O lote reusa o mesmo form; o ViewState da home pode ser consumido no
    // primeiro POST. Usa o token devolvido pelo POST 1 anterior quando houver.
    const usouViewState = !!viewStatePost1;
    if (viewStatePost1) params['javax.faces.ViewState'] = viewStatePost1;
    return postForm(action, params)
      .then((html1) => {
        const doc1 = new DOMParser().parseFromString(html1, 'text/html');
        const vs1 = doc1.querySelector('input[name="javax.faces.ViewState"]');
        if (!vs1) throw { motivo: 'viewstate_nao_encontrado' };
        viewStatePost1 = vs1.getAttribute('value') || '';
        const andamento = parsearAndamento(doc1);
        const links = Array.from(doc1.querySelectorAll('a'));
        const verNotas = links.find((l) => /Ver\s+Notas/i.test(l.textContent || ''));
        if (!verNotas) throw { motivo: 'ver_notas_nao_encontrado' };
        // O link "Ver Notas" carrega jsfcljs com o formMenu: extrai
        // os params do onclick (ex.: formMenu:j_id_...=formMenu:j_id_...)
        const onclick2 = verNotas.getAttribute('onclick') || '';
        const params2 = {};
        const re2 = /'([^']+)':'([^']+)'/g;
        let m2;
        while ((m2 = re2.exec(onclick2)) !== null) params2[m2[1]] = m2[2];
        if (!params2['formMenu']) params2['formMenu'] = 'formMenu';
        params2['javax.faces.ViewState'] = vs1.getAttribute('value');
        return postForm('/sigaa/ava/index.jsf', params2)
          .then((html2) => ({ ok: true, html: html2, andamento }));
      })
      .catch((e) => {
        const motivo = (e && e.motivo) || 'fetch_erro';
        if (motivo === 'ver_notas_nao_encontrado' && usouViewState) {
          // O token do POST 1 anterior não serve para esta turma: volta ao
          // ViewState da página e tenta uma vez.
          viewStatePost1 = '';
          return buscarNotas(form);
        }
        return { ok: false, motivo };
      });
  }

  function parsearTabelaNotas(doc) {
    const tabela = doc.querySelector('div.notas > table.tabelaRelatorio');
    if (!tabela) return null;
    const trs = tabela.querySelectorAll('tr');
    if (!trs.length) return null;

    // 1ª tr: grupos com colspan (Matrícula, Nome, Trimestre 1, ...)
    const ths = trs[0].querySelectorAll('th');
    const cabecalhos = Array.from(ths).map((th) => (th.textContent || '').trim());
    const gruposCompletos = [];
    Array.from(ths).forEach((th) => {
      const label = (th.textContent || '').trim();
      const n = Math.max(1, parseInt(th.getAttribute('colspan') || '1', 10) || 1);
      for (let k = 0; k < n; k++) gruposCompletos.push(label);
    });

    // 2ª tr (#trAval): sub-cabeçalhos + hidden inputs abrevAval/denAval/pesoAval
    const trAval = Array.from(trs).find((tr) => tr.id === 'trAval') || null;
    const avaliacoes = [];
    let subCompletos = [];
    let temSubcabecalho = false;
    if (trAval) {
      const subThs = trAval.querySelectorAll('th');
      const subs = Array.from(subThs).map((th) => (th.textContent || '').trim());
      subThs.forEach((th, i) => {
        const n = Math.max(1, parseInt(th.getAttribute('colspan') || '1', 10) || 1);
        for (let k = 0; k < n; k++) subCompletos.push(subs[i] || '');
      });
      temSubcabecalho = subCompletos.some(Boolean);

      const inputs = trAval.querySelectorAll('input[type="hidden"]');
      const porId = {};
      Array.from(inputs).forEach((inp) => {
        const m = /^(abrevAval|denAval|pesoAval)_(.+)$/.exec(inp.getAttribute('id') || '');
        if (m) {
          porId[m[2]] = porId[m[2]] || {};
          porId[m[2]][m[1] === 'abrevAval' ? 'abrev' : m[1] === 'denAval' ? 'den' : 'peso'] =
            inp.getAttribute('value') || '';
        }
      });
      Object.keys(porId).forEach((id) => avaliacoes.push(porId[id]));
    }

    // 1ª tr do tbody: célula 0 = matrícula, 1 = nome, restante = notas etc.
    const tds = tabela.querySelectorAll('tbody tr td');
    const celulas = Array.from(tds).map((td) => (td.textContent || '').trim());
    const linha = celulas.length
      ? { matricula: celulas[0], nome: celulas[1] || '', celulas }
      : null;

    if (!linha) return { cabecalhos, colunas: [], avaliacoes, linha: null, temSubcabecalho };

    // Descarta as 3 últimas (Resultado/Faltas/Sit.) só quando há mais de 3
    // células — o modo "notas ocultas" pode encurtar a linha.
    const todas = linha.celulas.slice(2);
    const valores = todas.length > 3 ? todas.slice(0, -3) : todas;
    const colunas = valores.map((_, i) => {
      const idx = i + 2;
      const grupo = gruposCompletos[idx] || '';
      const sub = temSubcabecalho
        ? (subCompletos[idx] || '')
        : ((avaliacoes[i] && avaliacoes[i].abrev) || '');
      return { grupo, sub, inicio: i === 0 || grupo !== gruposCompletos[idx - 1] };
    });

    return { cabecalhos, colunas, avaliacoes, linha, temSubcabecalho };
  }

  // O 1º POST (Turma Virtual) traz o painel "Andamento das Aulas" na
  // coluna direita: "Aulas (Ministradas/Total): 77 / 80" e a barra.
  function parsearAndamento(doc) {
    if (!doc || typeof doc.querySelectorAll !== 'function') return null;
    let paineis = [];
    try {
      paineis = Array.from(doc.querySelectorAll('.rich-stglpanel'));
    } catch (e) {
      return null;
    }
    const painel = paineis.find((p) => /Andamento das Aulas/i.test(p.textContent || ''));
    if (!painel) return null;

    const m = /Aulas\s*\(Ministradas\/Total\):\s*(\d+)\s*\/\s*(\d+)/i.exec(painel.textContent || '');
    if (!m) return null;
    const ministradas = Number(m[1]);
    const total = Number(m[2]);

    let percentual = null;
    let rotulo = '';
    let barra = null;
    try {
      barra = painel.querySelector ? painel.querySelector('.progress-bar') : null;
    } catch (e) {
      barra = null;
    }
    if (barra) {
      try {
        rotulo = (barra.textContent || '').trim();
        const wm = /width:\s*([\d.,]+)%/.exec(barra.getAttribute('style') || '');
        if (wm) percentual = Number(wm[1].replace(',', '.'));
        if (percentual === null) {
          const pm = /([\d.,]+)%/.exec(rotulo);
          if (pm) percentual = Number(pm[1].replace(',', '.'));
        }
      } catch (e) {
        percentual = null;
        rotulo = '';
      }
    }
    if (percentual === null && total > 0) percentual = (ministradas / total) * 100;
    if (!Number.isFinite(percentual)) percentual = 0;
    if (!rotulo) rotulo = Math.floor(percentual) + '%';
    return { ministradas, total, percentual, rotulo };
  }

  function parsearNota(texto) {
    const t = (texto || '').trim();
    if (!t || t === '--' || t === '-') return null;
    const n = Number(t.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }

  function classificarNota(texto) {
    const n = parsearNota(texto);
    if (n === null) return '';
    if (n === 10) return 'nh-n10';
    if (n < 6) return 'nh-n6';
    if (n < 8) return 'nh-n8';
    return 'nh-nok';
  }

  // A soma das 3 médias parciais (0–10 cada) precisa chegar a 18
  // (média 6,0). "Cerca de" porque arredonda o que falta p/ cima.
  function calcularAprovacao(parsed) {
    if (!parsed || !parsed.linha || !parsed.colunas) return null;
    const valores = parsed.linha.celulas.slice(2, 2 + parsed.colunas.length);
    let soma = 0;
    let encontrados = 0;
    parsed.colunas.forEach((c, i) => {
      if (!/m[eé]dia\s+parcial/i.test(c.grupo || '')) return;
      const n = parsearNota(valores[i]);
      if (n === null) return;
      soma += n;
      encontrados++;
    });
    if (!encontrados) return null;

    const passou = soma >= 18;
    const faltam = Math.ceil(Math.max(0, 18 - soma) * 10) / 10;
    const textoFaltam = Number.isInteger(faltam)
      ? String(faltam)
      : faltam.toFixed(1).replace('.', ',');
    return {
      soma,
      passou,
      faltam,
      mensagem: passou
        ? 'Parabéns! Você passou nessa matéria'
        : 'Faltam cerca de ' + textoFaltam + ' ' + (faltam === 1 ? 'ponto' : 'pontos') + ' para passar nessa matéria',
    };
  }

  function montarTabela(parsed) {
    const wrap = document.createElement('div');
    wrap.className = 'notas-home-tabela';
    const table = document.createElement('table');
    table.className = 'nh-table';

    const valores = parsed.linha.celulas.slice(2, 2 + parsed.colunas.length);
    const colunas = parsed.colunas;
    const temMedia = colunas.some((c) => /m[eé]dia\s+parcial/i.test(c.grupo));

    const thead = document.createElement('thead');
    if (parsed.temSubcabecalho) {
      const grupos = [];
      colunas.forEach((c) => {
        const last = grupos[grupos.length - 1];
        if (last && last.grupo === c.grupo) last.items.push(c);
        else grupos.push({ grupo: c.grupo, items: [c] });
      });
      const row1 = document.createElement('tr');
      const row2 = document.createElement('tr');
      grupos.forEach((g) => {
        const span = g.items.length;
        const semSub = span === 1 && !g.items[0].sub;
        const th1 = document.createElement('th');
        th1.textContent = g.grupo;
        th1.colSpan = span;
        if (semSub) th1.rowSpan = 2;
        if (g.items[0].inicio) th1.className = 'nh-gstart';
        row1.appendChild(th1);
        if (!semSub) {
          g.items.forEach((c, i) => {
            const th2 = document.createElement('th');
            th2.textContent = c.sub;
            if (i === 0 && c.inicio) th2.className = 'nh-gstart';
            row2.appendChild(th2);
          });
        }
      });
      thead.appendChild(row1);
      thead.appendChild(row2);
    } else {
      const row = document.createElement('tr');
      colunas.forEach((c) => {
        const th = document.createElement('th');
        th.textContent = c.sub || c.grupo || '—';
        if (c.inicio) th.className = 'nh-gstart';
        row.appendChild(th);
      });
      thead.appendChild(row);
    }
    table.appendChild(thead);

    const trd = document.createElement('tr');
    valores.forEach((txt, i) => {
      const td = document.createElement('td');
      td.textContent = txt;
      if (colunas[i] && colunas[i].inicio) td.className = 'nh-gstart';
      const deveColorir = colunas[i] && (temMedia
        ? /m[eé]dia\s+parcial/i.test(colunas[i].grupo)
        : i >= colunas.length - 3);
      if (deveColorir) {
        const cls = classificarNota(txt);
        if (cls) td.className = (td.className ? td.className + ' ' : '') + cls;
      }
      trd.appendChild(td);
    });
    table.appendChild(trd);
    wrap.appendChild(table);
    return wrap;
  }

  function montarResultado(aprovacao) {
    const box = document.createElement('div');
    box.className = 'nh-resultado ' + (aprovacao.passou ? 'nh-resultado-ok' : 'nh-resultado-falta');
    box.textContent = aprovacao.mensagem;
    return box;
  }

  function montarAndamento(andamento) {
    const wrap = document.createElement('div');
    wrap.className = 'nh-andamento';

    const titulo = document.createElement('div');
    titulo.className = 'nh-andamento-title';
    titulo.textContent = 'Andamento das Aulas';
    wrap.appendChild(titulo);

    const aulas = document.createElement('div');
    aulas.className = 'nh-andamento-aulas';
    aulas.textContent = 'Aulas (Ministradas/Total): ' + andamento.ministradas + ' / ' + andamento.total;
    wrap.appendChild(aulas);

    const track = document.createElement('div');
    track.className = 'nh-andamento-track';
    const fill = document.createElement('div');
    fill.className = 'nh-andamento-fill';
    const pct = Math.max(0, Math.min(100, andamento.percentual));
    fill.style.width = pct + '%';
    fill.textContent = andamento.rotulo || (Math.floor(pct) + '%');
    track.appendChild(fill);
    wrap.appendChild(track);

    const legenda = document.createElement('div');
    legenda.className = 'nh-andamento-legenda';
    legenda.textContent = '% de Carga Horária Ministrada';
    wrap.appendChild(legenda);

    return wrap;
  }

  function setStatus(tdPainel, texto) {
    tdPainel.textContent = '';
    const span = document.createElement('span');
    span.className = 'nh-status';
    span.textContent = texto;
    tdPainel.appendChild(span);
  }

  function mostrarResultado(tdPainel, res) {
    if (!res.ok) {
      setStatus(tdPainel, res.motivo === 'ver_notas_nao_encontrado'
        ? 'Notas indisponíveis para esta matéria.' : 'Não foi possível carregar as notas.');
      return;
    }
    const doc = new DOMParser().parseFromString(res.html, 'text/html');
    const parsed = parsearTabelaNotas(doc);
    if (!parsed || !parsed.linha) {
      setStatus(tdPainel, 'Nenhuma nota publicada.');
      return;
    }
    const aprovacao = calcularAprovacao(parsed);
    tdPainel.textContent = '';
    if (aprovacao) tdPainel.appendChild(montarResultado(aprovacao));
    if (res.andamento) tdPainel.appendChild(montarAndamento(res.andamento));
    tdPainel.appendChild(montarTabela(parsed));
  }

  // --- UI ---

  function criarChevron(form, row) {
    const mapa = extrairMapaOnclick(form);
    if (!mapa || !mapa.frontEndIdTurma) return null;

    const local = row.querySelector('td.descricao + td.info') || row.children[1];
    if (!local || !local.classList || !local.classList.contains('info')) return null;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nh-chevron';
    btn.setAttribute('aria-label', 'Ver notas');
    btn.setAttribute('title', 'Ver notas');
    btn.setAttribute('aria-expanded', 'false');
    const icon = document.createElement('span');
    icon.className = 'nh-chevron-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '▾';
    btn.appendChild(icon);
    local.appendChild(btn);

    btn.addEventListener('click', () => {
      const aberto = row.nextElementSibling && row.nextElementSibling.classList.contains('nh-painel')
        ? row.nextElementSibling : null;
      if (aberto) {
        aberto.remove();
        btn.setAttribute('aria-expanded', 'false');
        btn.classList.remove('nh-open');
        return;
      }

      const trPainel = document.createElement('tr');
      trPainel.className = 'nh-painel';
      const td = document.createElement('td');
      td.colSpan = 5;
      trPainel.appendChild(td);
      row.insertAdjacentElement('afterend', trPainel);

      btn.setAttribute('aria-expanded', 'true');
      btn.classList.add('nh-open');

      const chave = mapa.frontEndIdTurma;
      if (cache.has(chave)) {
        mostrarResultado(td, cache.get(chave));
        return;
      }
      setStatus(td, 'Carregando notas...');
      enfileirar(() =>
        buscarNotas(form).then((res) => {
          if (res.ok) cache.set(chave, res);
          mostrarResultado(td, res);
        })
      );
    });

    return btn;
  }

  function init() {
    if (document.body.dataset.nhInit) return;
    document.body.dataset.nhInit = '1';

    const style = document.createElement('style');
    style.id = 'notas-home-css';
    style.textContent = [
      '.nh-chevron { margin-left: 4px; padding: 4px 6px; border: 0; border-radius: 3px; background: none; cursor: pointer; color: inherit; line-height: 1; vertical-align: middle; font-size: 1em; }',
      '.nh-chevron:hover { background: rgba(0, 0, 0, 0.08); }',
      '.nh-chevron .nh-chevron-icon { display: inline-block; transition: transform 120ms; }',
      '.nh-chevron.nh-open .nh-chevron-icon { transform: rotate(180deg); }',
      '.nh-chevron:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }',
      '.nh-painel > td { background: #f7f7f7; padding: 8px 12px; }',
      '.nh-status { color: #666; font-size: 13px; }',
      '.nh-resultado { margin: 4px 0 10px; padding: 12px 14px; border: 2px solid; border-radius: 8px; font-size: 16px; font-weight: 700; line-height: 1.3; text-align: center; }',
      '.nh-resultado-ok { border-color: #15803d; background: #e8f5e9; color: #14532d; }',
      '.nh-resultado-falta { border-color: #b45309; background: #fff7e6; color: #7c2d12; }',
      '.nh-andamento { margin: 4px 0 10px; padding: 8px 10px; border: 1px solid #c7d4e6; border-radius: 8px; background: #fff; }',
      '.nh-andamento-title { margin-bottom: 5px; font-size: 12px; font-weight: 700; color: #15428b; }',
      '.nh-andamento-aulas { margin-bottom: 4px; font-size: 12.5px; }',
      '.nh-andamento-track { height: 18px; border-radius: 5px; background: #e2e8f0; overflow: hidden; }',
      '.nh-andamento-fill { height: 100%; background: #4a7ebb; color: #fff; font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; white-space: nowrap; }',
      '.nh-andamento-legenda { margin-top: 2px; font-size: 10px; color: #555; text-align: center; }',
      '.nh-table { width: 100%; border-collapse: collapse; margin: 4px 0; }',
      '.nh-table th, .nh-table td { border: 1px solid #ccc; padding: 3px 8px; font-size: 13px; text-align: right; }',
      '.nh-table thead th { font-size: 11.5px; line-height: 1.2; padding: 4px 6px; }',
      '.nh-table thead tr:first-child th { background: #e3e8f7; text-align: center !important; }',
      '.nh-table thead tr:nth-child(2) th { background: #eef; text-align: right; }',
      '.nh-gstart { border-left: 2px solid #999 !important; }',
      '.nh-n6 { color: #b91c1c; } .nh-n8 { color: #b45309; } .nh-nok { color: #15803d; } .nh-n10 { color: #7e22ce; }',
    ].join(' ');
    document.head.appendChild(style);

    const forms = document.querySelectorAll('form[id^="form_acessarTurmaVirtual"]');
    Array.from(forms).forEach((form) => {
      const row = form.closest('tr');
      if (row) criarChevron(form, row);
    });
  }

  // Export para o check Node e para a varredura em lote (features/notas-alteradas.js).
  window.SIGAAUtilsNotasHome = {
    extrairMapaOnclick, postForm, enfileirar, buscarNotas, parsearTabelaNotas, parsearAndamento,
    montarTabela, montarAndamento, montarResultado, classificarNota, calcularAprovacao,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
