# OpenAI para as salas

Documentação oficial lida em 22/12/2026. Preços em USD, modo Standard, sem impostos. Nenhuma chamada à API foi feita. "Conta minha" marca estimativa.

**Recomendação:** comece por TF-IDF local. Use `text-embedding-3-small` só se a sala precisar ligar textos em português e inglês. Para classificar, prefira a Decisions API. Copie um módulo pequeno para cada sala.

## 1. Embeddings
- Modelos atuais: `text-embedding-3-small` (1.536 dimensões, US$ 0,02 por 1M de tokens) e `3-large` (3.072, US$ 0,13). [Guia][emb], [preços][preco]
- `dimensions` reduz o vetor. Sugiro 512: 2.000 vetores float32 ocupam 3,9 MB.
- Por pedido: até 2.048 textos, 8.192 tokens por texto e **300.000 tokens somados**. [Referência][embref]
- **2.000 sinopses de 120 palavras** (conta minha, 200 tokens cada, 400 mil no total): **US$ 0,008** no small e **US$ 0,052** no large. São pelo menos 2 pedidos.

## 2. Texto estruturado
- **`gpt-6-luna` existe e é o modelo leve atual**: US$ 0,10 de entrada, US$ 0,01 em cache e US$ 0,50 de saída por 1M. Aceita JSON Schema, Responses e Batch. [Modelo][luna] O preço registrado no TomorrowPath está correto.
- O raciocínio padrão é `medium`. Content e Social já enviam `none`. O TomorrowPath não envia `reasoning_effort`, então pode pagar por raciocínio.
- Com desconto: Batch, 50% em até 24 h, 50.000 pedidos ou 200 MB por lote [Batch][batch]; Responses em segundo plano, 30% (2 h) ou 40% (8 h), em beta [Segundo plano][bg].
- **Decisions API** (`/v1/decisions`, disponível para todos desde 22/10/2026): escolhe entre opções fixas e devolve probabilidades. Só `gpt-6-luna`, até 400 perguntas por pedido, **saída sem cobrança**. [Guia][dec]

| Classificar 500 itens (conta minha) | Tokens por item | Total |
|---|---|---|
| Responses com JSON Schema | 500 entrada, 40 saída | US$ 0,035 |
| O mesmo por Batch | iguais | US$ 0,018 |
| Decisions | 350 entrada | US$ 0,018 |

## 3. Imagem
- Atuais: `gpt-image-2.6-flare` (rápido) e `gpt-image-2.6-sunburst` (detalhe). Mesma tarifa por 1M: texto US$ 5, imagem de entrada US$ 8, saída US$ 30. O `gpt-image-2` sai do ar em 10/02/2027. [Flare][flare], [descontinuações][dep]
- Tamanho livre: lados múltiplos de 16 e até 3.840 px, proporção até 3:1, de 655.360 a 8.294.400 pixels. [Guia][img]
- Qualidade: `low`, `medium`, `high`, `xhigh`, `max` ou `auto`. `complexity` é separado e, se omitido, vale `high`.
- Fundo transparente: `background: "transparent"` com PNG ou WebP.
- Referência: `/v1/images/edits` aceita até 16 imagens, com máscara ou marcação. [Referência][edit]

| Saída por imagem | low | medium | high | xhigh | max |
|---|---|---|---|---|---|
| 16:9 ou 9:16 (1536x864, 864x1536) | 0,015 | 0,028 | 0,032 | 0,058 | 0,129 |
| 4:5 (1024x1280) | 0,022 | 0,037 | 0,045 | 0,081 | 0,184 |
| 1:1 (1024x1024) | 0,025 | 0,043 | 0,053 | 0,094 | 0,211 |

Valores da fórmula da calculadora oficial do guia, iguais para Flare e Sunburst. Somam-se o prompt (menos de US$ 0,004 com o limite atual de 2.000 caracteres) e as imagens de referência.

- **Regras:** não usar a imagem realista de alguém sem consentimento de modo que confunda, nem enganar. [Políticas][pol], em vigor desde 17/12/2026.
- **Origem:** imagens da API saem com Content Credentials (C2PA) e marca invisível SynthID. Conversão ou captura de tela pode apagar o C2PA. Não remova a marcação de propósito. [Ajuda][c2pa]

**`content-room/app/assistant_visual.py`:** modelo, rota, tamanhos e `quality` estão atuais. O que falta ou está defasado:
1. **Tempo:** a conexão desiste após 25 s sem resposta (`assistant_audio.py:129`), e o guia fala em até 2 minutos para pedidos complexos. O envio já contou no limite e pode ter sido cobrado. É o ajuste mais importante.
2. **`complexity`:** omitido, vale `high`. Para um estudo rápido, testar `low`.
3. **4:5:** acrescentar `1024x1280`.
4. **Sem suporte:** fundo transparente, edição com referência, custo na prévia e aviso sobre a marcação de origem.
5. O servidor repassa o PNG sem recodificar, o que deve preservar o C2PA. Não foi testado com imagem real.

## 4. Privacidade
- Dados da API não treinam modelos, salvo adesão explícita. [Controles de dados][dados]
- `store: false` evita guardar a resposta na Responses, que por padrão fica 30 dias. **Não desliga** os registros de abuso, de até 30 dias, ou mais por lei ou segurança. Retenção zero depende de aprovação.
- Embeddings e geração de imagem não guardam estado, só os registros de abuso. Na edição de imagem, envie `store: false`: com Sunburst, projetos com esse recurso guardam a edição por padrão. No Batch, a entrada fica até ser apagada e a saída expira em 30 dias por padrão.

## 5. Módulo comum: copiar
**Copiar é melhor.** As salas são instaladas separadas, precisam abrir sem as irmãs e têm dependências diferentes: Gaming tem httpx e keyring, Reading tem httpx, e Watch não tem nenhum dos dois. Marque a origem no topo (`# Origem: sala@sha`, como já faz `tomorrow-path/core/integrations/secrets.py`) e copie também o teste de contrato.

Menor forma: `ia.py`, com `http.client` da biblioteca padrão, e duas tabelas no banco da sala. `keyring` seria dependência nova em Reading e Watch.

| Parte | Regra |
|---|---|
| Cofre, prévia, limite por sessão | Como no Social: token de uso único, 180 s, revogação e chave só no cofre |
| `ia_cache` | Chave SHA-256 de tarefa, modelo, dimensões, versão da instrução e texto. Consultar antes da prévia, que mostra só o que falta enviar |
| `ia_gasto` | Reservar o custo máximo em transação antes do envio e acertar pelo `usage`. Sem resposta, manter a reserva. Recusar se passar do teto do mês |
| `embeddings(textos)` | small, 512 dimensões, partes de até 1.000 textos e 250 mil tokens estimados |
| `classificar(texto, opcoes)` | Decisions, `choice` |
| `resumir(texto)` | Responses, `effort: none`, `store: false`, JSON Schema |

- Os preços ficam em uma tabela datada. Modelo sem preço não envia.
- O teto local vale por sala. Para o total, crie um projeto na OpenAI com **limite mensal rígido**, que também existe por chave. O bloqueio não é instantâneo e pode passar um pouco. [Limites][gasto]
- Deixe Batch fora da primeira versão: exige arquivo, espera e limpeza para economizar centavos.

## 6. Sem IA: TF-IDF em Python puro
Python 3.12.1, Ryzen 7 5700X, 2.000 sinopses sintéticas de 120 palavras, metade PT e metade EN, 40 temas, só biblioteca padrão.

| Medida | Resultado |
|---|---|
| Criar o índice (mediana de 5) | 0,44 s |
| Consulta, 10 mais parecidas | 1,6 ms (p95 2,6 ms) |
| Vizinhas de todas as 2.000 | 3,4 s |
| Memória (`tracemalloc`) | 24 MB, pico 31 MB; só o índice, 6,5 MB |
| Vizinhas do mesmo tema | 99,2% |
| **Vizinhas em outro idioma** | **0%** |
| Comparação: cosseno sobre embeddings de 512 / 1.536 | 16 ms / 54 ms por consulta |

Velocidade e memória bastam. Os 99,2% são otimistas, porque os temas foram gerados com vocabulário próprio. O 0% mostra o limite real: sem palavras em comum, PT e EN não se encontram, mesmo com 30% das sinopses citando um nome comum aos idiomas. Embeddings devem ligar os dois idiomas, o que também falta provar com uma amostra real autorizada.

## Não verificado
- Contagem real de tokens, qualidade das respostas e acesso da conta aos modelos.
- Batch para GPT-Image-2.6: a página de preços traz tarifa, mas a página do modelo diz que não há suporte. Não conte com ele.

[emb]: https://developers.openai.com/api/docs/guides/embeddings
[embref]: https://developers.openai.com/api/reference/resources/embeddings/methods/create
[preco]: https://developers.openai.com/api/docs/pricing
[luna]: https://developers.openai.com/api/docs/models/gpt-6-luna
[batch]: https://developers.openai.com/api/docs/guides/batch
[bg]: https://developers.openai.com/api/docs/guides/background
[dec]: https://developers.openai.com/api/docs/guides/decisions
[flare]: https://developers.openai.com/api/docs/models/gpt-image-2.6-flare
[dep]: https://developers.openai.com/api/docs/deprecations
[img]: https://developers.openai.com/api/docs/guides/image-generation
[edit]: https://developers.openai.com/api/reference/resources/images/methods/edit
[pol]: https://openai.com/policies/usage-policies/
[c2pa]: https://help.openai.com/en/articles/8912793-c2pa-in-chatgpt-images
[dados]: https://developers.openai.com/api/docs/guides/your-data
[gasto]: https://developers.openai.com/api/docs/guides/spend-limits
