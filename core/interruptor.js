/* =========================================================
   Interruptor geral do SIGAA Utils.
   Roda em document_start (antes da primeira pintura) e marca
   o <html> com as classes que os estilos usam, para a página
   já nascer com o tema certo (sem piscar em branco):
     sigaa-utils-ativo  extensão ligada
     sigaa-tema         visual moderno (core/tema.css)
     sigaa-escuro       modo escuro
     sigaa-anima        animações (core/animacoes.css)
     data-su-cor        cor de destaque
   Com a chave sigaa_utils_desativado = 'true' (interruptor
   "Desativar SIGAAutils" do painel) nada é marcado e todos
   os módulos saem antes de tocar na página; só o botão e o
   painel continuam, para poder reativar.
   Fora do namespace: roda antes dos módulos.
   ========================================================= */
(function () {
  'use strict';

  const root = document.documentElement;
  if (!root) return;

  let ler;
  try {
    localStorage.getItem('sigaa_utils_desativado');
    ler = (chave) => localStorage.getItem(chave);
  } catch (e) {
    ler = () => null; // sem localStorage: segue ativo, com os padrões
  }
  if (ler('sigaa_utils_desativado') === 'true') return;

  root.classList.add('sigaa-utils-ativo');
  if (ler('sigaa_utils_visual') !== 'false') root.classList.add('sigaa-tema');

  if (ler('sigaa_utils_animacoes') !== 'false') root.classList.add('sigaa-anima');

  const cor = ler('sigaa_utils_cor');
  if (cor) root.setAttribute('data-su-cor', cor);

  // 'true' e 'false' são os valores das versões antigas; 'auto' segue o sistema.
  const modo = ler('sigaa_utils_modo_escuro');
  const sistemaEscuro = typeof matchMedia === 'function'
    && matchMedia('(prefers-color-scheme: dark)').matches;
  if (modo === 'true' || (modo === 'auto' && sistemaEscuro)) root.classList.add('sigaa-escuro');
})();
