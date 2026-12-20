# Requisição feita pelo próprio solicitante

Pedido do usuário em 19/12/2026: quem hoje manda a lista por WhatsApp passa a montá-la no app e
encaminhar ao almoxarifado, que separa, finaliza e junta com as saídas avulsas.

## Decisões (aprovadas em 19/12/2026)

- O solicitante vê item e foto, **nunca** a quantidade em estoque.
- Faltou material na separação: registra-se só o entregue, e o solicitante vê o que faltou.
- Pedido novo é avisado por um número na aba Separação (e-mail fica para depois).
- Reaproveita `Requisições`/Separação e o Consumo. Requisição importada do SIPAC **não** gera saída
  (a baixa dela já é oficial); só a feita no app gera.
- Ordem: (1) perfil, tela e envio; (2) separação e finalização; (3) favoritos.

## Requisitos

- **REQ-01** WHEN uma conta autorizada tem o perfil "Solicitante" em `Usuários autorizados` THEN o
  app SHALL mostrar só a tela de pedido e os pedidos dela. Perfil vazio continua almoxarifado.
- **REQ-02** WHEN o solicitante chama o backend THEN o servidor SHALL aceitar só as ações dele
  (catálogo sem quantidades, enviar pedido, ver os próprios) e recusar as demais.
- **REQ-03** WHEN ele toca em "Encaminhar" THEN o app SHALL criar a requisição com número próprio,
  o nome e o e-mail dele (sem sinal, entra na fila e é idempotente).
- **REQ-04** WHEN o almoxarifado abre o app com pedido ainda não assumido THEN a aba Separação SHALL
  mostrar quantos são.
- **REQ-05** WHEN um pedido do app é finalizado THEN o sistema SHALL registrar uma saída por item
  entregue, no nome do solicitante, uma única vez.
- **REQ-06** WHEN se entrega menos que o pedido THEN o solicitante SHALL ver o que faltou.
- **REQ-07** WHEN ele marca a estrela de um item THEN o item SHALL aparecer no topo, em qualquer
  aparelho da mesma conta.
- **REQ-08** WHEN o app abre THEN nada da tela do almoxarifado SHALL aparecer antes de o perfil ser
  conhecido.
