# Brief D0 — Exploração do "Hoje" no Superdesign, comparando modelos

Roda em paralelo com a B2b. O objetivo é explorar o layout e o elemento-assinatura do Hoje antes
de os tokens finais existirem; as telas finais virão na D1.

Leia antes, nesta ordem:
1. `docs/orquestracao/contexto-comum.md`
2. `docs/brand/01-decisao-de-direcao.md` (manda: paleta base §5, tipografia §6, linha do horizonte
   do dia §7)
3. `docs/brand/01-plataforma-de-marca.md` e `02-voz-e-tom.md` (frase de marca, nomes, voz)
4. `docs/plan/01-product-brief.md` (ritual Hoje e o apêndice de dados de exemplo)
5. `docs/brand/assets/exploracao/mirante-hoje.png` (o esboço da B1: aproveitar a hierarquia,
   tirar a fotografia grande)

Skills: `superdesign:superdesign` (o CLI está autenticado no time "Personal"; rode o preflight),
`frontend-design:frontend-design`, e para a crítica `design:design-critique`.

## O que fazer

1. Criar o projeto "Mirante — direção visual" no Superdesign (caminho BRAND NEW PROJECT). Não
   escreva `.superdesign/design-system.md` (é da B2b); passe as restrições no prompt.
2. Rodar `list-models` e escolher **três modelos diferentes**. Gerar o mesmo draft do **Hoje**
   (desktop 1440 px, tema claro) em cada um, com o mesmo prompt: plano do dia com a **linha do
   horizonte do dia** como elemento-assinatura (faixa do acordar ao dormir, reuniões como blocos,
   tempo livre como céu aberto, marcador de agora, "livre: 3 h 20"), tarefas, resumo do mês com
   fatura e próximo vencimento, lendo/jogando como portas das salas, uma meta. Dados do apêndice.
3. Criticar os três lado a lado (hierarquia, legibilidade da linha do horizonte, fidelidade à
   decisão, "lugar, não painel"), escolher a melhor direção e fazer **uma iteração**
   (`--mode replace`) nela. Opcionalmente um **branch** com uma alternativa de layout da linha do
   horizonte (vertical × horizontal).
4. Exportar os PNG (e HTML) para `docs/design/exploracao/` e escrever
   `docs/design/exploracao/README.md` com: link do canvas, IDs do projeto e dos drafts, modelos
   usados, a crítica comparativa e a direção escolhida com o porquê.
5. Gravar `.superdesign/resume.json` como a skill manda, para a D1 continuar no mesmo projeto.

## Restrições

- Não gaste créditos de imagem/vídeo; capas como placeholders em CSS.
- Sem glassmorphism, sem cards KPI em grade, sem verde/vermelho para entrada/saída de dinheiro.
- Saídas permitidas: `docs/design/exploracao/`, `.superdesign/resume.json` e o que o CLI criar em
  `.superdesign/` (exceto `design-system.md`). Sem commits.

## Aceite observável

- Link do canvas e IDs no README da exploração.
- 3 drafts de modelos diferentes + 1 iteração exportados.
- Crítica comparativa com a escolha justificada.
