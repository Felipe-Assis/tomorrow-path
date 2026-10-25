<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/aplicacoes/readme-banner-noite.png">
  <img alt="TomorrowPath. Trace your path." src="assets/brand/aplicacoes/readme-banner-dia.png">
</picture>

# TomorrowPath

App pessoal de planejamento de vida: junta dinheiro, tempo, metas e as salas (Reading Room e
Gaming Room) num caminho só, e mostra se o plano cabe no dia, no mês e no ano.

**Estado: planejamento.** Ainda não há código de produto. Este repositório guarda a pesquisa, as
decisões, a identidade visual e mockups estáticos com dados de exemplo.

## O que é

- **Rituais, não módulos:** Hoje (plano e encerramento), Semana, Mês (fechamento da fatura) e Ano
  (almanaque).
- **Dinheiro:** importa extrato (OFX/CSV) e fatura do cartão (PDF), entende parcela, estorno, IOF
  e pagamento de fatura como transferência; regras de categoria que aprendem.
- **Tempo:** lê o Google Calendar, calcula quanto do dia sobra de verdade, tarefas mínimas,
  hábitos sem streak que zera.
- **Metas:** cada meta mostra quanto custa em horas e em reais, e se cabe.
- **Salas:** o Reading Room e o Gaming Room continuam apps independentes; o TomorrowPath lê um
  resumo de cada um.
- **Celular:** PWA pela tailnet (Tailscale Serve), desde o MVP.
- **Céu vivo:** o céu do Hoje segue a hora (sol calculado no PC) e, se quiser, o clima (Open-Meteo).
- **Local-first:** SQLite no PC, segredos no cofre do Windows, nada de nuvem obrigatória.

## Por onde ler

1. [Brief de produto](docs/plan/01-product-brief.md)
2. [Decisões pendentes](docs/plan/06-decisoes-pendentes.md)
3. [Síntese da pesquisa](docs/research/05-sintese.md)
4. [Decisão de direção de marca](docs/brand/01-decisao-de-direcao.md)
5. [Plano de implementação](docs/plan/05-plano-de-implementacao.md)
6. [Índice completo da documentação](docs/README.md)

Galeria das telas (interativas), identidade, ícones e ilustrações (privada, no claude.ai):
<https://claude.ai/artifact/NS8XKQSp5YYufKZAQN8NG1>

Para ver os mockups localmente: `python -m http.server 8000 --bind 127.0.0.1` na raiz e abrir
`http://127.0.0.1:8000/docs/design/drafts/hoje.html` (acrescente `?theme=dark` para o tema Noite)
ou `http://127.0.0.1:8000/design-system/tomorrow-path/ui-kit.html`. A barra lateral recolhe com a
tecla `[`.

## Família

| App | Repositório | Porta |
|---|---|---|
| TomorrowPath | `tomorrow-path` | 8792 (planejada) |
| Reading Room | `stacks/librarian/webapp` (privado) | 8788 |
| Gaming Room | `gaming-room` | 8790 |
