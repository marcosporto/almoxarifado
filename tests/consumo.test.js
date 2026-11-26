/* Testes do resumo de saídas para requisição (js/consumo.js).
 *
 * Rodar com:  npm test        (ou: node --test)
 *
 * O caso real: o responsável pela manutenção retira itens durante a semana; no fim, ele
 * recebe a soma por código para abrir a requisição no sistema e dar baixa no estoque.
 */
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');

require('../js/utils.js');   // norm, natCmp como globais, como a tag <script> faz no navegador
const { chaveSolicitante, solicitantes, resumirSaidas, textoResumo } = require('../js/consumo.js');

const s = (id, codigo, qtd, solicitante, dataHora, extra = {}) =>
  Object.assign({ id, codigo, descricao: 'ITEM ' + codigo, quantidade: qtd, solicitante, dataHora, enviadoEm: '' }, extra);

const SEMANA = [
  s('a', '14320023', 2, 'José (manutenção)', '2026-11-23T09:00:00'),
  s('b', '14346046', 1, 'jose (manutencao)', '2026-11-24T14:30:00'),
  s('c', '14320023', 3, 'José  (Manutenção) ', '2026-11-25T08:15:00'),
  s('d', '11983032', 5, 'Chefe da limpeza', '2026-11-25T10:00:00'),
  s('e', '14320023', 9, 'José (manutenção)', '2026-11-16T10:00:00', { enviadoEm: '2026-11-20T17:00:00' })
];

describe('chaveSolicitante / solicitantes — a mesma pessoa, qualquer grafia', () => {
  test('REQ-04: maiúsculas, acentos e espaços não separam a pessoa', () => {
    assert.equal(chaveSolicitante('José  (Manutenção) '), chaveSolicitante('jose (manutencao)'));
  });
  test('REQ-11: sugestões com uma entrada por pessoa, na grafia mais usada, quem mais retira primeiro', () => {
    const r = solicitantes(SEMANA);
    assert.deepEqual(r.map(p => [p.nome, p.total]), [['José (manutenção)', 4], ['Chefe da limpeza', 1]]);
  });
  test('ignora saídas sem solicitante', () => {
    assert.deepEqual(solicitantes([s('x', '1', 1, '', '2026-11-25T10:00:00')]), []);
  });
});

describe('resumirSaidas — soma por código para a requisição', () => {
  test('REQ-01/04: só as saídas da pessoa escolhida, somadas por código', () => {
    const r = resumirSaidas(SEMANA, { solicitante: 'JOSE (MANUTENCAO)' });
    assert.deepEqual(r.linhas.map(l => [l.codigo, l.qtd]), [['14320023', 5], ['14346046', 1]]);
    assert.deepEqual([...r.ids].sort(), ['a', 'b', 'c']);
  });

  test('REQ-02: o padrão ignora o que já foi enviado (a saída "e" da semana passada)', () => {
    const r = resumirSaidas(SEMANA, { solicitante: 'José (manutenção)' });
    assert.ok(!r.ids.includes('e'));
    assert.equal(r.saidas, 3);
  });

  test('REQ-03: por período inclui as enviadas e respeita De/Até (dia inteiro)', () => {
    const ini = new Date('2026-11-16T00:00:00').getTime(), fim = new Date('2026-11-23T23:59:59').getTime();
    const r = resumirSaidas(SEMANA, { solicitante: 'José (manutenção)', modo: 'periodo', ini, fim });
    assert.deepEqual([...r.ids].sort(), ['a', 'e']);
    assert.deepEqual(r.linhas.map(l => [l.codigo, l.qtd]), [['14320023', 11]]);
  });

  test('sem solicitante escolhido: todas as pessoas', () => {
    assert.equal(resumirSaidas(SEMANA, {}).saidas, 4);
  });

  test('guarda a primeira e a última data, para o período do texto', () => {
    const r = resumirSaidas(SEMANA, { solicitante: 'José (manutenção)' });
    assert.equal(new Date(r.primeira).getDate(), 23);
    assert.equal(new Date(r.ultima).getDate(), 25);
  });

  test('nada pendente: resumo vazio, sem erro', () => {
    const r = resumirSaidas([SEMANA[4]], { solicitante: 'José (manutenção)' });
    assert.deepEqual(r.linhas, []);
    assert.equal(r.primeira, null);
  });

  test('quantidade vinda como texto soma como número; código sempre como texto', () => {
    const r = resumirSaidas([s('x', 18937001, '2', 'A', '2026-11-25T10:00:00'), s('y', '18937001', 3, 'A', '2026-11-25T11:00:00')], {});
    assert.deepEqual(r.linhas.map(l => [l.codigo, l.qtd]), [['18937001', 5]]);
  });
});

describe('textoResumo — mensagem do WhatsApp', () => {
  test('REQ-05: título, pessoa, período e uma linha por item (código — qtd — descrição)', () => {
    const r = resumirSaidas(SEMANA, { solicitante: 'José (manutenção)' });
    const t = textoResumo(r, 'José (manutenção)');
    assert.match(t, /para requisição/);
    assert.match(t, /Solicitante: José \(manutenção\)/);
    assert.match(t, /Período: 23\/11\/2026 a 25\/11\/2026/);
    assert.match(t, /^14320023 — 5 — ITEM 14320023$/m);
    assert.match(t, /^14346046 — 1 — ITEM 14346046$/m);
    assert.match(t, /2 item\(ns\) · 3 retirada\(s\)/);
  });
  test('um dia só mostra uma data; sem linhas em branco duplicadas', () => {
    const r = resumirSaidas([SEMANA[3]], {});
    const t = textoResumo(r, '');
    assert.match(t, /Período: 25\/11\/2026\n/);
    assert.doesNotMatch(t, /\n\n\n/);
  });
});
