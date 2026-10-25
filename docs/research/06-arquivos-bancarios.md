# R4 — Arquivos bancários brasileiros: OFX, CSV, XLSX e PDF de fatura

## 1. Resumo

- **Extrato da conta: OFX resolve quase tudo.** Itaú, Bradesco, BB e Santander dão OFX ("Money 2000") só no internet banking pelo computador, com cerca de 60 dias de histórico. Nubank e Inter mandam OFX/CSV pelo app. C6, BTG, XP, Mercado Pago e PicPay **não** dão OFX para pessoa física: conta em PDF, CSV ou XLSX.
- **Fatura do cartão: prefira o arquivo estruturado quando existir.** Nubank (CSV/OFX), C6 (CSV/XLSX com senha) e XP (CSV) exportam a fatura em formato estruturado; o Itaú exporta só a fatura aberta em Excel. Nos outros bancos, e no Itaú depois do fechamento, só existe PDF.
- **OFX:** escreva um leitor próprio e pequeno, só com a biblioteca padrão, tolerante a SGML sem fechamento, cp1252 e vírgula decimal. Use o `ofx-br` (MIT) como referência e fonte de casos de teste. `ofxparse` está parado desde 2021 e quebra com o cabeçalho dos bancos BR; `ofxtools` é ativo, mas GPL e mais estrito.
- **CSV/XLSX:** `csv` da stdlib + `openpyxl`, com um **perfil por banco** inspirado no `.rules` do hledger. Encoding: tente UTF-8 (com BOM), senão cp1252. Não precisa de biblioteca de detecção.
- **PDF de fatura:** `pdfplumber` (MIT) com palavras e coordenadas, um leitor por banco e layout. Sem Camelot, sem Tabula (Java), sem PyMuPDF (AGPL), sem OCR no MVP.
- **Não há biblioteca madura que leia faturas brasileiras.** Os projetos abertos são scripts pequenos de um banco cada. Servem de referência de técnica (Itaú: colunas por posição x; pular "próximas faturas"), não de dependência.
- **Teste dourado obrigatório:** cada leitor confere a soma dos lançamentos com o total impresso na fatura e falha se não bater. Arquivos reais **nunca** entram no repositório.

## Como ler este documento

Pesquisa para o TomorrowPath. Data de acesso de todas as fontes: **2026-10-24**.
Legenda: **V** = verificado (li a página, o código ou a API do GitHub); **V\*** = só pelo trecho da
busca, ou a página bloqueou a leitura (403); **I** = inferido (dedução minha ou conhecimento
geral não conferido). Os códigos `[Bn]`, `[Pn]`, `[Ln]` apontam para a seção 8.
Este documento complementa `01-financas.md` §3.1–3.2 e corrige parte dela (ver nota no fim da seção 2).

## 2. Por banco

Aviso: quase nenhuma página oficial dos bancos descreve colunas, encoding ou tags. Esses detalhes
vêm de projetos no GitHub e de centrais de ajuda de softwares contábeis, várias escritas para conta
PJ. Os menus mudam. Confirme cada banco com um arquivo real antes de fixar um leitor.

### 2.1 Tabela

| Banco | Conta: arquivos e onde | Conta: período | Cartão: arquivos e onde | Peculiaridades conhecidas |
|---|---|---|---|---|
| **Nubank** | PDF, CSV, OFX por e-mail. App: Conta → "Pedir extrato" → período → "Exportar extrato" (V [B1]; V\* [B2]) | Mês atual, anterior ou intervalo; máximo não informado (V [B1]) | **CSV, OFX ou PDF** por e-mail: fatura → botão compartilhar (V\* [B3]). Conflito: só fatura fechada ou também aberta (V\* [B3]) | CSV da fatura `date,title,amount` (V [B5]); compras positivas e pagamentos negativos (V\* [B5][B6]); data do arquivo no nome (V [B5]). PDF sem ano nas datas e IOF em linha separada (V [P6]). "ID do Nubank não é único" em um importador (V\* [B7]). Acentos quebram ao abrir o CSV no Google Sheets (V [B4]) |
| **Itaú** | OFX ("OFX / Money 2000") e Excel, só no internet banking pelo computador: Conta corrente → extrato por período → "Salvar em outros formatos" (V [B8]); "não é possível pelo aplicativo" (V [B9]) | ~60 dias (V\* [B10]) | **Excel só da fatura aberta**; depois do fechamento, só PDF; OFX da fatura "ainda não está disponível" (V\* [B11]) | PDF da fatura em **duas colunas** por página; seção "Compras parceladas - próximas faturas" deve ser ignorada; "Dólar de Conversão" e "Repasse de IOF" (V [P1][P7][P8]). BALAMT sem separador decimal relatado em issue (V [L7], sem confirmação do banco). Pix em 3 linhas no OFX, relato não testado (V [L9]) |
| **Bradesco** | OFX ("OFX (Money 2000 em diante)"): Saldos e extratos → extrato → "Salvar como arquivo" (V [B9]) | 60 dias; evite o dia atual (V\* [B12]) | **Só PDF** documentado: app → Cartões → Fatura → "Ver em PDF" (V [B13]) | Nada específico encontrado |
| **Banco do Brasil** | CSV e OFX ("Money 2000+ (ofx)") só no internet banking pelo computador, não no app (V [B14][B9]) | ~60 dias (V [B9]) | Nada encontrado para o Ourocard | Rótulos do OFX divergem entre fontes ("Money 2000+" × "Money 100/102") (V\* [B15]). Colunas do CSV não confirmadas |
| **Santander** | OFX ("Money 2000 ou superior") e Excel: Conta corrente → Extrato (Money) → Exportar (V [B16][B9], passo a passo de PJ) | Não confirmado | PDF, impressão ou e-mail (chat "Fatura por email") (V\* [B17]); OFX só por extensão de terceiros de 2022 (V\* [B18]) | OFX com **vírgula e ponto decimais misturados** em `TRNAMT` (V [L3], arquivo de 2015) |
| **Inter** | PDF, CSV, OFX no app (Saldo → "Enviar por e-mail") e no internet banking (Extrato → Exportar) (V [B19]) | **Até 2 anos** por exportação (V [B19]) | PDF dos últimos 12 meses: Cartões → fatura → "Exportar fatura" (V [B19]). CSV/OFX: usuários dizem que foi retirado (V\* [B20]) | CSV com linhas de metadados antes do cabeçalho `Data Lançamento;Histórico;Descrição;Valor;Saldo` (V [B21]); `;`, `dd/mm/aaaa`, vírgula decimal (V\* [B22]). OFX declara `ENCODING:1252`, que derruba o `ofxparse` (V [L9], relato) |
| **C6** | **PDF** por e-mail, com senha = 4 últimos dígitos do cartão físico (V\* [B23]). OFX/Excel só PJ (V\* [B24]) | Até 180 dias por pedido (V\* [B23]) | **PDF, CSV, XLSX** da fatura fechada: Cartões → "Baixar Fatura"; senha = **6 primeiros dígitos do CPF** (V [B25]) | CSV da fatura com colunas de parcela ("Única" ou "n/N"), "Valor (em US$)", "Cotação (em R$)", "Valor (em R$)" (V [P5]). Linha "ANUIDADE DIFERENCIADA" (V [P5]). Tipo de proteção do CSV (ZIP?) não documentado (I) |
| **BTG** | PDF ou Excel: Menu → Conta → compartilhar ao lado de "Extrato" (V\* [B26]; V [B27]) | 30, 60 ou 90 dias (V [B27]) | "Baixar fatura" só da fatura fechada, "escolher o formato" (V\* [B28]); Reclame Aqui diz que só sai PDF (V\* [B29]). **Conflito** | Excel pode ser **xlsx com extensão .xls**; colunas por posição (B data `dd/mm/aaaa HH:MM`, D tipo, G descrição, K valor com sinal); linhas "Saldo Diário" no meio (V [B30]) |
| **XP** | Web: Extrato → mês → PDF ou Excel (V\* [B31], sem data). App: formato não confirmado | Não encontrado | **CSV pelo app**, `FaturaAAAA-MM-DD.csv`, cabeçalho `Data;Estabelecimento;Portador;Valor;Parcela`, valor `R$ 1.315,98`, pagamento anterior em linha negativa (V [B32], 10/2026). Em 2022 era .xls (V [B33]) | Coluna `Portador` separa titular e adicionais (V [B32]) |
| **Mercado Pago** | PDF, XLSX ou CSV: Saldos e extratos → Consultar transações → "Gerar extrato da conta" (V\* [B34]) | Não confirmado para o Brasil | **PDF** só da fatura fechada (V\* [B35]; V [B36]) | **Layout do CSV mudou em set–out/2026 com o mesmo nome de arquivo**: antes, dois blocos com `;`, data `DD-MM-AAAA` e vírgula decimal; depois, ~70 colunas, data ISO e ponto decimal (V [B37]). Parcelas "1/5" na fatura (V [B36]) |
| **PicPay** | PDF ou CSV: Ver extrato → "Baixar extrato" → "Gerar novo extrato"; também por e-mail (V [B38]). Sem OFX para PF (V [B39]) | PDF a partir de 2025 (V [B38]) | Fatura no app e por e-mail; formato não confirmado (V\* [B40]); provavelmente PDF (I) | CSV em UTF-8 **com BOM**, vírgula, mais novo primeiro, sem coluna de ID; valor `−R$ 1.234,56` com o **menos tipográfico U+2212** (V [B39]) |

### 2.2 Notas por banco

- **Nubank.** É o único grande banco com fatura em CSV/OFX confirmada pelo próprio banco, ainda que só em trecho de resposta no Reclame Aqui (V\* [B3]). O site web, que exportava OFX/CSV da fatura desde 2018, saiu do ar (V\* [B3]). Há relatos de meses faltando nos arquivos enviados por e-mail (V\* [B3]). Colunas do CSV da **conta**: não confirmadas. O leitor deve detectar pelo cabeçalho.
- **Itaú.** Para a fatura: exporte o Excel **antes** do fechamento ou leia o PDF depois. É o banco com mais leitores de PDF abertos (seção 5), o que facilita. O OFX da conta é o caminho mais seguro.
- **Bradesco, BB, Santander.** OFX da conta pelo computador, com 60 dias. Na fatura, nenhum formato estruturado confirmado, então PDF.
- **Inter.** O melhor para a conta (2 anos, três formatos, pelo app). Fatura: PDF.
- **C6.** Fatura estruturada (CSV/XLSX) com colunas de parcela e dólar. É o melhor arquivo de fatura entre os onze, mas exige a senha. Conta só em PDF.
- **BTG.** Conta em Excel com layout por posição. Fatura incerta: confirme com o arquivo real.
- **XP.** Fatura em CSV com coluna de parcela separada. A conta XP é de investimento; o extrato tem pouco valor para o MVP (I).
- **Mercado Pago.** O caso que prova o risco: o layout mudou sem aviso. O detector tem que olhar o cabeçalho, não o nome do arquivo.
- **PicPay.** O CSV é simples, mas sem ID: dedupe por data + hora + valor + descrição (I).

**Correções em relação a `01-financas.md` §3.1** (fontes acima): a fatura do Nubank sai também em CSV/OFX, não só em PDF; o Itaú exporta a fatura aberta em Excel; o C6 exporta a fatura em CSV/XLSX, não só em PDF; o Inter exporta a conta em até 2 anos.

### 2.3 Lacunas (não verificado)

- Estabilidade do FITID entre duas exportações do mesmo período, em qualquer banco.
- Versão exata do OFX por banco. Provavelmente OFX 1.02 SGML (`OFXHEADER:100`, `VERSION:102`, `CHARSET:1252`) (I).
- Colunas do CSV da conta Nubank, do CSV do BB, do Excel da fatura Itaú e do CSV/XLSX da fatura C6.
- Formatos do "Baixar fatura" do BTG, formato da fatura PicPay, limite de período do Mercado Pago no Brasil.
- Se os PDFs de fatura de Itaú, Bradesco, BB, Santander, Inter e Nubank têm senha. Nada encontrado.

## 3. OFX

### 3.1 Versões

| Versão | Formato | Nos bancos BR |
|---|---|---|
| 1.x (1.02, 1.03, 1.6) | SGML: cabeçalho em texto `CHAVE:VALOR`, tags-folha **sem fechamento** (`<TRNAMT>-12.80`) | É o que os bancos geram com a opção "Money 2000" (I, coerente com [L3][L8]) |
| 2.x (2.0.2, 2.2) | XML bem formado, com `<?OFX ...?>` | Raro aqui. Um banco estrangeiro gera 2.0.2 numa linha só e quebrou o `ofxtools` em 2025 (V [L4]) |

Problemas reais de arquivos brasileiros:

| Problema | Exemplo | Fonte |
|---|---|---|
| Cabeçalho contraditório | `ENCODING:USASCII` + `CHARSET:1252`; bytes em cp1252 | V [L8] |
| `ENCODING:1252` (valor fora da especificação) | `ofxparse` lança `UnboundLocalError` (Inter, Itaú) | V [L9], relato do autor |
| Vírgula decimal, às vezes misturada com ponto | `<TRNAMT> -200,00` ao lado de `-12.80` (Santander) | V [L3] |
| Saldo sem separador decimal | `BALAMT` = `12345` querendo dizer 123,45 (Itaú) | V [L7], relato não confirmado |
| Fuso no formato `[-3:GMT]` | `<DTPOSTED>20150706000000[-3:GMT]` | V [L3] |
| FITID instável ou repetido | Banco gera FITID novo a cada download; outro repete FITID em lançamentos diferentes. KMyMoney passou a usar hash de conteúdo | V\* [L23][L24], bancos estrangeiros |
| Descrição truncada no `MEMO` | `DEBITO VISA ELECTRON BRASIL 05/07 CAFE ALBRECHT L` | V [L3] |

### 3.2 Bibliotecas Python

| Biblioteca | Licença | Manutenção | SGML "sujo" BR | Encoding | Veredito |
|---|---|---|---|---|---|
| **ofxtools** [L1][L2] | **GPL-3.0+** (V, arquivo LICENSE) | Ativa: último push 2026-10-24, versão 1.1.1 de 2026-06-12 (V [L14]) | Parser próprio que **valida contra a especificação** na conversão (V [L2]); aceita vírgula decimal desde 2015 (V [L3]). Arquivos fora da especificação podem ser rejeitados (V\*, opinião do autor do `ofx-br` [L8]) | Segue o cabeçalho (V\* [L8]) | Bom, mas estrito e GPL. Faz muito mais do que precisamos (download direto de bancos americanos) |
| **ofxparse** [L5] | MIT | **Parada**: último commit e versão 0.21 em 2021-05-31 (V) | Tolerante (usa BeautifulSoup) (V\* [L8]) | Issues abertas de encoding: `cpNONE`, `8859-1`, UTF-8 (V [L6]); quebra com `ENCODING:1252` (V [L9]) | Não use. Exigiria remendos que ninguém mantém |
| **ofx-br** [L8] | MIT | Nova: criada em 2026-07, último push 2026-09-22, 0 estrelas, um autor (V) | Feita para isso: SGML sem fechamento, vírgula decimal, valor entre parênteses, com testes por caso (V) | Lê `CHARSET`, com fallback cp1252 (V) | **Melhor referência.** Zero dependências. Jovem demais para virar dependência sem cópia local |
| **ofxstatement** [L10] | GPL-3.0 | Ativa (push 2026-08) | — | — | Faz o caminho inverso (converte para OFX). Nenhum plugin de banco brasileiro (V). Fora |

**Recomendação OFX:** um leitor próprio de ~150 linhas na biblioteca padrão. O subconjunto que
importa é pequeno: cabeçalho, `BANKID`/`ACCTID`, `STMTTRN` (`TRNTYPE`, `DTPOSTED`, `TRNAMT`,
`FITID`, `MEMO`/`NAME`, `CHECKNUM`) e `LEDGERBAL`. Cada peculiaridade brasileira precisa de
tratamento explícito e testado de qualquer jeito. Os casos de teste do `ofx-br` (MIT) podem ser
copiados com crédito. Se o leitor próprio ficar maior do que isso, troque por uma cópia fixada do
`ofx-br`. Regras do leitor (I, derivadas das fontes acima):

1. Ler bytes. Decodificar como UTF-8 estrito; se falhar, cp1252. Ignorar o que o cabeçalho diz sobre encoding.
2. Separar cabeçalho e corpo pelo primeiro `<OFX>`. Aceitar SGML e XML com o mesmo extrator (regex por tag, fechamento opcional).
3. Valor: tirar espaços, aceitar `,` ou `.` como decimal (o último separador é o decimal), parênteses como negativo. Guardar como `Decimal`, nunca `float`.
4. Data: `AAAAMMDD[HHMMSS[.xxx]][fuso]`. Guardar só a data local; o fuso dos bancos BR não é confiável (I).
5. Dedupe: FITID + conta como primeira chave; **chave de conteúdo** (data, valor, descrição normalizada, ordem no dia) como segunda, porque o FITID pode mudar ou repetir (alinhado com F-11).

## 4. CSV e XLSX

### 4.1 Perfil por banco

O hledger resolve CSV com um arquivo `.rules` por fonte. As diretivas são `source`, `encoding`,
`separator`, `skip`, `date-format`, `decimal-mark`, `newest-first`, `fields`, atribuições
(`amount-in`/`amount-out`, `description`...), blocos `if` e `include` (V [L11]). O `hledger import` é
idempotente: guarda a data do último lançamento importado em `.latest.ARQUIVO.csv`. Isso só
funciona se os lançamentos novos vierem sempre no fim do arquivo (V [L11]).

Proposta de perfil para o TomorrowPath (I, inspirado em [L11]), um arquivo por banco e formato:

| Campo | Exemplo (Inter, conta) | Para quê |
|---|---|---|
| `id`, `banco`, `tipo` | `inter-conta-csv`, `077`, `conta` | Identificação |
| `detectar` | cabeçalho contém `Data Lançamento;Histórico;Descrição;Valor;Saldo` | O detector escolhe o perfil pelo conteúdo, nunca pelo nome do arquivo |
| `encoding` | `auto` (UTF-8 com BOM → cp1252) | — |
| `separador` | `;` | — |
| `pular_ate` | linha que bate com o cabeçalho | Inter, Mercado Pago e BTG têm linhas de resumo antes da tabela |
| `ignorar_se` | descrição = `Saldo Diário` | BTG |
| `colunas` | `data=0`, `historico=1`, `descricao=2`, `valor=3`, `saldo=4` (por nome ou posição) | BTG só por posição |
| `formato_data` | `%d/%m/%Y` | Mercado Pago: `%d-%m-%Y`, depois ISO |
| `decimal` | `,` (milhar `.`) | Mercado Pago novo usa `.` |
| `sinal` | `natural` · `invertido` · `colunas_debito_credito` | Fatura Nubank: compras positivas → `invertido` |
| `limpar_valor` | remover `R$`, espaços; trocar `−` (U+2212) por `-` | PicPay, XP |
| `parcela` | coluna `Parcela` ou regex na descrição | C6, XP |
| `moeda_original` | colunas `Valor (em US$)`, `Cotação (em R$)` | C6 |
| `ordem` | `mais_novo_primeiro` | PicPay; serve para numerar lançamentos iguais no mesmo dia |
| `chave_dedupe` | `id` se houver; senão `data+valor+descricao+ocorrencia` | PicPay não tem ID |
| `exemplo` | caminho do fixture sintético | Todo perfil vem com um teste |

Formato do perfil: TOML ou JSON no repositório, porque é dado e não código (I). Perfis novos
podem ser criados pela tela de mapeamento da F-12 e salvos depois do teste.

### 4.2 Detecção de encoding e separador

- **Encoding:** UTF-8 estrito (`utf-8-sig` tira o BOM do PicPay); se der erro, cp1252. Os bancos BR usam cp1252 (V [B9]). Bibliotecas de detecção (`charset-normalizer`, MIT; `chardet`) acertam ~98–99% nos testes do próprio projeto, mas o README avisa que conteúdo curto engana a detecção (V [L13]). Com só dois candidatos reais, a regra fixa é mais previsível (I).
- **Separador:** vem do perfil. Para arquivo desconhecido, `csv.Sniffer().sniff(amostra, delimiters=";,\t")`. Em empate, ele prefere `,` antes de `;` (V [L12]); com vírgula decimal, isso pode errar. Confirme na pré-visualização. `has_header` é "uma heurística grosseira" segundo a própria documentação (V [L12]): não use.
- Abrir sempre com `newline=''` (V [L12]).

### 4.3 Bibliotecas

| Biblioteca | Licença | Situação | Uso |
|---|---|---|---|
| `csv` (stdlib) | PSF | — | Todos os CSV |
| **openpyxl** | MIT | Versão 3.1.5 de 2024-06-28 (V [L14]); madura, sem release recente | `.xlsx` (C6, Itaú, Santander, BTG, Mercado Pago). Modo `read_only=True` |
| python-calamine | MIT | Ativa, push 2026-10-23 (V [L16]) | Só se aparecer `.xls` antigo de verdade (XP em 2022). Lê xls, xlsx e ods |
| xlrd | BSD (I) | Versão 2.0.2 de 2025-06; o próprio repositório diz "use openpyxl" (V [L17]) | Não usar |

Detectar o tipo real pelos primeiros bytes: `PK` = xlsx (zip), `D0 CF 11 E0` = xls antigo (I).
O BTG grava xlsx com extensão `.xls` (V [B30]).

**Recomendação:** `csv` + `openpyxl` e nada mais no MVP.

## 5. PDF de fatura

### 5.1 Técnicas, da preferida para a última

| Técnica | Biblioteca | Licença | Quando usar |
|---|---|---|---|
| **Palavras com posição** (x0, top) e recorte de regiões | **pdfplumber** (sobre pdfminer.six) | MIT (V [L18]) | **Padrão.** Agrupar palavras por linha (`top`), separar colunas por faixas de x, máquina de estados por seção. Aceita `password` (V [L18]) |
| Texto com layout (`extract_text(layout=True)`) + regex | pdfplumber | MIT | Faturas de uma coluna. O README chama o modo de "experimental" (V [L18]) |
| Tabelas (`lattice` com linhas; `stream`/`network` por alinhamento) | Camelot 2.0 | MIT; backend padrão pdfium, sem dependência de sistema (V [L19]) | Só se uma fatura tiver grade desenhada. Nenhum projeto BR avaliado precisou |
| Tabelas | tabula-py | MIT; exige Java 8+ (V [L20]) | Não. Java no Windows só para isso não compensa |
| Texto e redação | PyMuPDF | **AGPL-3.0** (V [L21]) | Não no app. Ok como ferramenta local de anonimização, fora do produto (I) |
| OCR | Tesseract, rapidocr | — | Último recurso, só para PDF escaneado ou print de tela. pdfplumber "funciona melhor com PDFs gerados por máquina" (V [L18]); faturas de banco são geradas por máquina (I) |

O pdfplumber não faz OCR (V [L18]).

### 5.2 Como reconhecer cada tipo de linha

| Situação | Como aparece | Regra do leitor |
|---|---|---|
| **Parcela** | `03/10` no fim da descrição (Itaú) (V [P2]); `Parcela 3/10` (I); coluna `Parcela` com `Única` ou `n/N` (C6, XP) (V [P5][B32]); `1/5` (Mercado Pago) (V [B36]) | Regex **ancorada no fim da descrição**: `\b(\d{1,2})\s*/\s*(\d{1,2})$`, com `1 ≤ n ≤ N` (I). Cuidado com datas na descrição, como `05/07` no meio do texto (V [L3]). Guardar `parcela_atual`, `parcelas_total` e a descrição sem o sufixo, para agrupar a compra parcelada |
| **Parcelas futuras** | Seção "Compras parceladas - próximas faturas" (Itaú) | **Não** contar no total desta fatura (V [P1][P7][P8]). Dá para guardar como compromisso futuro (F-18) (I) |
| **Compra internacional** | Seção "Lançamentos internacionais" com valor em US$ e em R$, linha "Dólar de Conversão" (Itaú) (V [P1][P2]); colunas US$, cotação, R$ (C6) (V [P5]) | Guardar valor original, moeda, cotação e valor em BRL. O valor em BRL da fatura é a verdade |
| **IOF** | Linha "Repasse de IOF em R$" sem data (Itaú) (V [P2][P7]); `IOF de "X"` (Nubank) (V [P6]). Alíquota de 3,5% desde 2025 (V\*, `01-financas.md` S45) | Lançamento próprio do tipo `iof`, ligado à compra quando o nome bater. Sem data: usar a data de fechamento (I) |
| **Estorno / crédito** | Valor negativo ou marcado com sinal antes de `R$` (V [P2][P4]) | Tipo `estorno`; reduz o gasto da categoria; não é receita. O billie-project **descarta** negativos, e o total deixa de bater (V [P3]): não repetir |
| **Pagamento da fatura** | "Pagamento efetuado/recebido" negativo (XP, Nubank) (V [B32]; V\* [B5]) | Tipo `pagamento`; vira transferência conta → cartão, nunca gasto |
| **Anuidade** | "ANUIDADE DIFERENCIADA" (C6) (V [P5]); às vezes parcelada (I) | Tipo `tarifa` |
| **Encargos** | Juros, multa, mora, "encargos de financiamento" (I, nomes não conferidos) | Tipo `encargo`; destaque na revisão |
| **Ano da compra** | Linhas sem ano (Nubank, Itaú) (V [P6][P1]) | Mês maior que o mês de emissão = ano anterior (V [P1][P2]). Nunca usar a data de hoje: dois projetos erram na virada do ano por isso (V [P3][P4]) |
| **Vários cartões na mesma fatura** | Titular e adicionais em blocos separados (Itaú) (V [P8]); coluna `Portador` (XP) (V [B32]) | Guardar o portador; somar todos no total |

### 5.3 Projetos abertos que leem faturas e extratos brasileiros

"Último commit" = data do commit mais recente pela API do GitHub; licença pela API (`spdx_id`). Tudo **V** em 2026-10-24, salvo indicação.

| # | Projeto | Licença | Último commit | ★ | Bancos / formatos | Abordagem | Qualidade |
|---|---|---|---|---|---|---|---|
| P1 | [gmega/parser-fatura-itau](https://github.com/gmega/parser-fatura-itau) | **sem licença** | 2026-05-29 | 0 | Itaú fatura PDF + OFX → CSV | pdfplumber `extract_words`, corte de colunas em x=350, linhas por `top`, máquina de estados por seção | Testes pytest e CI; documenta limitações. **A melhor técnica para Itaú.** Só leitura de ideias: sem licença = todos os direitos reservados |
| P2 | [gabrielbf7/pdf-statement-extractor](https://github.com/gabrielbf7/pdf-statement-extractor) | MIT | 2026-10-23 | 0 | Fatura PDF (layout Itaú, I) → Excel | pdfplumber + regex por seção; PyMuPDF para tarjar dados pessoais | Testes, PDF fictício de exemplo, **confere a soma com os totais impressos e falha se não bater**. Campos de parcela, BRL, USD e tipo (compra, estorno, internacional, tarifa) |
| P3 | [eduardoteranisi/billie-project](https://github.com/eduardoteranisi/billie-project) | MIT | 2026-10-23 | 1 | Fatura PDF Nubank, XP/Rico, Santander; extrato Nubank/Santander/XP; CSV | TypeScript; pdfjs com texto posicionado → linhas → roteador por banco → regex por banco | Testes e CI; fixtures sintéticas no CI e PDFs reais só fora do repositório. **Descarta estornos** e usa a data de hoje para o ano |
| P4 | [Brenezes/fatura-extractor](https://github.com/Brenezes/fatura-extractor) | MIT | 2026-07-15 | 1 | Itaú fatura PDF → CSV | PyMuPDF + Tabula (Java) + regex; coordenadas por banco em YAML | CI com lint e pandera; um commit só; fixtures citadas mas ausentes; ano errado nos internacionais |
| P5 | [danilopopeye/c6bank-transactions](https://github.com/danilopopeye/c6bank-transactions) | GPL-3.0 | 2026-04-02 | 3 | C6: fatura CSV, extrato PDF, prints do app → QIF/CSV | Go; CSV direto, PDF com regex, OCR Tesseract nos prints | Testes e fixtures em `testdata/`. Melhor fonte sobre o CSV oficial da fatura C6 |
| P6 | [turicas/nubank-to-csv](https://github.com/turicas/nubank-to-csv) | GPL-3.0 | 2016-09-07 | 54 | Nubank fatura PDF → CSV | `pdftohtml` (poppler) + lxml | Parado desde 2016; layout provavelmente mudou (I). Soma o IOF à compra de origem |
| P7 | [fdiaspp/extrator-fatura-itau](https://github.com/fdiaspp/extrator-fatura-itau) | **sem licença** | 2026-10-13 | 10 | Itaú fatura PDF → CSV | pypdf com `visitor_text` (x/y), faixas de x fixas | `test.py` e Docker. Corta "próximas faturas"; IOF com data fixa no dia 15 |
| P8 | [joaopenedo/Fatura-Itau-PDF-to-CSV](https://github.com/joaopenedo/Fatura-Itau-PDF-to-CSV) | **sem licença** | 2025-08-13 | 3 | Itaú fatura PDF → CSV | pdfplumber texto + regex por bloco | Sem testes. Trata vários cartões e variações de "Repasse de IOF" |
| P9 | [cakira/extratonupdf](https://github.com/cakira/extratonupdf) | MPL-2.0 | 2025-04-04 | 0 | Nubank fatura PDF | PyMuPDF + regex; categoria pelo hash dos ícones do PDF | Um arquivo, sem testes. Ideia curiosa, frágil |
| P10 | [chiarelli-dev/ofx-br](https://github.com/chiarelli-dev/ofx-br) | MIT | 2026-09-22 | 0 | OFX de bancos BR | Parser SGML próprio, sem dependências | CI e um fixture por problema. Não lê PDF. Ver seção 3 |
| P11 | [DNL-22/OFX-Converter](https://github.com/DNL-22/OFX-Converter) | Elastic License 2.0 (README; API diz NOASSERTION) — **não é open source OSI** | 2026-06-30 | 0 | Extrato de conta PDF: BB, Bradesco, Santander, BTG, Mercado Pago, Itaú → OFX | PyMuPDF + regex, uma função por banco | 1.600 linhas num arquivo, sem testes. Só para consultar layouts de extrato |
| P12 | [andreroggeri/pynubank](https://github.com/andreroggeri/pynubank) | MIT | 2025-01-26 | 1197 | Nubank via API privada | **Login no banco** | **Inutilizável**: exige credenciais e está "descontinuado" desde ago/2023 |

Também vistos e descartados: [benjamin-awd/monopoly](https://github.com/benjamin-awd/monopoly)
(AGPL-3.0, 429 ★, nenhum banco brasileiro); [rubensflinco/nubank-ofx](https://github.com/rubensflinco/nubank-ofx)
(MIT, extensão que depende da sessão logada); [gesleyelois/convert_pdf_to_ofx](https://github.com/gesleyelois/convert_pdf_to_ofx)
(README diz MIT, mas não há arquivo de licença; sem testes); [luannamorim/mcp-forge](https://github.com/luannamorim/mcp-forge)
(MIT; README útil sobre peculiaridades de OFX BR, mas os ajustes por banco ainda são esboço "à espera de amostras") (V).

O que aprender com eles:
1. **Itaú:** colunas por posição x e máquina de estados por seção (P1, P7). Texto corrido mistura as duas colunas.
2. **Conferência de totais** (P2): é a melhor ideia do conjunto, e só um projeto faz.
3. **Roteador por banco + um módulo por layout** (P3): a mesma arquitetura recomendada na seção 7.
4. **Ano da compra pela data de emissão**, nunca pela data de hoje (P1, P2 × P3, P4).
5. **Licença:** P1, P7 e P8 não têm licença; P5 e P6 são GPL; P11 não é open source. Copiar código só de MIT (P2, P3, P4, P10), com crédito.

## 6. Fixtures e privacidade

### 6.1 O que nunca entra no repositório

- Nenhum PDF, OFX, CSV ou XLSX real, nem "anonimizado à mão".
- CPF, nome, endereço, número de conta e agência, número de cartão (inclusive os 4 últimos dígitos), chave Pix, código de barras ou linha digitável, CNPJ de pessoa, e-mail, telefone.
- Senhas de arquivo (C6: CPF e cartão). O app pede a senha na hora e não grava (I).
- Saída de depuração de leitor rodado em arquivo real (logs, dumps de palavras).

### 6.2 Três camadas de fixture

| Camada | O que é | Onde fica | Como nasce |
|---|---|---|---|
| **1. Sintético** | OFX e CSV escritos à mão com cada peculiaridade (cp1252, vírgula decimal, BOM, U+2212, linhas de resumo, FITID repetido) | Repositório | Texto puro, fácil de manter. Os casos do `ofx-br` (MIT) servem de ponto de partida |
| **2. Representação intermediária anonimizada** | Para PDF: o JSON de palavras com posição (`text`, `x0`, `top`, página) que o pdfplumber extrai, já anonimizado | Repositório | Script local lê o PDF real, extrai as palavras, troca nomes e números identificadores por valores falsos com o mesmo tamanho e formato, e grava o JSON. O leitor é testado a partir dessas palavras, não do PDF (I) |
| **3. Corpus real** | Os arquivos de verdade | **Fora** do repositório, por exemplo `%USERPROFILE%\TomorrowPath-amostras\`, nunca dentro da árvore do git | O billie-project faz o mesmo: sintético no CI e reais só localmente (V [P3]) |

Por que a camada 2 (I): tarjar PDF de verdade é difícil sem PyMuPDF (AGPL), e um PDF tarjado
ainda pode guardar texto oculto. O leitor de fatura trabalha sobre palavras e coordenadas, então
testar a partir delas cobre a lógica que importa. O passo "PDF → palavras" é do pdfplumber e não
precisa de teste nosso.

Regras de anonimização da camada 2 (I):
- Substituir nomes de pessoa e de estabelecimento por um dicionário fixo (`MERCADO A`, `RESTAURANTE B`), mantendo palavras que o leitor usa (`IOF`, `ESTORNO`, `PAGAMENTO`, `ANUIDADE`) e o sufixo de parcela.
- Trocar dígitos de CPF, conta e cartão por dígitos falsos com o mesmo formato.
- Valores: manter os reais ou multiplicar todos por um fator e **recalcular os totais impressos**, para o teste de soma continuar válido.
- Guardar no JSON o banco, o layout e a data do layout (ex.: `itau-fatura-2026-10`), para saber quando o banco mudou.

Guarda automática (I): um teste que varre `tests/fixtures/` procurando padrões de CPF
(`\d{3}\.?\d{3}\.?\d{3}-?\d{2}`), 16 dígitos seguidos e PDFs. Se achar, o teste falha. Mais um
`.gitignore` para `*.pdf`, `*.ofx`, `*.xlsx` e `*.csv` fora de `tests/fixtures/`.

### 6.3 Como validar um leitor novo

1. **Teste dourado** (padrão do beangulp: arquivo de exemplo + saída esperada; o comando `generate` grava e o `test` compara com diff (V [L22])). A saída esperada é um JSON canônico das transações normalizadas.
2. **Invariantes de fatura**, testadas em todo fixture e também na importação real:
   - soma dos lançamentos desta fatura (compras + IOF + tarifas + encargos − estornos − créditos) = **total da fatura impresso**, ao centavo;
   - subtotais por seção (nacional, internacional) batem com os impressos, quando existem (V [P2]);
   - nenhuma linha da seção "próximas faturas" entrou;
   - toda parcela tem `1 ≤ n ≤ N`; todo lançamento tem data dentro do ciclo, ou é marcado.
3. **Invariantes de extrato:** saldo inicial + soma = saldo final (`LEDGERBAL` no OFX; coluna `Saldo` no Inter e no BTG).
4. **Rodar contra o corpus real local** antes de considerar o leitor pronto: zero diferença de total em todas as faturas disponíveis.
5. **Na importação**, se uma invariante falhar, o app **não grava**: mostra a pré-visualização com a diferença e pede revisão (F-13).

## 7. Recomendação

### 7.1 Bibliotecas

| Necessidade | Escolha | Por quê |
|---|---|---|
| OFX | Leitor próprio (stdlib), casos de teste do `ofx-br` | Subconjunto pequeno; peculiaridades BR exigem código explícito; evita GPL e biblioteca parada |
| CSV | `csv` (stdlib) + perfis TOML/JSON | Sem dependência |
| XLSX | `openpyxl` | MIT, maduro. `python-calamine` só se aparecer `.xls` antigo |
| PDF | `pdfplumber` | MIT, palavras com posição, senha, sem Java nem AGPL |
| Encoding | regra UTF-8 → cp1252 | Sem dependência; dois candidatos só |
| OCR, Camelot, Tabula, PyMuPDF, LLM | Nenhum no MVP | Sem caso que justifique |

São duas dependências novas (`openpyxl`, `pdfplumber`, que traz `pdfminer.six`), todas MIT.

### 7.2 Arquitetura do leitor

```
arquivo ─▶ 1. detector ─▶ 2. perfil/leitor ─▶ 3. normalização ─▶ 4. validação ─▶ 5. pré-visualização ─▶ gravar lote
```

1. **Detector:** bytes iniciais (`%PDF`, `PK`, `OFXHEADER`/`<OFX>`, texto) → tipo; depois uma impressão digital do conteúdo: `BANKID` no OFX (código COMPE, ex. 341 Itaú, 237 Bradesco, 001 BB, 033 Santander, 077 Inter, 260 Nubank (I)), linha de cabeçalho no CSV/XLSX, frases fixas no PDF ("Dólar de Conversão", nome do banco). Se nada bater, abre o mapeamento manual (F-12). Nunca confiar no nome do arquivo (V [B37]).
2. **Perfil / leitor:** CSV e XLSX por perfil declarativo (4.1); OFX pelo leitor único (3.2); PDF por um módulo Python por banco **e layout** (`itau_fatura_2026`), porque PDF não cabe em perfil declarativo (I).
3. **Normalização:** todo leitor devolve a mesma estrutura: data, valor `Decimal` (negativo = saída), descrição original e limpa, `id_externo` (FITID ou equivalente), tipo (`compra`, `estorno`, `iof`, `tarifa`, `encargo`, `pagamento`, `transferencia`...), parcela n/N, moeda original, valor original, cotação, portador, e a referência à fatura (vencimento, fechamento, total impresso).
4. **Validação:** invariantes da seção 6.3 e dedupe contra o banco (FITID + chave de conteúdo).
5. **Pré-visualização:** mostra novos, duplicados, ignorados e avisos, com o total conferido. Grava como um **lote** de importação, que pode ser desfeito inteiro (F-19).

### 7.3 Ordem de implementação

A ordem final depende dos bancos que o Felipe usa (pergunta 1 do `01-product-brief.md`). Princípio:
**formato estruturado antes de PDF**, e um leitor só entra junto com o teste dourado.

1. **OFX genérico:** cobre a conta de Itaú, Bradesco, BB, Santander, Inter e Nubank de uma vez.
2. **CSV da fatura Nubank** (e da conta): a fatura estruturada de banco grande mais fácil.
3. **Mapeamento manual de CSV/XLSX** (F-12): cobre o resto dos CSV de conta (Inter, PicPay, Mercado Pago, BTG) sem código novo.
4. **Fatura C6 (CSV/XLSX com senha) e XP (CSV)**, se o Felipe usar.
5. **PDF da fatura Itaú:** mais referências abertas; e o Excel da fatura aberta como alternativa.
6. **Outros PDFs de fatura**, um por vez, conforme os bancos reais: Bradesco, BB, Santander, Inter, Mercado Pago.

### 7.4 Riscos

| Risco | Evidência | Mitigação |
|---|---|---|
| Banco muda o layout sem aviso | Mercado Pago trocou o CSV com o mesmo nome de arquivo (V [B37]); layout Nubank de 2016 já não serve (I) | Detector por conteúdo; leitor de PDF versionado por layout; invariante de total que acusa a quebra na hora |
| FITID instável ou repetido | Relatos em outros países (V\* [L23][L24]); "ID do Nubank não é único" (V\* [B7]) | Chave de conteúdo como segunda linha de dedupe |
| Histórico curto | 60 dias em Itaú, Bradesco, BB (V/V\* [B9][B10][B12]) | Lembrete no ritual do fechamento do mês (F-17) |
| Arquivo com senha | C6 (V [B25]; V\* [B23]) | Pedir a senha na hora; não gravar |
| Sinal invertido ou caractere estranho | Fatura Nubank positiva (V\* [B5]); U+2212 no PicPay (V [B39]) | Campo `sinal` e `limpar_valor` no perfil; teste com o caso |
| Ano errado na virada | P3 e P4 erram (V) | Ano pela data de emissão; fixture de fatura de janeiro |
| Parcela confundida com data | `05/07` dentro da descrição (V [L3]) | Regex ancorada no fim; validação `n ≤ N` |
| Dupla contagem do pagamento da fatura | Erro clássico (`01-financas.md` §3.2) | Tipo `pagamento` vira transferência |
| Vazamento de dado real no repositório | — | Seção 6: camadas, guarda automática, `.gitignore` |
| Fontes fracas | A maior parte da seção 2 vem de terceiros e de PJ | Primeiro arquivo real de cada banco valida o perfil antes do leitor |

## 8. Fontes

Todas acessadas em **2026-10-24**.

### Bancos

| Código | Fonte | URL | Status |
|---|---|---|---|
| B1 | Plusdin — Como ver extrato Nubank (06/08/2026) | https://plusdin.com.br/como-ver-extrato-nubank/ | V |
| B2 | Tecnoblog — Extrato da conta Nubank no app | https://tecnoblog.net/responde/como-tirar-o-extrato-da-conta-nubank-no-aplicativo/ | V\* |
| B3 | Reclame Aqui — Nubank: exportar fatura em CSV (respostas do banco); Comunidade Nubank; tweet Nubank 2018 | https://www.reclameaqui.com.br/nubank/nao-consigo-exportar-minha-fatura-em-csv_8VNRi70sdblCefnt/ · https://comunidade.nubank.com.br/duvidas/post/exportacao-csv-WVD5s922UH5TDTz · https://twitter.com/nubank/status/986000680673460228 | V\* (403); comunidade V |
| B4 | Manio — Sync Nubank to Google Sheets (18/02/2026) | https://manio.app/en/blog/sync-nubank-to-google-sheets | V |
| B5 | GitHub felipemrvip/NEXO PR #3 (18/10/2026) — CSV Nubank `date,title,amount` | https://github.com/felipemrvip/NEXO/pull/3 | V (colunas); V\* (sinal) |
| B6 | GitHub felipe-urgal/controle-gastos #746 | https://github.com/felipe-urgal/controle-gastos/issues/746 | V\* |
| B7 | GitHub revtriever-vera/vera #76 | https://github.com/revtriever-vera/vera/issues/76 | V\* |
| B8 | Contabilizei — Exportar extrato Itaú (03/2023) | https://suporte.contabilizei.com.br/hc/pt-br/articles/5541148390300-Como-exportar-extrato-banc%C3%A1rio-do-banco-Ita%C3%BA | V |
| B9 | Projete.app — Como exportar o extrato em OFX (30/09/2026) | https://www.projete.app.br/guias/como-exportar-extrato-ofx-do-banco | V |
| B10 | Guia do Excel — Extrato OFX | https://www.guiadoexcel.com.br/extrato-ofx/ | V\* |
| B11 | Reclame Aqui — Itaú: exportar fatura em xlsx ou ofx (resposta oficial, ~2025) | https://www.reclameaqui.com.br/cartoesitau/exportar-fatura-do-cartao-de-credito-no-formato-xlsx-ou-ofx_IaTsVBtA1KtsYkYN/ | V\* (403) |
| B12 | Fintera — Bradesco OFX | https://ajuda.fintera.com.br/article/662-bradesco-como-exportar-seu-extrato-em-ofx | V\* (404) |
| B13 | Bradesco — 2ª via da fatura (oficial) | https://banco.bradesco/html/principal/cartoes/servicoseseguros/2-via-da-fatura | V |
| B14 | Conta Azul — CSV do Banco do Brasil (02/10/2026) | https://ajuda.contaazul.com/hc/pt-br/articles/37835476984973-Integra%C3%A7%C3%A3o-banc%C3%A1ria-via-OFX-como-exportar-extrato-em-CSV-do-Banco-do-Brasil | V |
| B15 | Conta Azul — OFX do Banco do Brasil | https://ajuda.contaazul.com/hc/pt-br/articles/26815489586701-Integra%C3%A7%C3%A3o-banc%C3%A1ria-via-OFX-como-exportar-extrato-em-OFX-do-Banco-do-Brasil | V\* |
| B16 | Conta Azul — OFX do Santander (02/10/2026, PJ) | https://ajuda.contaazul.com/hc/pt-br/articles/115007917008-Integra%C3%A7%C3%A3o-banc%C3%A1ria-via-OFX-como-exportar-extrato-em-OFX-do-Santander | V |
| B17 | Santander blog — Entenda sua fatura digital | https://www.santander.com.br/blog/para-voce/entenda-sua-fatura-digital/ | V\* |
| B18 | Firefox add-on — Santander OFX Exporter | https://addons.mozilla.org/en-GB/firefox/addon/santander-ofx-exporter/ | V\* |
| B19 | ExtractPro — Extrato Banco Inter PDF/CSV/OFX (09/2026, cita a ajuda do Inter) | https://extractpro.app/br/blog/como-baixar-extrato-banco-inter-pdf-csv-ofx | V |
| B20 | Reclame Aqui — Inter retirou exportação de faturas CSV/OFX (3 reclamações) | https://www.reclameaqui.com.br/inter/banco-inter-atualizou-o-site-e-retirou-funcionalidade-de-exportar-faturas-e_8-QfOjRGQQBz8YAe/ · https://www.reclameaqui.com.br/inter/inter-nao-fornece-extrato-da-fatura-em-ofx-ou-csv-para-pessoa-fisica_exP66F0F7AfUcUiW/ | V\* |
| B21 | GitHub Miked0/freyr PR #11 (10/2026) — CSV e PDF do Inter | https://github.com/Miked0/freyr/pull/11 | V |
| B22 | GitHub DeangellyFigueiredo/fin-control PR #8; ArthurCapistrano/Lastro #1 | https://github.com/DeangellyFigueiredo/fin-control/pull/8 · https://github.com/ArthurCapistrano/Lastro/issues/1 | V\* |
| B23 | Blog C6 — extrato por e-mail (180 dias, senha) | https://www.c6bank.com.br/blog/como-receber-o-extrato-da-sua-conta-do-c6-bank-por-e-mail | V\* (403) |
| B24 | Reclame Aqui — C6 não gera OFX para PF | https://www.reclameaqui.com.br/c6-bank/c6-bank-nao-gera-extrato-ofx-para-pessoa-fisica_xkOnTnpO9Z2F0loS/ | V\* |
| B25 | Alta Renda Blog — C6 permite baixar fatura pelo app (05/04/2023) | https://altarendablog.com.br/2023/04/05/clientes-do-c6-bank-podem-baixar-fatura-do-cartao-pelo-app-para-melhor-controle-financeiro/ | V |
| B26 | BTG Ajuda — Extrato | https://banking.btgpactual.com/ajuda/contacorrente/extrato | V\* (página vazia no fetch) |
| B27 | Finanzero — Extrato da conta BTG (26/09/2022) | https://finanzero.com.br/blog/como-tirar-o-extrato-da-conta-btg-pactual/ | V |
| B28 | BTG Ajuda — Fatura | https://banking.btgpactual.com/ajuda/cartao/fatura | V\* (página vazia no fetch) |
| B29 | Reclame Aqui — BTG: exportação de transações do cartão | https://www.reclameaqui.com.br/btg-mais/grande-dificuldade-na-exportacao-de-transacoes-no-cartao-de-credito_gnSU--SPjOyNR8R5/ | V\* (403) |
| B30 | GitHub jjnilton/btg-xls-to-ofx (README e parser.py) | https://github.com/jjnilton/btg-xls-to-ofx | V |
| B31 | Valora Mais — Extrato da conta XP | https://www.valoramais.com/tirar-extrato-da-conta-xp | V\* |
| B32 | GitHub andre-martiini/Hermes PR #430 (11/10/2026) — CSV da fatura XP | https://github.com/andre-martiini/Hermes/pull/430 | V |
| B33 | Seu Crédito Digital — Fatura do cartão XP pelo Excel (29/12/2022) | https://seucreditodigital.com.br/nova-funcao-do-cartao-de-credito-xp-funciona-pelo-excel/ | V |
| B34 | Mercado Pago blog — Como obter extrato | https://www.mercadopago.com.br/blog/como-obter-extrato-mercado-pago | V\* (403) |
| B35 | Reclame Aqui — Mercado Pago: fatura em PDF | https://www.reclameaqui.com.br/mercado-pago/nao-disponibiliza-a-fatura-do-cartao-em-pdf_tuG-cCj2AYpHSI1V/ | V\* |
| B36 | Kontto — Conferir a fatura do Mercado Pago (07–09/2026) | https://kontto.com.br/blog/conferir-fatura-mercado-pago/ | V |
| B37 | GitHub thiagocolen/monday-money #63 (05/10/2026) — mudança de layout do CSV Mercado Pago | https://github.com/thiagocolen/monday-money/issues/63 | V |
| B38 | PicPay Me Ajuda — Como baixar o extrato | https://meajuda.picpay.com/hc/pt-br/articles/4408499088525-Como-fa%C3%A7o-pra-baixar-o-extrato-da-minha-conta-PicPay | V |
| B39 | GitHub znt10/FechaCaixa-back PR #18 (14/10/2026) — CSV PicPay | https://github.com/znt10/FechaCaixa-back/pull/18 | V |
| B40 | Tecnoblog — Fatura do PicPay pelo app | https://tecnoblog.net/responde/como-ver-a-fatura-do-picpay-pelo-aplicativo/ | V\* (403) |

### Projetos (P1–P12)

Links na tabela da seção 5.3. Licença, último commit e estrelas verificados pela API do GitHub;
técnica verificada lendo README e arquivos citados. Os arquivos foram lidos pontualmente: nenhum
foi clonado nem executado.

### Bibliotecas e referências técnicas

| Código | Fonte | URL | Status |
|---|---|---|---|
| L1 | ofxtools — repositório e LICENSE (GPL-3.0+) | https://github.com/csingley/ofxtools | V (API) |
| L2 | ofxtools — documentação do parser | https://ofxtools.readthedocs.io/en/latest/parser.html | V |
| L3 | ofxtools issue #4 — OFX do Santander com vírgula decimal (2015) | https://github.com/csingley/ofxtools/issues/4 | V |
| L4 | ofxtools issue #198 — OFX 2.0.2 numa linha só (2025) | https://github.com/csingley/ofxtools/issues/198 | V |
| L5 | ofxparse — repositório (MIT, último commit 2021-05-31) | https://github.com/jseutter/ofxparse | V (API) |
| L6 | ofxparse issues #148, #153, #154 — encoding 8859-1 e cpNONE | https://github.com/jseutter/ofxparse/issues/148 · https://github.com/jseutter/ofxparse/pull/153 · https://github.com/jseutter/ofxparse/issues/154 | V |
| L7 | ofxparse issue #174 — BALAMT sem decimal em OFX do Itaú (2024) | https://github.com/jseutter/ofxparse/issues/174 | V |
| L8 | ofx-br — README com comparação ofx-br × ofxparse × ofxtools | https://github.com/chiarelli-dev/ofx-br | V |
| L9 | mcp-forge — README (peculiaridades de OFX de Itaú e Inter) | https://github.com/luannamorim/mcp-forge | V |
| L10 | ofxstatement — README e lista de plugins | https://github.com/kedder/ofxstatement | V |
| L11 | hledger 1.50 — manual, seção CSV e `import` | https://hledger.org/1.50/hledger.html#csv | V |
| L12 | Python — módulo `csv` (Sniffer, newline) | https://docs.python.org/3/library/csv.html | V |
| L13 | charset_normalizer — README | https://github.com/jawah/charset_normalizer | V |
| L14 | PyPI — versões e datas (ofxtools, ofxparse, pdfplumber, camelot-py, openpyxl, xlrd, pdfminer.six) | https://pypi.org/project/ofxtools/ (e equivalentes) | V (API JSON) |
| L16 | python-calamine | https://github.com/dimastbk/python-calamine | V (API) |
| L17 | xlrd | https://github.com/python-excel/xlrd | V (API) |
| L18 | pdfplumber — README | https://github.com/jsvine/pdfplumber | V |
| L19 | Camelot — README | https://github.com/camelot-dev/camelot | V |
| L20 | tabula-py — README | https://github.com/chezou/tabula-py | V |
| L21 | PyMuPDF — repositório (AGPL-3.0) | https://github.com/pymupdf/PyMuPDF | V (API) |
| L22 | beangulp — `testing.py` (generate/test com arquivo esperado) | https://github.com/beancount/beangulp/blob/master/beangulp/testing.py | V |
| L23 | KDE bug 390681 e commit do KMyMoney (FITID instável → hash de conteúdo) | https://bugs.kde.org/show_bug.cgi?id=390681 · https://commits.kde.org/kmymoney/65e3837697c9378616a7eda2ba3387d1208f288e | V\* |
| L24 | GnuCash devel (2006) — FITID repetido e CHARSET 1252 | https://lists.gnucash.org/pipermail/gnucash-devel/2006-July/018164.html | V\* |
