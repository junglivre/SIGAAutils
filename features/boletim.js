/* =========================================================
   Boletim: visual moderno, opções de limpeza e exportação.
   A página é um relatório do SIGAA, sem #container e sem ids
   nas partes, então tudo é reconhecido pelo conteúdo:
     tabela de notas   linhas com 3 ou mais células .nota
     código            INB0425, INB0425-2... junto do nome da
                       matéria ou numa coluna só dele
     legendas          blocos com título "Legenda" ou
                       "Situação (do) Componente Curricular"
   O que não é reconhecido fica como está. Nada é removido da
   página: só classes, um elemento em volta do código e das
   legendas soltas, e colspan, que volta quando a coluna reaparece.
   Escolhas em sigaa_utils_boletim. Expõe SIGAAUtilsBoletim para
   o features/boletim-export.js. Visual em core/boletim.css.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const LS = 'sigaa_utils_boletim';
  const CODIGO = '[A-Z]{2,6}\\.?\\d{2,6}[A-Z]?(?:[-–.]\\d{1,3})?';
  const VAZIO = /^[-–—\s]*$/;
  // [chave, rótulo]: o que o usuário pode mostrar ou esconder na página
  const PARTES = [
    ['codigos', 'Códigos'], ['vazias', 'Colunas vazias'], ['legendas', 'Legendas'],
    ['situacao', 'Situação do componente'], ['cabecalho', 'Cabeçalho'],
  ];

  const texto = (el) => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();

  /* ---------- reconhecer ---------- */

  function linhasDeNota(tabela) {
    return Array.from(tabela.rows).filter((tr) => Array.from(tr.cells).filter((c) => c.classList.contains('nota')).length >= 3);
  }

  function acharTabelas() {
    // Turma Virtual e home têm telas próprias de notas.
    if (document.getElementById('baseLayout') || document.getElementById('turmas-portal')) return [];
    const todas = new Set(Array.from(document.querySelectorAll('td.nota, th.nota')).map((c) => c.closest('table')));
    return Array.from(todas).filter((t) => t && linhasDeNota(t).length);
  }

  // Posição de cada célula na grade, contando colspan e rowspan.
  function grade(tabela) {
    const ocupado = [];
    const celulas = [];
    let total = 0;
    Array.from(tabela.rows).forEach((tr, y) => {
      let x = 0;
      Array.from(tr.cells).forEach((el) => {
        const largura = Number(el.getAttribute('data-su-colspan')) || el.colSpan || 1;
        while (ocupado[y] && ocupado[y][x]) x += 1;
        for (let dy = 0; dy < (el.rowSpan || 1); dy += 1) {
          ocupado[y + dy] = ocupado[y + dy] || [];
          for (let dx = 0; dx < largura; dx += 1) ocupado[y + dy][x + dx] = true;
        }
        celulas.push({ el, tr, x, largura });
        x += largura;
        total = Math.max(total, x);
      });
    });
    return { celulas, total };
  }

  // Esconde as colunas pedidas; chamada de novo com outra lista, desfaz e refaz.
  function esconderColunas(tabela, colunas) {
    grade(tabela).celulas.forEach(({ el, x, largura }) => {
      let visiveis = 0;
      for (let i = x; i < x + largura; i += 1) if (!colunas.has(i)) visiveis += 1;
      el.classList.toggle('su-bol-oculta', visiveis === 0);
      if (visiveis && visiveis !== largura) {
        el.setAttribute('data-su-colspan', largura);
        el.colSpan = visiveis;
      } else if (el.hasAttribute('data-su-colspan')) {
        el.colSpan = largura;
        el.removeAttribute('data-su-colspan');
      }
    });
  }

  function analisarColunas(tabela) {
    const linhas = new Set(linhasDeNota(tabela));
    const { celulas, total } = grade(tabela);
    const soCodigo = new RegExp('^' + CODIGO + '$');
    const vazias = new Set();
    const codigos = new Set();
    const faltas = new Set();
    for (let i = 0; i < total; i += 1) {
      const col = celulas.filter((c) => linhas.has(c.tr) && c.x === i && c.largura === 1);
      if (!col.length) continue;
      if (col.every((c) => VAZIO.test(texto(c.el)))) vazias.add(i);
      else if (col.every((c) => soCodigo.test(texto(c.el)))) codigos.add(i);
    }
    linhas.forEach((tr) => {
      const c = celulas.find((k) => k.el.classList.contains('su-bol-faltas') && k.tr === tr);
      if (c) faltas.add(c.x);
    });
    return { vazias, codigos, faltas };
  }

  /* ---------- códigos das matérias ---------- */

  function nosDeTexto(el) {
    const it = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nos = [];
    while (it.nextNode()) if (it.currentNode.data.trim()) nos.push(it.currentNode);
    return nos;
  }

  function embrulhar(no, inicio, fim) {
    const alvo = no.splitText(inicio);
    alvo.splitText(fim - inicio);
    const span = document.createElement('span');
    span.className = 'su-bol-codigo';
    alvo.replaceWith(span);
    span.appendChild(alvo);
  }

  // "INB - ARTES" sem número só conta se a mesma sigla se repetir em várias matérias.
  function siglaComum(celulas) {
    const vezes = {};
    celulas.forEach((c) => {
      const m = /^([A-Z]{2,5})\s*[-–]\s/.exec(texto(c)) || /[-–(]\s*([A-Z]{2,5})\)?$/.exec(texto(c));
      if (m) vezes[m[1]] = (vezes[m[1]] || 0) + 1;
    });
    const sigla = Object.keys(vezes).find((s) => vezes[s] >= 3 && vezes[s] >= celulas.length / 2);
    return sigla || null;
  }

  function marcarCodigos(tabela) {
    const celulas = [];
    linhasDeNota(tabela).forEach((tr) => Array.from(tr.cells).forEach((c) => {
      if (!c.classList.contains('nota') && /[A-Za-zÀ-ú]{3}/.test(texto(c))) celulas.push(c);
    }));
    const sigla = siglaComum(celulas);
    const nucleo = sigla ? '(?:' + CODIGO + '|' + sigla + ')' : CODIGO;
    const antes = new RegExp('^\\s*[(\\[]?' + nucleo + '[)\\]]?(?:\\s*[-–:]\\s*|\\s+|$)');
    const depois = new RegExp('\\s*(?:[-–]\\s*|[(\\[]\\s*|\\s)' + nucleo + '\\s*[)\\]]?\\s*$');
    celulas.forEach((c) => {
      const nos = nosDeTexto(c);
      if (!nos.length) return;
      const inteiro = texto(c);
      let m = antes.exec(nos[0].data);
      if (m && m[0].trim() !== inteiro) {
        embrulhar(nos[0], 0, m[0].length);
        return;
      }
      const ultimo = nos[nos.length - 1];
      m = depois.exec(ultimo.data);
      if (m && m[0].trim() !== inteiro) embrulhar(ultimo, m.index, m.index + m[0].length);
    });
  }

  /* ---------- notas ---------- */

  function numero(t) {
    const n = parseFloat(t.replace(',', '.'));
    return /^\d+([.,]\d+)?$/.test(t) ? n : null;
  }

  // Penúltima .nota são as faltas e a última é a situação (ver features/notas.js).
  function classificar(tabela) {
    const ultima = linhasDeNota(tabela).pop();
    // Depois das matérias vêm os totais de faltas.
    Array.from(tabela.rows).slice(Array.from(tabela.rows).indexOf(ultima) + 1).forEach((tr) => tr.classList.add('su-bol-total'));
    linhasDeNota(tabela).forEach((tr) => {
      const notas = Array.from(tr.cells).filter((c) => c.classList.contains('nota'));
      tr.classList.add('su-bol-linha');
      notas.forEach((c, i) => {
        const t = texto(c);
        const n = numero(t);
        let tom = '';
        if (i === notas.length - 1) {
          c.classList.add('su-bol-sit');
          if (/^R/i.test(t)) tom = 'baixa';
          else if (/^A/i.test(t)) tom = 'boa';
        } else if (i === notas.length - 2) {
          c.classList.add('su-bol-faltas');
          if (n !== null) tom = n >= 20 ? 'baixa' : n >= 10 ? 'media' : '';
        } else if (n !== null) {
          tom = n < 6 ? 'baixa' : n < 8 ? 'media' : n >= 10 ? 'dez' : 'boa';
        } else if (VAZIO.test(t)) {
          tom = 'vazia';
        }
        if (tom) c.setAttribute('data-su-nota', tom);
      });
      const nome = Array.from(tr.cells).find((c) => !c.classList.contains('nota')
        && /[A-Za-zÀ-ú]{3}/.test(texto(c)) && !new RegExp('^' + CODIGO + '$').test(texto(c)));
      if (nome) nome.classList.add('su-bol-materia');
    });
  }

  /* ---------- legendas ---------- */

  function tipoDeTitulo(bruto) {
    const t = bruto.replace(/^[\s*]+/, ''); // o boletim traz "*Legenda:" e "**Situação..."
    if (t.length > 60) return null;
    if (/^situa[cç][aã]o\s.*(comp|curr|disciplina)/i.test(t)) return 'situacao';
    if (/^legendas?\b/i.test(t)) return 'legendas';
    return null;
  }

  function titulosEm(raiz) {
    return nosDeTexto(raiz).filter((n) => !n.parentElement.closest('script, style, #su-boletim-barra, #settings-panel, .swal2-container')
      && tipoDeTitulo(n.data.replace(/\s+/g, ' ').trim()));
  }

  function marcarLegendas(tabelas) {
    const temNota = (el) => tabelas.some((t) => el === t || el.contains(t));
    const marcar = (el, tipo) => {
      el.classList.add('su-bol-legenda');
      el.setAttribute('data-su-parte', tipo);
    };
    titulosEm(document.body).forEach((no) => {
      if (no.parentElement.closest('.su-bol-legenda')) return;
      const tipo = tipoDeTitulo(texto(no));
      const tabela = no.parentElement.closest('table');

      if (tabelas.includes(tabela)) {
        // No fim da própria tabela de notas: da linha do título até o próximo título.
        const linhas = Array.from(tabela.rows);
        const notas = linhasDeNota(tabela);
        const de = linhas.indexOf(no.parentElement.closest('tr'));
        if (de <= linhas.indexOf(notas[notas.length - 1])) return;
        for (let k = de; k < linhas.length && (k === de || !titulosEm(linhas[k]).length); k += 1) marcar(linhas[k], tipo);
        return;
      }

      const bloco = no.parentElement.closest('table, fieldset');
      if (bloco && !temNota(bloco) && new Set(titulosEm(bloco).map((n) => tipoDeTitulo(texto(n)))).size === 1) {
        marcar(bloco, tipo);
        return;
      }

      // Texto solto (é assim no boletim do integrado): junta num bloco o título
      // e o que vem depois dele, até o próximo título ou a tabela de notas.
      let topo = no;
      while (topo.parentElement !== document.body && texto(topo.parentElement) === texto(topo)) topo = topo.parentElement;
      const linha = topo.nodeType === 1 && topo.matches('td, th, tr') ? topo.closest('tr') : null;
      if (linha) {
        for (let l = linha; l && (l === linha || !(titulosEm(l).length || temNota(l))); l = l.nextElementSibling) marcar(l, tipo);
        return;
      }
      const parte = [topo];
      let temConteudo = false;
      for (let l = topo.nextSibling; l; l = l.nextSibling) {
        if (l.nodeType === 1) {
          if (temNota(l) || /^H[1-6]$/.test(l.tagName) || /rodape/i.test(l.id) || titulosEm(l).length) break;
          if (l.tagName === 'TABLE' && temConteudo) break;
        } else if (l.nodeType === 3 && tipoDeTitulo(texto(l))) {
          break;
        }
        parte.push(l);
        if (texto(l)) temConteudo = true;
        if (l.nodeType === 1 && /^(TABLE|UL|DL)$/.test(l.tagName)) break;
      }
      const caixa = document.createElement(topo.parentElement.matches('p, span, b, font') ? 'span' : 'div');
      topo.before(caixa);
      caixa.append(...parte);
      marcar(caixa, tipo);
    });
  }

  /* ---------- barra de opções ---------- */

  function ler() {
    let o = {};
    try { o = JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { /* padrão: tudo visível */ }
    const partes = {};
    PARTES.forEach(([k]) => { partes[k] = o[k] !== false; });
    return partes;
  }

  function gravar(partes) {
    try { localStorage.setItem(LS, JSON.stringify(partes)); } catch (e) { /* só não lembra na próxima vez */ }
  }

  function colunasOcultas(info, partes) {
    return new Set([
      ...(partes.vazias === false ? info.vazias : []),
      ...(partes.codigos === false ? info.codigos : []),
      ...(partes.faltas === false ? info.faltas : []),
    ]);
  }

  function aplicar(boletim, partes) {
    PARTES.forEach(([k]) => document.documentElement.classList.toggle('su-bol-sem-' + k, !partes[k]));
    boletim.tabelas.forEach((t, i) => esconderColunas(t, colunasOcultas(boletim.colunas[i], partes)));
  }

  function icone(nome) {
    const caixa = document.createElement('span');
    caixa.className = 'su-bol-icone';
    caixa.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"'
      + ' stroke-linejoin="round" aria-hidden="true">' + ((window.SIGAAUtilsLucide || {})[nome] || '') + '</svg>';
    return caixa;
  }

  function botao(rotulo, classe, acao, nomeIcone) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = classe;
    if (nomeIcone) b.appendChild(icone(nomeIcone));
    b.appendChild(document.createTextNode(rotulo));
    b.addEventListener('click', acao);
    return b;
  }

  function existe(boletim, chave) {
    if (chave === 'codigos') return !!document.querySelector('.su-bol-codigo') || boletim.colunas.some((c) => c.codigos.size);
    if (chave === 'vazias') return boletim.colunas.some((c) => c.vazias.size);
    if (chave === 'cabecalho') return !!document.getElementById('relatorio-cabecalho');
    return !!document.querySelector('.su-bol-legenda[data-su-parte="' + chave + '"]');
  }

  function montarBarra(boletim) {
    const partes = ler();
    const barra = document.createElement('div');
    barra.id = 'su-boletim-barra';
    const mostrar = document.createElement('div');
    mostrar.className = 'su-bol-mostrar';
    const disponiveis = PARTES.filter(([k]) => existe(boletim, k));
    const pilulas = {};
    const limpo = botao('Modo limpo', 'su-bol-pilula su-bol-limpo', () => {
      const ligar = !disponiveis.every(([k]) => !partes[k]);
      disponiveis.forEach(([k]) => { partes[k] = !ligar; });
      atualizar();
    });

    function atualizar() {
      gravar(partes);
      aplicar(boletim, partes);
      disponiveis.forEach(([k]) => pilulas[k].setAttribute('aria-pressed', String(partes[k])));
      limpo.setAttribute('aria-pressed', String(disponiveis.every(([k]) => !partes[k])));
    }

    if (disponiveis.length) {
      mostrar.appendChild(limpo);
      const rotulo = document.createElement('span');
      rotulo.className = 'su-bol-rotulo';
      rotulo.textContent = 'Mostrar:';
      mostrar.appendChild(rotulo);
      disponiveis.forEach(([k, nome]) => {
        pilulas[k] = botao(nome, 'su-bol-pilula', () => { partes[k] = !partes[k]; atualizar(); });
        mostrar.appendChild(pilulas[k]);
      });
    }
    const salvar = document.createElement('div');
    salvar.className = 'su-bol-salvar';
    const exportar = (formato) => () => window.SIGAAUtilsBoletimExport.abrir(boletim, formato, partes);
    salvar.append(botao('Salvar PDF', 'su-bol-botao su-bol-principal', exportar('pdf'), 'file-text'),
      botao('Salvar imagem', 'su-bol-botao', exportar('imagem'), 'image'));
    barra.append(mostrar, salvar);

    const folha = boletim.folha;
    if (folha) {
      folha.prepend(barra);
    } else {
      let alvo = boletim.tabelas[0];
      while (alvo.parentElement.closest('table')) alvo = alvo.parentElement.closest('table');
      alvo.before(barra);
    }
    atualizar();
  }

  function iniciar() {
    const tabelas = acharTabelas();
    if (!tabelas.length) return;
    document.documentElement.classList.add('sigaa-boletim');
    const folha = document.querySelector('#relatorio-paisagem-container-integrado, #relatorio-paisagem-container, #relatorio-container');
    if (folha) {
      folha.classList.add('su-bol-folha');
      // O miolo do SIGAA tem largura fixa (900px): acompanha a folha.
      for (let el = tabelas[0].parentElement; el && el !== folha && folha.contains(el); el = el.parentElement) el.classList.add('su-bol-miolo');
    }
    tabelas.forEach((t) => {
      t.classList.add('su-bol-tabela');
      classificar(t);
      marcarCodigos(t);
    });
    marcarLegendas(tabelas);
    const boletim = { folha, tabelas, colunas: tabelas.map(analisarColunas) };
    montarBarra(boletim);
    // O escuro leu as cores antes do core/boletim.css entrar: lê de novo.
    if (window.SIGAAUtils && window.SIGAAUtils.readaptar) window.SIGAAUtils.readaptar();
  }

  window.SIGAAUtilsBoletim = { texto, grade, colunasOcultas, linhasDeNota };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
