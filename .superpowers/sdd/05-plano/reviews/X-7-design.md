# X-7 — crítica de tela (design e acessibilidade)

Revisor: Claude Opus 5.5 (crítico de tela) · 28/10/2026 · worktree `wp/X-7-llm-categoria`, diff `911cfb3..HEAD`
(sem merges do main). Somente leitura: worktree, índice e branch intocados (`git status` limpo ao fim).

**Veredito: não aprovado.** Achados: 1 alto, 3 médios e 5 baixos.

## Como foi visto

- E2e do WP em `frontend/` com `TOMORROW_PATH_E2E_PORT=8802`:
  `npx playwright test e2e/dinheiro.spec.ts -g "X-7|lancamentos: acessibilidade"` deu 8 passed (desktop e celular,
  Dia e Noite).
- Os e2e do WP não cobrem a tela com o modelo ligado: o teste de axe, alvos e captura de Lançamentos roda com
  `llm` desligado, então o botão nem aparece. Para ver a tela, rodei um spec de captura **fora da worktree**
  (scratchpad da sessão), com a mesma API simulada do `dinheiro.spec.ts`, contra o servidor da worktree em
  127.0.0.1:8802 (`tests.e2e_server`, pasta `tmp/e2e-x7-design-review`, apagada ao fim). Cenários: fila e
  folha de edição; antes de pedir, com sugestão, depois de "Usar", sem sugestão, modelo fora (503) e
  resposta lenta. Cada um a 1440 e a 390 px (toque), em Dia e Noite: 20 casos, 20 passed.
- Em todos os estados o axe deu zero violações, não houve rolagem horizontal e, a 390 px, todos os alvos
  têm 44 px ou mais. Contraste medido: nota (`.money-note`) 6,1:1 no Dia e 7,8:1 na Noite; botão ghost
  6,3:1 e 7,4:1. Ordem de Tab: Categoria → Sugerir categoria → Usar X → Marcar como revisado → Pular por
  agora. Depois de "Usar", o foco fica no próprio botão.
- Fontes conferidas: brief `specs/X-7.md`, Task 11 e Review Focus do plano de orquestração, linha X-7 do
  `05` §3, `R09` §2.1, §5.1 e §5.2 (G1, G3, G5), relatório `reports/X-7.md`, `MASTER.md` (invariante 5,
  `.button`, `.notice`, `.error-state`, `dialog.sheet-dialog`, §"erro diz o que houve…"),
  `docs/brand/02-voz-e-tom.md` §6. Não há draft de Lançamentos em `docs/design/drafts/`. A fila
  segue a `decisão 11` já implementada.

## Alto

### A1. Ajustes não diz "desligado" (requisito da Task 11 e G1)
- **Tela:** Ajustes, seção de integrações.
- **Cenário:** instalação nova, sem `TOMORROW_PATH_LOCAL_LLM_URL`. O dono não acha a função em lugar
  nenhum: o botão some de Lançamentos e Ajustes não fala do modelo local. A Task 11 pede "Ajustes diz
  'desligado' até o dono apontar um endereço local", e o G1 do `R09` §5.2 pede "texto claro sobre destino
  e retenção". O relatório do autor admite a falta (§7). Não há teste para isso.
- **Correção:** uma linha de Ajustes no padrão `.setting` + `.facts`: "Sugestão de categoria pelo modelo
  local · Desligada. Para ligar, aponte o endereço local em `TOMORROW_PATH_LOCAL_LLM_URL`." Ligado, a
  linha mostra o endereço (só loopback) e o modelo, e diz "Nada sai deste PC". Use
  `/api/money/category-suggestions/status`, que já existe. Acrescente um caso ao `ajustes.spec.ts` que abre
  a seção e confere o texto, como pede a Review Focus 1 para seções novas. O autor diz que o arquivo está
  fora do "pode tocar": o orquestrador precisa autorizar o arquivo de Ajustes, ou registrar que o requisito
  sai do WP.

## Médio

### M1. A falha aparece como nota cinza, sem ícone, sem alerta e sem próximo passo
- **Tela:** Lançamentos, na fila e na folha de edição (`parts.tsx`, `SuggestCategory`).
- **Cenário:** o Ollama está parado e a API responde 503. A tela mostra "O modelo local não respondeu." em
  `.money-note`, que é texto pequeno e na cor `--fg-muted`, dentro de um `role="status"`. Isso fere três
  regras. A invariante 5 do MASTER diz que status nunca é só cor, mas aqui nem cor tem. O `.error-state`
  pede `role="alert"` e uma frase que diga o que houve e o que fazer. A §"erro diz o que houve, o que foi
  salvo e o que tentar" fica sem o "o que tentar". A frase reserva "Tente de novo" só aparece em erro que
  não é `ApiError`. Para quem lê a tela, o erro fica igual a uma dica.
- **Correção:** no erro, use o mesmo aviso que a tela já usa na revisão:
  `<p className="notice notice--attention" role="alert"><Icon name="i-atencao" />…</p>`. Texto: "O modelo
  local não respondeu. Nada foi salvo. Confira se o Ollama está aberto e tente de novo." Os casos "sem
  sugestão" e "sugestão pronta" continuam em `role="status"`. Teste de regressão: e2e com 503 que espera
  `getByRole("alert")` com o texto.

### M2. A 1440 px, a sugestão mexe na linha e empurra "Marcar como revisado"
- **Tela:** Lançamentos, fila "Para revisar", desktop, nos dois temas.
- **Cenário:** `.suggest` não tem CSS e vira um item de bloco dentro de `.review__form`, que é um flex com
  `align-items: end`. Antes de pedir, os itens ficam em linha: select, "Sugerir categoria", primário,
  "Pular". Com a sugestão, o bloco ganha 340 px de largura e três linhas, e algumas coisas mudam:
  - o select encolhe de 352 para 311 px;
  - "Marcar como revisado" pula cerca de 130 px para a direita;
  - "Sugerir categoria" sobe acima da linha do campo;
  - a nota encosta no botão "Usar" sem nenhum espaço entre eles.

  Na falha, a nota ocupa um terço da largura entre o select e o primário. "Sugerir categoria" (ghost) fica
  com o mesmo peso de "Pular por agora" (ghost), lado a lado no mesmo grupo de ações. Com isso, a ação
  auxiliar do campo parece uma ação da fila. A 390 px e na folha, o empilhamento funciona. Mesmo assim, o
  ghost parece recuado em relação à nota, por causa do padding.
- **Correção:** ponha a sugestão como linha própria logo abaixo do campo Categoria. Nela, use
  `flex-basis: 100%` com `display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2)`, e a
  nota e "Usar X" ficam na mesma linha. Assim, as ações da fila não se movem quando a sugestão aparece.
  Uma alternativa é reservar a altura com `min-height` na nota. Confira a 1024 e a 1440 px nos dois temas,
  e trate o estado "Pedindo sugestão…", em que o botão cresce de 168 para 188 px.

### M3. O botão aparece no celular, e o `R09` §5.1 diz "IA disparada pelo celular: nunca"
- **Tela:** Lançamentos a 390 px com toque (fila e folha).
- **Cenário:** com o modelo ligado, "Sugerir categoria" aparece e funciona no projeto `celular`. Hoje a
  390 px é só a janela estreita do PC. Quando a 1.11 (PWA pelo Tailscale) entrar, o toque no telefone vai
  disparar o modelo no PC, e isso está na linha "Nunca" da fonte citada pela linha X-7. Se a 1.11 barrar a
  rota com 403 `not_on_mobile`, o dono vê um botão que só dá erro.
- **Correção:** decida agora e registre. O mais simples é o
  `GET /api/money/category-suggestions/status` responder `enabled: false` quando o pedido vem do Host do
  celular. A rota de sugestão também fica fora da lista do celular. Esse caso precisa de um teste quando a
  1.11 estiver no `main`. Se a decisão for deixar, anote em `06` como exceção ao `R09` §5.1.

## Baixo

1. **"Usar X" continua igual depois de usado** (fila e folha). Depois do toque, o select já mostra
   Restaurantes, e nada avisa que a escolha foi aplicada. A troca do campo também não é anunciada.
   *Correção:* depois do toque, troque a nota por "Restaurantes no campo. Nada foi salvo até você marcar
   como revisado." (`role="status"`) e esconda ou desabilite "Usar".
2. **Dois-pontos com revelação** em "Sugestão do modelo local: Restaurantes. Nada foi salvo.". É um dos
   sinais da tabela 6.1 de `02-voz-e-tom.md`. *Correção:* "O modelo local sugere Restaurantes. Nada foi
   salvo." No e2e e no botão, mantenha "Usar Restaurantes".
3. **Botão para lançamento que uma regra já pega.** Esses lançamentos recebem 422 "Este lançamento não
   precisa de sugestão.", que soa como bronca e não diz o motivo. O front não sabe quando uma regra se
   aplica. *Correção:* a frase vira "Uma regra já cobre este lançamento. Aplique as regras ou escolha a
   categoria." Melhor ainda: o status da fila esconde o botão nesses casos.
4. **No celular, os botões da sugestão não ocupam a largura cheia.** As ações da revisão usam
   `flex: 1 1 100%` até 719 px, e "Sugerir categoria" e "Usar X" ficam estreitos e alinhados à esquerda.
   *Correção:* use a mesma regra de largura no bloco da sugestão até 719 px. Também funciona deixar
   claro que é uma ação do campo e alinhar com ele (ver M2).
5. **Falta e2e de tela com o modelo ligado.** O laço de acessibilidade do `dinheiro.spec.ts` roda com
   `llm` desligado. *Correção:* rode axe, alvos de 44 px e a captura via `testInfo.outputPath` também com
   `llm: true`, nos estados com sugestão e com erro, para pegar regressões de M1 e M2.

## O que está bom

- O fluxo respeita o G3: a sugestão só preenche o campo, e o PATCH sai só em "Marcar como revisado". O e2e
  prova isso e a frase "Nada foi salvo." deixa claro na tela.
- Desligado, não sobra nada na tela (`return null`): sem botão morto nem texto de "indisponível" na fila.
- A região `role="status"` já existe antes da mensagem, então o anúncio funciona. Durante o pedido,
  `aria-disabled` evita clique duplo sem tirar o botão da ordem de Tab.
- Os rótulos começam com verbo e dizem o objeto ("Sugerir categoria", "Usar Restaurantes"). Contraste,
  alvos a 390 px e axe passam em todos os estados, nos dois temas.
