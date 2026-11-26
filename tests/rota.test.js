/* Testes da rota de separação (js/rota.js).
 *
 * Rodar com:  npm test        (ou: node --test)
 *
 * As localizações seguem o formato real da planilha: letra, travessão e número ("P – 004").
 */
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');

require('../js/utils.js');   // norm e natCmp como globais, como a tag <script> faz no navegador
const { lerLocal, lerOrdemLetras, montarRota } = require('../js/rota.js');

const item = (codigo, localizacao, extra = {}) =>
  Object.assign({ codigo, descricao: 'ITEM ' + codigo, localizacao, qtd: 1, checked: false }, extra);
const locais = rota => rota.paradas.map(p => p.local);

describe('lerLocal — entender o código do espaço', () => {
  test('ROTA-05: "P – 004", "P-4", "p004" e "P 004" são o mesmo espaço', () => {
    const chaves = ['P – 004', 'P-4', 'p004', 'P 004', '  p —  04 '].map(l => lerLocal(l).chave);
    assert.deepEqual(new Set(chaves), new Set(['p4']));
  });
  test('separa letra e número', () => {
    assert.deepEqual(lerLocal('E – 105'), { prefixo: 'e', numero: 105, chave: 'e105' });
  });
  test('localização sem número guarda o texto', () => {
    assert.deepEqual(lerLocal('Gaveta A'), { prefixo: 'gaveta', numero: null, chave: 'gavetaa' });
  });
  test('vazio ou só espaços: sem localização', () => {
    assert.equal(lerLocal(''), null);
    assert.equal(lerLocal('   '), null);
    assert.equal(lerLocal(null), null);
  });
});

describe('lerOrdemLetras — a ordem dos corredores digitada pelo usuário', () => {
  test('aceita vírgula, ponto e vírgula, espaço e minúsculas', () => {
    assert.deepEqual(lerOrdemLetras('P, E;b  '), ['p', 'e', 'b']);
    assert.deepEqual(lerOrdemLetras(''), []);
  });
});

describe('montarRota — paradas na ordem física', () => {
  test('ROTA-01: dentro da letra, pelo NÚMERO (004 antes de 010, 093 antes de 105)', () => {
    const r = montarRota([item('1', 'P – 010'), item('2', 'P – 004'), item('3', 'P – 001')], '');
    assert.deepEqual(locais(r), ['P – 001', 'P – 004', 'P – 010']);
    const e = montarRota([item('1', 'E – 105'), item('2', 'E – 093'), item('3', 'E – 6')], '');
    assert.deepEqual(locais(e), ['E – 6', 'E – 093', 'E – 105']);
  });

  test('ROTA-02: sem ordem definida, letras em ordem alfabética', () => {
    const r = montarRota([item('1', 'P – 001'), item('2', 'E – 005'), item('3', 'B – 005')], '');
    assert.deepEqual(locais(r), ['B – 005', 'E – 005', 'P – 001']);
  });

  test('ROTA-02: com ordem "P, E, B", segue a ordem do usuário', () => {
    const r = montarRota([item('1', 'B – 005'), item('2', 'E – 105'), item('3', 'P – 004'), item('4', 'E – 006')], 'P, E, B');
    assert.deepEqual(locais(r), ['P – 004', 'E – 006', 'E – 105', 'B – 005']);
  });

  test('ROTA-02: letra fora da lista vem depois, em ordem alfabética', () => {
    const r = montarRota([item('1', 'Z – 1'), item('2', 'B – 1'), item('3', 'A – 1'), item('4', 'P – 1')], 'P');
    assert.deepEqual(locais(r), ['P – 1', 'A – 1', 'B – 1', 'Z – 1']);
  });

  test('ROTA-03: itens do mesmo espaço viram UMA parada, numerada em sequência', () => {
    const r = montarRota([item('1', 'P – 004'), item('2', 'P – 001'), item('3', 'P – 004'), item('4', 'P – 015')], '');
    assert.deepEqual(r.paradas.map(p => [p.numero, p.local, p.itens.length]),
      [[1, 'P – 001', 1], [2, 'P – 004', 2], [3, 'P – 015', 1]]);
    assert.equal(r.total, 3);
  });

  test('ROTA-04: sem localização vai para o fim, fora das paradas', () => {
    const r = montarRota([item('1', ''), item('2', 'P – 004'), item('3', '   ')], '');
    assert.deepEqual(locais(r), ['P – 004']);
    assert.deepEqual(r.semLocal.map(p => p.codigo).sort(), ['1', '3']);
  });

  test('ROTA-05: o mesmo espaço escrito de jeitos diferentes é uma parada só', () => {
    const r = montarRota([item('1', 'P – 004'), item('2', 'P-4'), item('3', 'p004')], '');
    assert.equal(r.total, 1);
    assert.equal(r.paradas[0].itens.length, 3);
  });

  test('ROTA-06: usa a localização ATUAL do cadastro quando ela existe', () => {
    const cadastro = { '1': 'E – 093' };
    const r = montarRota([item('1', 'P – 004'), item('2', 'P – 001')], '', p => cadastro[p.codigo]);
    assert.deepEqual(locais(r), ['E – 093', 'P – 001']);
  });

  test('ROTA-06: item que sumiu do cadastro mantém a localização da importação', () => {
    const r = montarRota([item('1', 'P – 004')], '', () => undefined);
    assert.deepEqual(locais(r), ['P – 004']);
  });

  test('ROTA-07: marcar não muda a ordem; parada concluída quando todos estão marcados', () => {
    const lista = [item('1', 'P – 001'), item('2', 'P – 004', { checked: true }), item('3', 'P – 004', { checked: true }), item('4', 'P – 010')];
    const r = montarRota(lista, '');
    assert.deepEqual(locais(r), ['P – 001', 'P – 004', 'P – 010']);
    assert.deepEqual(r.paradas.map(p => p.concluida), [false, true, false]);
    assert.equal(r.concluidas, 1);
  });

  test('ROTA-07: não altera a lista recebida (o app guarda essa lista no aparelho)', () => {
    const lista = [item('1', 'P – 010'), item('2', 'P – 001')];
    const antes = JSON.stringify(lista);
    montarRota(lista, 'P');
    assert.equal(JSON.stringify(lista), antes);
  });

  test('ROTA-08: localização sem número vem depois das numeradas da mesma letra', () => {
    const r = montarRota([item('1', 'Depósito'), item('2', 'D – 2'), item('3', 'D – 1')], '');
    assert.deepEqual(locais(r), ['D – 1', 'D – 2', 'Depósito']);
  });
});
