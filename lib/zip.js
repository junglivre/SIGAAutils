/* =========================================================
   ZIP "stored" mínimo, sem dependências.
   Usado pelo content script da Central de Eventos para juntar
   os PDFs em um único arquivo. Sem compressão (PDF já é
   comprimido); nomes em UTF-8 (flag 0x0800).
   Exporta window.SIGAAUtilsZip (no Node, window = global).
   ========================================================= */
(function () {
  'use strict';

  const TABELA = (function () {
    const tabela = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      tabela[n] = c >>> 0;
    }
    return tabela;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      c = TABELA[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function dosDataHora(data) {
    const d = data || new Date();
    const ano = Math.max(1980, d.getFullYear());
    return {
      hora: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
      data: ((ano - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    };
  }

  function criarZip(entradas, data) {
    const codificador = new TextEncoder();
    const { hora, data: dataDos } = dosDataHora(data);
    const locais = [];
    const centrais = [];
    let offset = 0;

    for (const entrada of entradas) {
      const nome = codificador.encode(entrada.nome);
      const dados = entrada.dados;
      const crc = crc32(dados);

      const local = new Uint8Array(30 + nome.length + dados.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true); // assinatura
      lv.setUint16(4, 20, true);         // versão necessária
      lv.setUint16(6, 0x0800, true);     // nomes UTF-8
      lv.setUint16(8, 0, true);          // método store
      lv.setUint16(10, hora, true);
      lv.setUint16(12, dataDos, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dados.length, true);
      lv.setUint32(22, dados.length, true);
      lv.setUint16(26, nome.length, true);
      lv.setUint16(28, 0, true);         // sem extra
      local.set(nome, 30);
      local.set(dados, 30 + nome.length);
      locais.push(local);

      const central = new Uint8Array(46 + nome.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true); // assinatura
      cv.setUint16(4, 20, true);         // versão que criou
      cv.setUint16(6, 20, true);         // versão necessária
      cv.setUint16(8, 0x0800, true);     // UTF-8
      cv.setUint16(10, 0, true);         // store
      cv.setUint16(12, hora, true);
      cv.setUint16(14, dataDos, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dados.length, true);
      cv.setUint32(24, dados.length, true);
      cv.setUint16(28, nome.length, true);
      cv.setUint16(30, 0, true);         // extra
      cv.setUint16(32, 0, true);         // comentário
      cv.setUint16(34, 0, true);         // disco
      cv.setUint16(36, 0, true);         // atributos internos
      cv.setUint32(38, 0, true);         // atributos externos
      cv.setUint32(42, offset, true);    // offset do header local
      central.set(nome, 46);
      centrais.push(central);
      offset += local.length;
    }

    const tamanhoCentral = centrais.reduce((soma, c) => soma + c.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entradas.length, true);
    ev.setUint16(10, entradas.length, true);
    ev.setUint32(12, tamanhoCentral, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const zip = new Uint8Array(offset + tamanhoCentral + eocd.length);
    let p = 0;
    for (const local of locais) { zip.set(local, p); p += local.length; }
    for (const central of centrais) { zip.set(central, p); p += central.length; }
    zip.set(eocd, p);
    return zip;
  }

  window.SIGAAUtilsZip = { crc32, criarZip };
})();
