# Busca por localização — Especificação

## Problem Statement
A localização é o espaço onde o item fica guardado (ex.: `B-003`, `Prateleira 1`, `Gaveta A`).
O campo de busca procurava só em descrição, código, código de barras e palavras-chave:
digitar `B-003` não trazia nada, mesmo com itens guardados ali. Para ver o que há num
espaço, a única saída era ler o QR da localização — que nem todo espaço tem.

## Goals
- [ ] Digitar a localização no campo de busca mostra os itens guardados ali.
- [ ] Funciona do jeito que as pessoas digitam: `B-003`, `b003`, `B 003`, `b-3`.
- [ ] Nada muda em quem busca por descrição, código ou código de barras.

## Out of Scope
| Item | Motivo |
| ---- | ------ |
| Busca por foto usar a localização | A IA descreve o objeto, não a prateleira; misturar só traria ruído |
| Mudar o filtro por QR da localização | Continua igual (filtro exato do chip) |
| Padronizar as localizações já cadastradas | É dado da planilha; a busca tolera as variações |

## Decisões
1. **Mesma busca, mais um campo.** A localização entra no conjunto de campos onde cada palavra
   digitada precisa aparecer (regra E, igual às outras). Também vale nas buscas da separação e
   da saída avulsa, que usam a mesma função.
2. **Comparação tolerante, só na localização.** Hífen, espaço, ponto e barra são ignorados, e
   zeros à esquerda dos números também: `B-003`, `b003`, `B 003` e `b-3` viram a mesma chave
   `b3`. Os outros campos continuam com a comparação de sempre.
3. **Peso no ranking.** Localização é um *lugar*, não um *item*: vários itens dividem a mesma.
   Por isso casar a localização inteira vale **5000** — acima de "começo do código" (2000) e
   da descrição, abaixo de "código ou código de barras exato" (10000, identificador único).
   Começo da localização vale 1000; a palavra aparecer na localização, 15.

## Requirements
| ID | Requisito |
| -- | --------- |
| LOC-01 | WHEN o usuário digita a localização exata de um item (ex.: `B-003`) THEN o sistema SHALL mostrar os itens daquela localização |
| LOC-02 | WHEN a localização é digitada sem hífen, com espaço, em minúsculas ou sem os zeros (`b003`, `B 003`, `b-3`), ou exatamente como na planilha, com travessão (`P – 004`, copiado e colado) THEN o sistema SHALL achar os mesmos itens |
| LOC-03 | WHEN a localização digitada casa por inteiro THEN o item SHALL ficar acima dos que só casam na descrição, e abaixo de um código ou código de barras exato |
| LOC-04 | WHEN o usuário digita só o começo da localização (`B-00`) THEN o sistema SHALL trazer as localizações que começam assim |
| LOC-05 | WHEN a busca junta localização e descrição (`B-003 caneta`) THEN o sistema SHALL trazer só os itens que casam as duas (regra E) |
| LOC-06 | WHEN o item não tem localização ou a busca não casa nenhuma localização THEN a nota SHALL ser exatamente a de antes desta mudança |
| LOC-07 | WHEN o usuário busca na separação ou na saída avulsa THEN a localização SHALL valer também |
| LOC-08 | WHEN a busca é por foto THEN a localização SHALL NOT ser considerada |
| LOC-09 | WHEN o campo de busca está vazio THEN o texto de ajuda SHALL dizer que a localização também é buscada |

## Verificação
- Automatizada (`tests/search.test.js`, IDs no nome): LOC-01 a 08.
- Prova de equivalência: busca sem localização dá a mesma nota da versão anterior (comparação
  contra a `searchScore_` do git).
- Manual: LOC-09 e uma busca por `B-003` no celular.
