# PDFs sintéticos

Origem: linhas das fixtures sintéticas do repositório, em especial o Account
Statement da DriveWealth (R15 §10.7). Gerador criado em 28/10/2026 para V-8 e
reutilização pela 1.5. Nomes, contas e valores já são fictícios; nenhum documento
do dono é aberto. Os PDFs são gerados em diretórios temporários dos testes.

`linhas_inter()` (03/11/2026) gera uma fatura Inter inteiramente inventada,
com resumo, limites, mínimo, encargos, cabeçalhos repetidos, páginas explícitas,
descrição quebrada, compras iguais legítimas e seção futura excluída. São 117
linhas atuais: 47 parcelas de R$ 1,00, 61 compras de R$ 2,00, seis IOFs de
R$ 0,10, dois estornos (R$ 0,50 e R$ 0,30) e um pagamento anterior de R$ 80,00.
O total atual independente é R$ 168,80; o pagamento fica fora dessa soma.
Uma compra informa USD 1,00 e cotação 2,0000. Competência e fechamento não são
informados; o corte futuro não os preenche. Nenhum identificador, comerciante,
valor ou metadado privado foi copiado. Não há PDF binário versionado.
