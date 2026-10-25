# Brief D1 — Telas finais em HTML (três workers em paralelo)

Três workers usam este brief ao mesmo tempo, cada um com um grupo de telas (D1a, D1b, D1c). O
spec do seu Dispatch diz qual é o seu grupo.

**Sem Superdesign para gerar.** Os créditos do Superdesign acabaram. Você escreve as telas
diretamente em HTML e CSS (é o caminho "design with your model" da própria skill). O coordenador
publica todas as telas numa galeria privada como Artifact do claude.ai, por isso cada HTML precisa
seguir o contrato da seção "Formato".

Leia antes, nesta ordem:
1. `docs/orquestracao/contexto-comum.md` (nome do produto: **TomorrowPath**)
2. `docs/brand/01-decisao-de-direcao.md` (atualização no topo, §2, §5, §6, §7),
   `01-plataforma-de-marca.md`, `02-voz-e-tom.md`, `03-identidade-visual.md` (alguns ainda podem
   dizer "Mirante": leia como TomorrowPath; dois workers estão atualizando esses arquivos agora)
3. `design-system/tomorrow-path/MASTER.md`, `tokens.css`, `fonts.css`, `ui-kit.css`, e abra
   `ui-kit.html` (servido por `python -m http.server` na raiz do repositório) para ver os
   componentes e os seis elementos-assinatura já desenhados. **Reaproveite as classes e o
   desenho do ui-kit**; não reinvente componente.
4. `docs/plan/01-product-brief.md` (rituais e apêndice de dados de exemplo) e, se existir,
   `docs/plan/03-arquitetura.md` (nomes de campos e cálculos)
5. Só a D1a: `docs/design/exploracao/README.md` e os drafts de lá (direção escolhida para o Hoje)

Skills: `frontend-design:frontend-design` (ou o plugin equivalente no Codex),
`design:design-critique` e `design:accessibility-review` para criticar o próprio trabalho.

## Celular é obrigatório

Requisito do dono: **toda tela tem versão de celular** (390 × 844), com alvos de toque de 44 px,
navegação inferior e o que faz sentido fazer na rua. Veja o princípio 8 e "MVP — transversal:
celular" (F-02 a F-05) no brief de produto. Nomeie com o sufixo `-celular` (`hoje-celular.html`).

## Grupos

| Grupo | Telas (desktop 1440 × 900 salvo indicação; tema claro "Dia" e escuro "Noite" quando indicado) |
|---|---|
| **D1a** | Hoje (plano), Dia e Noite, partindo da direção da D0 (`docs/design/exploracao/hoje-fable-v2.html`); Encerramento do dia; versões de celular: Hoje (consulta, marcar hábito, capturar tarefa), Encerramento, e a tela de captura rápida com a fila offline ("guardado no celular, envia quando o PC responder") |
| **D1b** | Fechamento do mês, Dia e Noite (importado → revisado → fechado; parcelas antigas separadas das compras novas; sugestões de categoria; limites; compra em dólar com IOF; concluir); Importação de arquivo com pré-visualização (OFX/CSV/PDF da fatura, com um erro de leitura); Semana (revisão guiada em 3 fases, com a versão curta) |
| **D1c** | Metas: uma meta aberta com o caminho, marcos, linha de ritmo com folga e custo em horas e reais ("Ver se cabe"), Dia e Noite; lista de metas por área, com pausadas e encerradas; Ano (almanaque); Salas (as duas portas em arco, uma aberta e outra fechada, e as listas nativas de filmes/séries/cursos) |

## Formato (contrato para a galeria)

- Um arquivo por tela em `docs/design/drafts/`, nome em minúsculas com prefixo do ritual:
  `hoje.html`, `hoje-celular.html`, `mes-fechamento.html`, `metas-detalhe.html` etc.
- Cada arquivo começa com `<!doctype html>`, `<meta charset="utf-8">`,
  `<meta name="viewport" ...>` e um `<title>` curto ("Hoje — TomorrowPath").
- CSS: ligue `../../../design-system/tomorrow-path/fonts.css`, `tokens.css` e `ui-kit.css` por
  caminho relativo, e escreva o CSS próprio da tela num `<style>` no mesmo arquivo. Nada de CDN,
  fonte remota, script externo ou imagem remota. Logo por
  `<img src="../../../assets/brand/tomorrowpath-simbolo.svg">` (o arquivo está sendo refeito
  agora; se não existir quando você for capturar, pergunte ao coordenador pelo `ask`).
- Tema: o mesmo mecanismo do ui-kit (`?theme=dark` → `data-theme="dark"` no `<html>`); a tela
  precisa funcionar nos dois temas mesmo quando só um é pedido.
- Capas de livros e jogos: placeholders desenhados em CSS (sem imagens externas).
- Ilustrações de estado vazio, se precisar: `../../../assets/brand/ilustracoes/` (podem estar
  sendo geradas; use se existirem).
- Sem JavaScript, exceto o mínimo para o tema e uma interação essencial da tela.

## Como trabalhar

1. Escreva a tela com dados do apêndice do brief, a voz da B2a e o elemento-assinatura do ritual.
2. Capture com o Playwright (MCP ou script local) cada tela e tema em PNG ao lado do HTML
   (`hoje.png`, `hoje-noite.png` etc.), servindo o repositório por `python -m http.server`
   numa porta livre (pare o servidor que você abrir).
3. Critique o próprio resultado com as skills de crítica e acessibilidade, corrija e capture de
   novo. **Pelo menos uma iteração por tela**, registrada.
4. Escreva `docs/design/drafts/critica-<seu grupo em minúsculas>.md`: para cada tela, objetivo, o
   que funciona, o que ainda falha (usabilidade, hierarquia, consistência, acessibilidade), o que
   mudou na iteração, contrastes medidos dos pares novos.

## Restrições

- Sem glassmorphism, sem cards KPI em grade, sem verde/vermelho para entrada/saída de dinheiro;
  status sempre com texto e ícone; alvos ≥ 32 px (44 px no celular); foco visível.
- Saídas permitidas: só os seus arquivos em `docs/design/drafts/`. Sem commits.

## Aceite observável

- Todas as telas do seu grupo em HTML + PNG (com os temas pedidos) em `docs/design/drafts/`.
- Cada HTML abre servido por HTTP sem erro no console e sem requisição externa.
- `critica-<grupo>.md` com uma iteração registrada por tela.
