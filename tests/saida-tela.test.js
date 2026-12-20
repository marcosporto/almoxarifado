const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const tela = html.slice(html.indexOf('id="modal-saida">'), html.indexOf('<!-- Modal: Gerar planilha'));

describe('tela de saída avulsa', () => {
  test('SAIDA-01: três blocos e rodapé fora da área que rola', () => {
    assert.equal(tela.match(/class="saida-bloco"/g).length, 3);
    assert.ok(tela.indexOf('saida-rodape') > tela.lastIndexOf('</section>'));
    assert.match(html, /\.saida-corpo\{[^}]*overflow-y:auto/);
  });

  test('SAIDA-02: item escolhido e lista mostram a foto, que amplia ao toque', () => {
    assert.equal(html.match(/fotoCartao_\((it|l\.it),'saida-foto'\)/g).length, 2);
    for (const id of ['saida-sel', 'saida-lote']) assert.match(html, new RegExp("bindClick\\('" + id + "',\\s+\\{ openImg:"));
  });

  test('SAIDA-03: data e observação começam recolhidas', () => {
    assert.match(tela, /id="saida-data"[^>]* hidden>/);
    assert.match(tela, /id="saida-obs"[^>]* hidden>/);
    assert.match(html, /textContent='Retirada: '/);
  });

  test('SAIDA-04: rascunho é guardado, restaurado e só apagado ao registrar ou cancelar', () => {
    const abrir = html.slice(html.indexOf('async function openSaida'), html.indexOf('function renderSaidaData'));
    assert.match(abrir, /idbGet\('kv',chaveRascunhoSaida\(\)\)/);
    assert.match(abrir, /saidaLote=r\.lote\|\|\[\]/);
    assert.match(tela, /onclick="cancelarSaida\(\)"/);
    assert.equal(html.match(/apagarRascunhoSaida\(\);/g).length, 2);
    const sair = html.slice(html.indexOf('async function logout'), html.indexOf('function renderCfgUser'));
    assert.doesNotMatch(sair, /RascunhoSaida/);
    assert.match(html, /'saidaRascunho:'\+\(\(session && session\.email\)/);
  });

  test('SAIDA-04: trocar de aba fecha a saída antes, sem deixá-la escondida', () => {
    const nav = html.slice(html.indexOf('function navTo'), html.indexOf('function closeNavSilent'));
    assert.match(nav, /modalStack\.includes\('saida'\)/);
  });
});
