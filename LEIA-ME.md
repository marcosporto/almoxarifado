# Almoxarifado UDESC

App de inventário **offline-first** (PWA) para o almoxarifado da UDESC: no celular, quem
confere o estoque conta e confirma itens, fotografa, lê QR e código de barras, acha um item
pela foto (IA), registra saídas de material e monta listas de separação — **com ou sem
sinal**. Os dados ficam numa planilha Google; o backend é um Google Apps Script.

| Arquivo | O que é |
|---|---|
| `index.html`, `js/`, `sw.js`, `manifest.json`, `icon.svg`, `logo.svg` | O app (publicado no GitHub Pages) |
| `apps-script.gs` | O backend (colado no Apps Script da planilha) |
| `tests/`, `scripts/`, `.github/` | Testes e verificações automáticas |
| `docs/` | Processo, configuração e ambiente de teste |
| `.specs/` | Especificações e decisões (documentação viva) |

## Para desenvolver

Requisito: **Node.js 22 ou mais novo**. Nada para instalar (o projeto não tem dependências).

```bash
npm run ci      # verifica sintaxe e formatação e roda todos os testes — o mesmo que o GitHub faz
```

- Como uma mudança é feita, revisada e publicada: `docs/PROCESSO.md`.
- Propriedades do script (chaves de IA, e-mail de alerta…): `docs/CONFIG.md`.
- Testar sem mexer na planilha real: `docs/AMBIENTE-TESTE.md`.
- Abrir localmente: `python -m http.server 8080` e `http://localhost:8080`.

---

## 1. Backend — Google Apps Script

1. Abra sua planilha do Google Sheets.
2. **Extensões → Apps Script**. Apague o conteúdo e cole o `apps-script.gs`.
3. Se a planilha estiver vazia, os cabeçalhos serão criados sozinhos. Colunas usadas:
   `Código Interno · Código de Barras · Descrição · Unidade de Distribuição · Localização · Estoque Sistema · Conferido · Diferença · Estoque Mínimo · Data de Validade · Dias para Aviso de Validade · Observações · Status do Inventário · Imagens`
   *(A ordem pode mudar — o código mapeia por nome de cabeçalho.)*
   *A coluna "Diferença" (Conferido − Estoque Sistema) é preenchida automaticamente quando o item é conferido.*
   *A aba principal do estoque se chama "Estoque". Uma aba "Consumo" é criada sozinha para registrar as saídas de materiais (ID · Data da Saída · Código Interno · Descrição · Quantidade · Solicitante · Observações).*
   *Já tem uma planilha antiga? No editor do Apps Script, rode a função `padronizarPlanilha` uma vez para renomear os cabeçalhos, remover a coluna legada "Estoque Real" e formatar a validade como dd/MM/aaaa.*
4. **Implantar → Nova implantação → "App da Web"**
   - Executar como: **Eu**
   - Quem tem acesso: **Qualquer pessoa**
5. Copie a URL terminada em **`/exec`**.
6. Na primeira sincronização de fotos, o script pedirá permissão do Drive e criará a pasta **"Almoxarifado UDESC - Imagens"** automaticamente.

> Se editar o `.gs` depois, use **Implantar → Gerenciar implantações → editar (lápis) → Nova versão**, senão a URL antiga continua rodando o código velho.

---

## 2. Frontend — GitHub Pages (grátis, HTTPS)

1. Crie um repositório no GitHub (ex.: `almoxarifado`).
2. Suba o repositório inteiro. O app precisa de `index.html`, da pasta `js/`, `sw.js`,
   `manifest.json`, `icon.svg` e `logo.svg`; o resto (testes, docs, `.gs`) não atrapalha.
3. **Settings → Pages → Branch: `main` / `/root` → Save**.
4. Em ~1 min sai o link: `https://SEU-USUARIO.github.io/almoxarifado/`.
5. A URL `/exec` de produção já vem no código (`DEFAULT_SCRIPT_URL` no `index.html`). Só troque
   pelo ⚙️ → Configuração avançada se o backend mudar de endereço.
6. **Menu do navegador → "Adicionar à tela inicial"** → vira app, abre em tela cheia e funciona offline.

> HTTPS é o que libera **câmera (QR)**, **Service Worker** e **persistência offline**. Por isso o GitHub Pages e não o arquivo solto.

---

## 3. Como funciona no dia a dia

- **1ª abertura com internet:** baixa todo o inventário e guarda no aparelho (IndexedDB).
- **Andando pelo almoxarifado (sem sinal):** conferir físico, observações, fotos e marcar "Confirmar" — tudo salvo localmente.
- **Voltou o sinal:** sincroniza sozinho (ou toque em **Sincronizar**). O contador mostra quantas alterações faltam subir.
- **Diferença = Físico − Sistema** → vermelho = falta, verde = sobra.
- **Alertas:** card com borda vermelha = abaixo do mínimo; etiqueta laranja = validade dentro do aviso prévio.
- **Buscar:** o campo de busca procura em descrição, código, código de barras, palavras-chave e
  **localização**. Digite `B-003` (ou `b003`, `B 003`, `b-3`) para ver o que está guardado ali;
  junte com uma palavra (`B-003 caneta`) para afunilar.
- **Ler código:** o código de barras de um item mostra o item; o QR de uma prateleira/gaveta mostra o que está nela.
- **Separação:** monta a lista de requisição e a rota de coleta com paradas numeradas; vá "dando check" ao coletar (ver "Rota de separação" abaixo).
- **Saídas e resumo para requisição:** registre cada retirada em **Consumo → + Registrar saída
  avulsa**, sempre com o nome de quem pediu (o app sugere os nomes já usados). No fim da semana:
  **Consumo → Resumo p/ requisição** → escolha a pessoa → o app soma por código só o que ainda
  **não foi enviado** → **WhatsApp** (texto com código, quantidade e descrição) ou **Baixar
  Excel** → **Marcar como enviadas**. Na semana seguinte, o resumo começa do zero. Errou? Na
  lista de saídas, toque em **desfazer envio**.

### Buscar um item pela foto (a partir da v38)

Ao lado do botão de ler código, na barra de busca, há um botão de **câmera**. Aponte para o
item, tire a foto, e o app mostra os candidatos do cadastro — o mais provável primeiro.

Serve para o caso em que o código de barras não ajuda: item sem código, embalagem rasgada,
peça solta, ou simplesmente não saber como o item está escrito na planilha.

**O que esperar:**

- Não é uma certeza como o leitor de código de barras, é um **palpite ranqueado**. Duas
  canetas azuis diferentes são a mesma foto. Você escolhe o item certo com um toque.
- Uma barra abaixo da busca mostra **o que a IA viu** e quantos candidatos saíram. As palavras
  ficam na barra de busca e podem ser editadas à mão.
- **Foto de etiqueta com código de barras legível:** se a IA conseguir ler o número, o app
  mostra **só aquele item** — funciona como um segundo leitor de código, útil quando o código
  está amassado ou curvo demais para o leitor óptico.
- **Precisa de internet.** Sem rede o botão fica apagado; a busca por nome e o leitor de
  código de barras continuam funcionando normalmente, porque são locais.
- **Custo:** cerca de US$ 0,00007 por busca (uns sete centavos de dólar a cada mil buscas),
  na mesma `GEMINI_API_KEY` das palavras-chave.
- A foto da busca **não é salva** em lugar nenhum — serve só para a consulta.

**Quando errar, o conserto é seu e é permanente:** veja o que a IA disse ter visto e
acrescente essas palavras na coluna **Palavras-chave** daquele item, direto na planilha.
Daí em diante ele passa a ser encontrado — por foto **e** por busca digitada.

### Rota de separação
Em **Separação → Importar requisição**, cole os códigos e as quantidades. A lista vira uma
**rota com paradas numeradas** (1ª, 2ª, 3ª…), uma por espaço, na ordem do caminho:
- dentro de cada corredor (a **letra** da localização), pelo **número** do espaço:
  `P – 001`, `P – 004`, `P – 010`…;
- os corredores seguem a ordem do campo **Ordem dos corredores** (ex.: `P, E, B`), que fica
  guardado no aparelho. Em branco, a ordem é alfabética. Letras fora da lista vêm no fim;
- itens do mesmo espaço ficam juntos na mesma parada; itens **sem localização** vão para o
  fim, em "Sem localização — procurar";
- marcar um item não muda a ordem; a parada ganha ✓ quando todos os itens dela foram pegos.

---

## 4. (Opcional) Tratamento de foto por IA

Deixa a foto com fundo branco e sombra suave, estilo catálogo. **Vem desligado de fábrica** e
o app funciona perfeitamente sem isso — a foto é salva como saiu do celular.

> ### ⚠️ Leia antes de ligar
> Modelos de IA de imagem **geram** uma imagem nova em vez de editar a sua. Por isso eles
> **podem trocar o produto** por um parecido: numa foto de teste, uma caneta BIC Cristal
> (corpo liso, sem borracha) voltou como outro modelo de caneta, com empunhadura de borracha.
> Como a foto serve para **identificar a peça**, confira o resultado antes de confiar —
> principalmente em itens que se distinguem por detalhe pequeno (modelo, rótulo, conector,
> bitola). Em itens de forma simples e sem texto importante, costuma funcionar bem.
> Custo aproximado: **R$ 0,20 por foto** no modelo padrão.

### Passo a passo

**1. Publique o backend** (só na primeira vez)
Planilha → **Extensões → Apps Script** → cole o `apps-script.gs` atualizado →
**Implantar → Gerenciar implantações → ✏️ (lápis) → Nova versão → Implantar**.

**2. Crie a chave no OpenRouter**
- Acesse [openrouter.ai](https://openrouter.ai) e entre na sua conta.
- **Credits** → confirme que há saldo (US$ 5 já dá para ~150 fotos).
- **API Keys → Create Key** → **copie a chave na hora**: ela só aparece uma vez. Se fechar
  sem copiar, não dá para recuperar — crie outra.

**3. Ligue no Apps Script**
No editor: **⚙️ Configurações do projeto → Propriedades do script → Adicionar propriedade**.
Crie as duas e clique em **Salvar propriedades do script**:

| Propriedade | Valor |
|---|---|
| `TRATAR_FOTO` | `sim` |
| `OPENROUTER_API_KEY` | a chave copiada no passo 2 |

Não precisa implantar de novo — Propriedades do script valem na hora.
⚠️ **Não apague a `GEMINI_API_KEY`**, se existir: ela é das palavras-chave por IA, outra coisa.

**4. Teste**
Tire uma foto de um item pelo app e sincronize. O tratamento leva ~10-20s por foto.
Depois abra a foto no Drive e confira se **o produto continua sendo o mesmo** — é isso que
importa, mais que o fundo branco.

### Para desligar
Apague a propriedade `TRATAR_FOTO` (o **X** ao lado dela) e salve. Volta na hora para a foto
original, sem reimplantar nada. Faça isso assim que aparecer qualquer foto com item trocado.

### Para trocar de modelo
Crie a propriedade `OPENROUTER_IMAGE_MODEL` com o nome do modelo, ex.:

| Modelo | Custo relativo |
|---|---|
| `google/gemini-2.5-flash-image` | padrão (usado se você não criar a propriedade) |
| `google/gemini-3-pro-image` | ~4× mais caro, tende a ser mais fiel |
| `bytedance-seed/seedream-4.5` | ~3× mais barato |

Lista completa: `https://openrouter.ai/api/v1/models?output_modalities=image`
(o parâmetro é obrigatório; sem ele a API mostra só uma parte dos modelos).

### Conferir custo e diagnosticar
A resposta do envio traz um campo `_debugIA` com, para cada foto,
`OK <modelo> — US$ <custo>` ou o motivo de ter usado a original (`desligado`,
`sem OPENROUTER_API_KEY configurada`, erro HTTP…). Para ver: abra o app no navegador com
**F12 → aba Rede**, envie a foto e procure a resposta da requisição
`script.googleusercontent.com/echo?...` — a linha `302` logo acima é só o redirecionamento.

> **Se falhar, nada quebra:** em qualquer erro — desligado, sem chave, sem crédito, sem
> internet, erro da API — o backend salva a **foto original**. Você nunca perde a foto.

---

## 5. Backup e restauração da planilha

A planilha é o banco de dados do app. O backup é uma **cópia completa do arquivo** (todas as
abas), guardada na pasta do Drive **"Almoxarifado — Backups"**. Ficam as **30 mais novas**; as
mais antigas vão para a lixeira do Drive (recuperáveis por mais 30 dias).

### Ativar (uma vez)
1. Abra a planilha → menu **🔄 Almoxarifado → 5) Ativar backup diário**.
2. Autorize as permissões que o Google pedir (gatilhos e Drive).
3. A mensagem mostra o link da pasta. A partir daí, todo dia por volta das 3h sai uma cópia.
   Se um backup falhar, o **Google manda e-mail** para o dono do script.

Também há **4) Fazer backup agora**, e o **2) Atualizar estoque** faz um backup sozinho antes
de mesclar (se o backup falhar, a mesclagem não roda).

> O backup **não** inclui as fotos (ficam na pasta de imagens do Drive; foto excluída fica na
> lixeira do Drive por 30 dias).

### Restaurar
**Erro pequeno e recente** (alguém apagou umas linhas há pouco): use o histórico do próprio
Google — **Arquivo → Histórico de versões → Ver histórico de versões**, escolha o momento e
**Restaurar esta versão**. É o caminho mais rápido.

**Estrago maior** (mesclagem errada, aba destruída): restaure a aba a partir de um backup.
*Não troque o arquivo inteiro* — a planilha original guarda o script, a implantação e a URL
que o app usa; um arquivo novo quebraria o app.
1. Na pasta **"Almoxarifado — Backups"**, abra o backup do dia certo.
2. Na planilha **original**, renomeie a aba estragada para `Estoque (danificada aaaa-mm-dd)`.
   Não apague: ela é a prova do que aconteceu e pode ter dado que o backup não tem.
3. No **backup**, clique com o botão direito na aba **Estoque → Copiar para → Planilha
   existente** → escolha a planilha original.
4. Na original, renomeie `Cópia de Estoque` para **`Estoque`** (nome exato).
5. Abra o app e toque em **Sincronizar**. O que alguém tiver conferido offline depois do
   horário do backup ainda está na fila do aparelho e sobe de novo.
6. Repita para **Consumo** ou **Autorizados**, se forem essas as abas afetadas.

### Testar a restauração (faça uma vez, e repita a cada ~6 meses)
Um backup que nunca foi restaurado é uma suposição. Faça o teste numa **cópia**, nunca na
planilha real:
1. **Arquivo → Fazer uma cópia** da planilha real → chame de `TESTE restauração`.
2. Na cópia, apague 5 linhas da aba Estoque.
3. Siga os passos de **Restaurar** acima, usando a cópia como "original".
4. Confira que as 5 linhas voltaram. Apague a cópia de teste.
5. Anote a data do teste em `.specs/project/STATE.md`.

---

## 6. Aviso de erros (monitoramento)

Quando algo quebra — no servidor ou no celular de alguém — o sistema:
1. grava uma linha na aba **`Erros`** da planilha (data, onde, o quê, quem, versão do app);
2. manda um **e-mail** para o dono do script, **no máximo 1 por hora para o mesmo tipo de
   erro**; o e-mail seguinte diz quantas vezes ele se repetiu.

Quem estava usando continua vendo só a mensagem simples na tela.

**Não** geram aviso: sessão expirada (rotina) e e-mail fora da lista de autorizados (fica
registrado, sem e-mail).

**Ao publicar esta versão:** o Google vai pedir uma permissão nova (**enviar e-mail como
você**). Para receber os avisos em outro endereço, crie a Propriedade do script
**`ALERTA_EMAIL`** (Apps Script → ⚙️ Configurações do projeto → Propriedades do script).

**Testar:** abra o app no computador, aperte **F12 → Console** e rode
`setTimeout(()=>{throw new Error('teste monitoramento')})`. Em alguns segundos aparece uma
linha na aba `Erros` e chega o e-mail.

## Quem só faz pedidos (perfil "Solicitante")

1. Publique primeiro a nova versão do Apps Script (Implantar → Gerenciar → lápis → Nova versão).
   **Com o backend antigo a pessoa cadastrada veria o app inteiro.**
2. Na aba `Usuários autorizados`, escreva `Perfil` no cabeçalho da coluna B.
3. Acrescente o e-mail Google da pessoa na coluna A e `Solicitante` na coluna B. Só o perfil
   **vazio** dá acesso ao almoxarifado: qualquer texto na coluna B vale como Solicitante.

O pedido dela aparece em **Separação** (com um número vermelho no botão). Ao concluir, os itens
marcados entram no Consumo em nome dela. Pedido recusado em **Cancelar pedido** aparece para ela como "Cancelado
pelo almoxarifado". A aba `Favoritos` é criada sozinha.
