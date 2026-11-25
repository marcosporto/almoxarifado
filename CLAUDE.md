# CLAUDE.md — Almoxarifado UDESC

Contexto para sessões do Claude Code. Fonte de verdade: os arquivos do repositório.
Detalhe e histórico de decisões ficam em `.specs/` — este arquivo aponta para lá.

## O que é

App de inventário do almoxarifado da UDESC (CEPLAN), usado no celular por quem confere
estoque: contar e confirmar itens, fotografar, ler QR/código de barras, buscar por foto
(IA), registrar saídas de material e montar listas de separação. **Offline-first**: tudo
funciona sem sinal e sincroniza depois. Desenvolvedor solo.

## Stack (sem build, sem dependências)

| Camada | O quê |
|---|---|
| Frontend | `index.html` (HTML + CSS + JS embutido) + `js/*.js` (funções puras) + `sw.js` (Service Worker). PWA servida pelo **GitHub Pages** a partir da `main` |
| Dados no aparelho | IndexedDB: `kv` (snapshot, sessão) e `queue` (fila de operações) |
| Backend | `apps-script.gs` — Google Apps Script vinculado à planilha, publicado como Web App (`doGet`/`doPost`) |
| Banco | Google Sheets (abas `Estoque`, `Consumo`, `Autorizados`, `Importar`, `Erros`); fotos no Drive |
| Login | Google Identity Services; o backend valida o ID token (`verifyToken_`) e a aba `Autorizados` |
| IA | Gemini (busca por foto, palavras-chave); OpenRouter (tratamento de foto, opcional) |
| Testes | `node:test` nativo, sem `node_modules` |

## Comandos

```bash
npm run ci      # o mesmo que o GitHub Actions: check + test. Rodar antes de todo commit
npm run check   # sintaxe de todo JS (inclusive o <script> do index.html e o .gs) + formatação
npm test        # todos os testes
node --test --test-name-pattern=BKP-02   # só os testes de um requisito
```

Abrir o app localmente: `python -m http.server 8080` na pasta e `http://localhost:8080`
(localhost conta como origem segura para câmera e Service Worker). O login Google só funciona
se `http://localhost:8080` estiver nas origens autorizadas do cliente OAuth; senão, teste no Pages.

## Mapa do código

- `index.html` — tela e orquestração (sync, câmera, diálogos). Grande; prefira extrair
  regra pura para `js/` com teste a crescer o `<script>`.
- `js/utils.js` (formatação, normalização) · `js/search.js` (pontuação da busca) ·
  `js/sync.js` (merge da fila, campos alterados, payload) · `js/regras.js` (alertas, requisição).
  Scripts comuns (não módulos ES): viram globais no navegador e `module.exports` no Node.
- `apps-script.gs` — seções: colunas por nome (`COLUMNS`, `buildColMap_`), auth, `doGet`,
  `doPost` (sob `LockService`), fotos, IA, consumo, mesclagem, backup, erros, ambiente de teste.
- `tests/` — `*.test.js`; `tests/helpers/carregar-gs.js` roda o `.gs` no Node e
  `tests/helpers/google-falso.js` simula Sheets/Drive/Cache/login **como o Sheets real**
  (texto numérico vira número fora de células `'@'`).

## Convenções (obrigatórias)

1. **Versão em 3 lugares, sempre juntos:** `APP_VERSION` (`index.html`), `CACHE` (`sw.js`) e o
   `?v=` de cada `js/*.js` nas tags e no `SHELL`. `tests/version.test.js` reprova se divergirem.
   Mudou frontend → sobe a versão.
2. **Backend mudou → nova versão da implantação** (Implantar → Gerenciar → lápis → Nova
   versão). Backend e frontend que dependem um do outro saem **juntos**.
3. **Fluxo spec-driven** (`docs/PROCESSO.md`): spec com IDs `WHEN … THEN … SHALL` em
   `.specs/features/<nome>/`, branch própria, commits pequenos `tipo(área): …` em português,
   ID do requisito no nome do teste.
4. Colunas da planilha são lidas **por nome**, nunca por posição.
5. Texto da planilha → HTML sempre por `esc()`; ações de tela por `data-act` + delegação
   (nunca dado em `onclick`).
6. Colunas de texto gravadas com formato `'@'` (`formatarColunasTexto_`, `setTexto`).
7. Escrita no `doPost` só dentro do lock; o que não grava (busca por foto, `logErro`) fica fora.
8. Segredos só nas Propriedades do script (`docs/CONFIG.md`). Nunca no código ou no git.
9. Testar mudança de backend no **ambiente de teste** (`docs/AMBIENTE-TESTE.md`), nunca na
   planilha real. Nunca gerar ou apagar dados na planilha real.

## Decisões que não se reabrem sem motivo novo

Registradas com data e porquê em `.specs/project/STATE.md`. As principais:
- Sem build e sem dependências (o projeto vive no Google Drive; `node_modules` não instala).
- Offline-first com fila; só sai da fila o que o servidor confirmou `ok`.
- Uma sincronização por vez; só campos alterados vão para a fila; saída de consumo é
  idempotente por `id` no servidor.
- Tratamento de foto por IA é **opcional e desligado**: modelo de imagem gera, não edita.
- Busca por foto: a IA descreve, o app procura as palavras; a foto de busca é descartável.

## Armadilhas conhecidas deste ambiente

- **O repositório está dentro do Google Drive.** Depois de `git switch`, arquivos podem
  aparecer como modificados sem diferença real, e o merge aborta. Antes de agir, compare
  `git hash-object <arq>` com `git rev-parse main:<arq>`; se iguais, `git add <arq>` resolve.
  Nunca descarte alterações sem essa conferência.
- `git rm --cached` numa branch e depois merge **apaga** os arquivos do disco.
- Fim de linha: o repositório é LF (`.gitattributes`); a cópia de trabalho pode ter CRLF.
  Scripts que editam arquivos devem normalizar `\r\n` antes de procurar texto.
- Heredoc no Git Bash pode transformar `\n` dentro de strings JS em quebra real: prefira a
  ferramenta de edição para trechos com barras invertidas, e rode `npm run check` sempre.
- Publicar = enviar para a `main` (o Pages publica sozinho). Não faça push sem o usuário pedir.

## Onde está cada coisa

| Preciso de… | Vá em |
|---|---|
| Estado atual, decisões e lições | `.specs/project/STATE.md` |
| O que já existe / próximos passos | `.specs/project/ROADMAP.md` |
| Riscos e dívidas técnicas | `.specs/codebase/CONCERNS.md` |
| Colunas e abas da planilha | `.specs/codebase/DATA-DICTIONARY.md` |
| Arquitetura e fluxo de dados | `.specs/codebase/ARCHITECTURE.md` |
| Como publicar, backup, restauração, avisos | `LEIA-ME.md` |
| Propriedades do script | `docs/CONFIG.md` |
| Processo, proteção da main, checklist de release | `docs/PROCESSO.md` |
| Ambiente de teste | `docs/AMBIENTE-TESTE.md` |
