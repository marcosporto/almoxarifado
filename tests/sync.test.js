/* Testes da sincronização offline (js/sync.js).
 *
 * Rodar com:  npm test        (ou: node --test)
 *
 * PARA QUE SERVEM: travar as duas regras que protegem os dados conferidos:
 *  1. só vai para a planilha o campo que mudou (changedFields) — senão um aparelho
 *     com cópia velha desfaz a correção de outro;
 *  2. recarregar o app não apaga da tela o que ainda está na fila (mergePending).
 */
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');

const { applyFields, changedFields, mergePending, buildPayload } = require('../js/sync.js');

// Item como vem do doGet (campos vazios chegam como '' ou null).
function item(extra) {
  return Object.assign({
    codigo: '14591011', descricao: 'RODO DE BORRACHA', estoqueFisico: null,
    observacoes: '', codigoBarras: '', localizacao: 'Prateleira 1',
    estoqueMinimo: null, diasAviso: null, validade: '', inventariado: false, imagens: []
  }, extra);
}

// O que gatherFields lê de um card que o usuário não alterou.
function formIntocado(it) {
  return {
    observacoes: it.observacoes, codigoBarras: it.codigoBarras, localizacao: it.localizacao,
    estoqueMinimo: it.estoqueMinimo == null ? '' : Number(it.estoqueMinimo),
    diasAviso: it.diasAviso == null ? '' : Number(it.diasAviso), validade: it.validade
  };
}

describe('changedFields — só o que mudou vai para a fila', () => {
  test('card intocado não gera nenhum campo (null no item = vazio no formulário)', () => {
    const it = item();
    assert.deepEqual(changedFields(it, formIntocado(it)), {});
  });

  test('número igual em tipos diferentes não conta como mudança', () => {
    const it = item({ estoqueMinimo: 5, diasAviso: 30, estoqueFisico: 12 });
    const f = Object.assign(formIntocado(it), { estoqueFisico: 12 });
    assert.deepEqual(changedFields(it, f), {});
  });

  test('devolve só a observação quando só ela mudou', () => {
    const it = item({ codigoBarras: '7891234567890' });
    const f = Object.assign(formIntocado(it), { observacoes: 'faltando 2' });
    assert.deepEqual(changedFields(it, f), { observacoes: 'faltando 2' });
  });

  test('apagar o estoque mínimo conta como mudança (vai vazio)', () => {
    const it = item({ estoqueMinimo: 5 });
    const f = Object.assign(formIntocado(it), { estoqueMinimo: '' });
    assert.deepEqual(changedFields(it, f), { estoqueMinimo: '' });
  });

  test('espaço nas pontas da localização não conta como mudança', () => {
    const it = item({ localizacao: 'Prateleira 1 ' });
    assert.deepEqual(changedFields(it, formIntocado(item())), {});
  });

  test('campo ausente no formulário é ignorado', () => {
    assert.deepEqual(changedFields(item(), { observacoes: '' }), {});
  });
});

describe('mergePending — a fila reaplicada sobre os dados do servidor', () => {
  test('reaplica TODOS os campos do card, não só quantidade e observação', () => {
    const rows = [item()];
    mergePending(rows, [{ type: 'item', codigo: '14591011', localizacao: 'Armário 3',
      codigoBarras: '789', validade: '2027-01-31', estoqueMinimo: 4, diasAviso: '' }]);
    assert.equal(rows[0].localizacao, 'Armário 3');
    assert.equal(rows[0].codigoBarras, '789');
    assert.equal(rows[0].validade, '2027-01-31');
    assert.equal(rows[0].estoqueMinimo, 4);
    assert.equal(rows[0].diasAviso, null);
  });

  test('operação sem "inventariado" não mexe no status de conferência', () => {
    const rows = [item({ inventariado: true })];
    mergePending(rows, [{ type: 'item', codigo: '14591011', observacoes: 'ok' }]);
    assert.equal(rows[0].inventariado, true);
  });

  test('operação com "inventariado" aplica o status', () => {
    const rows = [item()];
    mergePending(rows, [{ type: 'item', codigo: '14591011', estoqueFisico: 7, inventariado: true }]);
    assert.equal(rows[0].inventariado, true);
    assert.equal(rows[0].estoqueFisico, 7);
  });

  test('foto excluída e ainda não sincronizada não reaparece', () => {
    const rows = [item({ imagens: ['https://drive.google.com/uc?id=A', 'https://drive.google.com/uc?id=B'] })];
    mergePending(rows, [{ type: 'deleteImage', codigo: '14591011', url: 'https://drive.google.com/uc?id=A' }]);
    assert.deepEqual(rows[0].imagens, ['https://drive.google.com/uc?id=B']);
  });

  test('foto pendente vira miniatura pendente', () => {
    const rows = [item()];
    mergePending(rows, [{ id: 9, type: 'images', codigo: '14591011', previews: ['data:x'] }]);
    assert.deepEqual(rows[0].pendingImages, [{ opId: 9, src: 'data:x' }]);
  });

  test('ordem da fila: a última operação vence', () => {
    const rows = [item()];
    mergePending(rows, [
      { type: 'item', codigo: '14591011', estoqueFisico: 5 },
      { type: 'item', codigo: '14591011', estoqueFisico: 7 }
    ]);
    assert.equal(rows[0].estoqueFisico, 7);
  });

  test('operação de código que não veio do servidor é ignorada sem erro', () => {
    const rows = [item()];
    mergePending(rows, [{ type: 'item', codigo: 'X', estoqueFisico: 1 }, { type: 'consumo', entries: [] }]);
    assert.equal(rows[0].estoqueFisico, null);
  });
});

describe('applyFields', () => {
  test('vazio em mínimo/aviso vira null; ausente não mexe', () => {
    const it = item({ estoqueMinimo: 5, observacoes: 'x' });
    applyFields(it, { estoqueMinimo: '' });
    assert.equal(it.estoqueMinimo, null);
    assert.equal(it.observacoes, 'x');
  });
});

describe('buildPayload — corpo do POST de cada operação', () => {
  test('item: vira pushItem sem type/id', () => {
    assert.deepEqual(buildPayload({ id: 3, type: 'item', codigo: '1', observacoes: 'a' }),
      { action: 'pushItem', codigo: '1', observacoes: 'a' });
  });
  test('REQ-07/09: marcar e desmarcar saídas como enviadas para requisição', () => {
    assert.deepEqual(buildPayload({ id: 4, type: 'marcarEnviado', ids: ['c1', 'c2'] }),
      { action: 'marcarEnviado', ids: ['c1', 'c2'], desmarcar: false });
    assert.deepEqual(buildPayload({ type: 'marcarEnviado', ids: ['c1'], desmarcar: true }),
      { action: 'marcarEnviado', ids: ['c1'], desmarcar: true });
  });
  test('consumo, deleteConsumo, deleteImage, images', () => {
    assert.deepEqual(buildPayload({ type: 'consumo', entries: [1] }), { action: 'addConsumo', entries: [1] });
    assert.deepEqual(buildPayload({ type: 'deleteConsumo', cid: 'c1' }), { action: 'deleteConsumo', id: 'c1' });
    assert.deepEqual(buildPayload({ type: 'deleteImage', codigo: '1', url: 'u' }),
      { action: 'deleteImage', codigo: '1', url: 'u' });
    assert.deepEqual(buildPayload({ type: 'images', codigo: '1', images: [], opKey: 'k', previews: ['p'] }),
      { action: 'uploadImages', codigo: '1', images: [], opKey: 'k' });
  });
});
