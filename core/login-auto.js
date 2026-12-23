/* =========================================================
   Login automático — atua nas telas de login do SIGAA
   (sigaa/verTelaLogin.do e sigaa/logar.do). Insere a caixa
   "Salvar credenciais para login automático" no formulário:
   marcada, guarda o que foi digitado ao entrar; desmarcar apaga.
   Com credenciais salvas, entra sozinho ou, se a pessoa acabou
   de sair (?dispatch=logOff) ou o último login falhou, mostra um
   botão. Quem decide é o SIGAAUtilsCarregando.modoLogin().
   Usuário e senha ficam cifrados no background/cofre.js; no
   localStorage do SIGAA só existe a marca sigaa_utils_login_salvo.
   Versões antigas guardavam a senha em texto puro ali: em
   qualquer página, este módulo migra e apaga essas chaves.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral (checkbox da engrenagem): desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const LS_SALVO = 'sigaa_utils_login_salvo';
  const LS_FALHOU = 'sigaa_utils_login_falhou'; // gravada pelo core/carregamento.js
  const LS_ANTIGO_USER = 'sigaa_utils_login_user';
  const LS_ANTIGO_SENHA = 'sigaa_utils_login_senha';
  const S = window.SIGAAUtils;
  const ID_PERGUNTA = 'login-auto-pergunta';
  let automatico = false; // o envio em curso é nosso, com as credenciais salvas
  let enviando = false;

  function inputs() {
    const user = document.querySelector('input[name="user.login"]');
    const senha = document.querySelector('input[name="user.senha"]');
    return user && senha ? { user, senha } : null;
  }

  function guardar(usuario, senha) {
    return S.cofre('salvar-login', { usuario, senha }).then((r) => {
      const ok = !!(r && r.ok);
      if (ok) localStorage.setItem(LS_SALVO, 'true');
      return ok;
    });
  }

  function apagarLogin() {
    localStorage.removeItem(LS_SALVO);
    localStorage.removeItem(LS_FALHOU);
    localStorage.removeItem(LS_ANTIGO_USER);
    localStorage.removeItem(LS_ANTIGO_SENHA);
    return S.cofre('apagar-login').then((r) => !!(r && r.ok));
  }

  // A senha em texto puro sai do localStorage de qualquer jeito: vai para o
  // cofre se o login automático está em uso, senão é só apagada.
  function migrar() {
    const usuario = localStorage.getItem(LS_ANTIGO_USER);
    const senha = localStorage.getItem(LS_ANTIGO_SENHA);
    if (usuario === null && senha === null) return Promise.resolve();
    localStorage.removeItem(LS_ANTIGO_USER);
    localStorage.removeItem(LS_ANTIGO_SENHA);
    return usuario && senha && S.getLoginAuto() ? guardar(usuario, senha) : Promise.resolve();
  }

  function salvo() {
    return S.getLoginAuto() && localStorage.getItem(LS_SALVO) === 'true';
  }

  function marcarTentativa() {
    try { sessionStorage.setItem('sigaa_utils_login_pendente', String(Date.now())); } catch (e) { /* sem sessionStorage */ }
  }

  // Marcada, as credenciais são guardadas no envio do formulário; desmarcar
  // apaga na hora o que estava salvo.
  function criarCaixaSalvar(el) {
    const label = document.createElement('label');
    label.className = 'login-auto-salvar';
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = salvo();
    label.append(check, ' Salvar credenciais para login automático');
    check.addEventListener('change', () => {
      if (check.checked) return;
      if (salvo()) S.setLoginAuto(false);
      const pergunta = document.getElementById(ID_PERGUNTA);
      if (pergunta) pergunta.remove();
    });

    const linha = el.senha.closest('tr');
    if (linha) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.appendChild(label);
      tr.append(document.createElement('th'), td);
      linha.after(tr);
    } else {
      el.senha.after(label);
    }

    el.user.form.addEventListener('submit', async (e) => {
      if (automatico || e.defaultPrevented) return;
      const usuario = el.user.value.trim();
      const senha = el.senha.value;
      if (!check.checked || !usuario || !senha) return;
      e.preventDefault();
      if (enviando) return;
      enviando = true;
      // O login segue mesmo que o cofre falhe ou demore.
      const ok = await Promise.race([
        guardar(usuario, senha).catch(() => false),
        new Promise((r) => { setTimeout(() => r(false), 2000); }),
      ]);
      if (ok) {
        S.setLoginAuto(true);
        localStorage.removeItem(LS_FALHOU);
        marcarTentativa();
      }
      // submit() direto: um segundo clique seria barrado pelo prevenirDuploClique do SIGAA.
      HTMLFormElement.prototype.submit.call(el.user.form);
    });
  }

  function criarPergunta(el) {
    const falhou = localStorage.getItem(LS_FALHOU) === 'true';
    const caixa = document.createElement('div');
    caixa.id = ID_PERGUNTA;
    const texto = document.createElement('p');
    texto.textContent = falhou
      ? 'O último login com as credenciais salvas não deu certo. Se a senha mudou, digite a nova e entre com a caixa marcada.'
      : 'Quer entrar automaticamente com as credenciais salvas?';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'login-auto-btn';
    b.textContent = falhou ? 'Tentar de novo' : 'Entrar com as credenciais salvas';
    b.addEventListener('click', async () => {
      b.disabled = true;
      if (await entrar(el)) return;
      b.disabled = false;
      texto.textContent = 'Não consegui ler as credenciais salvas. Digite usuário e senha.';
    });
    caixa.append(texto, b);
    el.user.form.prepend(caixa);
  }

  // Esconde os campos de credenciais e mostra a mensagem — chamado só quando
  // vai submeter de verdade (com erro na tela os campos ficam visíveis p/ corrigir)
  function esconderFormulario(el, submit) {
    for (const input of [el.user, el.senha]) {
      const tr = input.closest && input.closest('tr');
      if (tr) tr.style.display = 'none';
    }
    if (submit) submit.style.display = 'none';
    const msg = document.createElement('div');
    msg.className = 'login-auto-msg';
    msg.textContent = 'Logando automaticamente...';
    const alvo = submit && submit.parentNode ? submit.parentNode : el.user.closest && el.user.closest('table');
    if (alvo) alvo.appendChild(msg);
  }

  // Lê do cofre, preenche e envia. false: não havia o que enviar.
  async function entrar(el, podeEnviar) {
    const r = await S.cofre('ler-login').catch(() => null);
    const submit = el.user.form.querySelector('input[type="submit"], button[type="submit"]');
    if (!r || !r.login || !submit || (podeEnviar && !podeEnviar())) return false;
    el.user.value = r.login.usuario;
    el.senha.value = r.login.senha;
    // A camada de carregamento (core/carregamento.js) assume daqui até a
    // página seguinte, via flag lida no document_start.
    marcarTentativa();
    if (window.SIGAAUtilsCarregando) window.SIGAAUtilsCarregando.mostrar();
    esconderFormulario(el, submit);
    automatico = true;
    submit.click();
    return true;
  }

  Object.assign(S, { apagarLogin });

  async function main() {
    await migrar();
    const tela = window.SIGAAUtilsCarregando;
    const modo = tela && tela.modoLogin();
    const el = modo && inputs();
    if (!el || !el.user.form) return;
    criarCaixaSalvar(el);
    if (!salvo()) return;
    if (modo === 'auto' && !tela.temErroLogin()) {
      // Quem começou a digitar enquanto o cofre respondia tem prioridade.
      if (await entrar(el, () => !el.senha.value || document.activeElement !== el.senha)) return;
      tela.esconder();
    }
    criarPergunta(el);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main);
  else main();
})();