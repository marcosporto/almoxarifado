# Saída avulsa em três blocos, com foto

Pedido do usuário em 19/12/2026, depois de comparar desenhos: variação **2A** (três blocos, foto pequena).
Só a tela muda; o registro em lote (`consumo-lote`) continua igual.

- **SAIDA-01** WHEN a tela de saída avulsa abre THEN o app SHALL mostrar os blocos "Quem e quando",
  "Item e quantidade" e "Itens desta saída", com Cancelar e Registrar fora da área que rola.
- **SAIDA-02** WHEN um item é escolhido ou está na lista THEN o app SHALL mostrar a foto dele
  (ou "Sem foto"), que amplia ao toque.
- **SAIDA-03** WHEN a tela abre THEN data e observação SHALL ficar recolhidas, com a data atual visível.
- **SAIDA-05** WHEN a tela abre THEN data da retirada e observação SHALL aparecer como pílulas no estilo
  dos filtros (cinza, cantos redondos, 36px de altura com área de toque de 44px), não como links
  sublinhados; a data SHALL dizer "Hoje, hh:mm" no dia de hoje e "dd/mm, hh:mm" em outro dia.
  (Opção A escolhida pelo usuário em 2026-12-20, "um pouco mais estreita".)
- **SAIDA-04** WHEN o usuário sai da tela sem registrar (troca de aba, Voltar, app fechado) THEN a saída
  em andamento SHALL voltar como estava; só Registrar ou Cancelar a apagam. Sair da conta a mantém,
  guardada por conta (outra conta no mesmo aparelho não a vê).
