const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { carregarGs } = require('./helpers/carregar-gs.js');
const { googleFalso, post } = require('./helpers/google-falso.js');

function ambiente(resposta) {
  const g = googleFalso({
    abas: { Autorizados: [['E-mail'], ['a@udesc.br']] },
    propriedades: { GEMINI_API_KEY: 'chave-falsa' },
    tokens: { 'tok-ok': { email: 'a@udesc.br' } }
  });
  const original = g.servicos.UrlFetchApp.fetch;
  g.servicos.UrlFetchApp.fetch = (url, op) => /tokeninfo/.test(url) ? original(url, op) : {
    getResponseCode: () => 200,
    getContentText: () => JSON.stringify({ candidates: [{ content: { parts: [{ text: resposta }] } }] })
  };
  const gs = carregarGs(g.servicos);
  return { g, ler: () => post(gs, { token: 'tok-ok', action: 'lerRequisicao', image: { data: 'AAAA' } }) };
}

describe('requisição por foto', () => {
  test('RQF-01: devolve códigos com zeros à esquerda e quantidades, sem pegar o lock', () => {
    const { g, ler } = ambiente('{"itens":[{"codigo":"006092003","quantidade":1},{"codigo":"008311002","quantidade":2}]}');
    const r = ler();
    assert.deepEqual(r.itens, [{ codigo: '006092003', quantidade: 1 }, { codigo: '008311002', quantidade: 2 }]);
    assert.equal(g.trava.pegas, 0);
  });

  test('RQF-02: linha sem código ou quantidade válida fica de fora e é contada', () => {
    const r = ambiente('{"itens":[{"codigo":"006092003","quantidade":1},{"codigo":"00?","quantidade":2}],"ilegiveis":1}').ler();
    assert.equal(r.itens.length, 1);
    assert.equal(r.ilegiveis, 2);
  });

  test('RQF-02: resposta que não é JSON vira aviso, não erro', () => {
    assert.equal(ambiente('não consegui ler').ler().ok, false);
  });
});
