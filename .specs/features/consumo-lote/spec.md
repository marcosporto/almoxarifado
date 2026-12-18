# Saída avulsa em lote — aba Consumo (2026-12-18)

Quem retira material sem requisição pede ao almoxarifado; as saídas ficam guardadas no Consumo e,
depois, o "Resumo p/ requisição" vira a planilha que o responsável do setor usa para fazer a
requisição no SIPAC (e então dar a baixa). Isto acrescenta o registro de vários itens de uma vez.

- **LOTE-01** WHEN o usuário adiciona itens com quantidade à lista da saída THEN a lista SHALL mostrar cada item e a quantidade; item repetido SHALL somar, sem linha duplicada; quantidade inválida (zero, negativa, vazia) SHALL ser ignorada.
- **LOTE-02** WHEN o usuário registra a saída THEN o app SHALL criar uma saída por item com o mesmo solicitante, data/hora e observação, e SHALL mandá-las juntas para a fila (funciona sem internet).
- **LOTE-03** WHEN há item escolhido e quantidade digitada ainda não adicionados THEN registrar SHALL incluí-los, de modo que a saída de um item só continue com um toque.
- **LOTE-04** WHEN o código lido é de um item do estoque THEN o app SHALL selecioná-lo e levar o cursor à quantidade.
- Sem mudança no resumo, nas marcações "enviado" nem no estoque: a baixa continua vindo da reimportação do SIPAC.
