# Facilidade de uso (v81)

Origem: análise do app inteiro pedida pelo usuário em 2026-12-20 ("algum botão sem utilidade, ou outra
coisa que pode prejudicar o uso"). Ele aprovou os 12 pontos e informou que a pessoa da limpeza passa a
pedir pelo app.

- **USO-01** WHEN o app está aberto THEN pedidos novos SHALL aparecer sem ação da pessoa: ao voltar para
  o app e a cada 2 minutos, em silêncio.
- **USO-02** WHEN a coluna Perfil tem qualquer texto THEN o acesso SHALL ser o de solicitante; só a célula
  vazia dá acesso completo.
- **USO-03** WHEN a pessoa sai da tela de nova requisição sem salvar THEN o que digitou ou leu SHALL estar
  lá ao voltar. Só Salvar e Cancelar apagam. Uma por conta.
- **USO-04** WHEN a saída avulsa não tem nome THEN ela SHALL NOT ser registrada.
- **USO-05** WHEN a pessoa escolhida no resumo tem retiradas com nome parecido ("Jo" e "Jo Silva") THEN o
  resumo SHALL oferecer somar junto, desmarcado por padrão.
- **USO-06** WHEN a contagem é negativa THEN SHALL ser recusada; WHEN o entregue passa do pedido THEN SHALL
  pedir confirmação.
- **USO-07** Um leitor só na tela de Itens, na barra de baixo ("Ler código").
- **USO-08** Sem "Lançar requisição" no Consumo: a limpeza pede pelo app.
- **USO-09** "Salvar requisição" no lugar de "Adicionar à lista"; "Fechar" em cinza.
- **USO-10** WHEN a Separação é aberta THEN o que falta fazer SHALL vir primeiro, do mais antigo ao mais
  novo, e as concluídas no fim, sob um título.
- **USO-11** WHEN a lista é desenhada THEN SHALL criar 40 cards por vez, sem perder rascunho nem posição.
- **USO-12** WHEN um pedido do app não concluído é excluído THEN SHALL ficar "Cancelada" e quem pediu SHALL
  ver "Cancelado pelo almoxarifado".

Fora do escopo: recomeçar a contagem do inventário (depende de resposta do usuário).
