# ROADMAP — Almoxarifado UDESC

Mapa do que **já foi entregue** e do que **ainda pode ser feito**. Não é um compromisso
rígido — é um guia. Itens em "Ideias" só viram trabalho depois de passarem por um
`spec.md` (etapa SPECIFY).

## ✅ Entregue (até v20)

| Área | Funcionalidade |
|------|----------------|
| Inventário | Conferir estoque físico, marcar como inventariado, calcular diferença |
| Inventário | Campos extras: código de barras, localização, estoque mínimo, validade, dias de aviso, observações |
| Fotos | Tirar/anexar fotos (comprimidas no aparelho), enviar ao Google Drive, excluir |
| Offline | Snapshot local (IndexedDB) + fila de sincronização + merge com edições pendentes |
| QR/código | Ler QR da localização (filtra itens), ler código de barras, buscar por leitura |
| Alertas | Item abaixo do mínimo (borda vermelha) e validade próxima (etiqueta laranja) |
| Separação | Lista de coleta com rota ordenada por localização; importar requisição (2 colunas) |
| Consumo | Registrar saída avulsa, lançar requisição, listar saídas, remover lançamento |
| Consumo | Gerar planilha Excel (.xlsx) do consumo por período |
| PWA | Instalável, ícone, tela cheia, Service Worker (funciona offline) |
| UX | Diálogos próprios (confirm/alert/prompt) e suporte ao botão Voltar do Android |
| Segurança | **Login com Google** (lista de autorizados), backend valida identidade, autoria por ação, URL fixa — entregue em v24 (`features/login-google/`) |
| Qualidade | **Testes automatizados** do runner nativo do Node, sobre as funções puras extraídas para `js/` — 89 testes (v37/v39) |
| Busca | **Busca de item por foto da câmera** — aponte a câmera para um item e o app mostra os candidatos do cadastro; foto de etiqueta com código de barras legível vira um segundo leitor de código. Entregue em v38, corrigida em v39 (`features/busca-por-foto/`) |
| Dados | **Sincronização sem duplicar nem sobrescrever** — uma sincronização por vez, só campos alterados, saída idempotente, fila com operações paradas no ⚙️ (v40–v42) |
| Segurança | XSS nas fotos, exclusão só de foto do item, chave de IA fora da URL, login com `iss`/`email_verified`, texto gravado como texto (v41 e 2026-11-25) |
| Operação | **Backup diário** da planilha (30 cópias) + backup antes de mesclar; passo a passo de restauração (`features/backup-planilha/`) |
| Operação | **Aviso de erros**: aba `Erros` + e-mail ao dono, 1/hora por tipo (`features/monitoramento/`, v43) |
| Operação | **Ambiente de teste** com dados fictícios e selo TESTE (`features/ambiente-teste/`, v44) |
| Qualidade | **CI no GitHub Actions** (sintaxe, formatação, 195 testes, busca de segredos), `CLAUDE.md`, `docs/` |
| Busca | **Busca por localização** — `B-003`, `b003`, `B 003` ou `b-3` acham os itens daquele espaço; vale também na separação e na saída avulsa (`features/busca-localizacao/`, v45) |
| Separação | **Rota com paradas numeradas** na ordem física (corredor na ordem do usuário, depois número do espaço); sem localização no fim (`features/rota-separacao/`, v47) |
| Consumo | **Resumo para requisição** por solicitante: soma por código do que não foi enviado, WhatsApp/Excel e marcação de envio (`features/resumo-requisicao/`, v48) |

## 🟡 Próximos passos sugeridos (a especificar antes de fazer)

Prioridade do mais valioso/menos arriscado para o mais ambicioso:

1. **Testes automatizados básicos** — 🟢 **iniciado em 2026-09-26** (v36).
   `natCmp`, `normCod`, `fmtDate` e `ymd` saíram para `js/utils.js` e têm 20 testes
   (`npm test`, runner nativo do Node, sem dependências). Falta: as demais funções
   puras do `index.html` (`esc`, `fmtDateTime`, `fmtUnidade`), depois `parseImport`
   (precisa deixar de ler o DOM) e os helpers do `apps-script.gs`. Ver `codebase/TESTING.md`.
2. **Automatizar o número da versão** — hoje a versão fica em 3 lugares e é trocada
   à mão (ver `codebase/CONCERNS.md`). Risco de esquecer e quebrar o cache offline.
   🟢 **Mitigado em 2026-11-24 (v42):** `tests/version.test.js` confere que todos batem.
3. ~~**Proteção de acesso ao backend**~~ — ✅ **FEITO** (v24): login com Google + lista de
   autorizados. O backend agora exige identidade válida (ver `features/login-google/`).
4. **Organizar o `index.html`** — separar CSS e JS em arquivos próprios para facilitar
   manutenção (decisão técnica → vai precisar de um `design.md`).

## 💡 Ideias (sem prioridade definida)
- **Guardar a descrição da IA no cadastro da foto** (ideia do usuário, 2026-09-27). Ao enviar
  a foto de um item, pedir à IA a descrição dela e gravar numa coluna própria. Na busca por
  foto a IA descreve de novo e as palavras tendem a coincidir — os dois lados passam a falar
  o mesmo idioma, em vez de a busca depender de a palavra da IA existir na descrição do SIPAC.
  **Medido com a variação real da IA (2026-09-28).** A MESMA foto do item 14591011, descrita
  duas vezes pelo mesmo modelo, deu palavras diferentes: em 26/09 "rodo limpador de vidros com
  cabo" (3/6 termos, 76 pts, **1º lugar**) e em 28/09 "esfregão para limpeza de vidros azul"
  (2/5 termos, 44 pts, **3º de 3**, empatado com limpa-vidro e vassoura). A palavra "rodo",
  que casa exato com a descrição, virou "esfregão", que não casa com nada — e a busca perdeu
  o primeiro lugar. Guardando a descrição do cadastro, a busca de 28/09 passaria a casar 4/5
  (68 pts) e voltaria ao **1º lugar**. Ou seja: a ideia não só aumenta a margem no caso bom,
  ela **conserta o caso ruim**, que é o que decide se a feature serve no dia a dia.
  (Uma simulação anterior, assumindo descrições idênticas, dava 76 → 112; era o teto otimista
  e está registrada aqui só para contexto.) É o "Estágio 4" que `busca-palavras-chave`
  deixou registrado. **Provavelmente torna desnecessário** mandar o catálogo inteiro à IA.
  Decisões a tomar antes: coluna separada (não misturar com `Palavras-chave` editada à mão);
  menu para preencher os itens já fotografados; se esses termos valem também na busca digitada;
  e onde chamar a IA sem segurar o lock do `doPost`.
- **Botão "dar baixa" no card do item** — hoje a saída avulsa exige buscar o item de novo.
  Melhora a busca digitada e a por foto ao mesmo tempo.
- Exportar o inventário conferido (não só o consumo) em Excel/PDF.
- Histórico de quem conferiu cada item.
- Ordem de rota de separação configurável (hoje é alfanumérica natural).
- Modo escuro.

> Convertido de datas relativas para absolutas: documento criado em **2026-06-25**.
