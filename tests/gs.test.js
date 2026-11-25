/* Testes das regras do backend (apps-script.gs), rodando no Node.
 *
 * Rodar com:  npm test        (ou: node --test)
 *
 * O .gs é carregado por tests/helpers/carregar-gs.js, que simula só os serviços do Google
 * que cada teste precisa. Os nomes dos testes começam pelo ID do requisito do spec
 * (ex.: BKP-02), para dar para ir do critério de aceite ao teste que o prova.
 */
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { carregarGs } = require('./helpers/carregar-gs.js');

describe('backup da planilha (.specs/features/backup-planilha)', () => {
  const gs = carregarGs();
  const dia = 24 * 3600 * 1000;
  const backups = n => Array.from({ length: n }, (_, i) =>
    ({ id: 'b' + i, nome: 'BACKUP Almox 2026-11-' + String(i + 1).padStart(2, '0'), criado: i * dia }));

  test('BKP-02: com 32 cópias, as 2 mais ANTIGAS vão para a lixeira', () => {
    assert.deepEqual([...gs.backupsParaApagar_(backups(32), 30)].sort(), ['b0', 'b1']);
  });

  test('BKP-02: com 30 ou menos, nada é apagado', () => {
    assert.deepEqual([...gs.backupsParaApagar_(backups(30), 30)], []);
    assert.deepEqual([...gs.backupsParaApagar_([], 30)], []);
  });

  test('BKP-02: a ordem de chegada não importa, vale a data de criação', () => {
    const lista = backups(31).reverse();
    assert.deepEqual([...gs.backupsParaApagar_(lista, 30)], ['b0']);
  });

  test('BKP-03: arquivo que não começa por "BACKUP " nunca é candidato', () => {
    const lista = backups(30).concat([
      { id: 'planilha-do-usuario', nome: 'Almoxarifado (cópia)', criado: -10 * dia },
      { id: 'quase', nome: 'backup minúsculo', criado: -9 * dia }
    ]);
    assert.deepEqual([...gs.backupsParaApagar_(lista, 30)], []);
  });
});

// ---------------------------------------------------------------------------
// Monitoramento (.specs/features/monitoramento) — com o Google simulado em memória
// ---------------------------------------------------------------------------
const { googleFalso, post, get } = require('./helpers/google-falso.js');

const AUTORIZADOS = [['E-mail'], ['conferente@udesc.br']];
function ambiente(extra = {}) {
  const g = googleFalso(Object.assign({
    abas: { Estoque: [['Código Interno', 'Descrição']], Autorizados: AUTORIZADOS },
    tokens: { 'tok-ok': { email: 'conferente@udesc.br' }, 'tok-fora': { email: 'intruso@gmail.com' } }
  }, extra));
  return { g, gs: carregarGs(g.servicos) };
}
const linhasErro = g => (g.ss.aba('Erros') ? g.ss.aba('Erros').dados.slice(1) : []);

describe('monitoramento — registro e aviso de erros', () => {
  test('MON-04: classificação — sessão expirada ignora, sem permissão registra, resto avisa', () => {
    const { gs } = ambiente();
    assert.equal(gs.classificarErro_('Error: unauthorized'), 'ignorar');
    assert.equal(gs.classificarErro_('Error: forbidden'), 'registrar');
    assert.equal(gs.classificarErro_('Exception: Lock timeout'), 'avisar');
  });

  test('MON-01: erro inesperado numa ação do doPost vira linha na aba Erros e e-mail', () => {
    const { g, gs } = ambiente();
    g.ss.aba('Estoque').getRange = () => { throw new Error('planilha corrompida'); };
    const r = post(gs, { action: 'pushItem', token: 'tok-ok', codigo: '1' });
    assert.equal(r.ok, false);
    const [linha] = linhasErro(g);
    assert.equal(linha[1], 'servidor');
    assert.equal(linha[2], 'pushItem');
    assert.match(linha[3], /planilha corrompida/);
    assert.equal(linha[5], 'conferente@udesc.br');
    assert.equal(g.emails.length, 1);
    assert.equal(g.emails[0].para, 'dono@udesc.br');
  });

  test('MON-04: sessão expirada não registra nada; fora da lista registra sem e-mail', () => {
    const { g, gs } = ambiente();
    post(gs, { action: 'pushItem', token: 'tok-desconhecido' });
    assert.equal(linhasErro(g).length, 0);
    post(gs, { action: 'pushItem', token: 'tok-fora' });
    assert.equal(linhasErro(g).length, 1);
    assert.equal(g.emails.length, 0);
  });

  test('MON-01: erro no doGet também é registrado', () => {
    const { g, gs } = ambiente();
    g.ss.aba('Estoque').getDataRange = () => { throw new Error('falha ao ler'); };
    assert.equal(get(gs, { token: 'tok-ok' }).ok, false);
    assert.match(linhasErro(g)[0][2], /^doGet/);
  });

  test('MON-02/03: 1 e-mail por hora por tipo; o seguinte conta as repetições', () => {
    const { g, gs } = ambiente();
    const erro = cod => gs.registrarErro_({ origem: 'servidor', acao: 'pushItem', mensagem: 'Código não encontrado: ' + cod, avisar: true });
    erro(1); erro(2); erro(3);                     // números diferentes = mesmo tipo
    assert.equal(linhasErro(g).length, 3, 'toda ocorrência é registrada');
    assert.equal(g.emails.length, 1, 'mas só um e-mail na hora');
    g.relogio.avancar(3601 * 1000);
    erro(4);
    assert.equal(g.emails.length, 2);
    assert.match(g.emails[1].corpo, /repetiu 2 vez/);
  });

  test('MON-02: tipos diferentes de erro avisam cada um', () => {
    const { g, gs } = ambiente();
    gs.registrarErro_({ origem: 'servidor', acao: 'pushItem', mensagem: 'A', avisar: true });
    gs.registrarErro_({ origem: 'servidor', acao: 'uploadImages', mensagem: 'A', avisar: true });
    assert.equal(g.emails.length, 2);
  });

  test('MON-02: ALERTA_EMAIL, se definida, recebe no lugar do dono', () => {
    const { g, gs } = ambiente({ propriedades: { ALERTA_EMAIL: 'alertas@udesc.br' } });
    gs.registrarErro_({ origem: 'servidor', acao: 'x', mensagem: 'y', avisar: true });
    assert.equal(g.emails[0].para, 'alertas@udesc.br');
  });

  test('MON-05/07: relato do app exige login e para nos 20 por hora', () => {
    const { g, gs } = ambiente();
    assert.equal(post(gs, { action: 'logErro', token: 'tok-desconhecido', mensagem: 'x' }).ok, false);
    assert.equal(linhasErro(g).length, 0, 'sem login, ninguém escreve no registro');
    for (let i = 0; i < 25; i++) post(gs, { action: 'logErro', token: 'tok-ok', tipo: 'js', mensagem: 'erro ' + i, versao: 'v43' });
    const doApp = linhasErro(g).filter(l => l[1] === 'app');
    assert.equal(doApp.length, 20);
    assert.equal(doApp[0][6], 'v43');
    assert.equal(g.trava.pegas, 0, 'logErro não pega a trava da planilha');
  });

  test('MON-10: passando de 5.000 linhas, as 1.000 mais antigas saem', () => {
    const { g, gs } = ambiente();
    gs.registrarErro_({ origem: 'servidor', acao: 'inicio', mensagem: 'primeira' });
    const aba = g.ss.aba('Erros');
    for (let i = 0; i < 4999; i++) aba.dados.push(['', 'servidor', 'antiga', 'm' + i]);
    gs.registrarErro_({ origem: 'servidor', acao: 'fim', mensagem: 'ultima' });
    assert.equal(aba.getLastRow() - 1, 4001);
    assert.equal(aba.celula(1, 1), 'Data/Hora', 'cabeçalho fica');
    assert.equal(aba.dados[aba.dados.length - 1][2], 'fim');
  });

  test('MON-11: chave de API na mensagem é mascarada no registro e no e-mail', () => {
    const { g, gs } = ambiente();
    gs.registrarErro_({ origem: 'servidor', acao: 'ia', mensagem: 'falhou https://x/y?key=SEGREDO123&a=1', avisar: true });
    assert.doesNotMatch(linhasErro(g)[0][3], /SEGREDO123/);
    assert.doesNotMatch(g.emails[0].corpo, /SEGREDO123/);
  });

  test('o registro nunca derruba a requisição, nem se a aba Erros não puder ser criada', () => {
    const { g, gs } = ambiente();
    g.ss.insertSheet = () => { throw new Error('sem permissão'); };
    assert.doesNotThrow(() => gs.registrarErro_({ origem: 'servidor', mensagem: 'x', avisar: true }));
  });
});

// ---------------------------------------------------------------------------
// Ambiente de teste (.specs/features/ambiente-teste)
// ---------------------------------------------------------------------------
describe('ambiente de teste — dados fictícios com dupla trava', () => {
  const CAB = ['Código Interno', 'Código de Barras', 'Descrição', 'Unidade de Distribuição', 'Localização',
    'Estoque Sistema', 'Conferido', 'Diferença', 'Estoque Mínimo', 'Data de Validade',
    'Dias para Aviso de Validade', 'Observações', 'Palavras-chave', 'Status do Inventário',
    'Conferido por', 'Situação', 'Imagens'];
  const REAL = ['14591011', '', 'RODO DE BORRACHA', '1.0 - UNIDADE', 'Depósito', 3];
  function montar({ nome, ambiente }) {
    const g = googleFalso({
      abas: { Estoque: [CAB, REAL], Consumo: [['ID'], ['c1']], Autorizados: AUTORIZADOS },
      propriedades: ambiente ? { AMBIENTE: ambiente } : {},
      tokens: { 'tok-ok': { email: 'conferente@udesc.br' } }
    });
    g.ss.getName = () => nome;
    return { g, gs: carregarGs(g.servicos) };
  }

  test('AMB-01: doGet diz "producao" sem a Propriedade e "teste" com AMBIENTE=teste', () => {
    assert.equal(get(montar({ nome: 'Almoxarifado' }).gs, { token: 'tok-ok' }).ambiente, 'producao');
    assert.equal(get(montar({ nome: 'X TESTE', ambiente: 'Teste ' }).gs, { token: 'tok-ok' }).ambiente, 'teste');
  });

  for (const caso of [
    { nome: 'Almoxarifado UDESC', ambiente: undefined, porque: 'planilha real (nem nome nem Propriedade)' },
    { nome: 'Almoxarifado TESTE', ambiente: undefined, porque: 'só o nome' },
    { nome: 'Almoxarifado UDESC', ambiente: 'teste', porque: 'só a Propriedade' }
  ]) {
    test('AMB-03: recusa e não altera nada — ' + caso.porque, () => {
      const { g, gs } = montar(caso);
      const r = gs.gerarDadosFicticios_();
      assert.equal(r.ok, false);
      assert.deepEqual(g.ss.aba('Estoque').dados[1], REAL);
      assert.equal(g.ss.aba('Consumo').getLastRow(), 2);
    });
  }

  test('AMB-04/05: na planilha de teste, troca Estoque e Consumo e preserva cabeçalho e Autorizados', () => {
    const { g, gs } = montar({ nome: 'Almoxarifado TESTE', ambiente: 'teste' });
    const r = gs.gerarDadosFicticios_();
    assert.equal(r.ok, true);
    const est = g.ss.aba('Estoque');
    assert.deepEqual(est.dados[0].slice(0, CAB.length), CAB);
    assert.equal(est.getLastRow() - 1, r.itens);
    assert.ok(est.dados.slice(1).every(l => /\(FICTÍCIO\)$/.test(l[2])), 'toda descrição marcada');
    assert.ok(!est.dados.some(l => l[0] === '14591011'), 'o item real saiu');
    assert.equal(g.ss.aba('Consumo').getLastRow(), 1, 'só o cabeçalho do Consumo');
    assert.deepEqual(g.ss.aba('Autorizados').dados, AUTORIZADOS);
    const conferido = est.dados.find(l => l[0] === '90000003');
    assert.equal(conferido[7], -2, 'Diferença = conferido − sistema');
    assert.equal(conferido[13], 'Sim');
  });
});
