<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/aplicacoes/readme-banner-noite.png">
  <img alt="TomorrowPath. Trace your path." src="assets/brand/aplicacoes/readme-banner-dia.png">
</picture>

# TomorrowPath

App pessoal de planejamento de vida: junta dinheiro, tempo, metas e as salas (Reading Room e
Gaming Room) num caminho só, e mostra se o plano cabe no dia, no mês e no ano.

**Distribuição local para Windows.** O instalador da família permite escolher Reading Room, Gaming Room, as duas salas ou TomorrowPath completo. Cada produto tem seu atalho no menu Iniciar. O MVP, a V1 e boa parte do "Depois"
estão no código. O [guia do usuário](docs/guia-do-usuario.md) lista os recursos ainda por implementar
e os que já podem ser ligados com arquivos, contas ou dispositivos do dono. As mudanças por versão estão no
[CHANGELOG](CHANGELOG.md).

O [guia interativo das salas](docs/guia-rooms.html) reúne funcionalidades e propostas do TomorrowPath e das seis salas, com exemplos fictícios que funcionam offline.

## O que o app faz hoje

- **Começar:** na primeira abertura, uma página com seis passos (horário do dia, contas, histórico, mês atual,
  rotina e fechamento do mês). A rotina entra por uma planilha-modelo (tarefas, hábitos e metas) ou colando uma lista.
- **Hoje, Semana, Mês e Ano:** o Hoje diz quanto do dia sobra e tem plano, encerramento e volta (quando você fica dias sem abrir o app). A Semana é uma
  revisão guiada. O Mês tem calendário, importação e fechamento. Quando o mês é fechado, o app guarda uma cópia que não muda. O Ano é um almanaque.
- **Dinheiro:** contas, lançamentos, categorias, regras que aprendem e limites. Importa extrato e fatura em OFX,
  CSV e XLSX (com mapeamento de colunas e perfil salvo), a fatura Inter em PDF no layout validado e o histórico de uma planilha antiga. A tela da
  fatura concilia com o total impresso e mostra parcelas, estorno e IOF. Transferências entre contas (inclusive
  o pagamento de fatura) são sugeridas e confirmadas, também em lote. Alertas de cobrança em dobro e de
  assinatura que subiu.
- **Investimentos:** B3 (consolidado, Movimentação e Negociação), OKX por arquivo e pela API só de leitura,
  conta dos EUA (DriveWealth), cotações do Tiingo e PTAX, CDI e inflação, com a origem e a data de cada número.
  Meu Pluggy opcional para contas e cartões.
- **Tempo:** tarefas, hábitos com força, sem contador que zera e horários (janela do dia, margem e sono). Lê o Google
  Agenda, importa o Google Tasks e cria blocos de tempo numa agenda própria. As três ligações com o Google foram
  testadas com a API simulada; falta conectar a sua conta. O céu do Hoje segue a hora e o clima.
- **Anotar tarefa:** pelo botão **Anotar** ou pela tecla `N` em qualquer tela, com o dia ou o prazo
  da frase a um toque ("dentista terça 15h", "pagar a luz até sexta"), colando uma lista de várias tarefas, pelo celular e, no app desktop, por **Ctrl+Alt+T**.
- **Metas e áreas da vida:** cada meta diz quanto custa em horas e em reais e se cabe (a agenda do Google entra
  na conta). As áreas se criam, renomeiam e arquivam em Metas.
- **Salas:** o TomorrowPath consulta o resumo de livros e jogos. No aplicativo completo, **Abrir o Reading Room** e **Abrir o Gaming Room** iniciam a sala escolhida em sua própria janela. Cada sala também pode ser instalada e aberta diretamente.
- **Celular:** páginas `/m` pelo Tailscale Serve: Hoje, anotar tarefa, marcar hábito, enviar arquivo para a
  prévia (extrato OFX, fatura Inter em PDF, PDF da DriveWealth, planilha da B3 e CSV da OKX) e fila para quando o PC não responde. Falta instalar o Tailscale e conferir no seu celular ([docs/dev/celular.md](docs/dev/celular.md)).
- **App desktop (Electron):** janela, ícone na bandeja, captura rápida e avisos do Windows (evento nos próximos
  10 minutos e fatura que vence hoje). Veja [desktop/README.md](desktop/README.md).
- **Claude, só se você ligar:** um servidor MCP (consultas e propostas que você aplica com um toque) e um
  rascunho da revisão da semana, do mês e da fatura, que o app confere antes de mostrar
  ([guia do desenvolvedor](docs/dev/automacao.md)). O Claude não escreve nos seus dados.
- **OpenAI para mapear colunas de CSV e XLSX:** em Ajustes › IA (OpenAI), você pode ligar a sugestão de formato
  para planilhas sem perfil. Antes de enviar a amostra mascarada, você vê o conteúdo e confirma. O leitor
  local calcula os valores. A chave fica no cofre do Windows. A sugestão de categoria de um lançamento usa Ollama no PC.
- **Dados no PC:** banco SQLite no próprio PC, segredos no cofre do Windows, nada de nuvem obrigatória.

O **Diário** mostra os dias como uma estrada: cada dia encerrado é uma pedra. Lembretes opcionais saem pelo app desktop, e o app sugere duração, área e contas fixas a partir do que você já fez, sem gravar nada sozinho.

A rodada de 09/11 corrigiu falhas de dinheiro e de importação e mexeu na cara do app: Ajustes virou um índice com uma
subpágina por assunto, o Mês e o Hoje dizem "R$ X por dia" até o fim do mês, a captura rápida responde "Cabe?" e o
fechamento mostra as cinco maiores compras. Desde 23/11 essa lista é calculada no servidor, já descontados os
estornos, e fica gravada quando o mês é fechado.

Ainda faltam perfis prontos de CSV por banco e leitores de fatura PDF além do layout Inter validado, o widget do Windows e o bot de mensagem. Para a fatura Inter, o PDF é o formato disponível; a leitura é local e exige confirmação das datas e revisão da prévia. Também faltam passos que dependem de você para ligar o que já está pronto: as chaves da OKX, do Tiingo e do Last.fm, o projeto do Google, o Tailscale, o Gadgetbridge
com o Syncthing, o login do Claude da automação e a tarefa no Agendador (veja "Passos que dependem de você" no
guia).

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
O mesmo processo abre a 8794, entrada do celular pelo Tailscale Serve, também só em `127.0.0.1`.
O banco padrão fica em `%LOCALAPPDATA%/TomorrowPath/app.db`; `TOMORROW_PATH_APP_DB_PATH`
aceita outro caminho local absoluto. Segredos usam o serviço `tomorrowpath` do keyring do Windows.
O app inicia sem `.env`. O botão **Trazer do .env** em Ajustes › IA (OpenAI) lê a
`OPENAI_API_KEY` do `.env` da raiz do projeto, guarda a chave no cofre e pede que você apague a linha.

Para usar como programa do Windows (janela, bandeja e Ctrl+Alt+T), há o app desktop: `cd desktop`, `npm ci`
e `npm start`; `npm run dist` gera o instalador. Detalhes em [desktop/README.md](desktop/README.md).

Para desenvolver, `scripts/run_dev.ps1` inicia o backend em 8792 (e a entrada do celular em 8794) e o Vite em 5175.
Ctrl+C encerra os processos iniciados pelo script. Porta ocupada é erro, sem encerrar outro app.

```powershell
$env:TOMORROW_PATH_E2E_PORT='8793'
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1
```

O gate executa as 12 etapas do [contrato de verificação](docs/plan/08-gate-e-verificacao.md).

No Windows, o pytest cria uma pasta exclusiva por execução em
`X:/dev-tmp/tomorrow-path/pytest` e a remove ao encerrar, mesmo com testes falhando.
Os temporários de testes aprovados são descartados durante a execução. Se o X: estiver
indisponível, a execução para; `PYTEST_DEBUG_TEMPROOT` permite escolher outro destino.
Para investigar arquivos temporários depois dos testes, use `--basetemp` com uma pasta
exclusiva no X: e `-o tmp_path_retention_policy=all`. Remova-a ao terminar; esse destino
explícito fica sob sua responsabilidade.
`-SemE2E` pula os e2e e serve só para rodadas intermediárias; `-SoDocs` executa segredos e
privacidade. `TOMORROW_PATH_E2E_PORT` troca a porta do e2e (padrão 8793).
Testes usam banco descartável, cofre em memória e bloqueio de rede externa. O e2e usa o build
da mesma rodada. Para atualizar o contrato: `uv run python scripts/gen_openapi.py` e,
em `frontend/`, `npm run gen:api`. Todos os comandos, as portas e os lugares dos relatórios estão em
[docs/dev/rodar-e-verificar.md](docs/dev/rodar-e-verificar.md).

A infraestrutura foi adaptada seletivamente de `gaming-room@07eab5c`, em 2026-10-26.
Os arquivos copiados trazem origem e adaptação no comentário inicial; `package.json` registra
a origem em `x-origin`. Lockfiles e contrato OpenAPI são gerados das configurações deste projeto.

## Por onde ler

1. [Guia do usuário](docs/guia-do-usuario.md)
2. [Brief de produto](docs/plan/01-product-brief.md)
3. [Decisões pendentes](docs/plan/06-decisoes-pendentes.md)
4. [Síntese da pesquisa](docs/research/05-sintese.md)
5. [Decisão de direção de marca](docs/brand/01-decisao-de-direcao.md)
6. [Plano de implementação](docs/plan/05-plano-de-implementacao.md) e o [progresso](docs/orquestracao/progresso.md)
7. [Índice completo da documentação](docs/README.md)

Galeria das telas (interativas), identidade, ícones e ilustrações (privada, no claude.ai):
<https://claude.ai/artifact/NS8XKQSp5YYufKZAQN8NG1>

Para ver os mockups localmente: `python -m http.server 8000 --bind 127.0.0.1` na raiz e abrir
`http://127.0.0.1:8000/docs/design/drafts/hoje.html` (acrescente `?theme=dark` para o tema Noite)
ou `http://127.0.0.1:8000/design-system/tomorrow-path/ui-kit.html`. A barra lateral recolhe com a
tecla `[`.

## Família

| App | Repositório | Porta |
|---|---|---|
| TomorrowPath | `tomorrow-path` | 8792 (e 8794 para o celular) |
| Reading Room | `reading-room` (também mantido em `stacks/librarian/webapp`) | 8788 |
| Gaming Room | `gaming-room` | 8790 |
