# Testing Infrastructure

**Analyzed:** 2026-06-25
**Atualizado:** 2026-11-25 — backend testado no Node (Google simulado), regras de estoque extraídas, CI no GitHub.

## Test Frameworks
- **Unit:** runner nativo do Node (`node:test` + `node:assert`). **Sem dependências** —
  o `package.json` não declara nenhuma. (Existe uma pasta `node_modules/` com 6 pacotes
  órfãos — `cac`, `nanoid`, `picocolors`, `siginfo`, `source-map-js` — restos da tentativa
  de instalar o Vitest que o Drive travou. Está no `.gitignore`, nada a usa, e pode ser
  apagada.)
- **E2E:** nenhum.
- **Coverage:** não medido (o Node tem `--experimental-test-coverage`, ainda não ligado).

> **Por que o runner nativo e não Vitest?** O Vitest exigiria `node_modules`, e a pasta
> do projeto fica dentro do Google Drive: a instalação não completa (o Drive trava os
> arquivos durante a sincronização) e deixaria milhares de arquivos sincronizando para
> sempre. O runner embutido no Node resolve o mesmo problema com zero instalação, o que
> também combina com a decisão "sem build" registrada em `STACK.md`.

## Test Organization
- **Location:** `tests/`
- **Naming:** `<assunto>.test.js` (o Node descobre `**/*.test.js` sozinho).
- **Structure:** um `describe` por função, com os casos em português dizendo *por que*
  aquele caso importa, não só o que ele faz.
- **Módulos testados:**
  - `js/utils.js` — funções puras genéricas (`natCmp`, `normCod`, `norm`, `escapeRe_`,
    `fmtDate`, `ymd`, `esc`, `fmtDateTime`, `fmtUnidade`).
  - `js/search.js` — a pontuação da busca (`searchScore_`, `searchFilter_`) e a do modo foto
    (`photoScore_`, `searchFilterFoto_`). Depende de `utils.js` carregado antes: no navegador
    pela ordem das tags `<script>`, no teste pelo `require` anterior.
  Os dois são carregados pelo navegador como script comum (definem globais, como antes) e
  pelo Node como módulo CommonJS. O bloco no fim de cada arquivo faz as duas coisas.

## Test Execution
| Comando | O que faz |
| ------- | --------- |
| `npm test` | roda todos os testes uma vez |
| `npm run test:watch` | re-roda a cada alteração de arquivo |
| `node --test` | equivalente ao `npm test`, sem passar pelo npm |

Verificação **manual** continua necessária para o que os testes não cobrem:
1. Servir os arquivos por HTTPS (GitHub Pages ou servidor local).
2. Configurar a URL do Apps Script no ⚙️.
3. Conferir item, tirar foto, ler QR, importar requisição, gerar Excel.
4. Testar **offline** (desligar a rede## Test Coverage Matrix
**Total: 195 testes** em 7 arquivos (`npm test`). O CI roda todos em Node 22 e 24 a cada envio.

| Code Layer | Tipo | Onde | Status |
| ---------- | ---- | ---- | ------ |
| Formatação e normalização (`natCmp`, `normCod`, `norm`, `esc`, `fmtDate`, `fmtUnidade`…), `criarLimitador` | unit | `tests/utils.test.js` (50) | ✅ |
| Busca digitada e modo foto (`searchScore_`, `photoScore_`, `searchFilterFoto_`) | unit | `tests/search.test.js` (41) | ✅ pesos travados; critérios `BFOTO-*` no nome |
| Fila offline (`mergePending`, `changedFields`, `buildPayload`, `applyFields`) | unit | `tests/sync.test.js` (16) | ✅ |
| Regras de estoque (`belowMin`, `nearExpiry`, `findItemByCodigoEm`, `parseRequisicao`) | unit | `tests/regras.test.js` (20) | ✅ extraídas com prova de equivalência (15.000 comparações) |
| Backend de ponta a ponta pelo `doPost`: conferência, consumo, mesclagem, fotos, acesso, texto na planilha, `getSheet_`, `primeiroObjetoJson_`, busca por foto | integration | `tests/gs-regras.test.js` (45) | ✅ com teste de mutação |
| Backup, monitoramento, ambiente de teste (`BKP-*`, `MON-*`, `AMB-*`) | unit/integration | `tests/gs.test.js` (20) | ✅ |
| Versão: `APP_VERSION` = `CACHE` = `?v=` dos `js/` | estático | `tests/version.test.js` (3) | ✅ |
| Sintaxe de todo JS + formatação | estático | `scripts/verificar.js` (`npm run check`) | ✅ |
| `syncNow` (laço, uma execução por vez) e IndexedDB | integration | — | ❌ depende do navegador; as decisões puras dele estão em `js/sync.js` |
| Chamadas reais às APIs de IA | — | — | ❌ por desenho: verificadas por `diagnosticarGeminiVisao()` / `diagnosticarGeminiTexto()` no editor |
| Fluxos de tela (conferir, separação, consumo, câmera) | e2e | — | ❌ roteiro manual abaixo, no ambiente de teste |

## Como o backend é testado no Node
- `tests/helpers/carregar-gs.js` roda o `apps-script.gs` **sem alterá-lo** num contexto
  isolado (`node:vm`). Serviço do Google não simulado lança erro ao ser tocado: nenhum teste
  passa por acidente.
- `tests/helpers/google-falso.js` simula planilha, Drive (com lixeira), cache com relógio
  controlável, e-mail, trava e o tokeninfo do login. A planilha simulada **converte texto como o
  Sheets real** (número fora de célula `'@'`, `=` vira fórmula) — foi isso que revelou o
  defeito do código de item novo perdendo zeros na mesclagem.
- `post(gs, corpo)` / `get(gs, params)` chamam `doPost`/`doGet` e devolvem o JSON.

## Gate Check Commands
| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | antes de cada commit | `npm run ci` |
| Full | antes de publicar | `npm run ci` + roteiro manual no **ambiente de teste** (`docs/AMBIENTE-TESTE.md`) |
| Build | — | (não há etapa de build) |

## Roteiro manual (o que os testes não cobrem)
1. App apontando para o ambiente de teste (selo TESTE visível).
2. Conferir item, tirar foto, ler QR, importar requisição, gerar Excel, buscar por foto.
3. **Offline** (modo avião): conferir e editar; recarregar o app (a edição continua); voltar a
   rede e sincronizar (contador chega a 0).
4. Registrar uma saída e conferir um item logo em seguida → **1** linha na aba Consumo.

## Método usado nas extrações
Antes de mover cada função, a versão nova é comparada com a original (tirada do git) sobre
milhares de entradas, inclusive aleatórias, para provar que a saída é idêntica. Refatoração
não pode mudar comportamento. Vale repetir nas próximas.

## Teste de mutação (prova de que o teste testa)
Para regra crítica, plante o defeito numa cópia (ex.: inverter o sinal da Diferença), rode o
teste e confirme que **reprova**; depois restaure e confira o hash do arquivo. Feito em
2026-11-25 para Diferença, deduplicação do consumo, trava da lixeira e fallback de `getSheet_`.
