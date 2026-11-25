/* Regras de negócio do estoque — Almoxarifado UDESC
 *
 * Funções PURAS: recebem os itens por parâmetro e não tocam a tela, o IndexedDB nem a rede.
 * Saíram do <script> do index.html, sem mudar o comportamento, para serem testadas
 * (ver tests/regras.test.js).
 *
 * DEPENDE de js/utils.js (normCod), carregado ANTES deste arquivo.
 * Script comum (não é módulo ES), como os outros arquivos de js/.
 */
(function (global) {
  'use strict';

  // Alerta de estoque mínimo: só vale para item JÁ CONTADO e com mínimo definido.
  // Contagem igual ao mínimo não alerta (é o limite, não a falta).
  function belowMin(it) {
    return it.estoqueMinimo != null && it.estoqueFisico != null && it.estoqueFisico < it.estoqueMinimo;
  }

  // Alerta de validade: faltam `diasAviso` dias ou menos (vencido também alerta).
  // `agora` é parâmetro para o teste controlar o relógio; o app usa a data atual.
  function nearExpiry(it, agora) {
    if (!it.validade || it.diasAviso == null) return false;
    const v = new Date(it.validade + 'T00:00:00'); if (isNaN(v)) return false;
    const dias = (v - (agora || new Date())) / (1000 * 60 * 60 * 24);
    return dias <= it.diasAviso;
  }

  // Acha um item pelo código: primeiro o EXATO, só depois ignorando zeros à esquerda.
  // A ordem importa: dois itens que diferem só por zeros não podem trocar de lugar.
  function findItemByCodigoEm(items, cod) {
    return items.find(it => it.codigo === cod) || items.find(it => normCod(it.codigo) === normCod(cod));
  }

  function linhasDe(texto) {
    return String(texto || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  }

  // Importação de requisição colada em duas colunas (códigos e quantidades, linha a linha).
  // Devolve { error } (não dá para importar nada) OU { ok:[{it,qtd}], erros:[texto] }.
  function parseRequisicao(textoCodigos, textoQuantidades, items) {
    const cods = linhasDe(textoCodigos), qts = linhasDe(textoQuantidades);
    if (!cods.length) return { error: 'Cole pelo menos um código de item.' };
    if (cods.length !== qts.length)
      return { error: 'As colunas têm tamanhos diferentes:\n' + cods.length + ' código(s) e ' + qts.length + ' quantidade(s).\n\nElas precisam ter o mesmo número de linhas, na mesma ordem. Confira e tente de novo.' };
    const ok = [], erros = [];
    for (let i = 0; i < cods.length; i++) {
      const cod = cods[i].split(/[\s,;]+/)[0];
      const m = String(qts[i]).replace(',', '.').match(/-?\d+(\.\d+)?/);
      const qtd = m ? Number(m[0]) : NaN;
      if (!isFinite(qtd) || qtd <= 0) { erros.push('Linha ' + (i + 1) + ': quantidade inválida ("' + qts[i] + '")'); continue; }
      const it = findItemByCodigoEm(items, cod);
      if (!it) { erros.push('Linha ' + (i + 1) + ': código não encontrado ("' + cod + '")'); continue; }
      ok.push({ it, qtd });
    }
    return { ok, erros };
  }

  const api = { belowMin, nearExpiry, findItemByCodigoEm, parseRequisicao };

  Object.assign(global, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
