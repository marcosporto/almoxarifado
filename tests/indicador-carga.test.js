const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { rotuloEspera } = require('../js/utils.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const trecho = (de, ate) => html.slice(html.indexOf(de), html.indexOf(ate, html.indexOf(de)));

describe('indicador de carga', () => {
  test('CARGA-02: o tempo de espera aparece só depois de 3 s e em formato curto', () => {
    assert.equal(rotuloEspera(0), '');
    assert.equal(rotuloEspera(2.9), '');
    assert.equal(rotuloEspera(3), '3 s');
    assert.equal(rotuloEspera(59.9), '59 s');
    assert.equal(rotuloEspera(65), '1 min 05 s');
    assert.equal(rotuloEspera(600), '10 min 00 s');
    assert.equal(rotuloEspera('x'), '');
  });

  test('CARGA-01: salvar, assumir e excluir requisição mostram o indicador e sempre o desligam', () => {
    const f = trecho('async function sepChamar_', 'async function loadSeps');
    assert.match(f, /busyIni\(texto\|\|/);
    assert.match(f, /finally\{ busyFim\(\); \}/);
    assert.match(html, /'Salvando a requisição…'\)/);
    assert.match(html, /'Assumindo a requisição…'\)/);
    assert.match(html, /'Excluindo a requisição…'\)/);
  });

  test('CARGA-01: leitura da requisição por foto, histórico e busca por foto desligam o indicador no finally', () => {
    assert.match(trecho('async function lerRequisicaoFoto', 'async function verHistorico'), /finally\{ clearTimeout\(timer\); busyFim\(\); \}/);
    assert.match(trecho('async function verHistorico', 'async function buscarPorFoto'), /finally\{ busyFim\(\); \}/);
    assert.match(trecho('async function buscarPorFoto', 'async function stopScan'), /busyFim\(\);\s*\n\s*if\(seq === _fotoBuscaSeq\)/);
  });

  test('CARGA-03: trava de segurança de 2 minutos e contagem de operações aninhadas', () => {
    const f = trecho('let _busyN=0', 'async function comCarga');
    assert.match(f, /seg>120/);
    assert.match(f, /if\(_busyN>1\) return;/);
    assert.match(f, /if\(_busyN>0\) return;/);
  });

  test('CARGA-04: lista de requisições e botão de sincronizar mostram círculo', () => {
    assert.match(html, /id="sep-atualizando"/);
    assert.match(html, /btn\.innerHTML='<span class="spin mini"><\/span>Sincronizando…'/);
  });
});
