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

  // Lista compartilhada (SEP-09): por cima do que veio do servidor, vale o que ainda está na
  // fila deste aparelho, para marcar e concluir aparecerem na hora, mesmo sem internet.
  function aplicarFilaSeparacao(requisicoes, fila) {
    const copia = (requisicoes || []).map(r => Object.assign({}, r, { itens: (r.itens || []).map(i => Object.assign({}, i)) }));
    (fila || []).forEach(op => {
      const r = copia.find(x => x.req === op.req);
      if (!r) return;
      if (op.type === 'sepMarcar') {
        const i = r.itens.find(x => String(x.codigo) === String(op.codigo));
        if (i) { i.separado = !!op.separado; i.pendente = true; if (op.entregue !== undefined) i.entregue = op.entregue; }
      } else if (op.type === 'sepConcluir') { r.situacao = 'Concluída'; r.pendente = true; }
    });
    return copia;
  }

  // SEP-14: quando o servidor confirma uma marcação (ou conclusão), ela sai da fila. A cópia
  // guardada no aparelho precisa receber a mesma mudança ANTES disso; senão, até a próxima
  // carga do servidor, o item marcado aparece desmarcado e depois volta a aparecer marcado.
  function confirmarSeparacao(requisicoes, op, quem) {
    const copia = aplicarFilaSeparacao(requisicoes, [op]);
    const r = copia.find(x => x.req === op.req);
    if (r) {
      delete r.pendente;
      if (op.type === 'sepMarcar') {
        const i = r.itens.find(x => String(x.codigo) === String(op.codigo));
        if (i) { delete i.pendente; i.separadoPor = op.separado ? (quem || i.separadoPor || '') : ''; if (!op.separado) delete i.entregue; }
      }
    }
    return copia;
  }

  function progressoSeparacao(r) {
    const total = (r.itens || []).length, feitos = (r.itens || []).filter(i => i.separado).length;
    return { total, feitos, completa: total > 0 && feitos === total };
  }

  // Conferência por leitura (SEP-12): o que o leitor viu é um item da requisição? Casa pelo código
  // interno ou pelo código de barras. tipo: naLista | jaMarcado | foraDaLista | desconhecido.
  function conferirLeitura(texto, items, itensReq) {
    const lido = String(texto == null ? '' : texto).trim();
    const alvo = normCod(lido);
    if (!alvo) return { tipo: 'desconhecido', lido };
    const item = (items || []).find(it => normCod(it.codigo) === alvo)
      || (items || []).find(it => it.codigoBarras && normCod(it.codigoBarras) === alvo);
    if (!item) return { tipo: 'desconhecido', lido };
    const linha = (itensReq || []).find(i => normCod(i.codigo) === normCod(item.codigo));
    if (!linha) return { tipo: 'foraDaLista', item, lido };
    return { tipo: linha.separado ? 'jaMarcado' : 'naLista', item, linha, lido };
  }

  // Localização sem separadores nem zeros à esquerda: "E – 019", "E-019" e "e19" são o mesmo espaço.
  function chaveLocal(s) {
    return norm(s).replace(/[^a-z0-9]+/g, '').replace(/(^|[^0-9])0+(?=[0-9])/g, '$1');
  }

  // Leitura na tela de Itens (LER-01..03): o texto lido é de um item ou de um espaço (prateleira)?
  function interpretarLeitura(texto, items) {
    const c = conferirLeitura(texto, items, []);
    if (c.item) return { tipo: 'item', item: c.item, lido: c.lido };
    const k = chaveLocal(c.lido);
    const noLocal = k && (items || []).find(it => chaveLocal(it.localizacao) === k);
    if (noLocal) return { tipo: 'local', local: noLocal.localizacao, lido: c.lido };
    return { tipo: 'nada', lido: c.lido };
  }

  // Tabela única da requisição (TAB-01..03): cada linha é { cod, qtd }.
  // Acrescenta linhas lidas (foto) às que já existem; código repetido não entra de novo, para uma
  // segunda foto que repita a última linha da primeira não dobrar a quantidade.
  function juntarLinhas(atuais, novas) {
    const linhas = (atuais || []).map(l => Object.assign({}, l));
    const vistos = new Set(linhas.map(l => normCod(l.cod)).filter(Boolean));
    let repetidos = 0;
    (novas || []).forEach(n => {
      const k = normCod(n.cod);
      if (k && vistos.has(k)) { repetidos++; return; }
      if (k) vistos.add(k);
      linhas.push({ cod: String(n.cod == null ? '' : n.cod).trim(), qtd: String(n.qtd == null ? '' : n.qtd).trim() });
    });
    return { linhas, repetidos };
  }

  // Linhas da tabela -> os dois textos que parseRequisicao já valida. Linha sem código é ignorada;
  // quantidade em branco vira "0", para a validação acusar a linha em vez de deslocar as outras.
  function linhasParaTextos(linhas) {
    const uteis = (linhas || []).filter(l => String(l.cod == null ? '' : l.cod).trim() !== '');
    return {
      cods: uteis.map(l => String(l.cod).trim()).join('\n'),
      qts: uteis.map(l => (String(l.qtd == null ? '' : l.qtd).trim() || '0')).join('\n')
    };
  }

  // Resumo para a linha de cima da tabela: quantas linhas, quantas sem item no estoque.
  function resumoLinhas(linhas, items) {
    const uteis = (linhas || []).filter(l => String(l.cod == null ? '' : l.cod).trim() !== '');
    const naoAchados = uteis.filter(l => !findItemByCodigoEm(items, String(l.cod).trim())).length;
    return { total: uteis.length, naoAchados };
  }

  // USO-10: o que falta fazer primeiro, do mais antigo para o mais novo; as concluídas no fim.
  // A lista chega do servidor da mais nova para a mais antiga.
  function ordenarSeparacoes(requisicoes) {
    const fim = r => r.situacao === 'Concluída';
    return requisicoes.filter(r => !fim(r)).reverse().concat(requisicoes.filter(fim));
  }

  const api = { ordenarSeparacoes, belowMin, nearExpiry, findItemByCodigoEm, parseRequisicao, aplicarFilaSeparacao, confirmarSeparacao, progressoSeparacao, conferirLeitura, juntarLinhas, linhasParaTextos, resumoLinhas, chaveLocal, interpretarLeitura };

  Object.assign(global, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
