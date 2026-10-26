# R8 — IA no TomorrowPath e privacidade

## Resumo

- **O MVP não tem IA, e isso é uma decisão, não uma falta.** Regras que aprendem com a correção
  (F-16), leitores de PDF por banco (F-13) e as contas feitas em código resolvem o essencial. A IA
  entra depois, para o que sobra, sempre como sugestão.
- **Regra de ouro: a IA sugere, o código calcula, a pessoa decide.** Nenhum número exibido sai de
  um LLM; nenhuma sugestão é gravada sem confirmação; nada é reagendado sozinho.
- **Primeiro caminho de IA: o MCP só leitura (F-44, V1).** Não exige código de IA no produto, os
  dados só saem quando o dono pergunta, e a qualidade é a melhor disponível.
- **Segundo: LLM local (Ollama) para sugerir categoria e ler PDF sem leitor.** O PC do dono tem
  RTX 5070 Ti com 16 GB e 64 GB de RAM: cabe um modelo de 9–12 B com folga. A qualidade em pt-BR
  precisa ser medida num conjunto próprio antes de entrar.
- **Claude pela API custa centavos por mês neste volume.** O custo não decide; a privacidade decide.
  Só entra como opt-in por lote, com texto mascarado e registro do que foi enviado.
- **A LGPD não se aplica ao uso estritamente pessoal (art. 4º, I).** Mesmo assim, o produto segue
  as boas práticas: dado financeiro é tratado como o mais sensível do app.
- **Segurança local: BitLocker no disco, segredos no cofre do Windows, backup criptografado.**
  SQLCipher fica fora do MVP.

## Respostas de 26/10

Worker M3, iteração 6, fontes lidas em 2026-10-26. Responde às decisões 35 a 39 de
`docs/plan/06-decisoes-pendentes.md`. O detalhe do Claude Code e do Console está em
`docs/plan/07-mcp-e-automacao.md`, seção "Respostas de 26/10" (R1 a R5).

| # | Pergunta do dono | Resposta curta |
|---|---|---|
| 35 | O plano B por API gera histórico visível para a outra pessoa da conta? | O Console é uma conta à parte do claude.ai e mostra só tokens e dólares por modelo, chave e workspace, sem o texto das chamadas (V [A8][A9]). Quem entrar no Console com o mesmo e-mail vê esses números (I). Para dados financeiros, usar uma organização criada com um e-mail só do dono |
| 36 | O treino está desligado? | Conferir em claude.ai/settings/data-privacy-controls (V [A6][A7]). Desligado: 30 dias na Anthropic. Ligado: até 5 anos. A outra pessoa pode mudar esse ajuste, porque a conta é a mesma (I) |
| 37 | Lançamentos mascarados, "desde que não fique histórico" | Não fica histórico **visível**: nenhuma tela do claude.ai ou do Console mostra o texto enviado (V/I, 07 R1 e R2). Fica retenção na Anthropic: até 30 dias pela API, 2 anos se a conversa for sinalizada (V [A3][A2]). Caminho recomendado: D (API) numa organização do Console própria, com o registro `ai_request` (3.5) |
| 39 | Registro das consultas do MCP | Arquivo local próprio do servidor MCP, sem conteúdo, um por mês (07 R5). O banco continua só leitura no MCP. A tabela `ai_request` fica só para as chamadas que o próprio app fizer |

Correção desta revisão: a página de retenção da API agora diz que o conteúdo "is not retained by
default", exceto nos modelos Fable e Mythos, que exigem 30 dias (V [A2]); a Central de Privacidade
(atualizada em 01/07/2026) continua com "within 30 days" (V [A3]). As duas não batem. O documento
segue assumindo **até 30 dias**, que é a leitura mais cautelosa (I).

Lembrete honesto: os Termos de Consumidor proíbem compartilhar o login e deixar a conta disponível a
outra pessoa (V [A10]). Cada pessoa com a própria conta resolve a parte de "quem vê" de uma vez.

## Como ler este documento

- **(V)** verificado: li na fonte citada em 24/10/2026. **(I)** inferido: dedução minha ou
  estimativa. **(NV)** não consegui verificar.
- Referências entre colchetes apontam para a seção 6. Nenhuma API paga foi chamada e nenhum
  modelo foi instalado. O hardware foi lido no PC do dono com `nvidia-smi` e CIM (somente leitura).
- Os documentos do projeto citados: `docs/plan/01-product-brief.md` (F-xx), `03-arquitetura.md`
  §8, `04-integracoes.md` §0.2, §4 e §5, `docs/research/01-financas.md` §4 e
  `06-arquivos-bancarios.md` §5–6.

---

## 1. Onde IA ajuda de verdade

### 1.1 Casos com valor

| # | Caso | Ritual / F-xx | O que a IA faz | O que continua com código e regra | Risco principal | Fase |
|---|---|---|---|---|---|---|
| U1 | **Sugerir categoria do que as regras não resolveram** | Mês, F-16/F-17 | Para cada lançamento sem regra, propõe uma categoria da lista fechada, ou "não sei". Exemplo: "PAG*JOSEMARIA R$ 38,00" → "não sei (Pix para pessoa)"; "STEAMGAMES.COM US$ 19,99" → Lazer | Normalização da descrição, regras, aprendizado. A confirmação vira regra, então a IA só vê cada comerciante uma vez | Sugestão errada aceita no automático. Mitigação: a revisão continua item a item, a sugestão aparece como sugestão | V1.x, local |
| U2 | **Ler fatura em PDF de banco sem leitor dedicado** | Mês, F-13 | O código extrai o texto com pdfplumber (local); a IA transforma as linhas em lançamentos estruturados (data, descrição, valor, parcela, tipo) | Extração do texto, regex de parcela, ano da compra pela data de emissão, **conferência com o total impresso** (06 §5.2–5.3). Sem bater o total, não grava | Linha inventada ou valor trocado. Mitigação: soma tem que bater, pré-visualização obrigatória | Depois, local |
| U3 | **Resumir a semana** | Semana, F-24 | Escreve 3–5 frases a partir de uma ficha de fatos já calculada: "Você fechou 11 de 14 tarefas. Restaurantes passou do limite em R$ 212,40." | Todas as contas: totais, ritmo das metas, horas por área. A IA só redige | Número inventado, tom de cobrança. Mitigação: G7 (todo número do texto precisa estar na ficha) e prompt "sem julgamento" | Depois, local ou MCP |
| U4 | **Perguntar sobre os próprios dados** ("quanto gastei com jogos este ano?") | Qualquer, F-44 | O Claude escolhe a ferramenta MCP (`gastos_por_categoria`, `lancamentos`) e responde | As ferramentas devolvem números já calculados pelo `core/`, os mesmos da tela (04 §5.3) | Claude somar errado vários meses. Mitigação: ferramentas que já devolvem o total do período pedido | V1, MCP |
| U5 | **Propor o plano do dia sem reagendar** | Hoje, F-22 | Dado o tempo livre real e as tarefas abertas, sugere quais 2–3 cabem hoje e em que ordem, com o motivo | Capacidade do dia (03 §5.1). Aceitar move a tarefa para hoje; nada na agenda muda | Virar o Motion. R2 mostra que IA que decide sozinha é a principal reclamação (02-rotina §2) | Depois, MCP primeiro |
| U6 | **Transformar uma meta vaga em marcos** ("quero ir ao Japão") | Metas, F-30/F-31 | Propõe 3–6 marcos com estimativa de horas e reais, que a pessoa edita | O cálculo de "cabe / não cabe" (03 §5.4) roda sobre os números que a pessoa confirmou | Estimativa de custo chutada. Mitigação: marcos entram como rascunho e o custo aparece como "estimado pela IA, confira" | V1, MCP (prompt) |

Casos menores que regras resolvem melhor, sem IA (I):

- Assinatura que subiu e cobrança duplicada (F-45): comparação com o mês anterior. Um LLM não
  acrescenta nada aqui.
- Transferência entre contas próprias (F-15): par de valores com sinal oposto e datas próximas
  (01-financas §4.3).
- Limpar a descrição ("PARC 03/10", códigos de terminal): regex de normalização (01-financas §4.1).

### 1.2 Onde a IA não ajuda ou atrapalha

| Situação | Por que não | O que fazer no lugar |
|---|---|---|
| Calcular totais, saldos, parcelas futuras, capacidade | LLM erra aritmética e não é determinístico; o teste "pagamento de fatura nunca vira gasto" precisa de código (01-product-brief, critérios) | Código em `core/` com teste; a IA só recebe o resultado |
| Gravar categoria ou lançamento sem confirmação | Erro silencioso no fechamento é pior que trabalho de revisão | Sugestão visível, aceite explícito (sozinho ou em lote revisado) |
| Reagendar o dia ou mover evento | Fora do escopo do brief ("IA que reagenda o dia") e principal reclamação de Motion e Reclaim (02-rotina §2, com fontes) | Sugestão de ordem, sem tocar na agenda |
| Dar conselho de investimento ou imposto | Fora do escopo; erro caro; não é o papel do app | Nada |
| Julgar o usuário ("você gastou demais de novo") | Viola o princípio "sem culpa" | Fatos neutros; o tom é testado no prompt e revisado |
| Ler o diário e a linha do encerramento | Íntimo; ninguém pediu (04 §5.5) | Fora de qualquer envio, local ou remoto |
| Prometer leitura universal de PDF | Layouts mudam; um erro numa fatura inteira custa confiança | Leitor por banco primeiro; IA só como "tentativa" com total conferido |
| Responder sem dados ("seu gasto típico com mercado é…") | Inventa número plausível | Ferramenta devolve "sem lançamentos importados em 2026-11" (04 §5.7) |

---

## 2. Opções técnicas

### 2.1 LLM local

**O PC do dono (V, leitura local em 24/10/2026):** NVIDIA GeForce RTX 5070 Ti com 16 GB
(`nvidia-smi`: 16.303 MiB, driver 610.88), 64 GB de RAM, AMD Ryzen 7 5700X, Windows 11 Pro. O
Ollama não está instalado (`where ollama` não encontrou).

**Ollama × llama.cpp**

| Item | Ollama | llama.cpp |
|---|---|---|
| Instalação no Windows | Instalador; exige Windows 10 22H2+ e driver NVIDIA 551.61+ (V [O1]); o driver do dono atende (V) | Binários prontos na página de releases e winget (V [O4]) |
| API | `http://localhost:11434` (V [O1]); escuta em 127.0.0.1 por padrão, `OLLAMA_HOST` muda (V [O2]) | `llama-server` com API compatível com OpenAI (V [O4]); endereço padrão não conferido (NV) |
| Saída estruturada | Parâmetro `format` com JSON Schema; aceita schema de Pydantic (V [O3]) | Gramáticas GBNF (V [O4]); suporte direto a JSON Schema não conferido nesta pesquisa (NV) |
| Onde ficam os modelos | `%HOMEPATH%\.ollama`, ou `OLLAMA_MODELS` (V [O1]) | Arquivo GGUF onde você quiser |
| Privacidade | "We don't see your prompts or data when you run locally" (V [O2]). **Atenção:** o Ollama também oferece modelos na nuvem; desligar com `OLLAMA_NO_CLOUD=1` ou `"disable_ollama_cloud": true` em `~/.ollama/server.json` (V [O2]) | Sem serviço de nuvem (I) |
| Contexto padrão | 4.096 tokens; mudar com `OLLAMA_CONTEXT_LENGTH` ou `num_ctx` (V [O2]). Para PDF de fatura, 4.096 é pouco (I) | Definido ao subir o servidor (I) |
| Licença | — (NV) | MIT (V [O4]) |
| Esforço | Baixo | Médio (escolher GGUF, quantização, parâmetros) |

**Recomendação:** Ollama. Menos peças para um app pessoal, saída estruturada pronta e o cliente é
uma chamada HTTP local. llama.cpp só se o Ollama atrapalhar (I).

**Modelos que cabem em 16 GB** (tamanhos da biblioteca do Ollama, V [O5][O6]):

| Modelo (tag) | Tamanho | Contexto | Observação |
|---|---|---|---|
| `qwen3.5:9b` | 6,6–7,6 GB | 256K | Texto e imagem; ferramentas e "thinking"; a página diz "201 languages and dialects" (V [O5]). Um site estima ~105–112 tokens/s numa 5070 Ti em Q4 (I, estimativa calculada, não medida [O8]) |
| `gemma4:12b` | 7,7–8,0 GB | 256K | Texto e imagem; chamada de função citada no readme (V [O6]). Sem medida de velocidade nesta GPU (NV) |
| `qwen3.5:4b` / `gemma4:e4b` | 3,3–4,0 / 6,6–9,5 GB | 256K / 128K | Mais rápidos; para classificação simples podem bastar (I) |
| `qwen3.5:27b` / `gemma4:26b` | 17–20 / 16–19 GB | 256K | Não cabem inteiros na VRAM com contexto; parte vai para a RAM e fica lento (I) |

**Qualidade em pt-BR (o ponto fraco desta pesquisa):** não achei avaliação pública de modelos
pequenos em **classificação de lançamentos ou extração de fatura em português do Brasil**. O
Open Portuguese LLM Leaderboard é de português europeu (V [O7]); um agregador mostra um Gemma 3
12B com média de 72,3% nas tarefas dele (V\*, fonte secundária [O7]). Isso não diz nada sobre
"PAG*JOSEMARIA". Conclusão (I): medir antes de escolher, com um conjunto próprio:

- 200 lançamentos reais já categorizados pelo dono, guardados **só no PC**, fora do Git (06 §6.1).
- Medir: acerto na primeira sugestão, taxa de "não sei" e erros graves (uma despesa virar receita
  ou transferência).
- Critério proposto (I): ≥ 85% de acerto entre as sugestões dadas e ≤ 2% de erro grave. Abaixo
  disso, a IA não aparece e a revisão segue como hoje.
- Rodar `qwen3.5:9b` e `gemma4:12b` com o mesmo prompt e o mesmo schema.

Tempo esperado (I): ~40 lançamentos sem regra por mês, cada resposta com poucas dezenas de tokens.
Com ~100 tokens/s, segundos por lote. A primeira chamada do mês paga o carregamento do modelo; o
Ollama descarrega depois de 5 minutos parado (V [O2]), liberando a GPU para jogos.

### 2.2 Claude pela API

**Preços atuais por milhão de tokens (US$)** (V [A1], conferido também na skill `claude-api`):

| Modelo | Entrada | Saída | Leitura de cache | Escrita de cache 5 min / 1 h | Batch (entrada / saída) |
|---|---|---|---|---|---|
| Claude Haiku 5.5 (prompt até 100 mil tokens) | 0,10 | 0,50 | 0,01 | 0,125 / 0,20 | 0,05 / 0,25 |
| Claude Sonnet 5.5 | 2,00 | 10,00 | 0,10 | 2,50 / 4,00 | 1,00 / 5,00 |
| Claude Opus 5.5 | 4,00 | 20,00 | 0,20 | 5,00 / 8,00 | 2,00 / 10,00 |

- Batch: 50% de desconto em entrada e saída (V [A1]), mas **guarda os dados por 29 dias** e não
  entra em retenção zero (V [A2]).
- Inferência só nos EUA (`inference_geo: "us"`) custa 1,1× (V [A1]). Não há opção Brasil; o dado
  sai do país de qualquer forma (I).
- Haiku 5.5 acima de 100 mil tokens de prompt custa 0,50 / 2,50 (V [A1]).

**Recursos que importam aqui**

| Recurso | O que diz a fonte | Uso no TomorrowPath |
|---|---|---|
| Saída estruturada (`output_config.format`) | Decodificação restrita garante JSON no schema; exceções: recusa, `max_tokens`, enum com maiúscula diferente (V [A4]). Haiku 5.5, Sonnet 5.5 e Opus 5.5 suportam (V [A4]) | Categoria como `enum` da lista fechada + "nao_sei" |
| Schema fica em cache 24 h | "the JSON schema itself is temporarily cached for up to 24 hours"; não pôr dado protegido em nomes, `enum`, `const` ou `pattern` (V [A2][A4]) | Nomes de categoria podem; **nomes de comerciante ou pessoa nunca vão no schema** |
| Cache de prompt | Leitura custa 0,05× no Sonnet 5.5 e no Opus 5.5 e 0,1× nos demais; escrita 1,25× (5 min) ou 2× (1 h) (V [A1]); o conteúdo não é guardado, só a representação em memória durante o TTL (V [A2]) | Instruções e lista de categorias no início do prompt. No volume do dono, a economia é de centavos (I) |
| PDF | Até 32 MB e 600 páginas; **sem senha ou criptografia**; cada página vira texto + imagem; "1,500–3,000 tokens per page" só de texto (V [A5]) | Mandar o PDF inteiro manda nome, endereço e número do cartão. Ver G4 |
| Retenção | API: entradas e saídas apagadas "within 30 days"; conversa sinalizada por violação de política: até 2 anos (V [A3]). Dados retidos "never used for model training without your express permission" (V [A2]). Em 26/10, a página da API passou a dizer "not retained by default", exceto Fable e Mythos (V [A2]) | Assumir até 30 dias fora da máquina para tudo o que for enviado |
| Console | Mostra uso (tokens) e custo (dólares) por modelo, chave e workspace, sem divisão por usuário e sem o conteúdo; papéis Developer, Billing e Admin veem (V [A9]). É conta separada do claude.ai (V [A8]) | A outra pessoa da conta não vê o texto; vê números se entrar na mesma organização |
| Retenção zero (ZDR) | É um acordo com a Anthropic (V [A2][A3]) | Para uma pessoa física, tratar como indisponível (I) |

**Custo estimado no volume do dono (I).** Premissas: 40 lançamentos sem regra por mês; prompt fixo
de ~2.000 tokens; fatura de 6 páginas; ~3.000 tokens de raciocínio por chamada (o pensamento
adaptativo é cobrado como saída).

| Tarefa | Tokens (entrada / saída) | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 |
|---|---|---|---|---|
| Sugerir categoria, 40 itens, 1 chamada/mês | 3.000 / 3.600 | US$ 0,002 | US$ 0,04 | US$ 0,08 |
| Fatura de 6 páginas como texto local já mascarado | 6.000 / 6.000 | US$ 0,004 | US$ 0,07 | US$ 0,14 |
| A mesma fatura como PDF inteiro (texto + imagem, não recomendado) | ~24.000 / 6.000 | US$ 0,005 | US$ 0,11 | US$ 0,22 |
| Resumo da semana a partir da ficha de fatos, 4×/mês | 4 × 2.500 / 4 × 4.000 | US$ 0,009 | US$ 0,18 | US$ 0,36 |

Total mensal no pior caso realista: menos de US$ 1. **O custo não muda a decisão; a privacidade,
sim.** Se a API entrar, Sonnet 5.5 para extração de fatura e Haiku 5.5 para categoria são os
pontos de partida, a confirmar com o mesmo conjunto de 200 lançamentos (I).

Outros custos da API (I): a chave é segredo de longa duração (vai para o keyring, como em 04 §0.2);
crédito pré-pago no Console; limite de gasto mensal configurado no Console (NV: não conferi o nome
exato da opção).

### 2.3 Caminho MCP (Claude Desktop ou Claude Code)

Especificado em `04-integracoes.md` §5: servidor stdio, banco aberto só para leitura, sem rede,
sem keyring, dez ferramentas de leitura, desligado por padrão. O que esta pesquisa acrescenta:

- **Para onde vão os dados:** a resposta de cada ferramenta entra na conversa e vai para a
  Anthropic sob os termos da conta usada (I, por construção).
  - Conta pessoal Free, Pro ou Max (inclui Claude Code nessas contas): a pessoa escolhe se a
    conversa pode treinar modelos. Se permitir, **retenção de 5 anos**; se não, 30 dias (V [A6]).
  - API e planos comerciais: fora dessa regra (V [A6]); retenção de 30 dias (V [A3]).
  - **Guardrail G12:** antes de ligar o MCP, conferir em Configurações › Privacidade do Claude que
    o uso para treino está desligado. O texto de Ajustes do TomorrowPath deve dizer isso.
- **Por que vem primeiro (opinião):**
  1. Nenhuma linha de IA no TomorrowPath: o produto continua testável sem rede e sem chave.
  2. Os dados só saem quando o dono pergunta, e só a fatia que a ferramenta devolve (no máximo 50
     lançamentos, sem conta nem cartão; 04 §5.4).
  3. Cobre U4, U5 e U6 sem tela nova: "monte meu plano de hoje com o que cabe" e "quebre a meta
     do Japão em marcos" viram perguntas ao Claude.
  4. Custo zero para quem já usa o Claude (I).
- **Limites:** não roda sozinho (sem resumo automático no domingo); exige Claude aberto; o modelo
  pode juntar dados de outras ferramentas da conversa (risco de injeção em 04 §5.5).
- **Extra para U6 (I):** o MCP tem "prompts" além de ferramentas. Um prompt `quebrar_meta` com
  instruções fixas (marcos, estimativa de horas e reais, sem prazo se a pessoa não pediu) evita
  reescrever o pedido a cada vez. Escrita continua fora: o dono copia os marcos para o app. Não
  conferi a página de prompts da spec nesta pesquisa (NV).

### 2.4 Comparação

| Opção | Custo | Privacidade | Qualidade esperada em pt-BR | Esforço para o produto | Quando usar |
|---|---|---|---|---|---|
| **A. Sem IA** (normalização + regras + aprendizado) | Zero | Tudo local | Alta onde há regra; nada fora dela. Meta do brief: ≥ 80% sem toque no 3º mês | Já no MVP | Sempre, como base |
| **B. Ollama local** (`qwen3.5:9b` ou `gemma4:12b`) | Zero em dinheiro; ~7–8 GB de disco; GPU ocupada por segundos (I) | Tudo local, com `OLLAMA_NO_CLOUD=1` | Boa para categoria com lista fechada (I); extração de fatura incerta; **medir** | Médio: cliente HTTP, schema, conjunto de avaliação, tela de sugestão | U1, U2, U3 automáticos |
| **C. llama.cpp local** | Igual a B | Igual a B | Igual a B (mesmos pesos) | Maior que B | Só se o Ollama falhar |
| **D. Claude pela API com texto mascarado** | < US$ 1/mês (I) | Sai da máquina; 30 dias na Anthropic; sem treino (V [A2][A3]) | A mais alta das automáticas (I) | Médio + chave no keyring + mascaramento + registro de envio | Se B não atingir o critério e o dono aceitar o envio |
| **E. MCP no Claude Desktop/Code** | Assinatura que o dono já tenha (I) | Sai só quando o dono pergunta; termos da conta (30 dias ou 5 anos, V [A6]) | A mais alta (I) | Baixo: já especificado em 04 §5 | U4, U5, U6 sob demanda |
| ~~F. PDF inteiro para a API~~ | Centavos | Nome, endereço, cartão e todas as linhas saem | Alta | Baixo | **Não usar** |

---

## 3. Privacidade e LGPD para um app pessoal

### 3.1 O que é sensível aqui

| Nível | Dado | Exemplo do apêndice | Regra |
|---|---|---|---|
| **Vermelho: nunca sai da máquina** | Identificação: CPF, nome completo, endereço, número de conta, agência, cartão (inclusive os 4 últimos), chave Pix, código de barras | cabeçalho do PDF da fatura | Removido antes de qualquer envio, até para o LLM local (o local não precisa) |
| Vermelho | Segredos: tokens, `client_secret`, chave da API, senhas de PDF | refresh token do Google | Só keyring ou memória (04 §0.2) |
| Vermelho | Arquivos importados brutos | PDF, OFX, CSV | Nunca enviados inteiros (G4) |
| Vermelho | Diário, linha do encerramento | — | Fora de toda IA |
| Vermelho | Saúde | categoria Saúde R$ 520,00; um evento "consulta" | Valor agregado pode ir (amarelo); título de evento e descrição de lançamento de saúde não. Saúde é dado sensível na LGPD (V [L1], art. 5º, II) |
| **Amarelo: sai só mascarado, com opt-in por lote** | Descrição de lançamento | "STEAMGAMES.COM", "PAG*JOSEMARIA" | Normalizada e mascarada (3.3) |
| Amarelo | Título de evento da agenda | "1:1", "conserto do carro" | Por padrão não vai; quando preciso, só categoria e duração. Títulos de convites são texto de terceiros e podem trazer injeção (04 §5.5) |
| Amarelo | Nomes de terceiros | quem recebeu o Pix, participantes de reunião | Substituídos por `[PESSOA]` |
| **Verde: pode sair com opt-in** | Agregados calculados | "Restaurantes R$ 812,40 de 600"; "19 de 24 livros" | Ficha de fatos do resumo |
| Verde | Metas e marcos | "Viagem ao Japão em out/2027, R$ 7.200 de 24.000" | Sob pedido |

Observação: a lista legal de dado sensível da LGPD **não inclui dado financeiro** (V [L1], art.
5º, II). Aqui ele é tratado como o mais sensível por bom senso: é o que causaria dano se vazasse (I).

### 3.2 O que a LGPD exige de um app estritamente pessoal

| Ponto | Fonte | Leitura |
|---|---|---|
| "Esta Lei não se aplica ao tratamento de dados pessoais: I - realizado por pessoa natural para fins exclusivamente particulares e não econômicos" | (V [L1], art. 4º, I) | Felipe organizando as próprias finanças e agenda no próprio PC está fora da LGPD |
| Isso inclui dados de terceiros que aparecem nos seus dados (quem recebeu um Pix, quem está na reunião) | (I) | O exemplo didático clássico é a agenda pessoal de contatos (V\*, fonte de estudo [L2]); "exclusivamente" deve ser lido de forma restrita (V\* [L2]) |
| Quando deixaria de valer | (I) | Se o app virar produto para outras pessoas, for usado para trabalho remunerado ou guardar dados de clientes, ou se houver ganho econômico. Aí entram base legal, direitos do titular, segurança (art. 46, V [L1]) e transferência internacional |
| Dado anonimizado não é dado pessoal, "salvo quando o processo [...] puder ser revertido" com esforço razoável | (V [L1], art. 12) | **O mascaramento da seção 3.3 é pseudonimização, não anonimização:** uma lista de compras de uma pessoa continua identificável (I). Não usar "anonimizado" na interface |
| Ao usar a API da Anthropic | (V [A2][A3]) | A Anthropic aplica as próprias políticas como processadora para a conta. Para o dono, a pergunta não é jurídica: é se aceita 30 dias de retenção fora do país |

Recomendação (I): seguir o espírito do art. 46 mesmo sem obrigação (medidas de segurança contra
acesso não autorizado, perda e vazamento) e escrever o produto de modo que, se um dia tiver
outro usuário, não seja preciso refazer a base: dados mínimos, envio explícito, registro e
exportação completa.

### 3.3 Mascaramento antes de qualquer LLM remoto

Pipeline (I), sempre local, testado com fixtures sintéticas:

1. **Selecionar só o necessário:** para categoria, a descrição normalizada e o valor. Sem data,
   conta, cartão, saldo ou id.
2. **Normalizar** (01-financas §4.1): maiúsculas, tirar "PARC 03/10", datas e códigos de terminal.
3. **Remover identificadores** por regex: CPF, CNPJ, sequências de 4+ dígitos, e-mail, telefone,
   chave Pix aleatória.
4. **Trocar nomes de pessoa** depois de prefixos conhecidos (`PAG*`, `PIX `, `TED `) por `[PESSOA]`.
   Perde-se informação, e está certo: Pix para pessoa raramente se categoriza pela descrição.
5. **Faixa de valor em vez de valor exato** quando o valor não ajuda: `R$ 30–50`. Para extração de
   fatura (U2), o valor exato é o próprio dado; nesse caso a única opção é o LLM local.
6. **Agregar** quando a tarefa é narrativa (U3): a ficha de fatos leva totais por categoria, contagens
   e percentuais de metas, nunca a lista de lançamentos.
7. **Pseudônimos estáveis por lote:** `item_07` em vez do id do banco; a tabela de volta fica só na
   memória do processo.
8. **Pré-visualização:** a pessoa vê exatamente o texto que vai sair (3.4).

Exemplo (dados do apêndice):

```
Antes:  2026-10-12  PAG*JOSEMARIA  -38,00  conta Nubank 1234
Depois: item_01 | PAG*[PESSOA] | R$ 30-50
Antes:  2026-10-18  STEAMGAMES.COM  US$ 19,99 -> R$ 109,15
Depois: item_02 | STEAMGAMES.COM | R$ 100-150 | compra internacional
```

### 3.4 Opt-in por lote

- Cada uso de IA tem um interruptor próprio em Ajustes, **desligado por padrão**: "Sugerir categoria
  com IA local", "Sugerir categoria com o Claude (envia dados)", "Servidor MCP".
- IA local ligada: roda quando a pessoa abre a revisão do mês, sem envio.
- IA remota ligada: nunca roda em segundo plano. Na revisão, um botão "Pedir sugestão ao Claude
  para 12 lançamentos" abre a prévia do texto mascarado, o destino ("Anthropic, EUA, guardado por
  até 30 dias") e o custo estimado. Só envia com confirmação.
- Sem "lembrar minha escolha" para envio remoto (I): o custo de clicar é pequeno e o lote muda
  todo mês.

### 3.5 Registro do que foi enviado

Tabela local `ai_request` (proposta, I):

| Campo | Conteúdo |
|---|---|
| `id`, `created_at` | — |
| `destino` | `ollama_local`, `anthropic_api` |
| `modelo` | ex.: `qwen3.5:9b`, `claude-haiku-5-5` |
| `finalidade` | `categoria`, `fatura_pdf`, `resumo_semana` |
| `itens` | quantos lançamentos ou fatos |
| `payload_sha256` | hash do texto enviado |
| `payload_mascarado` | o texto exato enviado, **só para destino remoto**, apagado após 90 dias (I) |
| `tokens_entrada`, `tokens_saida`, `custo_usd` | do `usage` da resposta |
| `resultado` | quantas sugestões aceitas, editadas, recusadas |

Tela "O que saiu deste PC": lista por mês, com o texto enviado. Os logs de aplicação seguem a regra
de 03 §8: nada de valor, descrição ou título.

O MCP não passa pelo TomorrowPath depois que a ferramenta responde; o registro dele é do lado do
Claude. **Decidido em 26/10 (39): arquivo local próprio.** O servidor MCP grava uma linha por
chamada em `%LOCALAPPDATA%\TomorrowPath\logs\mcp-AAAA-MM.jsonl` (ferramenta, período pedido, quantos
itens, tamanho, resultado, origem, hash), sem o conteúdo, e o banco continua só leitura (04 §5.3).
Não usa stderr: no stdio o cliente pode ignorá-lo (V [M1]). Se o arquivo não puder ser gravado, a
ferramenta recusa a chamada. A tela "O que saiu deste PC" lê este arquivo e `ai_request`. Detalhe em
`07-mcp-e-automacao.md`, Respostas de 26/10, R5.

### 3.6 Retenção

| Onde | Quanto tempo | Fonte |
|---|---|---|
| Sugestão aceita | Vira regra e fica como histórico de correção | (I) |
| `payload_mascarado` | 90 dias | (I, proposta) |
| Anthropic, API | até 30 dias; até 2 anos se sinalizado por violação de política | (V [A3]) |
| Anthropic, Batch | 29 dias | (V [A2]) |
| Anthropic, conta pessoal com treino permitido | 5 anos | (V [A6]) |
| Anthropic, conta pessoal sem treino | 30 dias | (V [A6]) |
| Anthropic, conteúdo sinalizado (API ou conta pessoal) | até 2 anos; pontuações de classificação até 7 anos | (V [A3][A7]) |
| PC, Claude Code | transcrição em `~/.claude/projects/` por 30 dias; `history.jsonl` sem prazo; texto puro | (V [A11]); como desligar em 07, R1 |
| PC, registro do MCP | 12 meses, sem conteúdo | (I, proposta de 07 R5) |
| Ollama local | Nada além do que o app gravar (I); não conferi se o Ollama guarda histórico de prompts da API em disco (NV) | — |

---

## 4. Segurança local

### 4.1 Modelo de ameaça

| Ameaça | BitLocker | SQLCipher | Keyring | Backup criptografado |
|---|---|---|---|---|
| PC ou disco roubado, desligado | **Protege** (V [S1]) | Protege o banco | — | — |
| Disco descartado ou vendido | **Protege** (V [S1]) | Protege o banco | — | — |
| Cópia do `.db` vazando (pasta sincronizada, Git, pendrive) | Não | **Protege** | — | Protege a cópia de backup |
| Backup em disco externo ou nuvem | Não (só se o externo também tiver BitLocker) | Protege | — | **Protege** |
| Malware rodando com o usuário logado | Não | Não, se ler a chave do keyring (I) | Não (04 §0.2) | Não |
| Token do Google lido de arquivo | — | — | **Protege** | — |

### 4.2 Cofre do Windows (keyring)

Já decidido em 04 §0.2: biblioteca `keyring` com o backend Windows Credential Locker, serviço
`tomorrowpath`, sem fallback em texto. Entram também, se e quando existirem (I):

| Segredo | Chave |
|---|---|
| Chave da API da Anthropic | `anthropic.api_key` |
| Chave do backup | **não**: precisa sobreviver à perda do perfil do Windows. Fica no gerenciador de senhas do dono, com cópia impressa (I) |

O keyring protege contra arquivo vazado, não contra processo local (04 §0.2). O servidor MCP
continua sem importar `keyring` (04 §5.3).

### 4.3 Criptografia do banco em repouso

| | BitLocker | SQLCipher |
|---|---|---|
| O que é | Criptografia do volume inteiro (V [S1]) | SQLite com cada página criptografada: AES-256 em CBC, IV por página, chave derivada por PBKDF2-HMAC-SHA512 com 256.000 iterações; WAL e journal também; **arquivos temporários não**, então `temp_store` em memória (V [S2]) |
| Disponível | Windows Pro, Enterprise, Education (V [S1]); o PC do dono é Windows 11 Pro (V, local). "Device encryption" existe em todas as edições quando o hardware atende; com conta local só, "it remains unprotected even though the data is encrypted" (V [S1]) | Community Edition, licença BSD-3-Clause (V [S3]). Para Python no Windows: `sqlcipher3-wheels` 0.5.7 (07/01/2026), com wheel `cp312-win_amd64`; **fork não oficial**, licença zlib (V [S4]) |
| Custo para o produto | Nenhum código | Dependência binária nativa de fork não oficial; a chave precisa estar disponível a cada processo (web e MCP); ferramentas comuns de SQLite deixam de abrir o banco; backup e migração mudam; sem número oficial de impacto em desempenho (V [S2]) |
| Estado no PC do dono | **Não verificado**: `manage-bde -status C:` pede administrador (NV) | — |

**Recomendação:** BitLocker, sim, como pré-requisito do guia de instalação (o dono confere com
`manage-bde -status C:` num PowerShell de administrador e guarda a chave de recuperação fora do
PC). SQLCipher, não no MVP: o risco que ele cobre a mais (cópia do `.db` vazando) se resolve com
banco em `%LOCALAPPDATA%` (não sincronizado), backup sempre criptografado e o teste que já existe
de "não copiar `.db` aberto em WAL" (03 §8). Reavaliar se o banco um dia precisar morar numa pasta
sincronizada (I).

### 4.4 Backup criptografado

Proposta (I):

1. Snapshot consistente pela API de backup do SQLite (03 §8, [S6] de 03).
2. Criptografar o arquivo com AES-256-GCM (biblioteca `cryptography`), chave derivada de uma frase
   secreta com scrypt. A frase fica com o dono, não no keyring.
3. Nome do arquivo sem dado pessoal: `tomorrowpath-2026-10-24.tpbak`.
4. Destino escolhido pelo dono: disco externo, OneDrive. Na nuvem, só o arquivo criptografado.
5. Teste de restauração mensal no próprio app: abrir o backup numa cópia temporária, conferir
   `integrity_check` e contagem de tabelas, apagar a cópia.
6. Segredos do keyring não entram no backup; restaurar exige reconectar o Google (03 §8).

### 4.5 O que muda com a PWA no celular via Tailscale

O desenho de acesso está em 04 §4 e ADR-10. O que muda em privacidade (I, salvo marcação):

| Mudança | Risco | Regra |
|---|---|---|
| O celular passa a guardar dados (cache do service worker com o último Hoje, fila no IndexedDB) | Celular perdido mostra agenda, tarefas e o próximo vencimento | Cache só do Hoje; **nenhuma lista de lançamentos offline**; valores do Hoje limitados a "próximo vencimento"; botão "Apagar dados deste celular" |
| Revisão de lançamentos no celular (F-04) | Dados financeiros na tela, na rua | Online apenas, sem cache; nada de IA disparada pelo celular |
| PDF enviado do celular | Arquivo passa pela tailnet e pelo navegador | Upload direto ao PC; a PWA não guarda cópia; a senha do PDF é pedida no PC ou digitada e descartada (03 §8) |
| Nome da máquina no log público de certificados | Vaza o nome se for pessoal (V, 04 §4.2) | Nome neutro (`casa-01`) |
| Conta do Tailscale comprometida | Acesso às rotas do celular | 2FA no provedor de login do Tailscale; rotas do celular limitadas (04 §4.4) |
| IA | — | Toda chamada de IA, local ou remota, sai do PC. O celular só mostra a sugestão já pronta |

---

## 5. Recomendação

### 5.1 Por fase

| Fase | O que entra | Por quê |
|---|---|---|
| **MVP** | **Nenhuma IA.** Entram as bases: normalização de descrição, regras que aprendem (F-16), conferência de total na leitura de PDF (F-13), BitLocker no guia, backup criptografado, logs sem conteúdo | A meta de ≥ 80% sem toque no 3º mês se mede sem IA. Se for atingida, U1 vale pouco |
| **V1** | **F-44 MCP** com os guardrails abaixo, incluindo o aviso sobre treino (G12). Um prompt MCP para U6 (quebrar meta em marcos) | Zero código de IA no produto; cobre U4, U5 e U6 sob demanda |
| **V1.x, se o 3º mês mostrar < 80% sem toque** | **U1 com Ollama local**, depois de passar no conjunto de 200 lançamentos | Ataca exatamente o que sobra; nada sai da máquina |
| **Depois** | U2 (PDF sem leitor) com LLM local e total conferido; U3 (resumo da semana) local, a partir da ficha de fatos | Só quando houver banco sem leitor ou pedido de resumo |
| **Só se o local falhar e o dono aceitar** | Claude pela API, opt-in por lote, texto mascarado, Haiku 5.5 para categoria e Sonnet 5.5 para extração | Melhor qualidade, mas os dados saem por até 30 dias |
| **Nunca** | IA que grava sem confirmar, reagenda ou move evento; LLM calculando número exibido; PDF inteiro para nuvem; conselho de investimento; IA lendo diário; IA disparada pelo celular | Princípios do brief e riscos da seção 1.2 |

### 5.2 Guardrails desde o início

Entram no produto a partir do MVP, mesmo sem IA, porque moldam o código que a IA vai usar depois.

| # | Guardrail | Desde |
|---|---|---|
| G1 | **IA desligada por padrão**, um interruptor por uso, texto claro sobre destino e retenção | MVP (Ajustes já prevê o espaço) |
| G2 | **Nenhum número exibido vem de LLM.** Totais, saldos, parcelas, capacidade e ritmo saem do `core/` com teste | MVP |
| G3 | **Sugestão nunca grava sozinha.** Estado `sugerido` distinto de `confirmado`; aceite explícito, individual ou em lote revisado; aceite vira regra | MVP (o modelo de dados já separa prévia e confirmado, 03 §9) |
| G4 | **Arquivo bruto nunca vai para LLM remoto.** PDF é lido localmente; para fora só linhas mascaradas | MVP |
| G5 | **Saída sempre estruturada e validada:** JSON Schema com `enum` fechado de categorias e a opção "não sei"; resposta fora do schema é descartada | Na primeira IA |
| G6 | **Conferência de totais** em toda extração de fatura, com ou sem IA; sem bater, não grava | MVP (F-13) |
| G7 | **Texto gerado só cita números da ficha de fatos:** cada número do texto é procurado na ficha; se algum não estiver, o texto é descartado | Na primeira IA narrativa |
| G8 | **Texto de terceiros é dado, nunca instrução:** descrições e títulos vão delimitados; a IA não tem ferramentas que agem; a saída só escolhe dentro do schema | Na primeira IA |
| G9 | **Mascaramento local** (3.3) com testes de fixture para CPF, cartão, Pix e nomes | Antes de qualquer envio remoto |
| G10 | **Opt-in por lote com prévia** do texto exato, destino, retenção e custo; nada remoto em segundo plano | Antes de qualquer envio remoto |
| G11 | **Registro do que saiu** (`ai_request`) e tela "O que saiu deste PC" | Antes de qualquer envio remoto |
| G12 | **MCP:** só leitura, sem rede, sem keyring (04 §5); Ajustes avisa para desligar o uso para treino na conta do Claude, que pode levar a retenção a 5 anos (V [A6]) | V1 |
| G13 | **Ollama travado no local:** `OLLAMA_NO_CLOUD=1`, `OLLAMA_HOST` em 127.0.0.1, tags `-cloud` recusadas pelo cliente do app | Na primeira IA local |
| G14 | **Nada de dado pessoal em schema** (enum de comerciante, nome de pessoa), porque o schema fica em cache por 24 h na API (V [A2]) | Antes de qualquer envio remoto |
| G15 | **Tom sem culpa:** prompts com fatos neutros; avaliação do texto inclui "não julga, não cobra" | Na primeira IA narrativa |
| G16 | **Avaliação antes de ligar:** conjunto local de 200 lançamentos, critério de acerto e de erro grave; modelo novo só entra se passar | Na primeira IA |
| G17 | **Segurança de base:** BitLocker no guia de instalação, backup criptografado com teste de restauração, logs sem conteúdo (03 §8) | MVP |

### 5.3 Perguntas para o dono

Respondidas em 26/10: Max x20 com a conta compartilhada; treino que o dono acredita desligado (36);
BitLocker desligado hoje, recomendado ligar (38); lançamentos mascarados aceitos sem histórico visível
(37, ver "Respostas de 26/10"); registro do MCP em arquivo próprio (39).

1. A outra pessoa pode ter a própria conta do Claude?
2. Há um e-mail só seu para a organização do Console que receberia os lançamentos mascarados?

---

## 6. Fontes

Todas acessadas em **24/10/2026**.

### Anthropic (também conferidas pela skill `claude-api`, cache de 2026-10-06)

| Ref. | Fonte | O que foi verificado |
|---|---|---|
| A1 | [Pricing](https://platform.claude.com/docs/en/about-claude/pricing) | Preços de Haiku 5.5, Sonnet 5.5, Opus 5.5; cache 0,05× em Sonnet/Opus 5.5; escrita 1,25×/2×; Batch 50%; `inference_geo: "us"` 1,1×; Haiku 5.5 acima de 100 mil tokens |
| A2 | [API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention) | "Retained data is never used for model training without your express permission"; Batch 29 dias e fora de ZDR; cache de prompt não guarda conteúdo; schema em cache por até 24 h; ZDR como acordo |
| A3 | [How long do you store my organization's data](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data) | API apaga entradas e saídas "within 30 days"; sinalizadas até 2 anos; pontuações até 7 anos |
| A4 | [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) | Modelos suportados; garantia por decodificação restrita e exceções; limitações de schema; não pôr dado protegido no schema |
| A5 | [PDF support](https://platform.claude.com/docs/en/build-with-claude/pdf-support) | 32 MB, 600 páginas, sem senha; página como texto + imagem; 1.500–3.000 tokens de texto por página |
| A6 | [Updates to our consumer terms](https://www.anthropic.com/news/updates-to-our-consumer-terms) | Vale para Free, Pro e Max (inclui Claude Code nessas contas); escolha do usuário; 5 anos se permitir treino, 30 dias se não; API e termos comerciais fora |

Acrescentadas pela M3 em **26/10/2026**. A2 e A3 foram relidas nesse dia (A3 diz "Last updated: July
1, 2026").

| Ref. | Fonte | O que foi verificado |
|---|---|---|
| A7 | [How long do you store my data?](https://privacy.claude.com/en/articles/10023548-how-long-do-you-store-my-data) (atualizado em 01/07/2026) | Consumidor: apagado em até 30 dias; treino ligado até 5 anos; sinalizado 2 anos e pontuações 7 anos; feedback 5 anos |
| A8 | [Log in to your Console account](https://support.claude.com/en/articles/13371040-log-in-to-your-console-account) (atualizado em 18/08/2026) | Console e claude.ai são contas separadas, com o mesmo e-mail possível |
| A9 | [Cost and usage reporting in the Claude Console](https://support.claude.com/en/articles/9534590-cost-and-usage-reporting-in-the-claude-console) | Uso em tokens e custo em dólares por modelo, chave e workspace; sem divisão por usuário; papéis Developer, Billing e Admin. Não fala de conteúdo |
| A10 | [Consumer Terms](https://www.anthropic.com/legal/consumer-terms) | Proíbe compartilhar o login e deixar a conta disponível a outra pessoa |
| A11 | [Explore the .claude directory](https://code.claude.com/docs/en/claude-directory.md) | Arquivos locais do Claude Code, prazos, texto puro, `claude purge` |
| M1 | [MCP, Transports (2025-11-25)](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) | stdout só com mensagens MCP; stderr livre e possivelmente ignorado |

### LLM local

| Ref. | Fonte | O que foi verificado |
|---|---|---|
| O1 | [Ollama — Windows](https://docs.ollama.com/windows) | Windows 10 22H2+, driver NVIDIA 551.61+, `%HOMEPATH%\.ollama`, `OLLAMA_MODELS`, API em `localhost:11434` |
| O2 | [Ollama — FAQ](https://docs.ollama.com/faq) | Escuta em 127.0.0.1:11434; `OLLAMA_HOST`; "We don't see your prompts or data when you run locally"; `OLLAMA_NO_CLOUD=1`; contexto padrão 4.096; descarrega após 5 min |
| O3 | [Ollama — Structured outputs](https://registry.ollama.ai/blog/structured-outputs) | Parâmetro `format` com JSON Schema; Pydantic. Lido por resultado de busca, não pela página inteira (V\*) |
| O4 | [llama.cpp no GitHub](https://github.com/ggml-org/llama.cpp) | Binários prontos, winget, `llama-server` compatível com OpenAI, GBNF, MIT |
| O5 | [Ollama — qwen3.5](https://ollama.com/library/qwen3.5) | Tags e tamanhos; contexto 256K; texto e imagem; "201 languages and dialects" |
| O6 | [Ollama — gemma4](https://ollama.com/library/gemma4) | Tags e tamanhos; contexto 128K/256K; texto e imagem |
| O7 | [Open Portuguese LLM Leaderboard (PROPOR 2026)](https://aclanthology.org/2026.propor-1.7/) e [agregador benchmarklist](https://benchmarklist.com/models/google-gemma-3-12b-pt/) | Leaderboard de português europeu; Gemma 3 12B 72,3% (fonte secundária, V\*) |
| O8 | [willitrunai — Qwen 3.5 9B na RTX 5070 Ti](https://willitrunai.com/can-run/hf-unsloth--qwen3-5-9b-gguf-on-rtx-5070-ti-16gb) | Estimativa calculada de ~105–112 tokens/s; **não é medida** (I) |

### Legislação

| Ref. | Fonte | O que foi verificado |
|---|---|---|
| L1 | [Lei 13.709/2018 (LGPD), texto compilado no Planalto](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm) | Art. 4º, I; art. 5º, II, III e XI; art. 12; art. 46 (texto baixado e lido) |
| L2 | [Questão comentada sobre o art. 4º (QConcursos)](https://www.qconcursos.com/questoes-de-concursos/questoes/60667612-a6) | Exemplo da agenda pessoal e leitura restrita de "exclusivamente". Material de estudo, não interpretação da ANPD (V\*) |

### Segurança

| Ref. | Fonte | O que foi verificado |
|---|---|---|
| S1 | [Microsoft — BitLocker overview](https://learn.microsoft.com/en-us/windows/security/operating-system-security/data-protection/bitlocker/) | Volume inteiro; contra roubo e descarte; edições Pro/Enterprise/Education; device encryption e o caso da conta local |
| S2 | [SQLCipher — Design](https://www.zetetic.net/sqlcipher/design/) | AES-256-CBC por página, PBKDF2-HMAC-SHA512 256.000 iterações, WAL/journal criptografados, temporários não; sem número de desempenho |
| S3 | [SQLCipher no GitHub](https://github.com/sqlcipher/sqlcipher) | Community Edition BSD-3-Clause |
| S4 | [sqlcipher3-wheels no PyPI](https://pypi.org/project/sqlcipher3-wheels/) | 0.5.7 de 07/01/2026; wheels win_amd64 de cp38 a cp314; fork não oficial; zlib |

### Locais

- PC do dono, 24/10/2026: `nvidia-smi --query-gpu=name,memory.total,driver_version` e
  `Get-CimInstance` (RAM, CPU); `manage-bde -status C:` negado sem administrador.
- `docs/plan/01-product-brief.md`, `03-arquitetura.md` §2, §4.4, §8–10, `04-integracoes.md`
  §0.2, §4, §5; `docs/research/01-financas.md` §4, `02-rotina-e-agenda.md` §2,
  `05-sintese.md`, `06-arquivos-bancarios.md` §5–6.

### Não verificado nesta pesquisa

- Qualidade de qualquer modelo local em categorização e extração de fatura em pt-BR.
- Velocidade real de `qwen3.5:9b` e `gemma4:12b` na RTX 5070 Ti.
- Licenças dos pesos de Qwen 3.5 e Gemma 4 (as páginas do Ollama não dizem).
- Se o Ollama guarda em disco o histórico de prompts recebidos pela API.
- Endereço padrão do `llama-server` e suporte direto a JSON Schema no llama.cpp.
- Nome exato da opção de limite de gasto no Console da Anthropic.
- Página de "prompts" da especificação MCP.
- Estado do BitLocker no PC do dono.
