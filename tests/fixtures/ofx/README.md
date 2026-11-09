# Fixtures OFX

Origem: escritas à mão pela norma OFX 1.x (SGML, tags-folha sem fechamento) e 2.x (XML), e pelos
problemas de arquivos brasileiros descritos em `docs/research/06-arquivos-bancarios.md` §3.1.
Data: 2026-10-28. WP 1.3. Todos os nomes, valores, contas e códigos são inventados; nenhum arquivo
real foi aberto nem copiado. Os bytes vêm de um script de desenvolvimento, não de um banco.

| Arquivo | Formato e armadilhas |
|---|---|
| `conta-sgml-1252.ofx` | OFX 1.02 SGML, CRLF, bytes em cp1252 com acentos; cabeçalho diz `ENCODING:USASCII` e `CHARSET:1252`; fuso `[-3:GMT]`; ponto decimal |
| `conta-virgula-mista.ofx` | SGML com LF; vírgula e ponto decimais misturados, milhar com ponto ou vírgula, valor entre parênteses, valor com uma casa, sinal `+`, `&amp;`, hora com `.000[-3:BRT]`; `NAME` ou `MEMO` conforme a linha |
| `conta-xml-utf8.ofx` | OFX 2.0.2 XML em uma linha só, UTF-8, com `<?OFX ...?>` |
| `cartao-sgml.ofx` | Cartão (`CCSTMTRS`) sem `BANKID`; cabeçalho com `ENCODING:1252` (valor fora da norma) |
| `conta-sgml-sem-fechamento.ofx` | SGML sem nenhum `</STMTTRN>`: o último lançamento só termina no `</BANKTRANLIST>`, antes do `LEDGERBAL`. Escrita em 2026-11-09 (auditoria A7) |

`esperado.json` traz, por arquivo, a contagem, a soma em centavos, o saldo final (`LEDGERBAL`), o
namespace e a primeira linha. Foi calculado à mão a partir dos valores escritos, não pela saída do
leitor.

## Conferência pendente

Estas fixtures não vieram de arquivos reais. A conferência do leitor com os arquivos reais do
Inter e do BB fica para depois da 0.2 (fixtures bancárias anonimizadas).
