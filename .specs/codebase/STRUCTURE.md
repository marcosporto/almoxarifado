# STRUCTURE — onde fica cada coisa

## Arquivos do projeto

| Arquivo | Linhas (aprox., 2026-11-25) | O que é |
|---------|------|---------|
| `index.html` | ~1750 | Tela e orquestração: HTML + CSS (`<style>`) + JavaScript (`<script>`) |
| `js/utils.js` | ~100 | Funções puras de formatação/normalização e `criarLimitador` |
| `js/search.js` | ~140 | Pontuação da busca digitada e do modo foto |
| `js/sync.js` | ~90 | Decisões puras da fila offline (merge, campos alterados, payload) |
| `js/regras.js` | ~60 | Regras de estoque (alertas de mínimo e validade, requisição colada) |
| `apps-script.gs` | ~1990 | Backend (API) no Google Apps Script |
| `sw.js` | ~80 | Service Worker (cache offline; `js/` versionados por `?v=`) |
| `manifest.json`, `icon.svg`, `logo.svg` | — | PWA e marca |
| `tests/` | — | Testes (`node:test`) e `helpers/` (carregar o `.gs`, Google simulado) |
| `scripts/verificar.js` | — | Verificação de sintaxe e formatação (`npm run check`) |
| `.github/workflows/ci.yml` | — | CI: testes, verificações e busca de segredos |
| `docs/` | — | `PROCESSO.md`, `CONFIG.md`, `AMBIENTE-TESTE.md` |
| `CLAUDE.md` | — | Contexto para sessões do Claude Code |
| `LEIA-ME.md` | — | O que é, como desenvolver, publicar, backup e avisos |
| `.specs/` | — | Especificações e decisões (documentação viva) |

## Mapa interno do `index.html`
Como tudo está num arquivo só, vale saber por blocos (as linhas mudam ao editar):

- **`<style>`** — CSS organizado por seção com comentários `/* ===== ... ===== */`:
  identidade visual, app bar, status/sync, filtros, cards, modais, bottom nav.
- **`<body>`** — cabeçalho, barra de status, filtros, lista de itens e **modais**
  (config, scanner, separação, imagem, importar, consumo, saída, relatório, confirmação).
- **`<script>`** — agrupado por comentários de seção:
  - IndexedDB (helpers `db`, `idbGet`, `idbPut`…)
  - Modais (com histórico p/ botão Voltar) e diálogos próprios (`confirmDialog`, etc.)
  - Carregamento (`loadData`, `mergeWithPending`)
  - Render (`render`, `card`)
  - Ações de inventário (`confirmInv`, `salvarCampos`, `gatherFields`)
  - Fotos (`addPhotos`, `compress`, `delImage`)
  - Fila + sincronização (`enqueue`, `syncNow`)
  - Scanner QR (`startScan`, `scanInto`, `scanSearch`)
  - Separação (`renderPick`, `addToPick`, `parseImport`, `doImport`)
  - Consumo (`loadConsumo`, `novaSaida`, `gerarPlanilha`)
  - Utils (`driveId`, `natCmp`, `esc`, `fmtDate`…) e Init (`window.onload`)

## Mapa interno do `apps-script.gs`
- Configuração: `SHEET_NAME`, `COLUMNS`, `CONSUMO_HEADERS`.
- Helpers de coluna: `buildColMap_`, `aliases_`, `norm_`, `ensureColumns_`.
- API: `doGet`, `doPost` e os handlers (`pushItem_`, `uploadImages_`, `addConsumo_`…).
- Seções mais novas (fim do arquivo): mesclagem da importação, **backup** (`backupDiario`),
  **registro de erros** (`registrarErro_`, `avisarDono_`, `logErroApp_`) e **ambiente de teste**
  (`ambiente_`, `gerarDadosFicticios_`).
- Funções utilitárias rodadas à mão no editor: `autorizarDrive`, `padronizarPlanilha`, `diagnosticar*`.

> Convenção observada: funções com `_` no fim são **internas** (não aparecem no
> seletor de funções do editor do Apps Script).
