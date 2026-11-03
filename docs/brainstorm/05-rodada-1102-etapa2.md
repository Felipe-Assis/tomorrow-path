# Brainstorm do fim da etapa 2 (rodada de 02/11/2026)

> Correção de 03/11/2026: o dono confirmou que a fatura do cartão Inter chega apenas em PDF e forneceu uma amostra com texto extraível. A premissa do item 4 abaixo não vale para esse cartão. O leitor local dedicado passa a ser necessário; sua implementação não depende da I-3 com IA. Plano: `docs/superpowers/plans/2026-11-03-fatura-inter-pdf.md`.

Tema: o que falta para o dono fazer a carga inicial real e o primeiro fechamento, e se a I-3 (PDF de banco com IA)
vale a pena agora. Feito pelo orquestrador com `/product-management:brainstorm`, sem o dono na conversa. Fatos
conferidos: a API de backup (`POST /api/backups`) existe e nenhuma tela a chama; Dinheiro › Contas muda a data de
abertura sem o ajuste do saldo que a I-2 criou (`opening-preview`); a IA remota ainda não passou na revisão de
segurança.

## Enquadramento

O trabalho agora é um só: **a primeira tarde de uso real**. O dono abre o app vazio, segue o Começar, cadastra as
contas, traz o histórico de uma planilha antiga e os extratos dos bancos, revisa e fecha o mês. Tudo o que
atrapalha essa tarde vale mais do que função nova. O release 1.12 depende disso.

## O que apareceu

1. **A pendência do dono nº 1 deixou de bloquear o uso.** Os extratos CSV e XLSX de qualquer banco entram pelo
   mapeamento de colunas com perfil salvo. Os perfis prontos por banco (1.4) e as fixtures (0.2) continuam úteis
   para teste, mas o dono não precisa mandar arquivo nenhum para começar. As pendências e o guia precisam dizer isso.
2. **Primeira carga sem rede de proteção.** O desfazer por lote existe, mas a primeira carga real mexe em contas,
   categorias, perfis e saldo de abertura. Um backup com um clique antes (e automático antes de confirmar um lote
   histórico) custa pouco e tira o medo. Hoje o backup só existe por script ou pela API.
3. **Dois caminhos para a mesma data de abertura.** A importação ajusta o saldo ao recuar a data; Dinheiro › Contas
   não. O mesmo `opening-preview` deve servir às duas telas, ou a pessoa desfaz o ajuste sem perceber.
4. **I-3 agora?** Não. Ela depende da A-1, que ainda não passou na revisão, e do desenho novo (só data e valor
   saem). Os bancos do dono (Inter, BB, Nubank) exportam extrato e fatura em CSV ou OFX; o PDF só é necessário
   para um banco que não exporta nada além de PDF. Melhor esperar o dono dizer qual é, com um arquivo real para
   conferir, do que construir um leitor genérico de PDF às cegas.
5. **I-2b (tela da IA) logo depois da A-1.** É pequena, já tem spec e só faz sentido com a A-1 aprovada.
6. **Ensaio do primeiro fechamento.** Um roteiro curto no guia ("sua primeira tarde: 5 passos, uns 40 minutos")
   ajuda mais do que mais uma tela. A D-3 já descreve cada passo; falta o roteiro em ordem.

## Provocação

- *Backup automático não é exagero, já que existe desfazer?* O desfazer não cobre categoria criada pela
  correspondência, perfil editado nem saldo de abertura alterado. O backup cobre tudo e é uma cópia local.
- *Adiar a I-3 não contraria o pedido do dono?* O pedido era IA como reserva para planilha ou PDF. A reserva para
  planilha está quase pronta (A-1 + I-2b). Para PDF, sem um arquivo real o risco de errar dinheiro é alto e a
  revisão de segurança mostrou como texto livre vaza. Fica registrado como próxima rodada, com o desenho pronto.

## Convergência

| Ideia | Onde entra | Quem |
|---|---|---|
| Backup com um clique em Ajustes e automático antes de confirmar um lote histórico; Contas usa o `opening-preview` | **B-1** (novo) | Sonnet medium (backend pequeno + tela simples), revisão Opus |
| Pendência nº 1 não bloqueia mais; roteiro "sua primeira tarde" no guia | orquestrador (docs) | — |
| I-2b depois da A-1 | já no plano | Opus |
| I-3 adiada para a próxima rodada, com o desenho do ADR-13 item 4 | registro em `execucao.md` e no progresso | — |

**Direção mais forte:** proteger e encurtar a primeira tarde (backup, roteiro, saldo coerente). É o que destrava o
release 1.12.

**Suposição mais arriscada:** que a planilha antiga do dono caiba no mapeamento de uma conta por vez. Se ela
misturar contas numa coluna, o caminho é importar uma vez por conta com a coluna filtrada antes, o que o guia deve
dizer.
