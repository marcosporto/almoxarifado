# Testing Infrastructure

**Analyzed:** 2026-06-25
**Atualizado:** 2026-09-28 — a busca ganhou testes junto com a feature de busca por foto.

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
4. Testar **offline** (desligar a rede) e depois sincronizar.

## Test Coverage Matrix
| Code Layer | Required Test Type | Location Pattern | Status |
| ---------- | ------------------ | ---------------- | ------ |
| `natCmp`, `normCod`, `fmtDate`, `ymd` | unit | `tests/utils.test.js` | ✅ |
| `esc`, `fmtDateTime`, `fmtUnidade` | unit | `tests/utils.test.js` | ✅ |
| `norm`, `escapeRe_` | unit | `tests/utils.test.js` | ✅ |
| `searchScore_`, `searchFilter_` (busca digitada) | unit | `tests/search.test.js` | ✅ pesos travados: 10000 código exato, 2000 começo de código, 200 começo de descrição, 20 palavra inteira, 12 palavra-chave, 5 pedaço |
| `photoScore_`, `searchFilterFoto_` (modo foto) | unit | `tests/search.test.js` | ✅ **total do projeto: 89 testes** |
| Backend da busca por foto (`descreverFotoIA_`, ação `buscarPorFoto`) | — | — | ❌ não carrega no Node. Verificação por `diagnosticarGeminiVisao()` no editor do Apps Script, que chama o caminho de produção com uma foto real da pasta do Drive. |
| `parseImport` | unit | `tests/` | ❌ **não é pura** — lê o DOM (`linhas()`) e a variável global `items`. Precisa receber os dados por parâmetro antes de poder ser testada. |
| `driveId`, `driveThumb`, `driveLh3`, `driveFull` | unit | `tests/` | ❌ são puras; ainda no `index.html`. `driveId()` extrai o ID do arquivo por regex — vale teste. |
| Helpers do backend (`isoDate_`, `parseYmd_`, `buildColMap_`, `aliases_`) | unit | `tests/` | ❌ vivem no `apps-script.gs`, que é colado inteiro no editor do Apps Script. Testá-los exige decidir antes como dividir esse arquivo (ver ROADMAP). |
| Sincronização / IndexedDB (`mergeWithPending`, `syncNow`) | integration | `tests/` | ❌ maior risco do projeto (perda de dados conferidos offline) e o mais caro de testar. |
| Fluxos de UI (conferir, separação, consumo) | e2e (opcional) | — | ❌ |

## Gate Check Commands
| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | antes de cada commit | `npm test` |
| Full | antes de publicar | `npm test` + roteiro manual acima |
| Build | — | (não há etapa de build) |

## Método usado nas extrações
Antes de mover cada função, a versão nova foi comparada com a original sobre centenas
ou milhares de entradas (incluindo aleatórias) para provar que a saída é idêntica.
Refatoração não pode mudar comportamento — e num projeto sem testes prévios, essa
comparação é a única forma de saber. Vale repetir nas próximas.

## Próximo passo sugerido
Sobraram no `index.html` as funções de Drive (`driveId` e as três que dependem dela).
Depois delas, `parseImport` — que exige uma refatoração pequena (receber as duas
listas por parâmetro em vez de ler o DOM) e é onde mora risco real de importar
requisição errada.

> Os testes escritos até aqui já encontraram **três problemas reais** que a verificação
> manual não pegou: o código só de zeros em `normCod()`, a unidade com hífen em
> `fmtUnidade()` (ambos em `CONCERNS.md`) e, na busca por foto, uma regra de mínimo que eu
> havia escrito estrita demais e que teria recriado a regra E dentro do modo foto.

> **E um limite importante, aprendido no uso real (2026-09-27):** teste de função pura não
> pega erro de **ligação entre camadas**. A `photoScore_` estava correta e coberta, provando
> que um termo igual ao código de barras vale 10000 — mas o frontend guardava só as palavras
> da IA e deixava o número do OCR de fora da pontuação. Suíte verde, funcionalidade quebrada.
> O que pega isso é o roteiro manual.
