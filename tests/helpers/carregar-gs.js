/* Carrega o apps-script.gs dentro do Node, para testar as regras do backend.
 *
 * O .gs não é módulo: no Apps Script todas as funções viram globais. Aqui ele roda num
 * contexto isolado (node:vm) e as funções ficam acessíveis como propriedades do contexto,
 * SEM alterar o arquivo publicado.
 *
 * Os serviços do Google (SpreadsheetApp, CacheService...) não existem no Node. Quem testa
 * passa só o que a função testada usa, em `servicos`; o resto fica como um objeto que
 * lança erro ao ser tocado — assim um teste nunca "passa" usando um serviço que não simulou.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ARQUIVO = path.join(__dirname, '..', '..', 'apps-script.gs');
const CODIGO = fs.readFileSync(ARQUIVO, 'utf8');

const SERVICOS_GOOGLE = ['SpreadsheetApp', 'DriveApp', 'PropertiesService', 'CacheService',
  'LockService', 'UrlFetchApp', 'Utilities', 'ScriptApp', 'ContentService', 'Session',
  'MailApp', 'HtmlService', 'MimeType'];

function naoSimulado(nome) {
  return new Proxy({}, {
    get(_, prop) { throw new Error(`teste usou ${nome}.${String(prop)} sem simular (passe em servicos)`); }
  });
}

function carregarGs(servicos = {}) {
  const ctx = { console, Logger: { log() {} } };
  for (const nome of SERVICOS_GOOGLE) ctx[nome] = servicos[nome] || naoSimulado(nome);
  vm.createContext(ctx);
  vm.runInContext(CODIGO, ctx, { filename: 'apps-script.gs' });
  return ctx;
}

module.exports = { carregarGs };
