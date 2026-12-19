/* Serviços do Google simulados em memória, para testar o apps-script.gs no Node.
 *
 * Simulam só o comportamento que o backend usa: ler/gravar células, acrescentar e apagar
 * linhas, cache com validade, e-mail enviado. Formatação (cores, notas, número) é aceita e
 * ignorada — não muda o que é gravado. Nada aqui toca a rede nem a planilha real.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// O mesmo CLIENT_ID do backend, para o crachá simulado ser 'deste app' (aud).
const CLIENT_ID_GS = /var CLIENT_ID = '([^']+)'/.exec(
  fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script.gs'), 'utf8'))[1];

// ---- Planilha -------------------------------------------------------------
class AbaFalsa {
  constructor(nome, linhas = []) {
    this.nome = nome;
    this.dados = linhas.map(l => l.slice());   // dados[linha][coluna], base 0
    this.formatos = [];                         // formato de número por célula ('@' = texto)
    this.congeladas = 0;
  }
  getName() { return this.nome; }
  setName(n) { this.nome = n; return this; }
  getLastRow() { return this.dados.length; }
  getLastColumn() { return this.dados.reduce((m, l) => Math.max(m, l.length), 0); }
  getMaxRows() { return Math.max(this.dados.length, 1000); }
  insertRowsAfter() { return this; }
  setFrozenRows(n) { this.congeladas = n; return this; }
  appendRow(valores) { this.dados.push(valores.slice()); return this; }
  deleteRow(r) { this.dados.splice(r - 1, 1); this.formatos.splice(r - 1, 1); return this; }
  deleteRows(r, n) { this.dados.splice(r - 1, n); this.formatos.splice(r - 1, n); return this; }
  // visual (só o que padronizarAbas_ consulta)
  getBandings() { return (this.bandas || []).map(() => ({ remove: () => { this.bandas = []; } })); }
  getFilter() { return this.filtro || null; }
  formato(linha, coluna) { return (this.formatos[linha - 1] || [])[coluna - 1] || ''; }
  getDataRange() { return this.getRange(1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1)); }
  getRange(linha, coluna, nLinhas = 1, nColunas = 1) { return new IntervaloFalso(this, linha, coluna, nLinhas, nColunas); }
  // valor de uma célula, base 1 (atalho para os testes)
  celula(linha, coluna) { const l = this.dados[linha - 1]; return l ? (l[coluna - 1] === undefined ? '' : l[coluna - 1]) : ''; }
}

class IntervaloFalso {
  constructor(aba, linha, coluna, nLinhas, nColunas) {
    Object.assign(this, { aba, linha, coluna, nLinhas, nColunas });
    // Formatação: aceita qualquer método set*/clear* que não seja de valor e não faz nada.
    const proxy = new Proxy(this, {
      get(alvo, prop) {
        if (prop in alvo) return alvo[prop];
        if (typeof prop === 'string' && /^(set|clear|apply|merge)/.test(prop)) return () => proxy;
        return undefined;
      }
    });
    return proxy;
  }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nLinhas; i++) {
      const l = this.aba.dados[this.linha - 1 + i] || [];
      const row = [];
      for (let j = 0; j < this.nColunas; j++) { const v = l[this.coluna - 1 + j]; row.push(v === undefined ? '' : v); }
      out.push(row);
    }
    return out;
  }
  getValue() { return this.getValues()[0][0]; }
  applyRowBanding(tema) { (this.aba.bandas = this.aba.bandas || []).push(tema); return this; }
  createFilter() { this.aba.filtro = { colunas: this.nColunas }; return this.aba.filtro; }
  getFontColor() { return '#777777'; }
  getFontFamily() { return 'Arial'; }
  getFontSize() { return 10; }
  getNotes() { const n = this.aba.notas || {}; return [Array.from({ length: this.nColunas }, (_, j) => n[this.coluna + j] || '')]; }
  setNote(t) { if (this.linha === 1) (this.aba.notas = this.aba.notas || {})[this.coluna] = t; return this; }
  // Como o Sheets de verdade: numa célula que NÃO está formatada como texto ('@'), um texto
  // que parece número vira número (perde zeros à esquerda; acima de 15 dígitos perde
  // precisão) e um texto começando com "=" vira fórmula. É isso que os testes precisam pegar.
  setValues(m) {
    // Como o Sheets: a matriz precisa ter exatamente o tamanho do intervalo.
    if (m.length !== this.nLinhas || m.some(r => r.length !== this.nColunas)) {
      throw new Error('The number of columns in the data does not match the number of columns in the range. ' +
        'The data has ' + (m[0] ? m[0].length : 0) + ' but the range has ' + this.nColunas + '.');
    }
    m.forEach((row, i) => {
      const r = this.linha - 1 + i;
      while (this.aba.dados.length <= r) this.aba.dados.push([]);
      row.forEach((v, j) => {
        const c = this.coluna - 1 + j;
        const texto = ((this.aba.formatos[r] || [])[c]) === '@';
        if (!texto && typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim())) v = Number(v);
        else if (!texto && typeof v === 'string' && v.charAt(0) === '=') v = { formula: v };
        this.aba.dados[r][c] = v;
      });
    });
    return this;
  }
  setNumberFormat(fmt) {
    for (let i = 0; i < this.nLinhas; i++) {
      const r = this.linha - 1 + i;
      while (this.aba.formatos.length <= r) this.aba.formatos.push([]);
      for (let j = 0; j < this.nColunas; j++) this.aba.formatos[r][this.coluna - 1 + j] = fmt;
    }
    return this;
  }
  setValue(v) { return this.setValues([[v]]); }
}

function planilhaFalsa(abas = {}) {
  const lista = Object.entries(abas).map(([nome, linhas]) => new AbaFalsa(nome, linhas));
  return {
    abas: lista,
    aba(nome) { return lista.find(a => a.getName() === nome) || null; },
    getSheetByName(nome) { return this.aba(nome); },
    getSheets() { return lista; },
    insertSheet(nome) { const a = new AbaFalsa(nome); lista.push(a); return a; },
    getId() { return 'planilha-falsa' }, getName() { return 'Almoxarifado (teste)'; },
    getSpreadsheetTimeZone() { return 'America/Sao_Paulo'; }
  };
}

// ---- Cache com validade (relógio controlável) ------------------------------
function cacheFalso(relogio) {
  const m = new Map();
  return {
    mapa: m,
    get(k) { const e = m.get(k); if (!e) return null; if (relogio.agora() >= e.expira) { m.delete(k); return null; } return e.v; },
    put(k, v, ttlS = 600) { m.set(k, { v: String(v), expira: relogio.agora() + ttlS * 1000 }); },
    remove(k) { m.delete(k); }
  };
}

function relogioFalso(inicio = Date.UTC(2026, 10, 25, 12)) {
  let t = inicio;
  return { agora: () => t, avancar(ms) { t += ms; } };
}

// ---- Conjunto completo ------------------------------------------------------
// Devolve os serviços prontos para carregarGs(servicos) e os "espiões" para conferir.
// tokens: { '<token>': { email, ... } } — o que o tokeninfo do Google responderia para cada
// crachá. Os campos que faltarem são completados com valores válidos (aud, iss, exp...).
function googleFalso({ abas = {}, propriedades = {}, dono = 'dono@udesc.br', tokens = {}, clientId = CLIENT_ID_GS } = {}) {
  const relogio = relogioFalso();
  const ss = planilhaFalsa(abas);
  const cache = cacheFalso(relogio);
  const props = Object.assign({}, propriedades);
  const emails = [];
  const trava = { pegas: 0, soltas: 0 };
  // Drive: arquivos por id, com lixeira. `drive.arquivos` permite conferir no teste.
  const drive = { arquivos: {}, proximo: 1 };
  function arquivo(id, nome) {
    const a = { id, nome, lixeira: false };
    drive.arquivos[id] = a;
    return a;
  }
  function handleArquivo(a) {
    return { getId: () => a.id, getName: () => a.nome, setTrashed(v) { a.lixeira = !!v; }, isTrashed: () => a.lixeira,
      setSharing() {}, getUrl: () => 'https://drive.google.com/file/d/' + a.id + '/view',
      getDateCreated: () => new Date(relogio.agora()) };
  }
  function pasta(id) {
    return { getId: () => id, isTrashed: () => false, getUrl: () => 'https://drive.google.com/drive/folders/' + id,
      createFile(blob) { return handleArquivo(arquivo('arq' + (drive.proximo++), blob.nome)); } };
  }
  const servicos = {
    DriveApp: {
      getFileById(id) { const a = drive.arquivos[id]; if (!a) throw new Error('arquivo inexistente: ' + id); return handleArquivo(a); },
      getFolderById: id => pasta(id),
      createFolder: () => pasta('pasta' + (drive.proximo++)),
      Access: { ANYONE_WITH_LINK: 'link' }, Permission: { VIEW: 'view' }
    },
    LockService: { getScriptLock: () => ({
      waitLock() { trava.pegas++; }, tryLock() { trava.pegas++; return true; }, releaseLock() { trava.soltas++; }
    }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: texto => ({ texto, setMimeType() { return this; } })
    },
    UrlFetchApp: { fetch(url) {
      const m = /tokeninfo\?id_token=([^&]+)/.exec(url);
      if (!m) throw new Error('UrlFetchApp simulado só responde ao tokeninfo: ' + url);
      const info = tokens[decodeURIComponent(m[1])];
      return {
        getResponseCode: () => (info ? 200 : 400),
        getContentText: () => JSON.stringify(Object.assign({
          aud: clientId, iss: 'https://accounts.google.com', email_verified: 'true',
          exp: String(Math.floor(Date.now() / 1000) + 3600), name: 'Pessoa Teste'
        }, info || {}))
      };
    } },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {}, BandingTheme: { GREEN: 'GREEN' } },
    CacheService: { getScriptCache: () => cache },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in props ? props[k] : null),
      setProperty: (k, v) => { props[k] = String(v); }
    }) },
    MailApp: { sendEmail: (para, assunto, corpo) => emails.push({ para, assunto, corpo }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => dono }), getScriptTimeZone: () => 'America/Sao_Paulo' },
    Utilities: {
      DigestAlgorithm: { MD5: 'md5', SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      getUuid: () => crypto.randomUUID(),
      computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', k).update(String(v), 'utf8').digest()],
      computeDigest: (alg, s) => [...crypto.createHash(alg).update(String(s), 'utf8').digest()],
      base64EncodeWebSafe: bytes => Buffer.from(bytes.map(b => b & 255)).toString('base64url'),
      formatDate: d => new Date(d).toISOString(),
      base64Decode: b64 => [...Buffer.from(String(b64), 'base64')],
      newBlob: (bytes, mime, nome) => ({ bytes, mime, nome })
    }
  };
  return { servicos, ss, cache, props, emails, relogio, trava, drive, arquivo };
}

// Chama o doPost do backend carregado e devolve a resposta já como objeto.
function post(gs, corpo) {
  return JSON.parse(gs.doPost({ postData: { contents: JSON.stringify(corpo) } }).texto);
}
function get(gs, parametros) {
  return JSON.parse(gs.doGet({ parameter: parametros }).texto);
}

module.exports = { googleFalso, planilhaFalsa, post, get };
