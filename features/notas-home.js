/* =========================================================
   Notas na home do discente: chevron "Ver notas" por matéria.
   Reescreve a navegação JSF da home em 2 POSTs (fetch
   same-origin): abrir Turma Virtual -> Ver Notas, e injeta
   a tabela de notas abaixo da linha da matéria, com cabeçalho
   de 2 níveis (grupos + sub-cabeçalhos do #trAval).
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
    return postForm(action, params)
      .then((html1) => {
        const doc1 = new DOMParser().parseFromString(html1, 'text/html');
        const vs1 = doc1.querySelector('input[name="javax.faces.ViewState"]');
        if (!vs1) throw { motivo: 'viewstate_nao_encontrado' };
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
        return postForm('/sigaa/ava/index.jsf', params2);
      })
      .then((html2) => ({ ok: true, html: html2 }))
      .catch((e) => ({ ok: false, motivo: (e && e.motivo) || 'fetch_erro' }));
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

  function classificarNota(texto) {
    const t = (texto || '').trim();
    if (!t || t === '--' || t === '-') return '';
    const n = Number(t.replace(',', '.'));
    if (Number.isNaN(n)) return '';
    if (n === 10) return 'nh-n10';
    if (n < 6) return 'nh-n6';
    if (n < 8) return 'nh-n8';
    return 'nh-nok';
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
    tdPainel.textContent = '';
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
      fila = fila.then(() =>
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

  // ponytail: export só para o check Node (notas-home-check.js); browser ignora
  if (typeof process === 'undefined') {
    // no browser não expõe nada
  } else {
    window.SIGAAUtilsNotasHome = {
      extrairMapaOnclick, postForm, buscarNotas, parsearTabelaNotas, montarTabela, classificarNota,
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
