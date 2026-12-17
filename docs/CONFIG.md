# Configuração — Propriedades do script

O Apps Script não lê arquivo `.env`. O equivalente são as **Propriedades do script**: ficam
fora do código, só o dono da planilha vê, e não vão para o repositório.

**Onde:** planilha → **Extensões → Apps Script → ⚙️ Configurações do projeto → Propriedades
do script → Adicionar propriedade**. Trocar uma propriedade **não exige** nova implantação.

> **Nunca** cole o valor de uma chave neste arquivo, num commit, numa issue ou num print.
> Este documento lista só os **nomes**. O CI procura segredos esquecidos (gitleaks) a cada envio.

## Propriedades

| Nome | Obrigatória? | Para que serve | Exemplo de valor |
|---|---|---|---|
| `GEMINI_API_KEY` | Para IA | Chave da API do Google AI Studio. Usada pela **busca por foto** e pelo menu **Gerar palavras-chave**. Sem ela, essas duas funções avisam e o resto do app funciona | `<sua chave>` |
| `GEMINI_VISION_MODEL` | Não | Troca o modelo da busca por foto sem reimplantar. Padrão: `gemini-2.5-flash-lite` (`GEMINI_TEXT_MODEL` no código) | `gemini-2.5-flash` |
| `TRATAR_FOTO` | Não | `sim` liga o tratamento de foto por IA (fundo branco). **Desligado por padrão**, de propósito: a IA de imagem pode alterar o produto (ver `LEIA-ME.md`, seção 4) | `sim` |
| `OPENROUTER_API_KEY` | Só com `TRATAR_FOTO=sim` | Chave do OpenRouter para o tratamento de foto | `<sua chave>` |
| `OPENROUTER_IMAGE_MODEL` | Não | Modelo do tratamento de foto. Padrão: `google/gemini-2.5-flash-image` | — |
| `ALERTA_EMAIL` | Não | Para onde vão os e-mails de erro. Padrão: o dono do script | `almoxarifado@udesc.br` |
| `AMBIENTE` | Só no teste | `teste` marca a planilha de **teste** (selo TESTE no app; libera os dados fictícios). **Não crie na produção** | `teste` |
| `SESSAO_SEGREDO` | Automática | Chave que assina o login de 30 dias. **Apagar derruba todas as sessões** (todos entram de novo) | (gerado) |
| `IMG_FOLDER_ID` | Automática | Pasta das fotos no Drive. Criada sozinha no primeiro envio | (id gerado) |
| `BACKUP_FOLDER_ID` | Automática | Pasta dos backups. Criada sozinha no primeiro backup | (id gerado) |

"Automática" = o próprio script cria e grava; só mexa para apontar para outra pasta.

## Valores no código (não são segredos)

Ficam no código porque são **públicos por natureza** — qualquer pessoa que abre o app os vê:

| Onde | O quê | Por que não é segredo |
|---|---|---|
| `index.html` e `apps-script.gs`, `CLIENT_ID` | ID do cliente OAuth do "Entrar com o Google" | O Google exige que ele esteja na página. Sozinho, não dá acesso a nada |
| `index.html`, `DEFAULT_SCRIPT_URL` | Endereço do Web App (`/exec`) | É o endereço público da API. Toda requisição exige login Google **e** e-mail na aba Autorizados (`requireAuth_`) |

Se trocar de projeto do Google Cloud, o `CLIENT_ID` muda nos **dois** arquivos.

## Abas da planilha que configuram o sistema

| Aba | O que é |
|---|---|
| `Autorizados` | Coluna **E-mail**: quem pode usar o app. Tirar alguém daqui bloqueia na hora |
| `Erros` | Registro de erros (criada sozinha). Ver `LEIA-ME.md`, seção 6 |

Dicionário completo das colunas: `.specs/codebase/DATA-DICTIONARY.md`.
