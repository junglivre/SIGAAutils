# AGENTS.md

Extensão Chromium (Manifest V3) que injeta utilitários em todas as páginas de `https://sig.ifc.edu.br/*`. O mesmo código também roda no app desktop planejado em `app/` (Tauri). Não há build, dependências, lint, typecheck nem CI: os arquivos são carregados como estão.

## Comandos

- `node tests/smoke-test.js` — wiring do namespace `SIGAAUtils`, transições modo escuro/papel/preset/fogo, boot do painel e fluxo do toast de atualização.
- `node tests/horario-check.js` — `features/horario.js` isolado contra o `content/horarios/index.json` real.
- `node tests/progresso-check.js` — extração de datas e porcentagem da barra do ano letivo.
- `node tests/notas-home-check.js` — fluxo JSF de 2 POSTs, cabeçalho de 2 níveis, chevron, cache, fallback plano e erro de rede do `features/notas-home.js`.
- `node tests/layout-home-check.js` — split `#turmas-portal`/`#turmas-lista`, wrapper `#sigaa-full`, movimentação dos blocos e guarda da home.
- `node tests/forum-imagens-check.js` — formatos do snippet, `findSnippet` por posição e `isHttpUrl`/`buildSnippet`.
- `node tests/alerta-sessao-check.js` — amostra real de `expirada.jsp`, semântica AND e entrada do manifest.
- Testar de verdade: `chrome://extensions` → modo desenvolvedor → "Carregar sem compactação" na raiz → após editar, recarregar o cartão da extensão → abrir uma página do SIGAA e conferir o botão ⚙.
- Regenerar horários (Windows): `tools\horarios\fatiar.bat`. Ele instala `pymupdf`/`pillow` se preciso, lê `tools/horarios/horarios_academicos.pdf` e regrava `content/horarios/fotos/*.webp` + `index.json`. Equivalente manual: `python tools/horarios/fatiar_horarios.py <pdf> [--escala 2.5]`.
- Publicar versão: subir `version` em `manifest.json` **e** o número em `versao.txt` na raiz (o `RAW_URL` do toast aponta para o `master`). A versão instalada vem de `chrome.runtime.getManifest().version` — não duplicar no código.

`tests/` e `docs/` são gitignored: existem só no working copy local. Sem eles, a única verificação é manual. Cada arquivo de teste é um check autocontido (não há runner nem como rodar um teste individual dentro dele).

## Layout e wiring

- `manifest.json` — o array `content_scripts.js` é ordem de execução, e alguns módulos dependem dela: `dark-mode`/`wallpaper`/`fire` antes de `settings-ui` (o boot chama `SIGAAUtils.updateFire()` no fim); `settings-ui` antes de `login-auto` (expõe `getLoginAuto`). As entradas principais usam `run_at: document_idle`; a entrada de `core/alerta-sessao.js` roda antes, em `document_start` e `world: "MAIN"` (Chrome 111+).
- `core/` — módulos compartilhados via `window.SIGAAUtils` (`Object.assign`): dark-mode, wallpaper, fire e settings-ui (o boot: botão ⚙, painel, restauração do `localStorage`). Exceção: `alerta-sessao.js` roda isolado no mundo da página.
- `features/` — módulos independentes (não usam `SIGAAUtils`); cada um sai em silêncio se o DOM da página não bate. Inclui `layout-home.js` (largura total da home) e `forum-imagens.js` (renderer + compositor do Fórum do Curso).
- `content/horarios/` — dados servidos via `web_accessible_resources`; `tools/horarios/` — gerador Python, fora da extensão.
- `app/` — sem código; só as decisões no README local e na seção abaixo.
- `core/style.css` — além do painel/toast, aplica ajustes de layout no próprio SIGAA (dados institucionais, relatório em paisagem).
- `README.md` — doc do usuário em pt-BR; mudanças visíveis de funcionalidade entram lá.

## Convenções que o repo exige

- Scripts são arquivos clássicos em IIFE (`'use strict'`), nunca módulos ES — content scripts não aceitam módulos. Tudo precisa estar listado no `manifest.json`; não introduza bundler ou dependências.
- Use `document.readyState`/`DOMContentLoaded` no init (o `run_at` é `document_idle`, mas o app Tauri injeta no document start).
- Estado atual = presença do elemento no DOM (`<style id="my-dark-mode">`, `#wallpaper-layer`, `#fire-layer`); `localStorage` é só persistência (`sigaa_utils_*`). `isDarkMode()` lê o `<style>`, não a chave.
- O `filter: invert` do modo escuro fica no `body`. Isso torna o `body` o containing block de `position: fixed` — por isso `#button-mode`, `#settings-panel`, `#wallpaper-layer`, `#fire-layer` e `#update-toast` são filhos de `documentElement`, nunca do `body`.
- `canvas { filter: invert }` pega qualquer canvas do documento; os canvases do fogo ficam fora do `body` e precisam da exceção `#fire-layer, #fire-layer canvas { filter: none }` em `core/dark-mode.js`.
- A classe `wallpaper-active` do `body` (fundo transparente) é controlada **só** por `SIGAAUtils.updateFire` (`core/fire.js`), que reconcilia papel personalizado e preset.
- Novo preset de papel de parede exige duas mudanças: entrada em `PRESETS` (`core/settings-ui.js`) **e** o caso correspondente em `updateFire()` (`core/fire.js`).

## Gotchas por módulo

- `features/notas-home.js` — navegação JSF reescrita em 2 POSTs same-origin serializados por uma fila global (flows paralelos misturariam a turma selecionada na sessão). O 1º POST precisa do `javax.faces.ViewState` + demais hidden inputs do form + params do `onclick`/jsfcljs (o `frontEndIdTurma` só existe ali; sem o ViewState o JSF só re-renderiza a home). Cache em memória por `frontEndIdTurma` (erro de rede não entra no cache). O chevron `▾` fica no `td.info` do Local, fora do form; o painel usa `colSpan=5` e alterna no próprio chevron, sem "Ocultar". O parser usa a 1ª linha de `th` (grupos com colspan) e o `#trAval` (sub-cabeçalhos + hidden `abrevAval_*`); grupos com `rowSpan=2` não emitem `th` na 2ª linha. A linha de dados mantém a guarda `todas.length > 3` antes de descartar as 3 últimas; tabela sem `#trAval` cai no cabeçalho plano. Cores só nas Médias Parciais (fallback: as 3 últimas).
- `features/layout-home.js` — mantém o `#turmas-portal` na coluna esquerda (674px) com o `h4` "Turmas do Semestre" e o `table.subFormulario` (form `#formAtualizacoesTurmas` + rotator); move a tabela de matérias (o filho direto `table` sem `.subFormulario`) e os dois `span.mais` (o vazio e o do link "Ver turmas anteriores") para um `#turmas-lista.simple-panel` full-width. O `#sigaa-full` entra depois do `#turmas-portal` e recebe `#turmas-lista`, `#participantes`, `#formAtividades` e `#forum-portal`; compensa o `margin-right:310px` do `#main-docente` com `width: calc(100% + 310px)`, `clear:both` e 16px de respiro. Sem a segunda tabela, não cria `#turmas-lista` nem `#sigaa-full`. Só roda em `/portais/discente/discente.jsf`; move os nós inteiros, sem clonar.
- `features/forum-imagens.js` — só no Fórum do Curso (`form[action*="/ForumCurso/"]`). Renderer: `table.formulario td[colspan="2"][valign="top"]`, uma imagem por post, `findSnippet` pela menor posição entre ângulo `<![...](...)>`, `<sigaautils>`, `[sigaautils]` (fallback) e markdown puro. Compositor: campo após o textarea do novo tópico/resposta, preview, https-only, Enter não envia, `e.submitter` ignora o "Voltar" e o snippet não duplica no reenvio.
- `core/alerta-sessao.js` — entrada própria do manifest para `/sigaa/expirada.jsp`, em `world:"MAIN"` + `document_start`; suprime só a mensagem que combina "sessão foi expirada" e "autenticar-se novamente", preserva os outros alertas e deixa o redirecionamento acontecer.
- `features/horario.js` — lê `content/horarios/index.json` (`[{turma, arquivo, semestre}]`), com select + imagem + botão externo "Abrir Horários Academicos". `''` ("Nenhum") é estado válido persistido; turma inexistente cai na 1ª; se o índice falhar, o bloco é removido.
- `features/calendario.js` — só age em `#avaliacao-portal`; guarda `dataset.avCal`; janela de 30 dias, deslocada até a 1ª avaliação se não houver nenhuma no período.
- `features/progresso-ano-letivo.js` — varre todos os intervalos de datas dos `<center>` de `#turmas-portal` e `#turmas-lista` (roda antes do layout-home, quando as datas ainda estão no portal; a segunda fonte cobre a ordem inversa) e usa o menor início + maior fim (não o 1º intervalo).
- `features/notas.js` — `.nota`: a penúltima de cada linha são faltas (o SIGAA marca com `.nota` por engano) e a última é situação; também esconde `#noticias-portal` quando só tem "Não há notícias cadastradas".
- `features/menu-animacao.js` — depende do ID do container JSF (`menu_form_menu_discente_j_id_jsp_1861693203_99_menu`); se o SIGAA mudar o ID, o módulo sai em silêncio.
- `core/login-auto.js` — senha em texto puro no `localStorage` (decisão consciente); se a tela já mostra erro, preenche mas não submete (evita loop na tela de login).
- `core/atualizacao.js` — `RAW_URL`/`REPO_URL` no topo; fetch no máximo 1x/hora; fechar o toast só reagenda +10 min (tick de 60s); falha de rede deixa a página intacta; o `.txt` deve conter só a versão (`1.4.0`). `VERSAO_LOCAL_FALLBACK` só cobre ausência de `chrome.runtime` e pode ficar defasado — não é fonte de verdade.
- `tests/notas-home-check.js` depende do export `window.SIGAAUtilsNotasHome`, que `notas-home.js` só cria quando `typeof process !== 'undefined'`; rode sempre via Node.

## App desktop (`app/`) — decisões, ainda sem código

- Mesmo código, dois alvos: o app injeta `core/` e `features/`, nunca copia.
- Janela única em `sig.ifc.edu.br`, sem barra de endereço; links e downloads externos abrem no navegador padrão.
- Scripts por `initialization_scripts` na ordem do `manifest.json`, rodando no document start — o bootstrap precisa emular o `document_idle`.
- O app fornece shims de `chrome.runtime.getURL` e `chrome.runtime.getManifest().version`; `core/atualizacao.js` não roda (updater nativo).
- O app precisa injetar `core/alerta-sessao.js` no document start, no mundo da página; o `world: "MAIN"` e o `run_at` do manifest só valem para a extensão.
- Instalador NSIS por usuário, sem assinatura de código; versão/release independentes da extensão (tag `app-v*`); v1 = paridade com a extensão.

## Antes de terminar

- Mexeu em integração entre módulos ou no namespace? Rode `node tests/smoke-test.js`.
- Mexeu numa feature com check próprio? Rode o check dela.
- Preserve a regra "DOM = estado, `localStorage` = persistência" ao adicionar lógica nova.
