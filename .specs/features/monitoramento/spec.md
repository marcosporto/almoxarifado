# Aviso de erros (monitoramento) — Especificação e design

## Problem Statement
Quando algo quebrava (cota da IA, trava da planilha, erro de JavaScript no celular), o
único registro era um alerta na tela de quem estava usando. O dono do sistema só sabia se
alguém reclamasse. O detalhe técnico ia para o `Logger.log`, que demora a aparecer e some.

## Goals
- [ ] Todo erro inesperado, do servidor ou do app, fica registrado num lugar só.
- [ ] O dono recebe **e-mail** quando algo quebra — sem ser inundado.
- [ ] O usuário continua vendo só a mensagem simples; o detalhe fica no registro.
- [ ] Custo zero, sem serviço externo.

## Out of Scope
| Item | Motivo |
| ---- | ------ |
| Sentry / Logtail / afins | Conta e chave a mais, dado saindo do Google; o porte não justifica |
| Painel de gráficos | A aba é filtrável; um painel é ideia futura se o volume crescer |
| Erros de quem está offline | O relato precisa de rede; offline o app já guarda a operação na fila |

## Design
- **Onde fica:** aba **`Erros`** na própria planilha (criada sozinha). Colunas: `Data/Hora`,
  `Origem` (servidor/app), `Ação`, `Mensagem`, `Detalhe`, `Usuário`, `Versão`.
  Planilha já é a ferramenta conhecida, tem filtro, e entra no backup diário.
- **Aviso:** `MailApp` para o dono do script (ou para `ALERTA_EMAIL`, se definida nas
  Propriedades). **No máximo 1 e-mail por hora para o mesmo tipo de erro** (`CacheService`),
  e o e-mail diz quantas vezes aconteceu desde o último. Cota do Google: 100 e-mails/dia.
- **O que NÃO é erro:** sessão expirada (`unauthorized`) é rotina — não registra.
  `forbidden` (e-mail fora da lista) registra **sem e-mail**: é informação, não pane.
- **Do app para o servidor:** ação `logErro`, que exige login como as outras (ninguém de
  fora escreve no registro) e roda **fora do lock** (só acrescenta uma linha). Limite de 20
  relatos por usuário por hora. O app manda no máximo 10 por sessão e nunca o mesmo duas vezes.
- **Tamanho:** passando de 5.000 linhas, as 1.000 mais antigas são removidas (é registro,
  não dado do negócio; os backups diários guardam o histórico).
- **Segredos:** mensagem e detalhe passam por `semChave_()` antes de gravar e de mandar e-mail.
- **Falha do próprio registro** nunca derruba a requisição original (tudo em `try/catch`).

## Requirements
| ID | Requisito |
| -- | --------- |
| MON-01 | WHEN uma ação do `doPost` ou o `doGet` lança erro inesperado THEN o sistema SHALL gravar uma linha na aba `Erros` com origem `servidor`, ação, mensagem e usuário |
| MON-02 | WHEN um erro é registrado com aviso THEN o sistema SHALL mandar e-mail ao dono, no máximo 1 por hora para o mesmo tipo |
| MON-03 | WHEN o mesmo tipo de erro se repete dentro da hora THEN o próximo e-mail SHALL informar quantas vezes aconteceu |
| MON-04 | WHEN o erro é `unauthorized` THEN o sistema SHALL NOT registrar; WHEN é `forbidden` THEN SHALL registrar sem e-mail |
| MON-05 | WHEN o app tem um erro de JavaScript não tratado THEN o app SHALL relatá-lo pela ação `logErro` (se houver rede e sessão), sem mostrar nada novo ao usuário |
| MON-06 | WHEN o mesmo erro do app se repete na sessão THEN o app SHALL relatá-lo uma vez só, e no máximo 10 relatos por sessão |
| MON-07 | WHEN um usuário manda mais de 20 relatos na hora THEN o servidor SHALL ignorar os excedentes |
| MON-08 | WHEN uma operação da fila para de ser reenviada (3 falhas) THEN o app SHALL relatá-la |
| MON-09 | WHEN a busca por foto falha na IA THEN o servidor SHALL registrar com aviso (cota ou chave quebrada param a feature) |
| MON-10 | WHEN a aba `Erros` passa de 5.000 linhas THEN o sistema SHALL remover as 1.000 mais antigas |
| MON-11 | WHEN a mensagem contém `key=...` THEN o sistema SHALL gravar e mandar a versão mascarada |

## Verificação
- Automatizada (`tests/gs.test.js`, IDs no nome): MON-01 a 04, 07, 10, 11.
- Manual: MON-05/06 (abrir o console do navegador e rodar `setTimeout(()=>{throw new Error('teste monitoramento')})`
  → aparece uma linha na aba `Erros` e chega um e-mail); MON-08; MON-09 (apagar a
  `GEMINI_API_KEY` **no ambiente de teste** e fazer uma busca por foto).
