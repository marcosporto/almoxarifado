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
