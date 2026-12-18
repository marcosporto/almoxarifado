const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { somarLote } = require('../js/consumo.js');

const A = { codigo: '1', descricao: 'FITA' }, B = { codigo: '2', descricao: 'REFLETOR' };

describe('saída avulsa em lote', () => {
  test('LOTE-01: soma item repetido, mantém ordem e não altera a lista original', () => {
    const l1 = somarLote([], A, 2), l2 = somarLote(l1, B, 1), l3 = somarLote(l2, A, 3);
    assert.deepEqual(l3.map(l => [l.it.codigo, l.qtd]), [['1', 5], ['2', 1]]);
    assert.deepEqual(l1.map(l => l.qtd), [2]);
  });

  test('LOTE-01: quantidade inválida ou item vazio não entra', () => {
    for (const q of [0, -1, '', 'x', null]) assert.deepEqual(somarLote([], A, q), []);
    assert.deepEqual(somarLote([{ it: A, qtd: 1 }], null, 2).length, 1);
  });

  const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');

  test('LOTE-02: registrar cria uma saída por item, com o mesmo solicitante, e enfileira junto', () => {
    const f = html.slice(html.indexOf('async function salvarSaida'), html.indexOf('/* ---------- Gerar planilha'));
    assert.match(f, /saidaLote\.map\(l=>novaSaida\(l\.it, l\.qtd, solic, obs, dataVal\)\)/);
    assert.match(f, /await enqueueConsumo\(entries\)/);
  });

  test('LOTE-03: registrar inclui o item já escolhido e ainda não adicionado', () => {
    const f = html.slice(html.indexOf('async function salvarSaida'), html.indexOf('/* ---------- Gerar planilha'));
    assert.match(f, /if\(saidaSel \|\| document\.getElementById\('saida-qtd'\)\.value\.trim\(\)!==''\)\{ if\(!addSaidaLote\(\)\) return; \}/);
  });

  test('LOTE-04: a leitura do código seleciona o item e foca a quantidade', () => {
    const f = html.slice(html.indexOf('function scanSaida'), html.indexOf('async function salvarSaida'));
    assert.match(f, /selSaida\(c\.item\.codigo\)/);
    assert.match(f, /getElementById\('saida-qtd'\)/);
    assert.match(html, /onclick="scanSaida\(\)"/);
  });
});
