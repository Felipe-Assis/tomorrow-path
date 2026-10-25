# Contexto comum para todos os workers

Leia este arquivo inteiro antes do seu brief. Ele vale para todo worker despachado pelo
coordenador via Orca nesta fase de ideação.

## O projeto

> **Nome do produto: TomorrowPath** (uma palavra, T e P maiúsculos), decisão do dono em
> 2026-10-24. Alguns documentos e briefs anteriores dizem "Mirante" (nome proposto pela
> exploração de marca e depois trocado): leia como TomorrowPath. Pastas e nomes técnicos
> continuam `tomorrow-path`.

- Repositório: `C:/Users/Felipe/Documents/GitHub/tomorrow-path`.
- Ideia: um app pessoal de planejamento de vida que junta, num lugar só:
  - **finanças**: importar planilhas, extratos bancários (OFX/CSV/PDF) e a fatura mensal do
    cartão; organizar entradas e saídas; categorizar; mostrar visualizações;
  - **rotina**: tarefas do dia, reuniões, agenda (possível conexão com Gmail e Google Calendar);
  - **objetivos e interesses**: metas pessoais, hábitos, hobbies, o que estou lendo, o que estou
    jogando, e outros interesses (literatura, jogos, filmes etc.), que também podem virar metas.
- Usuário: uma pessoa (Felipe), no Brasil, Windows 11, interface em pt-BR.
- Estágio: **ideação e planejamento** (reforçado pelo dono em 2026-10-24). Nada de código de
  produto, scaffolding, instalação de dependências ou app funcionando. Os entregáveis são
  documentos, identidade visual (logo, paleta, tipografia, iconografia, ilustrações) e mockups
  estáticos em HTML com dados de exemplo, que servem só para visualizar.

## Os dois apps irmãos que já existem

Ambos são apps pessoais local-first, em pt-BR, com backend Python/FastAPI + SQLite (WAL) e
frontend React 19 + Vite + TypeScript, CSS puro por componente (BEM) com tokens, sem Tailwind,
sem CSS-in-JS, fontes self-hosted. Cada um tem um design system documentado em `MASTER.md`.

| App | Caminho | Conceito visual | Porta |
|---|---|---|---|
| Reading Room / Stacks Library (livros) | `C:/Users/Felipe/Documents/GitHub/stacks/librarian/webapp` | sala de leitura quente, madeira e papel, acento ouro | 8788 |
| Gaming Room (jogos) | `C:/Users/Felipe/Documents/GitHub/gaming-room` | sala de jogos escura iluminada pela arte, acento azul "plasma" | 8790 |

Regra-mãe compartilhada pelos dois: "um lugar, não um dashboard"; o conteúdo (capas, arte) é a
cor da tela e o chrome fica quieto; um único acento de UI; status nunca só por cor.

**Os dois repositórios são somente leitura para você.** Não edite, não rode build, não rode
testes que escrevam no banco, não faça commit neles. O webapp do librarian é um repositório
privado aninhado dentro de um fork público (`stacks`): nunca copie conteúdo dele para fora deste
repositório e nunca sugira publicá-lo.

## Regras de escrita

- Escreva em pt-BR, com linguagem simples, natural e objetiva. Sem jargão desnecessário, sem
  frases genéricas, sem tom de marketing nos documentos de pesquisa.
- Prefira tabelas e listas curtas a parágrafos longos. Comece cada documento por um resumo de
  no máximo 10 linhas com as conclusões.
- Toda afirmação factual sobre produto de terceiro, preço, API ou limite técnico leva a fonte
  (URL) e a data de acesso. Marque o que é **verificado** (você leu na fonte) e o que é
  **inferido** (dedução sua). Se não conseguiu verificar, diga.
- Seja opinativo nas recomendações: diga o que você faria e por quê.
- Não invente números de mercado nem citações de usuários. Reviews e reclamações citadas devem
  ter fonte.

## O que você pode e não pode tocar

- Escreva **apenas** os arquivos listados no seu brief, dentro de `tomorrow-path`.
- Não faça commit, branch, tag ou push. O coordenador integra os arquivos.
- Não instale dependências globais nem crie containers Docker.
- Se precisar de arquivos temporários, use uma pasta `tmp/` dentro da sua área de saída e
  apague-a ao terminar.

## Fim do trabalho

Ao terminar (ou se ficar impedido), envie o `worker_done` do Orca exatamente uma vez, usando os
IDs do preâmbulo, com `--outcome succeeded` ou `--outcome failed`, um resumo de três frases e
`--report-path` apontando para o seu documento principal. Depois disso, pare.
Se precisar de uma decisão do coordenador no meio do caminho, use o comando `ask` do preâmbulo.
