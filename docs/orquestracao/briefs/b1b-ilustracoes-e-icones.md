# Brief B1b — Ilustrações de estado e de abertura

Roda em paralelo com a B2b (identidade visual). Ícones do app e peças com logo ficam para a B1c,
depois que o logo final existir.

Leia antes, nesta ordem:
1. `docs/orquestracao/contexto-comum.md`
2. `docs/brand/01-decisao-de-direcao.md` (manda: território Mirante, paleta base §5, regras de
   ilustração §7a)
3. `docs/brand/01-plataforma-de-marca.md` e `02-voz-e-tom.md` (voz; já existem)
4. `docs/brand/00-exploracao.md` e `docs/brand/assets/exploracao/prompts.json` (o que você já
   gerou na B1 e o que ficou fraco)
5. Se já existirem quando você começar a gerar: `design-system/tomorrow-path/tokens.css` e
   `docs/brand/03-identidade-visual.md`. Se não, use a paleta base da decisão §5 e, para o tema
   escuro, um fundo verde-noite profundo (registre o valor usado para a B2b conferir).

## Saídas (só estes caminhos)

- `assets/brand/ilustracoes/` (PNG; SVG quando der para vetorizar à mão com fidelidade)
- `docs/brand/05-ilustracoes.md`: cada peça com a imagem, o prompt, onde é usada e o que foi
  ajustado depois de gerada.

## O que gerar (geração de imagens do Codex)

Uma ilustração por situação, em recortes planos de janela e horizonte, poucas cores:

1. Hoje sem agenda ("dia livre");
2. Dinheiro sem nenhuma importação ainda;
3. Metas sem nenhuma meta;
4. Salas fechadas (duas portas em arco, apagadas);
5. Volta depois de dias sem abrir (janela abrindo de manhã);
6. Fechamento do mês concluído (sucesso discreto);
7. Capa do almanaque do ano, sem texto (o título é composto depois com a fonte real).

Cada uma precisa funcionar nos temas claro e escuro: gere uma versão por tema ou uma versão com
fundo transparente testada sobre os dois fundos.

## Restrições

- Nada de texto dentro das imagens.
- Sem fotografia, sem rostos, sem paisagem turística reconhecível (nada de Pão de Açúcar), sem
  folhagem decorativa em excesso.
- Só as cores da paleta (corrija depois se o gerador escapar).
- Temporários em `assets/brand/tmp-ilustracoes/`, apagados no fim; se a política bloquear a
  remoção, peça ao coordenador pelo `ask`.
- Não altere nada fora das saídas acima. Sem commits.

## Aceite observável

- 7 ilustrações (com variantes de tema) em `assets/brand/ilustracoes/`.
- `docs/brand/05-ilustracoes.md` com cada peça e o prompt.
- `assets/brand/ilustracoes/conferencia.png` mostrando todas sobre os dois fundos.
