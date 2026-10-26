# Revisão de linguagem — iteração 7 (worker H)

Escopo: linguagem e formatação dos sete arquivos listados no brief (`it7-consolidacao.md`, seção H),
contra `docs/brand/02-voz-e-tom.md` §6. Não mudei conteúdo técnico, IDs, números, caminhos, comandos,
decisões, tabelas nem critérios de aceite. Sem commits.

## Alterações por arquivo

**`docs/plan/01-product-brief.md`**
- "Folga embutida" → "Margem embutida" (princípio 4; termo da lista de voz, §6.3).
- "chrome quieto" → "interface discreta" (princípio 7; jargão de design).
- "09:30 daily (15 min)" → "09:30 reunião diária (15 min)" (apêndice; termo em inglês sem necessidade).

**`docs/plan/05-plano-de-implementacao.md`**
- Resumo: a frase longa sobre implementadores e ondas foi dividida em duas.
- Princípio 7: "na ordem do DAG" ganhou a explicação "(grafo de dependências, §4)" na primeira ocorrência.
- Títulos das fases 1, 2 e 3 em §3: "MVP fase N —" → "MVP — fase N:", o mesmo padrão do brief.

**`docs/plan/08-gate-e-verificacao.md`**
- §10: "desencontros" → "divergências".

**`docs/plan/09-fase-menos-1.md`**
- §2.1: "o Inter tirou" → "o Inter deixou de oferecer esses formatos" (linguagem informal).
- Início: "arquivos de mentira" → "arquivos fictícios".
- §1: "a referência do alvo" → "a referência para o alvo".

**`docs/adr/11-investimentos-e-moeda-do-ativo.md`**
- Sem alterações. Revisado: texto técnico, frases longas só nos itens 3 e 4, mantidos por serem a regra.

**`.superpowers/sdd/05-plano/global-constraints.md`**
- §8: "Copy em pt-BR" → "Texto da interface em pt-BR".

**`.superpowers/sdd/05-plano/codex-contract.md`**
- "(YAGNI)" → "não crie nada que o WP não pede" (sigla sem explicação).

Não encontrei typos nem problemas de acento nos trechos lidos. Os arquivos estão em UTF-8.

## Notas em aberto (não editadas)

1. **Termo de voz em critério de aceite.** `05` §3, WP 1.8, aceite: "Mercado tem 11.978 de folga". Trocar para "margem" mexe no texto literal de um critério. Decisão do coordenador.
2. **Termo de voz em documento.** `ADR-11`, linha 61: "aporte". A lista da voz vale para a tela. Mantive, porque o ADR é documentação. Confirmar se o padrão é esse.
3. **"Erro HTTP plano"** (`global-constraints` §6). "Plano" pode ser lido como "plano de ação". Pode virar "erro HTTP simples". Não mexi por haver uso técnico próximo.
4. **Títulos de fase não seguem o mesmo padrão nos dois documentos.** O brief usa "Fase 0 — fundação" (sem "MVP") e "MVP — fase 1: …". O `05` agora usa "MVP — fase N:" também. "Fase 0" ficou como está nos dois. Confirmar se a Fase 0 deve ganhar um prefixo.
5. **Frases longas em blocos de dados.** `01` linhas 279–289 (dia de exemplo e categorias de outubro) e a linha 70 (termos de `02-voz-e-tom.md`, "Vocabulário fixado") são longas. Dividi-las mexe na estrutura do apêndice, então deixei. Se quiser, faço numa passada própria.
6. **Tabelas longas do `05` (§3, §4 e §6).** As células de aceite são muito grandes. Quebrar linhas dentro de célula ou trocar células por listas mudaria a estrutura de tabela, que o brief pede para não mexer. Deixei como estão.
7. **Termos técnicos mantidos.** DAG (agora explicado), K (keystone, explicado na primeira ocorrência), e2e, axe, keyring, PWA, Serve, UNC, NTLM e "pixel" (no sentido de "antes de qualquer pixel no código"). Não troquei por serem termos de time ou de segurança.
8. **`ADR-11` "Registro".** "a implementação valida" soa estranho. Pode ser "a implementação confirma". Não alterei, por ser texto de status.
