/* Cofre do SIGAA utils (service worker).
   Guarda o que não deve ficar no localStorage do SIGAA, que qualquer
   script da página lê:
   - login: usuário e senha cifrados com AES-GCM; a chave é uma CryptoKey
     não exportável. Só a tela de login do SIGAA recebe de volta;
   - fundo: a imagem escolhida no computador.
   Tudo no IndexedDB da própria extensão, sem permissão extra.
   Limite conhecido: quem controla o perfil do navegador ainda consegue usar
   a extensão para entrar. Não substitui um gerenciador de senhas. */
'use strict';

(() => {
  const ORIGEM = 'https://sig.ifc.edu.br';

  function abrir() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('sigaa-utils-cofre', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('itens');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function operar(modo, fn) {
    const db = await abrir();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('itens', modo);
        const req = fn(tx.objectStore('itens'));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  const ler = (chave) => operar('readonly', (s) => s.get(chave));
  const gravar = (chave, valor) => operar('readwrite', (s) => s.put(valor, chave));
  const apagar = (chave) => operar('readwrite', (s) => s.delete(chave));

  async function salvarLogin(usuario, senha) {
    // Chave nova a cada gravação: a anterior deixa de existir junto com o dado.
    const chave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const texto = new TextEncoder().encode(JSON.stringify({ usuario, senha }));
    const dados = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, texto);
    await gravar('login', { chave, iv, dados });
  }

  async function lerLogin() {
    const item = await ler('login');
    if (!item) return null;
    const texto = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: item.iv }, item.chave, item.dados);
    return JSON.parse(new TextDecoder().decode(texto));
  }

  async function atender(msg, url) {
    switch (msg.op) {
      case 'salvar-login':
        if (typeof msg.usuario !== 'string' || typeof msg.senha !== 'string' || !msg.usuario || !msg.senha) return { ok: false };
        await salvarLogin(msg.usuario, msg.senha);
        return { ok: true };
      case 'ler-login':
        if (!/^\/sigaa\/(verTelaLogin|logar)\.do/.test(url.pathname)) return { ok: false };
        return { ok: true, login: await lerLogin() };
      case 'apagar-login':
        await apagar('login');
        return { ok: true };
      case 'salvar-fundo':
        if (typeof msg.imagem !== 'string' || !/^data:image\//.test(msg.imagem)) return { ok: false };
        await gravar('fundo', msg.imagem);
        return { ok: true };
      case 'ler-fundo':
        return { ok: true, imagem: (await ler('fundo')) || null };
      default:
        return { ok: false };
    }
  }

  chrome.runtime.onMessage.addListener((msg, sender, responder) => {
    if (!msg || msg.tipo !== 'sigaa-utils-cofre') return false;
    let url = null;
    try { url = new URL(sender.url); } catch (e) { /* sem URL: recusa abaixo */ }
    // Só a própria extensão, no quadro principal do SIGAA.
    if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || !url || url.origin !== ORIGEM) return false;
    atender(msg, url).then(responder, () => responder({ ok: false }));
    return true; // resposta assíncrona
  });
})();
