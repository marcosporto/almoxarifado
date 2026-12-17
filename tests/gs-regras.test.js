/* Testes das regras de negócio do BACKEND (apps-script.gs), de ponta a ponta pelo doPost,
 * com a planilha, o Drive, o cache e o login do Google simulados em memória.
 *
 * Rodar com:  npm test        (ou: node --test)
 *
 * Cada bloco é uma regra que, se quebrar, dá dado errado na planilha real: a Diferença da
 * conferência, a saída de consumo sem duplicar, a mesclagem da importação, quem pode entrar.
 */
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { carregarGs } = require('./helpers/carregar-gs.js');
const { googleFalso, post } = require('./helpers/google-falso.js');

const CAB = ['Código Interno', 'Código de Barras', 'Descrição', 'Unidade de Distribuição', 'Localização',
  'Estoque Sistema', 'Conferido', 'Diferença', 'Estoque Mínimo', 'Data de Validade',
  'Dias para Aviso de Validade', 'Observações', 'Palavras-chave', 'Status do Inventário',
  'Conferido por', 'Situação', 'Imagens'];
const C = Object.fromEntries(CAB.map((n, i) => [n, i + 1]));   // nome da coluna -> nº (base 1)

// Uma linha da aba Estoque a partir de { 'Nome da coluna': valor }
const linha = campos => CAB.map(n => (n in campos ? campos[n] : ''));

function ambiente({ estoque = [], consumo, extra = {} } = {}) {
  const abas = {
    Estoque: [CAB].concat(estoque.map(linha)),
    Autorizados: [['E-mail'], ['Conferente@UDESC.br']]
  };
  if (consumo) abas.Consumo = consumo;
  const g = googleFalso(Object.assign({
    abas,
    tokens: { 'tok-ok': { email: 'conferente@udesc.br' }, 'tok-fora': { email: 'intruso@gmail.com' } }
  }, extra));
  const gs = carregarGs(g.servicos);
  const est = () => g.ss.aba('Estoque');
  const cel = (lin, nome) => est().celula(lin, C[nome]);
  return { g, gs, est, cel, enviar: corpo => post(gs, Object.assign({ token: 'tok-ok' }, corpo)) };
}

const RODO = { 'Código Interno': '14591011', 'Descrição': 'RODO DE BORRACHA', 'Estoque Sistema': 10,
  'Localização': 'Depósito', 'Observações': 'cabo solto', 'Status do Inventário': 'Não' };

describe('pushItem — conferência de estoque', () => {
  test('confirmar grava a contagem, Diferença = conferido − sistema, status e autoria', () => {
    const { enviar, cel } = ambiente({ estoque: [RODO] });
    const r = enviar({ action: 'pushItem', codigo: '14591011', estoqueFisico: 7, inventariado: true });
    assert.equal(r.ok, true);
    assert.equal(cel(2, 'Conferido'), 7);
    assert.equal(cel(2, 'Diferença'), -3);
    assert.equal(cel(2, 'Status do Inventário'), 'Sim');
    assert.equal(cel(2, 'Conferido por'), 'conferente@udesc.br');
  });

  test('sobra também é Diferença: contar 12 de 10 dá +2', () => {
    const { enviar, cel } = ambiente({ estoque: [RODO] });
    enviar({ action: 'pushItem', codigo: '14591011', estoqueFisico: 12, inventariado: true });
    assert.equal(cel(2, 'Diferença'), 2);
  });

  test('"Salvar campos" (sem inventariado) não mexe em status, Diferença nem autoria', () => {
    const { enviar, cel } = ambiente({ estoque: [Object.assign({}, RODO,
      { 'Conferido': 9, 'Diferença': -1, 'Status do Inventário': 'Sim', 'Conferido por': 'outra@udesc.br' })] });
    enviar({ action: 'pushItem', codigo: '14591011', observacoes: 'trocar cabo' });
    assert.equal(cel(2, 'Observações'), 'trocar cabo');
    assert.equal(cel(2, 'Status do Inventário'), 'Sim');
    assert.equal(cel(2, 'Diferença'), -1);
    assert.equal(cel(2, 'Conferido por'), 'outra@udesc.br');
  });

  test('atualização parcial: campo que não veio fica como estava', () => {
    const { enviar, cel } = ambiente({ estoque: [RODO] });
    enviar({ action: 'pushItem', codigo: '14591011', localizacao: 'Armário 2' });
    assert.equal(cel(2, 'Localização'), 'Armário 2');
    assert.equal(cel(2, 'Observações'), 'cabo solto');
    assert.equal(cel(2, 'Conferido'), '');
  });

  test('validade vem como aaaa-mm-dd e vira data de verdade na planilha', () => {
    const { enviar, cel } = ambiente({ estoque: [RODO] });
    enviar({ action: 'pushItem', codigo: '14591011', validade: '2027-03-31' });
    const v = cel(2, 'Data de Validade');
    assert.ok(v instanceof Date || Object.prototype.toString.call(v) === '[object Date]');
    assert.equal(v.getFullYear(), 2027);
    assert.equal(v.getMonth(), 2);
    assert.equal(v.getDate(), 31);
  });

  test('código que não existe responde erro e não grava nada', () => {
    const { enviar, est } = ambiente({ estoque: [RODO] });
    const antes = JSON.stringify(est().dados);
    const r = enviar({ action: 'pushItem', codigo: '999', estoqueFisico: 1, inventariado: true });
    assert.equal(r.ok, false);
    assert.match(r.error, /Código não encontrado/);
    assert.equal(JSON.stringify(est().dados), antes);
  });

  test('a trava da planilha é sempre solta, inclusive quando a ação dá erro', () => {
    const { g, enviar } = ambiente({ estoque: [RODO] });
    enviar({ action: 'pushItem', codigo: '14591011', estoqueFisico: 1, inventariado: true });
    enviar({ action: 'pushItem', codigo: '999' });
    assert.equal(g.trava.pegas, 2);
    assert.equal(g.trava.soltas, 2);
  });
});

describe('consumo — saídas de material', () => {
  const entrada = (id, qtd) => ({ id, dataHora: '2026-11-25T10:00:00', codigo: '14591011', descricao: 'RODO', quantidade: qtd, solicitante: 'Setor A' });
  const linhasConsumo = g => g.ss.aba('Consumo').dados.slice(1);

  test('grava cada saída com quem registrou', () => {
    const { g, enviar } = ambiente({ estoque: [RODO] });
    assert.equal(enviar({ action: 'addConsumo', entries: [entrada('c1', 2), entrada('c2', 1)] }).count, 2);
    const linhas = linhasConsumo(g);
    assert.deepEqual(linhas.map(l => [l[0], l[2], l[4], l[7]]),
      [['c1', '14591011', 2, 'conferente@udesc.br'], ['c2', '14591011', 1, 'conferente@udesc.br']]);
  });

  test('reenvio da mesma saída (resposta perdida na rede) NÃO duplica', () => {
    const { g, enviar } = ambiente({ estoque: [RODO] });
    enviar({ action: 'addConsumo', entries: [entrada('c1', 2)] });
    const r = enviar({ action: 'addConsumo', entries: [entrada('c1', 2)] });
    assert.equal(r.ok, true, 'o app precisa receber ok para tirar a saída da fila');
    assert.equal(linhasConsumo(g).length, 1);
  });

  test('id repetido dentro do mesmo envio grava uma vez só', () => {
    const { g, enviar } = ambiente({ estoque: [RODO] });
    enviar({ action: 'addConsumo', entries: [entrada('c1', 2), entrada('c1', 2), entrada('c2', 1)] });
    assert.deepEqual(linhasConsumo(g).map(l => l[0]), ['c1', 'c2']);
  });

  test('remover pelo id apaga a saída certa; id que não existe é ok (idempotente)', () => {
    const { g, enviar } = ambiente({ estoque: [RODO] });
    enviar({ action: 'addConsumo', entries: [entrada('c1', 2), entrada('c2', 1), entrada('c3', 5)] });
    assert.equal(enviar({ action: 'deleteConsumo', id: 'c2' }).ok, true);
    assert.deepEqual(linhasConsumo(g).map(l => l[0]), ['c1', 'c3']);
    assert.equal(enviar({ action: 'deleteConsumo', id: 'c2' }).ok, true);
    assert.equal(linhasConsumo(g).length, 2);
  });

  test('envio sem nenhuma saída é recusado', () => {
    const { enviar } = ambiente({ estoque: [RODO] });
    assert.equal(enviar({ action: 'addConsumo', entries: [] }).ok, false);
  });
});

describe('Atualizar estoque — mesclar a cópia do sistema sem perder o enriquecimento', () => {
  function mesclar(estoque, importar) {
    const amb = ambiente({ estoque });
    amb.g.ss.insertSheet('Importar').dados = importar.map(l => l.slice());
    amb.r = amb.gs.atualizarEstoque_();
    return amb;
  }
  const IMP_CAB = ['Código', 'Descrição', 'Unidade de Distribuição', 'Quantidade'];
  const enriquecido = Object.assign({}, RODO, { 'Código de Barras': '7890000000079', 'Conferido': 8,
    'Diferença': -2, 'Status do Inventário': 'Sim', 'Imagens': 'https://drive.google.com/file/d/F1/view' });

  test('atualiza descrição, unidade e sistema; preserva foto, código de barras, localização e conferência', () => {
    const { cel, r } = mesclar([enriquecido], [IMP_CAB, ['14591011', 'RODO BORRACHA 40CM', '1.0 - UNIDADE', '15']]);
    assert.equal(r.ok, true);
    assert.equal(r.atualizados, 1);
    assert.equal(cel(2, 'Descrição'), 'RODO BORRACHA 40CM');
    assert.equal(cel(2, 'Estoque Sistema'), 15);
    assert.equal(cel(2, 'Código de Barras'), '7890000000079');
    assert.equal(cel(2, 'Localização'), 'Depósito');
    assert.equal(cel(2, 'Imagens'), 'https://drive.google.com/file/d/F1/view');
    assert.equal(cel(2, 'Status do Inventário'), 'Sim');
    assert.equal(cel(2, 'Diferença'), 8 - 15, 'Diferença recalculada com o sistema novo');
  });

  test('casa por código ignorando zeros à esquerda (018937001 = 18937001)', () => {
    const { r, cel, est } = mesclar([{ 'Código Interno': '018937001', 'Descrição': 'GRAMPO', 'Estoque Sistema': 1 }],
      [IMP_CAB, ['18937001', 'GRAMPO 26/6', '1.0 - CAIXA', '4']]);
    assert.equal(r.atualizados, 1);
    assert.equal(r.novos, 0);
    assert.equal(est().getLastRow(), 2, 'não criou linha duplicada');
    assert.equal(cel(2, 'Estoque Sistema'), 4);
  });

  test('item novo entra como não conferido', () => {
    const { r, cel } = mesclar([RODO], [IMP_CAB, ['14591011', 'RODO', 'UN', '10'], ['55115002', 'BORRIFADOR', 'UN', '3']]);
    assert.equal(r.novos, 1);
    assert.equal(cel(3, 'Código Interno'), '55115002');
    assert.equal(cel(3, 'Estoque Sistema'), 3);
    assert.equal(cel(3, 'Status do Inventário'), 'Não');
  });

  test('item que sumiu do sistema NÃO é apagado: vira sistema 0 e "Sem estoque"', () => {
    const { r, cel, est } = mesclar([RODO, { 'Código Interno': '55115002', 'Descrição': 'BORRIFADOR', 'Estoque Sistema': 3 }],
      [IMP_CAB, ['14591011', 'RODO', 'UN', '10']]);
    assert.equal(r.semEstoque, 1);
    assert.equal(est().getLastRow(), 3);
    assert.equal(cel(3, 'Estoque Sistema'), 0);
    assert.equal(cel(3, 'Situação'), 'Sem estoque');
  });

  test('item que volta ao sistema perde o "Sem estoque"', () => {
    const { cel } = mesclar([Object.assign({}, RODO, { 'Estoque Sistema': 0, 'Situação': 'Sem estoque' })],
      [IMP_CAB, ['14591011', 'RODO', 'UN', '6']]);
    assert.equal(cel(2, 'Situação'), '');
    assert.equal(cel(2, 'Estoque Sistema'), 6);
  });

  test('quantidade no formato brasileiro (1.234,5) é lida certo', () => {
    const { cel } = mesclar([RODO], [IMP_CAB, ['14591011', 'RODO', 'UN', '1.234,5']]);
    assert.equal(cel(2, 'Estoque Sistema'), 1234.5);
  });

  test('aba Importar sem o cabeçalho certo é recusada sem mexer no Estoque', () => {
    const { r, est } = mesclar([RODO], [['A', 'B'], ['14591011', '3']]);
    assert.equal(r.ok, false);
    assert.equal(est().celula(2, C['Estoque Sistema']), 10);
  });
});

describe('fotos — enviar e excluir', () => {
  const FOTO = { data: Buffer.from('jpeg-falso').toString('base64'), mime: 'image/jpeg' };

  test('foto de item existente vai para o Drive e o link entra na célula Imagens', () => {
    const { g, enviar, cel } = ambiente({ estoque: [RODO] });
    const r = enviar({ action: 'uploadImages', codigo: '14591011', images: [FOTO], opKey: 'k1' });
    assert.equal(r.ok, true);
    assert.equal(r.urls.length, 1);
    assert.equal(cel(2, 'Imagens'), r.urls[0]);
    assert.equal(Object.keys(g.drive.arquivos).length, 1);
  });

  test('reenvio com a mesma etiqueta (opKey) não cria arquivo nem link duplicado', () => {
    const { g, enviar, cel } = ambiente({ estoque: [RODO] });
    const a = enviar({ action: 'uploadImages', codigo: '14591011', images: [FOTO], opKey: 'k1' });
    const b = enviar({ action: 'uploadImages', codigo: '14591011', images: [FOTO], opKey: 'k1' });
    assert.deepEqual(b.urls, a.urls);
    assert.equal(Object.keys(g.drive.arquivos).length, 1);
    assert.equal(cel(2, 'Imagens'), a.urls[0]);
  });

  test('a IA trata a foto SEM o lock: outro aparelho grava no meio do envio', () => {
    const { g, gs, enviar, cel } = ambiente({ estoque: [RODO] });
    let durante;
    gs.tratarImagemIA_ = () => {
      durante = {
        presos: g.trava.pegas - g.trava.soltas,
        outro: enviar({ action: 'pushItem', codigo: '14591011', estoqueFisico: 7 }),
        reenvio: enviar({ action: 'uploadImages', codigo: '14591011', images: [FOTO], opKey: 'k1' })
      };
      return null;
    };
    const r = enviar({ action: 'uploadImages', codigo: '14591011', images: [FOTO], opKey: 'k1' });
    assert.equal(durante.presos, 0);
    assert.equal(durante.outro.ok, true);
    assert.equal(durante.reenvio.ok, false);   // o mesmo envio não é salvo duas vezes
    assert.equal(r.ok, true);
    assert.equal(cel(2, 'Conferido'), 7);
    assert.equal(cel(2, 'Imagens'), r.urls[0]);
    assert.equal(Object.keys(g.drive.arquivos).length, 1);
  });

  test('item que sai da planilha durante o tratamento: o arquivo vai para a lixeira', () => {
    const { g, gs, est, enviar } = ambiente({ estoque: [RODO] });
    gs.tratarImagemIA_ = () => { est().deleteRow(2); return null; };
    const r = enviar({ action: 'uploadImages', codigo: '14591011', images: [FOTO], opKey: 'k3' });
    assert.equal(r.ok, false);
    assert.deepEqual(Object.values(g.drive.arquivos).map(x => x.lixeira), [true]);
  });

  test('código inexistente é recusado ANTES de criar arquivo no Drive', () => {
    const { g, enviar } = ambiente({ estoque: [RODO] });
    const r = enviar({ action: 'uploadImages', codigo: '999', images: [FOTO], opKey: 'k2' });
    assert.equal(r.ok, false);
    assert.equal(Object.keys(g.drive.arquivos).length, 0);
  });

  test('excluir foto do item: tira o link e manda o arquivo para a lixeira', () => {
    const { g, enviar, cel } = ambiente({ estoque: [Object.assign({}, RODO,
      { 'Imagens': 'https://drive.google.com/file/d/F1/view, https://drive.google.com/file/d/F2/view' })] });
    g.arquivo('F1', 'a.jpg'); g.arquivo('F2', 'b.jpg');
    enviar({ action: 'deleteImage', codigo: '14591011', url: 'https://drive.google.com/file/d/F1/view' });
    assert.equal(cel(2, 'Imagens'), 'https://drive.google.com/file/d/F2/view');
    assert.equal(g.drive.arquivos.F1.lixeira, true);
    assert.equal(g.drive.arquivos.F2.lixeira, false);
  });

  test('id de arquivo que NÃO é foto do item nunca vai para a lixeira (ex.: a própria planilha)', () => {
    const { g, enviar } = ambiente({ estoque: [RODO] });
    g.arquivo('PLANILHA', 'Almoxarifado');
    enviar({ action: 'deleteImage', codigo: '14591011', url: 'https://docs.google.com/spreadsheets/d/PLANILHA/edit' });
    enviar({ action: 'deleteImage', codigo: '999', url: 'https://drive.google.com/file/d/PLANILHA/view' });
    assert.equal(g.drive.arquivos.PLANILHA.lixeira, false);
  });
});

describe('acesso — quem pode usar o app', () => {
  test('e-mail da lista entra, sem diferença de maiúsculas', () => {
    const { enviar } = ambiente({ estoque: [RODO] });
    assert.equal(enviar({ action: 'pushItem', codigo: '14591011', observacoes: 'x' }).ok, true);
  });

  test('crachá válido mas e-mail fora da lista: forbidden', () => {
    const { gs } = ambiente({ estoque: [RODO] });
    assert.match(post(gs, { action: 'pushItem', token: 'tok-fora', codigo: '14591011' }).error, /forbidden/);
  });

  for (const [porque, info] of [
    ['emitido para outro app (aud)', { aud: 'outro-app.apps.googleusercontent.com' }],
    ['emissor que não é o Google (iss)', { iss: 'https://falso.example.com' }],
    ['e-mail não confirmado', { email_verified: 'false' }],
    ['crachá vencido', { exp: '1000' }]
  ]) {
    test('recusa crachá ' + porque + ' com unauthorized, sem gravar', () => {
      const { gs, cel } = ambiente({ estoque: [RODO], extra: { tokens: {
        'tok-ruim': Object.assign({ email: 'conferente@udesc.br' }, info) } } });
      const r = post(gs, { action: 'pushItem', token: 'tok-ruim', codigo: '14591011', observacoes: 'invasão' });
      assert.match(r.error, /unauthorized/);
      assert.equal(cel(2, 'Observações'), 'cabo solto');
    });
  }

  test('sem token: unauthorized', () => {
    const { gs } = ambiente({ estoque: [RODO] });
    assert.match(post(gs, { action: 'pushItem', codigo: '14591011' }).error, /unauthorized/);
  });
});

describe('primeiroObjetoJson_ — resposta da IA', () => {
  const { gs } = ambiente();
  test('dois objetos colados (o defeito real): devolve só o primeiro', () => {
    assert.equal(gs.primeiroObjetoJson_('{"a":1}{"b":2}'), '{"a":1}');
  });
  test('chave dentro de texto não confunde a contagem', () => {
    assert.equal(gs.primeiroObjetoJson_('lixo {"t":"a } b { c","n":{"x":1}} fim'), '{"t":"a } b { c","n":{"x":1}}');
  });
  test('aspas escapadas dentro do texto', () => {
    assert.equal(gs.primeiroObjetoJson_('{"t":"diz \\"oi\\" }"}'), '{"t":"diz \\"oi\\" }"}');
  });
  test('resposta truncada ou sem objeto devolve null', () => {
    assert.equal(gs.primeiroObjetoJson_('{"a":1'), null);
    assert.equal(gs.primeiroObjetoJson_('nada aqui'), null);
  });
});

describe('busca por foto — critérios de aceite do backend (.specs/features/busca-por-foto)', () => {
  const FOTO = { data: Buffer.from('foto-de-busca').toString('base64'), mime: 'image/jpeg' };

  test('BFOTO-03: sem crachá válido a busca é recusada', () => {
    const { gs } = ambiente({ estoque: [RODO] });
    assert.match(post(gs, { action: 'buscarPorFoto', image: FOTO }).error, /unauthorized/);
  });

  test('BFOTO-05: a foto da busca não vai para o Drive, nem para o Estoque, nem pega a trava', () => {
    const { g, enviar, est } = ambiente({ estoque: [RODO] });
    const antes = JSON.stringify(est().dados);
    enviar({ action: 'buscarPorFoto', image: FOTO });
    assert.equal(Object.keys(g.drive.arquivos).length, 0);
    assert.equal(JSON.stringify(est().dados), antes);
    assert.equal(g.trava.pegas, 0);
    const erros = g.ss.aba('Erros') ? JSON.stringify(g.ss.aba('Erros').dados) : '';
    assert.ok(!erros.includes(FOTO.data), 'nem o registro de erro guarda a foto');
  });

  test('BFOTO-19: na falha, a resposta traz o motivo em _debugIA (aqui: sem chave)', () => {
    const { enviar } = ambiente({ estoque: [RODO] });
    const r = enviar({ action: 'buscarPorFoto', image: FOTO });
    assert.equal(r.ok, false);
    assert.match(r._debugIA, /GEMINI_API_KEY/);
  });
});

describe('texto continua texto na planilha (zeros à esquerda e fórmulas)', () => {
  test('código de barras com zero à esquerda é gravado intacto', () => {
    const { enviar, cel } = ambiente({ estoque: [RODO] });
    enviar({ action: 'pushItem', codigo: '14591011', codigoBarras: '0012345678905' });
    assert.equal(cel(2, 'Código de Barras'), '0012345678905');
  });

  test('código de barras longo (mais de 15 dígitos) não perde precisão', () => {
    const { enviar, cel } = ambiente({ estoque: [RODO] });
    enviar({ action: 'pushItem', codigo: '14591011', codigoBarras: '12345678901234567890' });
    assert.equal(cel(2, 'Código de Barras'), '12345678901234567890');
  });

  test('observação ou localização começando com "=" fica como texto, não vira fórmula', () => {
    const { enviar, cel } = ambiente({ estoque: [RODO] });
    enviar({ action: 'pushItem', codigo: '14591011', observacoes: '=IMPORTRANGE("x";"A1")', localizacao: '=1+1' });
    assert.equal(cel(2, 'Observações'), '=IMPORTRANGE("x";"A1")');
    assert.equal(cel(2, 'Localização'), '=1+1');
  });

  test('localização só com números continua texto ("102")', () => {
    const { enviar, cel } = ambiente({ estoque: [RODO] });
    enviar({ action: 'pushItem', codigo: '14591011', localizacao: '102' });
    assert.equal(cel(2, 'Localização'), '102');
  });

  test('mesclagem: item novo com zero à esquerda mantém o código', () => {
    const amb = ambiente({ estoque: [RODO] });
    amb.g.ss.insertSheet('Importar').dados = [['Código', 'Descrição', 'Unidade de Distribuição', 'Quantidade'],
      ['14591011', 'RODO', 'UN', '10'], ['018900006', 'GRAMPO', 'CX', '5']];
    amb.gs.atualizarEstoque_();
    assert.equal(amb.cel(3, 'Código Interno'), '018900006');
  });
});

describe('getSheet_ — achar a aba Estoque', () => {
  test('sem aba "Estoque", NUNCA renomeia Autorizados, Importar, Erros ou Consumo: cria uma nova', () => {
    const { googleFalso: gf } = require('./helpers/google-falso.js');
    const g = gf({ abas: { Autorizados: [['E-mail'], ['a@udesc.br']], Importar: [['Código']], Erros: [['Data/Hora']], Consumo: [['ID']] } });
    const gs = carregarGs(g.servicos);
    gs.getSheet_();
    assert.deepEqual(g.ss.abas.map(a => a.getName()), ['Autorizados', 'Importar', 'Erros', 'Consumo', 'Estoque']);
  });

  test('planilha antiga com a aba de dados com outro nome: essa é renomeada para Estoque', () => {
    const { googleFalso: gf } = require('./helpers/google-falso.js');
    const g = gf({ abas: { Autorizados: [['E-mail']], 'Página1': [['Código Interno'], ['1']] } });
    carregarGs(g.servicos).getSheet_();
    assert.deepEqual(g.ss.abas.map(a => a.getName()), ['Autorizados', 'Estoque']);
  });
});

describe('resumo para requisição — marcar saídas como enviadas (.specs/features/resumo-requisicao)', () => {
  const saida = (id, qtd) => ({ id, dataHora: '2026-11-24T10:00:00', codigo: '14591011', descricao: 'RODO', quantidade: qtd, solicitante: 'José (manutenção)' });
  const COL = 9;
  function comSaidas() {
    const amb = ambiente({ estoque: [RODO] });
    amb.enviar({ action: 'addConsumo', entries: [saida('c1', 2), saida('c2', 1), saida('c3', 4)] });
    amb.consumo = () => amb.g.ss.aba('Consumo');
    return amb;
  }

  test('REQ-13: a aba Consumo ganha a coluna "Enviado para requisição" e as saídas novas a deixam vazia', () => {
    const { consumo } = comSaidas();
    assert.equal(consumo().celula(1, COL), 'Enviado para requisição');
    assert.equal(consumo().celula(2, COL), '');
  });

  test('REQ-13: aba antiga com 8 colunas recebe o cabeçalho novo sem mexer nas linhas', () => {
    const antigas = [['ID', 'Data da Saída', 'Código Interno', 'Descrição', 'Quantidade', 'Solicitante', 'Observações', 'Registrado por'],
      ['velha', '2026-01-01', '1', 'X', 3, 'Ana', '', 'a@udesc.br']];
    const amb = ambiente({ estoque: [RODO], consumo: antigas });
    amb.enviar({ action: 'marcarEnviado', ids: ['nada'] });
    const aba = amb.g.ss.aba('Consumo');
    assert.equal(aba.celula(1, COL), 'Enviado para requisição');
    assert.deepEqual(aba.dados[1].slice(0, 8), antigas[1]);
  });

  test('REQ-07: marcar grava a data só nas saídas pedidas', () => {
    const { enviar, consumo } = comSaidas();
    const r = enviar({ action: 'marcarEnviado', ids: ['c1', 'c3'] });
    assert.equal(r.ok, true);
    assert.equal(r.alterados, 2);
    assert.ok(consumo().celula(2, COL) instanceof Date || Object.prototype.toString.call(consumo().celula(2, COL)) === '[object Date]');
    assert.equal(consumo().celula(3, COL), '');
    assert.notEqual(consumo().celula(4, COL), '');
  });

  test('REQ-08: marcar de novo mantém a data do primeiro envio', () => {
    const { enviar, consumo } = comSaidas();
    enviar({ action: 'marcarEnviado', ids: ['c1'] });
    const primeira = consumo().celula(2, COL);
    const r = enviar({ action: 'marcarEnviado', ids: ['c1'] });
    assert.equal(r.alterados, 0);
    assert.equal(consumo().celula(2, COL), primeira);
  });

  test('REQ-09: desmarcar limpa a data', () => {
    const { enviar, consumo } = comSaidas();
    enviar({ action: 'marcarEnviado', ids: ['c1'] });
    assert.equal(enviar({ action: 'marcarEnviado', ids: ['c1'], desmarcar: true }).alterados, 1);
    assert.equal(consumo().celula(2, COL), '');
  });

  test('REQ-07: o app recebe a data de envio de volta ao ler o consumo', () => {
    const { gs, enviar } = comSaidas();
    enviar({ action: 'marcarEnviado', ids: ['c2'] });
    const r = require('./helpers/google-falso.js').get(gs, { token: 'tok-ok', action: 'consumo' });
    const porId = Object.fromEntries(r.rows.map(x => [x.id, x.enviadoEm]));
    assert.equal(porId.c1, '');
    assert.notEqual(porId.c2, '');
  });

  test('REQ-10: a resposta do consumo diz que o backend sabe marcar', () => {
    const { gs } = comSaidas();
    const r = require('./helpers/google-falso.js').get(gs, { token: 'tok-ok', action: 'consumo' });
    assert.deepEqual([...r.recursos], ['marcarEnviado']);
  });

  test('marcar exige login, roda sob a trava e recusa lista vazia', () => {
    const { g, gs, enviar } = comSaidas();
    assert.match(post(gs, { action: 'marcarEnviado', ids: ['c1'] }).error, /unauthorized/);
    assert.equal(enviar({ action: 'marcarEnviado', ids: [] }).ok, false);
    const antes = g.trava.pegas;
    enviar({ action: 'marcarEnviado', ids: ['c1'] });
    assert.equal(g.trava.pegas, antes + 1);
  });
});
