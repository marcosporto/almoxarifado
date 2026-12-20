/* Resumo de saídas para requisição — Almoxarifado UDESC
 *
 * Funções PURAS sobre a lista de saídas (aba Consumo): quem retirou, quanto de cada código,
 * o que ainda não foi enviado para virar requisição. Ver
 * .specs/features/resumo-requisicao/spec.md e tests/consumo.test.js.
 *
 * DEPENDE de js/utils.js (norm, natCmp, fmtDate), carregado ANTES deste arquivo.
 * Script comum (não é módulo ES), como os outros arquivos de js/.
 */
(function (global) {
  'use strict';

  // "José  Silva " e "jose silva" são a mesma pessoa (REQ-04).
  function chaveSolicitante(nome) {
    return norm(nome).replace(/\s+/g, ' ');
  }

  // Nomes já usados, para sugerir ao digitar (REQ-11) e para escolher no resumo.
  // Uma entrada por pessoa, com a grafia mais usada; ordenado por quem mais retira.
  function solicitantes(saidas) {
    const porChave = new Map();
    saidas.forEach(s => {
      const nome = String(s.solicitante || '').trim(); const k = chaveSolicitante(nome);
      if (!k) return;
      if (!porChave.has(k)) porChave.set(k, { chave: k, total: 0, grafias: new Map() });
      const p = porChave.get(k); p.total++;
      p.grafias.set(nome, (p.grafias.get(nome) || 0) + 1);
    });
    return [...porChave.values()]
      .map(p => ({ chave: p.chave, nome: [...p.grafias.entries()].sort((a, b) => b[1] - a[1])[0][0], total: p.total }))
      .sort((a, b) => b.total - a.total || natCmp(a.nome, b.nome));
  }

  // USO-05: outras grafias que podem ser a mesma pessoa ("Jo" e "Jo Silva"): mesmo primeiro nome e
  // todas as palavras do nome mais curto presentes no mais longo. Só sugere; quem decide é a pessoa.
  function nomesParecidos(nome, pessoas) {
    const a = chaveSolicitante(nome).split(' ').filter(Boolean);
    if (!a.length) return [];
    return pessoas.filter(p => {
      const b = p.chave.split(' ');
      if (p.chave === a.join(' ') || a[0] !== b[0]) return false;
      const curto = a.length <= b.length ? a : b, longo = curto === a ? b : a;
      return curto.every(x => longo.includes(x));
    });
  }

  // Soma por código as saídas que entram no resumo.
  //   filtro.tambem: outros nomes somados junto com o solicitante (USO-05)
  //   filtro.solicitante: nome (qualquer grafia) ou vazio = todos           (REQ-01/04)
  //   filtro.modo: 'pendentes' (padrão) = só as não enviadas                (REQ-02)
  //                'periodo' = entre filtro.ini e filtro.fim (ms), enviadas ou não  (REQ-03)
  // Devolve { linhas:[{codigo, descricao, qtd}], ids:[...], saidas, primeira, ultima }.
  function resumirSaidas(saidas, filtro) {
    const f = filtro || {};
    const quem = chaveSolicitante(f.solicitante);
    const nomes = new Set([quem].concat((f.tambem || []).map(chaveSolicitante)));
    const porCodigo = new Map(), ids = [];
    let primeira = null, ultima = null;
    saidas.forEach(s => {
      if (quem && !nomes.has(chaveSolicitante(s.solicitante))) return;
      const ts = Date.parse(s.dataHora);
      if (f.modo === 'periodo') {
        if (isNaN(ts) || ts < f.ini || ts > f.fim) return;
      } else if (s.enviadoEm) return;
      ids.push(s.id);
      if (!isNaN(ts)) { if (primeira === null || ts < primeira) primeira = ts; if (ultima === null || ts > ultima) ultima = ts; }
      const cod = String(s.codigo);
      if (!porCodigo.has(cod)) porCodigo.set(cod, { codigo: cod, descricao: s.descricao, qtd: 0 });
      porCodigo.get(cod).qtd += Number(s.quantidade) || 0;
    });
    const linhas = [...porCodigo.values()].sort((a, b) => natCmp(a.codigo, b.codigo));
    return { linhas, ids, saidas: ids.length, primeira, ultima };
  }

  function dataCurta_(ms) {
    const d = new Date(ms), p = n => String(n).padStart(2, '0');
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  // Texto para o WhatsApp (REQ-05): título, pessoa, período e uma linha por item.
  function textoResumo(resumo, solicitante) {
    const periodo = resumo.primeira === null ? '' :
      (dataCurta_(resumo.primeira) === dataCurta_(resumo.ultima) ? dataCurta_(resumo.primeira)
        : dataCurta_(resumo.primeira) + ' a ' + dataCurta_(resumo.ultima));
    const linhas = resumo.linhas.map(l => l.codigo + ' — ' + l.qtd + ' — ' + l.descricao);
    return ['*Itens retirados no almoxarifado — para requisição*',
      solicitante ? 'Solicitante: ' + solicitante : 'Solicitante: todos',
      periodo ? 'Período: ' + periodo : '',
      '',
      'Código — Qtd — Descrição',
      ...linhas,
      '',
      resumo.linhas.length + ' item(ns) · ' + resumo.saidas + ' retirada(s)'
    ].filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
  }

  // Saída em lote (CONS-LOTE): monta a lista de itens retirados antes de registrar. Item repetido
  // soma a quantidade (não cria linha dupla). Devolve uma lista nova; a original não muda.
  function somarLote(lote, item, qtd) {
    const n = Number(qtd);
    if (!item || !(n > 0)) return (lote || []).slice();
    const novo = (lote || []).map(l => Object.assign({}, l));
    const ja = novo.find(l => l.it.codigo === item.codigo);
    if (ja) ja.qtd += n; else novo.push({ it: item, qtd: n });
    return novo;
  }

  // SAIDA-05: texto da pílula da retirada. v e agora no formato aaaa-mm-ddThh:mm.
  function rotuloRetirada(v, agora) {
    const s = String(v || agora || '');
    const hora = s.slice(11, 16);
    if (agora && s.slice(0, 10) === String(agora).slice(0, 10)) return 'Hoje, ' + hora;
    return s.slice(8, 10) + '/' + s.slice(5, 7) + ', ' + hora;
  }

  const api = { chaveSolicitante, solicitantes, nomesParecidos, resumirSaidas, textoResumo, somarLote, rotuloRetirada };

  Object.assign(global, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
