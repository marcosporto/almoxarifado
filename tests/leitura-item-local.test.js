const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
require('../js/utils.js');
const { interpretarLeitura, chaveLocal } = require('../js/regras.js');
const { searchFilter_ } = require('../js/search.js');

const ITENS = [
  { codigo: '2550011', descricao: 'FITA ISOLANTE', localizacao: 'E – 019' },
  { codigo: '3867001', descricao: 'VEDA ROSCA', localizacao: 'E-019', codigoBarras: '0789123' },
  { codigo: '6092057', descricao: 'FITA DUPLA FACE', localizacao: 'B - 001' }
];

describe('leitura de item e de prateleira', () => {
  test('LER-01: código com zeros à esquerda acha o item, também pelo código de barras', () => {
    assert.equal(interpretarLeitura('002550011', ITENS).item.codigo, '2550011');
    assert.equal(interpretarLeitura('789123', ITENS).item.codigo, '3867001');
  });

  test('LER-02: QR de prateleira vira filtro do espaço, ignorando hífen e zeros', () => {
    const l = interpretarLeitura('E-19', ITENS);
    assert.equal(l.tipo, 'local');
    assert.equal(ITENS.filter(i => chaveLocal(i.localizacao) === chaveLocal(l.local)).length, 2);
  });

  test('LER-03: código desconhecido é informado', () => {
    assert.deepEqual(interpretarLeitura(' 999999 ', ITENS), { tipo: 'nada', lido: '999999' });
    assert.equal(interpretarLeitura('', ITENS).tipo, 'nada');
  });

  test('LER-04: busca digitada com zeros à esquerda acha o item', () => {
    assert.deepEqual(searchFilter_(ITENS, '002550011').map(i => i.codigo), ['2550011']);
    assert.deepEqual(searchFilter_(ITENS, '006092057').map(i => i.codigo), ['6092057']);
  });
});
