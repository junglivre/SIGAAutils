/* =========================================================
   Ícones modernos no lugar dos gif/png do SIGAA.
   Desenhos do Lucide em lib/lucide-icones.js.
   Imagens: a regra acha o ícone pelo nome do arquivo e, se o
   nome for desconhecido, pelo title/alt; a <img> só ganha
   data-su-icone. src, onclick e alt não mudam, então os
   scripts do SIGAA que trocam o src continuam funcionando.
   Ícones que o SIGAA põe por background entram pelos seletores
   de FUNDOS. Tudo depende de html.sigaa-icones (interruptor
   "Ícones modernos" do painel).
   Marcas e fotos nunca são trocadas: ver MARCAS. Na dúvida, o
   ícone original fica.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const LS_ICONES = 'sigaa_utils_icones';
  const ATTR = 'data-su-icone';
  const LADO_MAX = 56; // maior que isto é banner, foto ou logo
  const root = document.documentElement;
  const DESENHOS = window.SIGAAUtilsLucide || {};

  // Logos, marcas de terceiros (inclusive de formatos de arquivo), fotos e enfeites de layout.
  const MARCAS = /lattes|encceja|\btae\b|enem|sisu|orcid|capes|pergamum|comperve|cnpq|scielo|governo|brasil|brasao|logo|imd|sigpp|sipac|sigrh|sigadmin|google|facebook|twitter|instagram|youtube|whatsapp|linkedin|moodle|creative|pdf|acrobat|excel|xls|word|powerpoint|ppt|\bdoc\b|\bod[tsp]\b|captcha|foto|picture|avatar|banner|spacer|blank|pixel|transparen|barra|fundo\b|\bbg\b|painel bg|divider|div left|botao menu|botao bank|curva/;

  // Ordem importa: a primeira que casar vale. Nome já sem acento, em minúsculas e com espaços.
  const REGRAS = [
    [/^(indicator|ajax|load|carregando|aguarde|progress)/, 'loader-circle', 'girar'],
    [/required|obrigatorio|asteris/, 'asterisk', 'perigo'],
    [/^(document|page white|page|file|arquivo|doc) (edit|alterar|editar)|page white edit/, 'file-pen'],
    [/^(document|page white|page|file) (view|find|magnify|search)|page find|detalh|^detail/, 'file-search'],
    [/^(document|page white|page|file) (new|add)/, 'file-plus'],
    [/^(document|page white|page|file) (delete|remove)/, 'trash-2', 'perigo'],
    [/^page white put/, 'chart-column'],
    [/(user|usuario|group|pessoa|aluno).*(add|novo|new|incluir|adicionar)|(novo|adicionar|incluir|cadastrar).*(user|usuario|pessoa|aluno|discente)/, 'user-plus'],
    [/user.*(view|find|magnify)/, 'user-search'],
    [/user.*(preferences|check|ok)/, 'user-check'],
    [/user.*(delete|remove)/, 'user-minus', 'perigo'],
    [/folder wrench|config|engrenagem|gear|\bcog\b|wrench|administracao|ferramenta/, 'settings'],
    [/^(delete|trash|lixeira|remover?|excluir|apagar)|\b(excluir|remover|apagar|delete|remove|lixeira)\b/, 'trash-2', 'perigo'],
    [/estorn|desfazer|undo/, 'undo-2'],
    [/^(cross|cancel|cancelar|fechar|close|error|erro|invalidado|negado|reprov)|\bcancelar\b/, 'circle-x', 'perigo'],
    [/warning|alerta|atencao|exclamation|prova semana|aviso|pendente/, 'triangle-alert', 'aviso'],
    [/printer|imprimir|impress|\bprint\b/, 'printer'],
    [/adiciona|\badd\b|\bnovo\b|\bnova\b|plus|\bmais\b|incluir|cadastrar/, 'circle-plus'],
    [/alterar|editar|\bedit\b|pencil|lapis|\bmedio\b/, 'square-pen'],
    [/visualizar|\bview\b|buscar|lupa|zoom|consultar|procurar|search|\bver\b|pesquisar/, 'search'],
    [/email go|enviar|\bsend\b|submit|submeter/, 'send'],
    [/email|mailbox|mensage|\bmsg\b|caixa postal|envelope|\bmail\b/, 'mail'],
    [/notific|chamado|\bbell\b|sino/, 'bell'],
    [/problema|noticia|megafone|anuncio/, 'megaphone'],
    [/forum|coment|comment|discuss/, 'messages-square'],
    [/chat|conversa|\bsae\b/, 'message-circle'],
    [/video|filme|\bcamera\b/, 'video'],
    [/enquete|grafico|\bgraph\b|\bchart\b|estatistica/, 'chart-column'],
    [/questionario|tarefa|\btask\b|checklist/, 'list-checks'],
    [/report edit|atividade|avaliac|\bprovas?\b/, 'clipboard-list'],
    [/frequencia|cal prefs|presenca/, 'calendar-check'],
    [/calend|agenda|\bdata\b|\bdate\b/, 'calendar'],
    [/historico|history/, 'history'],
    [/clock|relogio|horario|\btempo\b/, 'clock'],
    [/comprovante|vcard|cracha|identidade|carteir/, 'id-card'],
    [/diploma|certificad|atestado|declarac/, 'file-badge'],
    [/estrela|\bstar\b|favorit/, 'star'],
    [/coin|money|dinheiro|bolsa|\bsco\b|pagamento|\bgru\b/, 'hand-coins'],
    [/refresh|atualizar|recarregar|reload|sincron/, 'refresh-cw'],
    [/\block\b|cadeado|bloque|trancar/, 'lock'],
    [/unlock|desbloque/, 'lock-open'],
    [/chave|\bkey\b|senha|\badmin\b/, 'key-round'],
    [/ajuda|\bhelp\b|duvida|manual|interrogacao/, 'circle-question-mark'],
    [/\binfo\b|informac/, 'info', 'info'],
    [/download|baixar/, 'download'],
    [/upload|enviar arquivo/, 'upload'],
    [/anexo|anexar|attach|clip\b/, 'paperclip'],
    [/porta arquivo|porta file|pasta|folder|material|materiais/, 'folder-open'],
    [/\blink\b|corrente/, 'link'],
    [/primeira|\bfirst\b|retroceder/, 'chevrons-left'],
    [/ultima|\blast\b/, 'chevrons-right'],
    [/voltar|anterior|\bprev|\bback\b|seta esq|\besquerda\b/, 'chevron-left'],
    [/avancar|proxim|\bnext\b|\barrow\b|seta dir|\bdireita\b|continuar/, 'chevron-right'],
    [/seta baixo|\bdown\b|expandir|\bbaixo\b/, 'chevron-down'],
    [/seta cima|\bup\b|recolher|\bcima\b/, 'chevron-up'],
    [/^seta|selecionar|table go/, 'circle-arrow-right'],
    [/check|\bok\b|valida|confirm|aprov|selecionado|\baccept\b|\btick\b|sucesso/, 'circle-check', 'certo'],
    [/familiar|group|turma|alunos|participante|\busers\b|equipe|membros/, 'users'],
    [/biblioteca|acervo|livro|\bbook\b|\btecnico\b/, 'book-open'],
    [/listar|\btable\b|tabela|\blista\b|\blist\b/, 'table'],
    [/\bnota\b|\bnotas\b|conteudo|relatorio|report|documento|document|page white|\bpage\b|extrato|plano|texto|\barquivo\b|historic|resumo/, 'file-text'],
    [/^user|usuario|pessoal|perfil|discente|docente|\btutor\b/, 'user'],
    [/modulo/, 'layout-grid'],
    [/^extensao/, 'handshake'],
    [/graduacao/, 'graduation-cap'],
    [/^pesquisa/, 'flask-conical'],
    [/monitoria/, 'presentation'],
    [/infra/, 'network'],
    [/^saude/, 'heart-pulse'],
    [/^infantil/, 'palette'],
    [/reitor/, 'building-2'],
    [/menu unidade/, 'house'],
    [/processo/, 'ticket'],
    [/internaciona|\bead\b|distancia|\bworld\b|globo/, 'globe'],
    [/estagio|empresa|\blato\b|stricto/, 'briefcase-business'],
  ];

  // Menu do portal: o rótulo diz mais que o arquivo.
  const MENU = [
    [/^ensino/, 'book-open'], [/^pesquisa/, 'flask-conical'], [/^extensao/, 'handshake'],
    [/^monitoria/, 'presentation'], [/^acoes associadas/, 'puzzle'], [/^biblioteca/, 'library-big'],
    [/^bolsas/, 'hand-coins'], [/^estagio/, 'briefcase-business'], [/^relacoes internacionais/, 'globe'],
    [/^ambientes? virtua/, 'monitor'], [/^avaliacao/, 'clipboard-check'], [/^outros/, 'ellipsis'],
  ];

  // Ícones por background: [seletor, ícone]. Viram ::before no espaço que o SIGAA já reserva.
  const USUARIO = '#painel-usuario #menu-usuario li';
  const FUNDOS = [
    [USUARIO + '.modulos a', 'layout-grid'], [USUARIO + '.menus a', 'house'],
    [USUARIO + '.chamado a', 'bell'], [USUARIO + '.chamados-abertos a', 'ticket'],
    [USUARIO + '.caixa-postal a', 'mail'], [USUARIO + ':is(.dados-pessoais, .pessoal, .senha) a', 'key-round'],
    [USUARIO + '.admin a', 'settings'], [USUARIO + '.problema a', 'megaphone'],
    [USUARIO + ':is(.ajuda, .manuais) a', 'circle-question-mark'],
    ['.voltar a', 'chevron-left'], ['div.ajuda', 'circle-question-mark'],
    ['.itemMenuHeaderTurma', 'users'], ['.itemMenuHeaderAlunos', 'id-card'], ['.itemMenuHeaderDE', 'book-open'],
    ['.itemMenuHeaderMateriais', 'folder-open'], ['.itemMenuHeaderAtividades', 'clipboard-list'],
    ['.itemMenuHeaderConfig', 'settings'], ['.itemMenuHeaderRelatorios', 'chart-column'],
    ['.itemMenuHeaderAjuda', 'circle-question-mark'], ['.itemMenuHeaderQuestionarios', 'list-checks'],
  ];
  // Fora de propósito, são marcas: encceja, metropole_digital, vestibular, biblioteca, ensino_rede,
  // portal_rede e portal_tae (ver core/modulos.css).
  const MODULOS = {
    infantil: 'palette', fundamental: 'pencil', tecnicoIntegrado: 'puzzle', medio: 'pencil',
    tecnico: 'book-open', formacao_complementar: 'book-open', graduacao: 'graduation-cap',
    stricto_sensu: 'briefcase-business', lato_sensu: 'briefcase-business', pesquisa: 'flask-conical',
    extensao: 'handshake', monitoria: 'presentation', acoes_associadas: 'puzzle', nee: 'heart-handshake',
    diploma: 'file-badge', central_estagios: 'briefcase-business', pap: 'clipboard-list',
    relacoes_internacionais: 'globe', administracao: 'settings', prodocente: 'user-check',
    infra_fisica: 'network', ead: 'globe', sae: 'message-circle', ouvidoria: 'megaphone', planejamento: 'clipboard-list', rtd: 'file-pen',
    ambiente_virtual: 'monitor', saude: 'heart-pulse', portal_avaliacao: 'clipboard-check',
  };
  const PORTAIS = {
    discente: 'graduation-cap', docente: 'presentation', tutor: 'presentation', portal_reitor: 'building-2',
    portal_lato: 'user', portal_stricto: 'user', portal_graduacao: 'user', portal_relatorios: 'chart-column',
    portal_concedente_estagio: 'briefcase-business', portal_familiar: 'users', portal_egresso: 'graduation-cap',
  };
  // Sem lugar para ::before (posição e tamanho variam): SVG no próprio background, em cor fixa
  // que serve ao claro e ao escuro. [seletor, ícone, cor, tamanho]
  const FIXOS = [
    ['#painel-erros ul.info', 'info', '#3b82f6', 26], ['#painel-erros ul.warning', 'triangle-alert', '#e8960c', 26],
    ['#painel-erros ul.erros', 'circle-x', '#e5484d', 26],
    [':is(.required, .obrigatorio, .obrigatorioModalPanel)', 'asterisk', '#e5484d', 11],
    ['.abrir', 'chevron-down', '#8b8d98', 16], ['.fechar', 'chevron-up', '#8b8d98', 16],
    ['li.selecionado', 'check', '#30a46c', 14], ['li.adiciona', 'plus', '#30a46c', 14],
  ];
  const LISTAS = [['validado', 'circle-check', '#30a46c'], ['invalidado', 'circle-x', '#e5484d'], ['pendente', 'clock', '#e8960c']];

  /* ---------- escolha do ícone ---------- */

  function normalizar(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function procurar(regras, texto) {
    const r = texto ? regras.find(([re]) => re.test(texto)) : null;
    return r && DESENHOS[r[1]] ? { nome: r[1], tom: r[2] || '' } : null;
  }

  function iconeDe(img) {
    let url;
    try { url = new URL(img.getAttribute('src') || '', location.href); } catch (e) { return null; }
    if (url.host !== location.host) return null; // imagem de fora: conteúdo de alguém
    if (img.closest('.foto, [class*="foto"], [id*="foto"], .pessoal-docente')) return null; // foto de perfil
    const caminho = decodificar(url.pathname).replace(/;.*$/, ''); // ;jsessionid=...
    if (!/\/(img|imgs|images|imagens|icones|icons|ThemeOffice)\//i.test(caminho)) return null;
    const m = /\/([^/]+)\.(gif|png|svg|ico)$/i.exec(caminho);
    if (!m) return null;
    const arquivo = normalizar(m[1].replace(/([a-z])([A-Z])/g, '$1 $2'));
    if (MARCAS.test(arquivo) || /\/(governo|ensino_rede)\/|menu_sigaa\/biblioteca\./.test(caminho)) return null;

    const noMenu = img.closest('.ThemeOfficeMainItem, .sigaa-painel-folder-summary');
    return (noMenu && procurar(MENU, normalizar(noMenu.textContent)))
      || procurar(REGRAS, arquivo)
      || rotulo(img);
  }

  function rotulo(img) {
    const texto = normalizar(img.getAttribute('title') || img.getAttribute('alt'));
    return MARCAS.test(texto) ? null : procurar(REGRAS, texto);
  }

  function decodificar(texto) {
    try { return decodeURIComponent(texto); } catch (e) { return texto; }
  }

  function desmarcar(img) {
    if (!img.hasAttribute(ATTR)) return;
    img.removeAttribute(ATTR);
    img.removeAttribute('data-su-tom');
    img.style.removeProperty('--su-ic-t');
  }

  // O tamanho só é conhecido depois de carregar; até lá vale o padrão do CSS.
  function medir(img) {
    const w = img.naturalWidth || 0;
    const h = img.naturalHeight || 0;
    if (Math.max(w, h) > LADO_MAX || (h && w / h > 2)) {
      desmarcar(img);
      return;
    }
    const lado = Math.max(Number(img.getAttribute('width')) || 0, Number(img.getAttribute('height')) || 0, w, h);
    if (lado) img.style.setProperty('--su-ic-t', Math.min(36, Math.max(14, lado + (lado <= 18 ? 2 : 0))) + 'px');
  }

  function marcar(img) {
    const icone = iconeDe(img);
    if (!icone) {
      desmarcar(img);
      return;
    }
    if (img.getAttribute(ATTR) !== icone.nome) img.setAttribute(ATTR, icone.nome);
    if (icone.tom) img.setAttribute('data-su-tom', icone.tom);
    else img.removeAttribute('data-su-tom');
    if (img.tagName !== 'IMG') return; // <input type="image"> não informa o tamanho
    if (img.complete && img.naturalWidth) medir(img);
    else img.addEventListener('load', () => { if (img.hasAttribute(ATTR)) medir(img); }, { once: true });
  }

  /* ---------- estilos ---------- */

  function svg(nome, cor, lado) {
    return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + (lado || 24)
      + '" height="' + (lado || 24) + '" viewBox="0 0 24 24" fill="none" stroke="' + (cor || '#000')
      + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + DESENHOS[nome] + '</svg>') + '")';
  }

  function css() {
    const A = 'html.sigaa-icones ';
    const vazio = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"/>') + '")';
    const mascara = '-webkit-mask: var(--su-ic) center / contain no-repeat; mask: var(--su-ic) center / contain no-repeat;'
      + ' -webkit-print-color-adjust: exact; print-color-adjust: exact;';
    const partes = [
      A + ':is(img, input)[' + ATTR + '] { content: ' + vazio + '; box-sizing: border-box; width: var(--su-ic-t, 18px) !important;'
        + ' height: var(--su-ic-t, 18px) !important; padding: 0 !important; border: 0 !important; border-radius: 0 !important;'
        + ' background: var(--su-ic-cor, var(--su-acento)) !important; vertical-align: middle; ' + mascara + ' }',
      A + '[data-su-tom="perigo"] { --su-ic-cor: #e5484d; }',
      A + '[data-su-tom="aviso"] { --su-ic-cor: #e8960c; }',
      A + '[data-su-tom="certo"] { --su-ic-cor: #30a46c; }',
      A + '[data-su-tom="info"] { --su-ic-cor: #3b82f6; }',
      '@keyframes su-girar { to { transform: rotate(360deg); } }',
      '@media (prefers-reduced-motion: no-preference) { ' + A + '[data-su-tom="girar"] { animation: su-girar 1s linear infinite; } }',
      A + '.sigaa-topo-nav [' + ATTR + '], ' + A + '.sigaa-topo-nav + * [' + ATTR + '] { --su-ic-t: 16px !important; }',
    ];
    Object.keys(DESENHOS).forEach((n) => partes.push(A + '[' + ATTR + '="' + n + '"] { --su-ic: ' + svg(n) + '; }'));

    const antes = (seletores, extra) => partes.push(
      seletores.map((s) => A + s).join(', ') + ' { position: relative; background-image: none !important; }',
      seletores.map((s) => A + s + '::before').join(', ') + ' { content: ""; position: absolute; ' + extra
        + ' background: var(--su-acento); ' + mascara + ' }');
    const desenho = ([s, n]) => partes.push(A + s + '::before { --su-ic: ' + svg(n) + '; }');
    const grupos = [
      [FUNDOS.filter(([s]) => s.startsWith(USUARIO)), 'left: 7px; top: calc(50% - 7px); width: 14px; height: 14px;'],
      [FUNDOS.filter(([s]) => /^(\.voltar|div)/.test(s)), 'left: 0; top: calc(50% - 8px); width: 16px; height: 16px;'],
      [FUNDOS.filter(([s]) => s.startsWith('.itemMenu')), 'left: 14px; top: calc(50% - 9px); width: 18px; height: 18px;'],
      [Object.keys(MODULOS).map((c) => ['#modulos li.' + c, MODULOS[c]])
        .concat(Object.keys(PORTAIS).map((c) => ['#portais li.' + c, PORTAIS[c]])),
      'left: calc(50% - 12px); top: 2px; width: 24px; height: 24px; pointer-events: none;'],
    ];
    grupos.forEach(([lista, extra]) => {
      antes(lista.map(([s]) => s), extra);
      lista.forEach(desenho);
    });
    FIXOS.forEach(([s, n, cor, lado]) => partes.push(
      A + s + ' { background-image: ' + svg(n, cor, lado) + ' !important; background-size: ' + lado + 'px !important; }'));
    partes.push(A + '#painel-erros ul:is(.info, .warning, .erros) { background-position: 15px center !important; }',
      A + '#painel-erros ul:is(.info, .warning, .erros) li { list-style: none; }',
      A + '.ThemeOfficeMainItem img[' + ATTR + '] { margin-right: 5px; }');
    LISTAS.forEach(([c, n, cor]) => partes.push(A + 'li.' + c + ' { list-style-image: ' + svg(n, cor, 15) + '; }'));
    return partes.join('\n');
  }

  /* ---------- ligar e desligar ---------- */

  const ALVO = 'img, input[type="image"]';

  function varrer(no) {
    if (no.nodeType !== 1) return;
    if (no.matches(ALVO)) marcar(no);
    no.querySelectorAll(ALVO).forEach(marcar);
  }

  function getIcones() {
    try { return localStorage.getItem(LS_ICONES) !== 'false'; } catch (e) { return true; }
  }

  function setIcones(ativo) {
    localStorage.setItem(LS_ICONES, ativo ? 'true' : 'false');
    root.classList.toggle('sigaa-icones', ativo);
  }

  const estilo = document.createElement('style');
  estilo.id = 'sigaa-icones-css';
  estilo.textContent = css();
  root.appendChild(estilo);
  root.classList.toggle('sigaa-icones', getIcones());

  varrer(root);
  new MutationObserver((lista) => lista.forEach((m) => {
    if (m.type === 'attributes') {
      if (m.target.matches(ALVO)) marcar(m.target);
    } else {
      m.addedNodes.forEach(varrer);
    }
  })).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  // Durante o parse a <img> do menu chega antes do rótulo ao lado.
  document.addEventListener('DOMContentLoaded', () => varrer(root), { once: true });

  window.SIGAAUtils = window.SIGAAUtils || {};
  Object.assign(window.SIGAAUtils, { getIcones, setIcones });
})();
