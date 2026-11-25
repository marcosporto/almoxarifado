# Backup da planilha — Especificação

## Problem Statement
A planilha é o banco de dados do app: inventário, conferências, saídas de consumo e a
lista de quem pode entrar. Não havia backup próprio. A mesclagem "Atualizar estoque"
regrava a aba Estoque inteira de uma vez, e um defeito de gravação ou uma colagem errada
na aba Importar podiam estragar a base. A única saída era o histórico de versões do Google,
nunca documentado nem testado.

## Goals
- [ ] Uma cópia completa da planilha por dia, sem ninguém precisar lembrar.
- [ ] Guardar as últimas 30 cópias numa pasta própria do Drive, sem acumular para sempre.
- [ ] Botão para fazer um backup na hora, antes de qualquer operação arriscada.
- [ ] Passo a passo de restauração escrito **e testado uma vez** numa cópia.

## Out of Scope
| Item | Motivo |
| ---- | ------ |
| Backup das fotos | Ficam no Drive; foto excluída vai para a lixeira e pode ser recuperada por 30 dias. Copiar a pasta inteira todo dia multiplicaria o espaço gasto |
| Backup fora do Google | Exigiria serviço pago ou credenciais extras; a pasta do Drive tem histórico e lixeira próprios |
| Restauração automática | Restaurar é decisão humana: substituir dado bom por cópia velha também é perda |

## Decisões
1. **Cópia do arquivo inteiro** (`makeCopy`), não exportação CSV: preserva todas as abas,
   formatos, notas dos cabeçalhos e o script vinculado. Restaurar é copiar uma aba de volta.
2. **Gatilho diário às 3h**, criado por um item de menu (uma vez). Falha do gatilho gera
   e-mail automático do Google para o dono do script.
3. **Manter 30.** As mais antigas vão para a **lixeira** do Drive (recuperáveis por mais
   30 dias), nunca apagadas de vez. Só são candidatas cópias cujo nome começa por `BACKUP `
   **dentro da pasta de backups** — nada fora dela é tocado.
4. Pasta criada automaticamente na primeira execução; id guardado em `BACKUP_FOLDER_ID`.

## Requirements
| ID | Requisito |
| -- | --------- |
| BKP-01 | WHEN o gatilho diário roda THEN o sistema SHALL criar na pasta de backups uma cópia da planilha chamada `BACKUP <nome> <aaaa-mm-dd hhmm>` |
| BKP-02 | WHEN há mais de 30 cópias `BACKUP ` na pasta THEN o sistema SHALL mandar as mais antigas para a lixeira até restarem 30 |
| BKP-03 | WHEN um arquivo da pasta não começa por `BACKUP ` THEN o sistema SHALL ignorá-lo na limpeza |
| BKP-04 | WHEN o usuário escolhe "Fazer backup agora" THEN o sistema SHALL criar a cópia e mostrar o nome e o link da pasta |
| BKP-05 | WHEN o usuário escolhe "Ativar backup diário" mais de uma vez THEN o sistema SHALL manter um único gatilho |
| BKP-06 | WHEN `BACKUP_FOLDER_ID` não existe ou aponta para pasta apagada THEN o sistema SHALL criar a pasta e guardar o novo id |
| BKP-07 | WHEN o usuário escolhe "Atualizar estoque" THEN o sistema SHALL fazer um backup antes de mesclar e, se o backup falhar, SHALL NOT mesclar |

## Verificação
- BKP-02 e BKP-03: teste automatizado da função pura `backupsParaApagar_` (`tests/gs.test.js`).
- BKP-01, 04, 05, 06: roteiro manual na planilha (ver `LEIA-ME.md`, "Backup e restauração").
- Restauração: teste feito pelo usuário numa **cópia** da planilha; registrar a data no `STATE.md`.
