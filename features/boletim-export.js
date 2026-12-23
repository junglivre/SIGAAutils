/* =========================================================
   Exportação do boletim em PDF ou PNG, com prévia.
   Monta uma folha nova só com os textos da página (sem scripts,
   links ou imagens) e o estilo escolhido. A mesma folha serve à
   prévia (shadow DOM) e ao arquivo: vira SVG com foreignObject,
   depois canvas. Nada sai do navegador e não há biblioteca.
   PDF: a folha em RGB sem perda (Flate) e, por cima, o texto
   invisível, para selecionar e buscar.
   A linha "não substitui o documento oficial" é fixa: o título e
   as partes são editáveis e o arquivo não pode passar por oficial.
   Escolhas em sigaa_utils_boletim_export.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const LS = 'sigaa_utils_boletim_export';
  const PAGINA = { paisagem: [841.89, 595.28], retrato: [595.28, 841.89] }; // A4 em pontos
  const LARGURA = { paisagem: 1123, retrato: 794 }; // A4 em px a 96 dpi
  const MARGEM_PT = 24;
  const LADO_MAX = 16000; // limite de canvas do Chromium
  const CORES = {
    azul: '#2f5bb7', verde: '#1d7a4a', roxo: '#7443c4', vinho: '#b23a5b', laranja: '#b8560f', grafite: '#4a5a72',
  };
  const PADRAO = {
    formato: 'pdf', estilo: 'claro', cor: 'azul', densidade: 'normal', orientacao: 'paisagem', umaPagina: true, escala: '2',
    titulo: '', codigos: true, vazias: true, faltas: true, aluno: true, legendas: true, situacao: true, coloridas: true,
  };

  function ler() {
    try { return Object.assign({}, PADRAO, JSON.parse(localStorage.getItem(LS))); } catch (e) { return Object.assign({}, PADRAO); }
  }

  function gravar(o) {
    const { titulo, formato, ...resto } = o; // valem só para este boletim
    try { localStorage.setItem(LS, JSON.stringify(resto)); } catch (e) { /* só não lembra na próxima vez */ }
  }

  function criar(tag, classe, conteudo) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (conteudo != null) el.textContent = conteudo;
    return el;
  }

  /* ---------- folha ---------- */

  const B = () => window.SIGAAUtilsBoletim;

  function textoDaCelula(el, semCodigo) {
    const copia = el.cloneNode(true);
    copia.querySelectorAll('script, style, input, select, button').forEach((x) => x.remove());
    if (semCodigo) copia.querySelectorAll('.su-bol-codigo').forEach((x) => x.remove());
    copia.querySelectorAll('br').forEach((x) => x.replaceWith(' '));
    return B().texto(copia);
  }

  function copiarTabela(tabela, info, o) {
    const ocultas = B().colunasOcultas(info, o);
    const nova = criar('table', 'notas');
    const linhas = new Map();
    B().grade(tabela).celulas.forEach(({ el, tr, x, largura }) => {
      if (tr.classList.contains('su-bol-legenda')) return;
      const total = tr.classList.contains('su-bol-total');
      if (total && !o.faltas && /faltas/i.test(tr.textContent)) return;
      if (!linhas.has(tr)) linhas.set(tr, nova.appendChild(criar('tr', tr.classList.contains('su-bol-linha') ? 'linha' : total ? 'total' : 'topo')));
      let visiveis = 0;
      for (let i = x; i < x + largura; i += 1) if (!ocultas.has(i)) visiveis += 1;
      if (!visiveis) return;
      const c = criar(el.tagName.toLowerCase(), '', textoDaCelula(el, !o.codigos));
      if (visiveis > 1) c.colSpan = visiveis;
      if (el.rowSpan > 1) c.rowSpan = el.rowSpan;
      if (el.classList.contains('su-bol-materia')) c.className = 'materia';
      const tom = el.getAttribute('data-su-nota');
      if (tom && (o.coloridas || tom === 'vazia')) c.className = 'n-' + tom;
      linhas.get(tr).appendChild(c);
    });
    return nova;
  }

  // Tabelas e textos de identificação ficam entre o cabeçalho e as notas.
  function dadosDoAluno(boletim) {
    const primeira = boletim.tabelas[0];
    const raiz = document.getElementById('relatorio') || primeira.parentElement;
    return Array.from(raiz.querySelectorAll('table')).filter((t) => !boletim.tabelas.some((n) => n === t || t.contains(n) || n.contains(t))
      && !t.closest('.su-bol-legenda, #relatorio-cabecalho, #relatorio-rodape') && !t.querySelector('table')
      && (t.compareDocumentPosition(primeira) & Node.DOCUMENT_POSITION_FOLLOWING));
  }

  // "*Legenda: T1 : Trimestre 1 || T2 : Trimestre 2": título e um item por sigla.
  function copiarLegendaSolta(el) {
    const caixa = criar('div', 'legenda');
    const t = textoDaCelula(el).replace(/^[\s*]+/, '');
    const m = /^([^:]{1,60}):\s*(.*)$/.exec(t);
    if (!m) {
      if (t) caixa.appendChild(criar('p', '', t));
      return caixa;
    }
    caixa.appendChild(criar('h2', '', m[1]));
    m[2].split('||').map((x) => x.trim()).filter(Boolean).forEach((item) => {
      const p = criar('p');
      const [sigla, ...resto] = item.split(/\s*:\s*/);
      if (resto.length) p.append(criar('b', '', sigla + ':'), ' ' + resto.join(': '));
      else p.textContent = item;
      caixa.append(p, ' ');
    });
    return caixa;
  }

  function copiarSimples(el, classe, pular) {
    const caixa = criar('div', classe);
    const linhas = el.matches('table') ? Array.from(el.rows) : el.matches('tr') ? [el] : [];
    if (!linhas.length) {
      const t = textoDaCelula(el);
      if (t) caixa.appendChild(criar('p', '', t));
      return caixa;
    }
    if (el.caption && B().texto(el.caption)) caixa.appendChild(criar('h2', '', B().texto(el.caption)));
    linhas.forEach((tr) => {
      const p = criar('p');
      let pulando = false;
      Array.from(tr.cells).forEach((c) => {
        const t = textoDaCelula(c);
        if (!t) return;
        // Faixas de título ("Dados do Aluno") e o par rótulo/valor que não deve sair.
        if (/^dados d/i.test(t)) return;
        if (/:$/.test(t)) pulando = !!pular && pular.test(t);
        if (pulando) return;
        if (p.childNodes.length) p.appendChild(document.createTextNode(' '));
        // "<b>APR:</b> Aprovado": só a sigla continua em negrito
        const sigla = c.tagName === 'TH' ? t : B().texto(c.querySelector('b, strong'));
        if (sigla && t.startsWith(sigla)) p.append(criar('b', '', sigla), t.slice(sigla.length));
        else p.appendChild(criar('span', '', t));
      });
      if (p.childNodes.length) caixa.appendChild(p);
    });
    return caixa;
  }

  function tituloDaPagina() {
    const h = Array.from(document.querySelectorAll('#relatorio h2, #relatorio h3, h2')).find((x) => /boletim|notas/i.test(x.textContent)
      && !x.closest('.swal2-container, #settings-panel'));
    return h ? B().texto(h) : 'Boletim';
  }

  function css(o) {
    const cor = CORES[o.cor] || CORES.azul;
    const claro = { fundo: '#ffffff', texto: '#1c2433', suave: '#5a6577', borda: '#d9dfe8', topo: '#eef2f8', zebra: '#f8fafc', topoTexto: '#46526a',
      boa: '#15803d', media: '#a35a00', baixa: '#c62828', dez: '#7e3fb5', titulo: cor };
    const temas = {
      claro,
      escuro: { fundo: '#0b0b0e', texto: '#ececef', suave: '#a0a0aa', borda: '#2a2a31', topo: '#1a1a1f', zebra: '#111115', topoTexto: '#b9b9c2',
        boa: '#4ade80', media: '#fbbf4a', baixa: '#ff8080', dez: '#d3a6ff', titulo: 'color-mix(in srgb, ' + cor + ' 45%, #fff)' },
      vivo: Object.assign({}, claro, { topo: cor, topoTexto: '#ffffff', zebra: 'color-mix(in srgb, ' + cor + ' 6%, #fff)', borda: 'color-mix(in srgb, ' + cor + ' 22%, #fff)' }),
      classico: Object.assign({}, claro, { texto: '#000', suave: '#333', borda: '#777', topo: '#e6e6e6', topoTexto: '#000', zebra: '#fff', titulo: '#000' }),
    };
    const t = temas[o.estilo] || claro;
    const pad = { compacta: '4px 5px', normal: '8px 7px', ampla: '12px 9px' }[o.densidade] || '8px 7px';
    const fonte = o.estilo === 'classico' ? 'Georgia, "Times New Roman", "Liberation Serif", serif' : '"Inter", system-ui, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif';
    // :host zera o que a prévia herdaria do popup (quebra de palavra, alinhamento)
    return ':host{all:initial}.folha{box-sizing:border-box;padding:34px;background:' + t.fundo + ';color:' + t.texto + ';font:400 13px/1.4 ' + fonte + ';text-align:left}'
      + '*{box-sizing:border-box;margin:0}'
      // O SIGAA abre em quirks mode: ali a tabela ignora a cor e a fonte da folha.
      + 'table{color:' + t.texto + ';font:inherit}'
      + 'h1{margin:0 0 12px;color:' + t.titulo + ';font-size:22px;line-height:1.25}'
      + 'h2{margin:0 0 4px;font-size:12px}'
      + '.aluno{margin:0 0 14px;color:' + t.suave + '}.aluno p{margin:2px 0}.aluno b{color:' + t.texto + '}'
      + 'table{width:100%;margin:0 0 14px;border:1px solid ' + t.borda + ';border-collapse:separate;border-spacing:0;border-radius:' + (o.estilo === 'classico' ? 0 : 10) + 'px;overflow:hidden}'
      + 'td,th{padding:' + pad + ';border-bottom:1px solid ' + t.borda + ';text-align:center;font-weight:500;font-variant-numeric:tabular-nums}'
      + (o.estilo === 'classico' ? 'td+td,th+th,td+th,th+td{border-left:1px solid ' + t.borda + '}' : '')
      + 'tr:last-child>*{border-bottom:0}'
      + '.topo>*{background:' + t.topo + ';color:' + t.topoTexto + ';font-size:11px;font-weight:700}'
      + '.total>*{padding:4px 8px;color:' + t.suave + ';text-align:right;font-size:11.5px}'
      + '.linha:nth-child(even)>*{background:' + t.zebra + '}'
      + '.linha .materia{min-width:190px;padding-left:12px;text-align:left;font-weight:600}'
      + ['boa', 'media', 'baixa', 'dez'].map((k) => '.n-' + k + '{color:' + t[k] + ';font-weight:700}').join('')
      + '.linha .n-vazia{color:color-mix(in srgb, ' + t.suave + ' 55%, ' + t.fundo + ')}'
      + '.legenda{margin:0 0 10px;color:' + t.suave + ';font-size:11px}.legenda p{display:inline;margin-right:14px}'
      + '.pe{margin-top:4px;color:' + t.suave + ';font-size:10px}';
  }

  function montarFolha(boletim, o) {
    const folha = criar('div', 'folha');
    const estilo = document.createElement('style');
    estilo.textContent = css(o);
    folha.appendChild(estilo);
    folha.appendChild(criar('h1', '', o.titulo.trim() || tituloDaPagina()));
    if (o.aluno) dadosDoAluno(boletim).forEach((t) => folha.appendChild(copiarSimples(t, 'aluno', o.faltas ? null : /frequ|falta/i)));
    boletim.tabelas.forEach((t, i) => {
      if (t.caption && B().texto(t.caption)) folha.appendChild(criar('h2', '', B().texto(t.caption)));
      folha.appendChild(copiarTabela(t, boletim.colunas[i], o));
    });
    ['legendas', 'situacao'].forEach((parte) => {
      if (!o[parte]) return;
      document.querySelectorAll('.su-bol-legenda[data-su-parte="' + parte + '"]').forEach((l) => {
        const copia = l.matches('div, span') ? copiarLegendaSolta(l) : copiarSimples(l, 'legenda');
        if (copia.childNodes.length) folha.appendChild(copia);
      });
    });
    folha.appendChild(criar('p', 'pe', 'Gerado pelo SIGAA utils em ' + new Date().toLocaleDateString('pt-BR')
      + ' a partir do SIGAA. Não substitui o documento oficial.'));
    return folha;
  }

  function larguraBase(o) {
    return o.formato === 'pdf' ? LARGURA[o.orientacao] : 1200;
  }

  // Tabela larga demais alarga a folha; o PDF depois reduz tudo para a página.
  function ajustarLargura(folha, base) {
    folha.style.width = base + 'px';
    const sobra = Math.max(0, ...Array.from(folha.querySelectorAll('table')).map((t) => t.offsetWidth - (base - 68)));
    if (sobra) folha.style.width = base + sobra + 'px';
  }

  // Fora da tela, mas com layout: é daqui que saem medidas, quebras e texto.
  async function comFolha(boletim, o, fn) {
    const palco = criar('div');
    palco.style.cssText = 'position:fixed;left:-30000px;top:0;visibility:hidden';
    const raiz = palco.attachShadow({ mode: 'open' });
    const folha = montarFolha(boletim, o);
    raiz.appendChild(folha);
    document.documentElement.appendChild(palco);
    try {
      ajustarLargura(folha, larguraBase(o));
      return await fn(folha);
    } finally {
      palco.remove();
    }
  }

  async function desenhar(folha, escala) {
    const w = Math.ceil(folha.offsetWidth);
    const h = Math.ceil(folha.offsetHeight);
    const e = Math.min(escala, LADO_MAX / w, LADO_MAX / h);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w * e + '" height="' + h * e + '" viewBox="0 0 ' + w + ' ' + h
      + '"><foreignObject width="' + w + '" height="' + h + '">' + new XMLSerializer().serializeToString(folha) + '</foreignObject></svg>';
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); // blob: deixaria o canvas bloqueado
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * e);
    canvas.height = Math.round(h * e);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = getComputedStyle(folha).backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { canvas, escala: canvas.width / w, w, h };
  }

  /* ---------- PDF ---------- */

  const latin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);

  async function comprimir(bytes) {
    const fluxo = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate')); // zlib, o FlateDecode do PDF
    return new Uint8Array(await new Response(fluxo).arrayBuffer());
  }

  function rgb(canvas, y, altura) {
    const d = canvas.getContext('2d').getImageData(0, y, canvas.width, altura).data;
    const out = new Uint8Array(canvas.width * altura * 3);
    for (let i = 0, j = 0; i < d.length; i += 4) {
      out[j++] = d[i];
      out[j++] = d[i + 1];
      out[j++] = d[i + 2];
    }
    return out;
  }

  function palavras(folha) {
    const origem = folha.getBoundingClientRect();
    const it = document.createTreeWalker(folha, NodeFilter.SHOW_TEXT);
    const r = document.createRange();
    const lista = [];
    while (it.nextNode()) {
      const no = it.currentNode;
      if (no.parentElement.closest('style')) continue;
      const tamanho = parseFloat(getComputedStyle(no.parentElement).fontSize);
      for (const m of no.data.matchAll(/\S+/g)) {
        r.setStart(no, m.index);
        r.setEnd(no, m.index + m[0].length);
        const q = r.getBoundingClientRect();
        if (q.width) lista.push({ t: m[0], x: q.left - origem.left, y: q.top - origem.top, w: q.width, h: q.height, tamanho });
      }
    }
    return lista;
  }

  const WIN = { '–': 150, '—': 151, '•': 149, '…': 133, '“': 147, '”': 148, '‘': 145, '’': 146, 'º': 186, 'ª': 170 };
  function escapar(t) {
    return Array.from(t, (c) => {
      const n = WIN[c] || c.charCodeAt(0);
      if (n > 255) return '?';
      return n < 32 || n > 126 || '()\\'.includes(c) ? '\\' + n.toString(8).padStart(3, '0') : c;
    }).join('');
  }

  // Corta sempre no fim de uma linha da tabela ou de um bloco.
  function fatias(folha, altura) {
    const topo = folha.getBoundingClientRect().top;
    const total = folha.offsetHeight;
    const cortes = Array.from(folha.querySelectorAll('tr, h1, p')).map((e) => e.getBoundingClientRect().bottom - topo + 1).sort((a, b) => a - b);
    const saida = [];
    let y = 0;
    while (total - y > altura) {
      const possiveis = cortes.filter((c) => c > y + 20 && c <= y + altura);
      const fim = Math.floor(possiveis.length ? possiveis[possiveis.length - 1] : y + altura);
      saida.push([y, fim]);
      y = fim;
    }
    saida.push([y, total]);
    return saida;
  }

  async function gerarPdf(folha, o) {
    const [pw, ph] = PAGINA[o.orientacao];
    const { canvas, escala, w, h } = await desenhar(folha, 2.5);
    const fundo = (getComputedStyle(folha).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]).slice(0, 3).map((v) => (v / 255).toFixed(3)).join(' ');
    let k = (pw - 2 * MARGEM_PT) / w; // pontos por px
    const areaPt = ph - 2 * MARGEM_PT;
    if (o.umaPagina) k = Math.min(k, areaPt / h);
    const paginas = o.umaPagina ? [[0, h]] : fatias(folha, areaPt / k);
    const texto = palavras(folha);
    const medidor = document.createElement('canvas').getContext('2d');

    const objetos = []; // [cabeçalho, bytes?]
    const novo = (dict, bytes) => objetos.push([dict, bytes]);
    novo('<< /Type /Catalog /Pages 2 0 R >>');
    novo('<< /Type /Pages /Count ' + paginas.length + ' /Kids [' + paginas.map((_, i) => 4 + i * 3 + ' 0 R').join(' ') + '] >>');
    novo('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    for (let i = 0; i < paginas.length; i += 1) {
      const [y0, y1] = paginas[i];
      const py0 = Math.round(y0 * escala);
      const alturaPx = Math.min(canvas.height, Math.round(y1 * escala)) - py0;
      const larg = w * k;
      const alt = (alturaPx / escala) * k;
      const x = (pw - larg) / 2;
      const topo = ph - MARGEM_PT;
      const n = 4 + i * 3;
      const camada = texto.filter((p) => p.y + p.h / 2 >= y0 && p.y + p.h / 2 < y1).map((p) => {
        medidor.font = p.tamanho + 'px Helvetica, Arial, "Liberation Sans"';
        const natural = medidor.measureText(p.t).width || p.w;
        const base = topo - (p.y - y0 + p.h * 0.78) * k;
        return '/F1 ' + (p.tamanho * k).toFixed(2) + ' Tf ' + ((p.w / natural) * 100).toFixed(1) + ' Tz 1 0 0 1 ' + (x + p.x * k).toFixed(2)
          + ' ' + base.toFixed(2) + ' Tm (' + escapar(p.t) + ' ) Tj';
      }).join('\n');
      const conteudo = fundo + ' rg 0 0 ' + pw + ' ' + ph + ' re f\nq ' + larg.toFixed(2) + ' 0 0 ' + alt.toFixed(2) + ' ' + x.toFixed(2) + ' '
        + (topo - alt).toFixed(2) + ' cm /Im Do Q\nBT 3 Tr\n' + camada + '\nET';
      novo('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Contents ' + (n + 1) + ' 0 R /Resources << /Font << /F1 3 0 R >> /XObject << /Im '
        + (n + 2) + ' 0 R >> >> >>');
      novo('/Filter /FlateDecode', await comprimir(latin(conteudo)));
      novo('/Type /XObject /Subtype /Image /Width ' + canvas.width + ' /Height ' + alturaPx
        + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode', await comprimir(rgb(canvas, py0, alturaPx)));
    }

    const partes = [];
    let tamanho = 0;
    const por = (b) => { const u = typeof b === 'string' ? latin(b) : b; partes.push(u); tamanho += u.length; };
    const posicoes = [];
    por('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    objetos.forEach(([dict, bytes], i) => {
      posicoes.push(tamanho);
      por(i + 1 + ' 0 obj\n');
      if (bytes) {
        por('<< ' + dict + ' /Length ' + bytes.length + ' >>\nstream\n');
        por(bytes);
        por('\nendstream');
      } else {
        por(dict);
      }
      por('\nendobj\n');
    });
    const xref = tamanho;
    por('xref\n0 ' + (objetos.length + 1) + '\n0000000000 65535 f \n' + posicoes.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')
      + 'trailer\n<< /Size ' + (objetos.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(partes, { type: 'application/pdf' });
  }

  async function gerarPng(folha, o) {
    const { canvas } = await desenhar(folha, Number(o.escala) || 2);
    return new Promise((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error('imagem vazia'))), 'image/png'));
  }

  function baixar(blob, extensao) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = 'boletim-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.' + extensao;
    document.documentElement.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  /* ---------- popup ---------- */

  function escolha(titulo, nome, opcoes, o, aoMudar, classe) {
    const f = criar('fieldset', classe);
    f.appendChild(criar('legend', '', titulo));
    const grupo = criar('div', 'su-exp-grupo');
    opcoes.forEach(([valor, rotulo, cor]) => {
      const label = criar('label');
      const r = criar('input');
      r.type = 'radio';
      r.name = 'su-exp-' + nome;
      r.value = valor;
      r.checked = o[nome] === valor;
      r.addEventListener('change', () => { o[nome] = valor; aoMudar(); });
      const s = criar('span', '', cor ? null : rotulo);
      if (cor) {
        s.style.setProperty('--cor', cor);
        label.title = rotulo;
        r.setAttribute('aria-label', rotulo);
      }
      label.append(r, s);
      grupo.appendChild(label);
    });
    f.appendChild(grupo);
    return f;
  }

  function marcas(titulo, opcoes, o, aoMudar) {
    const f = criar('fieldset');
    f.appendChild(criar('legend', '', titulo));
    const grupo = criar('div', 'su-exp-grupo');
    opcoes.forEach(([chave, rotulo]) => {
      const label = criar('label');
      const c = criar('input');
      c.type = 'checkbox';
      c.name = 'su-exp-' + chave;
      c.checked = !!o[chave];
      c.addEventListener('change', () => { o[chave] = c.checked; aoMudar(); });
      label.append(c, criar('span', '', rotulo));
      grupo.appendChild(label);
    });
    f.appendChild(grupo);
    return f;
  }

  // partes: o que está visível na página; a exportação começa igual a ela.
  function abrir(boletim, formato, partes) {
    const Swal = window.Swal;
    const o = Object.assign(ler(), { formato, titulo: '' });
    ['codigos', 'vazias', 'legendas', 'situacao'].forEach((k) => { o[k] = partes[k]; });

    const caixa = criar('div', 'su-exp');
    const lado = criar('div', 'su-exp-opcoes');
    const previa = criar('div', 'su-exp-previa');
    const moldura = criar('div', 'su-exp-folha');
    const raiz = moldura.attachShadow({ mode: 'open' });
    previa.appendChild(moldura);
    caixa.append(lado, previa);

    const titulo = criar('label', 'su-exp-titulo');
    const campo = criar('input');
    campo.type = 'text';
    campo.maxLength = 90;
    campo.placeholder = tituloDaPagina();
    campo.addEventListener('input', () => { o.titulo = campo.value; atualizar(); });
    titulo.append(criar('span', '', 'Título'), campo);

    const soPdf = [
      escolha('Página', 'orientacao', [['paisagem', 'Paisagem'], ['retrato', 'Retrato']], o, atualizar),
      marcas('Tamanho', [['umaPagina', 'Caber em uma página']], o, atualizar),
    ];
    const soImagem = [escolha('Qualidade', 'escala', [['1', 'Normal'], ['2', 'Alta'], ['3', 'Máxima']], o, atualizar)];
    const cor = escolha('Cor', 'cor', Object.keys(CORES).map((k) => [k, k[0].toUpperCase() + k.slice(1), CORES[k]]), o, atualizar, 'su-exp-cores');
    lado.append(
      escolha('Formato', 'formato', [['pdf', 'PDF'], ['imagem', 'Imagem PNG']], o, atualizar),
      titulo,
      escolha('Estilo', 'estilo', [['claro', 'Claro'], ['escuro', 'Escuro'], ['vivo', 'Colorido'], ['classico', 'Clássico']], o, atualizar),
      cor,
      escolha('Espaçamento', 'densidade', [['compacta', 'Compacto'], ['normal', 'Normal'], ['ampla', 'Amplo']], o, atualizar),
      ...soPdf, ...soImagem,
      marcas('Incluir', [['aluno', 'Dados do aluno'], ['codigos', 'Códigos'], ['faltas', 'Faltas'], ['vazias', 'Colunas vazias'],
        ['legendas', 'Legendas'], ['situacao', 'Situação do componente'], ['coloridas', 'Notas coloridas']], o, atualizar),
    );

    function atualizar() {
      const pdf = o.formato === 'pdf';
      soPdf.forEach((e) => { e.hidden = !pdf; });
      soImagem.forEach((e) => { e.hidden = pdf; });
      cor.hidden = o.estilo === 'classico';
      if (!caixa.isConnected) return;
      Swal.getConfirmButton().textContent = pdf ? 'Baixar PDF' : 'Baixar imagem';
      Swal.getDenyButton().style.display = pdf ? 'none' : 'inline-block';
      Swal.resetValidationMessage();
      const folha = montarFolha(boletim, o);
      raiz.replaceChildren(folha);
      moldura.style.cssText = '';
      ajustarLargura(folha, larguraBase(o));
      const largura = folha.offsetWidth;
      let k = (previa.clientWidth - 32) / largura;
      let altura = folha.offsetHeight;
      let desloca = 0;
      if (pdf) {
        // A folha dentro do A4, com as mesmas margens do arquivo.
        const [pw, ph] = PAGINA[o.orientacao];
        const papel = Math.min(previa.clientWidth - 32, (previa.clientHeight - 32) * (o.umaPagina ? pw / ph : 99));
        const pt = papel / pw;
        let escala = (pw - 2 * MARGEM_PT) / largura;
        if (o.umaPagina) escala = Math.min(escala, (ph - 2 * MARGEM_PT) / altura);
        k = escala * pt;
        desloca = (papel - largura * k) / 2;
        moldura.style.width = papel + 'px';
        moldura.style.height = Math.max(ph * pt, altura * k + 2 * MARGEM_PT * pt) + 'px';
        moldura.style.paddingTop = MARGEM_PT * pt + 'px';
        moldura.style.boxSizing = 'border-box';
      } else {
        moldura.style.width = largura * k + 'px';
        moldura.style.height = altura * k + 'px';
      }
      moldura.style.background = getComputedStyle(folha).backgroundColor;
      folha.style.transformOrigin = '0 0';
      folha.style.transform = 'translateX(' + desloca + 'px) scale(' + k + ')';
    }

    const gerar = () => comFolha(boletim, o, (folha) => (o.formato === 'pdf' ? gerarPdf(folha, o) : gerarPng(folha, o)));
    const falhou = (e) => {
      console.error('[SIGAA utils] exportar boletim', e);
      Swal.showValidationMessage('Não consegui gerar o arquivo. Tente outra qualidade ou formato.');
      return false;
    };

    return Swal.fire({
      title: 'Salvar boletim',
      html: caixa,
      width: 'min(1080px, calc(100vw - 24px))',
      heightAuto: false,
      scrollbarPadding: false,
      reverseButtons: true,
      showCancelButton: true,
      showDenyButton: true,
      showLoaderOnConfirm: true,
      confirmButtonText: 'Baixar PDF',
      denyButtonText: 'Copiar imagem',
      cancelButtonText: 'Cancelar',
      customClass: { container: 'sigaa-dialogo' },
      didOpen: () => { atualizar(); window.addEventListener('resize', atualizar); },
      willClose: () => window.removeEventListener('resize', atualizar),
      preConfirm: async () => {
        try {
          gravar(o);
          baixar(await gerar(), o.formato === 'pdf' ? 'pdf' : 'png');
          return true;
        } catch (e) {
          return falhou(e);
        }
      },
      preDeny: async () => {
        try {
          gravar(o);
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': gerar() })]);
          Swal.getDenyButton().textContent = 'Copiada!';
          setTimeout(() => { if (Swal.getDenyButton()) Swal.getDenyButton().textContent = 'Copiar imagem'; }, 1800);
        } catch (e) {
          falhou(e);
        }
        return false; // continua aberto
      },
    });
  }

  window.SIGAAUtilsBoletimExport = { abrir };
})();
