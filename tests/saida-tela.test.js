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
    assert.match(html, /getElementById\('saida-data-txt'\)\.textContent=rotuloRetirada\(/);
  });

  test('SAIDA-05: data e observação viram pílulas no estilo dos filtros, não links', () => {
    const extra = tela.slice(tela.indexOf('class="saida-extra"'), tela.indexOf('id="saida-data"'));
    assert.equal(extra.match(/class="saida-pilula"/g).length, 2);
    assert.ok(!extra.includes('btn-link'), 'sem link sublinhado');
    const css = html.match(/\.saida-pilula\{[^}]*\}/)[0];
    assert.match(css, /min-height:36px/);
    assert.match(css, /border-radius:18px/);
    assert.match(html, /\.saida-pilula::after\{[^}]*inset:-4px 0/, 'área de toque de 44px');
    assert.match(html, /\.saida-pilula\[hidden\]\{ display:none; \}/, '"Observação" some quando o campo abre');
    const { rotuloRetirada } = require('../js/consumo.js');
    assert.equal(rotuloRetirada('2026-12-20T17:03', '2026-12-20T17:05'), 'Hoje, 17:03');
    assert.equal(rotuloRetirada('2026-12-18T09:30', '2026-12-20T17:05'), '18/12, 09:30');
    assert.equal(rotuloRetirada('', '2026-12-20T17:05'), 'Hoje, 17:05');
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
