/* =========================================================
   Troca os alert/confirm do SIGAA pelo modal da extensão.
   Roda em world MAIN + document_start, antes dos scripts do
   site; quem desenha é o core/dialogos.js (mundo isolado).
   alert: vira modal sempre que a extensão responde.
   confirm: precisa devolver true/false na hora, e um modal não
   consegue. Só é trocado quando o onclick do elemento é um
   padrão em que cancelar não faz nada (ex.: return
   confirm('...')): o clique é cancelado, o modal pergunta e, no
   sim, o clique é refeito com a resposta pronta. Qualquer outro
   uso continua com a janela nativa, para nunca disparar a ação
   errada. prompt não é alterado.
   ========================================================= */
(function () {
  'use strict';

  // Interruptor geral: desativado, nenhum módulo roda.
  try { if (localStorage.getItem('sigaa_utils_desativado') === 'true') return; } catch (e) { /* sem localStorage */ }

  const alertaNativo = window.alert;
  const confirmaNativo = window.confirm;
  const CONFIRMA = '(?:window\\.)?confirm\\s*\\([^()]*\\)';
  const PADROES = [
    // return confirm('...')
    new RegExp('^return\\s+' + CONFIRMA + '\\s*;?$'),
    // if (!confirm('...')) return false; ...
    new RegExp('^if\\s*\\(\\s*!\\s*' + CONFIRMA + '\\s*\\)\\s*(?:\\{\\s*return\\s+false\\s*;?\\s*\\}|return\\s+false\\s*;)'),
    // if (confirm('...')) { ... } return false;  (sem o return false, o envio seguiria sem resposta)
    new RegExp('^if\\s*\\(\\s*' + CONFIRMA + '\\s*\\)\\s*(?:\\{[^{}]*\\}|[^;{}]*;?)\\s*return\\s+false\\s*;?$'),
    // h:commandLink do JSF: var a=function(){return confirm('...')};var b=...;return (a()==false) ? false : b();
    new RegExp('^var\\s+a\\s*=\\s*function\\s*\\(\\)\\s*\\{\\s*return\\s+' + CONFIRMA + '\\s*;?\\s*\\}\\s*;?\\s*var\\s+b\\s*=[\\s\\S]*return\\s*\\(\\s*a\\(\\)\\s*==\\s*false\\s*\\)\\s*\\?\\s*false\\s*:\\s*b\\(\\)\\s*;?$'),
  ];

  let liberado = null; // texto do confirm já respondido com "sim"
  let refazendo = false; // um segundo confirm no mesmo clique usa o nativo
  let contador = 0;
  const pedidos = new Map();

  function elementoSeguro() {
    const ev = window.event;
    const el = ev && ev.type === 'click' ? ev.currentTarget : null;
    if (!el || typeof el.getAttribute !== 'function') return null;
    const codigo = (el.getAttribute('onclick') || '')
      .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, "''") // o texto pode ter ?, ; ou parênteses
      .replace(/^\s*javascript:/i, '')
      .trim();
    if ((codigo.match(/\bconfirm\b/g) || []).length !== 1 || /\belse\b/.test(codigo)) return null;
    return PADROES.some((re) => re.test(codigo)) ? el : null;
  }

  // true = a extensão recebeu (o ouvinte chama preventDefault)
  function enviar(tipo, detail) {
    return !document.dispatchEvent(new CustomEvent(tipo, { detail, cancelable: true }));
  }

  window.alert = function (msg) {
    const texto = arguments.length ? String(msg) : '';
    // Popup costuma se fechar logo após o alert: o modal sumiria junto.
    if (!window.opener && enviar('sigaa-utils-alerta', texto)) return undefined;
    return alertaNativo.call(window, texto);
  };

  window.confirm = function (msg) {
    const texto = arguments.length ? String(msg) : '';
    if (liberado === texto) {
      liberado = null;
      return true;
    }
    const el = refazendo ? null : elementoSeguro();
    if (el) {
      const id = ++contador;
      if (enviar('sigaa-utils-confirma', JSON.stringify({ id, texto }))) {
        pedidos.set(id, { el, texto });
        return false;
      }
    }
    return confirmaNativo.call(window, texto);
  };

  document.addEventListener('sigaa-utils-resposta', (e) => {
    let r = null;
    try { r = JSON.parse(e.detail); } catch (err) { return; }
    const pedido = r && pedidos.get(r.id);
    if (!pedido) return;
    pedidos.delete(r.id);
    if (!r.ok || !pedido.el.isConnected) return;
    liberado = pedido.texto;
    refazendo = true;
    try { pedido.el.click(); } finally { liberado = null; refazendo = false; }
  });
})();
