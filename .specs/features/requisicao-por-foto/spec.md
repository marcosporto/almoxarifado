# Requisição por foto (2026-12-17)

- RQF-01: WHEN o usuário envia a foto de uma requisição THEN o app SHALL preencher códigos ("Cód. Bem") e quantidades ("Qtd. Solicitada") na tela de importação.
- RQF-02: WHEN uma linha não é legível THEN o app SHALL deixá-la de fora e avisar quantas foram.
- RQF-03: WHEN a leitura termina THEN nada SHALL entrar na lista sem o usuário tocar em "Adicionar à lista".

A foto é descartada depois da leitura. Precisa de internet e de `GEMINI_API_KEY`.
