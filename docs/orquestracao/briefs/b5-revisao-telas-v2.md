# Brief B5 — Revisão das telas v2 (duas partes em paralelo)

Revisor independente, **somente leitura** exceto o seu arquivo. O spec diz a sua parte.

Leia antes: `docs/orquestracao/contexto-comum.md`, `docs/orquestracao/briefs/it2-comum.md`,
`docs/brand/01-decisao-de-direcao.md` §10 e §10.1 (o feedback do dono e as decisões),
`docs/design/narrativa-e-hierarquia.md` (N1), `02-voz-e-tom.md` (vocabulário fixado), MASTER e
ui-kit, e as críticas `docs/design/drafts/critica-*-v2.md`. Compare com a v1 em `docs/design/v1/`.

Skills: `marketing:brand-review`, `design:design-critique`, `design:accessibility-review`.
Abra cada tela no navegador (sirva o repositório por `python -m http.server` numa porta livre e
pare o servidor no fim) nas larguras 390, 768, 1024, 1440 e 1920 e nos dois temas.

| Parte | Telas | Saída |
|---|---|---|
| **B5a** | `hoje.html`, `hoje-encerramento.html`, `hoje-captura-celular.html`, `mes-calendario.html`, `mes-fechamento.html`, `mes-importacao.html` | `docs/brand/08-revisao-telas-v2-a.md` |
| **B5b** | `semana.html`, `metas.html`, `metas-detalhe.html`, `ano*.html`, `salas.html`, `modo-*.html` | `docs/brand/08-revisao-telas-v2-b.md` |

## O que avaliar

1. **Os 5 pontos do dono**, tela a tela, com nota (atende / atende em parte / não atende) e o
   porquê: (1) calendário do mês; (2) visualizações novas, sobretudo as anuais; (3) cor que não é
   monocromática, com cor por categoria e iconografia melhor; (4) responsivo de verdade; (5) mais
   imagem, menos texto, olho guiado: dá para dizer em 3 segundos por onde começar?
2. Narrativa da N1: manchete, protagonista, próximo passo, apoio quieto; orçamento de palavras
   (texto corrido; dados estruturados não contam).
3. Consistência entre telas feitas por workers diferentes: casca, trilho, barra inferior, blocos
   repetidos, nomes, dados do mesmo dia.
4. Acessibilidade: contraste dos pares novos, status e categoria nunca só por cor, alvos, foco,
   movimento.
5. Achados por severidade (crítico, importante, menor), cada um com onde, o problema e a correção
   com antes/depois. Termine com "o que está bom e deve ficar".

Aceite: o arquivo da sua parte com as 5 seções; todo achado crítico ou importante com correção.
