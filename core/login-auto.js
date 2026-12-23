/* =========================================================
   Login automático — atua na tela de login
   (sigaa/verTelaLogin.do). Insere um botão "Salvar credenciais
   para login automático" ao lado do "Entrar" e, com a opção
   "Login automático" do painel ligada e credenciais salvas,
   preenche e submete o formulário.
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
  const LS_ANTIGO_USER = 'sigaa_utils_login_user';
  const LS_ANTIGO_SENHA = 'sigaa_utils_login_senha';
  const S = window.SIGAAUtils;
  const ROTULO = 'Salvar credenciais para login automático';

  function isLoginPage() {
    return /verTelaLogin/.test(location.pathname);
  }

  function inputs() {
    const user = document.querySelector('input[name="user.login"]');
    const senha = document.querySelector('input[name="user.senha"]');
    return user && senha ? { user, senha } : null;
  }

  // ponytail: heurística — senha errada/expirada recarrega essa mesma tela;
  // se já há mensagem de erro, só preenche, não submete (evita loop).
  function temErroLogin() {
    return /(inv[aá]lid|incorret|erro|falhou|n[aã]o (foi )?poss[ií]vel)/i.test(
      document.body ? document.body.textContent : '');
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

  function criarBotaoSalvar(td) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'login-auto-btn';
    b.textContent = ROTULO;
    b.addEventListener('click', () => {
      const el = inputs();
      if (!el) return;
      const usuario = el.user.value.trim();
      const avisar = (texto) => {
        b.textContent = texto;
        setTimeout(() => { b.textContent = ROTULO; }, 2500);
      };
      if (!usuario || !el.senha.value) { avisar('Preencha usuário e senha'); return; }
      guardar(usuario, el.senha.value).then((ok) => {
        if (ok) S.setLoginAuto(true);
        avisar(ok ? 'Salvo ✓' : 'Não foi possível salvar');
      });
    });
    td.appendChild(document.createTextNode(' '));
    td.appendChild(b);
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

  async function autoLogin() {
    if (!S.getLoginAuto() || localStorage.getItem(LS_SALVO) !== 'true') return;
    const r = await S.cofre('ler-login');
    const el = inputs();
    if (!el || !r || !r.login) return;
    // Quem começou a digitar enquanto o cofre respondia tem prioridade.
    if (document.activeElement === el.senha && el.senha.value) return;
    const user = r.login.usuario;
    const senha = r.login.senha;
    el.user.value = user;
    el.senha.value = senha;
    if (user && senha && !temErroLogin()) {
      const submit = el.user.form && el.user.form.querySelector('input[type="submit"], button[type="submit"]');
      if (submit) {
        // A camada de carregamento (core/carregamento.js) assume daqui até a
        // página seguinte, via flag lida no document_start.
        try { sessionStorage.setItem('sigaa_utils_login_pendente', String(Date.now())); } catch (e) { /* sem sessionStorage */ }
        if (window.SIGAAUtilsCarregando) window.SIGAAUtilsCarregando.mostrar();
        esconderFormulario(el, submit);
        submit.click();
      }
    }
  }

  Object.assign(S, { apagarLogin });

  async function main() {
    await migrar();
    if (!isLoginPage()) return;
    const el = inputs();
    if (!el) return;
    const submit = el.user.form && el.user.form.querySelector('input[type="submit"], button[type="submit"]');
    // Ao lado do "Entrar" (mesmo <td>)
    if (submit && submit.parentNode) criarBotaoSalvar(submit.parentNode);
    autoLogin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', main);
  else main();
})();