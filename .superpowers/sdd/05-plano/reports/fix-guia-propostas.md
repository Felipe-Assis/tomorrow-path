# Guia de propostas do Claude

Branch `wp/fix-guia-propostas`. Commit `ff57707baaee14c720d5901a7a9a12280c7bbc59`.

## O que mudou

- O guia explica como ligar as propostas, onde aparecem, aplicação, descarte, desfazer e bloqueio quando os dados mudam. Distingue consultas de propostas e deixa claro que a revisão agendada não aplica propostas.
- A revisão agendada cobre a fatura mais recente de cada cartão, importada ou cadastrada à mão, o preparo agendado ou manual e o bloco no Fechamento, sem botão de usar. Corrigida a descrição do texto mensal, guardado ao tocar em usar.
- Ano explicita os totais de livros e jogos e a ausência de viagem e agenda, sem prazo. V-11 deixa de constar como parcial no plano e no progresso.

Arquivos do commit (`git diff --name-only bd28d9d..HEAD`):

- `docs/guia-do-usuario.md`
- `docs/plan/05-plano-de-implementacao.md`
- `docs/orquestracao/progresso.md`

## Fontes conferidas

Relatórios X-4 e X-5 (incluindo correções posteriores), revisão `X-4-seguranca.md`, `docs/plan/07-mcp-e-automacao.md`, decisão 62, voz e tom §6 e restrições globais. Conferidos `mcp_server/server.py`, `app/services/reviews/inbox.py`, routers `review_proposals.py` e `reviews.py`, componentes Propostas e Rascunho, Ajustes/Mcp e inclusões em Tarefas, Metas, Lançamentos e Fechamento.

O plano 07 ainda trata propostas e rascunhos de fatura como futuros em alguns trechos. O guia segue o código atual e as correções dos relatórios. Nenhum código foi alterado.

## Verificação

Comando: `$env:VIRTUAL_ENV=$null; ./scripts/check.ps1 -SoDocs`.

```text
varredura de segredos      ok   0 achados em 1774 arquivos e 0 commits
privacidade das fixtures  ok   2 passed, 1990 deselected in 12.96s
Tudo verde.
```

Saída 0. `git diff --check` sem achados. Depois do gate, foram refinadas duas frases do guia (pontuação do Ano e descrição do resumo de categoria). Sem gate completo, Docker, push, leitura de dados reais ou listagem do ambiente.

## Pendências da entrega

A revisão automática de aprovação bloqueou por política a remoção recursiva de `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-guia-propostas/tmp`. A pasta contém os temporários do gate e fica para limpeza pelo coordenador. A `.venv` criada pelo `uv` fica na worktree para a revisão do coordenador, responsável pela worktree.

Árvore rastreada limpa após o commit. Revisão independente de linguagem e integração ficam com o coordenador; não foram declaradas como executadas aqui. TodoWrite não estava disponível entre as ferramentas da sessão.
