# Rota de separação — Especificação

## Problem Statement
Na **Separação**, a pessoa importa uma requisição (códigos + quantidades) e sai pelo
almoxarifado coletando os itens. Cada item fica num espaço com código próprio (`P – 004`,
`E – 105`, `B – 005`). A lista já era ordenada pela localização, mas:
- por ordem **alfabética do texto**, então as letras saíam B → E → P mesmo que o caminho
  físico seja outro;
- itens **sem localização** apareciam **no começo** da rota;
- não havia **paradas numeradas** nem agrupamento de itens do mesmo espaço;
- marcar um item como coletado o **movia** para o fim, embaralhando a rota no meio do caminho;
- a localização era a do momento da importação; se o cadastro mudasse depois, a rota ficava velha.

## Goals
- [ ] A rota segue o caminho físico: primeiro o espaço de menor número, depois o seguinte
      (`P – 001`, `P – 004`, `P – 010`…), letra por letra na ordem que o usuário define.
- [ ] Cada espaço é **uma parada numerada** (1ª, 2ª, 3ª…) com todos os itens dele.
- [ ] Itens sem localização ficam no fim, destacados para procurar.

## Out of Scope
| Item | Motivo |
| ---- | ------ |
| Mapa/planta do almoxarifado e distâncias reais | Exigiria cadastrar a planta; a ordem letra + número cobre o caminho |
| Guardar a ordem das letras na planilha | Fica no aparelho (é preferência de quem anda); dá para levar para a planilha depois |
| Mudar a importação da requisição | Continua igual (`parseRequisicao`, já testada) |

## Decisões (confirmadas com o usuário em 2026-11-26)
1. **Ordem das letras definida pelo usuário** (ex.: `P, E, B`), salva no aparelho. Letras que
   não estiverem na lista vêm depois, em ordem alfabética. Lista vazia = alfabética.
2. **Sem localização: no fim**, numa seção "Sem localização — procurar".
3. A localização é lida por **letra(s) + número**, tolerando o jeito de escrever:
   `P – 004`, `P-4`, `p004`, `P 004` são o mesmo espaço (mesma regra da busca por localização).
   Localização sem número (`Depósito`, `Gaveta A`) vem depois das numeradas da mesma letra.
4. **Marcar não reordena.** A rota fica fixa; item coletado fica riscado; a parada mostra ✓
   quando todos os itens dela foram coletados; o topo mostra "x de y paradas".
5. A localização exibida vem do **cadastro atual** do item (se mudou depois da importação, a
   rota acompanha). Se o item sumiu do cadastro, vale a localização guardada na importação.

## Requirements
| ID | Requisito |
| -- | --------- |
| ROTA-01 | WHEN a rota é montada THEN o sistema SHALL ordenar os espaços pelo número dentro da mesma letra, como número (`P – 004` antes de `P – 010`) |
| ROTA-02 | WHEN o usuário define a ordem das letras (ex.: `P, E, B`) THEN o sistema SHALL seguir essa ordem; letras fora da lista SHALL vir depois, em ordem alfabética; sem ordem definida, alfabética |
| ROTA-03 | WHEN vários itens estão no mesmo espaço THEN o sistema SHALL mostrá-los numa única parada numerada (1ª, 2ª…) |
| ROTA-04 | WHEN um item não tem localização THEN o sistema SHALL colocá-lo no fim, na seção "Sem localização — procurar" |
| ROTA-05 | WHEN o mesmo espaço está escrito de jeitos diferentes (`P – 004`, `P-4`, `p004`) THEN o sistema SHALL tratá-lo como uma só parada |
| ROTA-06 | WHEN a localização do item mudou no cadastro depois da importação THEN a rota SHALL usar a localização atual |
| ROTA-07 | WHEN o usuário marca um item como coletado THEN a ordem SHALL continuar a mesma, e a parada SHALL mostrar ✓ quando todos os itens dela estiverem coletados |
| ROTA-08 | WHEN há localizações sem número (`Depósito`) THEN SHALL vir depois das numeradas da mesma letra, sem quebrar a ordenação |

## Verificação
- Automatizada (`tests/rota.test.js`, IDs no nome): ROTA-01 a 05, 07 e 08 (a parte de dados).
- ROTA-06: teste da função que escolhe a localização; manual no app.
- Manual: importar uma requisição real e percorrer a rota no celular.
