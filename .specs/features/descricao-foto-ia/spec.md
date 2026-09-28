# Descrição da foto guardada no cadastro — Especificação

> **Em uma frase:** quando um item ganha foto, a IA descreve essa foto e as palavras ficam
> guardadas — para que, na busca por foto, os dois lados falem o mesmo idioma.
>
> **Ideia do usuário**, em 2026-09-27. Nasceu da observação de que a descrição feita no
> cadastro e a feita na busca tendem a ser semelhantes, por serem a mesma IA olhando o mesmo
> objeto. Registrada antes como "melhoria futura"; virou necessidade depois da medição de
> 2026-09-28 descrita abaixo.

## Problem Statement

A busca por foto (`features/busca-por-foto/`) depende de as palavras que a IA escolhe
coincidirem com as palavras que estão no cadastro. São dois vocabulários diferentes: a IA
fala como uma pessoa descreveria o objeto; o SIPAC fala em descrições oficiais e crípticas.
Hoje a ponte entre os dois é a coluna `Palavras-chave`, que foi gerada **a partir da
descrição** e por isso não pode conter nada que só a foto mostra — cor, formato, cabo,
material.

Pior: **a IA não é determinística.** A mesma foto, no mesmo modelo e com o mesmo prompt,
descrita com dois dias de diferença:

| Quando | O que a IA disse | Termos casados | Nota | Posição |
|---|---|---|---|---|
| 2026-09-26 | "rodo limpador de vidros com cabo" | 3/6 | 76 | **1º** |
| 2026-09-28 | "esfregão para limpeza de vidros azul" | 2/5 | 44 | **3º de 3** (empatado) |

A palavra `rodo`, que casa exatamente com a descrição `RODO DE BORRACHA - RODO PARA VIDRO`,
virou `esfregão`, que não casa com nada — e o item caiu para último, empatado com o
limpa-vidro e a vassoura. **A feature funciona ou não conforme a palavra que a IA escolhe no
dia.** É instabilidade, não imprecisão.

## Goals

- [ ] Item com foto passa a ter, no cadastro, as palavras com que a **própria IA** o descreve.
- [ ] A busca por foto usa essas palavras, além das que já usa.
- [ ] O caso medido acima volta a achar em **1º lugar** mesmo com a IA trocando `rodo` por
      `esfregão` (medido: 4/5 termos, 68 pontos, 1º).
- [ ] Os **25 itens já fotografados** são cobertos sem refotografar nada.
- [ ] Nada do que já funciona muda: busca digitada, upload de foto, sincronização e o
      tratamento de foto opcional seguem idênticos.

## Out of Scope

| Fora do escopo | Por quê |
|---|---|
| **Mudar a busca digitada** | Ver "Pressupostos": as palavras da foto valem só na busca por foto, nesta primeira versão. A busca digitada funciona bem e a pessoa conhece o comportamento dela; mexer nisso é outra decisão, que pode ser tomada depois com dados. |
| **Descrever a foto no momento do upload** | Ver "Pressupostos": evita mexer no caminho de upload, que funciona, e evita segurar o lock do `doPost` por 2–4 s a cada foto. A descrição acontece em lote, fora do caminho crítico. |
| **Semelhança visual (embeddings)** | Continua sendo outra abordagem, com outro custo e outra infraestrutura. Esta feature ataca o mesmo problema por texto, que é o caminho já montado. |
| **Reescrever a coluna `Palavras-chave`** | Aquela coluna é editada à mão e regerada em lote por um menu. Misturar uma terceira fonte ali tornaria impossível saber o que consertar. |

---

## Pressupostos e decisões em aberto

| Decisão | Escolha proposta | Por quê | Confirmado? |
|---|---|---|---|
| Onde guardar | **Coluna nova `Palavras-chave da Foto`** | Separada da `Palavras-chave`, que é sua e editada à mão. Assim dá para regerar uma sem destruir a outra, e para saber de onde veio cada palavra quando algo der errado. | ⚠️ **decidir** |
| Quando descrever | **Em lote, por menu na planilha** (+ gatilho horário opcional) | O upload de foto não muda, e nada segura o lock do `doPost`. Também é o mesmo mecanismo que cobre os 25 itens já fotografados — uma solução para dois problemas. | ⚠️ **decidir** |
| Vale na busca digitada? | **Não, nesta versão** | Guardar "azul" faria digitar "azul" trazer o rodo. Não está errado, mas polui uma busca que hoje só devolve o que a pessoa pediu. Fácil de ligar depois, difícil de desfazer na cabeça de quem usa. | ⚠️ **decidir** |
| Item com várias fotos | **Descreve todas e junta as palavras, sem repetir** | Mais vocabulário, mais chance de coincidir. Uma foto da embalagem e outra do item solto se complementam. | assumido |
| Peso na pontuação | **O mesmo das palavras-chave (12), no início** | Dá para argumentar que vale mais, por vir da mesma modalidade. Mas afinar peso sem dado é chute; começa igual e se mede depois. | assumido |
| Cota da IA | **O lote respeita o limite e retoma** | Em 2026-09-28 uma sequência de buscas estourou a cota (HTTP 429) e ela voltou em ~3 min. Um lote de 25 chamadas seguidas bate nisso. O lote precisa pausar entre chamadas, parar limpo no 429 e continuar de onde parou quando for re-rodado. | assumido |

**Perguntas abertas:** três, marcadas ⚠️. As três mudam o trabalho e precisam da sua resposta
antes do `tasks.md`.

---

## User Stories

### P1: Descrever em lote as fotos já cadastradas ⭐ MVP

**User Story**: Como responsável, quero um menu que percorra os itens que já têm foto e grave
como a IA os descreve, para a busca por foto parar de depender da palavra que a IA escolher no
dia.

**Why P1**: É a história que entrega o valor e, de quebra, resolve os 25 itens existentes. Sem
ela não há nada guardado para casar.

**Acceptance Criteria**:

1. WHEN o usuário aciona **🔄 Almoxarifado → Descrever fotos (IA)** THEN o sistema SHALL
   processar apenas os itens que **têm foto** e **não têm** descrição guardada.
2. WHEN um item já tem descrição guardada THEN o sistema SHALL **pular** (re-rodar é seguro).
3. WHEN um item tem várias fotos THEN o sistema SHALL descrever todas e gravar a **união** das
   palavras, sem repetição.
4. WHEN a IA falha em um item THEN o sistema SHALL **deixar aquele item em branco e seguir**,
   sem corromper a planilha e sem interromper o lote.
5. WHEN a API devolve **HTTP 429** (cota) THEN o sistema SHALL **parar com segurança**,
   informar quantos faltaram, e o próximo acionamento SHALL continuar de onde parou.
6. WHEN o lote se aproxima do limite de 6 minutos do Apps Script THEN o sistema SHALL parar
   sem gravar nada pela metade.
7. WHEN o processo termina THEN o sistema SHALL mostrar um resumo (descritos, pulados, falhas,
   e se parou por cota ou por tempo).

**Independent Test**: rodar o menu, ver a coluna preenchida nos itens com foto, rodar de novo e
ver "0 descritos".

---

### P1: A busca por foto usa as palavras guardadas ⭐ MVP

**User Story**: Como almoxarife, quero que a busca por foto considere também como a IA
descreveu aquele item no cadastro, para achar o item mesmo quando ela trocar de palavra.

**Why P1**: É o ponto da feature. Sem isto, a coluna é enfeite.

**Acceptance Criteria**:

1. WHEN o app carrega os itens THEN o sistema SHALL receber a coluna nova junto dos demais campos.
2. WHEN a pontuação do modo foto roda THEN ela SHALL considerar as palavras guardadas, com o
   mesmo peso das palavras-chave.
3. WHEN a busca **digitada** roda THEN ela SHALL **ignorar** a coluna nova (ver Pressupostos).
4. WHEN um item não tem descrição guardada THEN a busca SHALL funcionar como hoje, sem erro.

**Independent Test** (é o caso medido): com `esfregão vidro limpeza azul cabo` e a descrição de
26/09 guardada no item 14591011, ele SHALL casar 4 dos 5 termos, somar 68 pontos e ficar em
**1º**, à frente do limpa-vidro e da vassoura, empatados em 44.

---

### P2: Manter a descrição em dia sozinha

**User Story**: Como responsável, quero que fotos novas sejam descritas sem eu precisar lembrar
de rodar o menu.

**Why P2**: O menu já entrega o valor. Isto é conveniência, e acrescenta uma peça que roda
sozinha — merece entrar depois que o resto estiver confiável.

**Acceptance Criteria**:

1. WHEN existe um gatilho horário configurado THEN ele SHALL fazer o mesmo que o menu, em
   silêncio, respeitando as mesmas paradas por cota e por tempo.
2. WHEN não há item pendente THEN o gatilho SHALL terminar sem chamar a IA nem escrever nada.

---

### P2: Limpar a descrição quando a foto sai

**User Story**: Como responsável, quero que a descrição não fique falando de uma foto que não
existe mais.

**Why P2**: Sujeira silenciosa: palavras de uma foto apagada continuariam atraindo buscas.

**Acceptance Criteria**:

1. WHEN a última foto de um item é removida THEN o sistema SHALL limpar a descrição guardada
   daquele item.
2. WHEN o item ainda tem outras fotos THEN a descrição SHALL ser marcada para ser refeita no
   próximo lote (limpa, e o menu a regenera).

---

## Edge Cases

- WHEN a foto mostra a **embalagem** e a busca fotografa o **item solto** (ou o contrário)
  THEN as palavras divergem e o ganho não acontece — a coluna é editável à mão para corrigir.
- WHEN a foto tem **vários itens** THEN as palavras guardadas descrevem o conjunto e podem
  atrair buscas erradas; a coluna é editável.
- WHEN o `TRATAR_FOTO` está ligado THEN a foto guardada é a **sintetizada pela IA**, não a
  original — descrever uma imagem gerada pode afastar as palavras do objeto real. Registrar a
  ressalva no `LEIA-ME.md`.
- WHEN o item tem foto mas a descrição da IA volta **vazia** THEN o sistema SHALL contar como
  falha (não como "descrito"), para o próximo lote tentar de novo.
- WHEN a foto no Drive não abre (permissão, arquivo removido) THEN o sistema SHALL contar como
  falha e seguir.

---

## Técnico

### Fluxo (proposto)

```
menu / gatilho
     │
     ├─ acha itens com Imagens e sem "Palavras-chave da Foto"
     │
     ├─ para cada item:  Drive → base64 → descreverFotoIA_()  → palavras
     │                                        (já existe)
     └─ grava a união das palavras na coluna nova
                        │
                        ▼
          app carrega os itens junto com a coluna nova
                        │
                        ▼
            photoScore_ passa a somar essas palavras
```

### O que já existe pronto
- `descreverFotoIA_()` — a chamada à IA de visão, com tratamento de falha. **Nada a escrever.**
- `gerarPalavrasChave_()` — o molde exato de um lote: pega só os pendentes, processa, respeita
  o limite de tempo, devolve resumo. Copiar a estrutura.
- `getSheet_` / `buildColMap_` / `aliases_` — a coluna nova entra como as outras, por nome.
- `photoScore_` — só precisa somar mais um campo.

### O que muda

| Arquivo | Mudança |
|---|---|
| Planilha | Coluna nova `Palavras-chave da Foto` |
| `apps-script.gs` | Alias da coluna; `descreverFotosLote_()`; item de menu; (P2) gatilho; (P2) limpeza no `deleteImage_` |
| `js/search.js` | `photoScore_` soma o campo novo; `searchScore_` **não** |
| `tests/search.test.js` | O caso medido de 28/09 como teste de regressão |
| `index.html` | Recebe e repassa o campo novo; `APP_VERSION` |
| `sw.js` | `CACHE` junto |
| `.specs/codebase/DATA-DICTIONARY.md` | Documentar a coluna nova |

### Custo
~US$ 0,00007 por foto descrita. Os 25 itens de hoje: **menos de um centavo de dólar**. O
almoxarifado inteiro fotografado (432 itens): cerca de **US$ 0,03**. O gasto é de uma vez por
foto, não por busca.

---

## Requirement Traceability

| ID | Requisito | Story | Fase | Situação |
|---|---|---|---|---|
| DFOTO-01 | Coluna `Palavras-chave da Foto` garantida na planilha | P1 lote | Specify | Pending |
| DFOTO-02 | Menu processa só itens com foto e sem descrição | P1 lote | Specify | Pending |
| DFOTO-03 | Re-rodar é seguro (não sobrescreve) | P1 lote | Specify | Pending |
| DFOTO-04 | Várias fotos → união das palavras, sem repetir | P1 lote | Specify | Pending |
| DFOTO-05 | Falha de um item não interrompe o lote nem corrompe a planilha | P1 lote | Specify | Pending |
| DFOTO-06 | HTTP 429 para o lote com segurança e ele continua depois | P1 lote | Specify | Pending |
| DFOTO-07 | Para antes do limite de 6 min, sem gravar pela metade | P1 lote | Specify | Pending |
| DFOTO-08 | Resumo ao final (descritos, pulados, falhas, motivo da parada) | P1 lote | Specify | Pending |
| DFOTO-09 | App recebe a coluna nova | P1 busca | Specify | Pending |
| DFOTO-10 | `photoScore_` soma as palavras guardadas | P1 busca | Specify | Pending |
| DFOTO-11 | `searchScore_` **ignora** a coluna nova | P1 busca | Specify | Pending |
| DFOTO-12 | Item sem descrição guardada continua funcionando | P1 busca | Specify | Pending |
| DFOTO-13 | Gatilho horário faz o mesmo que o menu | P2 automático | - | Pending |
| DFOTO-14 | Remover a última foto limpa a descrição | P2 limpeza | - | Pending |
| DFOTO-15 | `APP_VERSION` e `CACHE` sobem juntos | P1 | Specify | Pending |

**Formato:** `DFOTO-NN` · **Cobertura:** 15 no total, 0 mapeados a tarefas ainda ⚠️

---

## Success Criteria

- [ ] **O caso medido volta ao 1º lugar:** termos `esfregão vidro limpeza azul cabo` contra o
      item 14591011 com a descrição de 26/09 guardada → 4/5 termos, 68 pontos, 1º.
- [ ] Os 25 itens com foto ficam descritos numa rodada do menu, por menos de um centavo.
- [ ] Re-rodar o menu não refaz nada ("0 descritos").
- [ ] Uma sequência que estoure a cota para o lote com aviso claro, e o próximo acionamento
      continua — sem itens duplicados nem pela metade.
- [ ] Busca digitada, upload de foto e sincronização com comportamento **idêntico** ao de antes.
