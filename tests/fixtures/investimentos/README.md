# Fixtures de investimentos

Origem: `docs/research/fixtures-extratos/`, descrita em `docs/research/15-extratos-do-dono.md` §8 e §10.7.
Data da cópia: 2026-10-26. WP 0.4, plano `docs/plan/05-plano-de-implementacao.md` §3.

São seis cópias integrais. Nenhum valor ou identificador foi trocado nesta cópia: todos os valores,
quantidades, códigos, IDs, nomes e contas já eram inventados na origem. Não foram abertos arquivos reais,
o banco do app, o cofre ou o arquivo de ambiente local. Os XLSX mantêm seus bytes; os CSV mantêm BOM.
Os blobs de texto no Git usam LF; o checkout pode convertê-los para CRLF. Os leitores devem aceitar LF e CRLF.

| Pasta | Amostra | Referência do resultado |
|---|---|---|
| `b3/movimentacao/` | 8 movimentos | 61.556 centavos informados, sem atribuir sinal de fluxo |
| `b3/negociacao/` | 3 negociações | compras sem futuro: 132.038 centavos |
| `b3/consolidado-mensal/` | 6 abas | patrimônio: 499.150 centavos, com empréstimos e sem proventos |
| `okx/funding-history/` | 12 linhas | depósitos menos saques em BRL: 40.000 centavos |
| `okx/trading-history/` | 4 pernas, 2 ordens | taxas: -60 centavos de BRL |
| `drivewealth/extrato-mensal/` | texto das páginas 1, 7, 8 e 9 | posições: 711.583 centavos de USD; dividendos líquidos: 861 |

Cada arquivo tem seu `esperado.json` no mesmo diretório. Os esperados foram escritos a partir dos valores
sintéticos e das armadilhas de R15; não são saída de um leitor de produção. Dinheiro usa centavos inteiros
na moeda indicada, quantidades usam texto decimal e `null` indica valor desconhecido. Contagens por tipo
usam os rótulos originais, exceto os grupos explicitamente identificados. Linhas começam em 1 e incluem
cabeçalhos. Somas de valores informados não equivalem a guardado ou rendimento: há transferências internas,
futuros, valores sem sinal e moedas diferentes. Não somar quantidades entre moedas.

## Limites das amostras

- A aba `Posição - Renda Fixa` tem 17 colunas na amostra. O formato real documentado em
  `docs/research/15-extratos-do-dono.md` §2.1 tem 19: as mesmas 17 nomeadas e duas sem nome.
  O leitor deve tolerar essas duas colunas adicionais sem nome.
- O consolidado tem uma ação apenas em Empréstimos, mas não tem o mesmo código nas duas abas.
  O teste de soma para um código presente nas duas ficará com o leitor; não inventamos novas linhas aqui.
- O funding tem dois rendimentos em moedas distintas, não vários rendimentos da mesma moeda no mesmo dia.
  O esperado preserva as 18 casas e distingue rendimento sem BRL de valor zero.
- O TXT da DriveWealth representa texto extraído, não um PDF. Seu resumo informa 1.056.916 centavos de USD,
  enquanto as posições somam 711.583: diferença de 345.333. A fonte foi preservada e o esperado marca
  `resumo_confere_com_posicoes: false`; não usar esta amostra como fechamento conciliado.
- Não há taxa de câmbio na amostra americana. Os valores ficam em USD, sem conversão inventada.
- O mês do consolidado não é inequívoco: seu nome não tem mês e as datas internas não permitem fixá-lo.

## Privacidade e execução

O gate de privacidade (`uv run pytest -m privacidade -q`) verifica também o texto de XLSX e PDF.
Para conferir os termos privados, indique o arquivo local em `TOMORROW_PATH_TERMOS_PROIBIDOS`.
Sem a variável, o gate avisa que pulou a lista e continua verificando CPF, cartão, e-mail e origem.
Nenhuma regra local substitui esse teste. O coordenador confirmou em 2026-10-26 a preservação do domínio
sintético `.invalid` e dos identificadores repetidos das fontes; o ajuste correspondente do gate fica na 0.1.
Os seis arquivos devem continuar idênticos às fontes até uma alteração de fixture autorizada e documentada.
