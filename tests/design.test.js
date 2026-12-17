/* Testes do design no celular (.specs/features/design-mobile/spec.md).
 *
 * O app não tem navegador nos testes, então aqui se confere o que dá para provar no texto do
 * index.html: a ordem dos blocos do card, os tamanhos e as cores do CSS, e a regra pura do
 * rascunho. O que depende de tela (rolagem, aparência) está no roteiro manual do LEIA-ME.
 */
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { rascunhoDoCard } = require('../js/utils.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
// sem os comentários: senão o texto de um comentário gruda no seletor da regra seguinte
const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, '');

// Todas as regras do CSS: { seletor, corpo }. (@media e @keyframes aninham chaves; o padrão
// acha as regras de dentro, que é o que interessa.)
const regras = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ seletor: m[1].trim(), corpo: m[2] }));
function regra(trecho) {
  const r = regras.find((x) => x.seletor.split(',').some((s) => s.trim() === trecho) || x.seletor === trecho);
  assert.ok(r, 'regra não encontrada: ' + trecho);
  return r.corpo;
}
const px = (corpo, prop) => {
  const m = corpo.match(new RegExp('(?:^|[;\\s])' + prop + ':\\s*(\\d+(?:\\.\\d+)?)px'));
  return m ? Number(m[1]) : null;
};
const vars = Object.fromEntries([...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const lum = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contraste = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const cor = (v) => (v.startsWith('var(') ? vars[v.slice(6, -1)] : v);

describe('Mais campos', () => {
  const tpl = html.slice(html.indexOf('function card(it)'), html.indexOf('function setLoc('));

  test('MAIS-01: a linha de ação e a mensagem vêm antes do painel Mais campos', () => {
    const acao = tpl.indexOf('<div class="actions">');
    const msg = tpl.indexOf('<div class="card-msg"');
    const mais = tpl.indexOf('<details class="more">');
    assert.ok(acao > 0 && msg > 0 && mais > 0);
    assert.ok(acao < mais, 'a ação principal precisa vir antes do painel');
    assert.ok(msg < mais, 'a mensagem do card precisa ficar junto da ação, não no fim do painel');
  });

  test('MAIS-02: rascunhoDoCard guarda painel aberto e só os campos diferentes do cadastro', () => {
    const campos = [
      { id: 'obs-1', value: 'caixa aberta', defaultValue: '' },
      { id: 'min-1', value: '10', defaultValue: '10' },
      { id: 'qty-1', value: '7', defaultValue: '' },
    ];
    assert.deepEqual(rascunhoDoCard(campos, true), { aberto: true, valores: { 'obs-1': 'caixa aberta', 'qty-1': '7' } });
  });

  test('MAIS-02: painel aberto sem nenhuma edição também é guardado', () => {
    assert.deepEqual(rascunhoDoCard([{ id: 'obs-1', value: '', defaultValue: '' }], true), { aberto: true, valores: {} });
  });

  test('MAIS-02: nada aberto e nada digitado → nada a guardar', () => {
    assert.equal(rascunhoDoCard([{ id: 'obs-1', value: 'x', defaultValue: 'x' }], false), null);
    assert.equal(rascunhoDoCard([], false), null);
    assert.equal(rascunhoDoCard(undefined, false), null);
  });

  test('MAIS-02: campo numérico compara como texto (cadastro 0 não é "vazio")', () => {
    assert.equal(rascunhoDoCard([{ id: 'min-1', value: '0', defaultValue: '0' }], false), null);
    assert.deepEqual(rascunhoDoCard([{ id: 'min-1', value: '', defaultValue: '0' }], false), { aberto: false, valores: { 'min-1': '' } });
  });

  test('MAIS-02/03: render() guarda antes de limpar a lista e restaura depois; salvar/confirmar descartam o próprio card', () => {
    const r = html.slice(html.indexOf('function render()'), html.indexOf('function card(it)'));
    const guarda = r.indexOf('capturarRascunhos_()');
    const limpa = r.indexOf("el.innerHTML=''");
    const volta = r.indexOf('restaurarRascunhos_(');
    assert.ok(guarda > 0 && limpa > guarda && volta > limpa, 'ordem: guardar → limpar → restaurar');
    assert.match(html, /_semRascunho_=codigo;\s*render\(\);\s*msg\(codigo, navigator\.onLine\?'Campos salvos/);
    assert.match(html, /_semRascunho_=codigo;\s*render\(\);\s*msg\(codigo, navigator\.onLine\?'Salvo\./);
  });

  test('MAIS-04: abrir Mais campos rola o painel para a vista', () => {
    assert.match(html, /details\.more > summary/);
    assert.match(html, /scrollIntoView\(\{ *block:'start'/);
    assert.match(regra('.more'), /scroll-margin-top:\s*\d+px/);
  });
});

describe('Tamanhos, toque e contraste', () => {
  test('DSG-01: nenhum texto abaixo de 12px (CSS e estilos embutidos)', () => {
    // vale para `font-size: 11px` e para a forma abreviada `font: bold 11px Verdana`
    const pequenos = [...html.matchAll(/font(?:-size)?:[^;}"']*?(\d+(?:\.\d+)?)px/g)].filter((m) => Number(m[1]) < 12).map((m) => m[0]);
    assert.deepEqual(pequenos, []);
  });

  test('DSG-02: campos de digitação com 16px ou mais', () => {
    for (const sel of ['#search-box', '.obs-input', '.more .field input', '.qty-input', '.rota-ordem input', '.sheet textarea', '.sheet select']) {
      assert.ok(px(regra(sel), 'font-size') >= 16, sel + ' abaixo de 16px');
    }
  });

  test('DSG-03: botões e campos com 44px (ou área de toque equivalente)', () => {
    for (const sel of ['.icon-btn', '.search-scan', '.search-foto']) {
      const c = regra(sel);
      assert.ok(px(c, 'width') >= 44 && px(c, 'height') >= 44, sel + ' menor que 44px');
    }
    for (const sel of ['.chip', '#sync-btn', '.more>summary']) assert.ok(px(regra(sel), 'min-height') >= 44, sel + ' sem min-height de 44px');
    assert.match(regra('.loc-tag::after'), /inset:\s*-6px/, 'o selo de local precisa de área de toque extra');
  });

  test('DSG-04: contraste de 4,5:1 nos textos que antes falhavam', () => {
    const pares = [
      ['.badge.val', cor(regra('.badge.val').match(/color:\s*([^;]+);/)[1].trim()), '#fff4e0'],
      ['.btn-conf', '#ffffff', cor(regra('.btn-conf').match(/background:\s*([^;]+);/)[1].trim())],
      ['#sync-btn', '#ffffff', cor(regra('#sync-btn').match(/background:\s*([^;]+);/)[1].trim())],
      ['.btn-green', '#ffffff', cor(regra('.btn-green').match(/background:\s*([^;]+);/)[1].trim())],
      ['--cinza-500 sobre cinza-50', vars['cinza-500'], vars['cinza-50']],
      ['--cinza-500 sobre branco', vars['cinza-500'], '#ffffff'],
    ];
    for (const [nome, a, b] of pares) assert.ok(contraste(a, b) >= 4.5, nome + ': ' + contraste(a, b).toFixed(2));
  });

  test('DSG-05: barra inferior e folhas respeitam a área segura', () => {
    assert.match(regra('#bottom button'), /safe-area-inset-bottom/);
    assert.match(regra('.sheet'), /safe-area-inset-bottom/);
    assert.match(regra('body'), /safe-area-inset-bottom/);
  });
});
