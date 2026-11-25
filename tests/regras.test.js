/* Testes das regras de negócio do app (js/regras.js).
 *
 * Rodar com:  npm test        (ou: node --test)
 *
 * São as regras que quem confere o estoque vê na tela: o alerta de mínimo (borda vermelha),
 * o de validade (etiqueta laranja) e a importação de uma requisição colada.
 */
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');

require('../js/utils.js');   // define normCod como global, como a tag <script> faz no navegador
const { belowMin, nearExpiry, findItemByCodigoEm, parseRequisicao } = require('../js/regras.js');

describe('belowMin — alerta de estoque mínimo', () => {
  test('contagem menor que o mínimo alerta', () => {
    assert.equal(belowMin({ estoqueMinimo: 10, estoqueFisico: 9 }), true);
  });
  test('contagem IGUAL ao mínimo não alerta (é o limite, não a falta)', () => {
    assert.equal(belowMin({ estoqueMinimo: 10, estoqueFisico: 10 }), false);
  });
  test('item ainda não contado não alerta, por menor que seja o estoque do sistema', () => {
    assert.equal(belowMin({ estoqueMinimo: 10, estoqueFisico: null, estoqueSistema: 0 }), false);
  });
  test('sem mínimo definido não alerta', () => {
    assert.equal(belowMin({ estoqueMinimo: null, estoqueFisico: 0 }), false);
  });
  test('mínimo zero: só um número negativo alertaria', () => {
    assert.equal(belowMin({ estoqueMinimo: 0, estoqueFisico: 0 }), false);
  });
});

describe('nearExpiry — alerta de validade', () => {
  const hoje = new Date('2026-11-25T10:00:00');
  test('dentro do aviso prévio alerta', () => {
    assert.equal(nearExpiry({ validade: '2026-12-10', diasAviso: 30 }, hoje), true);
  });
  test('fora do aviso prévio não alerta', () => {
    assert.equal(nearExpiry({ validade: '2027-03-01', diasAviso: 30 }, hoje), false);
  });
  test('já vencido continua alertando', () => {
    assert.equal(nearExpiry({ validade: '2026-01-01', diasAviso: 30 }, hoje), true);
  });
  test('sem dias de aviso não alerta, mesmo vencido', () => {
    assert.equal(nearExpiry({ validade: '2026-01-01', diasAviso: null }, hoje), false);
  });
  test('sem data ou data ilegível não alerta (e não quebra)', () => {
    assert.equal(nearExpiry({ validade: '', diasAviso: 30 }, hoje), false);
    assert.equal(nearExpiry({ validade: '31/12/2026', diasAviso: 30 }, hoje), false);
  });
});

describe('findItemByCodigoEm — achar o item pelo código', () => {
  const items = [{ codigo: '018937001' }, { codigo: '0123' }, { codigo: '123' }];
  test('o código exato vence, mesmo existindo outro igual sem os zeros', () => {
    assert.equal(findItemByCodigoEm(items, '123'), items[2]);
    assert.equal(findItemByCodigoEm(items, '0123'), items[1]);
  });
  test('sem o exato, casa ignorando zeros à esquerda', () => {
    assert.equal(findItemByCodigoEm(items, '18937001'), items[0]);
  });
  test('código inexistente devolve undefined', () => {
    assert.equal(findItemByCodigoEm(items, '999'), undefined);
  });
});

describe('parseRequisicao — importar requisição colada em duas colunas', () => {
  const items = [{ codigo: '14591011', descricao: 'RODO' }, { codigo: '018937001', descricao: 'GRAMPO' }];

  test('linha a linha: código e quantidade na mesma ordem', () => {
    const r = parseRequisicao('14591011\n18937001', '3\n2,5', items);
    assert.deepEqual(r.erros, []);
    assert.deepEqual(r.ok.map(x => [x.it.codigo, x.qtd]), [['14591011', 3], ['018937001', 2.5]]);
  });
  test('aceita colagem do Windows (\\r\\n), linhas em branco e espaços', () => {
    const r = parseRequisicao('\r\n 14591011 \r\n\r\n', '  4 un \r\n', items);
    assert.deepEqual(r.ok.map(x => x.qtd), [4]);
  });
  test('usa só o primeiro pedaço da célula de código ("14591011 - RODO")', () => {
    assert.equal(parseRequisicao('14591011 - RODO', '1', items).ok[0].it.descricao, 'RODO');
  });
  test('colunas de tamanhos diferentes: recusa tudo, com os dois números', () => {
    const r = parseRequisicao('1\n2\n3', '1\n2', items);
    assert.match(r.error, /3 código\(s\) e 2 quantidade\(s\)/);
  });
  test('nada colado: pede pelo menos um código', () => {
    assert.match(parseRequisicao('', '', items).error, /pelo menos um código/);
  });
  test('quantidade zero, negativa ou ilegível vira erro daquela linha, o resto entra', () => {
    const r = parseRequisicao('14591011\n14591011\n14591011\n18937001', '0\n-2\nabc\n1', items);
    assert.equal(r.ok.length, 1);
    assert.deepEqual(r.erros.map(e => e.slice(0, 8)), ['Linha 1:', 'Linha 2:', 'Linha 3:']);
  });
  test('código que não existe vira erro daquela linha, com o código', () => {
    const r = parseRequisicao('999', '1', items);
    assert.deepEqual(r.erros, ['Linha 1: código não encontrado ("999")']);
  });
});
