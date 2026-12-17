const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { carregarGs } = require('./helpers/carregar-gs.js');
const { googleFalso, post, get } = require('./helpers/google-falso.js');
const { textoHistorico } = require('../js/utils.js');

function ambiente() {
  const g = googleFalso({
    abas: { Estoque: [['Código Interno', 'Descrição', 'Localização', 'Conferido', 'Imagens'], ['006092003', 'FITA', 'B - 001', '', '']],
      Autorizados: [['E-mail'], ['a@udesc.br']] },
    tokens: { 'tok-ok': { email: 'a@udesc.br' } }
  });
  const gs = carregarGs(g.servicos);
  const enviar = corpo => post(gs, Object.assign({ token: 'tok-ok' }, corpo));
  const ver = () => get(gs, { token: 'tok-ok', action: 'historico', codigo: '006092003' }).historico;
  return { g, gs, enviar, ver };
}
const MUDA = { action: 'pushItem', codigo: '006092003', localizacao: 'E - 007' };

describe('histórico de alterações', () => {
  test('HIS-01: registra quem mudou, o valor antigo e o novo', () => {
    const { enviar, ver } = ambiente();
    assert.equal(enviar(MUDA).ok, true);
    const [h] = ver();
    assert.deepEqual([h.usuario, h.campo, h.antes, h.depois], ['a@udesc.br', 'Localização', 'B - 001', 'E - 007']);
  });

  test('HIS-02: reenviar o mesmo valor não cria linha', () => {
    const { enviar, ver } = ambiente();
    enviar(MUDA); enviar(MUDA);
    assert.equal(ver().length, 1);
  });

  test('HIS-03: foto adicionada aparece no histórico', () => {
    const { enviar, ver } = ambiente();
    enviar({ action: 'uploadImages', codigo: '006092003', opKey: 'k', images: [{ data: 'AAAA', mime: 'image/jpeg' }] });
    assert.equal(ver()[0].campo, 'Fotos');
  });

  test('HIS-04: texto da tela mostra o mais recente primeiro, sem o domínio do e-mail', () => {
    const { enviar, ver } = ambiente();
    enviar(MUDA); enviar(Object.assign({}, MUDA, { localizacao: 'E - 008' }));
    const t = textoHistorico(ver());
    assert.ok(t.indexOf('E - 007 → E - 008') < t.indexOf('B - 001 → E - 007'));
    assert.ok(!t.includes('@'));
    assert.match(textoHistorico([]), /Nenhuma alteração/);
  });

  test('HIS-05: falha no histórico não impede o salvamento', () => {
    const { g, enviar } = ambiente();
    g.ss.insertSheet = () => { throw new Error('sem permissão'); };
    assert.equal(enviar(MUDA).ok, true);
    assert.equal(g.ss.aba('Estoque').celula(2, 3), 'E - 007');
  });
});
