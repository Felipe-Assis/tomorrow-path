# Iteração 4 — telas (quatro partes em paralelo)

Leia antes: `docs/orquestracao/contexto-comum.md`, **`docs/plan/06-decisoes-pendentes.md`**, o topo de
**`docs/design/dados-do-dia.md`** ("Iteração 4": Rio de Janeiro, Nubank/Inter/BB, OKX, conta de luz
no lugar do IPVA), **`docs/brand/02-voz-e-tom.md`** (regras novas de manchete, lista de jargão e a
tabela antes → depois de cada tela, escritas pela V2) e `docs/brand/01-plataforma-de-marca.md` (frase
de marca nova), o MASTER e o ui-kit. Planejamento: só mockups. Sem commits.

| Parte | Telas | O que fazer |
|---|---|---|
| **T1** | `hoje*.html`, `mes-*.html`, `ajustes.html` | aplicar a tabela da V2 (manchete, rótulo, subtítulo) e as regras de texto no resto da tela; dados da Iteração 4 (nascer e pôr do sol do Rio pelo `ceu.js`, clima do Rio, bancos reais, conta de luz; Ajustes com Nubank/Inter/BB no Meu Pluggy e a OKX entre as integrações); decisões 13 (clima das 22:00 com ícone de noite no Encerramento), 14 (modo de demonstração do céu em Ajustes › Sobre), 15 (no celular, próximo passo logo depois da manchete). **Dona do kit nesta onda**: atalhos 1 a 4 para os rituais no `ui-kit.js`, documentados no MASTER |
| **T2** | `semana.html`, `metas*.html`, `ano.html`, `ano-prateleira.html`, `salas.html`, `modo-volta.html` | o mesmo para estas telas (a Prateleira deixa de se chamar "modo Prateleira" se a V2 mandar); decisão 17 (o modo Volta usa o céu vivo do Hoje); IPTU e IPVA do RJ no Ano (janeiro a março). Não edite o kit: peça à T1 pelo coordenador |
| **D5** | `ano-dias.html` e `ano-dinheiro.html` (novas) | refazer as visões "Dias" e "Dinheiro" do Ano como telas de verdade, na casca, a partir dos protótipos `docs/design/visualizacoes/ano-calor.html` e `ano-rio.html` e da recomendação em `docs/brainstorm/02b-visualizacoes-ano-e-situacionais.md`; ligar no segmentado do Ano (combine os links com a T2 pelo coordenador) |
| **D4** | `investimentos.html` (nova, área Dinheiro) | só depois de `docs/research/12-investimentos.md` e `13-inspiracao-murano.md` existirem: o progresso dos investimentos do dono (OKX e o que estiver no Nubank, Inter e BB), patrimônio no tempo, aportes × resultado, comparação com CDI e IPCA, alocação por tipo, ligação com a meta da viagem; sem recomendação e sem imposto. Dados de exemplo plausíveis, registrados numa tabela no fim da sua crítica |

Todas as partes: manchete, protagonista e próximo passo; responsivo de 320 a 1920; Dia e Noite;
interações do kit; capturas `<nome>.png`, `-noite`, `-1920`, `-1024`, `-768`, `-390` (e `-detalhe`
quando houver); crítica `docs/design/drafts/critica-<parte>-v4.md` com o que mudou; zero erro de
console, requisição externa e rolagem horizontal. Temporários em `docs/design/drafts/tmp-<parte>/`;
se a política bloquear a remoção, peça ao coordenador.
