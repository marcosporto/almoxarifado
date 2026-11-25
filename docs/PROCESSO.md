# Processo de desenvolvimento

Como uma mudança sai da ideia e chega ao celular de quem confere o estoque. É o mesmo
processo para qualquer tamanho de mudança; o que varia é o tamanho do spec.

## 1. Fluxo de uma mudança

```
Specify → Design → Tasks → Implement        (em .specs/features/<nome>/)
              ↓
  branch própria → commits pequenos → npm run ci → pull request → CI verde → merge → publicar
```

1. **Specify** (`spec.md`): o problema, o que fica de fora e os requisitos com ID e critério
   de aceite no formato `WHEN … THEN o sistema SHALL …`. Sempre.
2. **Design** (`design.md`): só quando há decisão técnica com alternativas (onde guardar,
   qual serviço, como migrar). Registra a escolhida e por quê.
3. **Tasks** (`tasks.md`): tarefas pequenas, ordenadas, cada uma verificável sozinha.
   Dispensável quando a mudança cabe em 1–3 commits.
4. **Implement**: uma tarefa por vez. Cada requisito com teste automatizado tem o **ID no
   nome do teste** (ex.: `test('BKP-02: …')`), para ir do critério ao teste que o prova.
   Os que só dão para verificar à mão ficam no roteiro manual do spec.

Correção pequena e óbvia (texto, um defeito de uma linha) não precisa de spec: precisa de
branch, teste quando couber e mensagem de commit clara.

## 2. Branches e commits

- `main` é sempre publicável: o GitHub Pages serve a `main` para os usuários.
- Toda mudança nasce numa branch: `feat/…` (funcionalidade), `fix/…` (defeito),
  `docs/…`, `test/…`, `chore/…` (manutenção), `ci/…`.
- Mensagens no padrão `tipo(área): o que mudou`, em português, no imperativo do resultado:
  `fix(sync): evita saída de consumo duplicada`. O corpo explica o **porquê**.
- Áreas usadas: `app` (index.html), `api` (apps-script.gs), `sync`, `busca`, `sw`, `specs`,
  `leia-me`, `test`, `ci`, `git`, `release`.

## 3. Antes de abrir o pull request

```bash
npm run ci        # = npm run check (sintaxe + formatação) && npm test
```

O CI do GitHub (`.github/workflows/ci.yml`) roda exatamente isso, em Node 22 e 24, mais a
busca de segredos (gitleaks) no histórico inteiro.

## 4. Proteger a `main` (fazer uma vez, no GitHub)

Impede que algo quebrado chegue aos usuários, inclusive por engano seu.

1. No repositório: **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.
2. Nome: `main protegida`. **Enforcement status: Active**.
3. **Target branches → Add target → Include default branch**.
4. Marque:
   - **Restrict deletions**
   - **Block force pushes**
   - **Require a pull request before merging** (aprovações necessárias: **0** — você é o
     único desenvolvedor; o que importa é a mudança passar pelo PR e pelo CI)
   - **Require status checks to pass** → **Add checks** → adicione
     `Testes e verificações (Node 22)`, `Testes e verificações (Node 24)` e
     `Busca de segredos (gitleaks)` (eles só aparecem na lista depois de o CI rodar uma vez).
5. **Create**.

> Rulesets são gratuitos em repositório **público**. Em repositório privado no plano grátis,
> o GitHub não aplica a regra — nesse caso, a disciplina de sempre abrir PR é o que vale.

## 5. Publicar (release)

Checklist — o `npm test` já confere os itens marcados com ✔:

- [ ] ✔ `APP_VERSION` (`index.html`), `CACHE` (`sw.js`) e os `?v=` dos `js/` com o **mesmo número**
- [ ] Mudou o `apps-script.gs`? **Apps Script → Implantar → Gerenciar implantações → lápis →
      Nova versão**. Editar o código não basta.
- [ ] Mudou backend **e** frontend? Publique os dois no mesmo momento (o app no ar fala com
      o backend no ar).
- [ ] Mudança arriscada na planilha? **🔄 Almoxarifado → 4) Fazer backup agora** antes.
- [ ] Testado primeiro no **ambiente de teste** (`docs/AMBIENTE-TESTE.md`).
- [ ] Merge do PR na `main` → o Pages publica em ~1 min.
- [ ] Abrir o app no celular e conferir a versão (ao lado do botão Sincronizar).
- [ ] Registrar em `.specs/project/STATE.md` o que foi publicado e o que ficou pendente.
