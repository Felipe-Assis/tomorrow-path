<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/aplicacoes/readme-banner-noite.png">
  <img alt="TomorrowPath. Trace your path." src="assets/brand/aplicacoes/readme-banner-dia.png">
</picture>

# TomorrowPath

App pessoal de planejamento de vida: junta dinheiro, tempo, metas e as salas (Reading Room e
Gaming Room) num caminho só, e mostra se o plano cabe no dia, no mês e no ano.

**Estado: MVP e V1 quase todos integrados, ainda sem versão lançada.** Estão prontos: a casca do app e o gate,
o dinheiro (contas, lançamentos, regras, limites, fatura, calendário com vencimentos, importação de extrato e
fatura em OFX e a tela do fechamento do mês), os investimentos (B3, OKX por arquivo e pela API, DriveWealth,
cotações do Tiingo e a PTAX, CDI e inflação), o Meu Pluggy opcional, o Ano, o servidor MCP de leitura e a
revisão agendada pelo Claude (as duas desligadas até você ligar), o sono pela pulseira, o humor de 1 toque, o Last.fm, o Hoje com plano, encerramento e volta,
a captura rápida de tarefas, os hábitos, a Semana, os Horários (janela do dia e do sono), o céu vivo com clima, as Metas com
listas e "cabe / não cabe", a reserva de emergência ligada à carteira e as Salas (resumo do Reading Room e do
Gaming Room). Ainda não: o CSV e o PDF dos bancos (esperam os arquivos do passo T-1), a agenda do Google
(precisa do passo P-G) e o celular com fila offline (precisa do passo P-T). Também faltam passos seus para ligar
o que já está pronto: as chaves da OKX, do Tiingo e do Last.fm, o Gadgetbridge com o Syncthing, o login do
Claude da automação e a tarefa no Agendador (veja "Passos que dependem de você" no guia). A versão 0.1.0 ainda
não saiu.
Para usar, leia o [guia do usuário](docs/guia-do-usuario.md); o que muda a cada versão sai no
[CHANGELOG](CHANGELOG.md).

## Rodar e verificar

Requisitos: Python 3.12, uv, Node 22 e npm. No PowerShell:

```powershell
$env:VIRTUAL_ENV=$null
uv sync --frozen
Push-Location frontend
npm ci
npx playwright install chromium
npm run build
Pop-Location
uv run python run.py
```

Abra `http://127.0.0.1:8792`. A API responde em `/api/health`, e o mesmo servidor entrega a SPA.
O banco padrão fica em `%LOCALAPPDATA%/TomorrowPath/app.db`; `TOMORROW_PATH_APP_DB_PATH`
aceita outro caminho local absoluto. Segredos usam o serviço `tomorrowpath` do keyring do Windows.
O app não precisa de `.env` e não o lê.

Para desenvolver, `scripts/run_dev.ps1` inicia o backend em 8792 e o Vite em 5175.
Ctrl+C encerra os processos iniciados pelo script. Porta ocupada é erro, sem encerrar outro app.

```powershell
$env:TOMORROW_PATH_E2E_PORT='8793'
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1
```

O gate executa as 12 etapas do [contrato de verificação](docs/plan/08-gate-e-verificacao.md).
`-SemE2E` pula os e2e e serve só para rodadas intermediárias; `-SoDocs` executa segredos e
privacidade. `TOMORROW_PATH_E2E_PORT` troca a porta do e2e (padrão 8793).
Testes usam banco descartável, cofre em memória e bloqueio de rede externa. O e2e usa o build
da mesma rodada. Para atualizar o contrato: `uv run python scripts/gen_openapi.py` e,
em `frontend/`, `npm run gen:api`. Todos os comandos, as portas e os lugares dos relatórios estão em
[docs/dev/rodar-e-verificar.md](docs/dev/rodar-e-verificar.md).

A infraestrutura foi adaptada seletivamente de `gaming-room@07eab5c`, em 2026-10-26.
Os arquivos copiados trazem origem e adaptação no comentário inicial; `package.json` registra
a origem em `x-origin`. Lockfiles e contrato OpenAPI são gerados das configurações deste projeto.

## O que é

- **Rituais, não módulos:** Hoje (plano e encerramento), Semana, Mês (fechamento da fatura) e Ano
  (almanaque).
- **Dinheiro:** importa extrato e fatura em OFX (CSV e PDF dos bancos ainda não), entende parcela, estorno, IOF
  e pagamento de fatura como transferência; regras de categoria que aprendem; alertas de cobrança em dobro e de
  assinatura que subiu. Acompanha os investimentos da B3, da OKX e da conta dos EUA, com a origem e a data de
  cada número.
- **Tempo:** lê o Google Calendar (a conexão ainda vem), calcula quanto do dia sobra de verdade,
  tarefas mínimas, hábitos sem sequência que zera.
- **Metas:** cada meta mostra quanto custa em horas e em reais, e se cabe.
- **Salas:** o Reading Room e o Gaming Room continuam apps independentes; o TomorrowPath lê um
  resumo de cada um.
- **Celular:** PWA pela tailnet (Tailscale Serve), a caminho; os passos estão em [docs/dev/celular.md](docs/dev/celular.md).
- **Céu vivo:** o céu do Hoje segue a hora (sol calculado no PC) e, se quiser, o clima (Open-Meteo).
- **Claude, só se você ligar:** um servidor MCP de leitura e um rascunho da revisão da semana e do mês, que o
  app confere antes de mostrar ([guia do desenvolvedor](docs/dev/automacao.md)). Nada disso escreve no app.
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
| TomorrowPath | `tomorrow-path` | 8792 |
| Reading Room | `stacks/librarian/webapp` (privado) | 8788 |
| Gaming Room | `gaming-room` | 8790 |
