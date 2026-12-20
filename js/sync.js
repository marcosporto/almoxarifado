/* Sincronização offline — Almoxarifado UDESC
 *
 * Só funções PURAS da fila de sincronização: recebem os dados por parâmetro e
 * devolvem um valor novo ou alteram apenas o objeto recebido. Não tocam a tela,
 * o IndexedDB nem a rede. Saíram do <script> do index.html para poderem ser
 * testadas (ver tests/sync.test.js).
 *
 * Por que isto importa: é aqui que se decide O QUE vai para a planilha. Um campo
 * enviado sem necessidade sobrescreve a edição mais nova de outro aparelho; um
 * campo esquecido no merge some da tela depois de recarregar.
 *
 * ATENÇÃO: script comum (não é módulo ES), como js/utils.js e js/search.js.
 */
(function (global) {
  'use strict';

  // Campos editáveis do card (os mesmos que gatherFields lê no index.html).
  const CAMPOS = ['estoqueFisico', 'observacoes', 'codigoBarras', 'localizacao',
                  'estoqueMinimo', 'diasAviso', 'validade'];

  // Aplica no item os campos presentes em f (só os que existem em f).
  function applyFields(it, f) {
    if ('estoqueFisico' in f) it.estoqueFisico = f.estoqueFisico;
    if ('observacoes'   in f) it.observacoes = f.observacoes;
    if ('codigoBarras'  in f) it.codigoBarras = f.codigoBarras;
    if ('localizacao'   in f) it.localizacao = f.localizacao;
    if ('estoqueMinimo' in f) it.estoqueMinimo = f.estoqueMinimo === '' ? null : f.estoqueMinimo;
    if ('diasAviso'     in f) it.diasAviso = f.diasAviso === '' ? null : f.diasAviso;
    if ('validade'      in f) it.validade = f.validade;
  }

  // Põe o valor de um campo na mesma forma que gatherFields produz, para comparar
  // o que está no item com o que está no formulário sem falso "mudou" (null x '').
  function normCampo_(campo, v) {
    if (campo === 'estoqueFisico' || campo === 'estoqueMinimo' || campo === 'diasAviso') {
      return v == null || v === '' ? '' : Number(v);
    }
    const s = v == null ? '' : String(v);
    return campo === 'codigoBarras' || campo === 'localizacao' ? s.trim() : s;
  }

  // Devolve só os campos de f que diferem do item. É o que impede um aparelho com
  // cópia velha de reenviar (e desfazer) a localização ou o código de barras que
  // outro aparelho acabou de corrigir.
  function changedFields(it, f) {
    const out = {};
    for (const campo of CAMPOS) {
      if (!(campo in f)) continue;
      if (normCampo_(campo, f[campo]) !== normCampo_(campo, it[campo])) out[campo] = f[campo];
    }
    return out;
  }

  // Reaplica a fila por cima das linhas vindas do servidor. Sem isso, recarregar
  // o app mostraria o valor antigo de tudo o que ainda não sincronizou.
  function mergePending(rows, queue) {
    const byCode = {};
    rows.forEach(r => { byCode[r.codigo] = r; });
    queue.forEach(op => {
      const it = byCode[op.codigo]; if (!it) return;
      if (op.type === 'item') {
        applyFields(it, op);
        if ('inventariado' in op) it.inventariado = !!op.inventariado;
      } else if (op.type === 'images') {
        it.pendingImages = (it.pendingImages || [])
          .concat((op.previews || []).map(p => ({ opId: op.id, src: p })));
      } else if (op.type === 'deleteImage') {
        it.imagens = (it.imagens || []).filter(u => u !== op.url);
      }
    });
    return rows;
  }

  // Monta o corpo do POST de uma operação da fila (sem o token).
  function buildPayload(op) {
    if (op.type === 'item') {
      const p = Object.assign({ action: 'pushItem' }, op);
      delete p.type; delete p.id;
      return p;
    }
    if (op.type === 'deleteImage')   return { action: 'deleteImage', codigo: op.codigo, url: op.url };
    if (op.type === 'consumo')       return { action: 'addConsumo', entries: op.entries };
    if (op.type === 'deleteConsumo') return { action: 'deleteConsumo', id: op.cid };
    if (op.type === 'marcarEnviado') return { action: 'marcarEnviado', ids: op.ids, desmarcar: !!op.desmarcar };
    if (op.type === 'sepMarcar') {
      const p = { action: 'separacaoMarcar', req: op.req, codigo: op.codigo, separado: !!op.separado };
      if (op.entregue !== undefined) p.entregue = op.entregue;
      return p;
    }
    if (op.type === 'pedido')       return { action: 'pedidoCriar', req: op.req, itens: op.itens };
    if (op.type === 'favorito')     return { action: 'favoritar', codigo: op.codigo, favorito: !!op.favorito };
    if (op.type === 'sepConcluir')  return { action: 'separacaoConcluir', req: op.req };
    return { action: 'uploadImages', codigo: op.codigo, images: op.images, opKey: op.opKey };
  }

  const api = { applyFields, changedFields, mergePending, buildPayload };

  Object.assign(global, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
