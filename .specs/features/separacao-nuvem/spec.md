# Separação compartilhada na nuvem — fase 1 (2026-12-18)

Hoje a lista de separação fica só no aparelho onde foi importada. Passa a ficar na planilha
(abas "Requisições" e "Separação"), com o número da requisição do SIPAC, uma pessoa
responsável e os itens marcados, visível no celular de quem vai separar.

Decisões do usuário: uma pessoa por requisição; manter o número da requisição; registrar
quem separa; **sem baixa automática de estoque** (a baixa oficial vem da reimportação do
SIPAC); quem pediu a requisição fica de fora.

- **SEP-01** WHEN uma requisição é criada com número e itens THEN o backend SHALL gravá-la como "Aberta", com quem criou e quando, e os itens (códigos repetidos somam).
- **SEP-02** WHEN o número já existe THEN o backend SHALL recusar sem alterar nada.
- **SEP-03** WHEN alguém assume uma requisição livre THEN ela SHALL ficar "Em separação" com essa pessoa como responsável; WHEN já está com outra THEN o backend SHALL recusar e dizer com quem; WHEN a pessoa confirma assumir mesmo assim (`forcar`) THEN SHALL passar para ela.
- **SEP-04** WHEN o responsável marca ou desmarca um item THEN o backend SHALL gravar quem e quando; reenviar o mesmo valor SHALL não mudar nada; quem não é o responsável SHALL ser recusado.
- **SEP-05** WHEN o responsável conclui THEN a situação SHALL virar "Concluída" e marcações SHALL ser recusadas; concluir de novo SHALL ser inofensivo.
- **SEP-06** WHEN uma requisição é excluída THEN suas linhas nas duas abas SHALL sumir, sem tocar no estoque.
- **SEP-07** WHEN o app pede a lista THEN o backend SHALL devolver as abertas e em separação e as 10 concluídas mais recentes, com itens e marcações.
- **SEP-08** WHEN as abas ainda não existem THEN a leitura SHALL devolver lista vazia sem criar nada.
- **SEP-09** WHEN o app (celular) mostra a lista THEN SHALL oferecer assumir, marcar (funciona sem internet, vai pela fila) e concluir, na ordem da rota.
- **SEP-10** WHEN a requisição é cadastrada pelo app THEN o número SHALL ser obrigatório.
- **SEP-11** WHEN a requisição é cadastrada com o nome de quem pediu THEN o backend SHALL guardá-lo (coluna "Solicitante", opcional) e o app SHALL mostrá-lo na lista e na requisição ("Para …"); WHEN a aba já existia sem essa coluna THEN o cabeçalho SHALL ser acrescentado sem mexer nas linhas existentes.
- **SEP-12** WHEN quem separa lê um código (barras ou código interno) dentro da requisição THEN o app SHALL dizer se o item está na lista, já foi marcado, existe no estoque mas não pertence à requisição, ou é desconhecido; WHEN está na lista THEN SHALL mostrar foto, descrição, código, localização e quantidade e oferecer "Marcar como separado" (um toque), e depois reabrir a leitura para o próximo.
- **SEP-13** WHEN a tela de Separação é aberta THEN SHALL NÃO haver "Importar requisição" nem "Ordem dos corredores" na lista local; a rota SHALL seguir a ordem alfabética das letras e depois o número do espaço (decisão do usuário, 2026-12-18).
- **SEP-14** WHEN quem separa marca vários itens em sequência THEN um item já marcado SHALL continuar marcado na tela enquanto os outros sincronizam: a confirmação do servidor SHALL ser aplicada à cópia local antes de a operação sair da fila, e uma carga do servidor que ficou velha (pedida antes de uma marcação) SHALL ser descartada. (Relato do usuário em 2026-12-20: o item "desclicava e clicava de novo".)
- **TAB-01** WHEN a requisição é lida por foto THEN os itens SHALL entrar numa tabela única de uma linha por item, com código e quantidade editáveis e a descrição do estoque ao lado; WHEN o código não existe no estoque THEN a linha SHALL ficar vermelha; "Adicionar linha" SHALL permitir lançar um item à mão. (Substitui as duas caixas de texto, decisão do usuário, 2026-12-18.)
- **TAB-02** WHEN uma segunda foto repete um código já na tabela THEN a linha repetida SHALL ser ignorada (a quantidade não dobra) e a mensagem SHALL dizer quantas foram ignoradas.
- **TAB-03** WHEN há linhas sem código THEN SHALL ser ignoradas; quantidade em branco SHALL ser acusada pela validação, sem deslocar as outras linhas.
- **FOTO-01** WHEN a requisição é aberta THEN cada item da lista SHALL mostrar a miniatura da foto (toque amplia) ou "Sem foto".
- **FOTO-02** WHEN um item da requisição é lido THEN o cartão SHALL mostrar o local no topo, a foto grande, a descrição, o código e a quantidade em texto (sem aparência de botão); item sem localização SHALL dizer "Sem local"; textos longos SHALL quebrar de linha.
- **CART-01** WHEN o cartão está aberto THEN SHALL haver uma única linha de botões ("Ler outro" com o desenho do código de barras e "✓ Já peguei", com a mesma largura) e um ✕ para fechar; Concluir, Excluir e Fechar SHALL ficar escondidos até o cartão sair. (Variação B3, escolhida pelo usuário em 2026-12-19.)
