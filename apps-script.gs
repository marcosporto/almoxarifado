/**
 * Almoxarifado UDESC — Backend Google Apps Script
 * ------------------------------------------------
 * Web App que serve como API JSON para o app de inventário (index.html).
 *
 * IMPLANTAÇÃO:
 *   1. Planilha > Extensões > Apps Script. Cole este arquivo.
 *   2. Implantar > Nova implantação > Tipo "App da Web".
 *        - Executar como: Eu
 *        - Quem tem acesso: Qualquer pessoa
 *   3. Copie a URL "/exec" e cole no app (botão ⚙️ Configurar).
 *
 * As colunas são mapeadas POR NOME do cabeçalho — a ordem pode mudar sem quebrar.
 * Se a planilha estiver vazia, os cabeçalhos são criados automaticamente.
 */

var SHEET_NAME = 'Estoque';
var IMAGE_FOLDER_NAME = 'Almoxarifado UDESC - Imagens';

// ====== Tratamento de foto por IA (via OpenRouter) — OPCIONAL, DESLIGADO por padrão ======
//
// ⚠️ LEIA ANTES DE LIGAR: modelos de imagem são GERADORES, não editores. Eles não editam a
// foto recebida — sintetizam uma nova inspirada nela — e por isso PODEM TROCAR O PRODUTO por
// uma versão parecida (uma caneta BIC Cristal específica voltou como outro modelo de caneta,
// com empunhadura de borracha). Como a foto serve para IDENTIFICAR a peça no almoxarifado,
// isso é um risco real, não um detalhe estético. Duas rodadas de ajuste de prompt não
// resolveram — a causa é a ferramenta, não o texto. Detalhes e alternativas (segmentação:
// Photoroom, remove.bg, BiRefNet): `.specs/features/tratamento-foto-ia/`.
//
// COMO LIGAR (Configurações do projeto > Propriedades do script):
//   TRATAR_FOTO         = sim                              (sem isso, nada é tratado)
//   OPENROUTER_API_KEY  = <sua chave do OpenRouter>
//   OPENROUTER_IMAGE_MODEL = <opcional; troca o modelo sem reimplantar>
// Para desligar: apague a propriedade TRATAR_FOTO (ou ponha qualquer coisa != 'sim').
//
// Por que OpenRouter e não a API do Google direto: a chamada direta ao modelo de IMAGEM do
// Gemini fica presa na cota do nível gratuito (HTTP 429 "free_tier_requests, limit: 0")
// mesmo com faturamento ativo e vinculado — bug conhecido do lado do Google, sem prazo de
// correção. O OpenRouter chama o MESMO modelo por outro caminho, com cobrança própria.
// (As palavras-chave por TEXTO seguem na API do Google direto: aquilo nunca falhou.)
//
// Em QUALQUER falha — desligado, sem chave, offline, erro da API — a foto ORIGINAL é salva.
// O app já envia a foto quadrada (1:1, ~1024px) desde a v33 — ver `compress()` no index.html.
var OPENROUTER_IMAGE_URL = 'https://openrouter.ai/api/v1/images';
var OPENROUTER_IMAGE_MODEL = 'google/gemini-2.5-flash-image';
// ORDEM IMPORTA: a fidelidade ao item vem PRIMEIRO e a tarefa é enquadrada como RETOQUE de
// fotografia, não geração de imagem. Pedir "recomponha/amplie" logo de cara fazia o modelo
// REDESENHAR o produto. Mitiga o problema, mas NÃO o elimina — ver o aviso acima.
var PROMPT_TRATAMENTO = [
  'This is a PHOTO RETOUCHING task on a real photograph, NOT an image generation task.',
  'The item shown is a specific physical product in a warehouse inventory, and the photo',
  'exists so a worker can identify that exact piece.',
  'ABSOLUTE RULE, more important than anything else below: the product itself is untouchable.',
  'Preserve the real photographed object exactly as it appears — its exact shape, silhouette,',
  'proportions, colors, materials, texture, imperfections, scratches and signs of wear.',
  'Preserve every brand name, logo, label, printed text, number and symbol exactly as',
  'photographed: same wording, same lettering, same position, same size.',
  'Never redraw, repaint, restyle, straighten, clean, repair, complete or beautify the product.',
  'Never substitute it with a similar, generic, newer or idealized version of the same kind of',
  'object. If a part of the item is hidden, cropped, dirty or out of focus, leave it exactly',
  'that way — never invent or reconstruct what is not visible.',
  'You may ONLY change what surrounds the product, as follows.',
  'Remove the background and replace it with a pure-white background that fills the entire',
  'square frame edge to edge, with no border, frame, vignette or colored margin.',
  'Light the product like a professional studio still life: one large, soft, diffused light',
  'source placed above and slightly in front of the item, on a seamless white surface. That',
  'lighting naturally produces a very faint contact shadow exactly where the base of the',
  'product touches the surface — a narrow, soft-edged pool of very light grey that hugs the',
  'bottom of the item and fades out smoothly within a short distance.',
  'That shadow must be extremely subtle and almost white — it only grounds the object, it is',
  'never a feature of the image. It must NOT be a dark or muddy grey blob, a smudge or smear,',
  'a hard-edged shape, a long shadow cast off to one side, a shadow detached from the product,',
  'or a mirror reflection.',
  'FRAMING — crop tightly. Crop in close on the ORIGINAL pixels of the photographed product so',
  'that it is centered and FILLS the square frame: its longest dimension must span about 90% of',
  'the frame width, leaving only a thin white margin on the sides and a little room for the',
  'contact shadow underneath. A result where the product sits small in the middle of a large',
  'empty white area is WRONG — crop closer until the product dominates the frame.',
  'This is strictly a CROP: you are choosing a tighter rectangle around the existing product and',
  'scaling it up. Cropping closer must NEVER mean redrawing, restyling or re-rendering the item —',
  'the pixels stay the ones photographed, only the framing changes.',
  'Adjust only global color balance and sharpness, and only enough to make the real details',
  'easier to read. Apart from the soft contact shadow, do not add, remove or invent anything.'
].join(' ');

// ====== Palavras-chave por IA (TEXTO) ======
// Chave em Configurações do projeto > Propriedades do script, na chave GEMINI_API_KEY
// (assim ela nunca aparece no index.html, que é público). Segue na API do Google direto:
// modelos de TEXTO não sofrem nem do bug de cota nem do problema de fidelidade que atingem
// o tratamento de foto.
var GEMINI_TEXT_MODEL = 'gemini-2.5-flash-lite';
// Prompt "ancorado": só expande o que está na descrição, nunca inventa dados.
var PROMPT_KW = [
  'Você recebe uma lista numerada de descrições de itens de almoxarifado.',
  'Para CADA item, gere de 4 a 10 palavras-chave (sinônimos, nome popular e categoria) que',
  'ajudem a encontrá-lo numa busca. Use português, tudo em minúsculas, separadas por vírgula.',
  'Baseie-se SOMENTE na descrição; não invente marca, modelo, voltagem, tamanho nem qualquer',
  'dado que não esteja escrito.',
  'Responda APENAS em JSON: um array de objetos no formato',
  '{"id": <numero>, "kw": "palavra1, palavra2, ..."}, repetindo o MESMO id de cada item.',
  'Itens:'
].join(' ');

// ====== Busca de item por foto (VISÃO) ======
// A pessoa aponta a câmera para um item, a IA diz em palavras o que está vendo, e o app
// procura essas palavras no cadastro com a pontuação do modo foto (ver js/search.js).
// Usa a MESMA GEMINI_API_KEY e o MESMO endpoint das palavras-chave: imagem entra como
// `inline_data` na entrada de um modelo de TEXTO. Confirmado na conta real em 2026-09-26
// (HTTP 200) — o bug de cota que travou o tratamento de foto atinge só os modelos que
// GERAM imagem, não os que a recebem. Ver .specs/features/busca-por-foto/.
// Modelo trocável sem reimplantar pela propriedade GEMINI_VISION_MODEL.
//
// Preço de referência do flash-lite (AI Studio, set/2026), usado só para a ESTIMATIVA de
// custo do _debugIA. Se a tabela do Google mudar, este número desatualiza — a contagem de
// tokens, que vem da própria resposta da API, continua correta de qualquer forma.
var GEMINI_USD_POR_MILHAO_ENTRADA = 0.10;
var GEMINI_USD_POR_MILHAO_SAIDA = 0.40;
// Prompt "ancorado", no mesmo espírito do PROMPT_KW: descreve o que ESTÁ na foto e cala a
// boca quando não sabe. Chutar "marca X" faria o app mostrar o item errado com confiança,
// que é pior que não achar nada.
var PROMPT_VISAO = [
  'Você recebe a foto de UM item de um almoxarifado (materiais de escritório, limpeza,',
  'manutenção, elétrica, hidráulica, ferramentas).',
  'Sua tarefa é dizer em PALAVRAS o que está na foto, para que um sistema de busca encontre',
  'esse item num cadastro de estoque.',
  'Baseie-se SOMENTE no que é visível. NÃO invente marca, modelo, voltagem, capacidade,',
  'medida nem material que você não consiga ver. Se não tiver certeza do que é o objeto,',
  'devolva os campos VAZIOS — não achar nada é melhor que apontar o item errado.',
  'Responda com UM ÚNICO objeto JSON, e nada além dele: nem texto antes, nem texto depois,',
  'nem um segundo objeto. O objeto tem exatamente três campos, todos string:',
  '"visto" = frase curta em português dizendo o que é, no máximo 8 palavras.',
  '"termos" = de 3 a 8 palavras de busca em português, minúsculas, separadas por espaço:',
  'o nome do objeto, sinônimos e nome popular, a categoria, e a cor quando ela ajudar a',
  'distinguir. Sem vírgula, sem artigo, sem plural desnecessário.',
  '"texto" = números, códigos e palavras IMPRESSAS que você consiga ler na etiqueta ou na',
  'embalagem, no máximo 6 palavras; deixe vazio se não houver nada legível.',
  'Quando não reconhecer o objeto, devolva esse mesmo único objeto com os três campos vazios.'
].join(' ');

// ====== Login com Google (autenticação) ======
// Client ID criado no Google Cloud (NÃO é secreto — também fica visível no index.html).
var CLIENT_ID = '768100742493-h1v8i5u47aip75rbcv52uvuej4o7v2mr.apps.googleusercontent.com';
// Aba que guarda a lista de e-mails que podem usar o app (coluna "E-mail").
var AUTORIZADOS_SHEET = 'Autorizados';

// Aba de staging para atualizar o estoque a partir da cópia do sistema do almoxarifado.
var IMPORTAR_SHEET = 'Importar';

// Definição canônica das colunas: chave interna (usada pelo app) -> rótulo na planilha.
// Padrão dos rótulos: nome descritivo em Português, "Grupo + Qualificador"
// (ex.: Estoque Sistema / Estoque Mínimo, Código Interno / Código de Barras).
// A ordem abaixo também é a ordem sugerida das colunas.
var COLUMNS = [
  { key: 'codigo',         label: 'Código Interno' },
  { key: 'codigoBarras',   label: 'Código de Barras' },
  { key: 'descricao',      label: 'Descrição' },
  { key: 'unidade',        label: 'Unidade de Distribuição' },
  { key: 'localizacao',    label: 'Localização' },
  { key: 'estoqueSistema', label: 'Estoque Sistema' },
  { key: 'estoqueFisico',  label: 'Conferido' },
  { key: 'diferenca',      label: 'Diferença' },
  { key: 'estoqueMinimo',  label: 'Estoque Mínimo' },
  { key: 'validade',       label: 'Data de Validade' },
  { key: 'diasAviso',      label: 'Dias para Aviso de Validade' },
  { key: 'observacoes',    label: 'Observações' },
  { key: 'palavrasChave',  label: 'Palavras-chave' },
  { key: 'inventariado',   label: 'Status do Inventário' },
  { key: 'conferidoPor',   label: 'Conferido por' },
  { key: 'situacao',       label: 'Situação' },
  { key: 'imagens',        label: 'Imagens' }
];
var HEADERS = COLUMNS.map(function (c) { return c.label; });

// { chaveCanonica: 'Rótulo padrão' }
function canonicalLabelByKey_() {
  var m = {};
  COLUMNS.forEach(function (c) { m[c.key] = c.label; });
  return m;
}

// ====== Dicionário de dados (fonte única dos textos) ======
// Explicação de cada coluna da aba "Estoque". Vira NOTA no cabeçalho da planilha
// (applyHeaderNotes_) e é espelhada em .specs/codebase/DATA-DICTIONARY.md.
// Formato: desc = o que é + quem/o que preenche; values = valores possíveis (opcional).
var COLUMN_DOCS = {
  codigo: {
    desc: 'Identificador único do item no almoxarifado (mesmo código do sistema oficial). ' +
      'O app usa esta coluna para casar as linhas na sincronização e na importação ' +
      '(zeros à esquerda são ignorados no casamento). Vem da carga/atualização de estoque; o app não a altera.'
  },
  codigoBarras: {
    desc: 'Código de barras impresso no produto. Preenchido pelo conferente no app ' +
      '(lendo com a câmera ou digitando). Usado na busca e na leitura por câmera.'
  },
  descricao: {
    desc: 'Nome do item, igual ao sistema oficial. Vem da carga/atualização de estoque. ' +
      'Usado na busca do app e nos lançamentos de consumo.'
  },
  unidade: {
    desc: 'Unidade de distribuição do item (ex.: unidade, caixa, pacote). Vem do sistema oficial.'
  },
  localizacao: {
    desc: 'Onde o item fica fisicamente (ex.: prateleira, gaveta). Preenchido pelo conferente no app. ' +
      'Usado no filtro por QR Code e para ordenar a rota da lista de separação (ordem alfanumérica natural).'
  },
  estoqueSistema: {
    desc: 'Quantidade segundo o sistema oficial. Vem da carga inicial ou do menu ' +
      '"🔄 Almoxarifado → Atualizar estoque". Vira 0 quando o item some da cópia do sistema ' +
      '(e a coluna Situação recebe "Sem estoque").'
  },
  estoqueFisico: {
    desc: 'Quantidade contada fisicamente pelo conferente no app (botão Confirmar do item).'
  },
  diferenca: {
    desc: 'Conferido − Estoque Sistema. Calculada automaticamente pelo backend quando o item é ' +
      'confirmado como inventariado (negativo = falta, positivo = sobra). Não editar à mão.'
  },
  estoqueMinimo: {
    desc: 'Quantidade mínima desejada. Abaixo disso o app destaca o item com borda vermelha. ' +
      'Preenchido pelo conferente no app.'
  },
  validade: {
    desc: 'Data de validade do item (exibida como dd/MM/aaaa). Preenchida pelo conferente no app. ' +
      'Gera o alerta laranja junto com "Dias para Aviso de Validade".'
  },
  diasAviso: {
    desc: 'Quantos dias antes da validade o app começa a avisar (etiqueta laranja no card). ' +
      'Preenchido pelo conferente no app.'
  },
  observacoes: {
    desc: 'Texto livre do conferente sobre o item. Preenchido no app.'
  },
  palavrasChave: {
    desc: 'Sinônimos/apelidos do item usados pela busca do app (minúsculas, separados por vírgula). ' +
      'Gerados em lote pela IA (menu "🔄 Almoxarifado → Gerar palavras-chave (IA)") e ' +
      'também editáveis à mão.'
  },
  inventariado: {
    desc: 'Indica se o conferente já confirmou a contagem deste item no app. ' +
      'Preenchido pelo app ao Confirmar; a atualização de estoque marca "Não" em itens novos.',
    values: 'Sim / Não (valores antigos aceitos: true, sim, 1, inventariado)'
  },
  conferidoPor: {
    desc: 'E-mail de quem confirmou o inventário do item (login com Google). ' +
      'Gravado automaticamente pelo backend ao Confirmar.'
  },
  situacao: {
    desc: 'Situação do item em relação à última atualização de estoque. Preenchida automaticamente ' +
      'pelo menu "🔄 Almoxarifado → Atualizar estoque".',
    values: '"Sem estoque" (item sumiu da cópia do sistema) ou vazio (normal)'
  },
  imagens: {
    desc: 'Links das fotos do item no Google Drive, separados por vírgula. ' +
      'Gravados automaticamente pelo app ao enviar fotos. Não editar à mão.'
  }
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    // Compatibilidade: usa a primeira aba que não seja de sistema e a renomeia para "Estoque".
    // Nunca as abas de sistema: renomear a "Autorizados" trancaria todo mundo fora do app.
    var sistema = [CONSUMO_SHEET, AUTORIZADOS_SHEET, IMPORTAR_SHEET, ERROS_SHEET, HISTORICO_SHEET, SEP_REQ_SHEET, SEP_ITENS_SHEET, FAV_SHEET]
      .concat(Object.keys(NOMES_ABAS).map(function (k) { return NOMES_ABAS[k]; }));
    var all = ss.getSheets();
    for (var i = 0; i < all.length; i++) {
      if (sistema.indexOf(all[i].getName()) < 0) { sheet = all[i]; break; }
    }
    if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
    if (sheet.getName() !== SHEET_NAME) sheet.setName(SHEET_NAME);
  }
  // Garante cabeçalhos se a planilha estiver vazia
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
    formatValidadeColumn_(sheet);
  } else {
    ensureColumns_(sheet);
  }
  // Dicionário de dados: nota explicativa em cada cabeçalho (lê o cabeçalho DEPOIS do
  // ensureColumns_, para colunas recém-criadas já saírem com nota)
  var headerRow = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  applyHeaderNotes_(sheet, estoqueNotesByIndex_(headerRow));
  return sheet;
}

// Acrescenta ao cabeçalho qualquer coluna nova que ainda não exista
// (planilhas antigas não têm as colunas de imagens/observações/status etc.)
var WANT_KEYS = ['codigoBarras', 'localizacao', 'diferenca', 'estoqueMinimo', 'validade',
                 'diasAviso', 'observacoes', 'palavrasChave', 'inventariado', 'conferidoPor', 'situacao', 'imagens'];
function ensureColumns_(sheet) {
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var col = buildColMap_(headers);
  var labels = canonicalLabelByKey_();
  var toAdd = [];
  WANT_KEYS.forEach(function (k) {
    if (col[k] === undefined) toAdd.push(labels[k]);
  });
  if (toAdd.length) sheet.getRange(1, lastCol + 1, 1, toAdd.length).setValues([toAdd]);
}

// Formata a coluna de validade para exibir dd/MM/yyyy na planilha
function formatValidadeColumn_(sheet) {
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var col = buildColMap_(headers);
  if (col.validade === undefined) return;
  var n = Math.max(sheet.getMaxRows() - 1, 1);
  sheet.getRange(2, col.validade + 1, n, 1).setNumberFormat('dd/MM/yyyy');
}

// normaliza um texto de cabeçalho: minúsculo, sem acento, sem espaços extras
function norm_(s) {
  return String(s == null ? '' : s)
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// alias normalizado -> chave canônica do nosso modelo.
// Aceita nomes antigos e novos para não quebrar planilhas já existentes.
function aliases_() {
  return {
    'codigo interno': 'codigo',
    'codigo': 'codigo',
    'codigo do item': 'codigo',
    'codigo de barras': 'codigoBarras',
    'descricao': 'descricao',
    'unidade': 'unidade',
    'unidade de medida': 'unidade',
    'unidade de distribuicao': 'unidade',
    'localizacao': 'localizacao',
    'estoque sistema': 'estoqueSistema',
    'estoque no sistema': 'estoqueSistema',
    'estoque fisico': 'estoqueFisico',
    'estoque fisico/encontrado': 'estoqueFisico',
    'conferido': 'estoqueFisico',
    'estoque conferido': 'estoqueFisico',
    'diferenca': 'diferenca',
    'estoque minimo': 'estoqueMinimo',
    'data validade': 'validade',
    'data de validade': 'validade',
    'dias aviso validade': 'diasAviso',
    'dias de aviso previo de validade': 'diasAviso',
    'dias para aviso de validade': 'diasAviso',
    'dias de aviso de validade': 'diasAviso',
    'observacoes': 'observacoes',
    'palavras-chave': 'palavrasChave',
    'palavras chave': 'palavrasChave',
    'palavra-chave': 'palavrasChave',
    'apelidos': 'palavrasChave',
    'apelido': 'palavrasChave',
    'status inventario': 'inventariado',
    'status de inventario': 'inventariado',
    'status do inventario': 'inventariado',
    'conferido por': 'conferidoPor',
    'situacao': 'situacao',
    'imagens': 'imagens'
  };
}

// Mapa { chaveCanonica: indiceColuna(0-based) } a partir da linha de cabeçalho real
function buildColMap_(headerRow) {
  var aliases = aliases_();
  var map = {};
  headerRow.forEach(function (h, i) {
    var key = aliases[norm_(h)];
    if (key && map[key] === undefined) map[key] = i;
  });
  return map;
}

// Monta o texto da nota a partir de uma entrada do dicionário ({ desc, values? })
function noteTextFromDoc_(doc) {
  if (!doc || !doc.desc) return '';
  return doc.values ? doc.desc + '\n\nValores possíveis: ' + doc.values : doc.desc;
}

// Aplica as notas explicativas nos cabeçalhos (dicionário de dados visível na planilha).
// notesByIndex: { indiceColuna(0-based): 'texto da nota' }.
// Idempotente: sobrescreve sempre com o texto atual do código, mas só REGRAVA quando o
// texto mudou (getNotes é 1 leitura em lote; em regime estável não há nenhuma escrita).
// Nota é recurso secundário: qualquer falha é engolida — nunca derruba doGet/doPost.
function applyHeaderNotes_(sheet, notesByIndex) {
  try {
    var lastCol = sheet.getLastColumn();
    if (!lastCol) return;
    var current = sheet.getRange(1, 1, 1, lastCol).getNotes()[0];
    Object.keys(notesByIndex).forEach(function (k) {
      var i = Number(k);
      if (!(i >= 0 && i < lastCol)) return;
      var text = notesByIndex[k] || '';
      if (!text || current[i] === text) return;
      // try/catch por coluna: uma falha pontual não impede as demais notas
      try { sheet.getRange(1, i + 1).setNote(text); } catch (e) {}
    });
  } catch (e) {}
}

// { indice: nota } da aba Estoque — colunas reconhecidas via buildColMap_ (1ª ocorrência;
// duplicatas e colunas desconhecidas ficam sem nota, mesma regra do mapeamento).
function estoqueNotesByIndex_(headerRow) {
  var col = buildColMap_(headerRow);
  var notes = {};
  Object.keys(COLUMN_DOCS).forEach(function (key) {
    if (col[key] !== undefined) notes[col[key]] = noteTextFromDoc_(COLUMN_DOCS[key]);
  });
  return notes;
}

// Textos da aba Importar. Chave = rótulo aceito no cabeçalho colado (ver buildImportColMap_).
// Colunas não listadas aqui são ignoradas pela mesclagem — a nota diz isso explicitamente.
var IMPORTAR_DOCS = {
  'Código': {
    desc: 'OBRIGATÓRIA. Código Interno do item no sistema oficial — é por ele que a mesclagem ' +
      'casa cada linha com a aba Estoque (zeros à esquerda são ignorados: 018937001 casa com ' +
      '18937001). Sem esta coluna a mesclagem se recusa a rodar. ' +
      'Aceita também o rótulo "Código Interno".'
  },
  'Quantidade': {
    desc: 'OBRIGATÓRIA. Quantidade do item segundo o sistema oficial; vai para a coluna ' +
      '"Estoque Sistema" da aba Estoque. Aceita número no formato brasileiro ("1.234,00"). ' +
      'Sem esta coluna a mesclagem se recusa a rodar. Aceita também o rótulo "Estoque Sistema".'
  },
  'Descrição': {
    desc: 'Opcional. Atualiza a Descrição do item na aba Estoque. Se vier vazia, a descrição ' +
      'que já estava lá é preservada.'
  },
  'Unidade de Distribuição': {
    desc: 'Opcional. Atualiza a Unidade do item na aba Estoque. Se vier vazia, a que já ' +
      'estava lá é preservada. Aceita também o rótulo "Unidade".'
  }
};

// { indice: nota } da aba Importar — mesmo casamento de rótulos usado por buildImportColMap_.
function importarNotesByIndex_(headerRow) {
  var impCol = buildImportColMap_(headerRow);
  var porChave = {
    codigo: IMPORTAR_DOCS['Código'],
    estoqueSistema: IMPORTAR_DOCS['Quantidade'],
    descricao: IMPORTAR_DOCS['Descrição'],
    unidade: IMPORTAR_DOCS['Unidade de Distribuição']
  };
  var notes = {};
  Object.keys(porChave).forEach(function (k) {
    if (impCol[k] !== undefined) notes[impCol[k]] = noteTextFromDoc_(porChave[k]);
  });
  return notes;
}

// { indice: nota } da aba Consumo — casamento por rótulo normalizado (Consumo não usa aliases)
function consumoNotesByIndex_(headerRow) {
  var byNorm = {};
  Object.keys(CONSUMO_DOCS).forEach(function (label) {
    byNorm[norm_(label)] = noteTextFromDoc_(CONSUMO_DOCS[label]);
  });
  var notes = {};
  headerRow.forEach(function (h, i) {
    var text = byNorm[norm_(h)];
    if (text && notes[i] === undefined) notes[i] = text;
  });
  return notes;
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function toBool_(v) {
  if (v === true) return true;
  var s = norm_(v);
  return s === 'true' || s === 'sim' || s === '1' || s === 'inventariado';
}

// Converte o valor da célula para ISO (yyyy-MM-dd) — formato que o app usa internamente
// no <input type="date">. A planilha continua EXIBINDO dd/MM/yyyy (formato de célula).
function isoDate_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v)) {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  var s = String(v).trim();
  var dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);   // dd/MM/yyyy (texto) -> ISO
  if (dmy) return dmy[3] + '-' + dmy[2] + '-' + dmy[1];
  return s; // assume já estar em 'yyyy-MM-dd'
}

// 'yyyy-MM-dd' (vindo do app) -> objeto Date (meio-dia evita desvio de fuso horário)
function parseYmd_(s) {
  var m = String(s == null ? '' : s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
}

/* ------------------------------------------------------------------ */
/* Autenticação — Login com Google                                    */
/* ------------------------------------------------------------------ */

// Valida o "crachá" (ID token) com o Google e confirma que foi emitido para
// ESTE app (aud) e que não expirou. Devolve { email, name } ou lança erro.
// Usa cache para não chamar o Google a cada requisição (a doc do Google não
// recomenda o tokeninfo para volume alto; o cache resolve isso aqui).
function verifyToken_(token) {
  token = String(token || '');
  if (!token) throw new Error('unauthorized');
  if (token.indexOf('s1|') === 0) return verificarSessao_(token);   // passe do próprio app

  var cache = CacheService.getScriptCache();
  // Chave = hash do token INTEIRO. Antes eram só os últimos 48 caracteres: qualquer texto
  // que terminasse igual passava como aquele usuário enquanto o cache valesse.
  var dig = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token, Utilities.Charset.UTF_8);
  var ckey = 'tok_' + Utilities.base64EncodeWebSafe(dig);
  var hit = cache.get(ckey);
  if (hit) return JSON.parse(hit);

  var url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token);
  var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) throw new Error('unauthorized');

  var info = JSON.parse(resp.getContentText());
  if (info.aud !== CLIENT_ID) throw new Error('unauthorized');           // emitido para outro app
  if (info.iss !== 'accounts.google.com' && info.iss !== 'https://accounts.google.com')
    throw new Error('unauthorized');                                       // não foi o Google
  if (String(info.email_verified) !== 'true') throw new Error('unauthorized'); // e-mail não confirmado
  var restante = Math.floor(Number(info.exp) - Date.now() / 1000);
  if (!(restante > 0)) throw new Error('unauthorized');                    // expirado

  var user = { email: String(info.email || '').toLowerCase(), name: String(info.name || '') };
  if (!user.email) throw new Error('unauthorized');

  // até 5 minutos, mas nunca além da validade do próprio token
  cache.put(ckey, JSON.stringify(user), Math.min(300, restante));
  return user;
}

/* Sessão do app — o crachá do Google vence em ~1 h. Depois do login o app troca o crachá por um
 * passe assinado aqui, válido por SESSAO_DIAS e renovado a cada uso. A aba Autorizados continua
 * sendo conferida em TODA requisição; apagar SESSAO_SEGREDO derruba todas as sessões.
 * Formato: s1|validade|e-mail|nome|assinatura */
var SESSAO_DIAS = 30;

function assinarSessao_(dados) {
  var props = PropertiesService.getScriptProperties();
  var segredo = props.getProperty('SESSAO_SEGREDO');
  if (!segredo) {
    segredo = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SESSAO_SEGREDO', segredo);
  }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(dados, segredo, Utilities.Charset.UTF_8));
}

function criarSessao_(user) {
  var exp = Math.floor(Date.now() / 1000) + SESSAO_DIAS * 86400;
  var dados = ['s1', exp, encodeURIComponent(user.email), encodeURIComponent(user.name || '')].join('|');
  return { ok: true, sessao: dados + '|' + assinarSessao_(dados), exp: exp };
}

function verificarSessao_(token) {
  var p = token.split('|');
  if (p.length !== 5 || p[4] !== assinarSessao_(p.slice(0, 4).join('|'))) throw new Error('unauthorized');
  if (!(Number(p[1]) > Date.now() / 1000)) throw new Error('unauthorized');
  return { email: decodeURIComponent(p[2]), name: decodeURIComponent(p[3]) };
}

// Confere se o e-mail está na aba "Autorizados" (coluna E-mail).
function isAuthorized_(email) {
  var sheet = aba_(SpreadsheetApp.getActiveSpreadsheet(), AUTORIZADOS_SHEET);
  if (!sheet) return false;
  var last = sheet.getLastRow();
  if (last < 2) return false;
  var vals = sheet.getRange(2, 1, last - 1, 1).getValues();
  var alvo = norm_(email);
  for (var i = 0; i < vals.length; i++) {
    if (norm_(vals[i][0]) === alvo) return true;
  }
  return false;
}

// Guarda: valida o crachá E confirma a autorização. Devolve { email, name }
// ou lança 'unauthorized' (crachá inválido) / 'forbidden' (fora da lista).
function requireAuth_(token) {
  var user = verifyToken_(token);
  if (!isAuthorized_(user.email)) throw new Error('forbidden');
  return user;
}

// Coluna "Perfil" da aba de autorizados: só a célula VAZIA dá acesso completo (USO-02). Qualquer
// texto, mesmo escrito errado ("Solicitnte"), é solicitante: um erro de digitação não abre o app todo.
function perfil_(email) {
  var sheet = aba_(SpreadsheetApp.getActiveSpreadsheet(), AUTORIZADOS_SHEET);
  if (!sheet || sheet.getLastRow() < 2 || sheet.getLastColumn() < 2) return '';
  var vals = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  var alvo = norm_(email);
  for (var i = 0; i < vals.length; i++) {
    if (norm_(vals[i][0]) === alvo && String(vals[i][1]).trim()) return 'solicitante';
  }
  return '';
}

/* ------------------------------------------------------------------ */
/* doGet — devolve todas as linhas                                    */
/* ------------------------------------------------------------------ */

function doGet(e) {
  try {
    var p = (e && e.parameter) ? e.parameter : {};
    var quem = requireAuth_(p.token);            // bloqueia leitura sem crachá válido + autorizado
    // REQ-02: o solicitante não lê estoque, consumo, histórico nem pedidos dos outros.
    if (perfil_(quem.email) === 'solicitante') {
      if (p.action) return jsonOut_({ ok: false, error: 'Ação não permitida para o seu perfil.' });
      return jsonOut_(catalogoSolicitante_(quem.email));
    }
    if (p.action === 'consumo') return jsonOut_(getConsumo_());
    if (p.action === 'historico') return jsonOut_(getHistorico_(p.codigo));
    if (p.action === 'separacoes') return jsonOut_(getSeparacoes_());
    var sheet = getSheet_();
    var values = sheet.getDataRange().getValues();
    if (values.length < 1) return jsonOut_({ ok: true, rows: [], ambiente: ambiente_() });

    var col = buildColMap_(values[0]);
    var rows = [];

    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var codigo = col.codigo !== undefined ? row[col.codigo] : '';
      if (codigo === '' || codigo === null) continue; // pula linhas vazias

      var imagensRaw = col.imagens !== undefined ? String(row[col.imagens] || '') : '';
      rows.push({
        rowIndex: r + 1,
        codigo: String(codigo),
        codigoBarras: col.codigoBarras !== undefined ? String(row[col.codigoBarras] || '') : '',
        descricao: col.descricao !== undefined ? String(row[col.descricao] || '') : '',
        unidade: col.unidade !== undefined ? String(row[col.unidade] || '') : '',
        localizacao: col.localizacao !== undefined ? String(row[col.localizacao] || '') : '',
        estoqueSistema: col.estoqueSistema !== undefined ? Number(row[col.estoqueSistema]) || 0 : 0,
        estoqueFisico: col.estoqueFisico !== undefined && row[col.estoqueFisico] !== '' ? Number(row[col.estoqueFisico]) : null,
        estoqueMinimo: col.estoqueMinimo !== undefined && row[col.estoqueMinimo] !== '' ? Number(row[col.estoqueMinimo]) : null,
        validade: col.validade !== undefined ? isoDate_(row[col.validade]) : '',
        diasAviso: col.diasAviso !== undefined && row[col.diasAviso] !== '' ? Number(row[col.diasAviso]) : null,
        observacoes: col.observacoes !== undefined ? String(row[col.observacoes] || '') : '',
        palavrasChave: col.palavrasChave !== undefined ? String(row[col.palavrasChave] || '') : '',
        inventariado: col.inventariado !== undefined ? toBool_(row[col.inventariado]) : false,
        imagens: imagensRaw ? imagensRaw.split(',').map(function (s) { return s.trim(); }).filter(String) : []
      });
    }
    return jsonOut_({ ok: true, rows: rows, count: rows.length, ambiente: ambiente_() });   // AMB-01
  } catch (err) {
    var tipoGet = classificarErro_(err);                     // MON-01/04
    if (tipoGet !== 'ignorar') {
      registrarErro_({ origem: 'servidor', acao: 'doGet ' + ((p && p.action) || 'estoque'),
        mensagem: String(err), detalhe: err && err.stack, avisar: tipoGet === 'avisar' });
    }
    return jsonOut_({ ok: false, error: String(err) });
  }
}

/* ------------------------------------------------------------------ */
/* doPost — despacha ações                                            */
/* ------------------------------------------------------------------ */

/**
 * Rode esta função UMA vez pelo editor (▶ Executar) para conceder a
 * permissão do Google Drive ao script e criar a pasta de imagens.
 * Aparece no seletor de funções por NÃO terminar com "_".
 */
function autorizarDrive() {
  var folder = getImageFolder_();
  Logger.log('Pasta pronta: ' + folder.getName() + ' (' + folder.getId() + ')');
}

/**
 * Rode UMA vez pelo editor (▶ Executar) ao ativar o LOGIN. Isso concede a permissão
 * de "acessar serviços externos" (necessária para conferir o crachá do Google) e
 * confirma que a aba "Autorizados" existe. Aprove a tela de permissão que aparecer.
 */
function autorizarLogin() {
  UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=teste', { muteHttpExceptions: true });
  var temAba = aba_(SpreadsheetApp.getActiveSpreadsheet(), AUTORIZADOS_SHEET) ? 'SIM' : 'NÃO (crie a aba!)';
  Logger.log('Login autorizado. Aba "Autorizados" encontrada: ' + temAba);
}

/**
 * Rode UMA vez pelo editor (▶ Executar) para aplicar o novo padrão de colunas a
 * uma planilha que JÁ tem dados. O que ela faz, sem apagar seus dados de itens:
 *   • renomeia os cabeçalhos para o padrão (casando pelo significado, não pela escrita);
 *   • remove a coluna legada "Estoque Real" (substituída pela coluna "Diferença");
 *   • cria colunas que faltarem (inclusive "Diferença") e formata a validade como dd/MM/yyyy.
 */
function padronizarPlanilha() {
  var sheet = getSheet_();

  // 1) Remove a coluna legada "Estoque Real" (a diferença agora fica na coluna "Diferença")
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  for (var i = headers.length - 1; i >= 0; i--) {
    if (norm_(headers[i]) === 'estoque real') sheet.deleteColumn(i + 1);
  }

  // 2) Renomeia os cabeçalhos para o padrão (casa pelo significado via alias)
  headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var aliases = aliases_();
  var labels = canonicalLabelByKey_();
  for (var c = 0; c < headers.length; c++) {
    var key = aliases[norm_(headers[c])];
    if (key && labels[key]) headers[c] = labels[key];
  }
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);

  // 3) Garante colunas faltantes e formata a validade
  ensureColumns_(sheet);
  formatValidadeColumn_(sheet);

  Logger.log('Planilha padronizada com sucesso.');
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = JSON.parse(e.postData.contents);
    var action = body.action || 'pushItem';

    var auth = requireAuth_(body.token);   // bloqueia gravação sem crachá válido + autorizado
    body._email = auth.email;              // e-mail do autor, para registrar autoria
    body._nome = auth.name;
    // REQ-02: lista do que o solicitante pode fazer; o resto é recusado aqui, antes de qualquer gravação.
    if (['sessao', 'pedidoCriar', 'favoritar', 'logErro'].indexOf(action) < 0 && perfil_(auth.email) === 'solicitante') {
      return jsonOut_({ ok: false, error: 'Ação não permitida para o seu perfil.' });
    }

    // Cria/renova o passe do app. Não toca na planilha, por isso fica fora do lock.
    if (action === 'sessao') return jsonOut_(criarSessao_(auth));

    // A busca por foto NÃO grava nada e a chamada à IA leva alguns segundos. Por isso ela
    // fica FORA do lock, e o waitLock só acontece depois daqui: segurar o lock durante uma
    // busca travaria a sincronização de todos os outros usuários enquanto a IA responde.
    if (action === 'buscarPorFoto') return jsonOut_(buscarPorFoto_(body));
    // Leitura da requisição por foto: também não grava nada.
    if (action === 'lerRequisicao') return jsonOut_(lerRequisicao_(body));
    // Relato de erro do app: só acrescenta uma linha na aba Erros, então também fica fora do lock.
    if (action === 'logErro') return jsonOut_(logErroApp_(body));
    // Foto: o tratamento por IA pode levar minutos. uploadImages_ pega o lock por conta
    // própria, só nos instantes em que lê e grava a planilha.
    if (action === 'uploadImages') return jsonOut_(uploadImages_(body));

    lock.waitLock(30000);
    if (action === 'pushItem')      return jsonOut_(pushItem_(body));
    if (action === 'deleteImage')   return jsonOut_(deleteImage_(body));
    if (action === 'addConsumo')    return jsonOut_(addConsumo_(body));
    if (action === 'deleteConsumo') return jsonOut_(deleteConsumo_(body));
    if (action === 'marcarEnviado') return jsonOut_(marcarEnviado_(body));
    if (action === 'pedidoCriar')       return jsonOut_(pedidoCriar_(body));
    if (action === 'favoritar')         return jsonOut_(favoritar_(body));
    if (action === 'separacaoCriar')    return jsonOut_(separacaoCriar_(body));
    if (action === 'separacaoAssumir')  return jsonOut_(separacaoAssumir_(body));
    if (action === 'separacaoMarcar')   return jsonOut_(separacaoMarcar_(body));
    if (action === 'separacaoConcluir') return jsonOut_(separacaoConcluir_(body));
    if (action === 'separacaoExcluir')  return jsonOut_(separacaoExcluir_(body));

    return jsonOut_({ ok: false, error: 'Ação desconhecida: ' + action });
  } catch (err) {
    var tipo = classificarErro_(err);                        // MON-01/04
    if (tipo !== 'ignorar') {
      registrarErro_({ origem: 'servidor', acao: action || '(corpo inválido)', mensagem: String(err),
        detalhe: err && err.stack, usuario: body && body._email, avisar: tipo === 'avisar' });
    }
    return jsonOut_({ ok: false, error: String(err) });
  } finally {
    // flush ANTES de soltar o lock: o Sheets agrupa as gravações e pode ainda não tê-las
    // aplicado; sem isto, a próxima requisição (ex.: 2ª foto do mesmo item) podia ler a
    // célula Imagens antiga e apagar o link que a 1ª acabou de gravar.
    try { SpreadsheetApp.flush(); } catch (e3) {}
    try { lock.releaseLock(); } catch (e2) {}
  }
}

// Localiza a linha (1-based) de um Código Interno
function findRowByCodigo_(sheet, col, codigo) {
  var alvo = norm_(codigo);
  var colVals = sheet.getRange(2, col.codigo + 1, Math.max(sheet.getLastRow() - 1, 0), 1).getValues();
  for (var i = 0; i < colVals.length; i++) {
    if (norm_(colVals[i][0]) === alvo) return i + 2;
  }
  return -1;
}

/**
 * Grava Físico / Observações / Status de inventário de um item.
 * body: { codigo, estoqueFisico, observacoes, inventariado }
 */
function pushItem_(body) {
  var sheet = getSheet_();
  var col = buildColMap_(sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]);
  if (col.codigo === undefined) return { ok: false, error: 'Coluna "Código Interno" não encontrada.' };

  var rowIndex = findRowByCodigo_(sheet, col, body.codigo);
  if (rowIndex < 0) return { ok: false, error: 'Código não encontrado: ' + body.codigo };

  var larguraLinha = sheet.getLastColumn();
  var linhaAntes = sheet.getRange(rowIndex, 1, 1, larguraLinha).getValues()[0];

  // grava cada campo SÓ se ele veio no corpo (atualização parcial)
  function setIf(key, colIdx, value) {
    if (colIdx !== undefined && body[key] !== undefined) {
      sheet.getRange(rowIndex, colIdx + 1).setValue(value);
    }
  }
  function numOrBlank(v) { return v === '' || v === null ? '' : Number(v); }

  if (col.estoqueFisico !== undefined && body.estoqueFisico !== undefined && body.estoqueFisico !== null && body.estoqueFisico !== '') {
    sheet.getRange(rowIndex, col.estoqueFisico + 1).setValue(Number(body.estoqueFisico));
  }
  // Campos de TEXTO: a célula vira texto ('@') antes de gravar. Sem isso o Sheets converte
  // "0012345678905" em número (some o zero; acima de 15 dígitos perde precisão), "3/4" em
  // data e "=..." em fórmula — inclusive fórmula que lê outros arquivos do dono.
  function setTexto(key, colIdx) {
    if (colIdx !== undefined && body[key] !== undefined) {
      var cel = sheet.getRange(rowIndex, colIdx + 1);
      cel.setNumberFormat('@');
      cel.setValue(String(body[key]));
    }
  }
  setTexto('codigoBarras', col.codigoBarras);
  setTexto('localizacao',  col.localizacao);
  setIf('estoqueMinimo', col.estoqueMinimo, numOrBlank(body.estoqueMinimo));
  setIf('diasAviso',    col.diasAviso,    numOrBlank(body.diasAviso));
  setTexto('observacoes',  col.observacoes);
  if (col.inventariado !== undefined && body.inventariado !== undefined) {
    sheet.getRange(rowIndex, col.inventariado + 1).setValue(body.inventariado ? 'Sim' : 'Não');
  }

  // Data de validade: grava como DATA real e exibe no padrão dd/MM/yyyy na planilha.
  if (col.validade !== undefined && body.validade !== undefined) {
    var celVal = sheet.getRange(rowIndex, col.validade + 1);
    var dataVal = parseYmd_(body.validade);
    if (dataVal) { celVal.setValue(dataVal); celVal.setNumberFormat('dd/MM/yyyy'); }
    else { celVal.setValue(''); }
  }

  // Diferença (Conferido − Estoque Sistema): gravada SOMENTE quando o item é conferido.
  // Usa o valor recém-enviado; se não veio, usa o que já está na planilha.
  if (col.diferenca !== undefined && body.inventariado === true) {
    var sistema = col.estoqueSistema !== undefined
      ? Number(sheet.getRange(rowIndex, col.estoqueSistema + 1).getValue()) || 0 : 0;
    var fisico = (body.estoqueFisico !== undefined && body.estoqueFisico !== null && body.estoqueFisico !== '')
      ? Number(body.estoqueFisico)
      : (col.estoqueFisico !== undefined ? Number(sheet.getRange(rowIndex, col.estoqueFisico + 1).getValue()) : NaN);
    if (!isNaN(fisico)) {
      sheet.getRange(rowIndex, col.diferenca + 1).setValue(fisico - sistema);
    }
  }

  // Autoria: registra quem conferiu (somente quando o item é confirmado como inventariado).
  if (col.conferidoPor !== undefined && body.inventariado === true && body._email) {
    sheet.getRange(rowIndex, col.conferidoPor + 1).setValue(body._email);
  }

  // Histórico: só o que mudou de fato, então um reenvio não repete linhas.
  var linhaDepois = sheet.getRange(rowIndex, 1, 1, larguraLinha).getValues()[0];
  var mudancas = [];
  CAMPOS_HISTORICO_.forEach(function (c) {
    if (col[c[0]] === undefined) return;
    var antes = textoHistorico_(linhaAntes[col[c[0]]]), depois = textoHistorico_(linhaDepois[col[c[0]]]);
    if (antes !== depois) mudancas.push([c[1], antes, depois]);
  });
  registrarHistorico_(body._email, body.codigo, mudancas);

  return { ok: true, codigo: String(body.codigo) };
}

/* ------------------------------------------------------------------ */
/* Upload de imagens para o Drive                                     */
/* ------------------------------------------------------------------ */

// Extrai o ID do arquivo a partir de qualquer formato de link do Drive
function driveIdFromUrl_(u) {
  if (!u) return '';
  var m = String(u).match(/[?&]id=([\w-]+)/) || String(u).match(/\/d\/([\w-]+)/);
  return m ? m[1] : '';
}

/**
 * Remove uma foto: tira a URL da célula "Imagens" e manda o arquivo
 * para a lixeira do Drive.  body: { codigo, url }
 */
function deleteImage_(body) {
  var sheet = getSheet_();
  var col = buildColMap_(sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]);
  var id = driveIdFromUrl_(body.url);

  // Só manda para a lixeira um arquivo que ERA foto deste item (estava na célula Imagens).
  // Antes qualquer id do Drive era aceito — inclusive o da própria planilha, já que o
  // script roda como o dono e pode apagar qualquer arquivo dele.
  var eraDoItem = false;
  if (id && col.imagens !== undefined && col.codigo !== undefined) {
    var rowIndex = findRowByCodigo_(sheet, col, body.codigo);
    if (rowIndex > 0) {
      var cell = sheet.getRange(rowIndex, col.imagens + 1);
      var antes = String(cell.getValue() || '').split(',')
        .map(function (s) { return s.trim(); })
        .filter(function (u) { return u; });
      var kept = antes.filter(function (u) { return driveIdFromUrl_(u) !== id; });
      eraDoItem = kept.length < antes.length;
      if (eraDoItem) {
        cell.setValue(kept.join(', '));
        registrarHistorico_(body._email, body.codigo, [['Fotos', body.url, 'foto excluída']]);
      }
    }
  }
  if (eraDoItem) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} }

  return { ok: true, codigo: String(body.codigo) };
}

function getImageFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('IMG_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* recria abaixo */ }
  }
  var folder = DriveApp.createFolder(IMAGE_FOLDER_NAME);
  props.setProperty('IMG_FOLDER_ID', folder.getId());
  return folder;
}

/**
 * Trata uma foto com a IA de imagem, via OpenRouter (fundo branco, sombra de contato suave,
 * 1:1 estilo catálogo). Recebe base64 (sem prefixo) + mime e devolve { data, mime, model,
 * custoUSD }. Devolve null em QUALQUER situação que não seja sucesso — DESLIGADO (padrão),
 * sem chave, offline, erro da API, resposta sem imagem — e quem chama então salva a foto
 * ORIGINAL. Ler o aviso sobre fidelidade no topo do arquivo antes de ligar.
 */
var IA_ULTIMO_ERRO_ = null; // motivo da última falha, devolvido em _debugIA (diagnóstico)

// O _debugIA chega à tela do usuário. Uma exceção de rede costuma trazer a URL chamada no
// texto; se algum dia uma chave voltar para a URL (?key=...), ela não pode ir junto.
function semChave_(s) {
  return String(s).replace(/([?&](key|api_key)=)[^&\s'"]+/gi, '$1***');
}

function tratarImagemIA_(base64, mime) {
  try {
    var props = PropertiesService.getScriptProperties();

    // Interruptor: sem TRATAR_FOTO='sim' o tratamento nem é tentado. Desligado é o padrão
    // porque o modelo pode trocar o produto (ver aviso no topo) — a foto original é o
    // comportamento seguro.
    if (String(props.getProperty('TRATAR_FOTO') || '').trim().toLowerCase() !== 'sim') {
      IA_ULTIMO_ERRO_ = 'desligado (defina TRATAR_FOTO=sim para ativar)';
      return null;
    }

    var key = props.getProperty('OPENROUTER_API_KEY');
    if (!key) { IA_ULTIMO_ERRO_ = 'sem OPENROUTER_API_KEY configurada'; return null; }

    // Modelo trocável SEM reimplantar: basta editar a propriedade OPENROUTER_IMAGE_MODEL
    // nas Propriedades do script (vazia = usa o padrão definido lá em cima).
    var model = props.getProperty('OPENROUTER_IMAGE_MODEL') || OPENROUTER_IMAGE_MODEL;

    // A imagem original entra como "referência" (image-to-image); o prompt cuida do resto.
    var payload = {
      model: model,
      prompt: PROMPT_TRATAMENTO,
      n: 1,
      aspect_ratio: '1:1',
      output_format: 'jpeg',
      input_references: [{
        type: 'image_url',
        image_url: { url: 'data:' + (mime || 'image/jpeg') + ';base64,' + base64 }
      }]
    };
    var resp = UrlFetchApp.fetch(OPENROUTER_IMAGE_URL, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + key },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    if (resp.getResponseCode() !== 200) {
      IA_ULTIMO_ERRO_ = 'HTTP ' + resp.getResponseCode() + ' — ' + resp.getContentText().slice(0, 500);
      Logger.log('tratarImagemIA_ FALHOU: ' + IA_ULTIMO_ERRO_);
      return null;
    }

    var json = JSON.parse(resp.getContentText());
    var img = json && json.data && json.data[0];
    if (!img || !img.b64_json) {
      IA_ULTIMO_ERRO_ = 'resposta sem imagem — ' + resp.getContentText().slice(0, 500);
      Logger.log('tratarImagemIA_ FALHOU: ' + IA_ULTIMO_ERRO_);
      return null;
    }
    return {
      data: img.b64_json,
      mime: img.media_type || 'image/jpeg',
      model: model,
      custoUSD: (json.usage && json.usage.cost) || 0
    };
  } catch (e) {
    IA_ULTIMO_ERRO_ = 'exceção — ' + semChave_(e);
    Logger.log('tratarImagemIA_ FALHOU: ' + IA_ULTIMO_ERRO_);
    return null; // qualquer exceção → usa a original
  }
}

/**
 * Recebe imagens em Base64 e salva no Drive, anexando as URLs ao item.
 * Com TRATAR_FOTO='sim', tenta tratar cada imagem pela IA antes de salvar; em qualquer
 * falha (ou com o tratamento desligado, que é o padrão) salva a foto ORIGINAL — nunca deixa
 * de salvar. Só a versão final fica no Drive.
 * body: { codigo, images: [ { name, mime, data(base64 sem prefixo) } ] }
 */
function uploadImages_(body) {
  if (!body.images || !body.images.length) return { ok: false, error: 'Nenhuma imagem recebida.' };

  // Três passos, para a IA não segurar os outros aparelhos: (1) com lock, confere o envio e
  // marca "em andamento"; (2) SEM lock, trata e salva no Drive; (3) com lock, anota os links.

  // Idempotência: se este mesmo envio (mesma "etiqueta") já foi processado, devolve as
  // URLs guardadas SEM salvar de novo — evita foto duplicada quando o app reenvia por ter
  // perdido a resposta numa rede móvel instável.
  var cache = CacheService.getScriptCache();
  var cacheKey = body.opKey ? ('img_' + body.opKey) : null;
  var andamentoKey = cacheKey ? (cacheKey + '_andamento') : null;

  var inicio = comLock_(function () {
    if (cacheKey) {
      var hit = cache.get(cacheKey);
      if (hit) return { resposta: { ok: true, codigo: String(body.codigo), urls: JSON.parse(hit), cached: true } };
      // Reenvio enquanto o primeiro ainda trata a foto: não salva duas vezes.
      if (cache.get(andamentoKey)) return { resposta: { ok: false, error: 'Este envio ainda está em andamento.' } };
    }

    // Acha o item ANTES de criar arquivos: com o código fora da planilha, as fotos ficavam
  // soltas no Drive, sem vínculo com nada, e o app recebia ok e esquecia o envio.
    var alvo = acharCelulaImagens_(body.codigo);
    if (alvo.erro) return { resposta: { ok: false, error: alvo.erro } };

    var pasta = getImageFolder_();
    // 6 min é o teto de uma execução do Apps Script: se ela morrer, a marca expira sozinha.
    if (andamentoKey) cache.put(andamentoKey, '1', 360);
    return { folder: pasta };
  });
  if (inicio.resposta) return inicio.resposta;

  var folder = inicio.folder;
  var urls = [];
  var arquivos = [];
  var gravou = false;
  try {

  var debugIA = []; // por foto: 'OK <modelo> — US$ <custo>' ou o motivo de ter usado a original

  body.images.forEach(function (img, i) {
    var mime = img.mime || 'image/jpeg';
    var data = img.data;

    // Tenta tratar com a IA; em qualquer falha (ou desligado), mantém os bytes originais.
    IA_ULTIMO_ERRO_ = null;
    var tratada = tratarImagemIA_(data, mime);
    if (tratada && tratada.data) {
      data = tratada.data;
      mime = tratada.mime || mime;
      debugIA.push('OK ' + tratada.model + ' — US$ ' + tratada.custoUSD);
    } else {
      debugIA.push(IA_ULTIMO_ERRO_ || 'falhou sem motivo capturado');
    }

    var ext = mime.indexOf('png') >= 0 ? 'png' : 'jpg';
    var name = (img.name || (body.codigo + '_' + Date.now() + '_' + i)) + '.' + ext;
    var blob = Utilities.newBlob(Utilities.base64Decode(data), mime, name);
    var file = folder.createFile(blob);
    arquivos.push(file);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // Conta institucional pode bloquear link público — mantém o arquivo mesmo assim
    }
    urls.push('https://drive.google.com/file/d/' + file.getId() + '/view');
  });

    return comLock_(function () {
      // Acha a linha de novo: a planilha pode ter mudado enquanto a IA trabalhava.
      var alvo = acharCelulaImagens_(body.codigo);
      if (alvo.erro) return { ok: false, error: alvo.erro };
      var existing = String(alvo.celula.getValue() || '').split(',').map(function (s) { return s.trim(); }).filter(String);
      alvo.celula.setValue(existing.concat(urls).join(', '));
      gravou = true;
      registrarHistorico_(body._email, body.codigo, [['Fotos', '', urls.length + ' foto(s) adicionada(s)']]);

      // Lembra o resultado desta etiqueta por 6h (cobre qualquer retentativa do app).
      if (cacheKey) cache.put(cacheKey, JSON.stringify(urls), 21600);

      return { ok: true, codigo: String(body.codigo), urls: urls, _debugIA: debugIA };
    });
  } finally {
    // Sem o link na planilha, o arquivo ficaria solto no Drive (o app reenvia depois).
    if (!gravou) arquivos.forEach(function (f) { try { f.setTrashed(true); } catch (e) {} });
    if (andamentoKey) cache.remove(andamentoKey);
  }
}

// Célula "Imagens" do item, lida na hora. Devolve { celula } ou { erro }.
function acharCelulaImagens_(codigo) {
  var sheet = getSheet_();
  var col = buildColMap_(sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]);
  if (col.imagens === undefined) return { erro: 'Coluna "Imagens" não encontrada.' };
  var rowIndex = col.codigo !== undefined ? findRowByCodigo_(sheet, col, codigo) : -1;
  if (rowIndex < 0) return { erro: 'Código não encontrado: ' + codigo };
  return { celula: sheet.getRange(rowIndex, col.imagens + 1) };
}

// Roda fn com o lock do script. O flush vem ANTES de soltar (ver doPost).
function comLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return fn();
  } finally {
    try { SpreadsheetApp.flush(); } catch (e1) {}
    try { lock.releaseLock(); } catch (e2) {}
  }
}

/* ------------------------------------------------------------------ */
/* Palavras-chave por IA (texto) — apelidos/sinônimos para a busca    */
/* ------------------------------------------------------------------ */

/**
 * Recebe um LOTE de itens [{ id, desc }] e devolve um mapa { id: "palavras, chave" }.
 * Manda tudo numa única chamada (eficiente) e força a resposta em JSON.
 * Em QUALQUER falha (sem chave, sem cota, erro, JSON inválido) devolve mapa vazio —
 * quem chama simplesmente não grava nada para aqueles itens (rede de segurança).
 */
function gerarPalavrasChaveLote_(itens) {
  var out = {};
  try {
    var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
    if (!key || !itens || !itens.length) return out;

    var lista = itens.map(function (it) {
      return it.id + ') ' + String(it.desc || '').replace(/\s+/g, ' ').trim();
    }).join('\n');

    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      GEMINI_TEXT_MODEL + ':generateContent';
    var payload = {
      contents: [{ parts: [{ text: PROMPT_KW + '\n' + lista }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
    };
    var resp = UrlFetchApp.fetch(url, {
      method: 'post', contentType: 'application/json',
      payload: JSON.stringify(payload), muteHttpExceptions: true,
      headers: { 'x-goog-api-key': key }   // chave no cabeçalho, não na URL (erro de rede pode ecoar a URL)
    });
    if (resp.getResponseCode() !== 200) return out;

    var json = JSON.parse(resp.getContentText());
    var txt = json && json.candidates && json.candidates[0] && json.candidates[0].content &&
      json.candidates[0].content.parts && json.candidates[0].content.parts[0] &&
      json.candidates[0].content.parts[0].text;
    if (!txt) return out;

    var arr = JSON.parse(txt);                 // esperado: [{id, kw}, ...]
    if (!arr || !arr.length) return out;
    arr.forEach(function (o) {
      if (o && o.id !== undefined && o.kw) out[o.id] = String(o.kw).toLowerCase().trim();
    });
    return out;
  } catch (e) {
    return out;                                // nunca lança / nunca grava lixo
  }
}

/**
 * Diagnóstico TEMPORÁRIO: rode pelo editor (▶) para confirmar custo/cota do modelo de TEXTO
 * antes de rodar o lote. Mostra o HTTP code e o início da resposta no Registro de execução.
 */
function diagnosticarGeminiTexto() {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  Logger.log('1) Chave configurada? ' + (key ? 'SIM (' + key.length + ' caracteres)' : 'NÃO'));
  if (!key) return;
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    GEMINI_TEXT_MODEL + ':generateContent';
  var payload = {
    contents: [{ parts: [{ text: PROMPT_KW + '\n1) BORRIFADOR - AGUA PLASTICO 500ML' }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
  };
  var resp = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify(payload), muteHttpExceptions: true,
    headers: { 'x-goog-api-key': key }   // chave no cabeçalho, não na URL (erro de rede pode ecoar a URL)
  });
  Logger.log('2) Modelo: ' + GEMINI_TEXT_MODEL + ' | Código HTTP: ' + resp.getResponseCode() + '  (200 = OK)');
  Logger.log('3) Resposta (início): ' + resp.getContentText().substring(0, 800));
}

/**
 * Diagnóstico da busca por foto. Rode pelo editor (▶) para ver, numa foto real do seu
 * almoxarifado, o que a IA entende e quais termos ela devolve para a busca.
 *
 * Chama o MESMO caminho do app (buscarPorFoto_ → descreverFotoIA_), com o prompt de verdade.
 * Serve para (a) conferir que a chave e o modelo continuam respondendo, (b) avaliar a
 * qualidade dos termos antes e depois de mexer no prompt, e (c) ver o custo real por busca.
 * A única parte que fica de fora é a autenticação do doPost, que só o app exercita.
 *
 * POR QUE NASCEU: o tratamento de foto ficou preso em HTTP 429
 * (generate_content_free_tier_requests, limit: 0) nos modelos que GERAM imagem, mesmo com
 * faturamento ativo — bug do lado do Google (ver .specs/project/STATE.md, 2026-07-26). Mandar
 * imagem na ENTRADA de um modelo de TEXTO é outro caminho, e esta função existia para provar
 * isso antes de construir a feature em cima da suposição. Provado em 2026-09-26: HTTP 200,
 * 258 tokens de imagem.
 *
 * Usa como cobaia a primeira foto da pasta de imagens do almoxarifado. Só LÊ o Drive — não cria
 * nem altera nada. De propósito NÃO chama getImageFolder_(), que CRIA a pasta quando ela não
 * existe: diagnóstico não deve ter efeito colateral.
 */
function diagnosticarGeminiVisao() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('GEMINI_API_KEY');
  Logger.log('1) Chave configurada? ' + (key ? 'SIM (' + key.length + ' caracteres)' : 'NÃO'));
  if (!key) return;

  var folderId = props.getProperty('IMG_FOLDER_ID');
  if (!folderId) {
    Logger.log('2) Sem IMG_FOLDER_ID — nenhuma foto foi enviada ainda. Cadastre a foto de um item pelo app e rode de novo.');
    return;
  }
  var blob = null, nomeArquivo = '';
  try {
    var files = DriveApp.getFolderById(folderId).getFiles();
    if (files.hasNext()) { var f = files.next(); nomeArquivo = f.getName(); blob = f.getBlob(); }
  } catch (e) {
    Logger.log('2) Não consegui ler a pasta de imagens: ' + e);
    return;
  }
  if (!blob) {
    Logger.log('2) A pasta de imagens está vazia. Cadastre a foto de um item pelo app e rode de novo.');
    return;
  }
  Logger.log('2) Foto de teste: ' + nomeArquivo + ' (' + blob.getContentType() + ', ' + blob.getBytes().length + ' bytes)');

  // Chama o MESMO caminho que o app vai chamar (ação buscarPorFoto → descreverFotoIA_), em vez
  // de montar uma requisição paralela: assim o diagnóstico testa o código de produção, com o
  // prompt de verdade. A única parte que fica de fora é a autenticação do doPost, que só o app
  // consegue exercitar.
  var r = buscarPorFoto_({
    image: { data: Utilities.base64Encode(blob.getBytes()), mime: blob.getContentType() }
  });

  Logger.log('3) Diagnóstico da IA: ' + r._debugIA);
  if (!r.ok) {
    Logger.log('4) FALHOU: ' + r.error);
    return;
  }
  Logger.log('4) O que a IA viu: "' + r.visto + '"');
  Logger.log('5) Termos de busca: "' + r.termos + '"');
  Logger.log('6) Texto lido na etiqueta: "' + r.texto + '"');
  if (!r.termos) {
    Logger.log('   (termos vazios = a IA não reconheceu o objeto; é resposta honesta, não erro)');
    return;
  }

  // O nome do arquivo começa com o código do item (ver uploadImages_), então dá para conferir
  // se os termos casam com a linha do item que a foto REALMENTE representa. É a pergunta que
  // importa: descrever bem não serve de nada se as palavras não existirem no cadastro.
  var codigo = String(nomeArquivo).split('_')[0];
  Logger.log('7) A foto é do item de código ' + codigo + '. Conferindo contra a planilha:');
  var linha = linhaDoItem_(codigo);
  if (!linha) {
    Logger.log('   não achei esse código na aba ' + SHEET_NAME + ' (foto antiga? item removido?)');
    return;
  }
  Logger.log('   Descrição:      ' + linha.descricao);
  Logger.log('   Palavras-chave: ' + linha.palavrasChave);

  // Casamento por palavra, sem acento e minúsculo — a mesma ideia do norm() do frontend.
  var alvo = semAcento_(linha.descricao + ' ' + linha.palavrasChave + ' ' + linha.codigoBarras);
  var termos = semAcento_(r.termos).split(/\s+/).filter(String);
  var casaram = [], faltaram = [];
  termos.forEach(function (t) { (alvo.indexOf(t) >= 0 ? casaram : faltaram).push(t); });
  Logger.log('8) Termos que CASAM com este item (' + casaram.length + '/' + termos.length + '): ' + casaram.join(', '));
  Logger.log('   Termos que não casam: ' + (faltaram.join(', ') || '(nenhum)'));
  Logger.log(casaram.length ? '   => o item seria encontrado. Quanto mais termos casam, mais alto ele fica.'
                            : '   => o item NÃO seria encontrado. Acrescente estes termos na coluna Palavras-chave dele.');
}

// Minúsculas e sem acento, para comparar texto. Espelha o norm() do js/utils.js; existe em
// separado porque o backend não compartilha código com o frontend (o .gs é colado no editor).
function semAcento_(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Lê a linha de um item pelo código, SEM efeito colateral: não usa getSheet_(), que cria e
// normaliza cabeçalhos. Devolve { descricao, palavrasChave, codigoBarras } ou null.
function linhaDoItem_(codigo) {
  var sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return null;
  var valores = sheet.getDataRange().getValues();
  var col = buildColMap_(valores[0]);
  if (col.codigo === undefined) return null;
  var alvo = String(codigo).replace(/^0+/, '');
  for (var i = 1; i < valores.length; i++) {
    if (String(valores[i][col.codigo]).trim().replace(/^0+/, '') === alvo) {
      return {
        descricao:      col.descricao      === undefined ? '' : String(valores[i][col.descricao]),
        palavrasChave:  col.palavrasChave  === undefined ? '' : String(valores[i][col.palavrasChave]),
        codigoBarras:   col.codigoBarras   === undefined ? '' : String(valores[i][col.codigoBarras])
      };
    }
  }
  return null;
}

/**
 * Recorta o PRIMEIRO objeto JSON completo de um texto, ou null se não houver nenhum.
 *
 * Existe porque modelo de linguagem às vezes fala além do combinado: em 2026-09-26 este
 * mesmo prompt devolveu dois objetos JSON colados e o JSON.parse direto estourou. O prompt
 * foi ajustado para pedir um só, mas depender de o modelo obedecer sempre é frágil.
 *
 * Conta chaves de verdade em vez de procurar o primeiro "}" — assim uma chave dentro de um
 * valor de texto (ex.: termos "chave } solta") não corta o objeto no lugar errado.
 */
function primeiroObjetoJson_(txt) {
  var s = String(txt || '');
  var ini = s.indexOf('{');
  if (ini < 0) return null;
  var nivel = 0, emTexto = false, escapado = false;
  for (var i = ini; i < s.length; i++) {
    var c = s.charAt(i);
    if (emTexto) {
      if (escapado) escapado = false;
      else if (c === '\\') escapado = true;
      else if (c === '"') emTexto = false;
      continue;
    }
    if (c === '"') emTexto = true;
    else if (c === '{') nivel++;
    else if (c === '}') { nivel--; if (nivel === 0) return s.substring(ini, i + 1); }
  }
  return null;   // objeto começou mas nunca fechou (resposta truncada)
}

/**
 * Descreve em palavras o item que aparece numa foto, para o app procurar essas palavras no
 * cadastro. Recebe base64 (SEM o prefixo "data:") + mime, como o uploadImages_ já recebe.
 *
 * Devolve { visto, termos, texto, modelo, tokensEntrada, tokensSaida, custoUSD } ou null em
 * QUALQUER falha — sem chave, sem imagem, HTTP ≠ 200, resposta vazia, JSON inválido, exceção.
 * O motivo fica em IA_ULTIMO_ERRO_, mesmo padrão do tratamento de foto, e vira o _debugIA da
 * resposta. Nunca lança: uma busca que falha não pode derrubar a requisição.
 *
 * Quando a IA não reconhece o objeto, ela devolve os campos VAZIOS de propósito (o prompt
 * manda) — isso NÃO é falha, é resposta honesta. Quem chama trata como "não identifiquei".
 *
 * ⚠️ NÃO toca no Drive nem na planilha. A foto de busca é descartável: existe só durante esta
 * requisição, não é salva em lugar nenhum nem vinculada a item. É requisito da feature
 * (BFOTO-05 em .specs/features/busca-por-foto/spec.md), não detalhe de implementação.
 */
function descreverFotoIA_(base64, mime) {
  try {
    var props = PropertiesService.getScriptProperties();
    var key = props.getProperty('GEMINI_API_KEY');
    if (!key) { IA_ULTIMO_ERRO_ = 'sem GEMINI_API_KEY configurada'; return null; }
    if (!base64) { IA_ULTIMO_ERRO_ = 'sem imagem recebida'; return null; }

    var model = props.getProperty('GEMINI_VISION_MODEL') || GEMINI_TEXT_MODEL;
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      model + ':generateContent';
    var payload = {
      contents: [{
        parts: [
          { text: PROMPT_VISAO },
          { inline_data: { mime_type: mime || 'image/jpeg', data: base64 } }
        ]
      }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
    };
    var resp = UrlFetchApp.fetch(url, {
      method: 'post', contentType: 'application/json',
      payload: JSON.stringify(payload), muteHttpExceptions: true,
      headers: { 'x-goog-api-key': key }   // chave no cabeçalho, não na URL (erro de rede pode ecoar a URL)
    });

    var code = resp.getResponseCode();
    if (code !== 200) {
      // 700 e não 200: num HTTP 429 o Google diz QUAL cota estourou (por minuto ou por dia)
      // só lá no bloco "details", depois da mensagem genérica. Cortar antes disso deixa o
      // diagnóstico inútil — foi o que aconteceu em 2026-09-28.
      IA_ULTIMO_ERRO_ = 'HTTP ' + code + ' (' + model + '): ' + resp.getContentText().substring(0, 700);
      return null;
    }

    var json = JSON.parse(resp.getContentText());
    var txt = json && json.candidates && json.candidates[0] && json.candidates[0].content &&
      json.candidates[0].content.parts && json.candidates[0].content.parts[0] &&
      json.candidates[0].content.parts[0].text;
    if (!txt) { IA_ULTIMO_ERRO_ = 'resposta sem texto (' + model + ')'; return null; }

    // Pega só o PRIMEIRO objeto JSON da resposta. Não é paranoia: em 2026-09-26 o modelo
    // devolveu DOIS objetos colados e o JSON.parse direto estourou
    // ("Unexpected non-whitespace character after JSON at position 114").
    var bruto = primeiroObjetoJson_(txt);
    if (!bruto) { IA_ULTIMO_ERRO_ = 'resposta sem objeto JSON: ' + txt.substring(0, 150); return null; }
    var obj = JSON.parse(bruto);
    var uso = json.usageMetadata || {};
    var entrada = Number(uso.promptTokenCount || 0);
    var saida = Number(uso.candidatesTokenCount || 0);
    var custo = (entrada * GEMINI_USD_POR_MILHAO_ENTRADA + saida * GEMINI_USD_POR_MILHAO_SAIDA) / 1000000;

    return {
      visto:  String((obj && obj.visto)  || '').trim(),
      termos: String((obj && obj.termos) || '').trim(),
      texto:  String((obj && obj.texto)  || '').trim(),
      modelo: model,
      tokensEntrada: entrada,
      tokensSaida: saida,
      custoUSD: custo.toFixed(6)
    };
  } catch (e) {
    IA_ULTIMO_ERRO_ = 'exceção: ' + semChave_(e);
    return null;
  }
}

/**
 * Ação `buscarPorFoto` do doPost: recebe a foto e devolve o que a IA viu mais os termos que o
 * app vai jogar na barra de busca. Já passou por requireAuth_ no doPost, como toda ação.
 *
 * SEMPRE devolve resposta bem formada, inclusive na falha (ok:false + error + _debugIA), para
 * o app poder mostrar uma mensagem clara e preservar a tela em vez de receber erro cru.
 *
 * Campos vazios com ok:true significam "a IA não reconheceu o objeto" — é resposta honesta,
 * não erro; quem trata é o app.
 *
 * ⚠️ Nada é gravado: sem planilha, sem Drive, sem fila (BFOTO-05).
 */
function buscarPorFoto_(body) {
  var img = body.image || {};
  if (!img.data) {
    return { ok: false, error: 'Nenhuma foto recebida.', _debugIA: 'sem imagem no corpo da requisição' };
  }

  IA_ULTIMO_ERRO_ = null;
  var r = descreverFotoIA_(img.data, img.mime);
  if (!r) {
    // MON-09: IA fora do ar, cota estourada ou chave quebrada param a busca por foto de todos
    registrarErro_({ origem: 'servidor', acao: 'buscarPorFoto', mensagem: 'A IA não analisou a foto',
      detalhe: IA_ULTIMO_ERRO_ || 'falhou sem motivo capturado', usuario: body._email, avisar: true });
    return {
      ok: false,
      error: 'Não foi possível analisar a foto agora.',
      _debugIA: IA_ULTIMO_ERRO_ || 'falhou sem motivo capturado'
    };
  }

  return {
    ok: true,
    visto: r.visto,
    termos: r.termos,
    texto: r.texto,
    _debugIA: 'OK ' + r.modelo + ' — ' + r.tokensEntrada + '+' + r.tokensSaida +
      ' tokens — US$ ' + r.custoUSD
  };
}

/**
 * Orquestra a geração: pega só os itens SEM palavras-chave (idempotente), processa em lotes,
 * grava na coluna, para com segurança perto do limite de tempo e devolve um resumo.
 */
function gerarPalavrasChave_() {
  var inicio = Date.now();
  var LIMITE_MS = 5 * 60 * 1000;   // teto do Apps Script é ~6 min; paramos antes, por segurança
  var LOTE = 25;

  var sheet = getSheet_();          // garante a coluna "Palavras-chave"
  var col = buildColMap_(sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]);
  if (col.codigo === undefined || col.descricao === undefined || col.palavrasChave === undefined)
    return { ok: false, error: 'Faltam colunas Código/Descrição/Palavras-chave na planilha.' };

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { ok: true, gerados: 0, pulados: 0, falhas: 0, parouNoMeio: false };

  // Lê as 3 colunas de uma vez (rápido). O "id" de cada item é o número da linha.
  var nLin = lastRow - 1;
  var codigos = sheet.getRange(2, col.codigo + 1, nLin, 1).getValues();
  var descs   = sheet.getRange(2, col.descricao + 1, nLin, 1).getValues();
  var kws     = sheet.getRange(2, col.palavrasChave + 1, nLin, 1).getValues();

  // Pendentes = tem código e descrição, e palavras-chave vazio.
  var pend = [];
  for (var i = 0; i < nLin; i++) {
    var temCod  = String(codigos[i][0] || '').trim() !== '';
    var temDesc = String(descs[i][0]   || '').trim() !== '';
    var temKw   = String(kws[i][0]     || '').trim() !== '';
    if (temCod && temDesc && !temKw) pend.push({ row: i + 2, desc: String(descs[i][0]) });
  }

  var pulados = nLin - pend.length;   // já preenchidos, ou sem código/descrição
  var gerados = 0, falhas = 0, parouNoMeio = false;

  for (var p = 0; p < pend.length; p += LOTE) {
    if (Date.now() - inicio > LIMITE_MS) { parouNoMeio = true; break; }
    var lote = pend.slice(p, p + LOTE).map(function (x) { return { id: x.row, desc: x.desc }; });
    var mapa = gerarPalavrasChaveLote_(lote);
    lote.forEach(function (x) {
      var kw = mapa[x.id];
      if (kw) { sheet.getRange(x.id, col.palavrasChave + 1).setValue(kw); gerados++; }
      else    { falhas++; }
    });
  }
  return { ok: true, gerados: gerados, pulados: pulados, falhas: falhas, parouNoMeio: parouNoMeio };
}

// Chamado pelo menu: roda a geração e mostra o resumo.
function gerarPalavrasChaveMenu() {
  var ui = SpreadsheetApp.getUi();
  var res = gerarPalavrasChave_();
  if (!res.ok) { ui.alert('Gerar palavras-chave', res.error, ui.ButtonSet.OK); return; }
  var msg = 'Gerados: ' + res.gerados +
    '\nPulados (já tinham / sem descrição): ' + res.pulados +
    '\nFalhas (a IA não retornou): ' + res.falhas;
  if (res.parouNoMeio) msg += '\n\n⏱️ Parei perto do limite de tempo. Rode de novo para continuar — os já feitos serão pulados.';
  ui.alert('Palavras-chave (IA)', msg, ui.ButtonSet.OK);
}

/* ------------------------------------------------------------------ */
/* Consumo — registro de saídas de materiais (aba "Consumo")          */
/* ------------------------------------------------------------------ */

var CONSUMO_SHEET = 'Consumo';
// Cabeçalhos no mesmo padrão da aba "Estoque" (Título descritivo em Português).
// As colunas são posicionais, então renomear é seguro.
var CONSUMO_HEADERS = ['ID', 'Data da Saída', 'Código Interno', 'Descrição', 'Quantidade', 'Solicitante', 'Observações', 'Registrado por', 'Enviado para requisição'];
var CONSUMO_COL_ENVIADO = 9;   // coluna 'Enviado para requisição' (base 1) — ver features/resumo-requisicao

// Dicionário de dados da aba "Consumo" (chave = rótulo do cabeçalho — Consumo não usa aliases).
// Vira NOTA no cabeçalho (applyHeaderNotes_) e é espelhado em .specs/codebase/DATA-DICTIONARY.md.
var CONSUMO_DOCS = {
  'ID': {
    desc: 'Identificador único do lançamento, gerado pelo app. Usado para localizar e ' +
      'remover o lançamento. Não editar à mão.'
  },
  'Data da Saída': {
    desc: 'Data e hora em que o material saiu (dd/MM/aaaa HH:mm). Definida no app no momento do lançamento.'
  },
  'Código Interno': {
    desc: 'Código do item retirado (mesmo da aba Estoque). Formatado como texto para preservar ' +
      'zeros à esquerda.'
  },
  'Descrição': {
    desc: 'Descrição do item no momento da saída (copiada da aba Estoque).'
  },
  'Quantidade': {
    desc: 'Quantidade retirada neste lançamento.'
  },
  'Solicitante': {
    desc: 'Quem pediu o material. Preenchido no app ao registrar a saída.'
  },
  'Observações': {
    desc: 'Texto livre sobre o lançamento. Preenchido no app.'
  },
  'Registrado por': {
    desc: 'E-mail de quem registrou a saída (login com Google). Gravado automaticamente pelo backend.'
  },
  'Enviado para requisição': {
    desc: 'Data em que esta saída foi enviada ao solicitante para ele abrir a requisição no sistema ' +
      '(botão "Marcar como enviadas" do Resumo para requisição). Vazio = ainda não enviada. ' +
      'Apagar a data faz a saída voltar ao resumo de pendentes.'
  }
};

// Cria a aba "Consumo" (com formatos) se não existir e garante os cabeçalhos padronizados
function getConsumoSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = aba_(ss, CONSUMO_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(CONSUMO_SHEET);
    sheet.setFrozenRows(1);
    var maxR = sheet.getMaxRows() - 1;
    sheet.getRange(2, 2, maxR, 1).setNumberFormat('dd/MM/yyyy HH:mm'); // Data da Saída
    sheet.getRange(2, 3, maxR, 1).setNumberFormat('@');                // Código como texto
  }
  // (re)aplica os cabeçalhos padronizados — atualiza também abas já existentes
  sheet.getRange(1, 1, 1, CONSUMO_HEADERS.length).setValues([CONSUMO_HEADERS]);
  // Dicionário de dados: nota explicativa em cada cabeçalho
  applyHeaderNotes_(sheet, consumoNotesByIndex_(CONSUMO_HEADERS));
  return sheet;
}

// Grava um ou mais lançamentos de saída.  body: { entries: [ {id, dataHora, codigo, descricao, quantidade, solicitante, observacao} ] }
function addConsumo_(body) {
  var entries = body.entries || [];
  if (!entries.length) return { ok: false, error: 'Nenhum lançamento recebido.' };
  var sheet = getConsumoSheet_();
  // Idempotência: cada lançamento tem um id único gerado no app. Se a planilha já tem esse
  // id, o lançamento já foi gravado (a resposta se perdeu na rede e o app reenviou, ou duas
  // sincronizações mandaram a mesma operação) — gravar de novo duplicaria a saída.
  var last = sheet.getLastRow();
  var existentes = {};
  if (last >= 2) {
    sheet.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) { existentes[String(r[0])] = true; });
  }
  entries = entries.filter(function (e) {
    var id = String(e.id || '');
    if (!id) return true;                  // sem id não há como saber: grava (comportamento antigo)
    if (existentes[id]) return false;
    existentes[id] = true;                 // também barra o mesmo id repetido dentro do lote
    return true;
  });
  if (!entries.length) return { ok: true, count: 0, repetidos: true };
  var rows = entries.map(function (e) {
    var d = e.dataHora ? new Date(e.dataHora) : new Date();
    if (isNaN(d)) d = new Date();
    return [String(e.id || ''), d, String(e.codigo || ''), String(e.descricao || ''),
            Number(e.quantidade) || 0, String(e.solicitante || ''), String(e.observacao || ''),
            String(body._email || ''), ''];   // '' = Enviado para requisição (ainda não)
  });
  var start = sheet.getLastRow() + 1;
  // formata ANTES de gravar para preservar zeros à esquerda e a data
  sheet.getRange(start, 2, rows.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  sheet.getRange(start, 3, rows.length, 1).setNumberFormat('@');
  sheet.getRange(start, 1, rows.length, CONSUMO_HEADERS.length).setValues(rows);
  return { ok: true, count: rows.length };
}

// Devolve todos os lançamentos de consumo (data em ISO para o app)
function getConsumo_() {
  var sheet = getConsumoSheet_();
  var values = sheet.getDataRange().getValues();
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (!String(row[0] || '') && !String(row[2] || '')) continue; // linha vazia
    var dh = row[1], iso = '';
    if (Object.prototype.toString.call(dh) === '[object Date]' && !isNaN(dh)) {
      iso = Utilities.formatDate(dh, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
    } else {
      iso = String(dh || '');
    }
    rows.push({
      id: String(row[0] || ''),
      dataHora: iso,
      codigo: String(row[2] || ''),
      descricao: String(row[3] || ''),
      quantidade: Number(row[4]) || 0,
      solicitante: String(row[5] || ''),
      observacao: String(row[6] || ''),
      enviadoEm: dataIso_(row[CONSUMO_COL_ENVIADO - 1])
    });
  }
  // recursos: o app só mostra "Marcar como enviadas" se o backend no ar souber fazer (REQ-10)
  return { ok: true, rows: rows, count: rows.length, recursos: ['marcarEnviado'] };
}

function dataIso_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v)) {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
  }
  return String(v || '');
}

// Marca (ou desmarca) saídas como enviadas para requisição.  body: { ids:[...], desmarcar? }
// Idempotente: marcar de novo NÃO troca a data do primeiro envio (REQ-08). Roda sob o lock.
function marcarEnviado_(body) {
  var ids = (body.ids || []).map(String).filter(Boolean);
  if (!ids.length) return { ok: false, error: 'Nenhuma saída informada.' };
  var alvo = {};
  ids.forEach(function (id) { alvo[id] = true; });
  var sheet = getConsumoSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return { ok: true, alterados: 0 };
  var faixa = sheet.getRange(2, 1, last - 1, CONSUMO_COL_ENVIADO);
  var vals = faixa.getValues();
  var agora = new Date(), alterados = 0;
  for (var i = 0; i < vals.length; i++) {
    if (!alvo[String(vals[i][0])]) continue;
    var atual = vals[i][CONSUMO_COL_ENVIADO - 1];
    var cel = sheet.getRange(i + 2, CONSUMO_COL_ENVIADO);
    if (body.desmarcar) {
      if (atual !== '' && atual !== null) { cel.setValue(''); alterados++; }   // REQ-09
    } else if (atual === '' || atual === null) {
      cel.setNumberFormat('dd/MM/yyyy HH:mm');
      cel.setValue(agora);                                                     // REQ-07
      alterados++;
    }
  }
  return { ok: true, alterados: alterados };
}

// Remove um lançamento pelo ID.  body: { id }
function deleteConsumo_(body) {
  var id = String(body.id || '');
  if (!id) return { ok: false, error: 'ID não informado.' };
  var sheet = getConsumoSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return { ok: true };
  var ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) { sheet.deleteRow(i + 2); return { ok: true }; }
  }
  return { ok: true }; // já não existe — idempotente
}

/* ------------------------------------------------------------------ */
/* Atualizar Estoque — mescla a cópia do sistema sem perder o          */
/* enriquecimento (fotos, código de barras, observações, etc.)         */
/* ------------------------------------------------------------------ */

// Menu na planilha (aparece ao ABRIR a planilha).
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🔄 Almoxarifado')
    .addItem('1) Preparar aba "Importar"', 'prepararImportar')
    .addItem('2) Atualizar estoque (mesclar)', 'atualizarEstoqueMenu')
    .addItem('3) Gerar palavras-chave (IA)', 'gerarPalavrasChaveMenu')
    .addSeparator()
    .addItem('4) Fazer backup agora', 'backupAgoraMenu')
    .addItem('5) Ativar backup diário', 'ativarBackupDiarioMenu')
    .addItem('6) Padronizar o visual e os nomes das abas', 'padronizarAbasMenu')
    .addSeparator()
    .addItem('Ambiente de teste: gerar dados fictícios', 'gerarDadosFicticiosMenu')
    .addToUi();
}

/* ---------- Visual e nomes das abas (ABAS-01..03) ---------- */
// Nome antigo -> nome novo. O código procura primeiro o novo e depois o antigo (aba_), então a
// planilha funciona antes e depois de rodar o menu 6.
var NOMES_ABAS = {
  'Separação': 'Itens das requisições',
  'Histórico': 'Histórico de alterações',
  'Erros': 'Erros do app',
  'Consumo': 'Saídas avulsas',
  'Autorizados': 'Usuários autorizados',
  'Importar': 'Importar do SIPAC'
};

function aba_(ss, nome) {
  return (NOMES_ABAS[nome] && ss.getSheetByName(NOMES_ABAS[nome])) || ss.getSheetByName(nome);
}

// Explicação de cada coluna, mostrada ao passar o mouse no cabeçalho.
var ABAS_NOTAS = {
  'Requisições': {
    'Requisição': 'Número da requisição no SIPAC.',
    'Situação': 'Aberta (ninguém assumiu), Em separação ou Concluída.',
    'Responsável': 'Quem está separando.',
    'Criada em': 'Quando a requisição foi lançada no app.',
    'Criada por': 'Quem lançou.',
    'Assumida em': 'Quando alguém assumiu a separação.',
    'Concluída em': 'Quando a separação terminou.',
    'Solicitante': 'Quem pediu o material (para quem entregar).'
  },
  'Separação': {
    'Requisição': 'Número da requisição a que o item pertence.',
    'Código Interno': 'Código do item (o mesmo da aba Estoque).',
    'Quantidade': 'Quantidade pedida.',
    'Separado': '"Sim" quando o item já foi pego. Não baixa o estoque: a baixa é no SIPAC.',
    'Separado por': 'Quem pegou o item.',
    'Separado em': 'Quando pegou.'
  },
  'Histórico': {
    'Data/Hora': 'Quando a mudança foi feita.',
    'Usuário': 'Quem mudou.',
    'Código Interno': 'Item alterado.',
    'Campo': 'Qual informação mudou.',
    'Valor antigo': 'Como estava antes.',
    'Valor novo': 'Como ficou.'
  },
  'Erros': {
    'Data/Hora': 'Quando a falha aconteceu.',
    'Origem': 'servidor (planilha) ou app (celular).',
    'Ação': 'O que estava sendo feito.',
    'Mensagem': 'Mensagem da falha.',
    'Detalhe': 'Informação técnica para investigar.',
    'Usuário': 'Quem estava usando.',
    'Versão': 'Versão do app.'
  },
  'Autorizados': {
    'E-mail': 'E-mail Google de quem pode usar o app. Apagar a linha tira o acesso.',
    'Perfil': '"Solicitante" para quem só faz pedidos (qualquer texto vale como Solicitante). Vazio: almoxarifado, com acesso a tudo.'
  }
};

function notasDaAba_(nomeAntigo, cabecalho) {
  if (nomeAntigo === 'Consumo') return consumoNotesByIndex_(cabecalho);
  if (nomeAntigo === 'Importar') return importarNotesByIndex_(cabecalho);
  var docs = ABAS_NOTAS[nomeAntigo] || {};
  var notas = {};
  cabecalho.forEach(function (h, i) { var t = docs[String(h).trim()]; if (t) notas[i] = t; });
  return notas;
}

// Aplica nas outras abas o mesmo visual da aba Estoque (verde com linhas alternadas, cabeçalho
// em negrito, texto cinza, filtro e cabeçalho fixo) e troca os nomes. Não mexe em nenhum dado.
function padronizarAbas_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var estoque = getSheet_();
  var modelo = estoque.getRange(2, 1);
  var cor = modelo.getFontColor(), fonte = modelo.getFontFamily(), tamanho = modelo.getFontSize();
  var feitas = [];
  ['Requisições', 'Separação', 'Histórico', 'Erros', 'Consumo', 'Autorizados', 'Importar'].forEach(function (nome) {
    var sh = aba_(ss, nome);
    if (!sh) return;
    var colunas = sh.getLastColumn();
    if (colunas) {
      var tudo = sh.getRange(1, 1, sh.getMaxRows(), colunas);
      tudo.setFontColor(cor).setFontFamily(fonte).setFontSize(tamanho);
      sh.getBandings().forEach(function (b) { b.remove(); });
      tudo.applyRowBanding(SpreadsheetApp.BandingTheme.GREEN, true, false);
      sh.getRange(1, 1, 1, colunas).setFontWeight('bold').setFontColor('#000000');
      sh.setFrozenRows(1);
      if (!sh.getFilter()) tudo.createFilter();
      applyHeaderNotes_(sh, notasDaAba_(nome, sh.getRange(1, 1, 1, colunas).getValues()[0]));
    }
    var novo = NOMES_ABAS[nome];
    if (novo && sh.getName() !== novo) sh.setName(novo);
    feitas.push(sh.getName());
  });
  return feitas;
}

function padronizarAbasMenu() {
  var feitas = comLock_(padronizarAbas_);
  SpreadsheetApp.getUi().alert('Abas padronizadas', feitas.join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}

// Cria/limpa a aba "Importar" e formata o Código como texto (preserva zeros à esquerda).
function prepararImportar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = aba_(ss, IMPORTAR_SHEET);
  if (!sh) sh = ss.insertSheet(IMPORTAR_SHEET);
  sh.clearContents();
  sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@'); // coluna A (Código) como texto
  ss.setActiveSheet(sh);
  SpreadsheetApp.getUi().alert('Aba "Importar" pronta',
    'Cole aqui a tabela copiada do sistema — COM a linha de títulos — a partir da célula A1.\n\n' +
    'COLUNAS OBRIGATÓRIAS (reconhecidas pelo nome, em qualquer ordem):\n' +
    '  • "Código" (ou "Código Interno")\n' +
    '  • "Quantidade" (ou "Estoque Sistema")\n' +
    'Opcionais: "Descrição" e "Unidade de Distribuição".\n' +
    'Qualquer outra coluna é ignorada.\n\n' +
    '⚠️ COLE A LISTA COMPLETA DO SISTEMA, não um filtro ou parte dela:\n' +
    'todo item da aba Estoque que NÃO estiver aqui será zerado (Estoque Sistema = 0) e ' +
    'marcado como "Sem estoque". Fotos, localização e o resto do enriquecimento são ' +
    'preservados — mas a situação muda.\n\n' +
    'Depois use o menu: 🔄 Almoxarifado → 2) Atualizar estoque.',
    SpreadsheetApp.getUi().ButtonSet.OK);
}

// Chamado pelo menu: roda a mesclagem e mostra o resumo.
function atualizarEstoqueMenu() {
  var ui = SpreadsheetApp.getUi();
  // Mesmo lock do doPost: a mesclagem lê a aba Estoque inteira e regrava tudo de uma vez.
  // Sem o lock, uma conferência ou foto gravada pelo app no meio disso era apagada.
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) {
    ui.alert('Atualizar estoque', 'O app está gravando agora. Tente de novo em alguns segundos.', ui.ButtonSet.OK);
    return;
  }
  var res;
  // BKP-07: cópia de segurança ANTES de mesclar — é a operação que regrava a aba inteira.
  try { backupDiario(); }
  catch (eBkp) {
    lock.releaseLock();
    ui.alert('Atualizar estoque', 'Não consegui fazer o backup antes de mesclar, então não mesclei.\n\nMotivo: ' + eBkp, ui.ButtonSet.OK);
    return;
  }
  try { res = atualizarEstoque_(); SpreadsheetApp.flush(); }
  finally { lock.releaseLock(); }
  if (!res.ok) { ui.alert('Atualizar estoque', res.error, ui.ButtonSet.OK); return; }
  ui.alert('Estoque atualizado',
    'Atualizados: ' + res.atualizados + '\n' +
    'Novos: ' + res.novos + '\n' +
    'Marcados "Sem estoque": ' + res.semEstoque,
    ui.ButtonSet.OK);
}

// Mapeia as colunas da aba Importar pelo cabeçalho.
function buildImportColMap_(headerRow) {
  var map = {};
  headerRow.forEach(function (h, i) {
    var k = norm_(h);
    if (k === 'codigo' || k === 'codigo interno') { if (map.codigo === undefined) map.codigo = i; }
    else if (k === 'descricao') { if (map.descricao === undefined) map.descricao = i; }
    else if (k === 'unidade de distribuicao' || k === 'unidade') { if (map.unidade === undefined) map.unidade = i; }
    else if (k === 'quantidade' || k === 'estoque sistema') { if (map.estoqueSistema === undefined) map.estoqueSistema = i; }
  });
  return map;
}

// Colunas que guardam TEXTO, mesmo quando parecem número (códigos) ou começam com "=".
var COLUNAS_TEXTO_ = ['codigo', 'codigoBarras', 'descricao', 'unidade', 'localizacao', 'observacoes', 'palavrasChave'];

// Formata como texto ('@') essas colunas nas linhas [linhaIni, linhaIni+n). Valor que já é
// número continua número; muda só o que for gravado dali em diante.
function formatarColunasTexto_(sheet, col, linhaIni, n) {
  COLUNAS_TEXTO_.forEach(function (k) {
    if (col[k] !== undefined) sheet.getRange(linhaIni, col[k] + 1, n, 1).setNumberFormat('@');
  });
}

// Código sem zeros à esquerda e sem espaços (casa 018937001 com 18937001).
function normCodigo_(c) {
  return String(c == null ? '' : c).replace(/\s+/g, '').replace(/^0+/, '');
}

// "63,00" / "1.234,00" -> número.
function parseNumBR_(v) {
  if (v === '' || v == null) return 0;
  if (typeof v === 'number') return v;
  var s = String(v).trim().replace(/\./g, '').replace(',', '.');
  var n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

// Mescla a aba "Importar" na aba "Estoque" por Código Interno, preservando o enriquecimento.
function atualizarEstoque_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var imp = aba_(ss, IMPORTAR_SHEET);
  if (!imp) return { ok: false, error: 'Crie a aba "' + IMPORTAR_SHEET + '" (menu 1) e cole os dados do sistema.' };
  var impVals = imp.getDataRange().getValues();
  if (impVals.length < 2) return { ok: false, error: 'A aba "' + IMPORTAR_SHEET + '" está vazia. Cole os dados COM o cabeçalho e tente de novo.' };

  var impCol = buildImportColMap_(impVals[0]);
  if (impCol.codigo === undefined || impCol.estoqueSistema === undefined)
    return { ok: false, error: 'Não achei as colunas "Código" e "Quantidade" no cabeçalho da aba "' + IMPORTAR_SHEET + '". Cole a tabela COM a linha de títulos.' };

  // Documenta os cabeçalhos reconhecidos da Importar (colar por cima apaga as notas; a
  // próxima mesclagem reaplica). Colunas não reconhecidas ficam sem nota, de propósito.
  applyHeaderNotes_(imp, importarNotesByIndex_(impVals[0]));

  var sheet = getSheet_();                 // garante a coluna "Situação"
  var data = sheet.getDataRange().getValues();
  var col = buildColMap_(data[0]);
  var width = data[0].length;

  // índice: código normalizado -> linha no array (0-based, inclui o cabeçalho)
  var idx = {};
  for (var r = 1; r < data.length; r++) {
    var cod = col.codigo !== undefined ? data[r][col.codigo] : '';
    if (cod === '' || cod === null) continue;
    idx[normCodigo_(cod)] = r;
  }

  function recalcDiff(rowArr) {
    if (col.diferenca === undefined || col.estoqueFisico === undefined) return;
    var fis = rowArr[col.estoqueFisico];
    if (fis === '' || fis === null) return;            // sem conferência -> não mexe
    var sis = col.estoqueSistema !== undefined ? Number(rowArr[col.estoqueSistema]) || 0 : 0;
    rowArr[col.diferenca] = (Number(fis) || 0) - sis;
  }

  var atualizados = 0, novos = 0, semEstoque = 0, vistos = {};

  for (var i = 1; i < impVals.length; i++) {
    var codigoRaw = String(impVals[i][impCol.codigo] == null ? '' : impVals[i][impCol.codigo]).trim();
    if (!codigoRaw) continue;
    var nc = normCodigo_(codigoRaw);
    vistos[nc] = true;
    var desc = impCol.descricao !== undefined ? String(impVals[i][impCol.descricao] || '') : '';
    var uni  = impCol.unidade   !== undefined ? String(impVals[i][impCol.unidade] || '') : '';
    var qtd  = parseNumBR_(impVals[i][impCol.estoqueSistema]);

    if (idx[nc] !== undefined) {                       // já existe -> atualiza só o sistema
      var rr = data[idx[nc]];
      if (col.descricao !== undefined && desc) rr[col.descricao] = desc;
      if (col.unidade !== undefined && uni)    rr[col.unidade] = uni;
      if (col.estoqueSistema !== undefined)    rr[col.estoqueSistema] = qtd;
      if (col.situacao !== undefined)          rr[col.situacao] = '';   // voltou ao sistema
      recalcDiff(rr);
      atualizados++;
    } else {                                            // novo -> linha nova
      var nr = [];
      for (var k = 0; k < width; k++) nr.push('');
      if (col.codigo !== undefined)         nr[col.codigo] = codigoRaw;
      if (col.descricao !== undefined)      nr[col.descricao] = desc;
      if (col.unidade !== undefined)        nr[col.unidade] = uni;
      if (col.estoqueSistema !== undefined) nr[col.estoqueSistema] = qtd;
      if (col.inventariado !== undefined)   nr[col.inventariado] = 'Não';
      data.push(nr);
      novos++;
    }
  }

  // Itens que sumiram do sistema -> Estoque Sistema = 0 + "Sem estoque"
  for (var r2 = 1; r2 < data.length; r2++) {
    var c2 = col.codigo !== undefined ? data[r2][col.codigo] : '';
    if (c2 === '' || c2 === null) continue;
    if (vistos[normCodigo_(c2)]) continue;             // veio no import -> ok
    var rr2 = data[r2];
    var jaSem = col.situacao !== undefined && String(rr2[col.situacao] || '') === 'Sem estoque';
    if (col.estoqueSistema !== undefined) rr2[col.estoqueSistema] = 0;
    if (col.situacao !== undefined)       rr2[col.situacao] = 'Sem estoque';
    recalcDiff(rr2);
    if (!jaSem) semEstoque++;
  }

  var need = data.length - sheet.getMaxRows();
  if (need > 0) sheet.insertRowsAfter(sheet.getMaxRows(), need);
  // Colunas de texto formatadas como texto ANTES de regravar: sem isso o Sheets converte o
  // código de um item novo ("018937001") e o código de barras em número, perdendo zeros.
  if (data.length > 1) formatarColunasTexto_(sheet, col, 2, data.length - 1);
  sheet.getRange(1, 1, data.length, width).setValues(data);

  return { ok: true, atualizados: atualizados, novos: novos, semEstoque: semEstoque };
}

/* ------------------------------------------------------------------ */
/* Backup da planilha (ver .specs/features/backup-planilha/spec.md)    */
/* ------------------------------------------------------------------ */

var BACKUP_PREFIXO = 'BACKUP ';
var BACKUP_MANTER = 30;
var BACKUP_PASTA_NOME = 'Almoxarifado — Backups';

// Decide quais cópias vão para a lixeira. Função PURA (testada em tests/gs.test.js).
// lista: [{ id, nome, criado(ms) }]. Só conta arquivos cujo nome começa por BACKUP_PREFIXO;
// mantém os `manter` mais novos e devolve os ids dos demais.
function backupsParaApagar_(lista, manter) {
  return lista
    .filter(function (f) { return String(f.nome).indexOf(BACKUP_PREFIXO) === 0; })
    .sort(function (a, b) { return b.criado - a.criado; })
    .slice(manter)
    .map(function (f) { return f.id; });
}

// Pasta dos backups: a guardada em BACKUP_FOLDER_ID ou uma nova (BKP-06).
function getBackupFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('BACKUP_FOLDER_ID');
  if (id) {
    try {
      var f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (e) { /* pasta apagada ou sem acesso: cria outra */ }
  }
  var nova = DriveApp.createFolder(BACKUP_PASTA_NOME);
  props.setProperty('BACKUP_FOLDER_ID', nova.getId());
  return nova;
}

// Faz uma cópia completa da planilha e limpa as antigas. Chamada pelo gatilho diário
// (sem interface: um erro aqui gera o e-mail automático de falha do Google).
function backupDiario() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var pasta = getBackupFolder_();
  var quando = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone() || 'America/Sao_Paulo', 'yyyy-MM-dd HHmm');
  var nome = BACKUP_PREFIXO + ss.getName() + ' ' + quando;
  var copia = DriveApp.getFileById(ss.getId()).makeCopy(nome, pasta);   // BKP-01

  // BKP-02/03: lixeira (recuperável por 30 dias), nunca exclusão definitiva.
  var lista = [];
  var it = pasta.getFilesByType(MimeType.GOOGLE_SHEETS);
  while (it.hasNext()) {
    var f = it.next();
    lista.push({ id: f.getId(), nome: f.getName(), criado: f.getDateCreated().getTime() });
  }
  var apagar = backupsParaApagar_(lista, BACKUP_MANTER);
  apagar.forEach(function (id) {
    try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { Logger.log('backup: não consegui mandar ' + id + ' para a lixeira: ' + e); }
  });

  return { nome: nome, url: copia.getUrl(), pastaUrl: pasta.getUrl(), removidos: apagar.length };
}

// Menu: backup na hora (BKP-04) — antes de mesclar, por exemplo.
function backupAgoraMenu() {
  var ui = SpreadsheetApp.getUi();
  var r = backupDiario();
  ui.alert('Backup feito',
    'Cópia criada: ' + r.nome + '\n\nPasta dos backups:\n' + r.pastaUrl +
    (r.removidos ? '\n\n' + r.removidos + ' cópia(s) antiga(s) foram para a lixeira (mantidas as ' + BACKUP_MANTER + ' mais novas).' : ''),
    ui.ButtonSet.OK);
}

// Menu: cria o gatilho diário (3h). Rodar de novo não duplica (BKP-05).
function ativarBackupDiarioMenu() {
  var ui = SpreadsheetApp.getUi();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'backupDiario') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('backupDiario').timeBased().everyDays(1).atHour(3).create();
  var pasta = getBackupFolder_();
  ui.alert('Backup diário ativado',
    'Todo dia, por volta das 3h, uma cópia da planilha será guardada em:\n' + pasta.getUrl() +
    '\n\nFicam as ' + BACKUP_MANTER + ' mais novas. Se um backup falhar, o Google avisa por e-mail.',
    ui.ButtonSet.OK);
}

/* ------------------------------------------------------------------ */
/* Registro de erros e aviso por e-mail                               */
/* (ver .specs/features/monitoramento/spec.md)                        */
/* ------------------------------------------------------------------ */

var ERROS_SHEET = 'Erros';
var ERROS_HEADERS = ['Data/Hora', 'Origem', 'Ação', 'Mensagem', 'Detalhe', 'Usuário', 'Versão'];
var ERROS_MAX_LINHAS = 5000;   // MON-10: passou disto, remove as ERROS_PODAR mais antigas
var ERROS_PODAR = 1000;
var AVISO_JANELA_S = 3600;     // MON-02: no máximo 1 e-mail por hora por tipo de erro
var LOGERRO_MAX_HORA = 20;     // MON-07: relatos do app por usuário por hora

// O que fazer com um erro, pela mensagem (MON-04). Função PURA.
//   'ignorar'   sessão expirada: rotina, o app já manda para a tela de login
//   'registrar' sem permissão: vale saber, mas não é pane
//   'avisar'    todo o resto: registra e manda e-mail
function classificarErro_(mensagem) {
  var s = String(mensagem || '');
  if (/\bunauthorized\b/i.test(s)) return 'ignorar';
  if (/\bforbidden\b/i.test(s)) return 'registrar';
  return 'avisar';
}

// Agrupa erros "iguais" que só diferem em números (código do item, linha, tempo).
function tipoDoErro_(mensagem) {
  return String(mensagem || '').replace(/\d+/g, '#').slice(0, 120);
}

function hashCurto_(s) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(s), Utilities.Charset.UTF_8));
}

function getErrosSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = aba_(ss, ERROS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ERROS_SHEET);
    sh.getRange(1, 1, 1, ERROS_HEADERS.length).setValues([ERROS_HEADERS]);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Grava uma linha na aba Erros e, se pedido, avisa o dono. NUNCA lança: um defeito no
// registro não pode derrubar a requisição que estava sendo atendida.
// e: { origem, acao, mensagem, detalhe, usuario, versao, avisar }
function registrarErro_(e) {
  try {
    var msg = semChave_(String(e.mensagem || '')).slice(0, 500);       // MON-11
    var det = semChave_(String(e.detalhe || '')).slice(0, 2000);
    var sh = getErrosSheet_();
    sh.appendRow([new Date(), e.origem || '', e.acao || '', msg, det, e.usuario || '', e.versao || '']);
    if (sh.getLastRow() - 1 > ERROS_MAX_LINHAS) sh.deleteRows(2, ERROS_PODAR);   // MON-10
    if (e.avisar) {
      avisarDono_(
        (e.origem || '') + '|' + (e.acao || '') + '|' + tipoDoErro_(msg),
        'Erro no ' + (e.origem === 'app' ? 'app' : 'servidor') + ': ' + (e.acao || '?'),
        'Mensagem: ' + msg + '\n\nUsuário: ' + (e.usuario || '—') + '\nVersão: ' + (e.versao || '—') +
        '\n\nDetalhe:\n' + (det || '—'));
    }
  } catch (x) {
    try { Logger.log('registrarErro_ falhou: ' + x); } catch (x2) {}
  }
}

// E-mail ao dono com freio: 1 por hora por tipo (MON-02). O que for suprimido é contado e
// informado no próximo e-mail (MON-03).
function avisarDono_(chave, assunto, corpo) {
  var cache = CacheService.getScriptCache();
  var h = hashCurto_(chave);
  var kJanela = 'aviso_' + h, kConta = 'avisoN_' + h;
  if (cache.get(kJanela)) {
    cache.put(kConta, String(Number(cache.get(kConta) || 0) + 1), 21600);
    return false;
  }
  var repetidos = Number(cache.get(kConta) || 0);
  var props = PropertiesService.getScriptProperties();
  var para = props.getProperty('ALERTA_EMAIL') || Session.getEffectiveUser().getEmail();
  if (!para) return false;
  MailApp.sendEmail(para, '[Almoxarifado] ' + assunto,
    corpo + (repetidos ? '\n\nEste erro se repetiu ' + repetidos + ' vez(es) desde o último aviso.' : '') +
    '\n\nTodos os registros: aba "' + ERROS_SHEET + '" da planilha.');
  cache.put(kJanela, '1', AVISO_JANELA_S);
  cache.put(kConta, '0', 21600);
  return true;
}

// Ação "logErro": o app relata um erro dele (MON-05/07/08). Já passou pelo requireAuth_.
function logErroApp_(body) {
  var cache = CacheService.getScriptCache();
  var k = 'logerr_' + hashCurto_(body._email || '');
  var n = Number(cache.get(k) || 0);
  if (n >= LOGERRO_MAX_HORA) return { ok: true, ignorado: true };
  cache.put(k, String(n + 1), 3600);
  registrarErro_({
    origem: 'app', acao: String(body.tipo || 'js').slice(0, 40),
    mensagem: body.mensagem, detalhe: body.detalhe,
    usuario: body._email, versao: String(body.versao || '').slice(0, 20), avisar: true
  });
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Ambiente de teste (ver .specs/features/ambiente-teste/spec.md)      */
/* ------------------------------------------------------------------ */

// 'teste' quando a Propriedade AMBIENTE = teste; senão 'producao' (AMB-01).
function ambiente_() {
  var v = PropertiesService.getScriptProperties().getProperty('AMBIENTE');
  return String(v || '').trim().toLowerCase() === 'teste' ? 'teste' : 'producao';
}

// Itens inventados que exercitam as regras do app. NUNCA dados reais.
// [código, código de barras, descrição, unidade, localização, sistema, conferido, mínimo, validade(dias a partir de hoje), aviso, situação]
var ITENS_FICTICIOS_ = [
  ['90000001', '7890000000017', 'CANETA ESFEROGRAFICA AZUL',          '1.0 - UNIDADE',  'Prateleira 1', 120, '',  20, '',  '', ''],
  ['90000002', '7890000000024', 'CANETA ESFEROGRAFICA PRETA',         '1.0 - UNIDADE',  'Prateleira 1', 15,  '',  20, '',  '', ''],   // abaixo do mínimo
  ['90000003', '',              'PAPEL A4 BRANCO 75G RESMA 500 FOLHAS', '1.0 - RESMA',  'Prateleira 2', 40,  38,  10, '',  '', ''],   // já conferido, diferença -2
  ['90000004', '',              'ALCOOL GEL 70% 500ML',               '1.0 - FRASCO',   'Armário 3',    24,  '',  5,  15,  30, ''],  // validade próxima
  ['90000005', '',              'DETERGENTE NEUTRO 500ML',            '1.0 - FRASCO',   'Armário 3',    0,   '',  '', 200, 30, 'Sem estoque'],
  ['018900006', '',             'GRAMPO PARA GRAMPEADOR 26/6',        '1.0 - CAIXA C-10', 'Gaveta A',   50,  '',  '', '',  '', ''],   // zero à esquerda + unidade com hífen
  ['90000007', '7890000000079', 'RODO DE BORRACHA 40CM',              '1.0 - UNIDADE',  'Depósito',     6,   '',  2,  '',  '', ''],
  ['90000008', '',              'SACO PLASTICO PARA LIXO PRETO 100L', '1.0 - PACOTE',   'Depósito',     30,  '',  10, '',  '', ''],
  ['90000009', '',              'MOUSE OPTICO USB',                   '1.0 - UNIDADE',  'Sala TI',      8,   '',  '', '',  '', ''],
  ['90000010', '',              'CABO HDMI 2 METROS',                 '1.0 - UNIDADE',  'Sala TI',      12,  12,  '', '',  '', ''],
  ['90000011', '',              'FITA ADESIVA TRANSPARENTE 45MM',     '1.0 - ROLO',     'Gaveta B',     60,  '',  15, '',  '', ''],
  ['90000012', '',              'LUVA DE PROCEDIMENTO TAM M',         '1.0 - CAIXA',    'Armário 3',    9,   '',  4,  45,  60, '']
];

// Gera os dados fictícios na planilha de TESTE. Recusa em qualquer outra (AMB-03).
// Devolve { ok, itens } ou { ok:false, error }. Separada do menu para poder ser testada.
function gerarDadosFicticios_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ambiente_() !== 'teste' || String(ss.getName()).indexOf('TESTE') < 0) {
    return { ok: false, error: 'Recusado: isto só roda numa planilha cujo nome contém "TESTE" ' +
      'E com a Propriedade do script AMBIENTE = teste. Nada foi alterado.' };
  }
  var sheet = getSheet_();
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var col = buildColMap_(headers);
  var hoje = new Date();
  var linhas = ITENS_FICTICIOS_.map(function (f) {
    var row = headers.map(function () { return ''; });
    function por(chave, v) { if (col[chave] !== undefined) row[col[chave]] = v; }
    por('codigo', f[0]); por('codigoBarras', f[1]); por('descricao', f[2] + ' (FICTÍCIO)');   // AMB-05
    por('unidade', f[3]); por('localizacao', f[4]); por('estoqueSistema', f[5]);
    por('estoqueFisico', f[6]); por('estoqueMinimo', f[7]); por('diasAviso', f[9]); por('situacao', f[10]);
    if (f[8] !== '') por('validade', new Date(hoje.getTime() + f[8] * 86400000));
    if (f[6] !== '') { por('inventariado', 'Sim'); por('diferenca', f[6] - f[5]); }
    else por('inventariado', 'Não');
    return row;
  });
  // AMB-04: troca só as linhas de dados; cabeçalhos ficam; Autorizados nem é aberta.
  if (sheet.getLastRow() > 1) sheet.deleteRows(2, sheet.getLastRow() - 1);
  formatarColunasTexto_(sheet, col, 2, linhas.length);
  sheet.getRange(2, 1, linhas.length, headers.length).setValues(linhas);
  var consumo = getConsumoSheet_();
  if (consumo.getLastRow() > 1) consumo.deleteRows(2, consumo.getLastRow() - 1);
  return { ok: true, itens: linhas.length };
}

function gerarDadosFicticiosMenu() {
  var ui = SpreadsheetApp.getUi();
  if (ui.alert('Gerar dados fictícios',
      'Isto APAGA as linhas das abas Estoque e Consumo DESTA planilha e coloca itens inventados.\n\n' +
      'Só funciona na planilha de TESTE. Continuar?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  var r = gerarDadosFicticios_();
  ui.alert('Gerar dados fictícios', r.ok ? r.itens + ' itens fictícios criados.' : r.error, ui.ButtonSet.OK);
}

/* ------------------------------------------------------------------ */
/* Requisição por foto — lê "Cód. Bem" e "Qtd. Solicitada"            */
/* ------------------------------------------------------------------ */

var PROMPT_REQUISICAO = 'A imagem mostra uma requisição de materiais em forma de tabela. ' +
  'Para cada linha de item, copie o código da coluna "Cód. Bem" (só dígitos, mantendo os zeros ' +
  'à esquerda) e o número da coluna "Qtd. Solicitada". Não use "Qtd. Autorizada", "Qtd. Liberada", ' +
  'consumo nem valores. Se um código ou quantidade estiver ilegível, pule a linha e some 1 em ' +
  '"ilegiveis". Nunca invente. Responda só com JSON: ' +
  '{"itens":[{"codigo":"006092003","quantidade":1}],"ilegiveis":0}';

function lerRequisicao_(body) {
  var img = body.image;
  if (!img || !img.data) return { ok: false, error: 'Nenhuma foto recebida.' };
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('GEMINI_API_KEY');
  if (!key) return { ok: false, error: 'Leitura por foto indisponível: falta a GEMINI_API_KEY.' };
  var model = props.getProperty('GEMINI_VISION_MODEL') || GEMINI_TEXT_MODEL;
  var falha = { ok: false, error: 'Não consegui ler a requisição. Tire outra foto, mais de perto e sem reflexo.' };

  var resp = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': key },
    payload: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT_REQUISICAO }, { inline_data: { mime_type: img.mime || 'image/jpeg', data: img.data } }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 }
    })
  });
  if (resp.getResponseCode() !== 200) return falha;

  var obj;
  try {
    var json = JSON.parse(resp.getContentText());
    obj = JSON.parse(primeiroObjetoJson_(json.candidates[0].content.parts[0].text));
  } catch (e) { return falha; }

  var itens = [], ilegiveis = Number(obj && obj.ilegiveis) || 0;
  ((obj && obj.itens) || []).forEach(function (it) {
    var codigo = String((it && it.codigo) || '').replace(/\s+/g, '');
    var qtd = Number(it && it.quantidade);
    if (/^\d+$/.test(codigo) && qtd > 0) itens.push({ codigo: codigo, quantidade: qtd });
    else ilegiveis++;
  });
  if (!itens.length) return falha;
  return { ok: true, itens: itens, ilegiveis: ilegiveis };
}

/* ------------------------------------------------------------------ */
/* Histórico de alterações — quem mudou o quê (aba "Histórico")       */
/* ------------------------------------------------------------------ */

var HISTORICO_SHEET = 'Histórico';
var HISTORICO_HEADERS = ['Data/Hora', 'Usuário', 'Código Interno', 'Campo', 'Valor antigo', 'Valor novo'];
var CAMPOS_HISTORICO_ = [['estoqueFisico', 'Conferido'], ['inventariado', 'Status do Inventário'],
  ['localizacao', 'Localização'], ['codigoBarras', 'Código de Barras'], ['estoqueMinimo', 'Estoque Mínimo'],
  ['validade', 'Data de Validade'], ['diasAviso', 'Dias para Aviso de Validade'], ['observacoes', 'Observações']];

function dataBr_(d, comHora) {
  function p(n) { return (n < 10 ? '0' : '') + n; }
  var dia = p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
  return comHora ? dia + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) : dia;
}

function textoHistorico_(v) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return dataBr_(v, false);
  return String(v);
}

// mudancas: [[campo, antes, depois]]. Falha aqui NUNCA impede o salvamento do item.
// Chamar com o lock do script preso.
function registrarHistorico_(usuario, codigo, mudancas) {
  if (!mudancas.length) return;
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = aba_(ss, HISTORICO_SHEET);
    if (!sh) {
      sh = ss.insertSheet(HISTORICO_SHEET);
      sh.getRange(1, 1, 1, HISTORICO_HEADERS.length).setValues([HISTORICO_HEADERS]);
      sh.setFrozenRows(1);
    }
    var agora = dataBr_(new Date(), true);
    var linhas = mudancas.map(function (m) {
      return [agora, String(usuario || ''), String(codigo), m[0], String(m[1]), String(m[2])];
    });
    var alvo = sh.getRange(sh.getLastRow() + 1, 1, linhas.length, HISTORICO_HEADERS.length);
    alvo.setNumberFormat('@');   // código com zero à esquerda, e "=..." não vira fórmula
    alvo.setValues(linhas);
  } catch (e) {
    console.warn('Histórico não gravado: ' + e);
  }
}

// As 15 alterações mais recentes de um item.
function getHistorico_(codigo) {
  var sh = aba_(SpreadsheetApp.getActiveSpreadsheet(), HISTORICO_SHEET);
  var lista = [];
  if (sh && sh.getLastRow() > 1) {
    var vals = sh.getRange(2, 1, sh.getLastRow() - 1, HISTORICO_HEADERS.length).getValues();
    for (var i = vals.length - 1; i >= 0 && lista.length < 15; i--) {
      if (String(vals[i][2]) !== String(codigo)) continue;
      lista.push({ quando: textoHistorico_(vals[i][0]), usuario: String(vals[i][1]), campo: String(vals[i][3]),
        antes: String(vals[i][4]), depois: String(vals[i][5]) });
    }
  }
  return { ok: true, historico: lista };
}

/* ------------------------------------------------------------------ */
/* Separação compartilhada — requisições na nuvem (feature separacao-nuvem) */
/* ------------------------------------------------------------------ */

var SEP_REQ_SHEET = 'Requisições';
var SEP_REQ_HEADERS = ['Requisição', 'Situação', 'Responsável', 'Criada em', 'Criada por', 'Assumida em', 'Concluída em', 'Solicitante', 'Origem'];
var SEP_ITENS_SHEET = 'Separação';
var SEP_ITENS_HEADERS = ['Requisição', 'Código Interno', 'Quantidade', 'Separado', 'Separado por', 'Separado em', 'Entregue'];
var SEP_ABERTA = 'Aberta', SEP_EM_SEPARACAO = 'Em separação', SEP_CONCLUIDA = 'Concluída';
var SEP_CANCELADA = 'Cancelada';   // pedido do app que o almoxarifado recusou (USO-12): só quem pediu vê

// Número da requisição: o que o SIPAC mostra (ex.: 35365). Sem espaços.
function sepReq_(v) {
  var r = String(v == null ? '' : v).replace(/\s+/g, '');
  return /^[A-Za-z0-9._\/-]{1,30}$/.test(r) ? r : '';
}

// Cria a aba (com cabeçalho e formato de texto) se ainda não existir. Só chamar ao gravar.
function sepAba_(nome, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = aba_(ss, nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), headers.length).setNumberFormat('@');
  }
  // abas criadas antes de uma coluna nova existir: acrescenta o cabeçalho que falta (SEP-11)
  if (sh.getLastColumn() < headers.length) {
    sh.getRange(1, sh.getLastColumn() + 1, 1, headers.length - sh.getLastColumn()).setValues([headers.slice(sh.getLastColumn())]);
    sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), headers.length).setNumberFormat('@');
  }
  return sh;
}

function sepLinhas_(sh, n) {
  var last = sh.getLastRow();
  return last >= 2 ? sh.getRange(2, 1, last - 1, n).getValues() : [];
}

// Linha (1-based) da requisição na aba Requisições, ou -1.
function sepAcharReq_(sh, req) {
  var v = sepLinhas_(sh, 1);
  for (var i = 0; i < v.length; i++) if (String(v[i][0]) === req) return i + 2;
  return -1;
}

// body: { req, itens: [{codigo, quantidade}] }. Códigos repetidos somam. Não sobrescreve.
function separacaoCriar_(body) {
  var req = sepReq_(body.req);
  if (!req) return { ok: false, error: 'Informe o número da requisição (letras, números, ponto, hífen ou barra).' };
  var soma = {}, ordem = [];
  (body.itens || []).forEach(function (it) {
    var cod = String((it && it.codigo) || '').replace(/\s+/g, '');
    var qtd = Number(it && it.quantidade);
    if (!cod || !(qtd > 0)) return;
    if (soma[cod] === undefined) { soma[cod] = 0; ordem.push(cod); }
    soma[cod] += qtd;
  });
  if (!ordem.length) return { ok: false, error: 'Nenhum item válido na requisição.' };

  var shReq = sepAba_(SEP_REQ_SHEET, SEP_REQ_HEADERS);
  if (sepAcharReq_(shReq, req) > 0) return { ok: false, existe: true, error: 'A requisição ' + req + ' já está cadastrada.' };
  var shIt = sepAba_(SEP_ITENS_SHEET, SEP_ITENS_HEADERS);

  var agora = dataBr_(new Date(), true);
  var linhaReq = shReq.getRange(shReq.getLastRow() + 1, 1, 1, SEP_REQ_HEADERS.length);
  linhaReq.setNumberFormat('@');
  linhaReq.setValues([[req, SEP_ABERTA, '', agora, String(body._email || ''), '', '', String(body.solicitante || '').replace(/\s+/g, ' ').trim().slice(0, 80), '']]);

  var linhas = ordem.map(function (c) { return [req, c, soma[c], '', '', '', '']; });
  var alvo = shIt.getRange(shIt.getLastRow() + 1, 1, linhas.length, SEP_ITENS_HEADERS.length);
  alvo.setNumberFormat('@');
  alvo.setValues(linhas);
  return { ok: true, req: req, itens: ordem.length };
}

// Assume a requisição. Já com outra pessoa → recusa e diz quem (a menos que body.forcar).
function separacaoAssumir_(body) {
  var req = sepReq_(body.req), sh = sepAba_(SEP_REQ_SHEET, SEP_REQ_HEADERS);
  var r = sepAcharReq_(sh, req);
  if (r < 0) return { ok: false, error: 'Requisição não encontrada: ' + req };
  var linha = sh.getRange(r, 1, 1, SEP_REQ_HEADERS.length).getValues()[0];
  var eu = String(body._email || '');
  if (String(linha[1]) === SEP_CONCLUIDA) return { ok: false, error: 'A requisição ' + req + ' já foi concluída.' };
  if (String(linha[1]) === SEP_CANCELADA) return { ok: false, error: 'O pedido ' + req + ' foi cancelado.' };
  var dono = String(linha[2]);
  if (dono && dono !== eu && !body.forcar) {
    return { ok: false, ocupada: true, responsavel: dono, error: 'A requisição ' + req + ' já está com ' + dono + '.' };
  }
  sh.getRange(r, 2, 1, 2).setValues([[SEP_EM_SEPARACAO, eu]]);
  sh.getRange(r, 6).setValue(dono === eu ? String(linha[5]) : dataBr_(new Date(), true));
  return { ok: true, responsavel: eu };
}

// Só quem assumiu marca. Regravar o mesmo valor não muda nada (reenvio da fila é seguro).
// body: { req, codigo, separado }
function separacaoMarcar_(body) {
  var req = sepReq_(body.req);
  var shReq = sepAba_(SEP_REQ_SHEET, SEP_REQ_HEADERS);
  var r = sepAcharReq_(shReq, req);
  if (r < 0) return { ok: false, error: 'Requisição não encontrada: ' + req };
  var linha = shReq.getRange(r, 1, 1, SEP_REQ_HEADERS.length).getValues()[0];
  var eu = String(body._email || '');
  if (String(linha[1]) === SEP_CONCLUIDA) return { ok: false, error: 'A requisição ' + req + ' já foi concluída.' };
  if (String(linha[1]) === SEP_CANCELADA) return { ok: false, error: 'O pedido ' + req + ' foi cancelado.' };
  if (String(linha[2]) !== eu) {
    return { ok: false, error: 'A requisição ' + req + ' está com ' + (linha[2] || 'ninguém') + '. Assuma antes de marcar.' };
  }
  var shIt = sepAba_(SEP_ITENS_SHEET, SEP_ITENS_HEADERS);
  var v = sepLinhas_(shIt, SEP_ITENS_HEADERS.length);
  var alvo = norm_(body.codigo);
  for (var i = 0; i < v.length; i++) {
    if (String(v[i][0]) !== req || norm_(v[i][1]) !== alvo) continue;
    var ja = String(v[i][3]) === 'Sim';
    var temQtd = body.entregue !== undefined && body.entregue !== null && body.entregue !== '';
    var entregue = temQtd ? Math.max(0, Math.min(Number(body.entregue) || 0, 100000)) : '';
    if (!!body.separado === ja && (!temQtd || String(v[i][6]) === String(entregue))) return { ok: true, igual: true };
    var cel = shIt.getRange(i + 2, 4, 1, 4);
    cel.setValues(body.separado ? [['Sim', eu, dataBr_(new Date(), true), String(entregue)]] : [['', '', '', '']]);
    return { ok: true };
  }
  return { ok: false, error: 'Item ' + body.codigo + ' não está na requisição ' + req + '.' };
}

function separacaoConcluir_(body) {
  var req = sepReq_(body.req), sh = sepAba_(SEP_REQ_SHEET, SEP_REQ_HEADERS);
  var r = sepAcharReq_(sh, req);
  if (r < 0) return { ok: false, error: 'Requisição não encontrada: ' + req };
  var linha = sh.getRange(r, 1, 1, SEP_REQ_HEADERS.length).getValues()[0];
  if (String(linha[1]) === SEP_CONCLUIDA) return { ok: true, igual: true };
  if (String(linha[1]) === SEP_CANCELADA) return { ok: false, error: 'O pedido ' + req + ' foi cancelado.' };
  var eu = String(body._email || '');
  if (String(linha[2]) !== eu) {
    return { ok: false, error: 'A requisição ' + req + ' está com ' + (linha[2] || 'ninguém') + '. Só quem assumiu conclui.' };
  }
  // REQ-05: só o pedido feito no app vira saída (a requisição do SIPAC já é a baixa oficial).
  // Antes de concluir: se falhar, continua aberta e a repetição não duplica (id fixo por item).
  if (String(linha[8]) === 'app') {
    var baixa = baixarPedido_(req, String(linha[7]), eu);
    if (!baixa.ok) return baixa;
  }
  sh.getRange(r, 2).setValue(SEP_CONCLUIDA);
  sh.getRange(r, 7).setValue(dataBr_(new Date(), true));
  return { ok: true };
}

// Remove a requisição e seus itens (cadastro errado). Não mexe no estoque.
// Pedido do app ainda não concluído não é apagado: fica "Cancelada", para quem pediu saber (USO-12).
function separacaoExcluir_(body) {
  var req = sepReq_(body.req), sh = sepAba_(SEP_REQ_SHEET, SEP_REQ_HEADERS);
  var r = sepAcharReq_(sh, req);
  if (r < 0) return { ok: true, igual: true };
  var linha = sh.getRange(r, 1, 1, SEP_REQ_HEADERS.length).getValues()[0];
  if (String(linha[8]) === 'app' && String(linha[1]) !== SEP_CONCLUIDA) {
    sh.getRange(r, 2).setValue(SEP_CANCELADA);
    return { ok: true, cancelada: true };
  }
  sh.deleteRow(r);
  var shIt = sepAba_(SEP_ITENS_SHEET, SEP_ITENS_HEADERS);
  var v = sepLinhas_(shIt, 1);
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === req) shIt.deleteRow(i + 2);
  return { ok: true };
}

// Requisições abertas ou em separação + as 10 concluídas mais recentes, com seus itens.
// Com `dono`, só os pedidos que essa pessoa fez no app.
function getSeparacoes_(dono) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var shReq = aba_(ss, SEP_REQ_SHEET), shIt = aba_(ss, SEP_ITENS_SHEET);
  if (!shReq || shReq.getLastRow() < 2) return { ok: true, requisicoes: [] };
  var reqs = sepLinhas_(shReq, SEP_REQ_HEADERS.length);
  var itens = shIt ? sepLinhas_(shIt, SEP_ITENS_HEADERS.length) : [];
  var porReq = {};
  itens.forEach(function (v) {
    var k = String(v[0]);
    (porReq[k] = porReq[k] || []).push({ codigo: String(v[1]), quantidade: Number(v[2]) || 0,
      separado: String(v[3]) === 'Sim', separadoPor: String(v[4]),
      entregue: v[6] === '' || v[6] === undefined ? null : Number(v[6]) });
  });
  var lista = [], concluidas = 0;
  for (var i = reqs.length - 1; i >= 0; i--) {            // mais recentes primeiro
    var v = reqs[i], sit = String(v[1]);
    if (dono && (String(v[8]) !== 'app' || String(v[4]) !== dono)) continue;
    if (sit === SEP_CANCELADA && !dono) continue;
    if ((sit === SEP_CONCLUIDA || sit === SEP_CANCELADA) && ++concluidas > 10) continue;
    lista.push({ req: String(v[0]), situacao: sit, responsavel: String(v[2]), criadaEm: textoHistorico_(v[3]),
      criadaPor: String(v[4]), assumidaEm: textoHistorico_(v[5]), concluidaEm: textoHistorico_(v[6]), solicitante: String(v[7] || ''),
      origem: String(v[8] || ''),
      itens: porReq[String(v[0])] || [] });
  }
  return { ok: true, requisicoes: lista };
}

/* ------------------------------------------------------------------ */
/* Pedido feito pelo solicitante (feature requisicao-solicitante)      */
/* ------------------------------------------------------------------ */

var FAV_SHEET = 'Favoritos';
var FAV_HEADERS = ['E-mail', 'Código Interno'];

function itensDoEstoque_() {
  var values = getSheet_().getDataRange().getValues();
  var col = buildColMap_(values[0]);
  var texto = function (row, k) { return col[k] === undefined ? '' : String(row[col[k]] || ''); };
  return values.slice(1).filter(function (row) { return texto(row, 'codigo') !== ''; }).map(function (row) {
    var imagens = texto(row, 'imagens');
    return { codigo: texto(row, 'codigo'), codigoBarras: texto(row, 'codigoBarras'), descricao: texto(row, 'descricao'),
      unidade: texto(row, 'unidade'), palavrasChave: texto(row, 'palavrasChave'),
      imagens: imagens ? imagens.split(',').map(function (s) { return s.trim(); }).filter(String) : [] };
  });
}

// Tudo o que o solicitante recebe: itens SEM quantidades nem localização, favoritos e os pedidos dele.
function catalogoSolicitante_(email) {
  var sh = aba_(SpreadsheetApp.getActiveSpreadsheet(), FAV_SHEET);
  var favoritos = !sh ? [] : sepLinhas_(sh, 2)
    .filter(function (v) { return String(v[0]) === email; }).map(function (v) { return String(v[1]); });
  var pedidos = getSeparacoes_(email).requisicoes.map(function (r) {
    var fim = r.situacao === SEP_CONCLUIDA;
    return { req: r.req, situacao: r.situacao, criadaEm: r.criadaEm, concluidaEm: r.concluidaEm,
      itens: r.itens.map(function (i) {                       // REQ-06: o entregue só aparece no fim
        return { codigo: i.codigo, quantidade: i.quantidade,
          entregue: !fim ? null : !i.separado ? 0 : i.entregue === null ? i.quantidade : i.entregue };
      }) };
  });
  return { ok: true, perfil: 'solicitante', rows: itensDoEstoque_(), favoritos: favoritos, pedidos: pedidos, ambiente: ambiente_() };
}

// body: { req: 'P…' (gerado no app), itens: [{codigo, quantidade}] }. Reenvio não duplica (REQ-03).
function pedidoCriar_(body) {
  var req = sepReq_(body.req);
  if (!/^P[0-9A-Z-]{6,29}$/.test(req)) return { ok: false, error: 'Número de pedido inválido.' };
  var existe = {};
  itensDoEstoque_().forEach(function (it) { existe[it.codigo] = true; });
  var itens = (body.itens || []).filter(function (i) {
    return i && existe[String(i.codigo)] && Number(i.quantidade) > 0 && Number(i.quantidade) <= 100000;
  });
  if (!itens.length || itens.length > 200) return { ok: false, error: 'Nenhum item válido no pedido.' };

  var shReq = sepAba_(SEP_REQ_SHEET, SEP_REQ_HEADERS);
  var r = sepAcharReq_(shReq, req);
  if (r > 0) {
    var dono = String(shReq.getRange(r, 5).getValues()[0][0]);
    return dono === body._email ? { ok: true, igual: true, req: req } : { ok: false, error: 'Número de pedido já usado.' };
  }
  var nome = String(body._nome || body._email || '').replace(/^[=+\-@\s]+/, '');
  var res = separacaoCriar_({ req: req, itens: itens, solicitante: nome, _email: body._email });
  if (!res.ok) return res;
  var cel = shReq.getRange(sepAcharReq_(shReq, req), 9);
  cel.setNumberFormat('@');
  cel.setValue('app');
  return res;
}

// body: { codigo, favorito }. Repetir não muda nada (REQ-07).
function favoritar_(body) {
  var codigo = String(body.codigo || ''), email = String(body._email || '');
  if (!codigo || codigo.length > 40 || /^[=+]/.test(codigo)) return { ok: false, error: 'Item inválido.' };
  var sh = sepAba_(FAV_SHEET, FAV_HEADERS);
  var v = sepLinhas_(sh, 2);
  for (var i = v.length - 1; i >= 0; i--) {
    if (String(v[i][0]) !== email || String(v[i][1]) !== codigo) continue;
    if (!body.favorito) sh.deleteRow(i + 2);
    return { ok: true };
  }
  if (body.favorito) {
    var linha = sh.getRange(sh.getLastRow() + 1, 1, 1, 2);
    linha.setNumberFormat('@');
    linha.setValues([[email, codigo]]);
  }
  return { ok: true };
}

// Uma saída por item entregue, no nome do solicitante. O id fixo impede lançar duas vezes.
function baixarPedido_(req, solicitante, autor) {
  var descricao = {};
  itensDoEstoque_().forEach(function (it) { descricao[it.codigo] = it.descricao; });
  var agora = new Date().toISOString();
  var entries = sepLinhas_(sepAba_(SEP_ITENS_SHEET, SEP_ITENS_HEADERS), SEP_ITENS_HEADERS.length)
    .filter(function (v) { return String(v[0]) === req && String(v[3]) === 'Sim'; })
    .map(function (v) {
      var cod = String(v[1]);
      return { id: 'ped-' + req + '-' + cod, dataHora: agora, codigo: cod, descricao: descricao[cod] || '',
        quantidade: v[6] === '' ? Number(v[2]) || 0 : Number(v[6]) || 0, solicitante: solicitante, observacao: 'Pedido ' + req };
    })
    .filter(function (e) { return e.quantidade > 0; });
  return entries.length ? addConsumo_({ entries: entries, _email: autor }) : { ok: true };
}
