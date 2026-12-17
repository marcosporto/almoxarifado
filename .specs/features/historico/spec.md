# Histórico de alterações (2026-12-17)

- HIS-01: WHEN um campo do item muda THEN o backend SHALL registrar data, usuário, código, campo, valor antigo e novo na aba "Histórico".
- HIS-02: WHEN nada muda (reenvio) THEN nenhuma linha SHALL ser criada.
- HIS-03: WHEN uma foto é adicionada ou excluída THEN o histórico SHALL registrar.
- HIS-04: WHEN a pessoa toca em "Ver histórico" no cartão THEN o app SHALL mostrar as 15 alterações mais recentes do item.
- HIS-05: WHEN o histórico não pode ser gravado THEN o salvamento do item SHALL acontecer mesmo assim.

Vale a partir da publicação; alterações anteriores não são reconstruídas.
