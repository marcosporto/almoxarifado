# Graph Report - almoxarifado  (2026-10-22)

## Corpus Check
- 38 files · ~51,676 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .gs 1)

## Summary
- 648 nodes · 1234 edges · 30 communities (29 shown, 1 thin omitted)
- Extraction: 86% EXTRACTED · 14% INFERRED · 0% AMBIGUOUS · INFERRED: 167 edges (avg confidence: 0.9)
- Token cost: 511,995 input · 0 output

## Community Hubs (Navigation)
- Login com Google e Autoria
- Requisitos da Busca por Foto
- Integracao de IA e Cota
- Interface e Cards do App
- Dicionario de Dados da Planilha
- Funcoes Puras e Pontuacao
- Tratamento de Foto por IA
- Palavras-chave e Busca Inteligente
- Arquitetura Offline-First
- Colunas e Abas da Planilha
- Descricao da Foto no Cadastro
- Sessao e Login no Frontend
- Atualizar Estoque (Mesclagem)
- Separacao e Consumo
- Dividas Tecnicas e Roadmap
- Fila de Sincronizacao
- Dialogos e Importacao
- Service Worker e Versao
- Convencoes do Projeto
- Stack e Escopo do Produto
- Manifesto do PWA
- Acoes de Inventario
- Configuracao de Testes
- Identidade Visual UDESC
- Consumo e Rota de Separacao
- Servicos Externos do Google
- Captura e Edicao de Foto
- Metodologia Spec-Driven
- Publicacao do Backend
- Shell do Service Worker

## God Nodes (most connected - your core abstractions)
1. `Busca de item por foto da camera (feature)` - 34 edges
2. `Descricao da foto guardada no cadastro (feature)` - 24 edges
3. `Tratamento de foto por IA - opcional, desligado por padrao (feature)` - 22 edges
4. `Aba Estoque (um item por linha)` - 20 edges
5. `syncNow` - 17 edges
6. `T14: Verificacao fim a fim (UAT manual)` - 17 edges
7. `STATE — memória viva do projeto` - 16 edges
8. `Busca Inteligente + Palavras-chave (IA) (feature)` - 15 edges
9. `render` - 14 edges
10. `ROADMAP — entregue e ideias` - 14 edges

## Surprising Connections (you probably didn't know these)
- `icon.svg — ícone instalável maskable (logo UDESC branco sobre azulejo verde-escuro #054B28)` --implements--> `Identidade visual (Manual da Marca UDESC)`  [INFERRED]
  icon.svg → .specs/codebase/CONVENTIONS.md
- `logo.svg — logo oficial UDESC branco (vertical_negativo, fundo transparente)` --implements--> `Identidade visual (Manual da Marca UDESC)`  [INFERRED]
  logo.svg → .specs/codebase/CONVENTIONS.md
- `icon.svg — ícone instalável maskable (logo UDESC branco sobre azulejo verde-escuro #054B28)` --references--> `PWA (manifest.json + Service Worker)`  [INFERRED]
  icon.svg → .specs/codebase/STACK.md
- `icon.svg (ícone do app, logo UDESC)` --references--> `icon.svg — ícone instalável maskable (logo UDESC branco sobre azulejo verde-escuro #054B28)`  [EXTRACTED]
  .specs/codebase/STRUCTURE.md → icon.svg
- `Logo oficial da marca em vez de recriação (v32)` --rationale_for--> `icon.svg — ícone instalável maskable (logo UDESC branco sobre azulejo verde-escuro #054B28)`  [EXTRACTED]
  .specs/project/STATE.md → icon.svg

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Fluxo offline-first: gravar local, enfileirar, sincronizar** — index_enqueue, index_refreshpending, index_syncnow, index_mergewithpending, index_savesnapshot, index_offline_first_queue, index_idempotency_opkey [EXTRACTED 1.00]
- **Fluxo da busca de item por foto (camera + IA)** — index_buscarporfoto, index_compress, index_avisofoto, index_fotoocupado, index_limparbuscafoto, index_render, index_foto_modo, index_seq_guard [EXTRACTED 1.00]
- **Fluxo de autenticacao com Login Google** — index_rendergooglebutton, index_handlecredentialresponse, index_parsejwt, index_savesession, index_getsessiondb, index_requireauth, index_handleautherror, index_isautherror, index_authtoken, index_logout [EXTRACTED 1.00]
- **Ponte de vocabulario entre o que a IA ve e o que esta no cadastro** — _specs_features_busca_por_foto_spec_photoscore, _specs_features_busca_palavras_chave_design_coluna_palavras_chave, _specs_features_descricao_foto_ia_spec_coluna_palavras_chave_da_foto, _specs_features_busca_por_foto_spec_ciclo_que_conserta_sozinho, _specs_features_descricao_foto_ia_spec_nao_determinismo_da_ia [INFERRED 0.85]
- **Caminho de TEXTO do Gemini compartilhado pelas tres features de IA** — _specs_features_busca_palavras_chave_design_gerarpalavraschavelote, _specs_features_busca_por_foto_spec_descreverfotoia, _specs_features_busca_por_foto_spec_gemini_2_5_flash_lite, _specs_features_tratamento_foto_ia_spec_bug_cota_http_429, _specs_features_tratamento_foto_ia_spec_gemini_api_key [INFERRED 0.85]
- **Portao de premissa: provar a dependencia externa antes de construir** — _specs_features_busca_por_foto_tasks_t1, _specs_features_busca_por_foto_spec_bfoto_21, _specs_features_busca_por_foto_spec_diagnosticargeminivisao, _specs_features_busca_palavras_chave_design_diagnosticargeminitexto [INFERRED 0.75]
- **Fluxo de autenticacao fim a fim do login com Google** — _specs_features_login_google_design_tela_de_login, _specs_features_login_google_design_gerenciador_de_sessao, _specs_features_login_google_design_guarda_de_autenticacao, _specs_features_login_google_design_sessao_indexeddb, _specs_features_login_google_design_aba_autorizados [EXTRACTED 1.00]
- **Cadeia de rastreabilidade: requisito -> guarda -> task do backend** — _specs_features_login_google_spec_auth_04, _specs_features_login_google_spec_auth_05, _specs_features_login_google_design_requireauth_, _specs_features_login_google_tasks_t6 [EXTRACTED 1.00]
- **Fonte unica de texto das colunas (codigo -> nota -> doc)** — _specs_features_dicionario_dados_tasks_column_docs, _specs_features_dicionario_dados_tasks_consumo_docs, _specs_features_dicionario_dados_tasks_applyheadernotes_, _specs_features_dicionario_dados_tasks_data_dictionary_md [EXTRACTED 1.00]
- **Fluxo offline-first: snapshot, fila, merge e sincronizacao** — _specs_codebase_architecture_kv_snapshot, _specs_codebase_architecture_queue, _specs_codebase_architecture_syncnow, _specs_codebase_architecture_mergewithpending, _specs_codebase_architecture_dopost [EXTRACTED 1.00]
- **Pipeline da busca de item por foto (camera, Gemini, pontuacao, cadastro)** — _specs_codebase_integrations_buscarporfoto, _specs_codebase_integrations_gemini, _specs_codebase_testing_photoscore, _specs_codebase_data_dictionary_palavraschave, _specs_project_state_identificador_etiqueta [INFERRED 0.85]
- **Versao do app espalhada entre codigo, cache e commit** — _specs_codebase_conventions_app_version, _specs_codebase_concerns_versao_duplicada, _specs_codebase_architecture_sw_js, _specs_project_roadmap_automatizar_versao [EXTRACTED 1.00]

## Communities (30 total, 1 thin omitted)

### Community 0 - "Login com Google e Autoria"
Cohesion: 0.06
Nodes (63): Agent's Discretion (o 'como' tecnico fica para o Design), CONCERNS.md (codebase) - 'API do backend e publica', Ideia diferida: papeis/permissoes distintos, Feature Boundary do login com Google, Modelo de dados: aba 'Autorizados' na planilha, apps-script.gs (backend Apps Script), authToken(), CacheService como cache da validacao do cracha (+55 more)

### Community 1 - "Requisitos da Busca por Foto"
Cohesion: 0.07
Nodes (56): BFOTO-01: Botao de camera na barra de busca abre a captura, BFOTO-02: Foto a 768 px via compress(), enviada em buscarPorFoto, BFOTO-03: Acao protegida por requireAuth_, BFOTO-04: Sucesso preenche a barra e entra em modo foto, BFOTO-05: Foto descartavel: sem Drive, sem planilha, sem fila, BFOTO-06: Resultado usa o card() normal, BFOTO-07: Modelo trocavel por GEMINI_VISION_MODEL, BFOTO-08: Prompt ancorado, pt-br, pode responder vazio (+48 more)

### Community 2 - "Integracao de IA e Cota"
Cohesion: 0.07
Nodes (23): Coluna Código de Barras (codigoBarras), Coluna Palavras-chave (palavrasChave), Ação buscarPorFoto (foto em inline_data), Gemini (IA do Google) — gemini-2.5-flash-lite, GEMINI_API_KEY (Script Properties), GEMINI_VISION_MODEL (modelo trocável), OpenRouter (modelos de imagem), Geração de palavras-chave por IA (menu da planilha) (+15 more)

### Community 3 - "Interface e Cards do App"
Cohesion: 0.09
Nodes (35): avisoFoto, belowMin, buscarPorFoto, card, clearLoc, closeModal, closeNavSilent, driveFull (+27 more)

### Community 4 - "Dicionario de Dados da Planilha"
Cohesion: 0.13
Nodes (32): Fora de escopo: ajuda in-app no index.html, buildColMap_ (mapeamento de colunas por nome), .specs/codebase/DATA-DICTIONARY.md, Dicionario de Dados / Planilha Autoexplicativa (feature), DICT-01: notas nos cabecalhos da aba Estoque, DICT-02: notas nos cabecalhos da aba Consumo, DICT-03: idempotencia das notas, DICT-04: falha de setNote() nao quebra o fluxo (+24 more)

### Community 5 - "Funcoes Puras e Pontuacao"
Cohesion: 0.10
Nodes (27): fmtUnidade() corta no último hífen (unidade errada na tela), js/utils.js (funções puras extraídas), searchScore_ / searchFilter_ (pesos travados), pareceIdentificador_(), photoDetalhe_(), photoScore_(), searchFilter_(), searchFilterFoto_() (+19 more)

### Community 6 - "Tratamento de Foto por IA"
Cohesion: 0.12
Nodes (27): compress() - foto quadrada 1:1 com fundo branco, _debugIA na resposta do upload, GEMINI_API_KEY (caminho de texto), Propriedade OPENROUTER_IMAGE_MODEL, PROMPT_TRATAMENTO (fundo branco, sombra de contato, fidelidade), R1: Foto capturada/comprimida sai quadrada (1:1, ~1024px, fundo branco), R10: Tratamento opcional e desligado por padrao, controlado por TRATAR_FOTO, R2: APP_VERSION e CACHE sobem juntos para v33 (+19 more)

### Community 7 - "Palavras-chave e Busca Inteligente"
Cohesion: 0.14
Nodes (29): Coluna Palavras-chave (COLUMNS, aliases_, WANT_KEYS), Design da Busca Inteligente + Palavras-chave, diagnosticarGeminiTexto(), GEMINI_TEXT_MODEL = gemini-2.5-flash-lite, gerarPalavrasChave_() - orquestrador do lote, gerarPalavrasChaveLote_(descricoes), matchScore_(it, tokens) - matcher compartilhado, Menu 'Almoxarifado > 3) Gerar palavras-chave (IA)' (+21 more)

### Community 8 - "Arquitetura Offline-First"
Cohesion: 0.09
Nodes (26): Operação de fila consumo → addConsumo, Mapeamento de colunas por nome (aliases), apps-script.gs (Web App /exec), Operação de fila deleteConsumo, Operação de fila deleteImage, ARCHITECTURE — como as peças se encaixam, doGet (ler), doPost (gravar) (+18 more)

### Community 9 - "Colunas e Abas da Planilha"
Cohesion: 0.11
Nodes (26): API do backend pública sem autenticação (resolvido na v24), normCod() e o casamento por zeros à esquerda, requireAuth_ (exige crachá Google + lista de autorizados), Aba Autorizados (e-mails com permissão), Aba Estoque (um item por linha), Aba Importar (área de trabalho da mesclagem), Coluna Código Interno (codigo), COLUMN_DOCS / CONSUMO_DOCS (notas nos cabeçalhos) (+18 more)

### Community 10 - "Descricao da Foto no Cadastro"
Cohesion: 0.11
Nodes (18): Coluna Palavras-chave (peso 12 no modo foto), Coluna Palavras-chave da Foto, descreverFotosLote_() - lote por menu na planilha, Descricao da foto guardada no cadastro (feature), DFOTO-01: Coluna Palavras-chave da Foto garantida na planilha, DFOTO-02: Menu processa so itens com foto e sem descricao, DFOTO-03: Re-rodar e seguro (nao sobrescreve), DFOTO-04: Varias fotos: uniao das palavras, sem repetir (+10 more)

### Community 11 - "Sessao e Login no Frontend"
Cohesion: 0.14
Nodes (20): authToken, Backend Apps Script (Web App /exec), clearSession, getSessionDb, handleAuthError, handleCredentialResponse, hideLogin, idbGet (+12 more)

### Community 12 - "Atualizar Estoque (Mesclagem)"
Cohesion: 0.12
Nodes (11): Aba 'Estoque' (planilha de dados do app), Aba 'Importar' (area de colagem com Codigo como texto), AE-01: casar por Codigo Interno ignorando zeros a esquerda, AE-02: item existente atualiza so Descricao/Unidade/Estoque Sistema, AE-03: item novo e adicionado (nao inventariado, enriquecimento vazio), AE-04: item ausente no import vira Estoque Sistema 0 + 'Sem estoque', AE-05: item que volta a aparecer tem o sinal 'Sem estoque' limpo, AE-06: parsear numero no formato BR ('63,00' -> 63) (+3 more)

### Community 13 - "Separacao e Consumo"
Cohesion: 0.16
Nodes (16): addToPick, bindClick, clearPick, confirmDialog, delConsumo, delPick, promptDialog, refreshConsumo (+8 more)

### Community 14 - "Dividas Tecnicas e Roadmap"
Cohesion: 0.18
Nodes (15): Dependência de CDN jsDelivr (SRI verificado na v31), CONCERNS — pontos de atenção e dívidas técnicas, Dívida técnica: frontend inteiro num único arquivo, index.html (~1180 linhas), parseImport (importar requisição), TESTING — infraestrutura de testes, driveId / driveThumb / driveLh3 / driveFull, parseImport (não é pura — lê o DOM) (+7 more)

### Community 15 - "Fila de Sincronizacao"
Cohesion: 0.25
Nodes (12): afterLoad, db, delPendingImage, idbAll, idbDel, mergeWithPending, refreshPending, removePendingConsumo (+4 more)

### Community 16 - "Dialogos e Importacao"
Cohesion: 0.21
Nodes (11): alertDialog, doImport, doImportConsumo, enqueueConsumo, findItemByCodigo, gerarPlanilha, linhas, novaSaida (+3 more)

### Community 17 - "Service Worker e Versao"
Cohesion: 0.17
Nodes (8): Cache do app shell, index.html (app inteiro), sw.js (Service Worker), Área frágil: versão duplicada em index.html e sw.js, sw.js (~63 linhas), Runner nativo do Node (node:test + node:assert), Automatizar o número da versão, compress() gera foto quadrada 1:1 (v33)

### Community 18 - "Convencoes do Projeto"
Cohesion: 0.20
Nodes (11): APP_VERSION e CACHE trocados juntos, Convenção de commits em português com a versão, CONVENTIONS — os combinados do projeto, esc() em todo valor dinâmico (anti-XSS), Funções internas terminam com _, Convenção: tudo em português, jsonOut_ (respostas { ok: true/false }), apps-script.gs (~535 linhas) (+3 more)

### Community 19 - "Stack e Escopo do Produto"
Cohesion: 0.20
Nodes (11): cdn.jsdelivr.net (html5-qrcode, xlsx), Google Apps Script (API JSON doGet/doPost), STACK — tecnologias usadas, html5-qrcode 2.3.8, js/search.js (pontuação da busca, inclusive modo foto), xlsx (SheetJS) 0.18.5, Chefia geral (recebe a planilha de consumo), Conferente / almoxarife (usuário principal) (+3 more)

### Community 20 - "Manifesto do PWA"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, scope, short_name (+2 more)

### Community 21 - "Acoes de Inventario"
Cohesion: 0.33
Nodes (10): applyFields, confirmInv, delImage, elVal, enqueue, gatherFields, idbPut, msg (+2 more)

### Community 22 - "Configuracao de Testes"
Cohesion: 0.20
Nodes (9): description, engines, node, name, private, scripts, test, test:watch (+1 more)

### Community 23 - "Identidade Visual UDESC"
Cohesion: 0.31
Nodes (8): Identidade visual (Manual da Marca UDESC), PWA (manifest.json + Service Worker), icon.svg (ícone do app, logo UDESC), manifest.json (configuração do PWA), Objetivos do produto (offline-first, PWA, planilha central, identidade UDESC), icon.svg — ícone instalável maskable (logo UDESC branco sobre azulejo verde-escuro #054B28), icon.svg no pacote publicado, logo.svg — logo oficial UDESC branco (vertical_negativo, fundo transparente)

### Community 24 - "Consumo e Rota de Separacao"
Cohesion: 0.25
Nodes (8): Aba Consumo (um lançamento por linha), CONSUMO_HEADERS (colunas posicionais), Coluna Localização (localizacao), Ideia: botão dar baixa no card do item, Lista de separação com rota por localização, LEIA-ME.md — guia de publicação, Publicação do frontend no GitHub Pages, Rota de separação em ordem alfanumérica natural

### Community 25 - "Servicos Externos do Google"
Cohesion: 0.22
Nodes (9): Coluna Imagens (imagens), INTEGRATIONS — serviços externos, getSheet_ / getConsumoSheet_, GitHub Pages (hospedagem HTTPS do frontend), Google Drive (pasta Almoxarifado UDESC - Imagens), Google Sheets como banco de dados, IMG_FOLDER_ID (Script Properties), GitHub Pages (HTTPS obrigatório) (+1 more)

### Community 26 - "Captura e Edicao de Foto"
Cohesion: 0.29
Nodes (8): compress, girarFoto, openImport, openModal, openSaida, pickPhotos, renderFotosReview, rotate90

### Community 27 - "Metodologia Spec-Driven"
Cohesion: 0.38
Nodes (6): STRUCTURE — onde fica cada coisa, LEIA-ME.md (guia de publicação), Pasta .specs/ (documentação da metodologia), .specs/README.md — o cérebro documentado do projeto, Fluxo SPECIFY → DESIGN → TASKS → EXECUTE, Metodologia spec-driven (skill tlc-spec-driven)

### Community 28 - "Publicacao do Backend"
Cohesion: 0.33
Nodes (5): Google Apps Script publicado como Web App, almox_script_url no localStorage, localStorage (só a URL do backend), DEFAULT_SCRIPT_URL (URL fixa no código, v22), Publicação do backend (Implantar → App da Web → /exec)

## Ambiguous Edges - Review These
- `Fora de escopo (não é ERP, sem financeiro)` → `Decisão/feature: Login com Google`  [AMBIGUOUS]
  .specs/project/PROJECT.md · relation: conceptually_related_to

## Knowledge Gaps
- **62 isolated node(s):** `db`, `parseJwt`, `hideLogin`, `renderCfgUser`, `showError` (+57 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 110 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `TESTING — infraestrutura de testes` connect `Dividas Tecnicas e Roadmap` to `Integracao de IA e Cota`, `Funcoes Puras e Pontuacao`, `Arquitetura Offline-First`, `Service Worker e Versao`, `Metodologia Spec-Driven`?**
  _High betweenness centrality (0.115) - this node is a cross-community bridge._
- **What connects `db`, `parseJwt`, `hideLogin` to the rest of the system?**
  _62 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Login com Google e Autoria` be split into smaller, more focused modules?**
  _Cohesion score 0.05789473684210526 - nodes in this community are weakly interconnected._
- **Why does `photoScore_() - pontuacao do modo foto` connect `Requisitos da Busca por Foto` to `Descricao da Foto no Cadastro`, `Funcoes Puras e Pontuacao`, `Palavras-chave e Busca Inteligente`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **Should `Requisitos da Busca por Foto` be split into smaller, more focused modules?**
  _Cohesion score 0.06502732240437159 - nodes in this community are weakly interconnected._
- **Why does `Busca de item por foto da camera (feature)` connect `Requisitos da Busca por Foto` to `Descricao da Foto no Cadastro`, `Tratamento de Foto por IA`, `Palavras-chave e Busca Inteligente`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Fora de escopo (não é ERP, sem financeiro)` and `Decisão/feature: Login com Google`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._