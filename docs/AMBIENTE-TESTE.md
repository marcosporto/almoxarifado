# Ambiente de teste

Uma segunda planilha, com **dados fictícios** e sua própria implantação do Apps Script, para
testar mudanças no backend **antes** de colocá-las na planilha real. O mesmo app (o mesmo
link do GitHub Pages) aponta para um ou para o outro pelo ⚙️.

Quando o app está ligado ao teste, o cabeçalho fica **vermelho**, aparece o selo **TESTE** e
a aba do navegador mostra `[TESTE]`.

## Criar (uma vez, ~15 minutos)

1. **Copiar a planilha.** Abra a planilha real → **Arquivo → Fazer uma cópia**.
   - Nome: **`Almoxarifado TESTE`** (o nome precisa conter `TESTE`, em maiúsculas).
   - A cópia leva junto o script vinculado.
2. **Marcar como teste.** Na **cópia**: **Extensões → Apps Script → ⚙️ Configurações do
   projeto → Propriedades do script**:
   - Adicione **`AMBIENTE`** = **`teste`**.
   - Se a cópia trouxe as Propriedades da produção, **apague `IMG_FOLDER_ID` e
     `BACKUP_FOLDER_ID`** — assim as fotos e backups de teste vão para pastas novas, separadas.
     As chaves de IA (`GEMINI_API_KEY` etc.) podem ficar, se você quiser testar a IA.
   - A lista completa das Propriedades está em `docs/CONFIG.md`.
3. **Trocar os dados reais por fictícios.** Volte à planilha **cópia** e recarregue a página.
   Menu **🔄 Almoxarifado → Ambiente de teste: gerar dados fictícios** → **Sim**.
   - Isso só funciona com o nome contendo `TESTE` **e** `AMBIENTE = teste` — na planilha real
     ele recusa e não mexe em nada.
   - As abas Estoque e Consumo passam a ter 12 itens inventados, marcados "(FICTÍCIO)". A aba
     **Autorizados fica como está** (com o seu e-mail, para você conseguir entrar).
4. **Implantar.** No Apps Script da **cópia**: **Implantar → Nova implantação → App da Web**
   (Executar como: Eu · Quem tem acesso: Qualquer pessoa). Copie a URL `/exec` — ela é
   **diferente** da de produção.
5. **Não ative o backup diário** na planilha de teste (dado fictício não precisa de backup).

## Usar

1. No app, toque em **⚙️ → Configuração avançada**, cole a URL `/exec` **do teste** e salve.
   O cabeçalho fica vermelho com o selo **TESTE**.
2. Teste à vontade: conferir, fotografar, registrar saídas, apagar.
3. Para voltar à produção: **⚙️ → Configuração avançada**, cole a URL de produção (está em
   `index.html`, `DEFAULT_SCRIPT_URL`) e salve. O selo some.

> O app guarda uma cópia local dos dados e uma fila de alterações. Antes de trocar de
> ambiente, **sincronize** (contador de pendentes em 0). Senão, uma alteração feita no teste
> pode subir para a produção, ou o contrário.

## Testar uma mudança no backend

1. Cole o `apps-script.gs` novo **no Apps Script da cópia de teste** e publique uma nova
   versão da implantação **de teste**.
2. Rode o roteiro manual do spec da funcionalidade, com o app apontando para o teste.
3. Deu certo? Só então cole o mesmo arquivo na **produção** e publique lá (ver o checklist em
   `docs/PROCESSO.md`).

## Recomeçar do zero

Rode de novo **🔄 Almoxarifado → Ambiente de teste: gerar dados fictícios**.
