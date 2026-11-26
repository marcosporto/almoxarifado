# Resumo de saídas para requisição — Especificação

## Problem Statement
No dia a dia, alguém chega ao almoxarifado e pede um item — principalmente o responsável
pela manutenção da unidade. O item sai na hora (o app já registra a **saída avulsa** com o
**solicitante**). No fim da semana, é preciso mandar a essa pessoa os **códigos e as
quantidades somadas** do que ela retirou, para ela abrir a **requisição no sistema** e dar
baixa no estoque.

O app já gerava uma planilha que somava o consumo por código num período, mas:
- somava **todo mundo junto**, sem separar por solicitante;
- não havia como **mandar pelo WhatsApp**;
- não havia como saber **o que já foi enviado**: escolhendo o período errado, uma retirada
  entrava em duas requisições (baixa em dobro) ou em nenhuma.

## Goals
- [ ] Em poucos toques: escolher a pessoa → ver a soma por código do que ela retirou e
      ainda não foi enviado → mandar pelo WhatsApp ou baixar o Excel.
- [ ] Depois de enviar, marcar essas saídas como **enviadas para requisição**, para não
      entrarem de novo na semana seguinte.
- [ ] Nome do solicitante digitado sempre do mesmo jeito (sugestões), para a soma não se
      dividir entre "José", "jose" e "José ".

## Out of Scope
| Item | Motivo |
| ---- | ------ |
| Abrir a requisição no sistema oficial automaticamente | O sistema da universidade não tem integração; quem abre é o solicitante |
| Baixar o estoque na planilha ao enviar | A baixa oficial acontece quando a requisição entra no sistema e a cópia é reimportada (menu "Atualizar estoque") |
| Cadastro de solicitantes | As sugestões vêm dos nomes já usados; cadastro formal é ideia futura |

## Decisões (confirmadas com o usuário em 2026-11-26)
1. **Envio por WhatsApp e Excel.** O WhatsApp recebe um texto com uma linha por item:
   código, quantidade somada e descrição.
2. **Marcar como enviadas: sim.** Coluna nova **"Enviado para requisição"** na aba Consumo,
   com a data. Marca e **desmarca** (engano acontece). O padrão do resumo é "só o que ainda
   não foi enviado"; o período De/Até continua disponível.
3. **Solicitante comparado sem diferença de maiúsculas, acentos e espaços** ("José Silva" =
   "jose  silva"). O nome exibido é o mais usado.
4. **Compatibilidade:** o backend avisa que suporta a marcação (`recursos` na resposta do
   consumo). Com o backend antigo, o app mostra o resumo, mas esconde o botão de marcar e
   avisa que é preciso publicar o backend — nada fica preso na fila.
5. Marcar é **idempotente**: marcar de novo não troca a data do primeiro envio.

## Requirements
| ID | Requisito |
| -- | --------- |
| REQ-01 | WHEN o usuário escolhe um solicitante THEN o resumo SHALL somar as quantidades por código só das saídas dessa pessoa |
| REQ-02 | WHEN o modo é "só o que não foi enviado" THEN o resumo SHALL ignorar as saídas já marcadas como enviadas |
| REQ-03 | WHEN o modo é "período" THEN o resumo SHALL considerar as saídas entre De e Até (inclusive), enviadas ou não |
| REQ-04 | WHEN o nome do solicitante varia em maiúsculas, acentos ou espaços THEN SHALL contar como a mesma pessoa |
| REQ-05 | WHEN o usuário toca em WhatsApp THEN o app SHALL abrir o WhatsApp com o texto: título, pessoa, período e uma linha por item (código — quantidade — descrição) |
| REQ-06 | WHEN o usuário baixa o Excel THEN o arquivo SHALL ter Código (como texto), Descrição e Quantidade só do resumo exibido |
| REQ-07 | WHEN o usuário confirma "marcar como enviadas" THEN o sistema SHALL gravar a data na coluna "Enviado para requisição" de cada saída do resumo, também offline (fila) |
| REQ-08 | WHEN uma saída já marcada é marcada de novo THEN a data original SHALL ser mantida |
| REQ-09 | WHEN o usuário desmarca THEN a coluna SHALL ficar vazia e a saída SHALL voltar ao resumo de pendentes |
| REQ-10 | WHEN o backend não suporta a marcação THEN o app SHALL esconder o botão e avisar, sem enfileirar nada |
| REQ-11 | WHEN o usuário digita o solicitante numa saída THEN o app SHALL sugerir os nomes já usados |
| REQ-12 | WHEN a lista de saídas é exibida THEN cada saída enviada SHALL mostrar "enviado dd/mm" |
| REQ-13 | WHEN a aba Consumo já existe sem a coluna nova THEN o sistema SHALL acrescentá-la sem mexer nas linhas existentes |

## Verificação
- Automatizada: REQ-01 a 04, 06 (dados) em `tests/consumo.test.js`; REQ-07 a 10 e 13 no
  backend em `tests/gs-regras.test.js`; payload da fila em `tests/sync.test.js`.
- Manual: REQ-05 (WhatsApp abre com o texto), REQ-11, REQ-12, e o ciclo completo: registrar
  3 saídas para a mesma pessoa → resumo → WhatsApp → marcar → resumo vazio → desmarcar.
