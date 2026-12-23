/* Service worker mínimo para notificações da verificação de notas.
   O content script manda {tipo:'sigaa-utils-notas', mensagem}; a
   notificação é criada aqui e o clique foca a aba do SIGAA.
   O id carrega o tabId porque o MV3 pode encerrar o worker antes do clique. */
'use strict';

importScripts('cofre.js'); // login cifrado e imagem de fundo

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.tipo !== 'sigaa-utils-notas') return;

  const tabId = sender && sender.tab && sender.tab.id != null ? sender.tab.id : 0;
  const id = 'sigaa-utils-notas-' + tabId + '-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  chrome.notifications.create(id, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/notas-128.png'),
    title: 'SIGAA Utils — Notas',
    message: String(msg.mensagem || 'Verificação de notas concluída.'),
    priority: 1,
  });
});

chrome.notifications.onClicked.addListener((id) => {
  const encontrado = /^sigaa-utils-notas-(\d+)-/.exec(id);
  const tabId = encontrado ? Number(encontrado[1]) : 0;
  if (tabId) {
    try {
      chrome.tabs.update(tabId, { active: true }, (tab) => {
        if (chrome.runtime.lastError) return;
        if (tab && tab.windowId != null) {
          chrome.windows.update(tab.windowId, { focused: true }, () => { void chrome.runtime.lastError; });
        }
      });
    } catch (e) { /* aba fechada */ }
  }
  chrome.notifications.clear(id);
});
