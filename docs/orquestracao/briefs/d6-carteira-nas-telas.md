# Brief D6 — A carteira real (por tipo) nas telas, e a meta do Japão fora

Leia antes: `docs/orquestracao/contexto-comum.md`, o topo e o fim de `docs/design/dados-do-dia.md`
(meta do Japão substituída pela reserva de emergência; tipos da carteira), `docs/plan/06-decisoes-pendentes.md`
(itens 21 a 27), `docs/research/12-investimentos.md` (inclusive a seção "Carteira do dono"),
`14-okx-api.md` e `15-extratos-do-dono.md`, a seção 6 de `docs/brand/02-voz-e-tom.md` e o MASTER.

**Privacidade:** use **só valores fictícios**. Nada dos extratos reais (valores, quantidades,
tickers específicos da carteira real, datas exatas de operações) entra nas telas; use a estrutura
(tipos de ativo, fontes, frequência) e invente números plausíveis.

## O que fazer

1. **`investimentos.html` v2**: a carteira por tipo como o dono tem (ações e ETFs no Brasil, Tesouro
   Direto, CDB do Inter, cripto na OKX com uma parte em staking, ações e ETFs americanos pela APEX via
   Inter, em dólar com conversão pela PTAX); de onde vem cada número (B3, OKX por API só leitura,
   extrato da APEX) com a data da última atualização; staking como rendimento separado; a reserva de
   emergência como a meta ligada. Mantenha manchete, protagonista e próximo passo e as regras de
   texto da seção 6.
2. **Meta do Japão fora em todas as telas**: troque por "Reserva de emergência: 6 meses de custo de
   vida" com os números da tabela de dados, onde a meta do Japão aparecia (Metas, detalhe da meta,
   Ano e as visões do Ano, Semana, Hoje, Investimentos, Ajustes se houver). O detalhe da meta passa a
   ser o da reserva (ou o de livros, se fizer mais sentido como exemplo de meta de tempo; registre).
3. **Ajustes › Integrações**: OKX (chave só de leitura, com staking), B3 (arquivo da Área do
   Investidor), APEX/Inter (extrato), cotações (fontes sem chave), cada uma com o estado.
4. Atualize `docs/design/dados-do-dia.md` com os números fictícios novos e recapture os PNG das telas
   que mudarem (6 variantes, `-detalhe` onde houver). Zero erro de console, requisição externa e
   rolagem horizontal de 320 a 1920.
5. Escreva `docs/design/drafts/critica-d6-v5.md` com o que mudou e a tabela de valores fictícios.

Você pode editar qualquer tela de `docs/design/drafts/` e `dados-do-dia.md`; não edite o kit (peça ao
coordenador). Sem commits. Temporários em `docs/design/drafts/tmp-d6/`; se a política bloquear a
remoção, peça ao coordenador.
