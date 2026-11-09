# Auditoria de 09/11/2026: correções e direção "diário visual"

Rodada conduzida pelo orquestrador (Fable 5) a pedido do dono. Três auditorias paralelas
(specs×código, backend, frontend) mais um passeio pelas telas com banco vazio (porta 8795,
banco descartável no X:). Este documento registra o que foi encontrado, as decisões e os
WPs da rodada.

## Pedido do dono

1. Auditar as pendências dos specs/plans contra o código; achar bugs e inconsistências.
2. Corrigir e evoluir o app.
3. Ser crítico com a UI/UX: qual a narrativa? Por onde começar? O app preenche lacunas?
   Aprende padrões? Como está a primeira configuração?
4. Feedback adicional (durante a rodada): **menos texto e menos hyperlinks; mais ícones,
   botões e fluxos; menos dashboard, mais diário (journal) com aspectos visuais e artísticos.**
   Pode evoluir iconografia, cores, tipografia, animações; talvez mascote ou elemento que
   evolui com a rotina; lembretes. Não é para refazer o app.

## O que a auditoria encontrou

### Backend (13 achados; 6 confirmados em leitura/execução)

| # | Achado | Onde |
|---|---|---|
| A1 | Competência de cartão usa mês civil fora do PDF Inter/Pluggy: compra depois do fechamento (dia 24) cai na fatura errada via OFX/CSV/manual | `imports/batches.py`, `money/transactions.py` |
| A2 | Reimportação (ramo alterar) atualiza lançamento em mês fechado sem passar por `open_months` | `imports/batches.py` |
| A3 | Prévia interrompida fica "pendente" para sempre; reenvio reutiliza o job falho | `jobs/queue.py`, `imports/batches.py` |
| A4 | Exportação põe apóstrofo em qualquer texto que comece com `-`, corrompendo decimais negativos | `money/exports.py` |
| A5 | Pagamento de fatura em mês fechado: confirmar passa, desfazer recusa (assimetria) | `money/transfers.py` |
| A6 | Fechar mês futuro não é bloqueado (snapshot vazio) | `rituals/month.py` |
| A7 | OFX SGML sem `</STMTTRN>` final é rejeitado | `core/imports/ofx.py` |
| B1 | Threads diárias (cotações, OKX, Last.fm, Google) morrem em silêncio na primeira exceção | `app/jobs/*` |
| B2 | Falha não mapeada da OKX reenvia a sincronização a cada 60 s, sem limite | `jobs/okx_sync.py` |
| B3 | Toda escrita de investimento recalcula o resumo de todas as datas históricas dentro do lock | `investments/__init__.py` |
| B4 | `latest_price` ordena timestamps em dois formatos (local e UTC) lexicograficamente | `investments/valuation.py` |
| B5 | Recálculo de sono grava tombstone e descarta marca de hábito feita no celular | `migrations/pending/mobile.sql`, `time/sleep.py` |

### Frontend (11 achados)

Progresso de meta recusa valor acima do alvo; evento de dia inteiro vira "00:00" no `/m`;
data de última importação adiantada (corte UTC); formulário da meta zera o rascunho em
refetch; "em 1 semanas"/"0 semanas"; plurais fixos em seis telas; sinal de menos divergente
no calendário; dois formatos de duração ("1 h 5" × "1 h 05"); `?data=` inválida na Agenda;
fuso do navegador no aviso de Hábitos; upload do celular com texto e `accept` errados.

### Specs × código

- Dos 9 WPs abertos, só 0.2 e partes de 1.4/1.5 esperam de fato por arquivos do dono.
  X-11 e X-12 esperam pedido de escopo. Releases esperam uso real + gate duplo.
- Docs defasados: README (diz que a IA remota "não está no app"; diz que o app não lê
  `.env`, mas Ajustes › IA lê `OPENAI_API_KEY` de lá), CHANGELOG (parou antes da rodada de
  08/11), guia (manda pôr `TOMORROW_PATH_LOCAL_LLM_*` "no `.env`", que o app não carrega),
  `pendencias-do-dono` (falta o push de S-1/S-2), `06-decisoes-pendentes` ("ainda em aberto"
  lista perguntas já respondidas).
- `test_fixtures_privacy` não cobre XLSX/PDF nem a lista de termos proibidos (parte da 0.2
  que não depende de amostra).
- Airdrop da OKX entra como rendimento genérico, mas o ADR-11 diz que "fica fora".
- Decisão 4 promete IPVA/IPTU do RJ no calendário; não há nada no código (`fixed_bill` é
  só mensal).
- Resquício da rodada 08/11 (ID 18): seis campos de data de dinheiro continuam nativos.

### Passeio pelas telas (banco vazio, 1440 e 390, Dia e Noite)

O que está forte: a manchete-resposta, o céu vivo do Hoje, as sete janelas, as portas das
Salas, os estados vazios com ilustração e um próximo passo, o tema Noite.

O que puxa para "dashboard" e para texto:

1. **Hyperlinks sublinhados como ação.** "Criar um hábito", "Ver o mês", "Ver todas as
   tarefas", "Ver como começar", "Definir a janela do dia", meses do Ano — ações isoladas
   com cara de link de texto. (Feedback do dono na rodada.)
2. **Ajustes é uma página única de ~14.000 px** com 17 seções e manchete de integração
   ("Nenhum arquivo importado.") como título da tela.
3. **`/dinheiro` e `/tempo` dão "Página não encontrada"** (a barra manda para
   `/dinheiro/contas` e `/tempo/agenda`, mas o endereço curto não redireciona).
4. **Primeira abertura**: o Começar é claro, mas seco — sem ilustração, manchete de
   processo ("Cinco passos levam ao…"), e a Semana vazia abre com "Nenhuma tarefa feita
   até agora." (tom de cobrança para quem nem começou).
5. **Ano vazio** mostra quatro "sem dado" seguidos (parede de tiles).
6. **Sem movimento**: a entrada em camadas do N1 §5 (manchete → protagonista → próximo
   passo) não está no app.

## Decisões da rodada

| # | Assunto | Decisão |
|---|---|---|
| 70 | Fechar mês | Mês futuro é recusado; mês corrente continua permitido (decisão 40: o fechamento é puxado pelo dia 24) |
| 71 | Ação isolada × link | Ação isolada em zona de apoio vira botão fantasma com ícone; link sublinhado fica para navegação dentro de frase |
| 72 | Ajustes | `/ajustes` vira índice de cartões por grupo; cada seção vira subpágina `/ajustes/<secao>`; âncoras antigas (`/ajustes#horarios`) redirecionam |
| 73 | Mascote e elemento vivo | Sem personagem que fala: o guia de voz (§ o que evitar) e o banco de ideias já recusam mascote por infantilizar. O dono sugeriu "mascote talvez, ou algo que evolua com a rotina": entra o Caminho, uma paisagem feita dos dias da pessoa, com um andarilho em silhueta que nunca fala nem cobra. Escolha do orquestrador; o dono pode rever |
| 74 | Endereços curtos | `/dinheiro` → `/dinheiro/contas`; `/tempo` → `/tempo/agenda` |

## WPs da rodada

| WP | O quê | Executa | Revisa |
|---|---|---|---|
| K-1 | Correções de dinheiro/importação (A1–A7) | Opus | orquestrador + testes |
| K-2 | Correções de jobs/investimentos/sono (B1–B5) | Sonnet | orquestrador + testes |
| K-3 | Correções do frontend (F1–F11) | Sonnet | orquestrador + testes |
| U-1 | Ação com ícone no lugar de hyperlink (padrão + aplicação nas telas) | Opus | orquestrador |
| U-2 | Primeira experiência: Começar com ilustração, Semana vazia acolhedora, redirects | Opus | orquestrador |
| U-3 | Ajustes em subpáginas com índice de cartões | Opus | orquestrador |
| U-4 | Campos de data BR restantes (resquício ID 18) | Sonnet | orquestrador |
| U-5 | Movimento: entrada em camadas do N1 §5 (opacidade, reduced-motion) | Opus | orquestrador |
| J-1 | "Cabe?" na captura rápida (H-02) | Opus | orquestrador |
| J-2 | "R$ X por dia até o fim do mês" no Mês e no bloco Dinheiro do Hoje (C-10) | Opus | orquestrador |
| J-3 | 5 maiores compras do mês no Fechamento (M-15) | Sonnet | orquestrador |
| K-4 | Atualização quebrada: HTML sem `Cache-Control` + service worker servindo assets antigos no desktop | orquestrador | testes + e2e |
| D-4 | Docs: README, CHANGELOG, guia, pendências e 06 atualizados | Sonnet | orquestrador |

K-4, achado durante a verificação visual: o `index.html` saía sem `Cache-Control` (o navegador
guarda por heurística e, após um build novo, pede assets de hash que não existe mais — tela
quebrada), e o service worker do celular servia `/assets/*` cache-first também para o desktop,
prendendo o app num build antigo. Correção: `no-cache` no HTML e nos estáticos sem hash,
`immutable` em `/assets/*`, SW v3 e cache-first só para clientes sob `/m`.

Fora da rodada (registrado para o dono): privacidade de fixtures XLSX/PDF + termos
proibidos (0.2), senha de PDF em memória (1.5), perfis prontos por banco (1.4), reordenar
regras de categoria, tipo próprio para airdrop, IPVA/IPTU (decisão 4), S-04 "a próxima
semana cabe", gate duplo dos releases, widget (X-11) e bot (X-12), lembrete de
encerramento no app desktop, e a ideia de mascote (decisão 73).
