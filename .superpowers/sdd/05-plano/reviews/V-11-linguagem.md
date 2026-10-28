# Revisão de linguagem — docs da V1 (V-11)

Branch: `wp/V-11-docs-v1` · Commit da revisão: `d58ebe4 Revisa a linguagem dos docs da V1`
Base da revisão: `git diff main...HEAD` (arquivos `.md`), contra `docs/brand/02-voz-e-tom.md` §6 e §6.3.
Gate: `scripts/check.ps1 -SoDocs` verde (varredura de segredos e privacidade das fixtures).

## O que mudou

Só correções de linguagem e formatação. Nenhum fato, número, nome de arquivo, comando ou decisão foi alterado.

| Arquivo | Mudança |
|---|---|
| `docs/guia-do-usuario.md` | Recuo das três linhas finais do alerta de assinatura no item 6 do fechamento, que tinham saído da lista. |
| `docs/guia-do-usuario.md` | "Até esses passos, três conferências ficam abertas:" → "Até lá, três conferências ficam abertas:". "Até esses passos" não se diz assim. |
| `docs/dev/automacao.md` | "nenhum worker registrou a tarefa no Agendador nem chamou o `claude -p` de verdade" → "a tarefa ainda não foi registrada no Agendador e o `claude -p` ainda não rodou de verdade". "Worker" é termo interno do Orca, fora do texto dos docs. |
| `README.md` | Linha de 200+ caracteres quebrada em duas, no parágrafo "Estado". Só formatação. |

## Verificado e sem mudança

- Termos proibidos da §6.3 (marco, modo, ritual, folga, palco, protagonista, manchete, coube, apoio, recolhido, zona) não aparecem no texto novo.
- Não há erro de acentuação nem palavra repetida no texto adicionado.
- Os dois-pontos e ponto e vírgula dos docs de produto ficam: a §6.2 é regra de manchete de tela, não de documentação.

## Notas (dúvida de conteúdo, não alterado)

1. `docs/plan/01-product-brief.md`, critério "Dado novo no MCP sem decisão": "zero:" no início da célula não diz zero de quê. Sugiro "zero casos:" ou "nenhum:". Não mexi porque é critério de medição.
2. `docs/dev/automacao.md`, "Trava": a frase do trecho "trava com mais de 20 minutos… e uma trava curta do sistema (`revisoes.takeover`) serializa a recuperação, inclusive se o processo morrer" é longa e mistura duas ideias. Vale dividir em duas frases; é reescrita de conteúdo, por isso deixei.
3. `docs/dev/automacao.md`, "O `--bare` não é usado…": o parágrafo repete a mesma dúvida que aparece em 07 (seção de atualização) e em ADR-12. Pode ficar; só confirmo que a repetição é intencional.
4. Termo "fichas" (resumos que o MCP devolve) aparece em `dados-do-dia.md`, `04`, `07`, ADR-12 e no `automacao.md`. Não aparece no guia do usuário, mas é jargão para quem lê fora do projeto. Decidir se a `01` ganha um glossário curto ou se o termo muda para "resumos".
5. `docs/plan/06-decisoes-pendentes.md`, decisão 53: "(R11 sugeria `settings`)" usa a sigla de um requisito sem legenda neste trecho. Fica para quem lê o R11.
6. `docs/plan/04-integracoes.md`, seção Pluggy: "se renova após 110 minutos" está correto, mas "a cada 110 minutos" diz melhor a ideia de renovação periódica. Não alterei.
7. `docs/guia-do-usuario.md`, "Passos que dependem de você": a linha da DriveWealth diz "Só o de setembro de 2026 foi visto até agora". Frase clara, mas o dono pode querer confirmar que o PDF de setembro é o único lido.

## Pendências

Nenhuma bloqueante. Gate verde. Notas 1 a 7 ficam para decisão do dono ou do autor do conteúdo.
