/* =========================================================
   Painel de configurações do SIGAA utils.
   Botão da logo + painel em três abas: Aparência, Fundo e
   Ferramentas. Só desenha controles e guarda preferências
   (sigaa_utils_* no localStorage); quem aplica cada uma é o
   módulo dono: dark-mode.js (modo), wallpaper.js (fundo),
   painel-home.js (menu), login-auto.js (login) e tema.css
   (visual e cor), via SIGAAUtils ou evento.
   Botão e painel são filhos do documentElement: ficam fora do
   conteúdo do SIGAA. Estilos em core/painel.css.
   ========================================================= */
(function () {
  'use strict';

  const LS_VISUAL = 'sigaa_utils_visual';
  const LS_COR = 'sigaa_utils_cor';
  const LS_MENU = 'sigaa_utils_menu';
  const LS_LOGIN_AUTO = 'sigaa_utils_login_auto';
  const LS_MELHOR_BOLETIM = 'sigaa_utils_melhor_boletim';
  const LS_LOADING = 'sigaa_utils_loading';
  const LS_ANIMACOES = 'sigaa_utils_animacoes';
  const LS_DESATIVADO = 'sigaa_utils_desativado';
  const CLASSE_BOLETIM = 'sigaa-melhor-boletim';
  const URL_EVENTOS = 'https://centraldeeventos.ifc.edu.br/participante/certificates/?sigaa-utils-baixar-todos=1#sigaa-utils-baixar-todos';
  const URL_GITHUB = 'https://github.com/zebedelu/SIGAAutils';
  const CHAVE_NOTAS_BASE = 'sigaa_utils_notas_base';
  const CHAVE_NOTAS_NOTIF = 'sigaa_utils_notas_notif';
  const CHAVE_NOTAS_SCAN = 'sigaa_utils_notas_scan';
  const CAMINHO_HOME_NOTAS = '/sigaa/portais/discente/discente.jsf';
  const S = window.SIGAAUtils = window.SIGAAUtils || {}; // compartilhado entre os módulos
  const root = document.documentElement;

  // As cores em si ficam no core/tema.css, em :root[data-su-cor].
  const CORES = [
    { id: 'padrao', label: 'Padrão', cor: '#2f5bb7', escura: '#3ecf8e' },
    { id: 'azul', label: 'Azul', cor: '#2f5bb7', escura: '#6ea3ff' },
    { id: 'verde', label: 'Verde', cor: '#1d7a4a', escura: '#3ecf8e' },
    { id: 'roxo', label: 'Roxo', cor: '#7443c4', escura: '#b18cff' },
    { id: 'vinho', label: 'Vinho', cor: '#b23a5b', escura: '#ff7d9b' },
    { id: 'laranja', label: 'Laranja', cor: '#b8560f', escura: '#ff9f4f' },
    { id: 'grafite', label: 'Grafite', cor: '#4a5a72', escura: '#d3d5dc' },
  ];

  // chrome.runtime.id só existe quando a extensão está carregada de fato.
  const EXTENSAO = (() => {
    try {
      return !!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  })();

  /* ---------- preferências ---------- */

  function getVisual() {
    return localStorage.getItem(LS_VISUAL) !== 'false';
  }

  function setVisual(ativo) {
    localStorage.setItem(LS_VISUAL, ativo ? 'true' : 'false');
    root.classList.toggle('sigaa-tema', ativo);
    S.readaptar();
  }

  function getCor() {
    const v = localStorage.getItem(LS_COR);
    return CORES.some((c) => c.id === v) ? v : 'padrao';
  }

  function setCor(id) {
    localStorage.setItem(LS_COR, id);
    root.setAttribute('data-su-cor', id);
    S.readaptar();
  }

  function getMenu() {
    const v = localStorage.getItem(LS_MENU);
    if (v === 'padrao' || v === 'lateral' || v === 'topo') return v;
    return localStorage.getItem('sigaa_utils_painel_home') === 'true' ? 'lateral' : 'padrao';
  }

  // O feature lê a mesma chave e escuta o evento, sem depender do SIGAAUtils.
  function setMenu(menu) {
    localStorage.setItem(LS_MENU, menu);
    document.dispatchEvent(new CustomEvent('sigaa-utils-menu'));
  }

  function getLoginAuto() {
    return localStorage.getItem(LS_LOGIN_AUTO) === 'true';
  }

  // Desligar apaga as credenciais do cofre (core/login-auto.js).
  function setLoginAuto(ativo) {
    localStorage.setItem(LS_LOGIN_AUTO, ativo ? 'true' : 'false');
    if (!ativo && S.apagarLogin) S.apagarLogin();
    document.dispatchEvent(new CustomEvent('sigaa-utils-login-auto'));
  }

  // Padrão ligado: preserva o comportamento de quem já usa a extensão.
  function getMelhorBoletim() {
    return localStorage.getItem(LS_MELHOR_BOLETIM) !== 'false';
  }

  function setMelhorBoletim(ativo) {
    localStorage.setItem(LS_MELHOR_BOLETIM, ativo ? 'true' : 'false');
    root.classList.toggle(CLASSE_BOLETIM, !!ativo);
  }

  // Padrão ligado; a tela em si é do core/carregamento.js.
  function getLoading() {
    return localStorage.getItem(LS_LOADING) !== 'false';
  }

  function setLoading(ativo) {
    localStorage.setItem(LS_LOADING, ativo ? 'true' : 'false');
  }

  function getAnimacoes() {
    return localStorage.getItem(LS_ANIMACOES) !== 'false';
  }

  function setAnimacoes(ativo) {
    localStorage.setItem(LS_ANIMACOES, ativo ? 'true' : 'false');
    root.classList.toggle('sigaa-anima', ativo);
  }

  // Troca de aparência suave: um véu da cor antiga cobre a página e esmaece.
  // Não é View Transition porque ela engole os cliques enquanto dura.
  function suave(fn) {
    return (valor) => {
      if (getAnimacoes()) {
        const antigo = document.getElementById('sigaa-veu');
        if (antigo) antigo.remove();
        const veu = document.createElement('div');
        veu.id = 'sigaa-veu';
        veu.style.background = getComputedStyle(root).getPropertyValue('--su-pagina');
        veu.addEventListener('animationend', () => veu.remove());
        setTimeout(() => veu.remove(), 600); // "reduzir movimento": não há animationend
        root.appendChild(veu);
      }
      fn(valor);
    };
  }

  function isDesativado() {
    try { return localStorage.getItem(LS_DESATIVADO) === 'true'; } catch (e) { return false; }
  }

  Object.assign(S, {
    getVisual, setVisual, getCor, setCor, getMenu, setMenu,
    getLoginAuto, setLoginAuto, getMelhorBoletim, setMelhorBoletim,
  });

  /* ---------- peças do painel ---------- */

  function criar(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto != null) el.textContent = texto;
    return el;
  }

  function criarInterruptor(rotulo, dica, ligado, aoMudar) {
    const label = criar('label', 'settings-item');
    const textos = criar('span', 'settings-textos');
    textos.appendChild(criar('span', 'settings-rotulo', rotulo));
    if (dica) textos.appendChild(criar('span', 'settings-dica', dica));
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = 'settings-switch';
    check.setAttribute('role', 'switch');
    check.checked = ligado;
    check.addEventListener('change', () => aoMudar(check.checked));
    label.append(textos, check);
    label.check = check;
    return label;
  }

  // Grupo de rádios nativos (setas do teclado funcionam sem código extra).
  function criarEscolha(titulo, classe, nome, opcoes, atual, aoMudar, montar) {
    const grupo = criar('fieldset', 'settings-escolha ' + classe);
    grupo.appendChild(criar('legend', 'settings-rotulo', titulo));
    const caixa = criar('div', 'settings-opcoes');
    opcoes.forEach((op) => {
      const label = criar('label', 'settings-opcao');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = nome;
      radio.value = op.id;
      radio.checked = op.id === atual;
      radio.addEventListener('change', () => { if (radio.checked) aoMudar(op.id); });
      label.appendChild(radio);
      if (montar) montar(label, op);
      label.appendChild(criar('span', 'settings-opcao-texto', op.label));
      caixa.appendChild(label);
    });
    grupo.appendChild(caixa);
    return grupo;
  }

  function criarAjuste(rotulo, nome, unidade) {
    const [, min, max] = S.AJUSTES[nome];
    const label = criar('label', 'settings-ajuste');
    const valor = criar('output', 'settings-valor');
    const range = document.createElement('input');
    range.type = 'range';
    range.min = String(min);
    range.max = String(max);
    range.value = String(S.getAjuste(nome));
    const mostrar = () => { valor.textContent = range.value + unidade; };
    range.addEventListener('input', () => { mostrar(); S.setAjuste(nome, Number(range.value)); });
    mostrar();
    label.append(criar('span', 'settings-rotulo', rotulo), valor, range);
    return label;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function criarIcone(tipo) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'settings-action-icon');
    svg.setAttribute('data-icon', tipo);

    const desenhos = tipo === 'tabela'
      ? ['M4 4h16v16H4z', 'M4 9h16', 'M4 14h16', 'M9 9v11', 'M15 9v11']
      : ['M4 4h16v12H4z', 'M8 8h6', 'M8 11h4'];

    desenhos.forEach((d) => {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    });

    if (tipo !== 'tabela') {
      // selo + fita: lê como diploma, não como "documento com check"
      const selo = document.createElementNS(SVG_NS, 'circle');
      selo.setAttribute('cx', '16');
      selo.setAttribute('cy', '13');
      selo.setAttribute('r', '2.2');
      svg.appendChild(selo);
      const fita = document.createElementNS(SVG_NS, 'path');
      fita.setAttribute('d', 'M14.8 14.8 14.2 18l1.8-1 1.8 1-.6-3.2');
      svg.appendChild(fita);
    }
    return svg;
  }

  function criarBotaoFerramenta(rotulo, tipoIcone, acao) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'settings-action';
    if (acao) botao.setAttribute('data-acao', acao);
    const label = document.createElement('span');
    label.className = 'settings-action-label';
    label.textContent = rotulo;
    botao.appendChild(label);
    botao.appendChild(criarIcone(tipoIcone));
    botao.__rotulo = label;
    return botao;
  }

  // Link do repositório no rodapé do painel: logo do GitHub + texto.
  function criarLinkGithub() {
    const link = document.createElement('a');
    link.className = 'settings-github';
    link.href = URL_GITHUB;
    link.target = '_blank';
    link.rel = 'noopener';

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'settings-github-icon');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z');
    svg.appendChild(path);

    const label = document.createElement('span');
    label.textContent = 'Abrir GitHub do projeto';

    link.appendChild(svg);
    link.appendChild(label);
    return link;
  }

  function lerBaseNotas() {
    try {
      const bruto = localStorage.getItem(CHAVE_NOTAS_BASE);
      if (!bruto) return null;
      const obj = JSON.parse(bruto);
      return obj && obj.v === 1 && Array.isArray(obj.materias) && obj.materias.length ? obj : null;
    } catch (e) {
      return null;
    }
  }

  function temBaseNotas() {
    return !!lerBaseNotas();
  }

  function notificacoesNotasAtivas() {
    try { return localStorage.getItem(CHAVE_NOTAS_NOTIF) === 'true'; } catch (e) { return false; }
  }

  function naHomeNotas() {
    try {
      if (!/\/portais\/discente\/discente\.jsf$/.test(String(location.pathname || ''))) return false;
      if (document.getElementById('baseLayout') && document.getElementById('barraEsquerda')) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  function iniciarNotas() {
    try { sessionStorage.setItem(CHAVE_NOTAS_SCAN, String(Date.now())); } catch (e) { /* sem sessionStorage */ }

    if (naHomeNotas()) {
      const api = window.SIGAAUtilsNotasAlteradas;
      if (api && typeof api.iniciarVarredura === 'function' && api.iniciarVarredura()) return;
    }
    window.location.assign(CAMINHO_HOME_NOTAS);
  }

  /* ---------- abas ---------- */

  function abaAparencia() {
    const aba = criar('div');
    aba.appendChild(criarInterruptor('Visual moderno', 'Novo estilo para telas, tabelas e formulários',
      getVisual(), suave(setVisual)));
    aba.appendChild(criarEscolha('Modo', 'settings-segmentos', 'sigaa-utils-modo', [
      { id: 'claro', label: 'Claro' },
      { id: 'escuro', label: 'Escuro' },
      { id: 'auto', label: 'Sistema' },
    ], S.getModo(), suave(S.setModo)));
    aba.appendChild(criarEscolha('Cor de destaque', 'settings-cores', 'sigaa-utils-cor', CORES, getCor(), suave(setCor),
      (label, op) => {
        label.title = op.label;
        label.style.setProperty('--cor', op.id === 'padrao' ? 'linear-gradient(90deg, ' + op.cor + ' 50%, ' + op.escura + ' 50%)' : op.cor);
        label.style.setProperty('--cor-escura', op.id === 'padrao' ? 'linear-gradient(90deg, ' + op.cor + ' 50%, ' + op.escura + ' 50%)' : op.escura);
        label.style.setProperty('--anel', op.cor);
        label.style.setProperty('--anel-escuro', op.escura);
        label.appendChild(criar('span', 'settings-amostra'));
      }));
    aba.appendChild(criarEscolha('Menu', 'settings-segmentos', 'sigaa-utils-menu', [
      { id: 'padrao', label: 'Original' },
      { id: 'lateral', label: 'Lateral' },
      { id: 'topo', label: 'Topo' },
    ], getMenu(), suave(setMenu)));
    aba.appendChild(criar('p', 'settings-dica', 'O menu lateral aparece só na página inicial.'));
    aba.appendChild(criarInterruptor('Ícones modernos', 'Troca os ícones do SIGAA; marcas e fotos ficam',
      S.getIcones(), S.setIcones));
    aba.appendChild(criarInterruptor('Notas coloridas', 'Destaca notas, faltas e situação no boletim',
      getMelhorBoletim(), setMelhorBoletim));
    aba.appendChild(criarInterruptor('Animações', 'Transições em páginas, menus e painéis',
      getAnimacoes(), setAnimacoes));
    aba.appendChild(criarInterruptor('Tela de carregamento', 'Cobre a página até o novo visual estar pronto',
      getLoading(), setLoading));
    return aba;
  }

  function abaFundo() {
    const aba = criar('div');
    const NOME = 'sigaa-utils-fundo';
    const status = criar('p', 'settings-dica settings-status');
    status.setAttribute('role', 'status');

    const marcar = () => {
      const atual = S.getFundo();
      aba.querySelectorAll('input[name="' + NOME + '"]').forEach((r) => { r.checked = r.value === atual; });
      aba.classList.toggle('settings-sem-fundo', atual === 'nenhum');
      botaoArquivo.classList.toggle('settings-action-ativa', atual === 'arquivo');
      url.classList.toggle('settings-action-ativa', atual === 'url');
    };

    ['Cores', 'Padrões', 'Animados'].forEach((grupo) => {
      aba.appendChild(criarEscolha(grupo, 'settings-fundos', NOME,
        S.FUNDOS.filter((f) => f.grupo === grupo), S.getFundo(),
        suave((id) => { status.textContent = ''; S.setFundo(id); marcar(); }),
        (label, op) => label.appendChild(criar('span', 'settings-miniatura su-fundo-' + op.id))));
    });

    aba.appendChild(criar('p', 'settings-rotulo', 'Sua imagem'));
    const arquivo = document.createElement('input');
    arquivo.type = 'file';
    arquivo.accept = 'image/*';
    arquivo.hidden = true;
    const botaoArquivo = criar('button', 'settings-action', 'Escolher do computador');
    botaoArquivo.type = 'button';
    botaoArquivo.disabled = !EXTENSAO;
    botaoArquivo.addEventListener('click', () => arquivo.click());
    arquivo.addEventListener('change', () => {
      const escolhido = arquivo.files[0];
      arquivo.value = '';
      if (!escolhido) return;
      status.textContent = 'Preparando a imagem…';
      S.setArquivoFundo(escolhido).then((ok) => {
        status.textContent = ok ? '' : 'Não foi possível usar essa imagem.';
        marcar();
      });
    });

    const url = document.createElement('input');
    url.type = 'url';
    url.className = 'url-input';
    url.placeholder = 'Ou cole o link de uma imagem';
    url.setAttribute('aria-label', 'Link da imagem de fundo');
    url.value = S.getUrlFundo();
    url.addEventListener('change', () => {
      const valor = url.value.trim();
      if (!valor) {
        if (S.getFundo() === 'url') S.setFundo('nenhum');
        status.textContent = '';
      } else {
        status.textContent = S.setUrlFundo(valor) ? '' : 'O link precisa começar com http:// ou https://';
      }
      marcar();
    });
    // Reaplicar o mesmo link não dispara "change".
    url.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && S.setUrlFundo(url.value.trim())) marcar();
    });
    aba.append(botaoArquivo, arquivo, url, status);

    const ajustes = criar('div', 'settings-ajustes');
    ajustes.append(
      criarAjuste('Desfoque', 'desfoque', ' px'),
      criarAjuste('Escurecer', 'escurecer', '%'),
      criarAjuste('Opacidade da página', 'opacidade', '%')
    );
    ajustes.appendChild(criar('p', 'settings-dica', 'O desfoque não vale para o Fogo Roxo; a opacidade precisa do visual moderno.'));
    aba.appendChild(ajustes);
    marcar();
    return aba;
  }

  function abaFerramentas(aoAbrir) {
    const aba = criar('div');

    const login = criarInterruptor('Login automático',
      'Salve usuário e senha na tela de login. Ficam cifrados na extensão; desligar apaga os dois.',
      getLoginAuto(), setLoginAuto);
    document.addEventListener('sigaa-utils-login-auto', () => { login.check.checked = getLoginAuto(); });
    aba.appendChild(login);

    // Ferramenta: baixar todos os certificados dos eventos (só quando o
    // content script roda no host da Central de Eventos).
    if (EXTENSAO) {
      const botaoEventos = criarBotaoFerramenta('Baixar certificados de eventos', 'diploma', 'certificados');
      botaoEventos.onclick = async () => {
        const ok = await S.confirmar(
          'Ao continuar, você será levado para a página de eventos oficial do IFC '
          + 'e a extensão vai rodar uma automação para baixar todos os certificados '
          + 'dos seus eventos. Isso pode levar até dois minutos; não feche a aba e '
          + 'não clique na página durante o download. Caso você não esteja logado, '
          + 'faça login e a automação irá executar.',
          { title: 'Baixar certificados', confirmButtonText: 'Continuar' }
        );
        if (!ok) return;
        window.location.assign(URL_EVENTOS);
      };
      aba.appendChild(botaoEventos);
    }

    // Ferramenta: salvar a primeira varredura e depois verificar mudanças.
    const botaoNotas = criarBotaoFerramenta(
      temBaseNotas() ? 'Verificar notas alteradas' : 'Salvar notas', 'tabela', 'notas'
    );
    const podeNotificar = EXTENSAO
      && typeof chrome !== 'undefined' && chrome.runtime
      && typeof chrome.runtime.sendMessage === 'function';

    botaoNotas.onclick = async () => {
      const api = window.SIGAAUtilsNotasAlteradas;
      if (api && typeof api.estaVarrendo === 'function' && api.estaVarrendo()) {
        S.avisar('A verificação de notas já está em andamento.');
        return;
      }

      const temBase = temBaseNotas();
      const ok = await S.confirmar(temBase
        ? 'Isso irá fazer várias requisições em diferentes páginas do SIGAA para pegar as notas e verificar se alguma delas mudou desde a última varredura. Pode demorar um pouco.'
        : 'Isso irá fazer várias requisições em diferentes páginas do SIGAA para pegar as notas de todas as matérias e salvar a primeira varredura, para comparar depois. Pode demorar um pouco.',
        { title: temBase ? 'Verificar notas' : 'Salvar notas', confirmButtonText: 'Continuar' });
      if (!ok) return;

      if (podeNotificar && !notificacoesNotasAtivas()) {
        const ativar = await S.confirmar('Gostaria de ativar notificações para quando terminar?',
          { confirmButtonText: 'Ativar', cancelButtonText: 'Agora não' });
        if (ativar) {
          try { localStorage.setItem(CHAVE_NOTAS_NOTIF, 'true'); } catch (e) { /* sem localStorage */ }
        }
      }

      iniciarNotas();
    };
    aba.appendChild(botaoNotas);

    function atualizarRotulo() {
      botaoNotas.__rotulo.textContent = temBaseNotas() ? 'Verificar notas alteradas' : 'Salvar notas';
    }
    document.addEventListener('sigaa-utils-notas-atualizadas', atualizarRotulo);
    aoAbrir.push(atualizarRotulo);
    return aba;
  }

  function montarAbas(painel, abas) {
    const lista = criar('div', 'settings-abas');
    lista.setAttribute('role', 'tablist');
    lista.setAttribute('aria-label', 'Seções');
    const corpo = criar('div', 'settings-corpo');
    const botoes = [];
    const paineis = [];

    const ativar = (i, focar) => {
      botoes.forEach((b, n) => {
        b.setAttribute('aria-selected', String(n === i));
        b.tabIndex = n === i ? 0 : -1;
        paineis[n].hidden = n !== i;
      });
      corpo.scrollTop = 0;
      if (focar) botoes[i].focus();
    };

    abas.forEach(([titulo, conteudo], i) => {
      const b = criar('button', 'settings-aba', titulo);
      b.type = 'button';
      b.id = 'settings-aba-' + i;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'settings-secao-' + i);
      b.addEventListener('click', () => ativar(i));
      b.addEventListener('keydown', (e) => {
        const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (passo) ativar((i + passo + abas.length) % abas.length, true);
      });
      conteudo.id = 'settings-secao-' + i;
      conteudo.setAttribute('role', 'tabpanel');
      conteudo.setAttribute('aria-labelledby', b.id);
      botoes.push(b);
      paineis.push(conteudo);
      lista.appendChild(b);
      corpo.appendChild(conteudo);
    });
    painel.append(lista, corpo);
    ativar(0);
  }

  function main() {
    const botao = document.createElement('button');
    botao.id = 'button-mode';
    botao.type = 'button';
    botao.title = 'Configurações';
    botao.setAttribute('aria-label', 'Configurações do SIGAA utils');
    botao.setAttribute('aria-controls', 'settings-panel');

    // A logo é o próprio botão; sem runtime (teste/ambiente sem extensão) fica o ⚙.
    if (EXTENSAO && typeof chrome.runtime.getURL === 'function') {
      const logo = document.createElement('img');
      logo.className = 'button-mode-logo';
      logo.src = chrome.runtime.getURL('images/logo.webp');
      logo.alt = '';
      botao.appendChild(logo);
    } else {
      botao.textContent = '⚙';
    }

    const painel = document.createElement('div');
    painel.id = 'settings-panel';
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-label', 'Configurações do SIGAA utils');
    root.append(botao, painel);

    const aoAbrir = [];
    const abrir = (aberto) => {
      painel.style.display = aberto ? '' : 'none';
      botao.setAttribute('aria-expanded', String(aberto));
      if (aberto) aoAbrir.forEach((fn) => fn());
    };
    const estaAberto = () => painel.style.display !== 'none';
    abrir(false);
    botao.addEventListener('click', () => abrir(!estaAberto()));
    document.addEventListener('click', (e) => {
      // botao.contains: o clique pode cair na <img> da logo, não no <button>.
      const noModal = e.target.closest && e.target.closest('.swal2-container');
      if (!noModal && !painel.contains(e.target) && !botao.contains(e.target)) abrir(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !estaAberto() || document.querySelector('.swal2-container')) return;
      abrir(false);
      botao.focus();
    });

    // Desativado: os outros módulos nem carregaram; só o interruptor aparece.
    if (!isDesativado()) {
      root.classList.toggle(CLASSE_BOLETIM, getMelhorBoletim());
      montarAbas(painel, [
        ['Aparência', abaAparencia()],
        ['Fundo', abaFundo()],
        ['Ferramentas', abaFerramentas(aoAbrir)],
      ]);
    }

    const rodape = criar('div', 'settings-rodape');
    // Grava e recarrega: aplicar (ou desfazer) sem sobras exige página nova.
    rodape.appendChild(criarInterruptor('Desativar SIGAAutils', null, isDesativado(), (ligado) => {
      try { localStorage.setItem(LS_DESATIVADO, ligado ? 'true' : 'false'); } catch (e) { /* sem localStorage */ }
      window.location.reload();
    }));
    if (!isDesativado()) rodape.appendChild(criarLinkGithub());
    painel.appendChild(rodape);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main);
  else main();
})();
