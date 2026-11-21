# app/

Aplicativo desktop (Tauri v2, Windows x64) que roda os mesmos módulos de `core/` e `features/` numa janela própria, apontada para `sig.ifc.edu.br` — sem depender do navegador do aluno e sem passar por loja de extensões.

A pasta ainda não tem código: só as decisões de projeto, documentadas na seção **Aplicativo desktop** do `AGENTS.md` na raiz.

Resumo do que já está decidido:

- Instalador NSIS de arquivo único, instala por usuário (sem admin), sem assinatura de código.
- Nada é copiado para cá: os scripts continuam nos mesmos arquivos da extensão.
- Janela única no SIGAA, sem barra de endereço; link e download externos saem para o navegador padrão.
- Atualização baixa em background e aplica no próximo start, pelo updater do Tauri.
- Versão independente do `manifest.json`; release pela tag `app-v*`.
- v1 é paridade com a extensão no SIGAA, sem feature nativa nova. O recurso de certificados da Central de Eventos (por evento, o ZIP geral de vários eventos e o percurso de todos os eventos inscritos num clique) é Chrome-only e fica de fora do app. A varredura de notas (Salvar notas/Verificar notas alteradas) funciona no app, com a tabela e o status na página; as notificações do navegador são só da extensão, porque o service worker não é injetado no app. O painel compartilhado esconde o botão de certificados no app (gate `chrome.runtime.id`); login automático e a verificação de notas continuam.
- O `core/alerta-sessao.js` precisa rodar no document start, no mundo da página; o `world: "MAIN"` do manifest não é lido pelo Tauri.
