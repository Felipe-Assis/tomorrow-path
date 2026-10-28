# Revisão de tela V-4 — Ajustes › Claude (MCP)

Revisor: Claude Opus 5.5 (crítico de tela, `design:design-critique` + `design:accessibility-review`), 28/10/2026.
Diff: `git diff 81b1dec..HEAD` em `wp/V-4-mcp` (HEAD `5c436a7`). Somente leitura. A parte de tela é
`frontend/src/views/Ajustes/Mcp/index.tsx` (seção nova), o ramo `mcp` do cartão em
`Ajustes/Integracoes/index.tsx`, o link no sumário de `Ajustes/index.tsx` e o caso novo em `e2e/ajustes.spec.ts`.

**Veredito: aprovado com correções.** Nenhum achado alto. Há 4 médios para voltar ao autor e 5 baixos para `execucao.md`.

## Como as capturas foram feitas

O e2e do WP mocka `/api/settings` sem `mcp_command`, então o campo do comando nunca aparece nele. Por isso
subi o app da worktree em `127.0.0.1:8802` (`tests.e2e_server`, banco descartável em `tmp/e2e-v4design`,
já removido) e capturei com o Playwright da worktree a seção e o cartão, desligado e ligado, em Dia e Noite,
a 1440 px e a 390 px (16 capturas, mais foco). As capturas ficam fora do repositório, em
`C:\Users\Felipe\AppData\Local\Temp\claude\C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-V-4-mcp\732f801d-8cbf-44c5-9cfb-5faf1fc25537\scratchpad\shots\`.

Medições: axe sem violações em `#mcp` e `#integration-mcp` nos 8 estados. Alvos: 44 px a 390 px (botão,
campo e link do cartão), 32 px no desktop, igual ao resto de Ajustes. Sem rolagem horizontal da página.
Texto em `--fg` nos dois temas (rgb(33,63,56) sobre o fundo do Dia, rgb(227,236,231) na Noite), contraste ok.

Conferido contra: linha V-4 do `05` §3 ("ligar é decisão explícita em Ajustes, com o texto do `04` §5.1"),
`04` §5.1, `07` §6 (texto que atualiza o `04` §5.1), `design-system/tomorrow-path/MASTER.md` (§5.6:
`.switch`, `.notice`), `docs/brand/02-voz-e-tom.md` §6, `docs/design/drafts/ajustes.html` (cartão
`#int-claude` e folha `#sheet-mcp`) e as seções vizinhas (`Geral`, `Clima`, `Horarios`).

## O que funciona

- Desligado por padrão; o estado vem do servidor e persiste no reload (o e2e prova).
- O nome acessível do botão é estável ("Servidor MCP") e o estado vai no `aria-pressed`; o texto visível
  repete o estado, então não depende de cor. É o mesmo padrão de "Atalho de uma tecla" e do Clima.
- Os dois textos de privacidade estão palavra por palavra (`04` §5.1 e `07` §6).
- Campo do comando com `<label for>`, `readOnly` e seleção ao focar. Reaproveita `ajustes__section`,
  `ajustes__form`, `Button` e a mensagem de erro de Ajustes, sem CSS novo.
- O link do cartão foi corrigido para 44 px no celular, sem relaxar o teste.

## Achados

### Alto

Nenhum.

### Médio

**M1. O botão de ligar ocupa a largura toda no desktop (890 px) e não é o interruptor do sistema.**
Tela: Claude (MCP), 1440 px, Dia e Noite, ligado e desligado. Cenário: o `Button` está direto na grade de
`.ajustes__section`, que estica os filhos. Vira uma barra com o texto centralizado, diferente de "Atalho de
uma tecla" (dentro de `.ajustes__setting`, que tem `justify-items: start`). Ligado e desligado só mudam um
fundo 12 % mais escuro, que mal se nota. O MASTER §5.6 define o `.switch` como o interruptor de Ajustes
(invariante 9) e a seção Horários já o usa.
Correção: envolver o controle em `<div className="ajustes__setting">` e usar o `.switch` como em
`Horarios/index.tsx:98` (`aria-labelledby` apontando para o título e para "Ligado"/"Desligado"). Se ficar o
`Button`, ao menos o wrapper com `justify-items: start`.

**M2. Os dois parágrafos dizem a mesma coisa.**
Tela: Claude (MCP), todos os estados. Cenário: "As respostas destas ferramentas são enviadas ao Claude
quando ele as usa." e "Quando o Claude usa estas ferramentas, as respostas delas vão para a Anthropic junto
com a conversa." aparecem um em cima do outro. O `07` §6 diz que o seu texto **atualiza** o do `04` §5.1;
não é para somar. A 390 px são 11 linhas antes do botão.
Correção: um parágrafo só, com o texto do `07` §6 e o fecho do `04` §5.1: "Quando o Claude usa estas
ferramentas, as respostas delas vão para a Anthropic junto com a conversa. Ligue só se quiser isso." e,
logo abaixo, a conferência do treino ("Antes de ligar, confira em claude.ai…"). O e2e continua achando
"Ligue só se quiser isso.". Se quiser o destaque do draft, a frase de envio vai num `.notice--attention`
com `i-atencao` (MASTER §5.6), como em `ajustes.html:668`.

**M3. A tela não diz o que o Claude pode ver nem o que fica de fora, e os rótulos usam "Servidor MCP".**
Tela: Claude (MCP) e o cartão em Integrações. Cenário: a pessoa decide ligar sem saber o alcance. O draft
(`ajustes.html:667` e a folha `#sheet-mcp`) diz "nenhuma muda dados", "Sono fica de fora", "banco aberto só
para leitura" e o que pode responder. Além disso, "Servidor MCP" é termo interno (voz §6.2 regra 7) e o botão
não começa com verbo (voz §4, título do próximo passo regra 2). No cartão, "Servidor MCP" parece botão de
ação, mas só rola até a seção.
Correção: acrescentar uma frase curta acima do botão, a partir do draft: "O Claude pode consultar gastos,
limites, metas, hábitos e a agenda da semana. Nenhuma consulta muda dados. Sono, chaves e a descrição
completa dos lançamentos ficam de fora." Rótulo do controle: "Acesso do Claude" (com o `.switch` de M1) ou,
se ficar botão, "Ligar o acesso do Claude"/"Desligar o acesso do Claude". No cartão, o link vira "Ver o
acesso do Claude" (ou "Ligar o acesso do Claude" quando desligado). Ajustar o e2e aos nomes novos. Texto de
interface novo: confirmar com o orquestrador antes, como pede o brief.

**M4. O comando fica cortado, e no celular só aparece um terço dele.**
Tela: Claude (MCP), campo "Configurar no Claude Code", 1440 px e 390 px. Cenário: o comando tem 150
caracteres num `<input>` de uma linha; no desktop some o fim do caminho (`"C:\Use…`), a 390 px some tudo
depois de `--scope`. Não dá para conferir a pasta sem rolar dentro do campo, e no toque a seleção ao focar
nem sempre leva à cópia. O draft usa `<pre class="code" tabindex="0">`, que quebra a linha.
Correção: mostrar o comando em `<pre className="code">` (ou `<textarea readOnly>` com quebra) e pôr ao lado
um botão "Copiar comando" que usa `navigator.clipboard.writeText` e confirma com `<p role="status">Comando
copiado.</p>`. Se a cópia falhar, o texto continua selecionável.

### Baixo

**B1. Mensagem de erro pede para conferir valores que não existem.** Tela: Claude (MCP), falha ao salvar.
"Confira os valores e tente de novo." não cabe num liga/desliga. Correção: "Não foi possível salvar o
ajuste. Tente de novo.", a mesma do Clima.

**B2. O comando aparece com o acesso desligado.** O draft diz "Depois de ligar, cole no Claude Code". Com o
servidor recusando tudo enquanto desligado, colar antes leva a erro na primeira pergunta. Correção: mostrar o
bloco do comando só com `mcp_enabled` verdadeiro, ou dizer acima dele "Depois de ligar, cole no Claude Code:".

**B3. O e2e não cobre o campo do comando nem a Noite.** O mock de `ajustes.spec.ts` não tem `mcp_command`,
então o campo nunca renderiza no teste, e a captura sai só no Dia, com o acesso desligado. Correção: pôr
`mcp_command` no mock, conferir o rótulo e o valor, e rodar axe na seção nos dois temas (o laço `for theme`
já existe no arquivo).

**B4. O mapa de Integrações não mostra o estado do Claude.** O draft (`ajustes.html:354`) põe "desligado por
padrão" ao lado de "Claude" no mapa "Na internet". Hoje o link só tem o nome. Correção: opcional, junto com
a onda que acertar os nós do mapa.

**B5. `disabled` durante o salvamento tira o foco do botão.** Ao clicar com o teclado, o botão fica
`disabled` e o foco vai para o `body`. É o mesmo comportamento de "Atalho de uma tecla" e do Clima, então
não é regressão desta WP. Correção (para todas de uma vez): `aria-disabled` e ignorar o clique enquanto
salva, como já fazem os `.segmented__option` de Geral.

## Resumo para o orquestrador

Aprovado com correções. Altos: nenhum. Médios: M1 (botão esticado e fora do `.switch`), M2 (texto de
privacidade repetido), M3 (falta o alcance do acesso e o rótulo "Servidor MCP" é jargão; texto novo pede
`ask`), M4 (comando cortado, sem botão de copiar). Baixos: 5.
