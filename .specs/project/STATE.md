# STATE — memória viva do projeto

Este é o documento mais "vivo" da pasta. Sempre que uma decisão importante for tomada,
um problema aparecer, ou uma ideia surgir, anote aqui (com data). É o que evita
"por que mesmo eu fiz isso?" daqui a três meses.

## 📌 Decisões tomadas (e o porquê)

| Data | Decisão | Por quê |
|------|---------|---------|
| — | Backend em Google Apps Script + Google Sheets | Sem custo de servidor; a planilha já é a ferramenta que a equipe conhece |
| — | Frontend num único `index.html` | Simplicidade: subir no GitHub Pages sem build nem ferramentas |
| — | Offline-first com IndexedDB + fila | O almoxarifado tem locais sem sinal; nada pode se perder |
| — | Colunas mapeadas por NOME do cabeçalho | A ordem das colunas pode mudar na planilha sem quebrar o app |
| — | Diálogos próprios no lugar de `alert/confirm/prompt` | Visual consistente e integração com o botão Voltar do Android |
| 2026-06-25 | Adotar metodologia spec-driven (esta pasta `.specs/`) | Profissionalizar a manutenção e registrar decisões |
| 2026-06-25 | Nova feature **Login com Google** (ver `../features/login-google/`) | Controlar acesso + registrar autoria sem perder o offline. Decisões: lista de e-mails autorizada, "logar uma vez e lembrar", protege o app inteiro, backend valida a identidade |
| 2026-07-26 | Tratamento de foto por IA sai da API do Google e passa pelo **OpenRouter** | Bug do Google travava o modelo de imagem no nível gratuito (429, `limit: 0`) mesmo com faturamento ativo. Modelo de texto não é afetado e continua no Google |
| 2026-07-26 | **Fidelidade ao item vira requisito duro** no tratamento de foto | A foto existe para identificar a peça no almoxarifado; item alterado é pior que foto feia. Reverte a decisão de 2026-06-27 que permitia alteração leve |
| 2026-07-26 | **Tratamento de foto por IA REMOVIDO** — vale só a foto original | Modelos de imagem são geradores, não editores: trocavam o produto por outro parecido. Dois ajustes de prompt não resolveram; a causa é da ferramenta, não do texto |
| 2026-07-26 | Tratamento **volta como opcional**, desligado por padrão (`TRATAR_FOTO=sim`) | Usuário quis manter a possibilidade de usar, ciente do risco. Opt-in explícito preserva o padrão seguro (foto original) para quem não configurar nada |
| 2026-09-27 | Nova feature **Busca de item por foto** (`features/busca-por-foto/`) | Item na mão, sem código de barras utilizável e sem saber o nome cadastrado — caso comum e sem solução até então |
| 2026-09-27 | Estratégia: **a IA descreve a foto, o app procura as palavras** | Decisão do usuário, mantida depois de o agente recomendar duas vezes a alternativa (mandar o catálogo inteiro à IA). Menos código, resposta mais rápida, e os erros se consertam sem programador: basta acrescentar palavras na coluna `Palavras-chave` do item que errou |
| 2026-09-27 | A foto da busca é **descartável** | Não vai para o Drive nem para a planilha; existe só durante a requisição. Foto de busca não é foto de cadastro |
| 2026-09-27 | `buscarPorFoto` fica **fora do lock** do `doPost` | A chamada à IA leva 2–4 s e não grava nada; dentro do lock, cada busca travaria a sincronização de todos os usuários |
| 2026-09-27 | Foto da busca a **768 px**, não 384 | A cobrança fatia a imagem em blocos de 768×768 a 258 tokens cada: 768 px custa o **mesmo** que 384 px e dá o dobro da resolução, o que importa para ler etiqueta |
| 2026-09-27 | Identificador lido na etiqueta **manda sozinho** | Ao fotografar um código de barras, o usuário recebeu o item certo em 1º **e** 11 candidatos irrelevantes. Código e código de barras são únicos: não há o que ranquear ao lado. Só vale como identificador termo numérico com 6+ dígitos, senão um "500" de "500 ml" sequestraria o resultado |
| 2026-09-27 | Candidato precisa casar **2 palavras** (quando a IA dá 3 ou mais) | A foto de um mouse trouxe `SACO PLASTICO P/LIXO PRETO` em 1º porque "preto" casou e mais nada. Palavra genérica sozinha é coincidência. Com 1 ou 2 palavras continua bastando uma — exigir todas seria a regra E de volta |
| 2026-11-24 | **Uma sincronização por vez** no app + `addConsumo_` ignora `id` já gravado | Revisão de código: duas sincronizações simultâneas (ou um reenvio após resposta perdida) duplicavam saídas de consumo. Trava dos dois lados: o app não manda em dobro e, se mandar, o servidor não grava em dobro |
| 2026-11-24 | O app envia **só os campos alterados** do card; "Salvar campos" não envia mais `inventariado` | Reenviar o card inteiro fazia um aparelho com cópia velha desfazer a correção de outro, e "Salvar campos" desfazia a conferência alheia e trocava o "Conferido por" |
| 2026-11-25 | **Backup = cópia do arquivo inteiro**, diária, 30 cópias, antigas para a lixeira; backup automático antes de mesclar | Preserva abas, formatos e script; restaurar é copiar uma aba de volta sem trocar o arquivo (que guarda a implantação e a URL). Mesclar é a operação que regrava tudo |
| 2026-11-25 | **Monitoramento na própria planilha** (aba `Erros`) + `MailApp`, 1 e-mail/hora por tipo | Custo zero, sem conta nova nem dado saindo do Google; a aba entra no backup. Sentry & cia. não se justificam no porte |
| 2026-11-25 | **Ambiente de teste = cópia da planilha com `AMBIENTE=teste`** e dados fictícios gerados por menu com dupla trava (nome + Propriedade) | Testar backend sem tocar no inventário real; impossível rodar o gerador na produção por engano |
| 2026-11-25 | **Backend testado no Node** carregando o `.gs` em `node:vm` com Google simulado, sem dividir o arquivo | O `.gs` continua um arquivo só para colar no editor; os testes cobrem as regras pelo `doPost` real |
| 2026-11-25 | **CI sem dependências**: `scripts/verificar.js` (sintaxe + formatação) + `node --test` + gitleaks | Mantém a decisão "sem `node_modules`"; reformatar o `index.html` com Prettier daria um diff gigante sem ganho |
| 2026-11-25 | **Localização entra na busca**, com comparação tolerante (sem separadores e sem zeros à esquerda) e peso 5000 para a localização inteira | Pedido do usuário: achar o que está guardado em `B-003`. Localização é um lugar dividido por vários itens, então fica abaixo do identificador exato (10000) e acima da descrição. O número precisa casar inteiro, senão `B-003` traria `B-030` |
| 2026-11-26 | **Rota de separação**: ordem dos corredores definida pelo usuário (no aparelho), número do espaço como número, sem localização no fim, marcar não reordena | Pedido do usuário: percorrer o almoxarifado na ordem física. A ordem alfabética do texto punha B antes de P e itens sem local no começo |
| 2026-11-26 | **Resumo para requisição** por solicitante com coluna "Enviado para requisição" na aba Consumo (marca/desmarca, idempotente) | Pedido do usuário: no fim da semana mandar ao responsável da manutenção a soma por código do que ele retirou, sem repetir na semana seguinte. Backend anuncia `recursos` para o app não enfileirar marcação num backend antigo |

> As linhas com "—" são decisões anteriores à adoção da metodologia; a data exata
> não foi registrada. Daqui pra frente, sempre preencher a data.

## 🚧 Bloqueadores / problemas conhecidos
- Nenhum bloqueador ativo no momento. (Pontos de atenção estão em `codebase/CONCERNS.md`.)

## 🧠 Aprendizados
- **Quando o defeito é "a IA não faz o combinado", o prompt não é a garantia.** O prompt da
  busca por foto trazia dois exemplos de JSON (o normal e o de "não reconheci"); o modelo
  copiou o padrão e devolveu os dois objetos colados, estourando o `JSON.parse`. Arrumar o
  prompt foi metade; a outra metade foi `primeiroObjetoJson_()`, que recorta o primeiro objeto
  contando chaves. Mesma lição de 2026-07-26, aplicada antes de doer.
- **Teste de função pura não pega erro de ligação entre camadas.** A pontuação estava correta
  e coberta, provando que um termo igual ao código de barras vale 10000 — e mesmo assim o
  número do OCR não chegava nela, porque o frontend guardava só as palavras da IA. Suíte
  verde não é o mesmo que feature funcionando; o roteiro manual é que pegou.
- **Medir antes de otimizar, inclusive para baixo.** Escolhi 384 px para a foto por medo do
  custo; a primeira medição real mostrou que 768 px custa igual. Metade da resolução foi
  jogada fora por uma suposição que levou dez segundos para verificar.
- **Feature que depende de terceiro começa provando o terceiro.** A tarefa nº 1 da busca por
  foto foi rodar um diagnóstico e ver HTTP 200, antes de escrever qualquer linha em cima da
  suposição de que a chave aceitaria imagem.
- O número de versão (`APP_VERSION` no `index.html` e `CACHE` no `sw.js`) precisa ser
  trocado junto, senão o Service Worker entrega a versão antiga em cache.
- Para o `.gs` editado entrar no ar, é preciso publicar **nova versão** da implantação
  do Apps Script — editar o código não basta.

## ⏸️ Onde paramos (para retomar depois)
- **2026-06-25:** pasta `.specs/` criada e codebase mapeado.
- **2026-06-25:** feature **Login com Google** — fases SPECIFY, DESIGN e TASKS concluídas.
- **2026-06-26:** EXECUTE em andamento. ✅ Fase 0: T1 (credencial Google criada, projeto
  "Almoxarifado UDESC", CLIENT_ID em `tasks.md`) e T2 (aba "Autorizados" na planilha).
  ✅ Fase 1 backend (T3–T7): `apps-script.gs` agora valida o crachá Google (`verifyToken_`),
  confere a lista (`isAuthorized_`), bloqueia `doGet`/`doPost` (`requireAuth_`) e registra
  autoria ("Conferido por" / "Registrado por").
- **2026-06-26:** ✅ Fase 2 frontend (T8–T12) + T13: `index.html` ganhou tela "Entrar com
  o Google", sessão lembrada (IndexedDB), gating no carregamento, token anexado às
  requisições e botão "Sair" (no ⚙️). `sw.js` e `APP_VERSION` subiram para **v21**.
  **Próximo:** publicar (implantar backend + push frontend) e T14 (verificação fim a fim).
  ⚠️ Implantar backend e publicar frontend JUNTOS (senão o app ao vivo quebra).
- **2026-06-26:** backend implantado pelo usuário; login no ar. Quick task (v22): URL do
  backend agora é fixa no código (`DEFAULT_SCRIPT_URL`) — ninguém mais precisa configurar
  o ⚙️; e os ícones de QR dos botões de leitura (topo + cards) viraram código de barras
  (mantido só o "Ler QR" da barra inferior). Resolve a "Deferred Idea" da URL fixa.
- **2026-06-26:** (v23) ícones de código de barras **revertidos** para QR a pedido do
  usuário (não ficaram bons). A URL fixa (v22) foi mantida.
- **2026-06-26:** ✅ **Feature Login com Google CONCLUÍDA** — T14 (verificação fim a fim)
  aprovada: entrar, autoria "Conferido por" e "Sair" funcionando. (v24) ⚙️ Configurar
  ficou mais clean: conta + Sair em destaque, URL escondida em "Configuração avançada".
- **2026-06-26:** quick task (v25) — botão de leitura (QR/cód. de barras) nos campos de
  busca de "Saída avulsa" e "Lista de separação" (`scanIntoSearch`). A busca desses campos
  já cobria descrição + código + código de barras (nenhuma mudança necessária ali).
- **2026-06-26:** feature **Atualizar Estoque (mesclar)** — `features/atualizar-estoque/`.
  Backend (apps-script.gs): menu "🔄 Almoxarifado" na planilha → prepara aba "Importar",
  usuário cola a cópia do sistema, e `atualizarEstoque_` mescla por Código Interno
  (ignora zeros à esquerda), preservando enriquecimento; sumidos viram Estoque Sistema=0 +
  coluna "Situação"='Sem estoque'; conferência mantida e Diferença recalculada. Só backend
  (app do celular não muda). ✅ **CONCLUÍDA e testada pelo usuário em 2026-06-26** —
  funcionou, enriquecimento preservado. Coluna "Situação" / valor "Sem estoque" confirmados.
- **2026-06-26:** quick task (v26) — ao adicionar foto, abre tela "Revisar fotos" com botão
  🔄 Girar (gira 90° antes de enviar).
- **2026-06-26:** fix (v27) — caractere acidental (`alerx'tDialog`) quebrava o script e
  travava o app. **Lição:** rodar checagem de sintaxe (node --check no `<script>`) antes
  de publicar `index.html`.
- **2026-06-26:** quick task UX (v28) — barra inferior fica visível por cima dos modais de
  seção, com botão ativo destacado (cor + barrinha); imagem/scanner/diálogo seguem imersivos;
  trava de scroll do fundo (`body.modal-open`); ícone de câmera virou SVG (padrão visual).
- **2026-06-26:** quick task UX (v29) — barra inferior virou **abas de verdade** (`navTo`):
  só uma seção aberta por vez, tocar em outra TROCA (não empilha mais), "Itens" volta à
  lista, e os 4 botões têm destaque do ativo (incluindo "Ler QR", que agora mantém a barra
  visível). `openModalEx(id,pushHistory)` reaproveita o slot de histórico ao trocar de aba. `pickPhotos`→revisão→`enviarFotos`/`sendPhotos`;
  `rotate90` via canvas. Escolhido girar no momento de adicionar (confiável; sem problema
  de CORS do Drive). Fotos antigas tortas: re-tirar com o novo fluxo.
- **2026-06-27:** lote de melhorias (v31), só frontend — backend e planilha não mudam:
  - **Segurança (XSS):** todos os `onclick`/`onchange` que embutiam dados (código,
    localização, URL) viraram atributos `data-*` + **delegação de eventos** (`setupDelegation`
    em `index.html`). Nenhum dado da planilha é mais interpretado como código, mesmo que
    contenha aspas. Ids dos campos do card passaram a usar `esc()`. (Resolve o ponto fino
    de segurança que eu apontei.)
  - **Segurança (CDN):** `html5-qrcode` e `xlsx` agora carregam com `integrity` (SRI) +
    `crossorigin` — protege contra o CDN servir um arquivo adulterado.
  - **Desempenho:** busca da lista de itens com *debounce* de 120ms (`onSearchInput`) —
    não reconstrói a lista a cada tecla.
  - **Estética/acessibilidade:** zoom liberado (removido `user-scalable=no`); metatags de
    PWA para iOS; **novo logo** — símbolo oficial da UDESC recriado como **SVG vetorial**
    (`icon.svg`), em "selo" branco arredondado para ficar legível no cabeçalho/login (verde
    escuro) e como ícone instalado. Vale como ícone, header e tela de login (todos apontam
    para `./icon.svg`).
  - **Lição:** `node --check` no `<script>` rodado e aprovado antes de publicar.
  - **Pendente de decisão (não feito):** mover o `token` da URL (GET) para o corpo exigiria
    redeploy do backend para ganho marginal (token expira em 1h, só aparece nos logs do
    próprio Google) — deixado como está de propósito.
- **2026-06-27:** feature **Tratamento de foto por IA (Gemini)** — `features/tratamento-foto-ia/`.
  ✅ T1 frontend (v33): `compress()` agora gera a foto **quadrada** (1:1, ~1024px, "contain"
  com fundo branco) — `index.html` + `sw.js` em **v33**, push feito. ✅ T2 backend
  (`apps-script.gs`): helper `tratarImagemGemini_` (modelo `gemini-2.5-flash-image`) trata a
  foto (fundo branco/nítida/1:1 catálogo) e `uploadImages_` salva a tratada, com **fallback
  para a original** em qualquer falha (chave ausente, offline, erro da API). Chave em
  `ScriptProperties.GEMINI_API_KEY`. **Próximo (T3, com o usuário):** colar a chave nas
  Propriedades do script, autorizar UrlFetchApp/Drive, **republicar o backend** (Implantar →
  Nova versão) e testar fim a fim (foto → sync → no Drive fica só a tratada).
- **2026-06-27:** ✅ **Feature Tratamento de foto por IA CONCLUÍDA e testada** — usuário ativou
  faturamento (pré-pago, ~US$0,04/imagem; a geração de imagem do Gemini **não tem free tier** —
  retornava HTTP 429 `limit:0`), republicou o backend e testou: foto sai quadrada, é tratada
  (fundo branco/centralizada/nítida) e substitui a original no Drive; link gravado na planilha.
  **Lição/ferramenta:** função temporária `diagnosticarGemini` no `.gs` (testa a API e mostra
  HTTP code + erro real no Registro de execução) — ótima pra debugar APIs externas no Apps Script.
  **Lição (latência):** o tratamento demora ~10-17s por foto; em rede móvel instável a resposta
  pode se perder e o app reenviar → por isso entrou **idempotência (v34)**: cada envio tem uma
  "etiqueta única" (`opKey`) e o backend guarda o resultado no `CacheService` por 6h, devolvendo
  as mesmas URLs sem retratar (evita foto duplicada + gasto de crédito). **Pendente leve:** o
  usuário vai apagar 2 colunas duplicadas/vazias na aba Estoque (O e P: "Dias para Aviso de
  Validade" e "Status do Inventário" repetidas) — `buildColMap_` usa a 1ª ocorrência, então as
  duplicatas são ignoradas e apagá-las é seguro.
  **Ajuste fino do prompt (só backend, sem bump de versão):** o produto saía pequeno; após
  iterar o `PROMPT_TRATAMENTO` (remover moldura preta → fundo branco até a borda → zoom/recorte
  agressivo deixando o item ~90-95% do quadro), o usuário aprovou ("está bom, pode fechar").
  **Lição:** modelos de imagem não obedecem tamanho com precisão — alternativa garantida
  (não feita, custo/benefício não compensou): recorte automático da margem branca no app após a IA.
- **2026-06-27:** feature **Busca Inteligente + Palavras-chave (IA)** iniciada —
  `features/busca-palavras-chave/`. Fases SPECIFY, DESIGN e TASKS concluídas e aprovadas
  (escopo: Estágio 1 = busca por palavras/ordem livre + ranqueamento [frontend]; Estágio 3 =
  coluna "Palavras-chave" + menu que a IA de **texto** do Gemini preenche em lote [backend]).
  Decisões: geração 1x + menu manual (sem auto p/ itens novos); fuzzy (Est.2) e foto/OCR (Est.4)
  fora de escopo. 7 tasks (T1–T3 backend, T4–T5 frontend, T6–T7 publicar/verificar). **Próximo:**
  EXECUTE a partir da T1. Modelo de texto previsto: `gemini-2.5-flash-lite` (confirmar custo na T6).
- **2026-07-26:** **tratamento de foto migrado para o OpenRouter** (só backend; app e planilha
  não mudam). O que aconteceu, para não repetir a investigação:
  - **Sintoma:** fotos voltavam sem tratamento nenhum, silenciosamente (o `catch` engolia tudo).
  - **Diagnóstico:** o `Logger.log` do Apps Script demora demais a aparecer em execução de App
    da Web. O que resolveu foi **devolver o erro no próprio JSON da resposta** (campo `_debugIA`)
    e ler na aba Rede do navegador. **Lição:** para depurar `doPost` de App da Web, a resposta
    HTTP é um canal muito melhor que o Registro de execução. (Atenção: a linha que aparece na
    aba Rede é o `302` do `script.google.com`; a resposta de verdade está na requisição seguinte,
    `script.googleusercontent.com/echo?...`.)
  - **Causa raiz:** HTTP 429 `generate_content_free_tier_requests, limit: 0` no modelo de
    **imagem**, mesmo com conta de faturamento ativa e vinculada. **Bug conhecido do Google**
    (relatado no fórum oficial e no GitHub do SDK), que atinge só modelos de imagem — os de
    texto funcionam com a mesma chave e projeto. Sem prazo de correção.
  - **Hipóteses descartadas (horas perdidas, não repetir):** chave do projeto errado; cartão
    vencido; conta de faturamento inativa; projeto sem billing vinculado; chave criada antes
    de ativar o faturamento (gerar chave nova **não** resolveu). Corrigir tudo isso era
    necessário mas **não suficiente** — o bug é do lado do Google.
  - **Solução:** `POST https://openrouter.ai/api/v1/images` chamando o **mesmo modelo**
    (`google/gemini-2.5-flash-image`), com billing próprio. Chave em `OPENROUTER_API_KEY`.
    A `GEMINI_API_KEY` **continua necessária** para as palavras-chave por texto.
  - **Ganho de flexibilidade:** modelo trocável pela propriedade `OPENROUTER_IMAGE_MODEL`
    **sem reimplantar**, e o `_debugIA` devolve o **custo real em USD de cada foto** — dá para
    comparar modelos com número na mão. O catálogo tem 38 modelos de imagem, mas só aparecem
    com `GET /api/v1/models?output_modalities=image` (sem esse parâmetro a API mostra 11).
- **2026-07-26:** ajuste fino do prompt de tratamento (2 commits). **Lições sobre prompt de
  imagem:** (1) para conseguir sombra natural, descreva a **iluminação da cena**, não o efeito
  — pedir "desenhe uma sombra" produziu uma mancha cinza deslocada; (2) **a ordem das
  instruções importa muito**: com "ZOOM IN strongly / REQUIRED to enlarge and recompose" na
  abertura e a fidelidade só na última linha, o modelo **regerava** o produto (uma caneta BIC
  específica virava uma caneta BIC genérica). Reenquadrar como "PHOTO RETOUCHING task, NOT an
  image generation task", pôr fidelidade como primeira regra e trocar o zoom agressivo por
  "crop and scale the ORIGINAL pixels" atacou a causa. Preenchimento do quadro caiu de 90-95%
  para ~85% — o "quase encostando nas bordas" era o que mais forçava recomposição do zero.
- **2026-07-26:** ❌ **tratamento de foto por IA REMOVIDO.** O teste da caneta BIC depois do
  ajuste de fidelidade **falhou de novo**: uma BIC Cristal (corpo liso, sem borracha) voltou
  como outro modelo, com empunhadura de borracha e clipe diferente. O usuário decidiu ficar só
  com a foto original. `apps-script.gs` perdeu 129 linhas.
  - **Lição principal, que vale para o projeto todo:** modelo de imagem **gera**, não **edita**.
    Ele sintetiza uma imagem nova inspirada na sua, então pedir "não altere o produto" é lutar
    contra o funcionamento da ferramenta. Para qualquer tarefa que exija fidelidade a pixels
    (foto que serve para IDENTIFICAR algo), a ferramenta certa é **segmentação/remoção de
    fundo** (Photoroom, remove.bg, BiRefNet), que recorta o contorno e preserva o original.
    Nenhuma dessas está no OpenRouter.
  - **Não vale reabrir por troca de modelo:** os 38 modelos de imagem do OpenRouter são todos
    generativos — inclusive os "Utility" da Recraft, que o catálogo descreve como
    *"general-purpose image generation model"*. Mais fiel ≠ fiel.
  - **Erro meu de método, para não repetir:** insisti em duas rodadas de prompt antes de
    questionar se a ferramenta era a certa. Quando o defeito é "a IA inventa", o próximo passo
    deve ser trocar a **classe de ferramenta**, não reescrever o prompt.
  - **Mantido:** foto quadrada no app (`compress()`, v33), idempotência do upload (`opKey`),
    palavras-chave por IA e a `GEMINI_API_KEY`.
- **2026-07-26 (mesmo dia):** ↩️ **tratamento restaurado como OPCIONAL**, a pedido do usuário,
  que quis manter a possibilidade de usar e avaliar caso a caso. Não é volta atrás na lição
  acima — o defeito continua existindo e está documentado; o que mudou é quem decide correr o
  risco.
  - **Desenho:** opt-in explícito pela propriedade `TRATAR_FOTO = sim`. Sem ela, a chamada nem
    é tentada e vale a foto original. Ligar/desligar **não exige nova implantação**.
  - **Por que opt-in e não sempre ligado:** o padrão de um sistema deve ser o comportamento
    seguro. Quem não configurar nada nunca terá foto alterada; quem ligar sabe o que está
    fazendo. Também permite desligar na hora se aparecer um caso ruim em produção.
  - `_debugIA` deixou de ser andaime temporário e virou parte do desenho: mostra o custo por
    foto e o motivo de cada queda para a original (inclusive `desligado`). Por isso
    `IA_DEBUG_LAST_ERROR_` virou `IA_ULTIMO_ERRO_`.
  - **`OPENROUTER_API_KEY` volta a ser necessária** para quem ligar (antes eu havia dito que
    podia apagar).
- **2026-06-27:** logo (v32) — o usuário forneceu o **arquivo oficial da marca**
  (`vertical_negativo.svg`, versão branca). Substituiu a recriação da v31: `logo.svg` =
  logo oficial (transparente) usado no cabeçalho e no login; `icon.svg` = mesmo logo
  oficial em branco sobre azulejo verde-escuro (ícone instalável). **Lição/preferência:**
  para o logo, sempre usar o asset oficial da marca, não recriar a forma à mão.
- **2026-09-27/28:** ✅ **Feature Busca de item por foto CONCLUÍDA** (`features/busca-por-foto/`),
  publicada em **v38** e corrigida em **v39**. 11 tarefas em 5 fases, uma por commit.
  - **Portão primeiro:** a tarefa nº 1 foi provar que a `GEMINI_API_KEY` aceita imagem na
    entrada do modelo de TEXTO. HTTP 200 na conta real, 258 tokens de imagem. O bug de cota
    de 26/07 atinge só os modelos que **geram** imagem.
  - **Base testada antes de mexer:** `norm`/`escapeRe_` foram para `js/utils.js` e a busca
    para `js/search.js` novo, com prova de equivalência (10.084 e 4.900 comparações contra
    as originais do git, zero divergências) e testes que travam os pesos. 89 testes hoje.
  - **Validado em dado real antes do frontend:** foto do item 14591011 (`RODO DE BORRACHA`)
    → 1º lugar com 76 pontos contra 44 dos concorrentes; os mesmos termos na busca digitada
    devolvem **nada**, que é o defeito corrigido.
  - **Publicação em duas etapas, de propósito:** a `origin/main` estava 17 commits atrás (o
    app no ar ainda era **v35**). Publicamos primeiro o v37 (extrações + testes), o usuário
    conferiu no celular, e só depois o v38. Assim um problema teria 10 suspeitos, não 27.
  - **v39 — quatro defeitos achados no uso real**, todos corrigidos: botões sobrepondo o
    aviso (a barra estava dentro do `.search-wrap`, que é `relative`); ruído de item que casa
    uma palavra genérica; foto de código de barras trazendo 11 candidatos junto; e o "x" de
    limpar pequeno demais. Ver as decisões de 2026-09-27 acima.
  - **Pendente:** confirmar no celular o resultado da v39, e conferir se o "x" aumentado foi
    respeitado pelo navegador (se não, fazer um botão próprio).
  - **Próximo passo sugerido pelo usuário:** guardar a descrição da IA no cadastro da foto
    (ver `ROADMAP.md`, Ideias). Simulação com dado real: 3/6 → 6/6 termos casados.
- **2026-11-24:** **revisão de código** (frontend + backend), com correções em 3 lotes.
  ✅ **Lote 1 (v40) — duplicação e perda de dados:** `syncNow` com uma execução por vez e nova
  passada no fim; operações de um item que falhou esperam a próxima passada (ordem preservada);
  `mergePending` reaplica todos os campos e as fotos excluídas; só campos alterados vão para a
  fila (`changedFields`); `js/sync.js` novo, com 16 testes (105 no total). Backend: `addConsumo_`
  idempotente por `id`, `SpreadsheetApp.flush()` antes de soltar o lock, "Atualizar estoque"
  pega o lock. ⚠️ **Publicar backend (nova versão) e frontend juntos.**
  ✅ **Lote 2 (v41) — segurança:** URLs de foto e validade passam por `esc()` (um texto na
  célula Imagens podia rodar código no app de todos e ler o token); `deleteImage_` só manda à
  lixeira um arquivo que estava na célula Imagens do item; chave do Gemini no cabeçalho
  `x-goog-api-key` e `semChave_()` nos textos de erro; `verifyToken_` exige `iss` do Google e
  `email_verified`, com cache pelo SHA-256 do token e validade limitada à do token; ⚙️ só aceita
  URL de Web App do Google. ⚠️ Também exige **nova versão** do backend.
  ✅ **Lote 3 (v42) — Service Worker e robustez:** os `js/` levam `?v=42` (um HTML novo não
  roda mais com um `search.js` velho do cache); instalação com `cache:'reload'`; só guarda
  navegação com `res.ok`; `tests/version.test.js` (108 testes). Sincronização em segundo plano
  não redesenha a lista enquanto alguém digita num card. Operação que falha 3 vezes por erro
  do servidor para de ser reenviada e aparece em ⚙️ Conta com "Tentar de novo"/"Descartar".
  `uploadImages_` devolve erro se o código não existe (não cria mais foto solta no Drive).
  Busca por foto com tempo limite de 30 s e tela de login quando a sessão expira.
  **Pendente:** publicar o backend (nova versão) + frontend, e rodar o roteiro manual no
  celular. Achados que ficaram de fora: `codebase/CONCERNS.md`, "Pendências da revisão".
- **2026-11-25:** **auditoria de engenharia + implementação**, em 8 branches mescladas na `main`
  local (nenhuma enviada ao GitHub):
  1. `chore/gitignore` — segredos, logs e `graphify-out/` (42 arquivos de cache saíram do
     controle de versão; continuam no disco).
  2. `feat/backup-planilha` — `backupDiario`, menus 4 e 5, backup antes de mesclar, restauração.
  3. `ci/github-actions` — `npm run check`/`ci`, workflow, `.editorconfig`, `.gitattributes`,
     `.gitleaks.toml`, `docs/PROCESSO.md`.
  4. `feat/monitoramento` (v43) — aba `Erros`, e-mail ao dono, relato de erros do app.
  5. `feat/ambiente-teste` (v44) — `AMBIENTE=teste`, selo TESTE, dados fictícios.
  6. `test/regras-negocio` — `js/regras.js` extraído (15.000 comparações, 0 divergências),
     backend testado de ponta a ponta, teste de mutação, rastreabilidade `BFOTO-*`.
  7. `fix/gravar-como-texto` — zeros à esquerda e `=` preservados; `getSheet_` protege as abas
     de sistema. A planilha simulada passou a converter como o Sheets e revelou o defeito.
  8. `docs/contexto-projeto` — `CLAUDE.md`, `docs/CONFIG.md`, LEIA-ME e specs atualizados.
  **195 testes.** **Pendente com o usuário, nesta ordem:**
  - [ ] Enviar a `main` ao GitHub (publica v44 no Pages) **junto** com a nova versão do backend.
    O Google vai pedir permissões novas: gatilhos (backup) e enviar e-mail (avisos).
  - [ ] Menu **5) Ativar backup diário** na planilha real.
  - [ ] **Testar a restauração** numa cópia (`LEIA-ME.md`, seção 5) e anotar a data aqui.
  - [ ] Criar o ambiente de teste (`docs/AMBIENTE-TESTE.md`) e verificar lá que `=1+1` numa
    observação fica como texto.
  - [ ] Ligar a proteção da `main` no GitHub (`docs/PROCESSO.md`, seção 4) depois do 1º CI verde.
  - [ ] Decidir se o clone sai do Google Drive (`codebase/CONCERNS.md`, "Ambiente de desenvolvimento").
- **2026-11-25:** feature **Busca por localização** (v45, `features/busca-localizacao/`), pedida pelo
  usuário. 15 testes `LOC-*` (210 no total) e prova de equivalência: 20.000 buscas contra a versão
  anterior, 0 divergências (sem localização a nota é idêntica; com localização só pode subir).
- **2026-11-26:** duas features pedidas pelo usuário:
  - **Rota de separação** (v47, `features/rota-separacao/`) — `js/rota.js`, 17 testes `ROTA-*`. Publicada.
  - **Resumo para requisição** (v48, `features/resumo-requisicao/`) — `js/consumo.js`, coluna
    "Enviado para requisição", ação `marcarEnviado`; 21 testes `REQ-*` (256 no total). A planilha
    simulada passou a exigir matriz do tamanho do intervalo, como o Sheets.
    **Pendente com o usuário:** publicar o backend (nova versão) para liberar "Marcar como enviadas".
- **2026-12-20:** feature **Facilidade de uso** (v81, `features/facilidade-uso/`): 12 pontos achados numa análise do
  app inteiro pedida pelo usuário. A pessoa da limpeza passa a pedir pelo app, por isso saiu "Lançar requisição".
  Perfil: só a célula vazia dá acesso completo. Exige nova versão do Apps Script.
  **Pendente com o usuário:** se ele recomeça a contagem do inventário de tempos em tempos (hoje não há como).
