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

test('botão de galeria aceita várias imagens (CAM-02)', () => {
  const galeria = inputs.filter((i) => !i.includes('capture'));
  assert.strictEqual(galeria.length, 1);
  assert.ok(/\smultiple\b/.test(galeria[0]));
});
