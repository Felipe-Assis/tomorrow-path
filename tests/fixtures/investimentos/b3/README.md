# Fixtures b3

Origem: `docs/research/fixtures-extratos/`; estrutura em `docs/research/15-extratos-do-dono.md` §8 e §10.7. Data da cópia: 2026-10-26.

Os arquivos das subpastas são cópias integrais das amostras sintéticas. Nada foi trocado nesta cópia: nomes, contas, códigos, IDs e valores já eram inventados na origem. Cada cenário tem README e esperado.json próprios.

## Limites das amostras

A aba `Posição - Renda Fixa` do consolidado tem 17 colunas na amostra. O formato real documentado em
`docs/research/15-extratos-do-dono.md` §2.1 tem 19: as mesmas 17 nomeadas e duas sem nome.
O leitor deve tolerar essas duas colunas adicionais sem nome.

## Leitores anuais (X-1, 28/10/2026)

Os testes de Movimentação e Negociação reutilizam os XLSX e os `esperado.json` das
subpastas abaixo, copiados da pesquisa R15 na 0.4. Nenhum arquivo real foi aberto.
Os casos adicionais são montados em memória nos testes `test_b3_annual.py` e
`test_b3_annual_api.py`, com os mesmos cabeçalhos de R15 §2.2/2.3: linhas idênticas,
liquidação de 2021, venda, evento societário, linhas vazias e limite de centavos
exatos. Datas, códigos, instituições e valores continuam inteiramente sintéticos.
