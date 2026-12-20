const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { carregarGs } = require('./helpers/carregar-gs.js');
const { googleFalso, post, get } = require('./helpers/google-falso.js');
const { buildPayload } = require('../js/sync.js');

function ambiente() {
  const g = googleFalso({
    abas: { Estoque: [['Código Interno', 'Descrição', 'Localização', 'Estoque Sistema'], ['006092003', 'FITA', 'B - 001', 40], ['008311002', 'PAPEL', 'B - 002', 7]],
      Autorizados: [['E-mail', 'Perfil'], ['ana@udesc.br', ''], ['jo@udesc.br', 'Solicitante'], ['lu@udesc.br', 'solicitante']] },
    tokens: { ana: { email: 'ana@udesc.br' }, jo: { email: 'jo@udesc.br', name: 'Jo Silva' }, lu: { email: 'lu@udesc.br' } }
  });
  const gs = carregarGs(g.servicos);
  const como = quem => corpo => post(gs, Object.assign({ token: quem }, corpo));
  const ler = (quem, extra) => get(gs, Object.assign({ token: quem }, extra));
  return { ana: como('ana'), jo: como('jo'), ler };
}
const PEDIDO = { action: 'pedidoCriar', req: 'P261219-101010', itens: [{ codigo: '006092003', quantidade: 3 }, { codigo: '008311002', quantidade: 5 }, { codigo: '=1+1', quantidade: 1 }] };

describe('requisição feita pelo solicitante', () => {
  test('REQ-01: o perfil vem da planilha; vazio continua almoxarifado', () => {
    const { ler } = ambiente();
    assert.equal(ler('jo').perfil, 'solicitante');
    assert.equal(ler('ana').perfil, undefined);
  });

  test('REQ-02: solicitante não recebe quantidades nem faz ações do almoxarifado', () => {
    const { jo, ler } = ambiente();
    assert.deepEqual(Object.keys(ler('jo').rows[0]).sort(), ['codigo', 'codigoBarras', 'descricao', 'imagens', 'palavrasChave', 'unidade']);
    for (const action of ['consumo', 'historico', 'separacoes']) assert.equal(ler('jo', { action }).ok, false, action);
    for (const action of ['pushItem', 'addConsumo', 'deleteConsumo', 'marcarEnviado', 'uploadImages', 'deleteImage', 'buscarPorFoto',
      'lerRequisicao', 'separacaoCriar', 'separacaoAssumir', 'separacaoMarcar', 'separacaoConcluir', 'separacaoExcluir', undefined]) {
      assert.match(jo({ action }).error, /não permitida/, String(action));
    }
  });

  test('REQ-03: cria o pedido com o nome de quem pediu; reenvio não duplica; só o dono vê', () => {
    const { ana, jo, ler } = ambiente();
    assert.equal(jo(PEDIDO).ok, true);
    assert.equal(jo(PEDIDO).igual, true);
    const [r] = ler('ana', { action: 'separacoes' }).requisicoes;
    assert.deepEqual([r.origem, r.solicitante, r.itens.length], ['app', 'Jo Silva', 2]);
    assert.equal(ler('jo').pedidos.length, 1);
    assert.equal(ler('lu').pedidos.length, 0);
    assert.equal(ana(Object.assign({}, PEDIDO)).ok, false);
    assert.deepEqual(buildPayload({ type: 'pedido', req: 'P1', itens: [], dono: 'x', id: 4 }), { action: 'pedidoCriar', req: 'P1', itens: [] });
  });

  test('REQ-05/REQ-06: concluir dá saída só do entregue, uma vez, e o solicitante vê o que faltou', () => {
    const { ana, jo, ler } = ambiente();
    jo(PEDIDO);
    ana({ action: 'separacaoAssumir', req: PEDIDO.req });
    ana({ action: 'separacaoMarcar', req: PEDIDO.req, codigo: '008311002', separado: true, entregue: 2 });
    assert.equal(ler('jo').pedidos[0].itens[1].entregue, null);
    assert.equal(ana({ action: 'separacaoConcluir', req: PEDIDO.req }).ok, true);
    ana({ action: 'separacaoConcluir', req: PEDIDO.req });
    const saidas = ler('ana', { action: 'consumo' }).rows;
    assert.deepEqual(saidas.map(s => [s.codigo, s.quantidade, s.solicitante]), [['008311002', 2, 'Jo Silva']]);
    assert.deepEqual(ler('jo').pedidos[0].itens.map(i => i.entregue), [0, 2]);
  });

  test('REQ-05: requisição lançada pelo almoxarifado não gera saída', () => {
    const { ana, ler } = ambiente();
    ana({ action: 'separacaoCriar', req: '35365', itens: [{ codigo: '006092003', quantidade: 1 }] });
    ana({ action: 'separacaoAssumir', req: '35365' });
    ana({ action: 'separacaoMarcar', req: '35365', codigo: '006092003', separado: true });
    ana({ action: 'separacaoConcluir', req: '35365' });
    assert.equal((ler('ana', { action: 'consumo' }).rows || []).length, 0);
  });

  test('REQ-07: favorito fica na conta, sem repetir', () => {
    const { jo, ler } = ambiente();
    const F = { action: 'favoritar', codigo: '006092003', favorito: true };
    jo(F); jo(F);
    assert.deepEqual(ler('jo').favoritos, ['006092003']);
    assert.deepEqual(ler('lu').favoritos, []);
    jo(Object.assign({}, F, { favorito: false }));
    assert.deepEqual(ler('jo').favoritos, []);
  });
});

test('REQ-08: o app abre numa tela neutra e o perfil guardado decide antes da rede', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /<body class="abrindo">/);
  const carga = html.slice(html.indexOf('async function loadData'), html.indexOf('function afterLoad'));
  assert.ok(carga.indexOf('pedirSnap:') < carga.indexOf('fetch('));
});
