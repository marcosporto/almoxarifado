# Sessão de longa duração (2026-12-17)

Pedido do usuário: o app não pode deslogar depois de ~1 h (validade do crachá do Google).

- SES-01: WHEN um usuário autorizado entra com o Google THEN o backend SHALL entregar um passe assinado válido por 30 dias.
- SES-02: WHEN o app é usado e o passe tem mais de 1 dia THEN o app SHALL trocá-lo por um novo.
- SES-03: WHEN o passe foi alterado ou venceu THEN o backend SHALL recusar.
- SES-04: WHEN o e-mail sai da aba Autorizados THEN o passe SHALL deixar de funcionar na hora.
- SES-05: WHEN o app só tem o crachá do Google THEN SHALL pedir o passe assim que houver rede.

Celular perdido: tirar o e-mail de Autorizados, ou apagar `SESSAO_SEGREDO` (derruba todos).
