# Leitura de item e de prateleira (2026-12-19)

Pedido: a etiqueta traz o código com zeros à esquerda, e a leitura na tela de Itens não achava o item
(o "Ler QR" tratava o código como localização).

- **LER-01** WHEN um código de item (interno ou de barras, com ou sem zeros à esquerda) é lido por qualquer leitor da tela de Itens THEN SHALL mostrar o item.
- **LER-02** WHEN o texto lido é uma localização (ignorando hífen, espaço e zeros) THEN SHALL listar os itens daquele espaço.
- **LER-03** WHEN não é item nem espaço THEN SHALL avisar qual código foi lido.
- **LER-04** WHEN o código é digitado na busca com zeros à esquerda THEN o item SHALL aparecer.
