# Crítica S1 v3 — Ajustes (`ajustes.html`, tela nova)

Worker S1, iteração 3, 24/10/2026. Brief `docs/orquestracao/briefs/h1-telas-v3.md` (parte S1).

## Resumo

- Tela nova `docs/design/drafts/ajustes.html` com as sete seções pedidas: Aparência, Rituais,
  Integrações, Categorias e regras, Dados e cópias, Privacidade e Sobre.
- Narrativa do kit: a manchete diz o que pede atenção ("Uma conexão pede atenção: o Itaú."); o palco
  é um **mapa das conexões** em três janelas (neste PC, na tailnet, na internet), que mostra onde
  cada dado fica; o próximo passo é reconectar o Itaú no Meu Pluggy.
- Os quatro estados aparecem de verdade na tela: conectado (Google, celular, clima), não conectado
  (Claude), erro (Meu Pluggy, Itaú) e sincronizando ("Buscar eventos agora" no Google; "Tentar de
  novo" no Gaming Room). Pulseira fica "Em breve", como manda a R9.
- Casca **recopiada do kit v3** depois do aviso do K3 (três estados, dois lados, atalho `[`,
  `ui-kit.js`). Aparência usa os controles reais da barra (`data-nav-set`, `data-nav-side-set`,
  `data-keys-toggle`): mudam a barra da própria tela e ficam lembrados.
- Conferido: sem erro de console, sem requisição externa, sem rolagem horizontal de 390 a 1920, nos
  seis estados da barra e nos dois temas. Interações testadas com mouse, teclado e o caminho de toque.
- Fica para o coordenador: dados novos para `dados-do-dia.md` (não é arquivo meu), o bloco
  `prefers-color-scheme` no `tokens.css`, os ícones novos e o link de Ajustes nas outras telas.

## Arquivos

| Arquivo | O que é |
|---|---|
| `ajustes.html` | a tela |
| `ajustes.png` | 1440 × 900, Dia |
| `ajustes-noite.png` | 1440 × 900, Noite |
| `ajustes-1920.png`, `-1024`, `-768`, `-390` | larguras (768 = trilho automático; 390 = celular) |
| `ajustes-detalhe.png` | folha "Ligar o acesso do Claude" aberta (`?open=sheet-mcp`) |

Parâmetros de captura: `?theme=dark`, `?open=<id da folha>`, `?nav=rail|hidden`, `?side=right`
(do kit), e desta tela `?estado=sincronizando` (Google buscando) e `?estado=desconectado` (Google
sem conexão), `?densidade=compacta`.

## O que a tela faz

### Manchete, palco e próximo passo

| Bloco | Conteúdo | Por quê |
|---|---|---|
| Manchete | "Uma conexão pede atenção: o Itaú." · Conectadas 5 · Com erro 1 · Não conectadas 1 | Ajustes não tem número do dia; a pergunta de quem abre é "está tudo ligado?". Cada número é gatilho de dica (hover e foco) e de folha (toque e Enter) com a lista de quem está em cada grupo |
| Palco | três janelas com arco (`--radius-door`): **Neste PC** (TomorrowPath, Reading Room, Gaming Room), **Na sua tailnet** (celular), **Na internet** (Google Agenda, Meu Pluggy, Clima, Claude, Pulseira) | a decisão de direção liga a marca à janela; aqui a janela vira a fronteira da privacidade. Cada nó é link para a sua seção e leva a pílula de estado e a hora |
| Próximo passo | "O Itaú não atualiza desde 20/10" · "Abrir o Meu Pluggy" (único primário, abre em outra aba) | texto da tabela de falhas da Pluggy em `04-integracoes.md` §2.10 |

O palco tem "Ver em lista" com o estado de cada conexão em texto. No celular o mapa encolhe (dois
nós por linha, sem a hora) para o próximo passo aparecer logo depois.

### Seções de apoio

Índice "Nesta página" fixo à esquerda a partir de 1200 px; abaixo disso, links em linha.

| Seção | O que tem | Interação |
|---|---|---|
| Aparência | Tema (Dia, Noite, Automático); Barra lateral (Completa, Trilho, Oculta); Lado (Esquerda, Direita); Densidade (Confortável, Compacta); Atalho de uma tecla | tudo responde no lugar e fica lembrado (`tp.theme`, `tp.density` desta tela; `tp.nav`, `tp.navSide`, `tp.keys` do kit). Automático segue `prefers-color-scheme` e troca sozinho quando o Windows troca. O "Noite" da barra e o segmentado ficam em sincronia. No celular, barra e atalho saem e entra a linha "Só no PC" |
| Rituais | Janela do dia (começa, termina, folga 20/30/40%), Dia da revisão da semana, Cidade do céu, Janela de sono (R9) | a linha "Com esta janela, hoje: Livre 4 h 43 · Planejado 1 h 25 · Sobra 3 h 18" recalcula com os compromissos de 24/10; o Livre tem dica e folha com "6 h 45 sem compromisso, folga de 30% 2 h 02". Sobra negativa vira "Não cabe por …". Hora digitada em 24 h, com erro junto do campo ("Use 24 h, como 08:00 ou 18:30.") |
| Integrações | Google Agenda, Meu Pluggy, Salas, Celular pela tailnet, Claude (MCP), Clima, Sono e pulseira | ver a tabela de estados abaixo |
| Categorias e regras | 10 categorias de gasto com limite (Restaurantes: limite R$ 600,00, "Passou R$ 212,40 em outubro"), 8 áreas da vida, 3 regras | "Apagar regra": a linha sai, o foco vai para a próxima, aviso "Regra apagada: …" com **Desfazer** (8 s, e `Ctrl+Z` depois); desfeito, "Regra voltou." |
| Dados e cópias | caminho do banco (18,4 MB), cópia de segurança diária às 03:00 (7 guardadas), exportar dados (XLSX ou CSV), importações (link para o Mês), apagar todos os dados | "Fazer uma cópia agora" e "Exportar dados" respondem no lugar; apagar tudo abre folha de confirmação com a consequência ("Não tem desfazer") |
| Privacidade | "O que sai deste PC": Google, Pluggy, Open-Meteo, Tailscale, Anthropic, Salas, com o quê e quando; registro do app | a linha do Claude muda quando o acesso é ligado |
| Sobre | logo, "Um caminho que cabe.", endereço local, contrato das salas v1, licenças (Newsreader e Inter OFL, SunCalc BSD-2, Open-Meteo CC BY 4.0), atalhos | — |

### Estados das integrações

| Integração | Estado na tela | Ações | Fonte do texto |
|---|---|---|---|
| Google Agenda | Conectado, última sincronização hoje às 08:38; agendas Felipe e Feriados marcadas, Trabalho (só livre/ocupado) desmarcada | "Buscar eventos agora" → **Sincronizando** ("Buscando eventos da agenda…") → Conectado, 08:40. "Desconectar o Google Agenda" → folha → **Não conectado** → "Conectar o Google Agenda" → folha com o texto de permissão → sincroniza e volta | `04` §1.9 e §1.10; voz e tom (carregando) |
| Meu Pluggy | **Erro no Itaú** (sem atualizar desde 20/10); Nubank atualizado às 06:10; consentimento do Nubank vence em 12/11; 2 de 5 conexões | "Abrir o Meu Pluggy" | `04` §2.10 |
| Salas | Reading Room **Sala aberta** (consulta 08:12); Gaming Room **Sala fechada** (ontem, 22:10) | "Tentar de novo" → Sincronizando → continua fechada, com a hora da tentativa; "Abrir a sala" | `04` §3.6; dados do dia |
| Celular | Conectado, `casa-01.yak-bebop.ts.net`, último acesso 07:40; aviso do nome no registro público | "Copiar o endereço"; comandos do Tailscale recolhidos | `04` §4 |
| Claude (MCP) | **Não conectado** (desligado por padrão), com o aviso do `04` §5.1 | "Ligar o acesso do Claude" → folha (o que vai à Anthropic, o que fica de fora, comando do Claude Code) → Conectado; "Desligar" | `04` §5 |
| Clima | Conectado, Open-Meteo, São Paulo, última busca 08:00, atribuição CC BY 4.0 | interruptor "Mostrar o tempo no céu do Hoje" → Não conectado ("o céu fica só com a hora") | `10-ceu-vivo.md` §3.3 |
| Sono e pulseira | **Em breve**; aponta para a janela manual em Rituais; Garmin (Personal API) ou Gadgetbridge | — | `11-sono-e-smart-band.md` §3.2 |

As contagens da manchete, as dicas, as folhas, a lista do palco e a linha de privacidade seguem o
estado ao vivo.

## Conferência

| Item | Resultado |
|---|---|
| Console | 0 erros, 0 avisos (todas as larguras, Dia e Noite, folhas abertas) |
| Rede | só arquivos do próprio repositório (HTML, CSS, JS, duas fontes); links externos (Meu Pluggy, sala) só abrem ao clicar |
| Rolagem horizontal | nenhuma a 390, 768, 1024, 1440 e 1920; nem com a barra em trilho, oculta ou à direita. O comando longo do Claude rola dentro do próprio bloco |
| Teclado | Tab segue manchete → palco → próximo passo → índice → seções; dica no foco; Enter abre a folha; foco vai ao título da folha e volta para quem abriu; Esc fecha; `[` alterna a barra; `Ctrl+Z` desfaz a regra apagada |
| Toque | gatilhos com `data-tip-sheet` abrem a folha; alvos de 44 px (`--target-min`) |
| Movimento | só o do kit (`.enter`, folha, aviso) e o giro do ícone "Sincronizando", todos dentro de `prefers-reduced-motion: no-preference` |
| Tokens | nenhum hex; px só em medidas de layout (interruptor 40 × 24, coluna do índice, larguras mínimas) |
| Voz | sentence case, sem exclamação, erro com o que fazer junto do campo, botões com verbo e objeto ("Desconectar o Google Agenda", "Ligar o acesso do Claude", "Apagar todos os dados"); "exportar dados" e "cópia de segurança" no lugar de "backup" (glossário) |

## Decisões e desvios

1. **"Dados e cópias", não "Dados e backup".** O glossário (`02-voz-e-tom.md` §3, Geral) proíbe
   "backup" na tela. A cópia diária do banco virou "cópia de segurança"; o que gera planilha é
   "Exportar dados".
2. **Hora em campo de texto, não `type="time"`.** O seletor nativo segue o idioma do sistema e
   mostrou AM/PM no navegador de teste, contra a regra "24 h, dois dígitos". O campo aceita
   `0800`, `8:00` ou `08:00` e corrige para `08:00`.
3. **Interruptor local (`.switch`)**: `<button aria-pressed>` (invariante 9) com o nome vindo do
   título do ajuste; "Ligado/Desligado" é só leitura visual. Usado em 5 lugares nesta tela.
   **Pedido ao kit:** promover `.switch` a bloco.
4. **Sem aviso com desfazer ao desconectar o Google.** Desconectar revoga a chave no Google; não dá
   para desfazer sem um novo login. Por isso é folha de confirmação, que diz a consequência.
5. **Atalhos `1`–`4` e `N` ficaram fora** do texto e da tabela: o MASTER §5.3 diz que são propostos
   e não implementados, e a X1 deixou números ou letras para o dono decidir. Só `[`, `Ctrl+Z` e Esc.
6. **No celular**, Barra lateral, Lado e Atalho de uma tecla somem e entra "Só no PC". O tema
   continua (MASTER §5.1: no celular, o tema fica em Ajustes › Aparência).
7. **Sem contagem animada.** A tela não tem duração nem contagem que mereça o gesto; o gesto do
   protagonista é a entrada do kit.

## Dados novos (para `dados-do-dia.md`; o arquivo não é meu, peço ao coordenador)

| Assunto | Fato usado na tela |
|---|---|
| Google Agenda | agendas "Felipe" (principal) e "Feriados no Brasil" no Hoje; "Trabalho (compartilhada)" fora |
| Meu Pluggy | conectado; Itaú (conta corrente) sem atualizar desde 20/10; Nubank (cartão) atualizado hoje às 06:10, consentimento vence em 12/11; 2 de 5 conexões |
| Celular | `https://casa-01.yak-bebop.ts.net`; último acesso do celular hoje às 07:40 (bate com "Mostrando o Hoje das 07:40" da captura offline) |
| Claude (MCP) | desligado |
| Clima | ligado; São Paulo; última busca 08:00; céu limpo, 24° (o valor do espécime do kit) |
| Janela de sono | ligada; segunda a sexta 07:00–23:30; sábado e domingo 07:30–00:30 (hipótese da R9, com o sábado ajustado para a janela do dia 08:00–18:00 caber dentro). **Conferir com a H1a**, que desenha as pontas da linha no Hoje |
| Dados | banco de 18,4 MB; cópia diária às 03:00, 7 guardadas, última hoje às 03:00 |
| Regras | “PAG*JOSEMARIA” → Restaurantes (6 lançamentos), “UBER” → Transporte (14), “OFICINA” → Casa e manutenção (2) |

## Pendências para outros

| Para | O quê |
|---|---|
| Kit (tokens) | bloco `@media (prefers-color-scheme: dark)` no `tokens.css` (invariante 6 diz que entra com Ajustes). Hoje o Automático funciona por JS desta tela (`data-theme-pref="auto"` + `matchMedia`) |
| Kit (componentes) | `.switch` (interruptor), `.notice` (aviso em linha com borda de status), `.facts` (`<dl>` de dois lados), as linhas `.setting`. Os quatro aparecem aqui e devem virar bloco antes da terceira tela |
| Iconografia (I-série) | ícones novos, desenhados no traço da casa e só nesta tela: `i-celular`, `i-conversa` (Claude), `i-pulseira`, `i-cadeado`, `i-dados`, `i-sobre`, `i-banco`, `i-copia`, `i-rede`. Precisam ir para `assets/icons/` |
| Todas as telas | o link "Ajustes" da barra lateral ainda é `aria-disabled` nas outras telas e no kit; trocar por `href="ajustes.html"`. No celular, Ajustes não tem entrada (MASTER §5.1); sugestão: um item no fim da `.area-strip` ou no rodapé do Hoje |
| Produto | o tema lembrado (`tp.theme`) e a densidade só valem nesta tela no protótipo; no app, vão para o banco como a barra |

## O que eu mudaria numa próxima volta

- O mapa ocupa bastante altura a 768 px (as três janelas em duas linhas); dá para juntar "Neste PC"
  e "Na tailnet" numa coluna só nessa faixa.
- A seção Integrações é longa. Se crescer, cada integração pode virar folha própria, com o mapa como
  índice.
- Categorias mostra só o limite de Restaurantes; editar limite e criar categoria ficaram fora (são
  do fechamento do mês).

## Correções da revisão B6 (F3a, 24/10/2026)

Brief `docs/orquestracao/briefs/f3-correcoes-finais.md`, parte F3a; revisão
`docs/brand/09-revisao-final-a.md`. Mudanças de kit no MASTER §11.

| Achado | O que mudou |
|---|---|
| M5, "Conectadas 5" contava a sala fechada | as salas contam à parte: manchete "Conectadas 3 · Salas 1 de 2 abertas · Com erro 1 · Não conectadas 1", com dica e folha "Salas" ("abrem e fecham com os apps irmãos, não contam como conexão"); o script recalcula os quatro números quando um estado muda. O exemplo do kit (seção Apoio) foi alinhado |
| M8, quatro campos "Acordar"/"Dormir" sem grupo | cada par num `<fieldset class="days__set">` com `<legend>` "Segunda a sexta" e "Sábado e domingo"; o visual ficou igual |
| m7, índice sem a seção atual | `aria-current="true"` no link da seção que passou de um terço da janela (a última no fim da página), com texto em `--fg` e seminegrito |
| m8, card do TomorrowPath parecia selecionado | saiu a borda grossa em `--fg`; o destaque fica só no card com erro |

**Ficou como está (decisão do dono, 09-a §5):** o alerta do Itaú antes do mapa no celular e a
página longa (M4); o modo de demonstração em Ajustes › Sobre.

**PNG recapturados:** as 6 variantes e o `-detalhe` (7). Conferido: 0 erro de console, 0 requisição
externa e nenhuma rolagem horizontal de 320 a 1920, nos dois temas.
