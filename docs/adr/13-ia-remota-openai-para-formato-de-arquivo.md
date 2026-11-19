# ADR-13 — IA remota (OpenAI) para entender arquivo que o app não reconhece

A OpenAI pode receber linhas mascaradas de uma planilha ou de um PDF que nenhum leitor do app reconhece, para
propor como ler o arquivo. Só com o interruptor ligado, só por pedido do dono a cada arquivo, com prévia do texto
exato e registro do que saiu. A IA propõe; o leitor local lê, confere e o dono confirma.

**Registro:** 02/11/2026. **Estado em 19/11:** A-1 está em uso para planilhas CSV e XLSX.
I-3, a proposta para PDF de formato desconhecido, continua adiada. A fatura Inter com layout conhecido tem leitor local.
**Requisitos:** F-12, F-13. **Muda:** a regra G4 e o item 5 do mascaramento de
`docs/research/09-ia-e-privacidade.md` §3.3 e §5.2, e o "LLM remoto não por padrão" do brief, só para este uso.

## Contexto

Os leitores por banco (1.4 e 1.5) estão parados porque os extratos reais não chegaram. O dono quer carregar
planilhas antigas e extratos de qualquer banco agora. O mapeamento manual de colunas resolve a maior parte,
mas um PDF de fatura de banco sem leitor não tem colunas para mapear. O dono tem créditos da OpenAI e escolheu
mandar **linhas mascaradas com valor** (02/11/2026), sabendo que as regras anteriores reservavam valor exato
para LLM local.

## Decisão

1. **Uso único:** entender o formato de um arquivo de lançamentos. Nada de categoria, resumo, conselho ou
   leitura de outros dados por esta via. Outros usos pedem outro ADR.
2. **Desligado por padrão** (G1). Interruptor próprio em Ajustes › IA, com o destino e a retenção escritos.
3. **Chave no cofre** do Windows, entrada `openai.api_key`. Ajustes aceita a chave digitada e oferece
   "Trazer do .env" uma vez, quando o cofre está vazio e existe `OPENAI_API_KEY` no `.env` da raiz: o app lê
   só essa linha, em memória, grava no cofre e pede para apagar a linha. O app continua sem ler o `.env` para
   qualquer outra coisa.
4. **O que sai** (revisto em 02/11/2026 e 08/11/2026 após revisão de segurança): até 30 linhas do arquivo, célula
   por célula. Sai intacta só a célula que é inteira uma **data** num formato aceito ou um **valor monetário** bem
   formado. Toda outra célula sai como o **tipo** dela, calculado no PC, sem conteúdo: `[TEXTO]`, `[NUMERO]`,
   `[VAZIO]`, mais, por coluna, o tamanho médio e quantos valores distintos a coluna tem na amostra (para a IA
   distinguir descrição de categoria). Os cabeçalhos saem como aliases únicos pela posição (`coluna_1` etc.),
   acompanhados apenas de pistas de vocabulário fechado calculadas localmente, como `data`, `descricao`,
   `valor`, `debito` e `credito`. Nenhum trecho livre do cabeçalho sai. O app traduz todas as referências
   da sugestão de volta aos nomes originais no PC e valida novamente o contrato integral; alias desconhecido
   ou nome original duplicado em uma coluna referida é recusado. A API pública continua usando os nomes
   originais, como o leitor local e os perfis salvos. Nunca sai o arquivo inteiro, o nome do arquivo, o nome da
   conta, saldo de cabeçalho nem metadados antes do cabeçalho. Motivo: o mascaramento de texto livre reprovou
   quatro vezes com variações plausíveis (contexto em outra coluna, URL sem esquema); para descobrir o formato, a IA
   não precisa ler a descrição. No PDF (I-3) vale o mesmo: cada linha sai como sequência de tokens em que só data e
   valor ficam e o resto vira tipo; a IA aponta a linha e a posição dos campos, e o app recorta a descrição no PC.
5. **Por pedido, com prévia** (G10). O botão "Pedir sugestão à IA" mostra o texto exato, o destino
   ("OpenAI, EUA"), a retenção declarada pela OpenAI para a API e o custo estimado. Só envia ao confirmar. A
   confirmação vale para aquele texto (hash conferido no envio). Nada roda em segundo plano nem do celular.
6. **Saída estruturada e conferida** (G5, G8): para planilha, a resposta tem de caber em
   `docs/contracts/import-mapping-v1.schema.json`; para PDF, num schema de linhas que aponta a linha de origem.
   Resposta fora do schema é descartada. O conteúdo do arquivo vai delimitado como dado, nunca como instrução.
7. **Nenhum número vem da IA** (G2, G6). A IA devolve como ler. O leitor local aplica o mapeamento ao arquivo
   inteiro. No PDF, cada valor proposto tem de aparecer literalmente na linha de origem, e a soma tem de bater
   com o total impresso quando houver; sem bater, nada é gravado. Tudo passa pela prévia da importação, com
   duplicatas, e o lote pode ser desfeito (ADR-05).
8. **Registro** (G11): tabela `ai_request` com destino, modelo, finalidade, quantidade de linhas, hash, o texto
   enviado (apagado após 90 dias), tokens e custo. Ajustes › IA mostra "O que saiu deste PC".
9. **Rede:** destino fixo `https://api.openai.com`, sem redirect, sem proxy do ambiente, cliente com transporte
   injetável; nenhum teste faz rede real.
   Envios e mutações dos ajustes/chave de IA são serializados no app: apagar, desligar ou rotacionar
   espera o envio já admitido terminar antes de confirmar. Depois da confirmação não começa envio com
   autorização antiga. A espera é assíncrona, restrita à IA e sem transação de banco durante a rede.

10. **Avaliação antes de ligar (G16, adaptada em 02/11/2026 pelo orquestrador):** para mapeamento de planilha a
   unidade é o layout, não o lançamento, e a IA não toca nos valores. O kit `tests/fixtures/ai_eval/` (layouts
   sintéticos com o mapeamento esperado) e `scripts/ai_eval_mapping.py` substituem os 200 lançamentos da G16. O
   dono roda o script com a chave real e só liga a função se passar com 100% em data, valor e sinal. Para PDF (I-3)
   vale o mesmo, com um kit de faturas sintéticas.

## Consequências

- O mapeamento manual continua sendo o caminho principal; a IA é o atalho quando o dono não quer mapear ou
  quando o PDF não tem leitor.
- Um perfil sugerido pela IA e confirmado vira perfil salvo; o próximo arquivo igual não chama a IA de novo.
- Se um dia houver LLM local capaz, a mesma interface troca o destino sem mudar a tela.
- Revisão de segurança obrigatória (Astra high) antes do merge do A-1 e do I-3.
