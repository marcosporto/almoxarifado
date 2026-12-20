// Facilidade de uso (v81) — ver .specs/features/facilidade-uso/spec.md
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../js/utils.js');
const { ordenarSeparacoes } = require('../js/regras.js');
const { solicitantes, nomesParecidos, resumirSaidas } = require('../js/consumo.js');
const { carregarGs } = require('./helpers/carregar-gs.js');
const { googleFalso, post, get } = require('./helpers/google-falso.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const trecho = (ini, fim) => { const i = html.indexOf(ini); assert.ok(i > 0, ini); return html.slice(i, html.indexOf(fim, i)); };

function ambiente() {
  const g = googleFalso({
    abas: {
      Estoque: [['Código Interno', 'Descrição', 'Estoque Sistema'], ['006092003', 'PAPEL', 10]],
      Autorizados: [['E-mail', 'Perfil'], ['ana@udesc.br', '  '], ['jo@udesc.br', 'Solicitante'], ['bia@udesc.br', 'Solicitnte'], ['leo@udesc.br', 'x']] },
    tokens: { ana: { email: 'ana@udesc.br' }, jo: { email: 'jo@udesc.br', name: 'Jo Silva' }, bia: { email: 'bia@udesc.br' }, leo: { email: 'leo@udesc.br' } }
  });
  const gs = carregarGs(g.servicos);
  const como = quem => corpo => post(gs, Object.assign({ token: quem }, corpo));
  return { ana: como('ana'), jo: como('jo'), ler: (quem, extra) => get(gs, Object.assign({ token: quem }, extra)) };
}
const pedido = req => ({ action: 'pedidoCriar', req, itens: [{ codigo: '006092003', quantidade: 3 }] });

describe('facilidade de uso', () => {
  test('USO-01: procura pedidos ao voltar para o app e de tempos em tempos, em silêncio', () => {
    assert.match(html, /addEventListener\('visibilitychange', atualizarSozinho_\)/);
    assert.match(html, /setInterval\(atualizarSozinho_, 120000\)/);
    const carga = trecho('async function loadSeps(', 'let _ultimaAuto');
    assert.match(carga, /if\(seq===_sepSeq\)\{[\s\S]*?\}else if\(silencioso\) return;/);
    assert.match(carga, /isAuthError\(json\) && !silencioso/);
  });

  test('USO-02: perfil escrito errado não abre o app inteiro; só a célula vazia abre', () => {
    const { ler } = ambiente();
    for (const q of ['jo', 'bia', 'leo']) {
      assert.equal(ler(q).perfil, 'solicitante', q);
      assert.equal(ler(q, { action: 'consumo' }).ok, false, q);
    }
    assert.equal(ler('ana').perfil, undefined);
  });

  test('USO-03: a requisição em andamento é restaurada; só Salvar e Cancelar apagam', () => {
    const abrir = trecho('async function openImport()', '// normCod()');
    assert.match(abrir, /idbGet\('kv', chaveRascunhoImport\(\)\)/);
    assert.equal(html.match(/idbDel\('kv', chaveRascunhoImport\(\)\)/g).length, 2);
    assert.match(html, /getElementById\('modal-import'\)\.addEventListener\('input', salvarRascunhoImport\)/);
  });

  test('USO-04: saída sem nome não é registrada', () => {
    const f = trecho('async function salvarSaida()', '/* ---------- Gerar planilha');
    assert.ok(f.indexOf('if(!solic){') > 0 && f.indexOf('if(!solic){') < f.indexOf('enqueueConsumo('));
  });

  test('USO-05: sugere a mesma pessoa com outra grafia e soma só quando pedido', () => {
    const s = (id, solicitante, quantidade) => ({ id, solicitante, quantidade, codigo: '1', descricao: 'A', dataHora: '2026-12-20T10:00:00Z' });
    const saidas = [s('a', 'Jo Silva', 5), s('b', 'jô', 1), s('c', 'Joana Silva', 7), s('d', 'Silva', 9), s('e', 'Jo Souza', 2)];
    const nomes = n => nomesParecidos(n, solicitantes(saidas)).map(p => p.nome).sort();
    assert.deepEqual(nomes('Jo Silva'), ['jô']);
    assert.deepEqual(nomes('jô'), ['Jo Silva', 'Jo Souza']);
    assert.deepEqual(nomes(''), []);
    assert.equal(resumirSaidas(saidas, { solicitante: 'Jo Silva' }).linhas[0].qtd, 5);
    const junto = resumirSaidas(saidas, { solicitante: 'Jo Silva', tambem: ['jô'] });
    assert.deepEqual([junto.linhas[0].qtd, junto.ids], [6, ['a', 'b']]);
    assert.equal(resumirSaidas(saidas, { solicitante: '', tambem: ['jô'] }).saidas, 5);
  });

  test('USO-06: número negativo é recusado ao confirmar e ao salvar campos; entregue acima do pedido pergunta', () => {
    assert.equal(html.match(/if\(temNegativo_\(f\)\)/g).length, 2);
    assert.match(trecho('async function sepEntregue_(', 'async function sepConcluir_'), /qtd>i\.quantidade && !await confirmDialog/);
  });

  test('USO-07/08/09: sem botões repetidos ou sobrando, e nomes que dizem o que fazem', () => {
    for (const sobra of ['scanSearch', 'Lançar requisição', 'doImportConsumo', 'importTarget']) assert.ok(!html.includes(sobra), sobra);
    assert.match(trecho('<div class="modal" id="modal-import">', '<!-- Modal: Consumo'), />Salvar requisição</);
    for (const m of ['pick', 'sep', 'consumo']) assert.match(html, new RegExp('btn-grey" onclick="closeModal\\(\'' + m + "'\\)"));
  });

  test('USO-10: o que falta vem primeiro, do mais antigo ao mais novo; concluídas no fim', () => {
    const r = (req, situacao) => ({ req, situacao });
    const lista = [r(5, 'Concluída'), r(4, 'Aberta'), r(3, 'Concluída'), r(2, 'Em separação'), r(1, 'Aberta')];
    assert.deepEqual(ordenarSeparacoes(lista).map(x => x.req), [1, 2, 4, 5, 3]);
    assert.equal(lista[0].req, 5);
  });

  test('USO-11: a lista é desenhada em partes, sem cortar card com rascunho', () => {
    const f = trecho('function render(){', 'function card(it)');
    assert.match(f, /list\.slice\(0,_mostrar\)/);
    assert.match(f, /rasc\[it\.codigo\] && i>=_mostrar/);
    assert.match(html, /id="lista-fim"/);
  });

  test('USO-12: pedido recusado some da Separação, mas quem pediu vê que foi cancelado', () => {
    const { ana, jo, ler } = ambiente();
    jo(pedido('P261220-100000')); jo(pedido('P261220-200000'));
    assert.equal(ana({ action: 'separacaoExcluir', req: 'P261220-100000' }).ok, true);
    assert.equal(ana({ action: 'separacaoExcluir', req: 'P261220-100000' }).ok, true);
    assert.deepEqual(ler('ana', { action: 'separacoes' }).requisicoes.map(r => r.req), ['P261220-200000']);
    assert.deepEqual(ler('jo').pedidos.map(p => p.situacao), ['Aberta', 'Cancelada']);
    for (const action of ['separacaoAssumir', 'separacaoMarcar', 'separacaoConcluir']) {
      assert.match(ana({ action, req: 'P261220-100000', codigo: '006092003', separado: true, forcar: true }).error, /cancelado/, action);
    }
    assert.equal((ler('ana', { action: 'consumo' }).rows || []).length, 0);
  });

  test('USO-12: requisição do SIPAC e pedido concluído continuam sendo apagados', () => {
    const { ana, jo, ler } = ambiente();
    ana({ action: 'separacaoCriar', req: '35365', itens: [{ codigo: '006092003', quantidade: 1 }] });
    ana({ action: 'separacaoExcluir', req: '35365' });
    jo(pedido('P261220-300000'));
    ana({ action: 'separacaoAssumir', req: 'P261220-300000' });
    ana({ action: 'separacaoConcluir', req: 'P261220-300000' });
    ana({ action: 'separacaoExcluir', req: 'P261220-300000' });
    assert.equal(ler('ana', { action: 'separacoes' }).requisicoes.length, 0);
    assert.equal(ler('jo').pedidos.length, 0);
  });
});
