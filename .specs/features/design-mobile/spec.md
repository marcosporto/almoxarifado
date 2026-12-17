# Design no celular — Especificação

## Problem Statement
No celular, o card do item era denso e difícil de operar com a mão:
- Abrir **Mais campos** empurrava a linha **Conferido / foto / Confirmar** (a ação principal) para
  baixo da barra de navegação: medido em 412×839, o campo de quantidade ficava em y=809 com a
  barra começando em y=771. O card passava de ~670 px para mais de 1.100 px.
- Qualquer `render()` (busca, fim da sincronização, salvar **outro** card) reconstruía a lista:
  o painel fechava e **o que a pessoa tinha digitado e ainda não salvou sumia**. A proteção
  `digitandoNaLista_` só vale enquanto um campo está com foco; ao sair do campo, o render
  adiado de 1,5 s apagava tudo.
- Alvos de toque de 34–39 px (o mínimo recomendado é 44), 86 textos de 10–11 px, campos de
  14–15 px (o iPhone dá zoom ao focar um campo abaixo de 16 px) e contraste abaixo de 4,5:1
  no selo de validade (2,5:1) e no botão Confirmar (3,7:1).

## Goals
- [ ] A ação principal do card nunca sai do lugar quando **Mais campos** abre.
- [ ] Abrir ou fechar a lista por qualquer motivo não perde o que foi digitado.
- [ ] Tudo que se toca tem 44 px; todo texto tem 12 px ou mais; campos têm 16 px; o texto
      tem contraste de pelo menos 4,5:1.

## Out of Scope
| Item | Motivo |
| ---- | ------ |
| Mover **Mais campos** para uma folha (modal) de edição | Mexe nos ids lidos por `gatherFields` e `scanInto`; decidir depois de testar esta versão |
| Cabeçalho que some ao rolar | Exige JS de rolagem; o ganho é de ~110 px de tela |
| Extrair o CSS do `index.html` | Decisão arquitetural separada (ver `codebase/CONCERNS.md`) |

## Requirements
| ID | Requisito |
| -- | --------- |
| MAIS-01 | WHEN o card é desenhado THEN a linha de ação (Conferido, foto, Confirmar) e a mensagem do card SHALL vir **antes** do painel **Mais campos** |
| MAIS-02 | WHEN a lista é redesenhada THEN cada card SHALL manter o painel aberto e o texto digitado e ainda não salvo (`rascunhoDoCard`) |
| MAIS-03 | WHEN a pessoa salva ou confirma um card THEN o rascunho **desse** card SHALL ser descartado (o painel fecha, como antes) |
| MAIS-04 | WHEN a pessoa abre **Mais campos** THEN o painel SHALL rolar para a vista |
| DSG-01 | THE app SHALL NOT usar texto menor que 12 px |
| DSG-02 | THE campos de digitação SHALL ter fonte de 16 px ou mais (sem zoom automático no iPhone) |
| DSG-03 | THE elementos tocáveis SHALL ter 44 px de altura e de largura, ou uma área de toque equivalente |
| DSG-04 | THE texto SHALL ter contraste de pelo menos 4,5:1 com o fundo (selo de validade, botões verdes, rótulos cinza) |
| DSG-05 | THE barra inferior e as folhas SHALL respeitar a área segura do aparelho (`env(safe-area-inset-bottom)`) |
