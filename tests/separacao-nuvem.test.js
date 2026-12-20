const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { carregarGs } = require('./helpers/carregar-gs.js');
const { googleFalso, post, get } = require('./helpers/google-falso.js');

function ambiente() {
  const g = googleFalso({
    abas: { Estoque: [['Código Interno', 'Descrição', 'Localização'], ['006092003', 'FITA', 'B - 001']],
      Autorizados: [['E-mail'], ['ana@udesc.br'], ['beto@udesc.br']] },
    tokens: { ana: { email: 'ana@udesc.br' }, beto: { email: 'beto@udesc.br' } }
  });
  const gs = carregarGs(g.servicos);
  const como = quem => corpo => post(gs, Object.assign({ token: quem }, corpo));
  const lista = () => get(gs, { token: 'ana', action: 'separacoes' }).requisicoes;
  return { g, gs, ana: como('ana'), beto: como('beto'), lista };
}
const ITENS = [{ codigo: '006092003', quantidade: 1 }, { codigo: '008311002', quantidade: 2 }, { codigo: '006092003', quantidade: 3 }];
const CRIA = { action: 'separacaoCriar', req: '35365', itens: ITENS };

describe('separação compartilhada', () => {
  test('SEP-01: cria a requisição aberta e soma códigos repetidos', () => {
    const { ana, lista } = ambiente();
    assert.equal(ana(CRIA).ok, true);
    const [r] = lista();
    assert.deepEqual([r.req, r.situacao, r.criadaPor, r.responsavel], ['35365', 'Aberta', 'ana@udesc.br', '']);
    assert.deepEqual(r.itens.map(i => [i.codigo, i.quantidade, i.separado]), [['006092003', 4, false], ['008311002', 2, false]]);
  });

  test('SEP-02: número repetido é recusado sem mudar nada', () => {
    const { ana, lista } = ambiente();
    ana(CRIA);
    const r = ana(Object.assign({}, CRIA, { itens: [{ codigo: '1', quantidade: 9 }] }));
    assert.equal(r.ok, false); assert.equal(r.existe, true);
    assert.equal(lista().length, 1); assert.equal(lista()[0].itens.length, 2);
  });

  test('SEP-10: número é obrigatório', () => {
    const { ana, lista } = ambiente();
    assert.equal(ana(Object.assign({}, CRIA, { req: '  ' })).ok, false);
    assert.equal(lista().length, 0);
  });

  test('SEP-03: assumir, recusa com outra pessoa e assumir mesmo assim', () => {
    const { ana, beto, lista } = ambiente();
    ana(CRIA);
    assert.equal(ana({ action: 'separacaoAssumir', req: '35365' }).ok, true);
    assert.equal(lista()[0].situacao, 'Em separação');
    const r = beto({ action: 'separacaoAssumir', req: '35365' });
    assert.equal(r.ok, false); assert.equal(r.responsavel, 'ana@udesc.br'); assert.equal(r.ocupada, true);
    assert.equal(lista()[0].responsavel, 'ana@udesc.br');
    assert.equal(beto({ action: 'separacaoAssumir', req: '35365', forcar: true }).ok, true);
    assert.equal(lista()[0].responsavel, 'beto@udesc.br');
  });

  test('SEP-04: só o responsável marca; reenvio é inofensivo; desmarcar limpa', () => {
    const { ana, beto, lista } = ambiente();
    ana(CRIA); ana({ action: 'separacaoAssumir', req: '35365' });
    const M = { action: 'separacaoMarcar', req: '35365', codigo: '008311002', separado: true };
    assert.equal(beto(M).ok, false);
    assert.equal(ana(M).ok, true);
    assert.equal(ana(M).igual, true);
    const i = lista()[0].itens.find(x => x.codigo === '008311002');
    assert.deepEqual([i.separado, i.separadoPor], [true, 'ana@udesc.br']);
    ana(Object.assign({}, M, { separado: false }));
    assert.equal(lista()[0].itens.find(x => x.codigo === '008311002').separado, false);
    assert.equal(ana(Object.assign({}, M, { codigo: '999' })).ok, false);
  });

  test('SEP-05: concluir exige ser o responsável e trava as marcações', () => {
    const { ana, beto, lista } = ambiente();
    ana(CRIA); ana({ action: 'separacaoAssumir', req: '35365' });
    assert.equal(beto({ action: 'separacaoConcluir', req: '35365' }).ok, false);
    assert.equal(ana({ action: 'separacaoConcluir', req: '35365' }).ok, true);
    assert.equal(ana({ action: 'separacaoConcluir', req: '35365' }).ok, true);
    assert.equal(lista()[0].situacao, 'Concluída');
    assert.equal(ana({ action: 'separacaoMarcar', req: '35365', codigo: '008311002', separado: true }).ok, false);
    assert.equal(beto({ action: 'separacaoAssumir', req: '35365', forcar: true }).ok, false);
  });

  test('SEP-06: excluir remove as duas abas e não toca no estoque', () => {
    const { g, ana, lista } = ambiente();
    ana(CRIA); ana(Object.assign({}, CRIA, { req: '35366' }));
    ana({ action: 'separacaoExcluir', req: '35365' });
    assert.deepEqual(lista().map(r => r.req), ['35366']);
    assert.equal(g.ss.aba('Separação').getLastRow(), 3);
    assert.equal(g.ss.aba('Estoque').celula(2, 2), 'FITA');
  });

  test('SEP-07: lista abertas e só as 10 concluídas mais recentes', () => {
    const { ana, lista } = ambiente();
    for (let n = 1; n <= 12; n++) {
      ana(Object.assign({}, CRIA, { req: 'R' + n }));
      ana({ action: 'separacaoAssumir', req: 'R' + n });
      if (n <= 11) ana({ action: 'separacaoConcluir', req: 'R' + n });
    }
    const l = lista();
    assert.equal(l.filter(r => r.situacao === 'Concluída').length, 10);
    assert.ok(l.some(r => r.req === 'R12' && r.situacao === 'Em separação'));
    assert.ok(!l.some(r => r.req === 'R1'));
  });

  test('SEP-08: sem as abas, a leitura devolve vazio e não cria nada', () => {
    const { g, lista } = ambiente();
    assert.deepEqual(lista(), []);
    assert.ok(g.ss.aba('Requisições') == null);
  });

  test('códigos e número ficam como texto (zero à esquerda)', () => {
    const { g, ana } = ambiente();
    ana(Object.assign({}, CRIA, { req: '00123' }));
    assert.equal(g.ss.aba('Requisições').celula(2, 1), '00123');
    assert.equal(g.ss.aba('Separação').celula(2, 2), '006092003');
  });
});

describe('separação compartilhada — o que o app mostra e envia', () => {
  const { aplicarFilaSeparacao, progressoSeparacao } = require('../js/regras.js');
  const { buildPayload } = require('../js/sync.js');
  const REQS = [{ req: '35365', situacao: 'Em separação', responsavel: 'a@x', itens: [
    { codigo: '1', quantidade: 1, separado: false }, { codigo: '2', quantidade: 2, separado: true }] }];

  test('SEP-09: a fila vale por cima do servidor, sem alterar o original', () => {
    const fila = [{ type: 'sepMarcar', req: '35365', codigo: '1', separado: true },
      { type: 'sepMarcar', req: '35365', codigo: '2', separado: false }];
    const r = aplicarFilaSeparacao(REQS, fila)[0];
    assert.deepEqual(r.itens.map(i => [i.separado, !!i.pendente]), [[true, true], [false, true]]);
    assert.equal(REQS[0].itens[0].separado, false);
    assert.equal(aplicarFilaSeparacao(REQS, [{ type: 'sepConcluir', req: '35365' }])[0].situacao, 'Concluída');
    assert.equal(aplicarFilaSeparacao(REQS, [{ type: 'sepMarcar', req: 'outra', codigo: '1', separado: true }])[0].itens[0].separado, false);
  });

  test('SEP-14: marcação confirmada pelo servidor fica na cópia local, sem "enviando"', () => {
    const { confirmarSeparacao } = require('../js/regras.js');
    const op = { type: 'sepMarcar', req: '35365', codigo: '1', separado: true, entregue: 1 };
    const r = confirmarSeparacao(REQS, op, 'a@x')[0];
    assert.equal(r.itens[0].separado, true);
    assert.equal(r.itens[0].pendente, undefined);
    assert.equal(r.itens[0].separadoPor, 'a@x');
    assert.equal(r.itens[0].entregue, 1);
    assert.equal(REQS[0].itens[0].separado, false, 'não altera o original');
    // fila vazia depois de confirmar: a tela continua mostrando o item marcado
    assert.equal(aplicarFilaSeparacao(confirmarSeparacao(REQS, op, 'a@x'), [])[0].itens[0].separado, true);
    const des = confirmarSeparacao(REQS, { type: 'sepMarcar', req: '35365', codigo: '2', separado: false }, 'a@x')[0].itens[1];
    assert.deepEqual([des.separado, des.separadoPor], [false, '']);
    const fim = confirmarSeparacao(REQS, { type: 'sepConcluir', req: '35365' }, 'a@x')[0];
    assert.deepEqual([fim.situacao, fim.pendente], ['Concluída', undefined]);
  });

  test('SEP-14: o app aplica a confirmação antes de tirar da fila e descarta carga velha', () => {
    const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
    const i = html.indexOf('async function syncOnce_');
    const corpo = html.slice(i, html.indexOf('\nasync function afterSync_', i));
    assert.ok(corpo.includes('confirmarSeparacao('), 'syncOnce_ aplica a confirmação');
    assert.ok(corpo.indexOf('confirmarSeparacao(') < corpo.indexOf("idbDel('queue', op.id)"), 'antes de tirar da fila');
    const ls = html.slice(html.indexOf('async function loadSeps'), html.indexOf('\nasync function atualizarSozinho_'));
    assert.ok(ls.includes('seq===_sepSeq'), 'qualquer carga que ficou velha é descartada');
  });

  test('SEP-09: progresso conta os itens separados', () => {
    assert.deepEqual(progressoSeparacao(REQS[0]), { total: 2, feitos: 1, completa: false });
    assert.equal(progressoSeparacao({ itens: [{ separado: true }] }).completa, true);
    assert.equal(progressoSeparacao({ itens: [] }).completa, false);
  });

  test('SEP-09: as operações da fila viram as ações do backend', () => {
    assert.deepEqual(buildPayload({ type: 'sepMarcar', req: '35365', codigo: '1', separado: true, trava: 'sep:35365', id: 4 }),
      { action: 'separacaoMarcar', req: '35365', codigo: '1', separado: true });
    assert.deepEqual(buildPayload({ type: 'sepConcluir', req: '35365', id: 5 }), { action: 'separacaoConcluir', req: '35365' });
  });
});

describe('separação compartilhada — quem pediu', () => {
  test('SEP-11: guarda o solicitante e devolve na lista', () => {
    const { ana, lista } = ambiente();
    ana(Object.assign({}, CRIA, { solicitante: '  Maria   da Secretaria ' }));
    ana(Object.assign({}, CRIA, { req: '2' }));
    assert.deepEqual(lista().map(r => r.solicitante).sort(), ['', 'Maria da Secretaria']);
  });

  test('SEP-11: aba antiga sem a coluna ganha o cabeçalho e não perde linhas', () => {
    const g = googleFalso({
      abas: { Estoque: [['Código Interno']], Autorizados: [['E-mail'], ['ana@udesc.br']],
        'Requisições': [['Requisição', 'Situação', 'Responsável', 'Criada em', 'Criada por', 'Assumida em', 'Concluída em'], ['10', 'Aberta', '', '17/12/2026', 'ana@udesc.br', '', '']] },
      tokens: { ana: { email: 'ana@udesc.br' } }
    });
    const gs = carregarGs(g.servicos);
    assert.equal(post(gs, Object.assign({ token: 'ana' }, CRIA, { solicitante: 'João' })).ok, true);
    const l = get(gs, { token: 'ana', action: 'separacoes' }).requisicoes;
    assert.deepEqual(l.map(r => [r.req, r.solicitante]).sort(), [['10', ''], ['35365', 'João']]);
    assert.equal(g.ss.aba('Requisições').celula(1, 8), 'Solicitante');
  });
});

describe('separação compartilhada — leitura de código', () => {
  require('../js/utils.js');
  const { conferirLeitura } = require('../js/regras.js');
  const ESTOQUE = [{ codigo: '006092003', codigoBarras: '7891234567895', descricao: 'FITA' }, { codigo: '008311002', codigoBarras: '', descricao: 'REFLETOR' }, { codigo: '555', descricao: 'FORA' }];
  const REQ = [{ codigo: '006092003', quantidade: 2, separado: false }, { codigo: '008311002', quantidade: 1, separado: true }];

  test('SEP-12: casa pelo código de barras e pelo código interno (com ou sem zeros)', () => {
    assert.equal(conferirLeitura('7891234567895', ESTOQUE, REQ).tipo, 'naLista');
    assert.equal(conferirLeitura(' 006092003 ', ESTOQUE, REQ).linha.quantidade, 2);
    assert.equal(conferirLeitura('6092003', ESTOQUE, REQ).item.descricao, 'FITA');
  });
  test('SEP-12: item já marcado, fora da lista e desconhecido', () => {
    assert.equal(conferirLeitura('008311002', ESTOQUE, REQ).tipo, 'jaMarcado');
    assert.equal(conferirLeitura('555', ESTOQUE, REQ).tipo, 'foraDaLista');
    assert.equal(conferirLeitura('999999', ESTOQUE, REQ).tipo, 'desconhecido');
    assert.equal(conferirLeitura('', ESTOQUE, REQ).tipo, 'desconhecido');
    assert.equal(conferirLeitura('0000', ESTOQUE, REQ).tipo, 'desconhecido');
  });
});

describe('separação compartilhada — tabela única da requisição', () => {
  require('../js/utils.js');
  const { juntarLinhas, linhasParaTextos, resumoLinhas, parseRequisicao } = require('../js/regras.js');
  const ESTOQUE = [{ codigo: '006092003', descricao: 'FITA' }, { codigo: '008311002', descricao: 'REFLETOR' }];

  test('TAB-02: segunda foto não repete código já lido', () => {
    const a = juntarLinhas([], [{ cod: '006092003', qtd: '2' }, { cod: '8311002', qtd: '1' }]);
    assert.equal(a.linhas.length, 2); assert.equal(a.repetidos, 0);
    const b = juntarLinhas(a.linhas, [{ cod: '008311002', qtd: '1' }, { cod: '999', qtd: '5' }]);
    assert.deepEqual(b.linhas.map(l => l.cod), ['006092003', '8311002', '999']);
    assert.equal(b.repetidos, 1);
    assert.equal(a.linhas.length, 2);
  });

  test('TAB-03: linhas viram os textos validados, ignorando linha sem código', () => {
    const t = linhasParaTextos([{ cod: ' 006092003 ', qtd: '2' }, { cod: '', qtd: '9' }, { cod: '008311002', qtd: '' }]);
    assert.equal(t.cods, '006092003\n008311002');
    assert.equal(t.qts, '2\n0');
    const p = parseRequisicao(t.cods, t.qts, ESTOQUE);
    assert.equal(p.ok.length, 1);
    assert.equal(p.erros.length, 1);
  });

  test('TAB-01: resumo conta linhas e códigos sem item no estoque', () => {
    assert.deepEqual(resumoLinhas([{ cod: '6092003', qtd: '1' }, { cod: '60920577', qtd: '1' }, { cod: '', qtd: '' }], ESTOQUE), { total: 2, naoAchados: 1 });
    assert.deepEqual(resumoLinhas([], ESTOQUE), { total: 0, naoAchados: 0 });
  });
});

describe('separação compartilhada — fotos e ficha do item', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');

  test('FOTO-01: cada linha da requisição tem a miniatura do item', () => {
    assert.match(html, /fotoCartao_\(items\.find\(x=>x\.codigo===e\.codigo\),'pk-foto'\)/);
  });

  test('FOTO-02: cartão mostra foto grande, local no topo, código e quantidade; textos longos quebram', () => {
    assert.match(html, /fotoCartao_\(it,'fotobox grande'\)/);
    assert.match(html, /it\.localizacao\|\|'Sem local'/);
    assert.match(html, /<span class="qtd">Qtd\. <b>/);
    assert.match(html, /\.sep-lido \.nome\{[^}]*overflow-wrap:anywhere/);
  });

  test('CART-01: uma linha de botões, "Ler outro" com código de barras, e o rodapé some com o cartão', () => {
    assert.match(html, /data-act="sepLer">'\+ICON_BARRAS\+'<span>Ler outro<\/span>/);
    assert.match(html, /c\.tipo==='naLista' \? ler\+acao : acao/);
    assert.match(html, /:has\(\.sep-lido\) #sep-rodape\{ display:none; \}/);
    assert.match(html, /sepFecharLido:\(\)=>sepFecharLido_\(\)/);
  });
});
