/* Funções puras do app — Almoxarifado UDESC
 *
 * "Puras" = só recebem entrada e devolvem saída. Não tocam a tela, o IndexedDB
 * nem a rede. Por isso são as únicas que dá para testar fora do navegador.
 * Ficavam soltas dentro do <script> do index.html; saíram para cá para que o
 * Vitest consiga carregá-las (ver tests/utils.test.js).
 *
 * ATENÇÃO: este arquivo é carregado como script comum (não é módulo ES), de
 * propósito — o index.html não tem build e o código dele chama estas funções
 * pelo nome global. O bloco do final expõe as mesmas funções para o Node,
 * que é como o Vitest as enxerga.
 */
(function (global) {
  'use strict';

  // Compara textos do jeito que uma pessoa espera: "A10" vem depois de "A9".
  function natCmp(a, b) {
    return String(a || '').localeCompare(String(b || ''), 'pt', { numeric: true, sensitivity: 'base' });
  }

  // Normaliza código de item ignorando zeros à esquerda ("007" e "7" são o mesmo).
  function normCod(c) {
    return String(c == null ? '' : c).trim().replace(/^0+/, '');
  }

  // Normaliza texto para comparar e buscar: minúsculas, sem acento, sem espaço nas pontas.
  // A remoção do acento é feita em dois passos: NFD separa a letra do sinal ("á" -> "a" + "´")
  // e o replace apaga os sinais soltos (faixa U+0300..U+036F, os diacríticos combinantes).
  // Por isso "ARMÁRIO" e "armario" viram a mesma coisa.
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  }

  // Escapa os caracteres que o motor de regex trataria como comando, para poder procurar um
  // termo digitado pelo usuário literalmente. Sem isto, buscar "1.5" casaria "165", e um "("
  // solto quebraria a expressão inteira.
  function escapeRe_(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // "aaaa-mm-dd" -> "dd/mm/aaaa". Se não tiver as três partes, devolve como veio.
  function fmtDate(iso) {
    if (!iso) return '';
    const p = iso.split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }

  // Date -> "aaaa-mm-dd" (formato que o <input type="date"> espera).
  function ymd(d) {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  // Escapa texto para poder ir dentro do HTML sem virar marcacao.
  // IMPORTANTE: cobre os cinco caracteres que importam em conteudo de texto e em
  // atributos ENTRE ASPAS. Nao e suficiente para atributo sem aspas, para dentro de
  // <script>/<style>, nem para montar URL. Todo uso atual no index.html cai nos dois
  // casos cobertos (ver tests/utils.test.js).
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Data/hora ISO -> "dd/mm/aaaa hh:mm", no fuso LOCAL de quem está olhando.
  // Se a string tiver fuso ("...Z"), o horário é convertido; se não tiver, é lido
  // como horário de parede. Entrada que o Date não entende volta como veio.
  function fmtDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return String(iso);
    const p = n => String(n).padStart(2, '0');
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  // "1.0 - PECA" -> "Unid.: PECA" (mostra só o nome da unidade de distribuição).
  // Tira só o código numérico do começo: hífen que faz parte do nome ("CAIXA C-10") fica.
  function fmtUnidade(u) {
    if (!u) return '';
    const nome = String(u).replace(/^\s*(\d+([.,]\d+)?)?\s*-/, '').trim();
    return nome ? 'Unid.: ' + nome : '';
  }

  // Devolve uma função que diz se uma chave ainda pode ser relatada: cada chave uma vez só
  // e no máximo `max` no total. Usada para não inundar o registro de erros quando o mesmo
  // erro se repete em loop no celular (MON-06).
  function criarLimitador(max) {
    const vistas = new Set();
    return function (chave) {
      const k = String(chave);
      if (vistas.has(k) || vistas.size >= max) return false;
      vistas.add(k);
      return true;
    };
  }

  // O que guardar de um card antes de a lista ser redesenhada (MAIS-02): se o painel "Mais campos"
  // estava aberto e quais campos têm texto diferente do que veio do cadastro. `campos` é uma lista
  // de { id, value, defaultValue } (o defaultValue de um input é o atributo value do HTML, ou seja,
  // o valor do cadastro). Devolve null quando não há nada a guardar.
  function rascunhoDoCard(campos, aberto) {
    const valores = {};
    (campos || []).forEach((c) => {
      if (c && c.id && String(c.value) !== String(c.defaultValue)) valores[c.id] = c.value;
    });
    if (!aberto && !Object.keys(valores).length) return null;
    return { aberto: !!aberto, valores };
  }

  // Pede passe novo quando o atual ainda é o crachá do Google (ou já tem mais de 1 dia).
  function precisaRenovar(sessao, agoraSeg) {
    if (!sessao || !sessao.token) return false;
    if (String(sessao.token).indexOf('s1|') !== 0) return true;
    return Number(sessao.exp) - agoraSeg < 29 * 86400;
  }

  // Histórico do item em texto, para o aviso na tela.
  function textoHistorico(lista) {
    if (!lista || !lista.length) return 'Nenhuma alteração registrada para este item.';
    return lista.map(h => {
      const quem = String(h.usuario || '').split('@')[0] || 'desconhecido';
      const mudou = h.campo === 'Fotos' ? h.depois : (h.antes || '(vazio)') + ' → ' + (h.depois || '(vazio)');
      return h.quando + ' · ' + quem + '\n' + h.campo + ': ' + mudou;
    }).join('\n\n');
  }

  // Quanto tempo já se espera, em texto curto para o indicador de carga (CARGA-02).
  // Menos de 3 s não mostra nada (evita piscar); depois "5 s" e, a partir de 60 s, "1 min 05 s".
  function rotuloEspera(segundos) {
    const s = Math.floor(Number(segundos) || 0);
    if (s < 3) return '';
    if (s < 60) return s + ' s';
    return Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s';
  }

  const api = { rotuloEspera, textoHistorico, precisaRenovar, natCmp, normCod, norm, escapeRe_, fmtDate, ymd, esc, fmtDateTime, fmtUnidade, criarLimitador, rascunhoDoCard };

  // No navegador: vira global, como era antes. No Node: vira export.
  Object.assign(global, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
