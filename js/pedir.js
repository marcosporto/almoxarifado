/* Tela do solicitante — feature requisicao-solicitante (modelo C: blocos).
 * Quem tem o perfil "Solicitante" vê só isto: monta o pedido, encaminha e acompanha.
 * Script comum: usa as funções e variáveis globais do index.html em tempo de execução.
 */
let pedirDados = null;          // { rows, favoritos, pedidos } como veio do servidor; null = modo almoxarifado
let pedirSel = null;            // item escolhido, ainda sem adicionar
let pedirLote = [];             // [{ it, qtd }]
let pedirAba = 'pedir';         // 'pedir' | 'meus'

const pedirEl = id => document.getElementById(id);
const pedirEmail = () => (session && session.email) || '';
const pedirItem = codigo => pedirDados.rows.find(i => i.codigo === codigo);

/* ---------- Entrar e sair do modo ---------- */
async function entrarPedir_(dados) {
  const primeira = !pedirDados;
  pedirDados = { rows: dados.rows || [], favoritos: dados.favoritos || [], pedidos: dados.pedidos || [] };
  await idbPut('kv', Object.assign({ k: 'pedirSnap:' + pedirEmail() }, pedirDados));
  document.body.classList.add('pedindo');
  abriu_();
  pedirEl('loading').style.display = 'none';
  if (primeira) {
    const r = (await idbGet('kv', 'pedidoRascunho:' + pedirEmail())) || {};
    pedirLote = (r.lote || []).filter(l => pedirItem(l.codigo)).map(l => ({ it: pedirItem(l.codigo), qtd: l.qtd }));
    pedirSel = null; pedirAba = 'pedir';
    pedirEl('pedir-busca').value = ''; pedirEl('pedir-res').innerHTML = ''; pedirEl('pedir-qtd').value = '';
  }
  await renderPedir_();
  // só ao entrar: chamar a cada atualização repetiria sem parar se um envio ficasse preso
  if (primeira && (await idbAll('queue')).some(o => o.dono === pedirEmail())) syncNow();
}
function sairPedir_() {
  pedirDados = null; pedirLote = []; pedirSel = null;
  document.body.classList.remove('pedindo');
}
// Depois de sincronizar: busca de novo a situação dos pedidos.
async function pedirAtualizar_() {
  try {
    const res = await fetch(scriptUrl + '?token=' + encodeURIComponent(authToken()), { method: 'GET' });
    const json = await res.json();
    if (json.ok && json.perfil === 'solicitante') await entrarPedir_(json);
    else await renderPedir_();
  } catch (e) { await renderPedir_(); }
}

/* ---------- Montar o pedido ---------- */
// Guardado no aparelho por conta, para não perder a lista ao fechar o app.
function pedirGuardar_() {
  return idbPut('kv', { k: 'pedidoRascunho:' + pedirEmail(), lote: pedirLote.map(l => ({ codigo: l.it.codigo, qtd: l.qtd })) });
}
function pedirBuscar() {
  const q = norm(pedirEl('pedir-busca').value), box = pedirEl('pedir-res');
  box.innerHTML = !q ? '' : searchFilter_(pedirDados.rows, q).slice(0, 8).map(it =>
    '<div class="pick-item">' + fotoCartao_(it, 'saida-foto') + '<div class="pk-body"><div class="pk-desc">' + esc(it.descricao) + '</div><div class="pk-qty">Cód. ' + esc(it.codigo) + '</div></div>'
    + '<button type="button" class="btn btn-green" style="padding:8px 12px" data-act="pedirSel" data-codigo="' + esc(it.codigo) + '">Escolher</button></div>').join('')
    || '<div class="pk-qty" style="margin-bottom:8px">Nada encontrado.</div>';
}
function pedirEscolher(codigo) {
  pedirSel = pedirItem(codigo) || null;
  pedirEl('pedir-busca').value = ''; pedirEl('pedir-res').innerHTML = '';
  renderPedirSel_();
}
function renderPedirSel_() {
  const it = pedirSel;
  if (!it) { pedirEl('pedir-sel').innerHTML = ''; return; }
  const fav = pedirDados.favoritos.includes(it.codigo);
  pedirEl('pedir-sel').innerHTML = '<div class="saida-escolhido">' + fotoCartao_(it, 'saida-foto')
    + '<div class="pk-body"><div class="pk-desc">' + esc(it.descricao) + '</div><div class="pk-qty">Cód. ' + esc(it.codigo) + (it.unidade ? ' · ' + esc(it.unidade) : '') + '</div></div>'
    + '<button type="button" class="estrela' + (fav ? ' on' : '') + '" data-act="pedirFav" data-codigo="' + esc(it.codigo) + '" aria-pressed="' + fav + '" aria-label="Favorito">' + (fav ? '★' : '☆') + '</button></div>';
}
function pedirAdicionar() {
  if (!pedirSel) { alertDialog('Escolha o item na busca ou nos favoritos.', { title: 'Pedido' }); return false; }
  const qtd = Number(pedirEl('pedir-qtd').value);
  if (!isFinite(qtd) || qtd <= 0) { alertDialog('Informe uma quantidade válida.', { title: 'Pedido' }); return false; }
  try {
    pedirLote = somarLote(pedirLote, pedirSel, qtd);
    pedirSel = null; pedirEl('pedir-qtd').value = ''; pedirEl('pedir-qtd').blur();
    renderPedirSel_(); renderPedirLote_(); pedirAvisar_();
    pedirGuardar_();
  } catch (e) {
    reportarErro_('pedido', e.message, e.stack);
    alertDialog('Não consegui adicionar: ' + e.message, { title: 'Pedido' });
    return false;
  }
  return true;
}
// O item entra na lista lá embaixo: o botão confirma que entrou.
function pedirAvisar_() {
  const b = pedirEl('pedir-add');
  b.textContent = '✓ Adicionado';
  clearTimeout(pedirAvisar_.t);
  pedirAvisar_.t = setTimeout(() => { b.textContent = 'Adicionar ao pedido'; }, 1500);
}
function pedirTirar(i) { pedirLote.splice(Number(i), 1); pedirGuardar_(); renderPedirLote_(); }
function renderPedirLote_() {
  pedirEl('pedir-lote').innerHTML = pedirLote.map((l, i) =>
    '<div class="pick-item">' + fotoCartao_(l.it, 'saida-foto') + '<div class="pk-body"><div class="pk-desc">' + esc(l.it.descricao) + '</div><div class="pk-qty">Cód. ' + esc(l.it.codigo) + '</div></div>'
    + '<span class="pk-n">' + esc(l.qtd) + '</span><button type="button" class="pk-del" data-act="pedirTirar" data-i="' + i + '" title="Tirar do pedido">' + ICON_TRASH + '</button></div>').join('')
    || '<div class="pk-qty">Nenhum item ainda.</div>';
  pedirEl('pedir-lote-titulo').textContent = '2 · Itens do pedido' + (pedirLote.length ? ' (' + pedirLote.length + ')' : '');
}
async function pedirFavoritar(codigo) {
  const favorito = !pedirDados.favoritos.includes(codigo);
  pedirDados.favoritos = favorito ? pedirDados.favoritos.concat(codigo) : pedirDados.favoritos.filter(c => c !== codigo);
  await enqueue({ type: 'favorito', codigo, favorito, dono: pedirEmail(), trava: 'fav:' + codigo });
  await idbPut('kv', Object.assign({ k: 'pedirSnap:' + pedirEmail() }, pedirDados));
  renderPedirSel_(); renderPedirFavoritos_();
  syncNow();
}
function renderPedirFavoritos_() {
  const itens = pedirDados.favoritos.map(pedirItem).filter(Boolean);
  pedirEl('pedir-favs').innerHTML = itens.map(it =>
    '<button type="button" class="fav" data-act="pedirSel" data-codigo="' + esc(it.codigo) + '">' + fotoCartao_({ imagens: it.imagens }, 'saida-foto').replace(' data-act="openImg"', '')
    + '<span>' + esc(it.descricao) + '</span></button>').join('')
    || '<div class="pk-qty">Toque na ☆ de um item para ele ficar aqui.</div>';
}
async function pedirEncaminhar() {
  if (pedirSel || pedirEl('pedir-qtd').value.trim() !== '') { if (!pedirAdicionar()) return; }
  if (!pedirLote.length) { alertDialog('Adicione pelo menos um item.', { title: 'Pedido' }); return; }
  if (!await confirmDialog('Encaminhar o pedido com ' + pedirLote.length + ' item(ns) ao almoxarifado?', { title: 'Encaminhar pedido', okText: 'Encaminhar' })) return;
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const req = 'P' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds())
    + Math.random().toString(36).slice(2, 4).toUpperCase();
  await enqueue({ type: 'pedido', req, itens: pedirLote.map(l => ({ codigo: l.it.codigo, quantidade: l.qtd })), dono: pedirEmail(), trava: 'ped:' + req });
  pedirLote = []; await pedirGuardar_();
  pedirAba = 'meus'; await renderPedir_();
  syncNow();
}

/* ---------- Meus pedidos ---------- */
const PEDIDO_SITUACAO = { 'Aberta': 'Aguardando o almoxarifado', 'Em separação': 'Em separação', 'Concluída': 'Pronto', 'Cancelada': 'Cancelado pelo almoxarifado' };
async function renderPedirMeus_() {
  const fila = (await idbAll('queue')).filter(o => o.type === 'pedido' && o.dono === pedirEmail());
  const enviados = pedirDados.pedidos;
  const pendentes = fila.filter(o => !enviados.some(r => r.req === o.req))
    .map(o => ({ req: o.req, situacao: 'Aguardando internet para enviar', itens: o.itens }));
  pedirEl('pedir-meus').innerHTML = pendentes.concat(enviados).map(r =>
    '<section class="saida-bloco"><h3' + (r.situacao === 'Cancelada' ? ' style="color:var(--vermelho)"' : '') + '>' + esc(PEDIDO_SITUACAO[r.situacao] || r.situacao) + '</h3><div class="pk-qty" style="margin-bottom:6px">' + esc(r.req) + (r.criadaEm ? ' · ' + esc(r.criadaEm) : '') + '</div>'
    + r.itens.map(i => {
      const it = pedirItem(i.codigo), falta = i.entregue != null && i.entregue < i.quantidade;
      return '<div class="pick-item">' + fotoCartao_(it, 'saida-foto') + '<div class="pk-body"><div class="pk-desc">' + esc(it ? it.descricao : i.codigo) + '</div>'
        + '<div class="pk-qty' + (falta ? ' falta' : '') + '">' + (i.entregue == null ? 'Pedido: ' + esc(i.quantidade) : 'Entregue ' + esc(i.entregue) + ' de ' + esc(i.quantidade)) + '</div></div></div>';
    }).join('') + '</section>').join('')
    || '<p class="hint">Você ainda não fez nenhum pedido.</p>';
}
async function renderPedir_() {
  if (!pedirDados) return;
  const meus = pedirAba === 'meus';
  pedirEl('pedir-montar').hidden = meus; pedirEl('pedir-meus').hidden = !meus; pedirEl('pedir-rodape').hidden = meus;
  pedirEl('pedir-aba-pedir').classList.toggle('on', !meus); pedirEl('pedir-aba-meus').classList.toggle('on', meus);
  pedirEl('pedir-nome').textContent = ((session && (session.name || session.email)) || '') + ' · ' + APP_VERSION;
  renderPedirSel_(); renderPedirFavoritos_(); renderPedirLote_();
  await renderPedirMeus_();
}
function pedirTrocarAba(aba) { pedirAba = aba; pedirEl('pedir-corpo').scrollTop = 0; if (aba === 'meus' && navigator.onLine) pedirAtualizar_(); else renderPedir_(); }
function pedirLer() {
  startScan(text => {
    const c = conferirLeitura(text, pedirDados.rows, []);
    if (c.item) pedirEscolher(c.item.codigo);
    else { pedirEl('pedir-busca').value = text.trim(); pedirBuscar(); }
  }, SCAN_TEXTS.busca);
}
function pedirLigar_() {
  bindClick('pedir', {
    openImg: d => openImg(d.url), pedirSel: d => pedirEscolher(d.codigo), pedirFav: d => pedirFavoritar(d.codigo), pedirTirar: d => pedirTirar(d.i)
  });
}
