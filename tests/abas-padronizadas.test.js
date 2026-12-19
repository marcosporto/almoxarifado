const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { carregarGs } = require('./helpers/carregar-gs.js');
const { googleFalso, post, get } = require('./helpers/google-falso.js');

function ambiente() {
  const g = googleFalso({
    abas: {
      Estoque: [['Código Interno', 'Descrição', 'Localização'], ['006092003', 'FITA', 'B - 001']],
      Autorizados: [['E-mail'], ['ana@udesc.br']],
      Erros: [['Data/Hora', 'Origem', 'Ação', 'Mensagem', 'Detalhe', 'Usuário', 'Versão']]
    },
    tokens: { ana: { email: 'ana@udesc.br' } }
  });
  const gs = carregarGs(g.servicos);
  const ana = corpo => post(gs, Object.assign({ token: 'ana' }, corpo));
  return { g, gs, ana };
}
const CRIA = { action: 'separacaoCriar', req: '10', itens: [{ codigo: '006092003', quantidade: 2 }] };
const nomes = g => g.ss.abas.map(a => a.getName()).sort();

describe('abas padronizadas', () => {
  test('ABAS-01: formata e anota os cabeçalhos sem mudar os dados', () => {
    const { g, gs, ana } = ambiente();
    ana(CRIA);
    const antes = JSON.stringify(g.ss.aba('Separação').dados);
    gs.padronizarAbas_();
    const aba = g.ss.aba('Itens das requisições');
    assert.equal(JSON.stringify(aba.dados), antes);
    assert.deepEqual(aba.bandas, ['GREEN']);
    assert.ok(aba.filtro);
    assert.equal(aba.congeladas, 1);
    assert.match(aba.notas[4], /não baixa o estoque/i);
  });

  test('ABAS-02: renomeia e pode ser repetido', () => {
    const { g, gs, ana } = ambiente();
    ana(CRIA);
    gs.padronizarAbas_();
    const depois = nomes(g);
    assert.deepEqual(depois, ['Erros do app', 'Estoque', 'Itens das requisições', 'Requisições', 'Usuários autorizados']);
    gs.padronizarAbas_();
    assert.deepEqual(nomes(g), depois);
    assert.deepEqual(g.ss.aba('Erros do app').bandas, ['GREEN']);
  });

  test('ABAS-03: depois de renomear, o login e a separação usam as mesmas abas', () => {
    const { g, gs, ana } = ambiente();
    ana(CRIA);
    gs.padronizarAbas_();
    assert.equal(ana({ action: 'separacaoAssumir', req: '10' }).ok, true);
    assert.equal(ana(Object.assign({}, CRIA, { req: '11' })).ok, true);
    assert.equal(get(gs, { token: 'ana', action: 'separacoes' }).requisicoes.length, 2);
    assert.equal(g.ss.aba('Itens das requisições').getLastRow(), 3);
    assert.equal(g.ss.aba('Separação'), null);
  });
});
