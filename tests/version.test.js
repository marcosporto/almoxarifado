/* Testes de versão — o número da versão aparece em vários lugares e é trocado à mão.
 *
 * Rodar com:  npm test        (ou: node --test)
 *
 * PARA QUE SERVE: se APP_VERSION (index.html) e CACHE (sw.js) não mudarem juntos, o
 * Service Worker continua entregando a versão antiga e o usuário "não vê" a correção.
 * Se um ?v= dos js/ ficar para trás, o HTML novo roda com um js/ velho do cache.
 * Este teste falha antes de publicar, em vez de o defeito aparecer no celular.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');

const appVersion = (html.match(/const APP_VERSION = 'v(\d+)'/) || [])[1];
const cache = (sw.match(/const CACHE = 'almox-udesc-v(\d+)'/) || [])[1];

test('APP_VERSION e CACHE existem e são o mesmo número', () => {
  assert.ok(appVersion, 'APP_VERSION não encontrado no index.html');
  assert.ok(cache, 'CACHE não encontrado no sw.js');
  assert.equal(appVersion, cache);
});

test('todo js/ local é carregado com ?v= da versão atual, no HTML e no SHELL do sw.js', () => {
  const tags = [...html.matchAll(/<script src="\.\/js\/([\w.-]+\.js)(?:\?v=(\d+))?"/g)];
  assert.ok(tags.length >= 3, 'esperava as tags de js/utils.js, js/search.js e js/sync.js');
  for (const [, arq, v] of tags) {
    assert.equal(v, appVersion, `index.html: ./js/${arq} sem ?v=${appVersion}`);
    assert.ok(sw.includes(`'./js/${arq}?v=${appVersion}'`), `sw.js: SHELL sem './js/${arq}?v=${appVersion}'`);
  }
});

test('todo arquivo de js/ está no HTML (arquivo novo esquecido fora da página)', () => {
  const noDisco = fs.readdirSync(path.join(raiz, 'js')).filter(f => f.endsWith('.js'));
  for (const arq of noDisco) {
    assert.ok(html.includes(`./js/${arq}?v=`), `js/${arq} existe mas o index.html não o carrega`);
  }
});
