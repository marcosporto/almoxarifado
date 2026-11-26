/* Rota de separação — Almoxarifado UDESC
 *
 * Funções PURAS que transformam a lista de separação numa rota de coleta: paradas
 * numeradas, na ordem física do almoxarifado (letra na ordem do usuário, depois número).
 * Ver .specs/features/rota-separacao/spec.md e tests/rota.test.js.
 *
 * DEPENDE de js/utils.js (norm, natCmp), carregado ANTES deste arquivo.
 * Script comum (não é módulo ES), como os outros arquivos de js/.
 */
(function (global) {
  'use strict';

  // "P – 004" -> { prefixo:'p', numero:4, chave:'p4' }. Tolera "P-4", "p004", "P 004" (ROTA-05).
  // Sem número ("Depósito", "Gaveta A"): numero = null, chave = texto compacto.
  // Vazio -> null.
  function lerLocal(loc) {
    const t = norm(loc);
    if (!t) return null;
    const prefixo = (t.match(/^[a-z]+/) || [''])[0];
    const resto = t.slice(prefixo.length);
    const num = resto.match(/\d+/);
    const numero = num ? parseInt(num[0], 10) : null;
    const chave = prefixo + (numero != null ? String(numero) : resto.replace(/[^a-z0-9]+/g, ''));
    return { prefixo, numero, chave };
  }

  // "P, E; b" -> ['p','e','b'] (o que o usuário digita na ordem dos corredores).
  function lerOrdemLetras(texto) {
    return String(texto || '').split(/[\s,;]+/).map(s => norm(s)).filter(Boolean);
  }

  // Compara dois locais lidos, na ordem física (ROTA-01/02/08).
  function compararLocais(a, b, ordem) {
    const ia = ordem.indexOf(a.prefixo), ib = ordem.indexOf(b.prefixo);
    const ra = ia >= 0 ? ia : ordem.length, rb = ib >= 0 ? ib : ordem.length;
    if (ra !== rb) return ra - rb;                                     // letra da lista do usuário
    if (a.prefixo !== b.prefixo) return natCmp(a.prefixo, b.prefixo);  // fora da lista: alfabética
    if (a.numero == null && b.numero != null) return 1;                // sem número vai depois
    if (a.numero != null && b.numero == null) return -1;
    if (a.numero != null && a.numero !== b.numero) return a.numero - b.numero;
    return natCmp(a.chave, b.chave);
  }

  // Monta a rota.
  //   itens: lista de separação [{ codigo, descricao, localizacao, qtd, checked }]
  //   ordemTexto: a ordem das letras como o usuário digitou ("P, E, B")
  //   localAtual(item): localização atual no cadastro, ou undefined (ROTA-06)
  // Devolve { paradas:[{ numero, local, chave, itens, concluida }], semLocal:[itens],
  //           concluidas, total }. NÃO altera a lista recebida (ROTA-07: marcar não reordena).
  function montarRota(itens, ordemTexto, localAtual) {
    const ordem = lerOrdemLetras(ordemTexto);
    const grupos = new Map(), semLocal = [];
    itens.forEach(p => {
      const atual = localAtual ? localAtual(p) : undefined;
      const local = atual != null && String(atual).trim() !== '' ? atual : p.localizacao;
      const lido = lerLocal(local);
      if (!lido) { semLocal.push(p); return; }                          // ROTA-04
      if (!grupos.has(lido.chave)) grupos.set(lido.chave, { local: String(local).trim(), lido, itens: [] });
      grupos.get(lido.chave).itens.push(p);                             // ROTA-03/05
    });
    const paradas = [...grupos.values()]
      .sort((a, b) => compararLocais(a.lido, b.lido, ordem))
      .map((g, i) => ({
        numero: i + 1, local: g.local, chave: g.lido.chave,
        itens: g.itens.slice().sort((x, y) => natCmp(x.descricao, y.descricao)),
        concluida: g.itens.every(p => p.checked)
      }));
    return {
      paradas,
      semLocal: semLocal.slice().sort((x, y) => natCmp(x.descricao, y.descricao)),
      concluidas: paradas.filter(p => p.concluida).length,
      total: paradas.length
    };
  }

  const api = { lerLocal, lerOrdemLetras, compararLocais, montarRota };

  Object.assign(global, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
