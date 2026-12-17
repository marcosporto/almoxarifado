const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const inputs = (html.match(/<input type="file"[^>]*data-act="pickPhotos"[^>]*>/g) || []);

test('botão de câmera abre a câmera, sem multiple (CAM-01)', () => {
  const camera = inputs.filter((i) => i.includes('capture="environment"'));
  assert.strictEqual(camera.length, 1);
  assert.ok(!/\smultiple\b/.test(camera[0]));
});

test('o cartão não tem botão de galeria (CAM-02)', () => {
  assert.strictEqual(inputs.length, 1);
});

test('ler requisição por foto abre a câmera (CAM-03)', () => {
  const req = html.match(/<input type="file"[^>]*lerRequisicaoFoto[^>]*>/)[0];
  assert.ok(req.includes('capture="environment"'));
});
