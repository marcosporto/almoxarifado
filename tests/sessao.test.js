const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { carregarGs } = require('./helpers/carregar-gs.js');
const { googleFalso, post } = require('./helpers/google-falso.js');
const { precisaRenovar } = require('../js/utils.js');

function ambiente() {
  const g = googleFalso({
    abas: { Estoque: [['Código Interno', 'Imagens']], Autorizados: [['E-mail'], ['a@udesc.br']] },
    tokens: { 'tok-ok': { email: 'a@udesc.br' } }
  });
  const gs = carregarGs(g.servicos);
  const entrar = token => post(gs, { action: 'sessao', token });
  return { g, gs, entrar };
}

describe('sessão de longa duração', () => {
  test('SES-01: crachá do Google vira um passe que vale sem consultar o Google', () => {
    const { gs, entrar } = ambiente();
    const r = entrar('tok-ok');
    assert.equal(r.ok, true);
    assert.equal(gs.requireAuth_(r.sessao).email, 'a@udesc.br');
  });

  test('SES-02: o passe se renova sozinho (sem novo login no Google)', () => {
    const { entrar } = ambiente();
    assert.equal(entrar(entrar('tok-ok').sessao).ok, true);
  });

  test('SES-03: passe adulterado ou vencido é recusado', () => {
    const { gs, entrar } = ambiente();
    const { sessao } = entrar('tok-ok');
    assert.throws(() => gs.requireAuth_(sessao.replace('a%40udesc.br', 'b%40udesc.br')), /unauthorized/);
    const p = sessao.split('|');
    const dados = ['s1', 1, p[2], p[3]].join('|');
    assert.throws(() => gs.requireAuth_(dados + '|' + gs.assinarSessao_(dados)), /unauthorized/);
  });

  test('SES-04: tirar da aba Autorizados bloqueia o passe na hora', () => {
    const { g, gs, entrar } = ambiente();
    const { sessao } = entrar('tok-ok');
    g.ss.aba('Autorizados').deleteRow(2);
    assert.throws(() => gs.requireAuth_(sessao), /forbidden/);
  });

  test('SES-05: o app pede passe no primeiro acesso e depois de um dia', () => {
    const agora = 1000000;
    assert.equal(precisaRenovar({ token: 'google', exp: agora + 3600 }, agora), true);
    assert.equal(precisaRenovar({ token: 's1|x', exp: agora + 30 * 86400 }, agora), false);
    assert.equal(precisaRenovar({ token: 's1|x', exp: agora + 28 * 86400 }, agora), true);
    assert.equal(precisaRenovar(null, agora), false);
  });
});
