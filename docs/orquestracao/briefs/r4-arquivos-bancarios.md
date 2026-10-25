# Brief R4 — Pesquisa: arquivos bancários (OFX, CSV, XLSX e PDF de fatura)

Leia antes:
1. `docs/orquestracao/contexto-comum.md`
2. `docs/research/01-financas.md` §3.1–3.2 (o que já se sabe sobre formatos por banco)
3. `docs/plan/01-product-brief.md` (F-11 a F-14, F-19)

## Saída (único arquivo)

`docs/research/06-arquivos-bancarios.md`

## Pergunta que o documento responde

Como ler com confiança os arquivos que os bancos brasileiros entregam, quais bibliotecas e
projetos abertos já resolvem parte disso, e como testar sem expor dados reais?

## Conteúdo obrigatório

1. Resumo (até 10 linhas) com a recomendação de bibliotecas e de estratégia.
2. **Por banco** (Nubank, Itaú, Bradesco, Banco do Brasil, Santander, Inter, C6, BTG, XP,
   Mercado Pago, PicPay): para conta e para cartão, quais arquivos dá para baixar (OFX, CSV, XLSX,
   PDF), onde no app ou no internet banking, período máximo, campos que vêm, peculiaridades
   (encoding, separador decimal, data, sinal, descrição truncada, FITID estável ou não, parcela
   na descrição). Marque verificado/inferido.
3. **OFX**: versões (1.x SGML e 2.x XML), bibliotecas Python (ofxtools, ofxparse e outras):
   licença, manutenção, suporte a SGML "sujo" dos bancos BR, encoding; recomendação.
4. **CSV e XLSX**: padrão de "perfil por banco" (inspirado no `.rules` do hledger): campos do
   perfil, detecção de encoding e separador; bibliotecas (csv da stdlib, openpyxl); recomendação.
5. **PDF de fatura**: técnicas (texto com posição via pdfplumber/pdfminer, tabelas via camelot/
   tabula, OCR só como último recurso), como detectar parcelas ("03/10"), compras internacionais
   (valor em US$, cotação, IOF), estornos, créditos, anuidade, encargos; projetos abertos no GitHub
   que leem faturas de bancos brasileiros (nome, link, licença, último commit, abordagem, qualidade).
6. **Fixtures e privacidade**: como anonimizar extratos e faturas reais para testes (mantendo a
   estrutura), o que nunca entra no repositório, como validar um leitor novo (teste dourado com
   total da fatura batendo com o somatório).
7. **Recomendação**: bibliotecas escolhidas, arquitetura do leitor (detector de banco → perfil →
   normalização → pré-visualização), ordem de implementação por banco, riscos.
8. Fontes com URL e data de acesso.

## Restrições

- Pesquisa e documento apenas; não baixe extratos reais de ninguém, não instale bibliotecas.
- Sem commits; repositórios irmãos somente leitura.

## Aceite observável

- O arquivo cobre as 8 seções; a tabela por banco tem os 11 bancos.
- Pelo menos 5 projetos abertos avaliados na seção 5, com licença e data do último commit.
- Cada fato de terceiro com fonte; o que não foi verificado está marcado como inferido.
