/* =========================================================
   Interface e boot do SIGAA utils.
   Último script listado no manifest.json: consome os módulos
   dark-mode.js, wallpaper.js e fire.js via SIGAAUtils (já
   carregados). Constrói o botão ⚙, o painel de
   configurações e os rádios de papeis de parede
   pré-definidos (array PRESETS, visíveis só sem papel
   personalizado), e restaura as preferências salvas em
   localStorage (sigaa_utils_*). Botão e painel são anexados
   ao document.documentElement — o filter do modo escuro no
   body quebraria o position: fixed deles.
   ========================================================= */
(function () {
  'use strict';

  const LS_DARK = 'sigaa_utils_modo_escuro'; // lido no boot (quem grava é o dark-mode.js)
  const LS_PAPEL_ENABLED = 'sigaa_utils_papel_enabled';
  const LS_PAPEL_URL = 'sigaa_utils_papel_url';
  const LS_PRESET = 'sigaa_utils_papel_preset';
  const LS_LOGIN_AUTO = 'sigaa_utils_login_auto';
  const LS_MELHOR_BOLETIM = 'sigaa_utils_melhor_boletim';
  const LS_PAINEL_HOME = 'sigaa_utils_painel_home';
  const LS_DESATIVADO = 'sigaa_utils_desativado';
  const CLASSE_BOLETIM = 'sigaa-melhor-boletim';
  const URL_EVENTOS = 'https://centraldeeventos.ifc.edu.br/participante/certificates/?sigaa-utils-baixar-todos=1#sigaa-utils-baixar-todos';
  const URL_GITHUB = 'https://github.com/zebedelu/SIGAAutils';
  const CHAVE_NOTAS_BASE = 'sigaa_utils_notas_base';
  const CHAVE_NOTAS_NOTIF = 'sigaa_utils_notas_notif';
  const CHAVE_NOTAS_SCAN = 'sigaa_utils_notas_scan';
  const CAMINHO_HOME_NOTAS = '/sigaa/portais/discente/discente.jsf';
  const S = window.SIGAAUtils; // objeto compartilhado entre os módulos

  // chrome.runtime.id só existe quando a extensão está carregada de fato.
  const EXTENSAO = (() => {
    try {
      return !!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  })();

  // Papeis de parede pré-definidos (rádios do painel). Aparecem só quando o
  // papel personalizado está desligado. Adicione { id, label } p/ crescer a lista.
  const PRESETS = [
    { id: 'nenhum', label: 'Nenhum' },
    { id: 'fogo_roxo', label: 'Fogo Roxo' },
  ];

  // Preset selecionado — lido pelo fire.js via updateFire. Nenhum é o padrão.
  function getPreset() {
    const v = localStorage.getItem(LS_PRESET);
    return PRESETS.some((p) => p.id === v) ? v : 'nenhum';
  }

  // Seleciona um preset: persiste e reconcilia o fogo (updateFire)
  function setPreset(id) {
    localStorage.setItem(LS_PRESET, id);
    S.updateFire();
  }

  // Login Automático — lido pelo login-auto.js na tela de login
  function getLoginAuto() {
    return localStorage.getItem(LS_LOGIN_AUTO) === 'true';
  }

  // Melhor boletim — as cores ficam no core/style.css sob a classe no <html>.
  // Padrão ligado: preserva o comportamento de quem já usa a extensão.
  function getMelhorBoletim() {
    return localStorage.getItem(LS_MELHOR_BOLETIM) !== 'false';
  }

  function setMelhorBoletim(ativo) {
    localStorage.setItem(LS_MELHOR_BOLETIM, ativo ? 'true' : 'false');
    document.documentElement.classList.toggle(CLASSE_BOLETIM, !!ativo);
  }

  // Painel lateral da home — o feature lê a mesma chave e escuta o evento;
  // não usamos SIGAAUtils para manter o módulo independente.
  function getPainelHome() {
    return localStorage.getItem(LS_PAINEL_HOME) === 'true';
  }

  function setPainelHome(ativo) {
    localStorage.setItem(LS_PAINEL_HOME, ativo ? 'true' : 'false');
    if (typeof document.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('sigaa-utils-painel-home', { detail: { ativo: !!ativo } }));
    }
  }

  // Interruptor geral: com a chave ligada os módulos saem antes de tocar no
  // site (core/interruptor.js + guard em cada módulo). Só o ⚙ e o próprio
  // checkbox ficam; desmarcar recarrega a página com tudo de volta.
  function isDesativado() {
    try { return localStorage.getItem(LS_DESATIVADO) === 'true'; } catch (e) { return false; }
  }

  window.SIGAAUtils = window.SIGAAUtils || {};
  Object.assign(window.SIGAAUtils, {
    setPreset, getPreset, getLoginAuto, getMelhorBoletim, setMelhorBoletim,
    getPainelHome, setPainelHome,
  });

  function anexarNoRoot(el) {
    // ponytail: botão/painel/camada fora do body — o filter do modo escuro
    // quebraria o position: fixed deles (containing block = body)
    document.documentElement.appendChild(el);
  }

  function criarTituloSecao(texto) {
    const titulo = document.createElement('h3');
    titulo.className = 'settings-section-title';
    titulo.textContent = texto;
    return titulo;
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

  function main() {
    // ---- Botão de engrenagem (estilo em style.css) ----
    const botao = document.createElement('button');
    botao.id = 'button-mode';
    botao.title = 'Configurações';
    botao.setAttribute('aria-label', 'Configurações');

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
    anexarNoRoot(botao);

    // ---- Painel de configurações ----
    const painel = document.createElement('div');
    painel.id = 'settings-panel';
    painel.style.display = 'none';
    anexarNoRoot(painel);

    // ---- Interruptor geral: primeiro item (e o único com tudo desligado) ----
    const labelDesativar = document.createElement('label');
    labelDesativar.className = 'settings-item';
    const checkDesativar = document.createElement('input');
    checkDesativar.type = 'checkbox';
    checkDesativar.checked = isDesativado();
    const spanDesativar = document.createElement('span');
    spanDesativar.textContent = 'Desativar SIGAAutils';
    labelDesativar.appendChild(checkDesativar);
    labelDesativar.appendChild(spanDesativar);
    painel.appendChild(labelDesativar);

    // Grava e recarrega: aplicar (ou desfazer) sem sobras exige página nova.
    checkDesativar.onchange = () => {
      try { localStorage.setItem(LS_DESATIVADO, checkDesativar.checked ? 'true' : 'false'); } catch (e) { /* sem localStorage */ }
      window.location.reload();
    };

    // ---- Abrir/fechar o painel (vale também no modo desativado) ----
    let atualizarRotulo = () => {}; // só o modo ativo troca o rótulo do botão de notas
    botao.onclick = () => {
      const abrindo = painel.style.display === 'none';
      painel.style.display = abrindo ? '' : 'none';
      if (abrindo) atualizarRotulo();
    };

    document.addEventListener('click', (e) => {
      // botao.contains: o clique pode cair na <img> da logo, não no <button>.
      if (!painel.contains(e.target) && !botao.contains(e.target)) {
        painel.style.display = 'none';
      }
    });

    // Desativado: nada abaixo faz sentido — só o interruptor fica disponível.
    if (isDesativado()) return;

    painel.appendChild(criarTituloSecao('Personalização'));

    // Opção: Alterar Modo Escuro/Claro (checkbox mostra o estado ativo)
    const labelModo = document.createElement('label');
    labelModo.className = 'settings-item';
    const checkModo = document.createElement('input');
    checkModo.type = 'checkbox';
    const spanModo = document.createElement('span');
    spanModo.textContent = 'Modo Escuro';
    labelModo.appendChild(checkModo);
    labelModo.appendChild(spanModo);
    painel.appendChild(labelModo);

    checkModo.onchange = () => {
      S.setDarkMode(checkModo.checked);
    };

    // Opção: Exibir melhor boletim (cores das notas no core/style.css)
    const labelBoletim = document.createElement('label');
    labelBoletim.className = 'settings-item';
    const checkBoletim = document.createElement('input');
    checkBoletim.type = 'checkbox';
    const spanBoletim = document.createElement('span');
    spanBoletim.textContent = 'Exibir melhor boletim';
    labelBoletim.appendChild(checkBoletim);
    labelBoletim.appendChild(spanBoletim);
    painel.appendChild(labelBoletim);

    checkBoletim.onchange = () => {
      setMelhorBoletim(checkBoletim.checked);
    };

    // Opção: painel lateral na home (features/painel-home.js)
    const labelPainel = document.createElement('label');
    labelPainel.className = 'settings-item';
    const checkPainel = document.createElement('input');
    checkPainel.type = 'checkbox';
    const spanPainel = document.createElement('span');
    spanPainel.textContent = 'Painel lateral na página inicial';
    labelPainel.appendChild(checkPainel);
    labelPainel.appendChild(spanPainel);
    painel.appendChild(labelPainel);

    checkPainel.onchange = () => {
      setPainelHome(checkPainel.checked);
    };

    // Opção: Papel de Parede personalizado
    const labelPapel = document.createElement('label');
    labelPapel.className = 'settings-item';

    const check = document.createElement('input');
    check.type = 'checkbox';

    const spanPapel = document.createElement('span');
    spanPapel.textContent = 'Papel de Parede personalizado';

    labelPapel.appendChild(check);
    labelPapel.appendChild(spanPapel);
    painel.appendChild(labelPapel);

    // Campo para digitar a URL do papel de parede
    const inputUrl = document.createElement('input');
    inputUrl.type = 'text';
    inputUrl.placeholder = 'Digite a URL do seu papel de parede';
    inputUrl.className = 'url-input';
    painel.appendChild(inputUrl);

    // Papeis de parede pré-definidos (rádios) — visíveis só sem papel personalizado
    const grupoPresets = document.createElement('div');
    grupoPresets.id = 'preset-wallpapers';
    const radios = {};
    for (const p of PRESETS) {
      const label = document.createElement('label');
      label.className = 'settings-item';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'preset-papel'; // um só escolhido por vez
      radio.value = p.id;
      radio.addEventListener('change', () => setPreset(p.id));
      radios[p.id] = radio;
      const span = document.createElement('span');
      span.textContent = p.label;
      label.appendChild(radio);
      label.appendChild(span);
      grupoPresets.appendChild(label);
    }
    painel.appendChild(grupoPresets);

    painel.appendChild(criarTituloSecao('Ferramentas'));

    // Opção: Login Automático (consumido pelo login-auto.js)
    const labelLogin = document.createElement('label');
    labelLogin.className = 'settings-item';
    const checkLogin = document.createElement('input');
    checkLogin.type = 'checkbox';
    const spanLogin = document.createElement('span');
    spanLogin.textContent = 'Login Automático';
    labelLogin.appendChild(checkLogin);
    labelLogin.appendChild(spanLogin);
    painel.appendChild(labelLogin);

    checkLogin.onchange = () => {
      localStorage.setItem(LS_LOGIN_AUTO, checkLogin.checked ? 'true' : 'false');
    };

    // Ferramenta: baixar todos os certificados dos eventos (só quando o
    // content script roda no host da Central de Eventos).
    if (EXTENSAO) {
      const botaoEventos = criarBotaoFerramenta('Baixar certificados de eventos', 'diploma', 'certificados');
      botaoEventos.onclick = () => {
        const ok = window.confirm(
          'Ao clicar em OK, você será levado para a página de eventos oficial do IFC '
          + 'e a extensão vai rodar uma automação para baixar todos os certificados '
          + 'dos seus eventos. Isso pode levar até dois minutos; não feche a aba e '
          + 'não clique na página durante o download. Caso você não esteja logado, '
          + 'faça login e a automação irá executar.'
        );
        if (!ok) return;
        window.location.assign(URL_EVENTOS);
      };
      painel.appendChild(botaoEventos);
    }

    // Ferramenta: salvar a primeira varredura e depois verificar mudanças.
    const botaoNotas = criarBotaoFerramenta(
      temBaseNotas() ? 'Verificar notas alteradas' : 'Salvar notas', 'tabela', 'notas'
    );
    const podeNotificar = EXTENSAO
      && typeof chrome !== 'undefined' && chrome.runtime
      && typeof chrome.runtime.sendMessage === 'function';

    botaoNotas.onclick = () => {
      const api = window.SIGAAUtilsNotasAlteradas;
      if (api && typeof api.estaVarrendo === 'function' && api.estaVarrendo()) {
        window.alert('A verificação de notas já está em andamento.');
        return;
      }

      const temBase = temBaseNotas();
      const ok = window.confirm(temBase
        ? 'Isso irá fazer várias requisições em diferentes páginas do SIGAA para pegar as notas e verificar se alguma delas mudou desde a última varredura. Pode demorar um pouco.'
        : 'Isso irá fazer várias requisições em diferentes páginas do SIGAA para pegar as notas de todas as matérias e salvar a primeira varredura, para comparar depois. Pode demorar um pouco.');
      if (!ok) return;

      if (podeNotificar && !notificacoesNotasAtivas()) {
        const ativar = window.confirm('Gostaria de ativar notificações para quando terminar?');
        if (ativar) {
          try { localStorage.setItem(CHAVE_NOTAS_NOTIF, 'true'); } catch (e) { /* sem localStorage */ }
        }
      }

      iniciarNotas();
    };
    painel.appendChild(botaoNotas);

    // Rodapé: link para o repositório do projeto.
    painel.appendChild(criarLinkGithub());

    function atualizarRotuloNotas() {
      if (!botaoNotas.__rotulo) return;
      botaoNotas.__rotulo.textContent = temBaseNotas() ? 'Verificar notas alteradas' : 'Salvar notas';
    }
    document.addEventListener('sigaa-utils-notas-atualizadas', atualizarRotuloNotas);
    atualizarRotuloNotas();
    atualizarRotulo = atualizarRotuloNotas;

    // ---- Comportamento do papel de parede ----
    function mostrarInput(visible) {
      inputUrl.style.display = visible ? '' : 'none';
    }

    // Sincroniza os rádios com o estado: custom ativo esconde/desativa e garante
    // Nenhum marcado; custom desligado restaura a seleção salva.
    function sincronizarPresets(customAtivo) {
      grupoPresets.style.display = customAtivo ? 'none' : '';
      for (const id in radios) radios[id].disabled = customAtivo;
      const atual = getPreset();
      if (radios[atual]) radios[atual].checked = true;
    }

    function definirPreset(id) {
      if (radios[id]) radios[id].checked = true;
      setPreset(id);
    }

    check.onchange = () => {
      if (check.checked) {
        localStorage.setItem(LS_PAPEL_ENABLED, 'true');
        mostrarInput(true);
        definirPreset('nenhum'); // rádios somem e voltam ao padrão Nenhum
        sincronizarPresets(true);
        const salvo = localStorage.getItem(LS_PAPEL_URL) || '';
        inputUrl.value = salvo;
        if (S.urlValida(salvo)) S.aplicarPapelDeParede(salvo);
        S.updateFire();
      } else {
        mostrarInput(false);
        S.removerPapelDeParede();
        localStorage.setItem(LS_PAPEL_ENABLED, 'false');
        sincronizarPresets(false); // rádios voltam com a seleção salva
        S.updateFire();
      }
    };

    function tratarUrl() {
      const url = inputUrl.value.trim();
      if (S.urlValida(url)) {
        S.aplicarPapelDeParede(url);
        localStorage.setItem(LS_PAPEL_URL, url);
      } else {
        // URL inválida ou vazia: remove o papel de parede
        S.removerPapelDeParede();
        localStorage.setItem(LS_PAPEL_URL, '');
      }
      S.updateFire();
    }

    inputUrl.addEventListener('change', tratarUrl);
    inputUrl.addEventListener('blur', tratarUrl); // salva mesmo sem Enter
    inputUrl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tratarUrl();
    });

    // ---- Brilho que segue o mouse (efeito do style.css) ----
    document.addEventListener('mousemove', (e) => {
      document.body.style.setProperty('--mouse-x', `${e.clientX}px`);
      document.body.style.setProperty('--mouse-y', `${e.clientY}px`);
    });

    // ---- Restaura as configurações salvas ----
    if (localStorage.getItem(LS_DARK) === 'true') S.setDarkMode(true);
    checkModo.checked = S.isDarkMode(); // checkbox reflete o estado real

    check.checked = localStorage.getItem(LS_PAPEL_ENABLED) === 'true';
    checkLogin.checked = getLoginAuto(); // restaura o estado do checkbox
    checkBoletim.checked = getMelhorBoletim();
    checkPainel.checked = getPainelHome();
    document.documentElement.classList.toggle(CLASSE_BOLETIM, getMelhorBoletim());
    const papelSalvo = localStorage.getItem(LS_PAPEL_URL) || '';
    inputUrl.value = papelSalvo;
    if (check.checked) {
      mostrarInput(true);
      definirPreset('nenhum'); // custom ativo força Nenhum nos pré-definidos
      sincronizarPresets(true);
      if (S.urlValida(papelSalvo)) S.aplicarPapelDeParede(papelSalvo);
    } else {
      sincronizarPresets(false); // restaura o rádio salvo (fogo inicia se for fogo_roxo)
    }

    // Reconcilia o fogo (preset fogo_roxo + sem papel personalizado) com o estado restaurado
    S.updateFire();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main);
  else main();
})();