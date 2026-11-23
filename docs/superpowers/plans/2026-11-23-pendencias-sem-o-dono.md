# Pendências que andam sem o dono (rodada de 23/11/2026)

Levantamento de 10/11, reconferido contra o `main` em 23/11 (`5e1d589`). O dono aprovou em 23/11:
"seguir o plano, resolução de bugs e evolução". O que depende dele continua em
`docs/orquestracao/pendencias-do-dono.md` e não entra aqui.

## Escopo

| WP | O quê | Onde está o problema |
|---|---|---|
| N-1 | Dinheiro: (a) o Começar diz "Ainda não" para o histórico quando o lançamento mais antigo é de cartão com competência atual; (b) compra estornada em outro mês continua entre as maiores do mês, e estorno parcial tira a compra inteira; (c) com mais de 500 lançamentos as maiores compras somem | `Comecar/api.ts`, `Mes/model.ts`, `Mes/Fechamento/index.tsx` |
| N-2 | Tela: (a) "Sem área" escolhido na captura não pode ser trocado por sugestão tardia; (b) aviso quando os ajustes não carregam no `DayWindowPicker`; (c) foco ao acabar a paginação do Diário; (d) aviso do Google no celular sem ícone órfão e sem data de leitura quando está tudo bem; (e) barra de limite com a cor da categoria; (f) grade de Contas e Categorias | `QuickCapture`, `Comecar/DayWindowPicker.tsx`, `Diario`, `Ajustes/Google`, `Dinheiro` |
| N-3 | Base: relógio único no backend (os 48 `datetime.now` passam por um ponto que o e2e fixa) e teste de privacidade das fixtures XLSX e PDF com a lista de termos fora do git (parte da 0.2 que não pede amostras) | `app/`, `tests/e2e_server.py`, `tests/test_fixtures_privacy.py` |
| N-4 | Regras de categoria: prioridade (subir e descer) e faixa de valor na tela. O backend já aceita os dois | `Dinheiro/Regras` |
| N-5 | IPVA e IPTU como modelos prontos de conta fixa (decisão 4) e tipo próprio para airdrop da OKX (ADR-11) | contas fixas do Mês; leitor da OKX |
| N-6 | "Cabe" da próxima semana: horas livres, o que as metas pedem e o veredito (S-04) | `Semana/Support.tsx` e a folha da semana |

## Decisões do orquestrador

- IPVA e IPTU: o app não inventa data oficial. Um modelo pronto cria a conta fixa; a pessoa informa
  dia e valor. Sem carro ou imóvel, nada aparece.
- Retrospectiva do ano (Relógio do ano, Doze coisas): fora desta rodada até o dono responder.
- Livros e jogos datados no Ano: fora, depende do contrato das salas.

## Modelos

Onda 1: N-1 e N-3 pelo Codex `gpt-6.2-astra`, N-2 pelo Claude Opus 5.5 (regra global de novembro).
Em 23/11 o dono pediu para favorecer o Claude: da onda 2 em diante, Opus 5.5 implementa e outra
sessão do Claude revisa (Fable 5.2 no que mexe com dinheiro, Opus no resto). Quem implementa não
revisa o próprio pacote.

## Ondas

1. N-1, N-2 e N-3 em paralelo (portas de e2e 8821 a 8823).
2. N-4, N-5 e N-6 em paralelo (8824 a 8826), depois de integrar a onda 1.

Cada WP roda em worktree própria, com temporários em `X:/dev-tmp/tomorrow-path/<WP>/`, entrega com
`scripts/check.ps1 -SemE2E` verde e os e2e das telas que tocou. O orquestrador integra no `main`
local, roda o gate completo ao fim de cada onda e remove a worktree. Sem push.
