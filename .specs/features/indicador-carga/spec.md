# Indicador de carga (2026-12-18)

Pedido do usuário: quando algo está carregando, o app não mostra nada e não dá para saber quando vai ficar pronto.

- **CARGA-01** WHEN uma operação que espera o servidor passa de 0,3 s (salvar, assumir ou excluir requisição, ler requisição por foto, buscar por foto, carregar histórico) THEN o app SHALL mostrar um círculo girando com o que está sendo feito e bloquear toques até terminar; WHEN termina, com sucesso ou erro, THEN SHALL sumir.
- **CARGA-02** WHEN a espera passa de 3 s THEN o indicador SHALL mostrar "Aguardando há N s" (e "N min NN s" a partir de 60 s); para operações longas (IA) SHALL dizer quanto costuma levar.
- **CARGA-03** WHEN o indicador fica ligado por mais de 2 minutos THEN SHALL soltar a tela sozinho (trava de segurança); WHEN há operações aninhadas THEN SHALL sumir só quando a última acabar.
- **CARGA-04** WHEN a tela de Separação atualiza a lista pelo servidor THEN SHALL mostrar "Atualizando a lista…" com círculo; WHEN o app sincroniza THEN o botão Sincronizar SHALL mostrar um círculo girando.
