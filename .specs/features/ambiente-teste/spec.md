# Ambiente de teste — Especificação

## Problem Statement
Só existia um ambiente: a planilha real e a implantação real do Apps Script. Toda mudança
no backend era validada direto em produção, com o inventário verdadeiro, e um defeito
gravava dado errado onde as pessoas trabalham.

## Goals
- [ ] Uma planilha de **teste**, com **dados fictícios**, e sua própria implantação.
- [ ] Impossível confundir os dois: o app mostra um selo **TESTE** bem visível.
- [ ] Gerar os dados fictícios com um clique, sem risco de rodar isso na planilha real.

## Out of Scope
| Item | Motivo |
| ---- | ------ |
| Copiar os dados reais para o teste | O teste usa dado fictício — nunca o inventário verdadeiro |
| Hospedar um segundo frontend | O mesmo app aponta para o backend de teste pelo ⚙️ (Configuração avançada) |
| Sincronizar código entre as duas implantações | É colar o mesmo `apps-script.gs` nas duas; o passo a passo diz quando |

## Decisões
1. **Marcador explícito:** a planilha de teste tem a Propriedade do script `AMBIENTE = teste`.
   O backend devolve esse valor no `doGet`; a produção não precisa configurar nada.
2. **Dupla trava para gerar dados fictícios:** só roda se `AMBIENTE = teste` **e** o nome
   do arquivo contém `TESTE`, e ainda pede confirmação. A planilha real não tem nem uma
   coisa nem outra.
3. **Selo no app:** aparece quando o backend diz `ambiente: teste` **ou** quando a URL não
   é a de produção (`DEFAULT_SCRIPT_URL`) — a URL é conhecida mesmo offline, antes de
   qualquer resposta.
4. Os dados fictícios cobrem os casos que já deram defeito ou que as regras tratam: abaixo
   do mínimo, validade próxima, já conferido, sem estoque, zeros à esquerda, unidade com hífen.

## Requirements
| ID | Requisito |
| -- | --------- |
| AMB-01 | WHEN a Propriedade `AMBIENTE` vale `teste` THEN o `doGet` SHALL devolver `ambiente: 'teste'`; sem ela, `ambiente: 'producao'` |
| AMB-02 | WHEN o app recebe `ambiente: 'teste'` OU usa uma URL diferente da de produção THEN SHALL mostrar o selo TESTE no cabeçalho e no título da aba |
| AMB-03 | WHEN alguém pede "Gerar dados fictícios" e falta `AMBIENTE = teste` OU o nome não contém `TESTE` THEN o sistema SHALL recusar sem alterar nada |
| AMB-04 | WHEN os dados fictícios são gerados THEN o sistema SHALL substituir as linhas de Estoque e Consumo, preservar os cabeçalhos e NÃO tocar na aba Autorizados |
| AMB-05 | WHEN os dados fictícios são gerados THEN cada item SHALL ter "(FICTÍCIO)" na descrição |

## Verificação
- Automatizada (`tests/gs.test.js`): AMB-01, 03, 04, 05.
- Manual: AMB-02 e o roteiro de `docs/AMBIENTE-TESTE.md`.
