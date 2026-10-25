# Brief R8 — IA no TomorrowPath e privacidade

Leia antes: `docs/orquestracao/contexto-comum.md`, `docs/plan/01-product-brief.md` (F-44 e o que
está fora), `docs/plan/04-integracoes.md` §5 (MCP), `docs/plan/03-arquitetura.md` §8,
`docs/research/01-financas.md` §4 e `06-arquivos-bancarios.md` §5.

Skill: `claude-api` para qualquer afirmação sobre modelos, preços e recursos da Anthropic.

## Saída (único arquivo)

`docs/research/09-ia-e-privacidade.md`

## O que fazer

1. **Onde IA ajuda de verdade** no TomorrowPath, com exemplos concretos: sugerir categoria do que
   as regras não resolveram; ler fatura em PDF de banco sem leitor dedicado; resumir a semana;
   responder perguntas sobre os próprios dados ("quanto gastei com jogos este ano?"); propor o
   plano do dia sem reagendar sozinho; transformar uma meta vaga em marcos. E onde não ajuda ou
   atrapalha (decidir pelo usuário, inventar números).
2. **Opções técnicas**, comparadas: LLM local (Ollama, llama.cpp; modelos atuais pequenos que
   rodam num PC Windows com GPU NVIDIA; desempenho e qualidade em pt-BR para classificação e
   extração), Claude pela API (custos atuais, cache de prompt, saída estruturada), e o caminho
   MCP (o usuário pergunta ao Claude Desktop/Code, e os dados saem só quando ele pergunta).
3. **Privacidade e LGPD para um app pessoal**: o que é dado sensível aqui (financeiro, agenda),
   o que nunca deve sair da máquina, anonimização antes de mandar para um LLM remoto (máscaras,
   agregação), opt-in por lote, registro do que foi enviado, retenção. O que a LGPD exige ou não
   de um app de uso estritamente pessoal (com fonte).
4. **Segurança local**: cofre do Windows (keyring), criptografia do banco em repouso (SQLCipher ou
   BitLocker), backup criptografado, o que muda com a PWA no celular via Tailscale.
5. **Recomendação**: o que entra no MVP (provavelmente nada de IA obrigatória), V1 e depois;
   quais guardrails ficam no produto desde o início.
6. Fontes com URL e data de acesso.

## Restrições

Pesquisa e documento; sem commits; não chamar APIs pagas nem instalar modelos. Fato com fonte e
data; marque verificado/inferido.

## Aceite observável

As 6 seções; tabela comparando as opções técnicas com custo, privacidade, qualidade esperada e
esforço; lista de guardrails.
