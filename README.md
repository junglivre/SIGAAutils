<p align="center">
  <h1 align="center">SIGAA Utils</h1>
</p>

<p align="center">
  <b>Viva e siga o SIGAA com a sua cara.</b>
</p>

<p align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=32&duration=2500&pause=800&color=006400&center=true&vCenter=true&width=600&lines=Siga+esse+SIGAA+novo.&repeat=false" alt="Siga esse SIGAA novo." />
</p>

<p align="center">
  <a href="#como-instalar">Como instalar</a> ·
  <a href="#como-atualizar">Como atualizar</a> ·
  <a href="#sobre">Sobre</a> ·
  <a href="#funcionalidades">Funcionalidades</a> ·
  <a href="#demonstração">Demonstração</a> ·
  <a href="#login-automático">Login automático</a> ·
  <a href="#como-usar">Como usar</a> ·
  <a href="#contribuindo">Contribuindo</a> ·
  <a href="#créditos">Créditos</a>
</p>

---

## Como instalar

> Leva menos de 2 minutos. Funciona no Chrome, Edge, Brave e outros navegadores baseados em Chromium.

1. **Baixe o projeto** — clique em **Code → Download ZIP** nesta página do [GitHub](https://github.com/zebedelu/SIGAAutils) e extraia o ZIP (ou clone com `git clone https://github.com/zebedelu/SIGAAutils.git`).
2. **Abra o gerenciador de extensões** — digite `chrome://extensions` na barra de endereço (no Edge use `edge://extensions`, no Brave use `brave://extensions`).
3. **Ative o Modo desenvolvedor** — ligue o interruptor no canto superior direito da página de extensões.
4. **Carregue a extensão** — clique em **Carregar sem compactação** e selecione a pasta do projeto (a que contém o `manifest.json`).
5. **Pronto** — acesse o [SIGAA do IFC](https://sig.ifc.edu.br) e aproveite.

> **Dica:** depois de baixar uma versão nova da extensão, volte ao gerenciador e clique no botão de recarregar (🔄) do cartão do SIGAA Utils para aplicar as mudanças.

## Como atualizar

O `atualizar.bat` é o caminho mais rápido para pegar uma versão nova no Windows, em dois cliques. Ele faz três coisas:

1. **Encontra a pasta da extensão** que está carregada no navegador. Procura, nesta ordem: a pasta onde o próprio `.bat` está, o último caminho usado, o registro do Chrome, Edge, Brave, Opera ou Vivaldi (é ali que o "Carregar sem compactação" aponta) e, por fim, uma pasta arrastada em cima do arquivo.
2. **Compara as versões** — lê o `manifest.json` da pasta instalada e o `versao.txt` do repositório. Se você já está na última, ele avisa e não encosta em nada.
3. **Atualiza** — numa pasta clonada com Git, roda `git pull --ff-only`; numa pasta baixada como ZIP, baixa o ZIP do `master` e sobrescreve os arquivos.

### Como usar

1. Dê dois cliques em `atualizar.bat`. Se ele listar mais de uma pasta com o SIGAA Utils, responda o número da que está carregada no navegador.
2. Se ele não achar a pasta sozinho, arraste a pasta da extensão (ou o `manifest.json` dela) em cima do `atualizar.bat`.
3. No fim, abra `chrome://extensions`, clique na setinha circular (**Recarregar**) no cartão do SIGAA Utils e dê F5 na aba do SIGAA. Sem isso o navegador continua rodando o código antigo que já estava em memória.

Se a cópia dos arquivos falhar, feche o navegador e rode de novo. Para forçar a atualização mesmo quando a versão do repositório for igual à instalada, use `atualizar.bat -f` (ou `-force` / `--forcar`).

## Sobre

O SIGAA é o sistema acadêmico usado pelo IFC (Instituto Federal Catarinense). Ele cumpre bem o papel de gerenciar notas, avaliações, matrículas e boletins, mas sua aparência é pouco agradável, oferece pouca personalização e a experiência de uso deixa bastante a desejar.

O **SIGAA Utils** foi criado justamente para isso: **melhorar e personalizar a experiência de uso do SIGAA**. Com a extensão instalada, você ganha um visual moderno com modo escuro, fundos personalizados, boletim em PDF ou imagem, um calendário visual de avaliações, login automático e muito mais — tudo com alguns cliques, sem complicação.

## Funcionalidades

- **Visual moderno** — cores, tabelas, formulários, botões e avisos do SIGAA redesenhados, com seis cores de destaque. Dá para desligar e voltar ao visual original.

- **Modo claro, escuro ou do sistema** — o escuro é um tema próprio, sem inverter as cores da página: fotos ficam naturais e avisos mantêm o tom.

- **Animações e tela de carregamento** — páginas, menus e painéis entram com transições suaves, e uma tela de abertura cobre a página até o novo visual estar pronto. As duas podem ser desligadas, e o "reduzir movimento" do sistema é respeitado.

- **Avisos no visual novo** — os avisos da extensão e os alertas do SIGAA aparecem em janelas do [SweetAlert2](https://sweetalert2.github.io). Algumas confirmações do SIGAA continuam na janela do navegador, quando trocar poderia disparar a ação errada.

- **Ícones modernos** — os ícones antigos do SIGAA viram desenhos do [Lucide](https://lucide.dev) na cor do tema. Logos, marcas (ENCCEJA, Lattes, PDF, CAPES, Pergamum), brasões e fotos ficam como são. Dá para desligar.

- **Popup de Módulos redesenhado** — cartões com ícones, o que você pode acessar primeiro e o resto apagado no fim. Fecha com Esc ou clicando fora.

- **Galeria de fundos** — cores, padrões e animações prontas (Aurora, Estrelas, Ondas e Fogo Roxo), uma imagem do seu computador ou um link. Desfoque, escurecimento e opacidade da página são ajustáveis.

- **Calendário de avaliações** — as avaliações da página inicial viram um calendário visual dos próximos 30 dias.

- **Boletim moderno** — a página do boletim ganha visual novo e uma barra para esconder o que atrapalha a leitura: códigos das matérias (INB0425-2...), colunas vazias, legendas, situação do componente curricular e cabeçalho. O **Modo limpo** esconde tudo de uma vez, e a escolha fica salva.

- **Salvar boletim em PDF ou imagem** — abre um popup com prévia e opções de estilo, cor, espaçamento, título, página e do que incluir (dá para tirar os dados do aluno antes de compartilhar). O arquivo é gerado no próprio navegador, sem enviar as notas para lugar nenhum, e avisa que não substitui o documento oficial.

- **Destaque de notas, faltas e situação** — boletim colorido, com notas e situação em destaque; a opção "Notas coloridas" na logo do SIGAAutils liga ou desliga as cores.

- **Login automático** — marque a caixa no formulário de login e, nas próximas vezes, entre sem digitar usuário e senha. Enquanto a autenticação roda, uma tela de carregamento com a logo cobre o SIGAA e some quando a página abre.

- **Sessão expirada sem popup** — o aviso de sessão expirada do SIGAA não aparece mais; o redirecionamento para o login continua.

- **Aviso de atualização** — aviso no canto da tela quando sai uma versão nova.

- **Menus mais fluidos** — submenus do portal com transição suave.

- **Horários das aulas no SIGAA** — veja o horário da sua turma direto na página inicial, com opção "Nenhum" para ocultar quando não quiser, e atalhos para os horários acadêmicos e a Central de Eventos do IFC.

- **Certificados da Central de Eventos** — na página de certificados de um evento, um botão baixa todos os certificados da página atual em um único ZIP. O botão "Baixar todos os eventos (ZIP)" percorre a lista "Meus eventos" sozinho: entra em cada evento inscrito, coleta os certificados e baixa um ZIP com uma pasta por evento, mostrando o andamento na própria página. Ele usa a mesma aba e guarda só o passo atual enquanto o percurso dura; se um certificado falhar, ele fica de fora e o ZIP sai com os demais, e se a lista ou o download inteiro não puder continuar, a automação para e avisa — o percurso tem um limite de cerca de 2 minutos. O botão "Adicionar ao ZIP geral" guarda os links do evento (sem os PDFs) para depois juntar vários eventos num ZIP só, com uma pasta por evento; "Baixar ZIP geral (N eventos, M certificados)" baixa o que está guardado, a lista mostra os eventos salvos com opção de remover cada um e "Limpar ZIP geral" apaga tudo. Usa a sessão do site, sem guardar credenciais.

- **Notas na página inicial** — um chevron `▾` ao lado do Local de cada matéria; ao clicar, aparece o andamento das aulas (Aulas Ministradas/Total e barra de carga horária), um banner de aprovação calculado pela soma das três médias parciais (18 pontos) e a tabela com o mesmo cabeçalho de trimestres do boletim (A1, A2, Nota, Reavaliação e Médias Parciais); clique de novo para fechar.

- **Notas alteradas** — o botão de notas do painel começa como **Salvar notas**; na primeira vez ele guarda as notas de todas as matérias. Depois vira **Verificar notas alteradas** e compara com a última varredura, mostrando acima de "Componente Curricular" quais matérias e notas mudaram (de → para), com todas as notas da matéria num expandir. O painel fica sempre visível com a última varredura e o convite para atualizar; quando há mudanças, a tabela mostra as matérias e notas afetadas. A extensão pergunta se você quer ativar notificações do navegador e, se aceitar, avisa quando a verificação terminar.

- **Imagens no Fórum do Curso** — no novo tópico e nas respostas, o campo "Link da imagem" publica a imagem com crédito ao SIGAA Utils. Quem tem a extensão vê a imagem; quem não tem vê o código.

- **Progresso do ano letivo** — barra com a porcentagem do ano letivo já decorrida, direto na página inicial.

- **Dados Institucionais mais organizados** — visual mais limpo para os dados institucionais.

- **Home em largura total** — a tabela de matérias e os blocos abaixo ocupam a largura toda da página, sem o vão embaixo de Dados Institucionais; o horário e as "Últimas Atualizações" continuam na coluna da esquerda.

- **Menu original, lateral ou no topo** — escolha no painel da logo. O **lateral** leva os botões do cabeçalho e o menu do portal para uma barra à esquerda na página inicial, com largura ajustável (200 a 340 px). O **topo** põe tudo numa barra fixa com menus suspensos, em todas as páginas com o cabeçalho do SIGAA. Na Turma Virtual vale o menu próprio dela.

- **Notícias ocultas quando não há notícias** — o bloco de notícias some quando está vazio.

- **Turma Virtual em dashboard** — menu lateral de 300px com os grupos animados e a Frequência recolhida, sem a barra superior, o nome do usuário e o curso na marca azul, centro em cards com a data dos tópicos em destaque, a coluna da direita em uma gaveta que abre pelo botão `<`, e botões "Voltar" e "Sair" no rodapé do menu. O papel de parede e o fogo ficam desligados nessa página para não pesar.

## Demonstração

> As capturas abaixo são de versões anteriores à 1.8.0; o visual atual está diferente.

**Página inicial completa** — modo escuro, papel de parede, horários da turma, progresso do ano letivo e botões de nota:

![Página inicial do SIGAA com o SIGAA Utils aplicado](assets/tela_inicial.png)

**Calendário de avaliações** — as próximas avaliações viram um calendário visual:

![Calendário visual de avaliações](assets/calendario.png)

**Notas na página inicial** — as notas de cada matéria aparecem direto na home, sem abrir a Turma Virtual:

![Notas de cada matéria na página inicial](assets/mostrar_notas.png)

## Login automático

Na tela de login do SIGAA aparece a caixa **Salvar credenciais para login automático**. Marque, digite usuário e senha e entre normalmente: nas próximas vezes a extensão entra sozinha. Depois de sair da conta, ou se o último login falhou, ela não entra sozinha: mostra um botão para você escolher. Durante a autenticação, uma tela com a logo do SIGAAutils e uma frase de carregamento cobre o SIGAA; a frase varia a cada entrada ("SIGAAutils à caminho...", "SIGAAutils carregando...", "Preparando seu SIGAA..." e "Quase lá...") e a tela some quando a página abre.

Usuário e senha ficam cifrados no armazenamento da extensão, fora do alcance das páginas do SIGAA, e são apagados quando você desmarca a caixa. O que versões antigas salvaram em texto puro é migrado e apagado na primeira página aberta. Ainda assim, quem usa o seu perfil do navegador consegue entrar no SIGAA: em computador compartilhado, não salve.

Quando a sessão expira, o SIGAA não mostra mais o popup de aviso; a extensão deixa o redirecionamento para o login acontecer.

## Como usar

Depois de instalada, a extensão fica disponível em todas as páginas do SIGAA. Basta clicar na **logo do SIGAAutils** no canto superior esquerdo para abrir o painel de configurações e ativar ou ajustar cada recurso. O painel tem três abas: **Aparência** (visual, modo, cor, menu, ícones, animações e notas coloridas), **Fundo** (galeria, sua imagem e ajustes) e **Ferramentas** (certificados e verificação de notas). Todas as preferências ficam salvas automaticamente. No rodapé do painel, o link **Abrir GitHub do projeto** leva ao repositório da extensão.

Em **Ferramentas**, o botão **Baixar certificados de eventos** mostra um aviso e, se você confirmar, abre a Central de Eventos e inicia sozinho o download de todos os certificados dos eventos inscritos. Uma tela branca de progresso cobre a página durante o processo: ela mostra os eventos restantes, os certificados encontrados, uma estimativa de tempo, a barra de progresso e a lista dos nomes já encontrados, com a assinatura "Trabalho sendo feito pelo SIGAAutils" no rodapé. No fim, a automação volta para a página inicial dos eventos. Se você não estiver logado, a página de login mostra um aviso e a automação começa sozinha depois do login. Se algum certificado falhar, o ZIP sai com os que deram certo; se o download inteiro não puder continuar, a tela de progresso some, o aviso mostra o erro e a aba não muda de página.

No rodapé do painel, a opção **Desativar SIGAAutils** desliga a extensão no site inteiro: a página volta a ficar como o SIGAA original e só a logo continua funcionando, com esse único checkbox. A escolha fica salva neste navegador e a página recarrega ao marcar ou desmarcar — para voltar a usar tudo, abra o painel pela logo e desmarque a opção.

Em **Ferramentas**, o botão de notas começa como **Salvar notas**: o primeiro clique guarda as notas atuais de todas as matérias; os seguintes já aparecem como **Verificar notas alteradas** e comparam com a última varredura. O botão pede confirmação (o texto muda entre salvar e verificar), pergunta se você quer ativar notificações do navegador (até você aceitar) e pode ser usado em qualquer página do SIGAA — a extensão vai para a home e faz a varredura. O painel **Notas alteradas** fica sempre acima de "Componente Curricular" e mostra a última varredura; quando há mudanças, ele mostra as matérias e notas que mudaram, com todas as notas da matéria no expandir. Abaixo do painel fica o convite: "Vá na logo do SIGAAutils (canto superior esquerdo) e clique em Verificar notas alteradas para ver novos resultados."

## Novidades da versão 1.8.0

- **Visual novo no SIGAA inteiro** — tema próprio claro e escuro, seis cores de destaque, ícones modernos, animações e uma tela de abertura que esconde o layout antigo.
- **Menu no topo** — além do original e do lateral, os botões e o menu do portal podem ficar numa barra fixa.
- **Mais fundos** — 14 opções prontas, 4 delas animadas, além de imagem do computador ou link.
- **Boletim moderno** — com modo limpo e opção de salvar em PDF ou imagem, escolhendo o estilo.
- **Popup de Módulos redesenhado** — em cartões, com o que você pode acessar primeiro.
- **Login automático mais seguro** — a senha fica cifrada, fora do alcance das páginas do SIGAA. Agora é uma caixa no próprio formulário e, depois de sair da conta, a extensão pergunta antes de entrar.
- **Avisos no visual novo** — no lugar das janelas de alerta do navegador.

O histórico completo, versão por versão, está no [changelog do site](https://sigaautils.pages.dev/changelog).

## Contribuindo

O SIGAA Utils nasceu no IFC, feito por um estudante para os colegas — e ele fica ainda melhor com a comunidade. Se você usa a extensão e quer deixar o SIGAA ainda mais seu, é só se juntar:

- **Achou um bug?** Abra uma [issue](https://github.com/zebedelu/SIGAAutils/issues) contando o que aconteceu (e, se puder, como reproduzir).
- **Tem uma ideia?** Abra uma issue antes de codar — assim a gente alinha o caminho e ninguém faz o trabalho duas vezes.
- **Quer implementar?** Dá um **fork**, crie uma branch, implemente e mande um **pull request**.

Issue pequena, PR enorme, sugestão no chat — tudo é bem-vindo. O código está no [GitHub](https://github.com/zebedelu/SIGAAutils).

## Créditos

- **Pedro Vinicius Mazo**, da Turma 2G — criador.
- **[Jung](https://github.com/junglivre)**, ex-aluno da F — mantenedor.
